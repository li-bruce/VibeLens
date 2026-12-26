"""Check official releases and retain verified, project-selected Skill providers.

Discovery is read-only with respect to application source and installed skills.
Downloaded providers live side by side; choosing one is a separate operation.
"""

import io
import json
import os
from pathlib import Path
import re
import shutil
import stat
import subprocess
import sys
import tempfile
import time
from urllib.parse import urlsplit
from urllib.request import Request, urlopen
import zipfile

from .lifecycle_io import digest, inside, read, write

REPOSITORY = "li-bruce/VibeLens"
LATEST = "https://api.github.com/repos/" + REPOSITORY + "/releases/latest"
POLICY = ".stategraph/toolchain/selection.json"
CACHE = ".stategraph/toolchain/release-check.json"
TTL = 24 * 60 * 60


def version(value):
    if not isinstance(value, str) or not re.fullmatch(
        r"v?(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)", value
    ):
        raise ValueError("Expected a stable release version")
    return tuple(int(part) for part in value.lstrip("v").split("."))


def provider_files(provider):
    """Fingerprint owned source, leaving downloaded, lock-verified assets separate."""
    provider = Path(provider).resolve()
    excluded = {"references/vendor/libavoid-sources.zip"}
    lock = provider / "assets/stategraph-viewer/dependencies.lock.json"
    if lock.exists():
        excluded.update("assets/stategraph-viewer/" + item["name"] for item in read(lock)["assets"])
    files = {}
    for directory, children, names in os.walk(provider, followlinks=False):
        children[:] = sorted(
            name
            for name in children
            if name not in {"node_modules", "__pycache__", ".git", ".pytest_cache"}
        )
        for name in children + names:
            entry = Path(directory) / name
            if entry.is_symlink() or getattr(entry, "is_junction", lambda: False)():
                raise ValueError("Linked provider file: " + str(entry))
        for name in names:
            relative = (Path(directory) / name).relative_to(provider).as_posix()
            if relative not in excluded and not name.endswith(".pyc"):
                files[relative] = digest((provider / relative).read_bytes())
    return files


def identity(provider):
    provider = Path(provider).resolve()
    match = re.search(
        r'^\s*version:\s*"?(\d+\.\d+\.\d+)"?\s*$',
        (provider / "SKILL.md").read_text(encoding="utf-8"),
        re.MULTILINE,
    )
    if not match or not (provider / "scripts/bo_upgrade.py").is_file():
        raise ValueError("Not a complete VibeLens provider: " + str(provider))
    runtime_version = re.search(
        r'^RELEASE\s*=\s*[\'"](\d+\.\d+\.\d+)[\'"]\s*$',
        (provider / "scripts/bo_upgrade.py").read_text(encoding="utf-8"),
        re.MULTILINE,
    )
    if not runtime_version or runtime_version[1] != match[1]:
        raise ValueError("Skill and native upgrade versions differ")
    version(match[1])
    return {
        "path": str(provider),
        "version": match[1],
        "fingerprint": digest(provider_files(provider)),
    }


def cache_root():
    base = (
        os.environ.get("LOCALAPPDATA")
        or os.environ.get("XDG_CACHE_HOME")
        or str(Path.home() / ".cache")
    )
    return Path(base) / "VibeLens/providers"


def retain(provider, cache=None):
    """Keep exact owned bytes outside skill discovery before pinning a version."""
    current = identity(provider)
    target = (
        Path(cache or cache_root())
        / (current["version"] + "-" + current["fingerprint"][:16])
        / "vibelens"
    )
    if not target.exists():
        target.parent.mkdir(parents=True, exist_ok=True)
        with tempfile.TemporaryDirectory(prefix=".retain-", dir=target.parent) as temporary:
            stage = Path(temporary) / "vibelens"
            for name, expected in provider_files(provider).items():
                payload = (Path(provider) / name).read_bytes()
                if digest(payload) != expected:
                    raise ValueError("Provider changed while being retained")
                target_file = stage / name
                target_file.parent.mkdir(parents=True, exist_ok=True)
                target_file.write_bytes(payload)
            lock = Path(provider) / "assets/stategraph-viewer/dependencies.lock.json"
            if lock.exists():
                for entry in read(lock)["assets"]:
                    name = "assets/stategraph-viewer/" + entry["name"]
                    original = inside(provider, name)
                    if original.is_file():
                        payload = original.read_bytes()
                        if digest(payload) != entry["sha256"]:
                            raise ValueError("Installed viewer dependency was modified: " + name)
                        target_file = stage / name
                        target_file.parent.mkdir(parents=True, exist_ok=True)
                        target_file.write_bytes(payload)
            if identity(stage)["fingerprint"] != current["fingerprint"]:
                raise ValueError("Provider changed while being retained")
            if not target.exists():
                stage.rename(target)
    result = identity(target)
    if result["fingerprint"] != current["fingerprint"]:
        raise ValueError("Cached provider was modified")
    return result


