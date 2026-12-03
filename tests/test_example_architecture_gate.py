"""Shipped example acceptance includes strict managed-source ownership checks."""

# Load canonical tool code explicitly; installed Skills are unrelated to this gate.
# ruff: noqa: E402

import hashlib
import json
from pathlib import Path
import sys
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[1]
SCRIPTS = ROOT / "skills/vibelens/scripts"
sys.path.insert(0, str(SCRIPTS))
from bo_observer.workflow.sync_verify import run_command


def architecture_commands(example):
    """Read the commands that verification actually executes before acceptance."""
    config = json.loads((ROOT / "examples" / example / "sync.json").read_text(encoding="utf-8"))
    return [
        command
        for command in config["test_commands"]
        if any(value.endswith("/architecture_guard.py") for value in command)
    ]


class ExampleArchitectureGateTests(unittest.TestCase):
    def test_both_examples_include_one_strict_architecture_check(self):
        for example in ("delivery", "team-archive"):
            with self.subTest(example=example):
                commands = architecture_commands(example)
                self.assertEqual(len(commands), 1)
                self.assertIn("check", commands[0])
                self.assertNotIn("seal", commands[0])

    def test_archive_command_rejects_managed_tampering_without_resealing(self):
        commands = architecture_commands("team-archive")
        self.assertEqual(len(commands), 1)
        # Use the canonical implementation of the copied facade; all remaining
        # argv and subprocess behavior come from the real archive configuration.
        command = [
            (
                str(SCRIPTS / "architecture_guard.py")
                if argument.endswith("/architecture_guard.py")
                else argument
            )
            for argument in commands[0]
        ]
        with tempfile.TemporaryDirectory(dir=ROOT / ".validation") as folder:
            project = Path(folder)
            managed = project / "observer.py"
            original = b"VALUE = 1\n"
            managed.write_bytes(original)
            ownership = {
                "schema_version": 1,
                "scan": ["observer.py"],
                "layers": {"observer": {"paths": ["observer.py"], "allows": ["observer"]}},
                "managed_paths": ["observer.py"],
                "managed_hashes": {"observer.py": hashlib.sha256(original).hexdigest()},
            }
            manifest = project / "ownership.json"
            manifest.write_text(json.dumps(ownership), encoding="utf-8")
            before = manifest.read_bytes()
            baseline = run_command(project, command, project / "before.json", 30)
            self.assertEqual(baseline["exit_code"], 0, baseline)
            managed.write_text("VALUE = 2\n", encoding="utf-8")
            failed = run_command(project, command, project / "failure.json", 30)
            self.assertNotEqual(failed["exit_code"], 0, failed)
            result = json.loads(failed["stdout"])
            self.assertFalse(result["valid"])
            self.assertTrue(
                any(
                    error.get("managed_file_changed") == "observer.py" for error in result["errors"]
                ),
                result,
            )
            self.assertEqual(manifest.read_bytes(), before)
            managed.write_bytes(original)
            retest = run_command(project, command, project / "retest.json", 30)
            self.assertEqual(retest["exit_code"], 0, retest)


if __name__ == "__main__":
    unittest.main()
