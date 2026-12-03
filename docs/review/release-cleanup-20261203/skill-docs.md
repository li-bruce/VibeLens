# Skill and source-guide cleanup

Date: 2026-12-03. Baseline: `fcf4b4f9`. Scope: agent instructions, source
navigation, architecture boundaries and portable historical citations.

## Findings and changes

| Finding | Change | Preserved behavior |
|---|---|---|
| The main Skill mixed phase routing with lengthy integration recipes | Move implementation details to a required [implementation contract](../../../skills/vibelens/references/implementation-contract.md); move delivery recipes to [native-boundary acceptance](../../../skills/vibelens/references/validation-rules.md#acceptance-at-native-boundaries) | Every original implementation and acceptance paragraph remains in the entry point or its required reference |
| Source guides contained chronological additions under unrelated headings | Add task-based navigation; group runtime notes with capture, and source/rendering notes with their corresponding boundaries | Existing execution paths, checks and evidence links remain available |
| New backend and frontend helper boundaries were not documented | Document query shaping, driver hooks, 2D edge painting, 3D visibility and playback ownership in both source guides | Public entry points, model identity and execution authority remain with their existing owners |
| A historical trial audit linked to 47 files in an unshipped local workspace | Preserve each label and path as a literal citation; archive the exact original and its SHA-256 | Original findings, code citations and failure evidence remain unchanged; link checking stays strict |

The main Skill is **2,387 whitespace-separated words**, down from **3,258**.
The required details remain available through direct phase links. The metadata
version is `0.16.0`, matching the planned release. See the
[routing receipt](skill-routing.json).

The entry point still requires explicit invocation in the current conversation
and project, user selection of drive or observe mode, confirmed business/state/rule
networks, owned-source scope, per-batch recall and synchronization, actual capture,
independent expectations, strict verification and separate result categories.
The refactor does not change host invocation policy, model schemas, validators,
native execution or existing acceptance assertions.

## Validation and repair evidence

| Check | First result | Repair and retest |
|---|---|---|
| Historical publication links | Two newly added relative evidence links traversed one directory too far | Corrected the paths; all scoped links pass. [Original failed check](docs-links-first.json) |
| Instruction retention | Audited 15 implementation paragraphs and 10 acceptance paragraphs against the Git baseline | All retained in the main Skill or required reference; reference prefixes are the only normalization |
| Historical evidence | SHA-256 and reconstructed citation conversion checked | Exact original hash matches; all 47 labels and targets retained |
| Skill metadata and Markdown | `quick_validate.py skills/vibelens` | Passed |
| DeepSeek Harness integration | Could not load `@deepseek-ai/cordis`; local pinned test dependencies were absent | No host result claimed here; release packaging owns installation and the full integration run |

The combined [documentation result](docs-checks.json) records the paragraph,
provenance and link checks. The generic link checker and historical-link catalog
were not changed. The helper used for rearranging guide sections initially used
the wrong repository-parent index and stopped before writing; correcting that
local helper allowed the intended paragraph relocation.

The [release-facing documentation check](release-docs-check.json) also checked
18 changed Markdown files and 10 active version surfaces after the release notes
were added. Links and version references passed; `git diff --check` was clean.
Historical catalog versions remain tied to their actual publication receipts.

Historical source: [application audit](../behavior-contracts-sequential/p7-trials/repair-29/application-pending-fixes.md).
Its [byte-exact original](application-pending-fixes.original.txt) has SHA-256
`73b9fa98737c658cf1adc7ffb27be6dd0d074c4fc0b54e6c2933b754ecada1ff`.
The [conversion receipt](historical-link-repair.json) records every original
link target. No missing trial source is presented as a published repository file.

This report covers documentation and routing checks. Runtime, browser,
distribution and clean-export acceptance are recorded separately for the release.
