"""Reviewed project provider selection with recoverable, exact-byte upgrades."""

from base64 import b64decode, b64encode
import json
import os
from pathlib import Path
import subprocess
import sys
import time
import uuid

from . import provider_versions as versions
from .lifecycle_io import digest, encode, inside, read, seal, unseal, write

SCHEMA = "vibelens-upgrade-plan/v1"
ACTIVE = ".stategraph/toolchain/upgrade-active.json"


def worker(provider, root, operation, options):
    """Run candidate compatibility code without mixing it with imported old modules."""
    command = [
        sys.executable,
        "-B",
        "-X",
        "utf8",
        str(Path(__file__).with_name("upgrade_worker.py")),
        str(provider),
        str(root),
        operation,
        json.dumps(options),
    ]
    result = subprocess.run(command, capture_output=True, text=True, encoding="utf-8", timeout=120)
    if result.returncode:
        raise ValueError("Candidate compatibility check failed: " + result.stderr[-6000:])
    return json.loads(result.stdout)


def state(root, name):
    path = inside(root, name)
    return digest(path.read_bytes()) if path.exists() else None


def require_idle(root):
    if inside(root, ACTIVE).exists():
        raise ValueError("An interrupted provider upgrade needs upgrade-recover first")


def plan(root, installed, candidate, *, options=None):
    """Check native compatibility and expose every changed file before approval."""
    root = Path(root).resolve()
    require_idle(root)
    current = versions.selected(root, installed)
    target = versions.identity(candidate)
    if versions.version(target["version"]) < versions.version(current["version"]):
        raise ValueError("Downgrades need a separate migration; retain the current provider")
    options = options or {}
    reviewed = worker(target["path"], root, "plan", options)
    inputs = {name: state(root, name) for name in reviewed["inputs"]}
    inputs[versions.POLICY] = state(root, versions.POLICY)
    changes = []
    for name, encoded in reviewed["changes"].items():
        before = state(root, name)
        after = digest(b64decode(encoded)) if encoded is not None else None
        inputs[name] = before
        if before != after:
            changes.append(
                {"path": name, "before_sha256": before, "after_sha256": after, "after": encoded}
            )
    active = None
    if (root / "sync.json").exists():
        active = read(root / "sync.json").get("active_change", ".stategraph/active.json")
        inputs[active] = state(root, active)
    return seal(
        {
            "schema": SCHEMA,
            "attempt": uuid.uuid4().hex,
            "root": str(root),
            "current": current,
            "target": target,
            "options": options,
            "inputs": inputs,
            "active_change": active,
            "changes": changes,
            "migration": reviewed["migration"],
            "acceptance": "pending: run scan, inspect, verify, accept and check with the selected provider",
        }
    )


def recover(root):
    """Roll back an interrupted transaction, refusing to overwrite concurrent edits."""
    marker = read(inside(root, ACTIVE))
    journal_path = inside(root, marker["journal"])
    journal = read(journal_path)
    if journal.get("schema") != "vibelens-upgrade-journal/v1" or journal.get("root") != str(
        Path(root).resolve()
    ):
        raise ValueError("Invalid upgrade journal")
    proposal = journal["plan"]
    unseal(proposal, SCHEMA)
    expected_path = ".stategraph/upgrades/" + proposal["plan_id"] + "/journal.json"
    changes = {item["path"]: item for item in proposal["changes"]}
    allowed = set(changes) | {versions.POLICY}
    if proposal.get("active_change"):
        allowed.add(proposal["active_change"])
    names = [item["path"] for item in journal["files"]]
    if marker["journal"] != expected_path or len(names) != len(set(names)) or set(names) != allowed:
        raise ValueError("Upgrade journal file inventory differs")
    for item in journal["files"]:
        before = (
            digest(b64decode(item["before"], validate=True)) if item["before"] is not None else None
        )
        if before != proposal["inputs"].get(item["path"]):
            raise ValueError("Upgrade journal backup differs: " + item["path"])
        if item["path"] in changes and item["after"] != changes[item["path"]]["after"]:
            raise ValueError("Upgrade journal candidate differs: " + item["path"])
        if item["path"] == versions.POLICY:
            selection = json.loads(b64decode(item["after"], validate=True))
            if selection.get("root") != str(Path(root).resolve()) or any(
                selection.get("provider", {}).get(key) != proposal["target"][key]
                for key in ("version", "fingerprint")
            ):
                raise ValueError("Upgrade journal provider differs")
        if item["path"] == proposal.get("active_change"):
            if json.loads(b64decode(item["after"], validate=True)) != {
                "change": ".stategraph/upgrades/" + proposal["plan_id"][:24] + "/change"
            }:
                raise ValueError("Upgrade journal baseline differs")
    desired = "after" if journal["status"] == "committed" else "before"
    for item in journal["files"]:
        expected = {
            digest(b64decode(item[key])) if item[key] is not None else None
            for key in ("before", "after")
        }
        if state(root, item["path"]) not in expected:
            raise ValueError("Concurrent edit retained: " + item["path"])
    for item in journal["files"]:
        path = inside(root, item["path"])
        if item[desired] is None:
            path.unlink(missing_ok=True)
        else:
            write(path, b64decode(item[desired]))
    journal["status"] = "committed" if desired == "after" else "rolled_back"
    write(journal_path, journal)
    inside(root, ACTIVE).unlink()
    return {"valid": True, "status": journal["status"], "journal": str(journal_path)}


