"""Export reviewed application source without observation wiring.

The coding agent inventories the integration and proposes exact edits. This module
checks that recipe against current bytes, builds a separate copy and runs its
independent business tests. It never guesses that a state executor is disposable.
"""

import ast
import fnmatch
import os
from pathlib import Path
import re
import subprocess
import sys
import tempfile
import uuid

from .lifecycle_io import digest, inside, seal, unseal, write

SCHEMA = "vibelens-clean-export/v1"
PRUNED = {
    ".git",
    ".stategraph",
    ".venv",
    "venv",
    "node_modules",
    "__pycache__",
    ".pytest_cache",
    ".mypy_cache",
    ".ruff_cache",
}
TEXT = {
    ".py",
    ".js",
    ".mjs",
    ".cjs",
    ".ts",
    ".tsx",
    ".jsx",
    ".vue",
    ".json",
    ".toml",
    ".yaml",
    ".yml",
    ".txt",
    ".html",
    ".md",
}
OBSERVATION = (
    "bo_probe",
    "bo_capture",
    "observer_runtime",
    "bo_observer",
    "VIBELENS_ENDPOINT",
    "BO_OBSERVER_URL",
    "BOProbe",
    "BOCapture",
    "BOIntegration",
    "bo_emit",
    "semantic_probe",
    "$vibelens",
    "/vibelens",
)
RESERVED = {"VIBELENS_EXPORT.md", "vibelens-export-report.json"}


def inventory(root, recipe):
    """Walk only the declared source roots, pruning dependencies before descent."""
    files = {}
    exclude = recipe.get("exclude", [])

    def skip(name):
        parts = name.split("/")
        return (
            any(p in PRUNED for p in parts)
            or parts[-1].endswith((".pyc", ".pem", ".key"))
            or (parts[-1].startswith(".env") and parts[-1] not in {".env.example", ".env.template"})
            or any(fnmatch.fnmatchcase(name, pattern) for pattern in exclude)
        )

    def visit(name):
        if skip(name):
            return
        path = inside(root, name)
        if path.is_dir():
            for child in sorted(path.iterdir()):
                visit(name + "/" + child.name)
        elif path.is_file():
            files[name] = digest(path.read_bytes())
        else:
            raise ValueError("Missing declared source: " + name)

    roots = recipe.get("source_roots")
    if not isinstance(roots, list) or not roots:
        raise ValueError("Declare source_roots before exporting")
    for name in roots:
        visit(name)
    if not files:
        raise ValueError("Source inventory is empty")
    return files


def transformed(root, recipe, files):
    """Apply unique, byte-versioned edits; retain all declared native business files."""
    remove = recipe.get("remove", [])
    keep = recipe.get("native_keep", [])
    if not set(remove).issubset(files) or not set(keep).issubset(files):
        raise ValueError("Removed/native files must belong to the source inventory")
    if set(remove) & set(keep):
        raise ValueError("Native business execution cannot be removed")
    output = {name: inside(root, name).read_bytes() for name in files if name not in remove}
    if not output:
        raise ValueError("Export must retain application files")
    edited = set()
    for edit in recipe.get("edits", []):
        name = edit["path"]
        if name not in output or name in keep or name in edited:
            raise ValueError("Edits need one unprotected retained file per entry: " + name)
        edited.add(name)
        if edit.get("sha256") != files[name] or not edit.get("reason", "").strip():
            raise ValueError("Edit needs current source hash and purpose: " + name)
        text = output[name].decode("utf-8")
        for replacement in edit["replacements"]:
            before, after = replacement["before"], replacement["after"]
            if not before or text.count(before) != 1:
                raise ValueError("Replacement must match exactly once: " + name)
            text = text.replace(before, after, 1)
        output[name] = text.encode("utf-8")
    if RESERVED.intersection(output):
        raise ValueError("Export report names already exist in source")
    return output


