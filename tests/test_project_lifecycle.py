"""Executable export and upgrade regressions using real native adapters."""

from base64 import b64encode
from copy import deepcopy
import io
import json
import os
from pathlib import Path
import shutil
import sys
import tempfile
import unittest
from unittest.mock import patch
import zipfile

ROOT = Path(__file__).resolve().parents[1]
SKILL = ROOT / "skills/vibelens"
sys.path.insert(0, str(SKILL / "scripts"))
sys.path.insert(0, str(ROOT / "tools"))
from bo_observer.delivery import clean_export as export
from bo_observer.delivery import integration, management
from bo_observer.delivery import project_upgrades as upgrades
from bo_observer.delivery import provider_versions as versions
from bo_observer.delivery.lifecycle_io import digest, read, write, seal
from bo_observer.control.scope import ControlScope


def manage(root, command, message, *args, who="one", host="test"):
    """Run the installed entrypoint and capture the same JSON a coding agent sees."""
    with patch("sys.stdout", new_callable=io.StringIO) as output:
        code = management.main(
            [
                command,
                "--root",
                str(root),
                "--host",
                host,
                "--conversation",
                who,
                "--message",
                message,
                "--offline",
                *args,
            ]
        )
    return code, json.loads(output.getvalue())


class ExportTests(unittest.TestCase):
    def setUp(self):
        (ROOT / ".validation").mkdir(exist_ok=True)
        self.folder = tempfile.TemporaryDirectory(dir=ROOT / ".validation")
        self.addCleanup(self.folder.cleanup)
        self.base = Path(self.folder.name)
        self.root = self.base / "project"
        self.root.mkdir()
        self.out = self.base / "clean-project"

    def fixture(self, javascript=False):
        if javascript:
            app = 'import {bo_probe} from "./bo_probe.mjs";\nimport {advance} from "./engine.mjs";\nexport function upload(){ bo_probe(); return advance("draft"); }\n'
            sources = {
                "app.mjs": app,
                "engine.mjs": 'export function advance(s){ if(s!=="draft") throw Error("invalid"); return "shared"; }\n',
                "bo_probe.mjs": "export function bo_probe(){}\n",
                "test.mjs": 'import {upload} from "./app.mjs"; import assert from "node:assert/strict"; assert.equal(upload(),"shared");\n',
            }
            file, remove, keep, command = (
                "app.mjs",
                "bo_probe.mjs",
                "engine.mjs",
                ["node", "test.mjs"],
            )
            replacements = [
                {"before": 'import {bo_probe} from "./bo_probe.mjs";\n', "after": ""},
                {"before": "bo_probe(); ", "after": ""},
            ]
        else:
            app = 'from bo_probe import observe\nfrom engine import advance\n\ndef upload():\n    observe("upload")\n    return advance("draft")\n'
            sources = {
                "app.py": app,
                "engine.py": 'def advance(state):\n    if state != "draft":\n        raise ValueError("invalid transition")\n    return "shared"\n',
                "bo_probe.py": "def observe(name):\n    pass\n",
                "test_app.py": 'from app import upload\nassert upload() == "shared"\nfrom engine import advance\ntry:\n    advance("shared")\n    raise AssertionError("guard removed")\nexcept ValueError:\n    pass\n',
            }
            file, remove, keep, command = (
                "app.py",
                "bo_probe.py",
                "engine.py",
                ["{python}", "test_app.py"],
            )
            replacements = [
                {"before": "from bo_probe import observe\n", "after": ""},
                {"before": '    observe("upload")\n', "after": ""},
            ]
        for name, text in sources.items():
            write(self.root / name, text.encode())
        return {
            "schema": "vibelens-export-recipe/v1",
            "description": "Share a file after its native state transition.",
            "observation_review": "Remove the upload probe and its observation module.",
            "native_execution": "The native engine retains the state transition guard.",
            "source_roots": list(sources),
            "remove": [remove],
            "native_keep": [keep],
            "edits": [
                {
                    "path": file,
                    "sha256": digest(app.encode()),
                    "reason": "Remove observation-only import and call",
                    "replacements": replacements,
                }
            ],
            "observation_identifiers": [],
            "install": ["Uses the language standard library."],
            "run": ["Import the upload operation from app."],
            "tests": [command],
        }

    def test_python_export_runs_without_observer_and_preserves_original(self):
        recipe = self.fixture()
        before = export.inventory(self.root, recipe)
        plan = export.plan(self.root, recipe, self.out)
        self.assertFalse(self.out.exists())
        result = export.apply(self.root, plan)
        self.assertTrue(result["valid"], result)
        self.assertEqual(export.inventory(self.root, recipe), before)
        self.assertFalse((self.out / "bo_probe.py").exists())
        self.assertEqual(
            (self.out / "engine.py").read_bytes(), (self.root / "engine.py").read_bytes()
        )
        self.assertTrue((self.out / "VIBELENS_EXPORT.md").exists())

    def test_node_export_runs_without_observer(self):
        result = export.apply(self.root, export.plan(self.root, self.fixture(True), self.out))
        self.assertTrue(result["valid"], result)
        self.assertFalse((self.out / "bo_probe.mjs").exists())

    def test_real_python_executor_keeps_transition_and_guard_validation(self):
        from test_multilanguage import project_fixture

        project = project_fixture(self.root)
        recipe = self.fixture()
        integration.install(self.root, "python")
        native = [
            "bo_stategraph/" + name
            for name in ("bo_executor.py", "bo_contracts.py", "bo_models.py")
        ]
        recipe["source_roots"] += native + ["machine.json", "test_native.py"]
        recipe["native_keep"] += native + ["machine.json"]
        write(self.root / "machine.json", project["model"]["machine"])
        write(
            self.root / "test_native.py",
            b"""import json
from pathlib import Path
from bo_stategraph.bo_executor import BOExecutor
machine = json.loads(Path("machine.json").read_text())
engine = BOExecutor(machine, {"available": lambda context, payload: context["slots"] > 0})
assert engine.step("pending", "start", {"slots": 1})["state"] == "running"
assert engine.step("pending", "start", {"slots": 0})["state"] == "waiting"
try:
    engine.step("pending", "start", {"slots": -1})
    raise AssertionError("value constraint was lost")
except ValueError:
    pass
""",
        )
        recipe["tests"].append(["{python}", "test_native.py"])
        result = export.apply(self.root, export.plan(self.root, recipe, self.out))
        self.assertTrue(result["valid"], result)

    def test_mixed_javascript_adapter_exports_native_execution_only(self):
        from test_multilanguage import project_fixture

        project = project_fixture(self.root)
        recipe = self.fixture(True)
        mixed = (SKILL / "scripts/bo_observer/adapters/javascript/bo_runtime.mjs").read_text(
            encoding="utf-8"
        )
        boundary = (
            "/** Copy declared capture fields only, with bounded values and JSON-safe numbers. */"
        )
        suffix = mixed[mixed.index(boundary) :]
        write(self.root / "native.mjs", mixed.encode())
        write(self.root / "machine.json", project["model"]["machine"])
        write(
            self.root / "test_native.mjs",
            b"""import {BOExecutor} from "./native.mjs";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const m = JSON.parse(readFileSync("machine.json", "utf8"));
const engine = new BOExecutor(m, {available: context => context.slots > 0});
assert.equal(engine.step("pending", "start", {slots:1}).state, "running");
assert.equal(engine.step("pending", "start", {slots:0}).state, "waiting");
assert.throws(() => engine.step("pending", "start", {slots:-1}));
""",
        )
        recipe["source_roots"] += ["native.mjs", "machine.json", "test_native.mjs"]
        recipe["native_keep"].append("machine.json")
        recipe["edits"].append(
            {
                "path": "native.mjs",
                "sha256": digest(mixed.encode()),
                "reason": "Keep native executor and validators; remove observation transport and capture exports",
                "replacements": [{"before": suffix, "after": ""}],
            }
        )
        recipe["observation_identifiers"] += ["BOProbe", "bo_selected", "bo_use_context_store"]
        recipe["tests"].append(["node", "test_native.mjs"])
        result = export.apply(self.root, export.plan(self.root, recipe, self.out))
        self.assertTrue(result["valid"], result)

    def test_stale_source_and_new_file_require_replanning(self):
        recipe = self.fixture()
        proposal = export.plan(self.root, recipe, self.out)
        write(self.root / "engine.py", b"# changed\n")
        with self.assertRaisesRegex(ValueError, "changed"):
            export.apply(self.root, proposal)
        self.assertFalse(self.out.exists())

    def test_residual_hook_and_native_removal_fail(self):
        recipe = self.fixture()
        recipe["edits"] = []
        with self.assertRaisesRegex(ValueError, "validation"):
            export.plan(self.root, recipe, self.out)
        recipe = self.fixture()
        recipe["remove"].append("engine.py")
        with self.assertRaisesRegex(ValueError, "Native"):
            export.plan(self.root, recipe, self.out)

    def test_wrong_edit_hash_duplicate_match_and_invalid_syntax_fail(self):
        for mutation in ("hash", "duplicate", "syntax"):
            recipe = self.fixture()
            edit = recipe["edits"][0]
            if mutation == "hash":
                edit["sha256"] = "wrong"
            elif mutation == "duplicate":
                edit["replacements"][0]["before"] = "\n"
            else:
                edit["replacements"].append(
                    {"before": '    return advance("draft")', "after": "    return ("}
                )
            with self.assertRaises(ValueError):
                export.plan(self.root, recipe, self.out)

    def test_failed_business_test_retains_failure_and_does_not_publish(self):
        recipe = self.fixture()
        write(self.root / "test_app.py", b'raise AssertionError("business failure")\n')
        result = export.apply(self.root, export.plan(self.root, recipe, self.out))
        self.assertFalse(result["valid"])
        self.assertFalse(self.out.exists())
        self.assertIn("business failure", result["tests"][0]["output"])
        self.assertTrue(Path(result["path"], "vibelens-export-report.json").exists())

    def test_source_mutation_by_test_is_detected(self):
        recipe = self.fixture()
        write(
            self.root / "test_app.py",
            b'from pathlib import Path\nPath("app.py").write_text("pass")\n',
        )
        result = export.apply(self.root, export.plan(self.root, recipe, self.out))
        self.assertFalse(result["valid"])
        self.assertIn("modified exported source", result["error"])

    def test_export_only_delivers_reviewed_files_even_when_tests_generate_files(self):
        recipe = self.fixture()
        write(
            self.root / "test_app.py",
            b"""from pathlib import Path
from app import upload
assert upload() == "shared"
Path(".env").write_text("fixture-only")
Path("generated.py").write_text("print('extra build output')")
Path("node_modules").mkdir()
Path("node_modules/temporary.js").write_text("console.log('dependency')")
print("test-only output")
""",
        )
        plan = export.plan(self.root, recipe, self.out)
        report = export.apply(self.root, plan)
        self.assertTrue(report["valid"], report)
        delivered = {p.relative_to(self.out).as_posix() for p in self.out.rglob("*") if p.is_file()}
        self.assertEqual(delivered, set(plan["outputs"]) | export.RESERVED)
        self.assertNotIn("test-only output", (self.out / "vibelens-export-report.json").read_text())

    def test_export_requires_matching_request_output_and_original_review_session(self):
        recipe = self.fixture()
        write(self.root / "recipe.json", recipe)
        for who in ("one", "two"):
            management.session(self.root, "test", who, "/vibelens start", startup=True)
        plan = ["--plan-file", ".stategraph/toolchain/plans/review.json"]
        options = [*plan, "--recipe", str(self.root / "recipe.json"), "--out", str(self.out)]
        request = f'/vibelens export "{self.out}"'
        for message in ("/vibelens version", request + ".other"):
            code, result = manage(self.root, "export-plan", message, *options)
            self.assertEqual(code, 1, result)
        code, result = manage(self.root, "export-plan", request, *options)
        self.assertEqual(code, 0, result)
        for who, message in (
            ("two", request),
            ("one", "/vibelens version"),
            ("one", request + ".other"),
        ):
            code, result = manage(self.root, "export-apply", message, *plan, who=who)
            self.assertEqual(code, 1, result)
            self.assertFalse(self.out.exists())
        code, result = manage(self.root, "export-apply", request, *plan)
        self.assertEqual(code, 0, result)
        self.assertTrue(self.out.exists())

    def test_end_control_invalidates_lifecycle_and_previously_reviewed_plans(self):
        scope = ControlScope(self.root, "test")
        scope.activate("/vibelens start", "demo", "one")
        management.session(self.root, "test", "one", "/vibelens start", startup=True)
        write(self.root / "recipe.json", self.fixture())
        plan = ["--plan-file", ".stategraph/toolchain/plans/review.json"]
        request = f"/vibelens export {self.out}"
        code, result = manage(
            self.root,
            "export-plan",
            request,
            *plan,
            "--recipe",
            str(self.root / "recipe.json"),
            "--out",
            str(self.out),
        )
        self.assertEqual(code, 0, result)
        scope.end("/vibelens end", "one")
        with self.assertRaises(ValueError):
            management.session(self.root, "test", "one", "/vibelens version")
        management.session(self.root, "test", "one", "/vibelens start", startup=True)
        code, result = manage(self.root, "export-apply", request, *plan)
        self.assertEqual(code, 1, result)
        self.assertFalse(self.out.exists())

    def test_output_path_and_secrets_boundary(self):
        recipe = self.fixture()
        for destination in (self.root / "export", self.base, self.root):
            with self.assertRaises(ValueError):
                export.plan(self.root, recipe, destination)
        write(self.root / ".env", b"SECRET=value")
        write(self.root / "node_modules/pkg/index.js", b"ignored")
        recipe["source_roots"] += [".env", "node_modules"]
        proposal = export.plan(self.root, recipe, self.out)
        self.assertNotIn(".env", proposal["inputs"])
        self.assertFalse(any("node_modules" in p for p in proposal["inputs"]))

    def test_export_rejects_retained_agent_observation_instructions(self):
        recipe = self.fixture()
        write(self.root / "AGENTS.md", b"Always use $vibelens and maintain the observer.\n")
        recipe["source_roots"].append("AGENTS.md")
        with self.assertRaisesRegex(ValueError, "validation"):
            export.plan(self.root, recipe, self.out)
        recipe["remove"].append("AGENTS.md")
        self.assertIn("AGENTS.md", export.plan(self.root, recipe, self.out)["removed"])


class ProviderTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        (ROOT / ".validation").mkdir(exist_ok=True)
        cls.folder = tempfile.TemporaryDirectory(dir=ROOT / ".validation")
        cls.addClassCleanup(cls.folder.cleanup)
        cls.cache = Path(cls.folder.name) / "cache"
        cls.old = Path(versions.retain(SKILL, cls.cache)["path"])
        cls.current_version = versions.identity(cls.old)["version"]
        major, minor, patch_number = versions.version(cls.current_version)
        cls.next_version = f"{major}.{minor}.{patch_number + 1}"
        cls.new = Path(cls.folder.name) / "candidate"
        shutil.copytree(cls.old, cls.new)
        path = cls.new / "SKILL.md"
        path.write_text(
            path.read_text(encoding="utf-8").replace(
                f'version: "{cls.current_version}"', f'version: "{cls.next_version}"'
            ),
            encoding="utf-8",
        )
        runtime = cls.new / "scripts/bo_upgrade.py"
        runtime.write_text(
            runtime.read_text(encoding="utf-8").replace(
                f'RELEASE = "{cls.current_version}"', f'RELEASE = "{cls.next_version}"'
            ),
            encoding="utf-8",
        )
        probe = cls.new / "scripts/bo_observer/adapters/python/bo_capture.py"
        probe.write_bytes(probe.read_bytes() + b"\n# Candidate release regression fixture.\n")

    def setUp(self):
        self.folder = tempfile.TemporaryDirectory(dir=ROOT / ".validation")
        self.addCleanup(self.folder.cleanup)
        self.root = Path(self.folder.name)

    def native(self):
        with patch.object(integration, "canonical_scripts", return_value=self.old / "scripts"):
            integration.install(self.root, "python")

    def test_keep_pins_owned_bytes_and_does_not_affect_another_project(self):
        result = versions.select(self.root, self.old, "keep", self.cache)
        self.assertEqual(versions.selected(self.root, self.new), result["provider"])
        other = self.root / "other"
        other.mkdir()
        self.assertEqual(versions.selected(other, self.new)["version"], self.next_version)

    def test_parser_environment_shares_only_identical_dependency_lock(self):
        environment = versions.tool_environment(self.old, SKILL)
        self.assertEqual(environment["VIBELENS_SKILL"], str(self.old))
        self.assertEqual(
            environment["BO_ADAPTER_HOME"], str(SKILL / "scripts/bo_observer/adapters/javascript")
        )

    def test_legacy_managed_copy_upgrades_with_explicit_runtime_path(self):
        import bo_upgrade

        bo_upgrade.apply(self.root, runtime="observer_runtime", source=self.old / "scripts")
        with self.assertRaisesRegex(ValueError, "declared runtime"):
            upgrades.plan(self.root, self.old, self.new)
        plan = upgrades.plan(self.root, self.old, self.new, options={"runtime": "observer_runtime"})
        result = upgrades.apply(
            self.root, self.old, plan, confirm=plan["plan_id"], cache=self.cache
        )
        self.assertTrue(result["valid"])
        self.assertEqual(
            read(self.root / "bo_stategraph/runtime-version.json")["release"], self.next_version
        )

    def test_offline_is_unknown_and_does_not_rewrite_project(self):
        report = versions.status(self.root, self.old, offline=True)
        self.assertIsNone(report["update_available"])
        self.assertFalse(report["prompt"])
        self.assertEqual(list(self.root.iterdir()), [])

    def release(self, number=None):
        number = number or self.next_version
        base = "https://github.com/li-bruce/VibeLens/releases/download/v" + number + "/"
        return {
            "tag_name": "v" + number,
            "body": "Native capture fixes",
            "assets": [
                {"name": n, "browser_download_url": base + n}
                for n in ["manifest.json", "vibelens-v" + number + ".zip"]
            ],
        }

    def test_update_asks_by_default_and_cache_and_keep_suppress_repeat(self):
        with patch.object(
            versions, "fetch", return_value=json.dumps(self.release()).encode()
        ) as fetch:
            first = versions.status(self.root, self.old, now=100)
            self.assertTrue(first["prompt"])
            self.assertEqual(first["default"], "ask")
            second = versions.status(self.root, self.old, now=101)
            self.assertEqual(second["source"], "cache")
            self.assertEqual(fetch.call_count, 1)
            versions.select(self.root, self.old, "keep", self.cache)
            self.assertFalse(versions.status(self.root, self.old, now=102)["prompt"])

    def test_network_error_retains_provider_and_does_not_claim_latest(self):
        with patch.object(versions, "fetch", side_effect=OSError("offline")):
            result = versions.status(self.root, self.old)
        self.assertEqual(result["provider"]["version"], self.current_version)
        self.assertIsNone(result["update_available"])

    def test_upgrade_requires_confirmation_then_updates_real_native_adapter(self):
        self.native()
        write(self.root / "bo_stategraph/config/views/personal.json", {"position": [1, 2]})
        before = (self.root / "bo_stategraph/bo_capture.py").read_bytes()
        plan = upgrades.plan(self.root, self.old, self.new)
        with self.assertRaisesRegex(ValueError, "Confirm"):
            upgrades.apply(self.root, self.old, plan, confirm="", cache=self.cache)
        self.assertEqual((self.root / "bo_stategraph/bo_capture.py").read_bytes(), before)
        result = upgrades.apply(
            self.root, self.old, plan, confirm=plan["plan_id"], cache=self.cache
        )
        self.assertTrue(result["valid"])
        self.assertEqual(result["acceptance"], "pending")
        self.assertEqual(versions.selected(self.root, self.old)["version"], self.next_version)
        self.assertIn(
            b"Candidate release", (self.root / "bo_stategraph/bo_capture.py").read_bytes()
        )
        self.assertEqual(
            read(self.root / "bo_stategraph/config/views/personal.json"), {"position": [1, 2]}
        )

    def test_stale_managed_file_is_rejected_without_overwrite(self):
        self.native()
        plan = upgrades.plan(self.root, self.old, self.new)
        write(self.root / "bo_stategraph/bo_capture.py", b"manual edit")
        with self.assertRaisesRegex(ValueError, "Project changed"):
            upgrades.apply(self.root, self.old, plan, confirm=plan["plan_id"], cache=self.cache)

    def test_post_install_failure_rolls_back_files_and_selection(self):
        self.native()
        plan = upgrades.plan(self.root, self.old, self.new)
        before = {item["path"]: (self.root / item["path"]).read_bytes() for item in plan["changes"]}
        original_worker = upgrades.worker

        def reject_check(provider, root, operation, options):
            if operation == "check":
                raise ValueError("candidate rejected")
            return original_worker(provider, root, operation, options)

        with patch.object(upgrades, "worker", side_effect=reject_check):
            with self.assertRaisesRegex(ValueError, "candidate rejected"):
                upgrades.apply(self.root, self.old, plan, confirm=plan["plan_id"], cache=self.cache)
        self.assertEqual(before, {name: (self.root / name).read_bytes() for name in before})
        self.assertFalse((self.root / versions.POLICY).exists())
        self.assertFalse((self.root / upgrades.ACTIVE).exists())

    def test_crash_recovery_and_concurrent_edit_protection(self):
        self.native()
        plan = upgrades.plan(self.root, self.old, self.new)
        original_worker = upgrades.worker

        def interrupt_check(provider, root, operation, options):
            if operation == "check":
                raise KeyboardInterrupt()
            return original_worker(provider, root, operation, options)

        with patch.object(upgrades, "worker", side_effect=interrupt_check):
            with self.assertRaises(KeyboardInterrupt):
                upgrades.apply(self.root, self.old, plan, confirm=plan["plan_id"], cache=self.cache)
        self.assertTrue((self.root / upgrades.ACTIVE).exists())
        file = self.root / "bo_stategraph/bo_capture.py"
        new_bytes = file.read_bytes()
        file.write_bytes(b"external edit")
        with self.assertRaisesRegex(ValueError, "Concurrent edit"):
            upgrades.recover(self.root)
        self.assertEqual(file.read_bytes(), b"external edit")
        file.write_bytes(new_bytes)
        self.assertEqual(upgrades.recover(self.root)["status"], "rolled_back")

    def test_resealed_plan_cannot_add_business_source_changes(self):
        self.native()
        write(self.root / "app.py", b"business = True\n")
        plan = upgrades.plan(self.root, self.old, self.new)
        plan["changes"].append(
            {
                "path": "app.py",
                "before_sha256": digest(b"business = True\n"),
                "after_sha256": digest(b""),
                "after": "",
            }
        )
        plan = seal({k: v for k, v in plan.items() if k != "plan_id"})
        with self.assertRaisesRegex(ValueError, "canonical"):
            upgrades.apply(self.root, self.old, plan, confirm=plan["plan_id"], cache=self.cache)
        self.assertEqual((self.root / "app.py").read_bytes(), b"business = True\n")

    def test_migration_requires_separate_confirmation_and_preserves_ids(self):
        from test_multilanguage import project_fixture

        project_fixture(self.root)
        self.native()
        original = read(self.root / "bo_stategraph/project.json")
        plan = upgrades.plan(self.root, self.old, self.new, options={"migrate": True})
        self.assertTrue(plan["migration"]["changes"])
        with self.assertRaisesRegex(ValueError, "separate"):
            upgrades.apply(self.root, self.old, plan, confirm=plan["plan_id"], cache=self.cache)
        result = upgrades.apply(
            self.root,
            self.old,
            plan,
            confirm=plan["plan_id"],
            confirm_migration=True,
            cache=self.cache,
        )
        self.assertTrue(result["valid"])
        updated = read(self.root / "bo_stategraph/project.json")
        self.assertEqual(updated["protocol"], "bo-project/v2")
        self.assertEqual(updated["model"], original["model"])

    def test_release_archive_hash_inventory_and_path_checks(self):
        files = {
            "SKILL.md": f'metadata:\n  version: "{self.next_version}"\n'.encode(),
            "scripts/bo_upgrade.py": f'RELEASE="{self.next_version}"\n'.encode(),
        }
        archive = io.BytesIO()
        with zipfile.ZipFile(archive, "w") as z:
            for name, data in files.items():
                z.writestr("vibelens/" + name, data)
        data = archive.getvalue()
        manifest = {
            "version": self.next_version,
            "artifacts": {f"vibelens-v{self.next_version}.zip": digest(data)},
            "skill_files": {name: digest(value) for name, value in files.items()},
        }
        info = versions.release_info(self.release())
        with patch.object(versions, "fetch", side_effect=[json.dumps(manifest).encode(), data]):
            result = versions.download(info, self.root / "downloads")
        self.assertEqual(result["version"], self.next_version)
        with patch.object(
            versions, "fetch", side_effect=[json.dumps(manifest).encode(), data + b"bad"]
        ):
            with self.assertRaisesRegex(ValueError, "checksum"):
                versions.download(info, self.root / "downloads")
        malicious = deepcopy(info)
        malicious["assets"]["manifest.json"][
            "browser_download_url"
        ] = "https://example.com/manifest.json"
        with self.assertRaises(ValueError):
            versions.download(malicious, self.root / "downloads")

    def test_startup_scope_does_not_activate_other_conversation(self):
        with patch.dict(os.environ, {}, clear=True):
            management.session(self.root, "test", "one", "/vibelens start", startup=True)
            management.session(self.root, "test", "one", "/vibelens version")
            with self.assertRaises(ValueError):
                management.session(self.root, "test", "two", "/vibelens version")
            with self.assertRaises(ValueError):
                management.session(self.root, "test", "one", "change my project")

    def test_keep_entrypoint_rejects_incompatible_provider_before_selection(self):
        self.native()
        write(self.root / "bo_stategraph/bo_capture.py", b"manual edit")
        with (
            patch.dict(os.environ, {}, clear=True),
            patch("sys.stdout", new_callable=io.StringIO) as output,
        ):
            management.session(self.root, "test", "one", "/vibelens start", startup=True)
            code = management.main(
                [
                    "keep",
                    "--root",
                    str(self.root),
                    "--host",
                    "test",
                    "--conversation",
                    "one",
                    "--message",
                    "/vibelens keep-version",
                    "--candidate",
                    str(self.old),
                    "--cache",
                    str(self.cache),
                ]
            )
        self.assertEqual(code, 1, output.getvalue())
        self.assertFalse((self.root / versions.POLICY).exists())

    def test_incompatible_startup_fails_and_recovery_requires_explicit_keep(self):
        self.native()
        with patch.object(integration, "canonical_scripts", return_value=self.new / "scripts"):
            for action, message in (
                ("startup", "/vibelens start"),
                ("version", "/vibelens version"),
            ):
                code, result = manage(self.root, action, message, "--cache", str(self.cache))
                self.assertEqual(code, 1, result)
                self.assertFalse(result["valid"])
                self.assertFalse(result["compatibility"]["valid"])
                self.assertNotIn("environment", result)
                self.assertFalse((self.root / versions.POLICY).exists())
            keep = ["--candidate", str(self.old), "--cache", str(self.cache)]
            code, result = manage(self.root, "keep", "/vibelens version", *keep)
            self.assertEqual(code, 1, result)
            self.assertFalse((self.root / versions.POLICY).exists())
            code, result = manage(self.root, "keep", "/vibelens keep-version", *keep)
            self.assertEqual(code, 0, result)
            code, result = manage(
                self.root, "startup", "/vibelens start", "--cache", str(self.cache)
            )
            self.assertEqual(code, 0, result)
            self.assertTrue(result["kept"])
            self.assertEqual(result["environment"]["VIBELENS_SKILL"], str(self.old))

    def test_upgrade_plan_is_bound_to_its_conversation_and_requested_operation(self):
        self.native()
        # Use the retained fixture for the whole interaction, even while a developer
        # is editing the on-disk Skill in the same checkout.
        self.enterContext(
            patch.object(integration, "canonical_scripts", return_value=self.old / "scripts")
        )
        for who in ("one", "two"):
            management.session(self.root, "test", who, "/vibelens start", startup=True)
        command = "/vibelens upgrade"
        plan = [
            "--plan-file",
            ".stategraph/toolchain/plans/update.json",
            "--cache",
            str(self.cache),
        ]
        code, result = manage(
            self.root, "upgrade-plan", command, *plan, "--candidate", str(self.new)
        )
        self.assertEqual(code, 0, result)
        apply = [*plan, "--confirm", result["plan_id"]]
        for who, message in (("two", command), ("one", "/vibelens version")):
            code, result = manage(self.root, "upgrade-apply", message, *apply, who=who)
            self.assertEqual(code, 1, result)
            self.assertFalse((self.root / versions.POLICY).exists())
        code, result = manage(self.root, "upgrade-apply", command, *apply)
        self.assertEqual(code, 0, result)
        self.assertEqual(result["acceptance"], "pending")

    def test_keep_never_acts_as_an_upgrade_on_an_unmanaged_project(self):
        management.session(self.root, "test", "one", "/vibelens start", startup=True)
        code, result = manage(
            self.root,
            "keep",
            "/vibelens keep-version",
            "--candidate",
            str(self.new),
            "--cache",
            str(self.cache),
        )
        self.assertEqual(code, 1, result)
        self.assertFalse((self.root / versions.POLICY).exists())

    def test_restore_missing_selected_provider_requires_exact_bytes(self):
        management.session(self.root, "test", "one", "/vibelens start", startup=True)
        selection = versions.select(self.root, self.old, "keep", self.cache)
        selection["provider"]["path"] = str(self.root / "missing-retained-skill")
        write(self.root / versions.POLICY, selection)
        command = ["--cache", str(self.cache), "--candidate"]
        code, result = manage(self.root, "keep", "/vibelens keep-version", *command, str(self.new))
        self.assertEqual(code, 1, result)
        self.assertEqual(read(self.root / versions.POLICY), selection)
        code, result = manage(self.root, "keep", "/vibelens keep-version", *command, str(self.old))
        self.assertEqual(code, 0, result)
        self.assertEqual(versions.selected(self.root, self.new)["path"], str(self.old))


if __name__ == "__main__":
    unittest.main()