def prepare_assets(provider, *, offline=False):
    """Hydrate a retained/candidate provider using its own pinned dependency lock."""
    command = [
        sys.executable,
        "-B",
        "-X",
        "utf8",
        str(Path(provider) / "scripts/bo_dependencies.py"),
        "install",
    ]
    if offline:
        command.append("--offline")
    result = subprocess.run(command, capture_output=True, text=True, encoding="utf-8", timeout=180)
    if result.returncode:
        raise ValueError(
            "Provider resources could not be prepared: " + (result.stdout + result.stderr)[-6000:]
        )


def tool_environment(provider, dependency_provider=None):
    """Select process-local tools and share only a parser with the identical lock."""
    environment = dict(os.environ)
    environment["VIBELENS_SKILL"] = str(provider)
    environment.pop("BO_ADAPTER_HOME", None)
    adapter = Path(provider) / "scripts/bo_observer/adapters/javascript"
    lock = adapter / "package-lock.json"
    for base in (provider, dependency_provider):
        if not base:
            continue
        candidate = Path(base) / "scripts/bo_observer/adapters/javascript"
        candidate_lock = candidate / "package-lock.json"
        if (
            lock.is_file()
            and candidate_lock.is_file()
            and lock.read_bytes() == candidate_lock.read_bytes()
            and (candidate / "node_modules/typescript/package.json").is_file()
            and (candidate / "node_modules/@vue/compiler-sfc/package.json").is_file()
        ):
            environment["BO_ADAPTER_HOME"] = str(candidate)
            break
    return environment


def selected(root, installed):
    path = inside(root, POLICY)
    if not path.exists():
        return identity(installed)
    policy = read(path)
    if policy.get("schema") != "vibelens-toolchain/v1" or policy.get("root") != str(
        Path(root).resolve()
    ):
        raise ValueError("Provider selection belongs to another project or schema")
    actual = identity(policy["provider"]["path"])
    if actual != policy["provider"]:
        raise ValueError("Selected provider changed; recover its exact version before continuing")
    return actual


def select(root, provider, choice, cache=None):
    if choice not in {"current", "keep", "upgrade"}:
        raise ValueError("Unknown provider choice")
    value = {
        "schema": "vibelens-toolchain/v1",
        "root": str(Path(root).resolve()),
        "choice": choice,
        "provider": retain(provider, cache),
        "decided_at": time.time(),
    }
    write(inside(root, POLICY), value)
    return value


def fetch(url, maximum=4 * 1024 * 1024):
    """Use bounded HTTPS requests; never send a project's data or credentials."""
    parsed = urlsplit(url)
    if (
        parsed.scheme != "https"
        or parsed.hostname not in {"api.github.com", "github.com"}
        or parsed.username
        or parsed.password
    ):
        raise ValueError("Release metadata/download must use official GitHub HTTPS")
    request = Request(
        url,
        headers={
            "User-Agent": "VibeLens-version-check",
            "Accept": (
                "application/vnd.github+json"
                if parsed.hostname == "api.github.com"
                else "application/octet-stream"
            ),
        },
    )
    with urlopen(request, timeout=8) as response:
        redirect = urlsplit(response.url)
        if redirect.scheme != "https" or not (
            redirect.hostname in {"api.github.com", "github.com"}
            or (redirect.hostname or "").endswith(".githubusercontent.com")
        ):
            raise ValueError("Untrusted release redirect")
        data = response.read(maximum + 1)
    if len(data) > maximum:
        raise ValueError("Release download exceeds size limit")
    return data