def check_output(output, recipe):
    """Check syntax and registered observation identifiers before any test executes."""
    tokens = set(OBSERVATION) | set(recipe.get("observation_identifiers", []))
    errors = []
    for name, data in output.items():
        suffix = Path(name).suffix.lower()
        if suffix not in TEXT:
            continue
        text = data.decode("utf-8-sig")
        # The native policy validators are business dependencies, not collectors.
        # Their compatibility import spelling can occur in retained contracts.
        scanned = re.sub(r"\bbo_observer\.policy\b", "native_policy", text)
        # Documentation can describe removal; executable/configuration files may
        # not retain known hooks, including disabled calls and no-op adapters.
        for token in sorted(tokens):
            if token and token in scanned:
                errors.append({"path": name, "observation_identifier": token})
        if suffix == ".py":
            try:
                ast.parse(text, filename=name)
            except SyntaxError as error:
                errors.append({"path": name, "syntax": str(error)})
    if errors:
        raise ValueError("Export validation failed: " + str(errors))


def plan(root, recipe, destination):
    """Return a reviewable immutable recipe; this phase never modifies source."""
    root, destination = Path(root).resolve(), Path(destination).absolute()
    if destination.resolve().is_relative_to(root) or root.is_relative_to(destination.resolve()):
        raise ValueError("Export must be a separate directory outside the source project")
    if destination.exists() or destination.is_symlink():
        raise ValueError("Export destination already exists")
    if recipe.get("schema") != "vibelens-export-recipe/v1":
        raise ValueError("Unsupported export recipe")
    for field in ("description", "observation_review", "native_execution"):
        if not isinstance(recipe.get(field), str) or not recipe[field].strip():
            raise ValueError("Explain the project's " + field)
    for field in ("tests", "run", "install"):
        if not isinstance(recipe.get(field), list) or not recipe[field]:
            raise ValueError(
                "Declare " + field + " commands (use an explicit explanation for no install)"
            )
    for argv in recipe["tests"]:
        if (
            not isinstance(argv, list)
            or not argv
            or not all(isinstance(x, str) and x for x in argv)
        ):
            raise ValueError("Business tests must be argument arrays")
    files = inventory(root, recipe)
    output = transformed(root, recipe, files)
    check_output(output, recipe)
    return seal(
        {
            "schema": SCHEMA,
            "root": str(root),
            "destination": str(destination),
            "recipe": recipe,
            "inputs": files,
            "outputs": {name: digest(data) for name, data in output.items()},
            "removed": recipe.get("remove", []),
            "checks": "Syntax and registered-hook scan passed; business tests run during export",
        }
    )


def run_tests(directory, commands, timeout=120):
    """Run approved argv commands in the copy with no inherited provider paths."""
    environment = dict(os.environ)
    for name in (
        "PYTHONPATH",
        "VIBELENS_SKILL",
        "BO_ADAPTER_HOME",
        "BO_OBSERVER_URL",
        "VIBELENS_ENDPOINT",
        "NODE_PATH",
    ):
        environment.pop(name, None)
    environment["PYTHONDONTWRITEBYTECODE"] = "1"
    results = []
    for command in commands:
        argv = [sys.executable if part == "{python}" else part for part in command]
        try:
            process = subprocess.run(
                argv,
                cwd=directory,
                env=environment,
                capture_output=True,
                text=True,
                encoding="utf-8",
                errors="replace",
                timeout=timeout,
            )
            results.append(
                {
                    "command": command,
                    "exit_code": process.returncode,
                    "output": (process.stdout + process.stderr)[-32000:],
                }
            )
        except (OSError, subprocess.TimeoutExpired) as error:
            results.append({"command": command, "exit_code": None, "error": str(error)})
        if results[-1]["exit_code"] != 0:
            break
    return results


