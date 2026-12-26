"""Load a candidate provider in a fresh process for compatibility planning.

Only fixed operations are accepted. Application modules are never imported.
This worker reuses the candidate's managed-file and artifact validators rather
than claiming that equal release numbers imply compatible project data.
"""

from base64 import b64encode
import json
from pathlib import Path
import sys


def proposal(root, options):
    import bo_upgrade
    from bo_observer.delivery import artifact_migration, integration
    from bo_observer.project_artifacts import load_project, references

    changes, inputs = {}, set()

    def put(name, payload):
        if name in changes and changes[name] != payload:
            raise ValueError("Conflicting upgrade writers: " + name)
        changes[name] = payload
        inputs.add(name)

    receipt = root / "bo_stategraph/integration.json"
    legacy = root / "bo_stategraph/runtime-version.json"
    framework = {"valid": True, "changes": [], "mode": "unmanaged"}
    if receipt.exists():
        previous = json.loads(receipt.read_text(encoding="utf-8"))
        framework = integration.plan(root, previous["language"])
        if not framework["valid"]:
            raise ValueError("Managed dependency edits: " + str(framework["conflicts"]))
        inputs.update(framework["files"])
        inputs.add(integration.RECEIPT)
        for name in framework["changes"]:
            put(name, (integration.canonical_scripts() / framework["sources"][name]).read_bytes())
        # Match the existing integration receipt, including native engine versions.
        value = {
            key: framework[key] for key in ("schema", "language", "protocols", "sources", "files")
        }
        put(
            integration.RECEIPT,
            (json.dumps(value, ensure_ascii=False, indent=2) + "\n").encode("utf-8"),
        )
        if framework["migration"]:
            put(framework["migration"]["receipt_backup"], receipt.read_bytes())
    elif legacy.exists():
        runtime = options.get("runtime")
        if not runtime:
            raise ValueError("Legacy managed copies need their declared runtime path")
        framework = bo_upgrade.plan(root, runtime=runtime, viewers=options.get("viewers", []))
        if not framework["valid"]:
            raise ValueError("Legacy dependency edits: " + str(framework["conflicts"]))
        inputs.update(framework["files"])
        source_files = {}
        for name, source in framework["sources"].items():
            payload = source if isinstance(source, bytes) else Path(source).read_bytes()
            source_files[name] = (
                "bridge:" + Path(name).name
                if isinstance(source, bytes)
                else Path(source)
                .resolve()
                .relative_to(Path(bo_upgrade.__file__).resolve().parent.parent)
                .as_posix()
            )
            if name in framework["changes"]:
                put(name, payload)
        for name in framework["retired_files"]:
            put(name, None)
        value = {key: framework[key] for key in ("release", "protocols", "files", "retired_files")}
        value.update(schema=1, module="bo_stategraph", source_files=source_files)
        put(
            "bo_stategraph/runtime-version.json",
            (json.dumps(value, ensure_ascii=False, indent=2) + "\n").encode("utf-8"),
        )
    migration = None
    project = options.get("project", "bo_stategraph/project.json")
    if (root / project).exists():
        document = load_project(root, project)
        inputs.add(project)
        inputs.update(ref["path"] for _, ref in references(document))
        if options.get("migrate"):
            migration = artifact_migration.plan(
                root,
                project=project,
                discovery=options.get("discovery", "discovery.json"),
                behavior=options.get("behavior", "bo_stategraph/behavior.json"),
            )
            inputs.update(migration["inputs"])
            for change in migration["changes"]:
                put(change["path"], artifact_migration.encode(change["value"]))
    for name in ("sync.json", "discovery.json", "bo_stategraph/project.json"):
        if (root / name).exists():
            inputs.add(name)
    return {
        "inputs": sorted(inputs),
        "changes": {
            name: None if payload is None else b64encode(payload).decode("ascii")
            for name, payload in changes.items()
        },
        "migration": migration,
        "framework_changes": framework["changes"],
    }


def main():
    provider, root, command, encoded = sys.argv[1:]
    sys.path.insert(0, str(Path(provider) / "scripts"))
    root, options = Path(root).resolve(), json.loads(encoded)
    if command == "plan":
        result = proposal(root, options)
    elif command == "check":
        from bo_observer.delivery import integration, artifact_migration

        result = {"framework": integration.inspect(root)}
        if not result["framework"]["valid"]:
            raise ValueError("Updated framework does not match candidate provider")
        project = options.get("project", "bo_stategraph/project.json")
        if (root / project).exists():
            result["artifacts"] = artifact_migration.check(root, project)
    else:
        raise ValueError("Unsupported candidate worker operation")
    print(json.dumps(result, ensure_ascii=False))


if __name__ == "__main__":
    main()