def apply(root, installed, proposal, *, confirm, confirm_migration=False, cache=None):
    """Apply the exact approved plan and leave normal project acceptance pending."""
    unseal(proposal, SCHEMA)
    root = Path(root).resolve()
    require_idle(root)
    if str(root) != proposal["root"] or confirm != proposal["plan_id"]:
        raise ValueError("Confirm the exact upgrade plan for this project")
    if (proposal.get("migration") or {}).get("changes"):
        if not confirm_migration:
            raise ValueError("Artifact migration requires separate confirmation")
    if (
        versions.selected(root, installed) != proposal["current"]
        or versions.identity(proposal["target"]["path"]) != proposal["target"]
    ):
        raise ValueError("Provider changed after planning")
    if any(state(root, name) != expected for name, expected in proposal["inputs"].items()):
        raise ValueError("Project changed after planning; preserve edits and plan again")
    rebuilt = plan(root, installed, proposal["target"]["path"], options=proposal["options"])
    for field in ("current", "target", "inputs", "changes", "migration", "active_change"):
        if rebuilt[field] != proposal[field]:
            raise ValueError("Upgrade plan differs from canonical managed changes: " + field)
    previous = versions.retain(proposal["current"]["path"], cache)
    target = versions.retain(proposal["target"]["path"], cache)
    # Freeze the baseline with the accepted provider before the first replacement.
    change = ".stategraph/upgrades/" + proposal["plan_id"][:24] + "/change"
    command = None
    active_update = []
    if (root / "sync.json").exists():
        versions.prepare_assets(previous["path"])
        active = read(root / "sync.json").get("active_change", ".stategraph/active.json")
        active_after = (json.dumps({"change": change}, ensure_ascii=False, indent=2) + "\n").encode(
            "utf-8"
        )
        active_update = [{"path": active, "after": b64encode(active_after).decode("ascii")}]
        command = [
            sys.executable,
            "-B",
            "-X",
            "utf8",
            str(Path(previous["path"]) / "scripts/change_sync.py"),
            "begin",
            "--root",
            str(root),
            "--change",
            change,
            "--request",
            "Upgrade VibeLens provider to " + target["version"],
        ]
    selection = {
        "schema": "vibelens-toolchain/v1",
        "root": str(root),
        "choice": "upgrade",
        "provider": target,
        "decided_at": time.time(),
    }
    updates = (
        active_update
        + proposal["changes"]
        + [{"path": versions.POLICY, "after": b64encode(encode(selection)).decode("ascii")}]
    )
    files = []
    for item in updates:
        path = inside(root, item["path"])
        files.append(
            {
                "path": item["path"],
                "before": b64encode(path.read_bytes()).decode("ascii") if path.exists() else None,
                "after": item["after"],
            }
        )
    journal_name = ".stategraph/upgrades/" + proposal["plan_id"] + "/journal.json"
    journal_path = inside(root, journal_name)
    if journal_path.exists():
        raise ValueError("This upgrade attempt already has evidence; make a fresh plan")
    journal = {
        "schema": "vibelens-upgrade-journal/v1",
        "root": str(root),
        "plan": proposal,
        "previous_provider": previous,
        "files": files,
        "status": "applying",
    }
    journal_path.parent.mkdir(parents=True, exist_ok=True)
    with journal_path.open("xb") as stream:
        stream.write(encode(journal))
        stream.flush()
        os.fsync(stream.fileno())
    marker = inside(root, ACTIVE)
    marker.parent.mkdir(parents=True, exist_ok=True)
    with marker.open("xb") as stream:
        stream.write(encode({"journal": journal_name}))
        stream.flush()
        os.fsync(stream.fileno())
    try:
        if any(state(root, name) != expected for name, expected in proposal["inputs"].items()):
            raise ValueError("Project changed while preparing the upgrade")
        if command:
            result = subprocess.run(
                command,
                capture_output=True,
                text=True,
                encoding="utf-8",
                timeout=120,
                env=versions.tool_environment(previous["path"], proposal["current"]["path"]),
            )
            if result.returncode:
                raise ValueError(
                    "Accepted-provider baseline could not be retained: "
                    + (result.stdout + result.stderr)[-6000:]
                )
        for item in files[len(active_update) :]:
            path = inside(root, item["path"])
            if item["after"] is None:
                path.unlink(missing_ok=True)
            else:
                write(path, b64decode(item["after"]))
        verification = worker(target["path"], root, "check", proposal["options"])
        journal.update(status="committed", compatibility=verification)
        write(journal_path, journal)
        marker.unlink()
    except Exception:
        recover(root)
        raise
    return {
        "valid": True,
        "provider": target,
        "previous_provider": previous,
        "journal": str(journal_path),
        "change": change if (root / "sync.json").exists() else None,
        "acceptance": "pending",
        "next": "Run the existing mapping and business checks before accepting the project",
    }
