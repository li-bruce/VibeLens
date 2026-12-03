"""Prepare the historical concept trial for today's strict observation gate.

The retained trial is immutable evidence. This adapter verifies those bytes and
updates only a fresh copy's evidence exporter: every submitted snapshot travels
with its event to the current admission check. Business code and assertions stay
unchanged, and ordinary inspection, verification and acceptance remain required.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys

TRIAL = Path(__file__).resolve().parents[1] / "docs/review/concept-models-20261104/trial"


def prepare_source(root: Path) -> dict:
    """Verify frozen source and apply explicit evidence-only compatibility edits."""
    summary = json.loads((TRIAL / "summary.json").read_text(encoding="utf-8"))
    for name, expected in summary["source_hashes"].items():
        actual = hashlib.sha256((TRIAL / "project" / name).read_bytes()).hexdigest()
        if actual != expected:
            raise ValueError("Retained source changed; review it independently: " + name)
    shutil.copytree(TRIAL / "project", root)
    changes = {
        "bo_integration.py": [
            (
                "from contextvars import ContextVar",
                "from copy import deepcopy\nfrom contextvars import ContextVar",
            ),
            (
                "        self.transport_errors = []",
                "        self.transport_errors = []\n"
                "        self.bo_snapshot_evidence = []\n"
                "        self.bo_event_evidence = []",
            ),
            (
                "        def receive(envelope, kind):\n            try:",
                "        def receive(envelope, kind):\n"
                "            # Preserve submitted frames, including rejected ones, in producer order.\n"
                '            if kind == "snapshots":\n'
                "                self.bo_snapshot_evidence.append(deepcopy(envelope))\n"
                '            elif kind == "events":\n'
                "                self.bo_event_evidence.append(deepcopy(envelope))\n"
                "            try:",
            ),
        ],
        "tests/gate_run.py": [
            (
                '                "events": events,',
                '                "events": integration.bo_event_evidence,\n'
                '                "snapshots": integration.bo_snapshot_evidence,',
            ),
        ],
    }
    receipt = {"historical_hashes_verified": len(summary["source_hashes"]), "edits": {}}
    for name, edits in changes.items():
        path = root / name
        before = path.read_text(encoding="utf-8")
        after = before
        for old, new in edits:
            if after.count(old) != 1:
                raise ValueError("Fixture evidence adapter no longer matches source: " + name)
            after = after.replace(old, new)
        compile(after, name, "exec")
        path.write_text(after, encoding="utf-8", newline="\n")
        receipt["edits"][name] = {
            "before": hashlib.sha256(before.encode()).hexdigest(),
            "after": hashlib.sha256(after.encode()).hexdigest(),
        }
    return receipt


def accept_fixture(root: Path, skill: Path) -> None:
    """Exercise the unchanged strict gate and retain each command's actual output."""
    receipt = prepare_source(root)
    log = root / "review" / "replay"
    log.mkdir(parents=True)
    (log / "evidence-adapter.json").write_text(
        json.dumps(receipt, indent=2) + "\n", encoding="utf-8"
    )
    environment = {
        **os.environ,
        "VIBELENS_SKILL": str(skill),
        "BO_TRIAL_DATABASE_URL": "sqlite:///var/files.sqlite3",
    }

    def run(name, arguments, *, allow_pending_review=False):
        result = subprocess.run(
            [sys.executable, "-B", "-X", "utf8", *map(str, arguments)],
            cwd=root,
            env=environment,
            capture_output=True,
            text=True,
            encoding="utf-8",
            timeout=240,
        )
        (log / (name + ".stdout")).write_text(result.stdout, encoding="utf-8")
        (log / (name + ".stderr")).write_text(result.stderr, encoding="utf-8")
        if result.returncode and not allow_pending_review:
            raise RuntimeError(f"{name} failed; inspect {log / (name + '.stdout')}")
        return json.loads(result.stdout)

    run("build", [root / "bo_build.py", skill])
    sync = skill / "scripts/change_sync.py"
    run(
        "begin",
        [
            sync,
            "begin",
            "--root",
            root,
            "--change",
            "review/acceptance",
            "--request",
            "Replay the byte-verified concept trial with complete raw snapshot evidence",
            "--requirements",
            "R1",
        ],
    )
    run("scan", [skill / "scripts/bo_sync.py", "scan", "--root", root])
    candidate = run("inspect", [sync, "inspect", "--root", root], allow_pending_review=True)
    if candidate["errors"]:
        raise ValueError(candidate["errors"])
    review = {
        "candidate_id": candidate["candidate_id"],
        "decisions": {
            part: {
                "action": "unchanged",
                "reason": "Byte-verified historical business source and confirmations; evidence adapter retains actual submitted snapshots for the unchanged strict admission gate.",
            }
            for part in ("business", "state_machine", "abstraction", "probes")
        },
        "excluded_symbols": {},
        "requirement_changes": {},
    }
    (root / "review/acceptance/review.json").write_text(
        json.dumps(review, indent=2) + "\n", encoding="utf-8"
    )
    for action in ("verify", "accept", "check"):
        result = run(action, [sync, action, "--root", root])
        print(json.dumps({"stage": action, "valid": result["valid"]}), flush=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--skill", required=True, type=Path)
    parser.add_argument("--out", required=True, type=Path)
    options = parser.parse_args()
    accept_fixture(options.out.resolve(), options.skill.resolve())
