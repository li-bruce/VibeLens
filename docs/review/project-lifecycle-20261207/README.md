# Clean export and reviewed upgrades

Branch: `feat/project-export-upgrade`. This is a feature change, not a published
replacement for the v0.16.0 release.

The selected update policy is **explain the update, then ask before applying it**.
An artifact migration needs separate confirmation. Keeping a version is a
project-local choice; the shared Skill installation stays unchanged.

## Delivered behavior

| Entry | Result |
| --- | --- |
| `/vibelens export PATH` | Review exact source edits, build a separate copy, scan registered hook residue and run independent business tests. Report its path and delivery guide. |
| Explicit Skill startup | Check the stable release with a daily cache, inspect compatibility and resolve the project's selected provider. Offline status remains unknown. |
| `/vibelens version` | Report the selected version, available release, release notes and compatibility. |
| `/vibelens keep-version` | Check compatibility, retain exact owned provider bytes and persist the choice. |
| `/vibelens upgrade` | Prepare a checksummed candidate, review managed-file/artifact changes, require the exact plan confirmation and preserve rollback evidence. |

The external observer and business state executor remain separate. Native state
logic needed by a drive-mode application stays executable after export. Graph
controls keep their existing permissions. Lifecycle commands use a separate,
conversation-scoped entrypoint, including before the design server exists.

## Verification

| Check | Evidence |
| --- | --- |
| New lifecycle regressions | 26 tests: Python/Node export, native transitions/guards, stale source, retained instructions, residual hooks, bad edits, business-test failure, keep compatibility, cached/offline checks, archive checksums, managed/legacy updates, migration consent, rollback and crash recovery. |
| Existing artifact migration | 16 tests passed without weakening the original assertions. |
| Existing conversation controls | 22 tests passed. |
| Existing integration boundary | 18 tests passed. |
| Existing runtime atomicity | 2 tests passed. |
| Documentation links | 6 tests passed. |
| Public release retrieval | The real GitHub API returned v0.16.0. Its archive and manifest passed digest/inventory validation; 486 owned files were retained. No installation or user project was upgraded by this check. |
| Management CLI | Actual `startup → keep → version` commands preserved the selected provider and saved preference. |
| Accepted-project upgrade | A clean Git archive of the v0.16.0 delivery example passed its frozen approval before upgrade. The new manager began from that exact old baseline, updated the managed files and committed its journal. Normal project acceptance correctly remained pending. |
| Shipped examples | Delivery and team-archive keep their original source/model checks. Managed copies are synchronized, reviewed and verified through the existing acceptance flow. Final receipts are indexed in `results.json`. |
| Clean Git export | Both examples passed their frozen approvals from the staged Git tree, without regenerating or reapproving them. See `clean-git-export.json`. |
| Package and distribution | The guard verified 284 copied runtime modules. The 494-file Skill built the standard, DeepSeek Harness and SkillHub packages locally; these development artifacts were not published. |

The native adapter update tests use a synthetic v0.16.1 candidate. The frozen
example exercise changes v0.16.0 release source to this unreleased branch source;
both still declare v0.16.0. Neither test claims that a v0.16.1 release exists.

## Failure, repair and retest record

| Finding | Repair and result |
| --- | --- |
| Initial migration test could not import its existing fixture | Added the repository tools directory to the test's import path. The complete lifecycle suite subsequently passed. |
| Retaining a provider repeatedly resolved the same Windows paths | Validate traversal once and hash/copy owned files within that traversal. Preserve symlink/junction rejection and byte checks. |
| Package guard found missing newly added managed modules | Established example baselines using the old provider, synchronized canonical runtime copies and reran the unchanged package guard. |
| Old-provider baseline lacked viewer assets and JS parser packages | Preserve existing verified viewer bytes and share a parser only under an identical lockfile, via process-local environment. |
| Node migration tests failed on sandbox `realpath` permissions | The same 16 tests passed outside the Windows sandbox. No production reader or assertion was changed. |
| The frozen example exercise could not write the sandbox's external asset cache | Reused locally available bytes only after checking each old lockfile hash. The exercise then passed. |
| A keep-version choice could otherwise pin an incompatible provider | Added a compatibility check before saving the choice and a regression proving that invalid native edits leave selection unchanged. |
| Original project instructions could keep requesting observation after export | Scan retained Markdown instructions for standard Skill/probe identifiers. The export regression rejects such residue until it is explicitly removed. |

Initial and final logs are retained in this directory. Raw working artifacts and
downloaded packages live under `.validation/project-lifecycle-*` and are not
distribution assets. Existing acceptance snapshots remain unchanged; new checks
have their own directories and receipts.
Text log and JSON copies here use LF line endings for Git; their content is
unchanged. Original process output remains under `.validation`.

## Practical limits

- A clean export uses a reviewed source inventory and exact edit recipe. Unknown
  dynamic aliases need source review and registration; matching strings alone
  cannot prove the absence of arbitrary instrumentation.
- The export runs the declared native/business checks. Dependency installation,
  TS/Vue/React builds and application-specific scenarios belong in that recipe.
- Upgrade compatibility reuses the existing supported protocol readers and
  migrations. Unsupported schemas or modified managed files stop the upgrade.
- Upgrading files does not approve business correctness. The existing
  scan/inspect/verify/accept/check workflow still supplies that evidence.

See [usage](../../../skills/vibelens/references/project-lifecycle.md) and the
[implementation worksheet](../../development/project-lifecycle/README.md).