def release_info(raw):
    number = raw["tag_name"].removeprefix("v")
    version(number)
    if raw.get("draft") or raw.get("prerelease"):
        raise ValueError("Release is not a published stable version")
    base = "https://github.com/" + REPOSITORY + "/releases/download/v" + number + "/"
    assets = {item["name"]: item for item in raw["assets"]}
    names = ["vibelens-v" + number + ".zip", "manifest.json"]
    for name in names:
        if name not in assets or assets[name].get("browser_download_url") != base + name:
            raise ValueError("Release is missing its canonical package/manifest")
    return {
        "version": number,
        "url": "https://github.com/" + REPOSITORY + "/releases/tag/v" + number,
        "notes": raw.get("body") or "",
        "assets": {name: assets[name] for name in names},
    }


def status(root, installed, *, force=False, offline=False, now=None):
    """Check once per day on explicit startup; offline means unknown, never latest."""
    current = selected(root, installed)
    now = time.time() if now is None else now
    path = inside(root, CACHE)
    cached = read(path) if path.exists() else {}
    result = {"provider": current, "default": "ask", "checked_at": now, "fresh": False}
    policy = read(inside(root, POLICY)) if inside(root, POLICY).exists() else {}
    result["kept"] = policy.get("choice") == "keep"
    if not force and cached.get("release") and 0 <= now - cached.get("checked_at", 0) < TTL:
        result.update(
            release=cached["release"], fresh=True, checked_at=cached["checked_at"], source="cache"
        )
    elif not offline:
        try:
            release = release_info(json.loads(fetch(LATEST)))
            write(path, {"release": release, "checked_at": now})
            result.update(release=release, fresh=True, source="network")
        except (OSError, ValueError, KeyError, TypeError) as error:
            result.update(error=str(error), source="unavailable")
    else:
        result["source"] = "offline"
    if not result["fresh"]:
        result.update(latest_known=cached.get("release"), update_available=None, prompt=False)
    else:
        available = version(result["release"]["version"]) > version(current["version"])
        result.update(update_available=available, prompt=available and not result["kept"])
    return result


def download(release, cache=None):
    """Verify archive and every owned file, then install a side-by-side candidate."""
    number = release["version"]
    version(number)
    archive_name = "vibelens-v" + number + ".zip"
    assets = release["assets"]
    base = "https://github.com/" + REPOSITORY + "/releases/download/v" + number + "/"
    for name in (archive_name, "manifest.json"):
        if assets[name]["browser_download_url"] != base + name:
            raise ValueError("Download URL differs from the official release")
    manifest_bytes = fetch(base + "manifest.json")
    api_hash = assets["manifest.json"].get("digest")
    if api_hash and api_hash != "sha256:" + digest(manifest_bytes):
        raise ValueError("Release manifest digest differs")
    manifest = json.loads(manifest_bytes)
    data = fetch(base + archive_name, 64 * 1024 * 1024)
    if manifest.get("version") != number or manifest["artifacts"].get(archive_name) != digest(data):
        raise ValueError("Release archive checksum differs")
    api_hash = assets[archive_name].get("digest")
    if api_hash and api_hash != "sha256:" + digest(data):
        raise ValueError("GitHub archive digest differs")
    destination = Path(cache or cache_root())
    destination.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix=".download-", dir=destination) as temporary:
        provider = Path(temporary) / "vibelens"
        seen = set()
        with zipfile.ZipFile(io.BytesIO(data)) as archive:
            members = archive.infolist()
            if len(members) > 20000 or sum(item.file_size for item in members) > 256 * 1024 * 1024:
                raise ValueError("Archive expansion exceeds budget")
            for item in members:
                if (
                    item.is_dir()
                    or not item.filename.startswith("vibelens/")
                    or stat.S_ISLNK(item.external_attr >> 16)
                ):
                    raise ValueError("Unexpected archive member")
                name = item.filename[len("vibelens/") :]
                if name.casefold() in seen:
                    raise ValueError("Duplicate archive member")
                seen.add(name.casefold())
                content = archive.read(item)
                if manifest["skill_files"].get(name) != digest(content):
                    raise ValueError("Owned file checksum differs: " + name)
                write(inside(provider, name), content)
        if (
            seen != {name.casefold() for name in manifest["skill_files"]}
            or identity(provider)["version"] != number
        ):
            raise ValueError("Archive inventory/version differs")
        return retain(provider, destination)
