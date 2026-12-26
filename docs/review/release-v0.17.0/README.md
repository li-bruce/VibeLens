# VibeLens v0.17.0 verification

[Release scope](../../development/v0.17-worklist.md) · [Usage](../../features/graph-context-for-ai/README.md)

## Reproductions and fixes

| Failure or risk | Fix | Check |
| --- | --- | --- |
| A whole-run authorization extract included both denied and allowed attempts. The old baseline also targeted a retired example. | Rebuild the baseline on the current file-sharing capture and export a cursor-bounded selection. | The denial at 2551 excludes the grant at 2565. Producer collisions, stale recordings, missing inputs and sparse time ranges have dedicated assertions. |
| A reviewed plan could be reused by a different request or conversation. | Match command, export destination, root, host, current activation and reviewed plan. | Negative tests cover mismatches and a session that ended. |
| Application tests created extra files in the clean export. | Run business tests in a disposable copy. | Native execution, error guards, inventory and source preservation checked in Python and Node.js. |
| Keeping a version could bypass upgrade review. Incompatible startup could report success. | Validate the retained provider and enforce compatibility before proceeding. | Keep, upgrade consent, separate data migration, recovery and exit status tested. |
| A Windows environment mock removed empty entries used by subsequent Git subprocesses. | Limit the mock to the variable under test. | Distribution tests with Git inventory and directory junction checks. |

## Repeatable checks

```sh
python tests/test_project_lifecycle.py
node tools/test_context_snapshot.mjs
node tools/test_context_panel_browser.mjs
```

Browser artifacts are attached to the recording workflow under
`.validation/hand-off/browser`. The fixture is synthetic and contains no customer data.

## Local regression

| Scope | Result |
| --- | --- |
| Version and delivery | 33 lifecycle tests, 22 conversation control tests, 2 upgrade atomicity tests and 5 distribution tests passed. |
| Graph and recording | 9 Node suites passed, covering selection, context, clocks, execution grouping, lifecycle, Timeline, names, replay owners and data context. |
| Source and documentation | The development ledger passed along with 8 plan tests, 6 link tests and 18 source documentation tests. Ruff, ESLint, Black and Prettier passed after correcting the placement of a comment in the replay clock comparator. |
| Packaging | Built the standard and offline ZIPs, SkillHub archive and Harness plugin. Verified all four SHA-256 entries. No shared installation was changed. |

### Viewer

[Seven browser checks](result.json) passed on a 63-event repair recording.
The initial frame contributes to the replay position. Both the player and
the preview now show 12 / 65. The selected interval contained indices 3, 4
and 11, with only 4 and 11 matching the requested operation. The browser
read back the clipboard and compared the actual downloaded JSON to the preview.

The Windows sandbox cancelled downloads, including a minimal standalone Blob
download. Repeating the same checks with download access passed. No assertions
were removed.

[Single step](step.png) · [Timeline selection](range.png) · [3D preview](spatial.png)

### Independent Codex conversation

A new conversation used the unpacked release candidate, the actual clipboard
text and the downloaded interval. The developer asked whether anyone had
accepted the ticket at the paused step. The response identified ticket 4 at
revision 1 as pending. It distinguished the earlier submission input from the
commit that first supplied the ticket ID. Neither selected event proves a later
assignment.

In a separate minimal Python app, the conversation checked the offline version,
retained 0.17.0 locally and used the reviewed export command. The unmanaged app
had no sync declaration, so an attempted coding recall failed. Lifecycle commands
worked independently and the trial did not create or migrate development models.
This test covers delivery and replay interpretation, not adoption of a new model.

An independent check ran the exported application in a fresh temporary directory.
Submission returned `pending`, acceptance returned `assigned`, and a duplicate
submission raised the expected exception. The original probe remained in place.
The delivery contained exactly three Python files and two delivery documents,
with identical native transition and test files and no temporary test output.

The trial used a candidate built before the final formatting pass. Comparing all
498 package members showed a single changed file, the comment placement in
`recording.js`. The browser, graph snapshot, lifecycle and package checks ran
again on the formatted source.

## Managed examples

The first verification during synchronization reported different symbol, file,
scope and binding inventories. Both prior indexes matched the later standalone
rescans. The initial cause was not isolated. After freezing the Skill sources,
the team synchronized the managed files again, sealed the ownership declarations
and repeated the full index checks with the optional code cache enabled.

| Project | Indexed nodes | Indexed edges |
| --- | ---: | ---: |
| Delivery | 378 | 517 |
| Team archive | 697 | 958 |

`tools/check_package.py` matched 284 copied runtime modules. Use
`python tools/check_release_export.py` to validate the frozen reviews in a
fresh Git export without regenerating or approving the examples.