def tested_copy(directory, output, proposal):
    """Test disposable inputs. Never publish test caches, builds or transient secrets."""
    with tempfile.TemporaryDirectory(prefix=".vibelens-test-", dir=directory) as name:
        scratch = Path(name)
        for relative, data in output.items():
            write(inside(scratch, relative), data)
        results = run_tests(scratch, proposal["recipe"]["tests"])
        if not results or any(result["exit_code"] != 0 for result in results):
            return results
        for relative, expected in proposal["outputs"].items():
            tested = inside(scratch, relative)
            if not tested.is_file() or digest(tested.read_bytes()) != expected:
                raise ValueError("Business tests modified exported source: " + relative)
        # Output can contain temporary paths, configuration or application data.
        # Publish only approved command names and exit codes on success.
        return [
            {"command": result["command"], "exit_code": result["exit_code"]} for result in results
        ]


def apply(root, proposal):
    """Publish only after tests and a second source/recipe check; retain failed copies."""
    unseal(proposal, SCHEMA)
    if str(Path(root).resolve()) != proposal["root"]:
        raise ValueError("Export belongs to another project")
    current = plan(root, proposal["recipe"], proposal["destination"])
    if current != proposal:
        raise ValueError("Source changed after export planning; plan again")
    destination = Path(proposal["destination"])
    destination.parent.mkdir(parents=True, exist_ok=True)
    stage = destination.with_name(destination.name + ".pending-" + uuid.uuid4().hex[:8])
    stage.mkdir()
    report = {
        "valid": False,
        "plan_id": proposal["plan_id"],
        "source": proposal["root"],
        "path": str(stage),
        "removed": proposal["removed"],
        "tests": [],
    }
    try:
        output = transformed(root, proposal["recipe"], proposal["inputs"])
        if {name: digest(data) for name, data in output.items()} != proposal["outputs"]:
            raise ValueError("Export inputs changed while preparing the business tests")
        for name, data in output.items():
            write(inside(stage, name), data)
        results = tested_copy(destination.parent, output, proposal)
        report["tests"] = results
        if not results or any(result["exit_code"] != 0 for result in results):
            raise ValueError("Exported business tests failed")
        if inventory(root, proposal["recipe"]) != proposal["inputs"]:
            raise ValueError("Source changed while tests were running")
        # A concurrent change must not add files to the pending delivery.
        if {
            path.relative_to(stage).as_posix()
            for path in stage.rglob("*")
            if not path.is_dir() or path.is_symlink()
        } != set(proposal["outputs"]):
            raise ValueError("Export file inventory changed during validation")
        if any(
            not inside(stage, name).is_file()
            or digest(inside(stage, name).read_bytes()) != expected
            for name, expected in proposal["outputs"].items()
        ):
            raise ValueError("Business tests modified exported source")
        check_output(
            {name: inside(stage, name).read_bytes() for name in proposal["outputs"]},
            proposal["recipe"],
        )
        recipe = proposal["recipe"]
        guide = (
            "# Application delivery\n\n"
            + recipe["description"]
            + "\n\n## Native execution\n\n"
            + recipe["native_execution"]
        )
        for title, key in (("Install", "install"), ("Run", "run")):
            guide += "\n\n## " + title + "\n\n" + "\n".join("- " + line for line in recipe[key])
        guide += (
            "\n\n## Observation removed\n\n"
            + recipe["observation_review"]
            + "\n\n## Business checks\n\n"
            + "\n".join("- `" + " ".join(result["command"]) + "`" for result in results)
            + "\n"
        )
        write(stage / "VIBELENS_EXPORT.md", guide.encode("utf-8"))
        report.update(
            valid=True, path=str(destination), retained_native=recipe.get("native_keep", [])
        )
        write(stage / "vibelens-export-report.json", report)
        if destination.exists():
            raise ValueError("Export destination appeared during validation")
        stage.rename(destination)
        return report
    except Exception as error:
        report.update(valid=False, path=str(stage), error=str(error))
        write(stage / "vibelens-export-report.json", report)
        return report
