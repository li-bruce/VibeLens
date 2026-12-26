"""Conversation-scoped lifecycle commands, separate from graph presentation controls."""

import argparse
import json
from pathlib import Path
import re
import secrets

from ..control.scope import ControlScope, user_command
from ..web.view_preferences import file_lock
from . import clean_export, project_upgrades, provider_versions
from .lifecycle_io import inside, read, seal, write


def requested_destination(command, message):
    """A viewer or version request cannot authorize a write, even in an active chat."""
    if command == "startup":
        return None
    text = user_command(message)
    if command in {"export-plan", "export-apply"}:
        parts = text.split(maxsplit=1)
        if len(parts) != 2 or parts[0] != "export" or "\n" in text or "\r" in text:
            raise ValueError("Use /vibelens export PATH for this operation")
        target = parts[1]
        if target[0] in {"'", '"'}:
            if len(target) <= 2 or target[-1] != target[0]:
                raise ValueError("Quote the entire export destination")
            target = target[1:-1]
        return Path(target).expanduser().resolve()
    expected = {
        "version": {"version"},
        "provider": {"provider", "version"},
        "keep": {"keep-version"},
        "upgrade-plan": {"upgrade"},
        "upgrade-apply": {"upgrade"},
        "upgrade-recover": {"upgrade-recover"},
    }
    if text not in expected[command]:
        raise ValueError("Lifecycle request does not match the operation: " + command)
    return None


def session(root, host, conversation, message, *, startup=False):
    """Version checking may start before a design server or model exists."""
    scope = ControlScope(root, host)
    conversation = scope.conversation(conversation)
    path = scope.lifecycle_path(conversation)
    expected = {"root": str(Path(root).resolve()), "host": host, "conversation": conversation}
    if startup:
        pattern = r"^(?:\$vibelens|/vibelens|Use\s+\$vibelens|使用\s*\$vibelens)(?:\s|$)"
        if not re.match(pattern, message.lstrip(), re.IGNORECASE):
            raise ValueError("Startup requires an explicit VibeLens invocation in this chat")
    else:
        user_command(message)
        if not path.exists():
            # A rejected request must not even create a private lock file.
            scope.authorized(message, conversation)
    with file_lock(path.with_suffix(".lock")):
        previous = read(path) if path.exists() else {}
        matches = all(previous.get(key) == value for key, value in expected.items())
        if not startup and not matches:
            # Preserve existing explicit activation for users of the graph controls.
            scope.authorized(message, conversation)
        if matches and previous.get("activation"):
            return path, previous["activation"]
        # Older records have no plans tied to a specific activation. Keep the
        # session, but require new plans before changing a project or exporting it.
        activation = secrets.token_hex(16)
        write(path, {**expected, "activation": activation, "plans": {}})
        return path, activation


def plan_path(root, name):
    """Only private, project-local paths can be used for both review and apply."""
    if not name:
        raise ValueError("Specify the reviewed --plan-file")
    path = inside(root, name.as_posix())
    if not path.relative_to(root).as_posix().startswith(".stategraph/toolchain/plans/"):
        raise ValueError("Save plans under .stategraph/toolchain/plans/")
    return path


def reviewed_plan(owner, path, proposal=None):
    """Pin the exact plan for this activation, separate from user-editable plan data."""
    session_path, activation = owner
    with file_lock(session_path.with_suffix(".lock")):
        current = read(session_path)
        if current.get("activation") != activation:
            raise ValueError("Activation changed; request a new plan")
        if proposal is None:
            value = read(path)
            expected = current["plans"].get(str(path))
            if not expected or expected != value.get("plan_id"):
                raise ValueError("Review this plan in the current conversation first")
            return value
        path.parent.mkdir(parents=True, exist_ok=True)
        with path.open("x", encoding="utf-8") as stream:
            json.dump(proposal, stream, ensure_ascii=False, indent=2)
        current["plans"][str(path)] = proposal["plan_id"]
        write(session_path, current)


def retained_candidate(root, installed, candidate):
    """Allow an older pre-selection installation or an exact replacement of a lost pin."""
    if not candidate:
        return provider_versions.selected(root, installed)["path"]
    target = provider_versions.identity(candidate)
    policy = inside(root, provider_versions.POLICY)
    if policy.exists():
        selection = read(policy)
        if selection.get("schema") != "vibelens-toolchain/v1" or selection.get("root") != str(root):
            raise ValueError("Provider selection belongs to another project or schema")
        previous = selection["provider"]
    else:
        previous = provider_versions.identity(installed)
        if provider_versions.version(target["version"]) < provider_versions.version(
            previous["version"]
        ):
            return target["path"]
    if any(target[key] != previous[key] for key in ("version", "fingerprint")):
        raise ValueError(
            "Keep requires the exact retained provider; review other versions with upgrade"
        )
    return target["path"]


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
        destination = requested_destination(args.command, args.message)
        owner = session(
            root, args.host, args.conversation, args.message, startup=args.command == "startup"
        )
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
                result["valid"] = False
                result["prompt"] = False
            else:
                result["valid"] = True
                environment = provider_versions.tool_environment(
                    result["provider"]["path"], installed
                )
                result["environment"] = {
                    name: environment[name]
                    for name in ("VIBELENS_SKILL", "BO_ADAPTER_HOME")
                    if name in environment
                }
        elif args.command == "provider":
            result = provider_versions.selected(root, installed)
        elif args.command == "keep":
            candidate = retained_candidate(root, installed, args.candidate)
            # A newly installed Skill can differ from an older project's native
            # adapters. Do not label that mismatch a usable retained version.
            project_upgrades.worker(candidate, root, "check", {"project": args.project})
            result = provider_versions.select(root, candidate, "keep", args.cache)
        elif args.command in {"export-plan", "upgrade-plan"}:
            path = plan_path(root, args.plan_file)
            if args.command == "export-plan":
                if not args.recipe or not args.out:
                    raise ValueError("Export requires --recipe and --out")
                if args.out.expanduser().resolve() != destination:
                    raise ValueError("Export destination differs from the requested path")
                result = clean_export.plan(root, read(args.recipe), args.out.expanduser())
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
            reviewed_plan(owner, path, result)
        elif args.command == "upgrade-recover":
            result = project_upgrades.recover(root)
        else:
            proposal = reviewed_plan(owner, plan_path(root, args.plan_file))
            if destination and Path(proposal["destination"]).resolve() != destination:
                raise ValueError("Export destination differs from the reviewed target")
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
