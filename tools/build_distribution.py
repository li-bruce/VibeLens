"""Build complete, reproducible Skill and Harness packages from owned files.

The canonical Skill is copied byte-for-byte into both archives. Packaging never
rewrites the state engine or installs into a user's agent configuration.
"""

import argparse
import base64
import gzip
import hashlib
import io
import json
from pathlib import Path
import re
import subprocess
import tarfile
import zipfile
import sys

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "skills/vibelens/scripts"))
from bo_observer.delivery.dependencies import locked_assets, ensure_assets


def owned_files(folder):
    """Use Git's source boundary, including new owned files, excluding caches."""
    result = subprocess.check_output(
        [
            "git",
            "ls-files",
            "--cached",
            "--others",
            "--exclude-standard",
            "-z",
            "--",
            folder,
        ],
        cwd=ROOT,
    )
    files = {}
    for name in sorted(set(result.decode("utf-8").split("\0")) - {""}):
        path = ROOT / name
        if path.is_symlink() or not path.resolve().is_relative_to(ROOT):
            raise ValueError(f"Package member leaves the source tree: {name}")
        if path.is_file():
            files[path.relative_to(ROOT / folder).as_posix()] = path.read_bytes()
    return files


def write_zip(path, files):
    """Fix member order, timestamps and permissions so equal sources hash alike."""
    with zipfile.ZipFile(path, "w", zipfile.ZIP_DEFLATED, compresslevel=9) as archive:
        for name, data in sorted(files.items()):
            info = zipfile.ZipInfo(name, (2026, 1, 1, 0, 0, 0))
            # Use Unix metadata on every host so Windows and CI reproduce one archive.
            info.create_system = 3
            info.compress_type = zipfile.ZIP_DEFLATED
            info.external_attr = 0o100644 << 16
            archive.writestr(info, data)


def write_npm_tarball(path, files):
    """Use npm's package/ layout, with no installation-time build scripts."""
    with (
        path.open("wb") as raw,
        gzip.GzipFile(fileobj=raw, mode="wb", filename="", mtime=0) as compressed,
    ):
        with tarfile.open(fileobj=compressed, mode="w", format=tarfile.PAX_FORMAT) as archive:
            for name, data in sorted(files.items()):
                info = tarfile.TarInfo("package/" + name)
                info.size, info.mode, info.mtime = len(data), 0o644, 0
                archive.addfile(info, io.BytesIO(data))


def check_release_versions(version, skill, catalog):
    """Compare the actual package inputs before writing any release archive.

    Harness names the artifacts. SkillHub has a separate bootstrap manifest, and
    installed projects get their runtime version from the upgrade module. A
    stale copy in either place would advertise a different version after setup.
    """
    if not isinstance(version, str) or not re.fullmatch(r"\d+\.\d+\.\d+", version):
        raise ValueError("Use a release version, not a path or moving branch")
    for name, files in (("Skill", skill), ("SkillHub", catalog)):
        header = files["SKILL.md"].decode("utf-8-sig").splitlines()
        if not header or header[0] != "---" or "---" not in header[1:]:
            raise ValueError(f"{name} metadata missing")
        fields = header[1 : header.index("---", 1)]
        versions = [line.strip() for line in fields if line.strip().startswith("version:")]
        if versions != [f'version: "{version}"']:
            raise ValueError(f"{name} metadata and Harness version differ")
    runtime = skill["scripts/bo_upgrade.py"].decode("utf-8-sig")
    declarations = re.findall(r'^RELEASE\s*=\s*"([^"]+)"\s*$', runtime, re.MULTILINE)
    if declarations != [version]:
        raise ValueError("Upgrade module and Harness version differ")


