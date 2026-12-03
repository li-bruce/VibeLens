"""Guard parser/driver isolation and attribution through real driver event types.

MongoDB events here are SDK callback inputs, not a live database acceptance run.
The existing runtime suite executes SQLite statements and transaction boundaries.
"""

from datetime import timedelta

# Select canonical source explicitly; installed Skills are outside this regression.
# ruff: noqa: E402

import json
from pathlib import Path
import subprocess
import sys
import unittest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "skills/vibelens/scripts"))

from test_database_runtime import bo_fixture
from bo_observer.adapters.python.bo_probe import BOProbe
from bo_observer.data import query_shapes
from bo_observer.data.runtime import BODataRuntime, bo_query_shape, _bo_sql_access
from bo_observer.observation.observation_scope import bo_internal
from bo_observer.protocol import schema_check


class ModuleBoundaryTests(unittest.TestCase):
    def isolated_import(self, module, exercise=""):
        """A fresh interpreter exposes accidental imports hidden by the test runner."""
        code = (
            "import json,sys; "
            f"sys.path.insert(0,{str(ROOT / 'skills/vibelens/scripts')!r}); "
            f"import {module}; {exercise}; print(json.dumps(sorted(sys.modules)))"
        )
        result = subprocess.run(
            [sys.executable, "-B", "-X", "utf8", "-c", code],
            cwd=ROOT,
            capture_output=True,
            text=True,
            encoding="utf-8",
            check=True,
        )
        return json.loads(result.stdout)

    def test_query_analysis_runs_without_runtime_or_driver_imports(self):
        modules = self.isolated_import(
            "bo_observer.data.query_shapes",
            "assert bo_observer.data.query_shapes.bo_query_shape("
            "\"SELECT * FROM files WHERE name='private'\")[1] == ['table:files']",
        )
        forbidden = (
            "bo_observer.data.runtime",
            "bo_observer.web",
            "bo_observer.adapters",
            "bo_stategraph",
            "sqlalchemy",
            "pymongo",
        )
        self.assertFalse([name for name in modules if name.startswith(forbidden)])

    def test_importing_driver_hooks_does_not_load_optional_drivers_or_runtime(self):
        modules = self.isolated_import("bo_observer.data.driver_listeners", "pass")
        forbidden = ("sqlalchemy", "pymongo", "bo_observer.data.runtime", "bo_observer.web")
        self.assertFalse([name for name in modules if name.startswith(forbidden)])

    def test_existing_query_imports_refer_to_the_same_functions(self):
        self.assertIs(bo_query_shape, query_shapes.bo_query_shape)
        self.assertIs(_bo_sql_access, query_shapes._bo_sql_access)


class DriverAttributionTests(unittest.TestCase):
    def setUp(self):
        from pymongo.monitoring import (
            CommandStartedEvent,
            CommandSucceededEvent,
            CommandFailedEvent,
        )

        self.started_type = CommandStartedEvent
        self.succeeded_type = CommandSucceededEvent
        self.failed_type = CommandFailedEvent
        self.events, self.other_events = [], []
        project, config = bo_fixture()
        config["operations"][0]["action"] = "write"
        self.probe = BOProbe(
            project, "driver-test", sink=lambda body, kind: self.events.append(body)
        )
        self.other_probe = BOProbe(
            project, "driver-other", sink=lambda body, kind: self.other_events.append(body)
        )
        self.runtime = BODataRuntime(self.probe, config)
        self.other = BODataRuntime(self.other_probe, config)
        self.connection = object()
        self.listener = self.runtime.pymongo_listener(self.connection)
        self.other_listener = self.other.pymongo_listener(self.connection)

    def tearDown(self):
        self.runtime.close()
        self.other.close()
        self.probe.close()
        self.other_probe.close()

    def started(self, request):
        return self.started_type(
            {"insert": "files", "documents": [{"name": "private-body"}]},
            "project",
            request,
            ("localhost", 27017),
            request,
        )

    def succeeded(self, request, reply=None):
        return self.succeeded_type(
            timedelta(milliseconds=2),
            reply or {"ok": 1, "n": 1},
            "insert",
            request,
            ("localhost", 27017),
            request,
        )

    def flush(self):
        self.assertTrue(self.probe.flush())
        self.assertTrue(self.other_probe.flush())
        self.assertEqual(self.runtime.bo_errors, 0)
        self.assertEqual(self.other.bo_errors, 0)
        for event in self.events + self.other_events:
            schema_check(event, "event")

    def test_listeners_keep_exact_runtime_scope_and_observer_exclusion(self):
        # A shared driver can have listeners from several observers. Only the
        # currently owning runtime may attribute its command, even on one thread.
        with self.runtime.operation("query"):
            self.listener.started(self.started(1))
            self.other_listener.started(self.started(1))
        self.listener.succeeded(self.succeeded(1))
        self.other_listener.succeeded(self.succeeded(1))
        self.flush()
        self.assertEqual([event["phase"] for event in self.events], ["enter", "return"])
        self.assertEqual(self.events[0]["call_id"], self.events[1]["call_id"])
        self.assertEqual(self.events[1]["outputs"]["targets"], ["collection:files"])
        self.assertFalse(self.other_events)

        self.listener.started(self.started(2))  # No active operation.
        with bo_internal(), self.runtime.operation("query"):
            self.listener.started(self.started(3))
        self.runtime.exclude_connection(self.connection)
        with self.runtime.operation("query"):
            self.listener.started(self.started(4))
        for request in (2, 3, 4):
            self.listener.succeeded(self.succeeded(request))
        self.flush()
        self.assertEqual(len(self.events), 2)
        self.assertNotIn("private-body", json.dumps(self.events))

    def test_driver_terminal_errors_close_the_original_call_without_reply_bodies(self):
        with self.runtime.operation("query"):
            self.listener.started(self.started(11))
        self.listener.succeeded(
            self.succeeded(
                11,
                {
                    "ok": 1,
                    "n": 1,
                    "writeErrors": [{"errmsg": "private-error", "code": 11000}],
                },
            )
        )
        with self.runtime.operation("query"):
            self.listener.started(self.started(12))
        self.listener.failed(
            self.failed_type(
                timedelta(milliseconds=1),
                {"errmsg": "private-error"},
                "insert",
                12,
                ("localhost", 27017),
                12,
            )
        )
        self.flush()
        self.assertEqual(
            [event["phase"] for event in self.events], ["enter", "error", "enter", "error"]
        )
        self.assertEqual(self.events[1]["outputs"]["status"], "partial_failure")
        self.assertEqual(self.events[3]["outputs"]["error_type"], "DatabaseCommandError")
        self.assertEqual(self.events[0]["call_id"], self.events[1]["call_id"])
        self.assertEqual(self.events[2]["call_id"], self.events[3]["call_id"])
        self.assertNotIn("private-error", json.dumps(self.events))
        self.assertFalse(self.listener.bo_pending)


if __name__ == "__main__":
    unittest.main()
