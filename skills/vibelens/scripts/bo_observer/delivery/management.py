"""Conversation-scoped lifecycle commands, separate from graph presentation controls."""

import argparse
import json
from pathlib import Path
import re

from ..control.scope import ControlScope, user_command
from . import clean_export, project_upgrades, provider_versions
from .lifecycle_io import digest, inside, read, seal, write


def session(root, host, conversation, message, *, startup=False):
    """Version checking may start before a design server or model exists."""
    scope = ControlScope(root, host)
    conversation = scope.conversation(conversation)
    path = inside(
        root, ".stategraph/toolchain/sessions/" + digest([host, conversation])[:32] + ".json"
    )
    expected = {"root": str(Path(root).resolve()), "host": host, "conversation": conversation}
    if startup:
        pattern = r"^(?:\$vibelens|/vibelens)(?:\s|$)"
        if not re.match(pattern, message.lstrip()):
            raise ValueError("Startup requires an explicit VibeLens invocation in this chat")
        write(path, expected)
    else:
        user_command(message)
        if not path.exists() or read(path) != expected:
            # Preserve existing explicit activation for users of the graph controls.
            scope.authorized(message, conversation)
    return expected


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "command",
        choices=[
            "startup",
            "version",
            "provider",
            "keep",
            "upgrade-plan",
            "upgrade-apply",
            "upgrade-recover",
            "export-plan",
            "export-apply",
        ],
    )
    parser.add_argument("--root", required=True)
    parser.add_argument("--host", default="codex")
    parser.add_argument("--conversation")
    parser.add_argument(
        "--message", required=True, help="Actual Skill invocation or prefixed lifecycle request"
    )
    parser.add_argument("--force", action="store_true")
    parser.add_argument("--offline", action="store_true")
    parser.add_argument("--cache", type=Path)
    parser.add_argument("--recipe", type=Path)
    parser.add_argument("--out", type=Path)
    parser.add_argument("--plan-file", type=Path)
    parser.add_argument("--candidate", type=Path, help="Verified local/offline candidate provider")
    parser.add_argument(
        "--confirm", help="Exact plan ID after the user accepts the displayed update"
    )
    parser.add_argument("--confirm-migration", action="store_true")
    parser.add_argument(
        "--migrate",
        action="store_true",
        help="Include an explicit project/discovery migration proposal",
    )
    parser.add_argument("--project", default="bo_stategraph/project.json")
    parser.add_argument("--discovery", default="discovery.json")
    parser.add_argument("--behavior", default="bo_stategraph/behavior.json")
    parser.add_argument("--runtime", help="Existing legacy managed runtime path")
    parser.add_argument("--viewer", action="append", default=[])
    args = parser.parse_args(argv)
    root = Path(args.root).resolve()
    from .integration import canonical_scripts

    installed = canonical_scripts().parent
    try:
        if not root.is_dir():
            raise ValueError("Project directory does not exist")
        session(root, args.host, args.conversation, args.message, startup=args.command == "startup")
        if args.command != "upgrade-recover":
            project_upgrades.require_idle(root)
        if args.command in {"startup", "version"}:
            result = provider_versions.status(
                root, installed, force=args.force, offline=args.offline
            )
            try:
                result["compatibility"] = project_upgrades.worker(
                    result["provider"]["path"], root, "check", {"project": args.project}
                )
                if (
                    args.command == "startup"
                    and not inside(root, provider_versions.POLICY).exists()
                ):
                    selection = provider_versions.select(
                        root, result["provider"]["path"], "current", args.cache
                    )
                    result["provider"] = selection["provider"]
            except ValueError as error:
                result["compatibility"] = {"valid": False, "error": str(error)}
            environment = provider_versions.tool_environment(result["provider"]["path"], installed)
            result["environment"] = {
                name: environment[name]
                for name in ("VIBELENS_SKILL", "BO_ADAPTER_HOME")
                if name in environment
            }
        elif args.command == "provider":
            result = provider_versions.selected(root, installed)
        elif args.command == "keep":
            current = provider_versions.selected(root, installed)
            candidate = args.candidate or current["path"]
            # A newly installed Skill can differ from an older project's native
            # adapters. Do not label that mismatch a usable retained version.
            project_upgrades.worker(candidate, root, "check", {"project": args.project})
            result = provider_versions.select(root, candidate, "keep", args.cache)
        elif args.command in {"export-plan", "upgrade-plan"}:
            if not args.plan_file:
                raise ValueError("Save a plan with --plan-file for review")
            if args.command == "export-plan":
                if not args.recipe or not args.out:
                    raise ValueError("Export requires --recipe and --out")
                result = clean_export.plan(root, read(args.recipe), args.out)
            else:
                release = None
                if args.candidate:
                    candidate = args.candidate
                else:
                    check = provider_versions.status(
                        root, installed, force=True, offline=args.offline
                    )
                    if not check["fresh"]:
                        raise ValueError(
                            "Release status is unknown; retry or supply a verified offline candidate"
                        )
                    release = check["release"]
                    candidate = Path(provider_versions.download(release, args.cache)["path"])
                options = {
                    "migrate": args.migrate,
                    "project": args.project,
                    "discovery": args.discovery,
                    "behavior": args.behavior,
                    "runtime": args.runtime,
                    "viewers": args.viewer,
                }
                if args.viewer:
                    provider_versions.prepare_assets(candidate, offline=args.offline)
                result = project_upgrades.plan(root, installed, candidate, options=options)
                if release:
                    result = seal(
                        {
                            **{key: value for key, value in result.items() if key != "plan_id"},
                            "release": {
                                "version": release["version"],
                                "notes": release["notes"],
                                "url": release["url"],
                            },
                        }
                    )
            # Plans are new private files, never replacements for canonical inputs.
            plan_path = inside(root, args.plan_file.as_posix())
            if (
                not plan_path.relative_to(root)
                .as_posix()
                .startswith(".stategraph/toolchain/plans/")
            ):
                raise ValueError("Save plans under .stategraph/toolchain/plans/")
            plan_path.parent.mkdir(parents=True, exist_ok=True)
            with plan_path.open("x", encoding="utf-8") as stream:
                json.dump(result, stream, ensure_ascii=False, indent=2)
        elif args.command == "upgrade-recover":
            result = project_upgrades.recover(root)
        else:
            if not args.plan_file:
                raise ValueError("Apply requires the reviewed --plan-file")
            proposal = read(inside(root, args.plan_file.as_posix()))
            result = (
                clean_export.apply(root, proposal)
                if args.command == "export-apply"
                else project_upgrades.apply(
                    root,
                    installed,
                    proposal,
                    confirm=args.confirm,
                    confirm_migration=args.confirm_migration,
                    cache=args.cache,
                )
            )
        print(json.dumps(result, ensure_ascii=False))
        return 1 if result.get("valid") is False else 0
    except (OSError, ValueError, KeyError, TypeError) as error:
        print(json.dumps({"valid": False, "error": str(error)}, ensure_ascii=False))
        return 1
