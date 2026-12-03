"""Keep historical evidence immutable and retain actual state frames in CI replay."""

# Select the repository's maintained tooling before importing its fixture helper.
# ruff: noqa: E402

import ast
from copy import deepcopy
import hashlib
from pathlib import Path
import sys
import tempfile
from types import SimpleNamespace
import unittest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "tools"))
from concept_browser_fixture import TRIAL, prepare_source


class ConceptBrowserFixtureTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.project = Path(self.temp.name) / "project"
        self.receipt = prepare_source(self.project)

    def test_business_and_historical_sources_are_unchanged(self):
        changed = []
        for source in (TRIAL / "project").rglob("*"):
            if (
                source.is_file()
                and source.read_bytes()
                != (self.project / source.relative_to(TRIAL / "project")).read_bytes()
            ):
                changed.append(source.relative_to(TRIAL / "project").as_posix())
        self.assertEqual(sorted(changed), ["bo_integration.py", "tests/gate_run.py"])
        for name, hashes in self.receipt["edits"].items():
            original = (TRIAL / "project" / name).read_text(encoding="utf-8")
            self.assertEqual(hashlib.sha256(original.encode()).hexdigest(), hashes["before"])

    def test_snapshot_export_keeps_order_and_failed_admission_evidence(self):
        # Execute the generated transport callback with a receipt-only sink. This
        # catches endpoint-kind drift without needing a browser or database server.
        tree = ast.parse((self.project / "bo_integration.py").read_text(encoding="utf-8"))
        callback = next(
            item
            for item in ast.walk(tree)
            if isinstance(item, ast.FunctionDef) and item.name == "receive"
        )
        state = SimpleNamespace(bo_snapshot_evidence=[], bo_event_evidence=[], transport_errors=[])

        def sink(envelope, kind):
            if envelope.get("reject"):
                raise ValueError("Rejected by actual admission")
            # The observer may enrich its history copy. Gate evidence remains
            # the submitted protocol envelope, without viewer-only sequence keys.
            envelope["stream_id"] = "observer-history"
            return {"accepted": True}

        namespace = {"self": state, "session": SimpleNamespace(bo_sink=sink), "deepcopy": deepcopy}
        exec(
            compile(ast.Module(body=[callback], type_ignores=[]), "fixture-callback", "exec"),
            namespace,
        )
        receive = namespace["receive"]
        frame = {"evidence_id": "first", "machine": {"state": "active"}}
        receive({"id": "event"}, "events")
        receive(frame, "snapshots")
        frame["machine"]["state"] = "changed later"
        with self.assertRaisesRegex(ValueError, "Rejected"):
            receive({"evidence_id": "second", "reject": True}, "snapshots")
        self.assertEqual(
            [row["evidence_id"] for row in state.bo_snapshot_evidence], ["first", "second"]
        )
        self.assertEqual(state.bo_snapshot_evidence[0]["machine"]["state"], "active")
        self.assertEqual(len(state.transport_errors), 1)
        self.assertEqual(state.bo_event_evidence, [{"id": "event"}])

    def test_raw_snapshot_list_is_forwarded_without_reconstruction(self):
        tree = ast.parse((self.project / "tests/gate_run.py").read_text(encoding="utf-8"))
        fields = [
            value
            for item in ast.walk(tree)
            if isinstance(item, ast.Dict)
            for key, value in zip(item.keys, item.values)
            if isinstance(key, ast.Constant) and key.value == "snapshots"
        ]
        self.assertEqual(len(fields), 1)
        self.assertEqual(ast.unparse(fields[0]), "integration.bo_snapshot_evidence")


if __name__ == "__main__":
    unittest.main()