def build(output, *, offline=False):
    """Return artifact identities and exact source hashes for later verification."""
    output.mkdir(parents=True, exist_ok=True)
    manifest = json.loads(
        (ROOT / "plugins/deepseek-harness/package.json").read_text(encoding="utf-8")
    )
    version = manifest["version"]
    skill = owned_files("skills/vibelens")
    catalog = owned_files("distributions/skillhub")
    check_release_versions(version, skill, catalog)
    dependency_root = ROOT / "skills/vibelens/assets/stategraph-viewer"
    dependencies = locked_assets(dependency_root)
    # Never let a hydrated checkout accidentally enlarge the default packages.
    # The optional offline archive carries the exact same owned source plus the
    # verified assets and corresponding-source archive, once per installation.
    for dependency in dependencies:
        skill.pop("assets/stategraph-viewer/" + dependency["name"], None)
    skill.pop("references/vendor/libavoid-sources.zip", None)
    plugin = owned_files("plugins/deepseek-harness")
    # Only runtime, translations and consumer documentation enter the plugin.
    plugin = {
        name: data
        for name, data in plugin.items()
        if name in {"package.json", "index.mjs", "cordis.patch.yml", "README.md"}
        or name.startswith("locale/")
    }
    plugin.update({"skill/" + name: data for name, data in skill.items()})
    for name in ("LICENSE", "THIRD_PARTY_NOTICES.md"):
        plugin[name] = (ROOT / name).read_bytes()
    zip_path = output / f"vibelens-v{version}.zip"
    plugin_path = output / f"dsh-vibelens-{version}.tgz"
    write_zip(zip_path, {"vibelens/" + name: data for name, data in skill.items()})
    write_npm_tarball(plugin_path, plugin)
    # SkillHub accepts at most 200 files. Ship the complete archive as one local
    # resource with a small, checksummed bootstrap; do not omit runtime modules.
    catalog.update(
        {
            # SkillHub drops nested binary archives during upload. This named
            # text encoding carries the same ZIP bytes, not a reduced runtime.
            "resources.zip.b64.txt": base64.b64encode(zip_path.read_bytes()) + b"\n",
            "resources.json": (
                json.dumps(
                    {
                        "version": version,
                        "sha256": hashlib.sha256(zip_path.read_bytes()).hexdigest(),
                        "files": {
                            name: hashlib.sha256(data).hexdigest() for name, data in skill.items()
                        },
                    },
                    indent=2,
                )
                + "\n"
            ).encode(),
            "README.md": skill["README.md"],
            # Catalog uploads reject extensionless files; preserve the license bytes.
            "LICENSE.txt": (ROOT / "LICENSE").read_bytes(),
            "agents/openai.yaml": skill["agents/openai.yaml"],
        }
    )
    catalog_path = output / f"vibelens-skillhub-v{version}.zip"
    write_zip(catalog_path, {"vibelens/" + name: data for name, data in catalog.items()})
    paths = [zip_path, plugin_path, catalog_path]
    if offline:
        ensure_assets(dependency_root)
        complete = dict(skill)
        complete.update(
            {
                "assets/stategraph-viewer/"
                + entry["name"]: (dependency_root / entry["name"]).read_bytes()
                for entry in dependencies
            }
        )
        offline_path = output / f"vibelens-offline-v{version}.zip"
        write_zip(offline_path, {"vibelens/" + name: data for name, data in complete.items()})
        paths.append(offline_path)
    artifacts = {path.name: hashlib.sha256(path.read_bytes()).hexdigest() for path in paths}
    (output / "SHA256SUMS").write_text(
        "".join(f"{digest}  {name}\n" for name, digest in artifacts.items()),
        encoding="utf-8",
        newline="\n",
    )
    report = {
        "version": version,
        "artifacts": artifacts,
        "skill_files": {name: hashlib.sha256(data).hexdigest() for name, data in skill.items()},
        "downloaded_dependencies": {entry["name"]: entry["sha256"] for entry in dependencies},
        "download_bytes": sum(entry["bytes"] for entry in dependencies),
    }
    (output / "manifest.json").write_text(
        json.dumps(report, indent=2) + "\n", encoding="utf-8", newline="\n"
    )
    return report


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--out", type=Path, default=ROOT / ".validation/distribution")
    parser.add_argument(
        "--offline", action="store_true", help="Also build the optional offline Skill ZIP"
    )
    args = parser.parse_args()
    result = build(args.out.resolve(), offline=args.offline)
    print(
        json.dumps(
            {
                "version": result["version"],
                "artifacts": result["artifacts"],
                "skill_files": len(result["skill_files"]),
            }
        )
    )
