"""Exercise the new upgrader against the frozen v0.16.0 delivery approval.

Run from the repository root after preparing .validation/lifecycle-base-provider.
All writes remain in a new temporary project; the shipped example is unchanged.
"""

import io
import hashlib
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import zipfile

ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(ROOT / "skills/vibelens/scripts"))
sys.path.insert(0, str(ROOT / "tools"))
from bo_observer.delivery import project_upgrades, provider_versions


def main():
    old = ROOT / ".validation/lifecycle-base-provider/skills/vibelens"
    current = ROOT / "skills/vibelens"
    output = ROOT / ".validation/project-lifecycle-accepted-upgrade.json"
    archive = subprocess.check_output(["git", "archive", "--format=zip", "v0.16.0", "examples/delivery"], cwd=ROOT)
    with tempfile.TemporaryDirectory(prefix="lifecycle-accepted-", dir=ROOT / ".validation") as temporary:
        workspace = Path(temporary)
        with zipfile.ZipFile(io.BytesIO(archive)) as package:
            package.extractall(workspace)
        project = workspace / "examples/delivery"
        # Reuse the exact locked local bytes; the exercise needs no CDN/cache writes.
        for name in ("integrations/bo_view", "observer_generated/static"):
            destination = project / name
            lock = json.loads((destination / "dependencies.lock.json").read_text())
            for entry in lock["assets"]:
                data = (current / "assets/stategraph-viewer" / entry["name"]).read_bytes()
                assert hashlib.sha256(data).hexdigest() == entry["sha256"]
                (destination / entry["name"]).write_bytes(data)
        shutil.copytree(project / ".release/stategraph", project / ".stategraph")
        shutil.copyfile(project / ".release/manifest.json", project / "observer_generated/manifest.json")
        environment = provider_versions.tool_environment(old, current)
        before = subprocess.run([sys.executable, "-B", "-X", "utf8", str(old / "scripts/change_sync.py"), "check", "--root", str(project)], env=environment, capture_output=True, text=True, encoding="utf-8")
        report = {"before_exit": before.returncode, "before_output": before.stdout + before.stderr}
        if before.returncode:
            output.write_text(json.dumps(report, indent=2), encoding="utf-8")
            raise RuntimeError("Frozen approval does not match; no upgrade attempted")
        proposal = project_upgrades.plan(project, old, current, options={"runtime": "observer_generated/runtime", "viewers": ["integrations/bo_view", "observer_generated/static"]})
        # The archived provider uses the same locked parser as the current repo.
        # Only the parser packages are shared; code and baseline come from v0.16.0.
        os.environ["BO_ADAPTER_HOME"] = environment["BO_ADAPTER_HOME"]
        result = project_upgrades.apply(project, old, proposal, confirm=proposal["plan_id"], cache=ROOT / ".validation/lifecycle-provider-cache")
        journal = json.loads(Path(result["journal"]).read_text(encoding="utf-8"))
        baseline = json.loads((project / result["change"] / "baseline.json").read_text(encoding="utf-8"))
        report.update(valid=True, changed_files=[entry["path"] for entry in proposal["changes"]], acceptance=result["acceptance"], journal_status=journal["status"], baseline_id=baseline["id"], previous_version=result["previous_provider"]["version"], selected_version=result["provider"]["version"])
        output.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
        print(json.dumps({key: value for key, value in report.items() if key != "before_output"}, ensure_ascii=False))


if __name__ == "__main__":
    main()
