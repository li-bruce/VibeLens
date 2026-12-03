# VibeLens v0.16.0 release verification

This candidate includes the sequential behavior-contract implementation, the
SetCoLa-inspired horizontal layout work and the repository cleanup recorded in
[the release worksheet](../release-cleanup-20261203/WORKSHEET.md).

**Final acceptance passed:** all ten jobs in
[the final GitHub run](https://github.com/li-bruce/VibeLens/actions/runs/47049315515)
succeeded for commit `f0ce173f`. The [machine-readable receipt](ci-final.json)
records each job and step: four complete OS/Python regressions, two source-quality
jobs, real databases, Harness installation, the public demo and the complete
viewer/Timeline browser suite. The final documentation commit only adds this
receipt; the tested product and test sources are unchanged.

## Local verification

| Area | Recorded result |
| --- | --- |
| Maintained source | Python/JavaScript syntax, Ruff, Black, ESLint and Prettier passed. The bilingual source guide describes canonical owners and installed copies. |
| Database boundaries | 107 Python checks plus adapter/dialogue checks; extracted query functions retain their baseline ASTs and public imports. |
| Frontend | 30 baseline paint traces, playback/disposal tests, 124 readability comparisons, 69 nested-region comparisons, 41 horizontal-layout checks and 12 Timeline scenario groups passed. |
| Actual demo/browser | Current forest and legacy stories passed in English and Chinese. Legacy overview uses exactly 12 intended identities; capture becomes ready in approximately four seconds on the local test machine. |
| Bounded formal analysis | 27 TLC-backed tests passed using the verified local toolchain. |
| Packaging | Four release archives built; the actual Harness package passed five compatibility checks. See the local [package manifest](package-manifest.json). |
| Managed examples | Delivery and archive accepted the reviewed runtime changes. Archive subsequently gained a missing strict architecture command, with a separate accepted follow-up and tamper-rejection regression. |
| Independent business core | Exported archive core passed its isolated smoke check and loaded no observer modules. |

Two complete local runs are retained: the first stopped at stale delivery seals;
the second passed the preceding suites and stopped at the final archive
architecture check. The repaired archive completed its full verify/accept and
independent validation; the remaining core-export assertions passed separately.
This records the actual sequence rather than claiming a single uninterrupted
local full-run pass. Raw failures, repairs and retests are in
[the cleanup record](../release-cleanup-20261203/README.md).

The standalone tail command initially lacked the parser environment prepared by
`tools/verify.py`; a second invocation pointed one directory too high. Both logs
are retained. Selecting the exact installed JavaScript adapter used by
`setup_adapters.configure()` passed without modifying code or assertions.

The final clean-export check uses the staged Git contents and the strengthened
archive gate. GitHub's fresh Linux/Windows matrix passed before publication.
Its run is linked above; the release workflow
publishes the authoritative archive checksums as `manifest.json` and `SHA256SUMS`.
Local and Linux-built archive bytes can differ because of checkout line endings.

No new user dialogue was started for individual repairs.

## CI repair

The first release-candidate run passed clean-export checks and both source-quality
jobs, then stopped at the behavior-plan baseline guard. Its default depth-one Git
checkout did not contain the approved historical commit used by that guard.
The full-test job now fetches the complete Git history. The baseline check and its
approved revision are unchanged. The failing job log is retained in the cleanup
evidence; the subsequent run tests the corrected checkout.

The next Windows run reached the atomic SQLite snapshot tests. The checkout was
on `D:` but the default temporary directory was on `C:`. This collector explicitly
requires same-volume hard links; it correctly rejected the incompatible setup.
The full-test job now uses `runner.temp` on the checkout volume for `TMPDIR`,
`TEMP` and `TMP`. Production snapshot behavior is unchanged. Cross-volume link
failure must still be rejected, with no live-connection or file-copy fallback;
the existing regression keeps checking that boundary.
The initial CI edit put `runner.temp` at job scope, which GitHub rejected before
starting any jobs (run `47046280394`). It is now evaluated in the verification
step, where the runner context is available.

The expansion browser test still clicked an old circular-caption coordinate and
treated automatic positions as manually fixed. The maintained test now clicks
the actual painted title rectangle and explicitly pins/saves the starting layout
through viewer controls before testing its stability. It retains the node, edge,
drag, reopen and camera assertions. Three-dimensional camera vectors permit only
machine-scale arithmetic noise; negative checks reject a `1e-7` move, and 2D
comparison remains exact. All 14 layer/mode cases passed locally. Production
layout/rendering files were unchanged in this repair. CI failures and the
intermediate/final interaction receipts are retained in the frontend review.

All four complete regression jobs subsequently passed for Windows/Linux and
Python 3.11/3.13; the [matrix receipt](../release-cleanup-20261203/release-checks/ci-full-matrix.json)
identifies each job. The canonical Skill tree is
`1da77cd148cfe6e8281b9cec3a80a509b6de779f` and is unchanged by the browser-test repairs.

A further intermittent layout-browser failure read animation state in two RPCs:
the wait saw a moving arrow, then the assertion read the following idle frame.
The test now returns an atomic observed frame from the wait, retaining all
painted/moving/active assertions and recording its event and sample time.
Completion and reduced-motion checks use the same observation method. All 41
layout-browser checks passed on retest, with unchanged recording data and no
browser/resource errors. Before/after receipts are in the frontend review.

The cleanup preserves project-owned native execution, the independent observer,
stable graph identities, declared semantics and the existing strict gates.
Failures found in the preceding commit are retained alongside their repairs
and retests in the cleanup record.
