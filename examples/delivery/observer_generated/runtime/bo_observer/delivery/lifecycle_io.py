"""Small filesystem primitives shared by reviewed export and upgrade operations."""

import hashlib
import json
import os
from pathlib import Path, PurePosixPath
import secrets


def digest(value):
    """Hash bytes or canonical JSON, without depending on dictionary insertion order."""
    data = value if isinstance(value, bytes) else encode(value)
    return hashlib.sha256(data).hexdigest()


def encode(value):
    return (json.dumps(value, sort_keys=True, ensure_ascii=False, allow_nan=False) + "\n").encode(
        "utf-8"
    )


def read(path):
    return json.loads(Path(path).read_text(encoding="utf-8-sig"))


def inside(root, name):
    """Accept portable project-relative files only; reject symlink/junction traversal."""
    if not isinstance(name, str) or "\\" in name or ":" in name:
        raise ValueError("Use a portable relative path: " + str(name))
    path = PurePosixPath(name)
    if not name or path.is_absolute() or any(p in {"", ".", ".."} for p in name.split("/")):
        raise ValueError("Path leaves the declared root: " + name)
    reserved = {
        "CON",
        "PRN",
        "AUX",
        "NUL",
        *("COM" + str(n) for n in range(1, 10)),
        *("LPT" + str(n) for n in range(1, 10)),
    }
    if any(
        part.endswith((" ", ".")) or part.split(".")[0].upper() in reserved for part in path.parts
    ):
        raise ValueError("Ambiguous platform path: " + name)
    root = Path(root).resolve()
    target = root
    for part in path.parts:
        target = target / part
        if target.is_symlink() or getattr(target, "is_junction", lambda: False)():
            raise ValueError("Linked paths are not managed: " + name)
    if not target.resolve().is_relative_to(root):
        raise ValueError("Path leaves the declared root: " + name)
    return target


def write(path, value):
    """Atomically replace a private document or exact bytes."""
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    temporary = path.with_name(path.name + "." + secrets.token_hex(8) + ".tmp")
    try:
        with temporary.open("xb") as stream:
            stream.write(value if isinstance(value, bytes) else encode(value))
            stream.flush()
            os.fsync(stream.fileno())
        os.replace(temporary, path)
    finally:
        temporary.unlink(missing_ok=True)


def seal(value):
    """Bind confirmation to the exact plan displayed to the user."""
    return {**value, "plan_id": digest(value)}


def unseal(value, schema):
    body = {key: item for key, item in value.items() if key != "plan_id"}
    if value.get("schema") != schema or value.get("plan_id") != digest(body):
        raise ValueError("Plan was changed or has an unsupported schema; plan again")
    return body
