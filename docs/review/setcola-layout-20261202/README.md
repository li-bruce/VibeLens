# Set-based layout: implementation and regression

Date: 2026-12-02. Branch: `feat/setcola-group-layout`; base: `8d06a6cb`.

Archived text artifacts use LF line endings; recorded payloads are unchanged.

This is first-version layout acceptance, using the maintained viewer and existing
immutable recording data. No new dialogue trial, native application acceptance,
model migration or main-branch release was run. The later cross-layer optimizer
is a [design](../../development/setcola-layout/cross-layer-design.md), not a shipped capability.

## Outcome

| Check | Result | Evidence |
|---|---|---|
| New set solver and integration | 11 cases pass: four shapes, shared identity, cycles/forest, invalid input, pins, hidden ancestors, moving bounds, 3D seeds, scale | [Unit result](unit-final/result.json) |
| Real browser controls | 12 checks pass; four methods, drag/pin, undo in both renderers, server-acknowledged reload, folding, 2D/3D and three conceptual views | [Browser result](browser-release/result.json) |
| Existing shared and concept layout | Pass, including fork/join, shared rules and cycles | [Shared](shared-layout.log), [Concept](concept-layout.log) |
| Source proximity | Pass | [Result](proximity-layout.log) |
| Replay dock and Timeline | 32 desktop combinations pass, with English/Chinese and 2D/3D | [Replay result](replay-regression/result.json) |
| Syntax, lint, formatting | Pass; 251 Python and 151 JavaScript modules | [Source quality](source-quality.json) |

The new browser test saw no page exceptions or failed resource requests in its
final run. The replay regression intentionally requests a missing SVG to prove
its HTTP diagnostics work; that recorded 404 is a negative control. Its normal
requests passed. The local Python environment printed its existing Miniforge
location warning; source checks still exited successfully.

## Failures, corrections and retest

| Run | Observed cause | Correction and evidence |
|---|---|---|
| [First](browser-first/result.json) | Test assumed an obsolete `all` option in the view selector | Use the canvas layer navigator |
| [Retest](browser-retest/result.json) | Test tried to click the navigator's hidden accessibility button as a pointer target | Click its visible Canvas2D All control |
| [Controls](browser-controls/result.json) | All-layout interactions passed, but the read-only recording fixture was used as live mode; `/api/code/graph` returned 404 | Explicitly open the retained recording; do not fake a successful live source response |
| [Recorded](browser-recorded/result.json), [diagnostic](browser-diagnostic/result.json) | Test switched to a different view before reload, then created a new draft over the old draft; expected coordinates belonged to the previous view | Verify persistence within the named business view and keep all-elements shape tests separate |
| [Views](browser-views/result.json) | All corrected browser assertions pass | Inspect screenshots; localize type captions |
| [Final](browser-final/result.json) | All corrected browser assertions pass after final caption and indexing changes | Retain results and screenshots |
| [3D undo](browser-undo3d/result.json) | Add explicit 3D method/geometry undo assertion; all 12 checks pass | Same UI and recording, with both undo paths covered |
| [Release candidate](browser-release/result.json) | Protect the layout selector before preferences/graph load; all 12 checks pass | No page errors or failed requests |

These were test integration errors, not evidence of corrupted production graphs.
Code review also found that undoing a method change should restore the method
with its coordinates. This implementation adds that behavior and an explicit
browser regression. It also indexes group-local ordering edges once, avoiding
one full edge scan per group.

## Performance boundary

On this machine, the recorded synthetic benchmark took about 78 ms for 1,500
set-layout units (including a pairwise separation assertion), and 127 ms for the
600-node full `calculateLayout` pipeline. These fixtures have no edges and varied
groups/layers. They are packing baselines, not evidence for dense ELK ordering or
large-graph WebGL frame rate. The retained conceptual regression separately
exercises linked conceptual graphs. No claim of globally optimal crossing
reduction or joint multi-layer optimization is made.

## Screenshots

The recording retains its original source labels. This work changes geometry and
type captions, not historical semantic names or recorded state facts.

![Business flow with set grouping](browser-final/business-zh-CN.png)

![State view](browser-final/states-zh-CN.png)

![All visible layers with set rings](browser-final/sets-circle.png)

The [rule view](browser-final/rules-zh-CN.png) and
[shared 3D placement](browser-final/shared-3d-seeds.png) are retained too. Dense
cross-layer links remain a limitation of the first version; joint alignment is
the next design task.

## Reproduce

Install the viewer dependencies with `python tools/setup_viewer.py`, and the
test's Python Playwright/Chromium dependency. Use `BO_BROWSER_EXECUTABLE` for an
installed Chromium executable if appropriate.

```sh
node tools/test_set_layout.mjs
python tools/test_set_layout_browser.py --out .validation/set-layout-browser-new
node tools/test_shared_layout.mjs
node tools/test_concept_flow_layout.mjs
node tools/test_proximity_layout.mjs
node tools/test_replay_workspace_browser.mjs
python tools/check_source.py --format
```

Use a fresh browser output directory for each run. The helper
`node tools/serve_recording_viewer.mjs RECORDING [PORT]` serves unchanged recording
facts with in-memory preferences only; it does not expose the source application's
live APIs. Open the recording from the recording selector before requesting all
layers. The new unit test is registered in `tools/verify.py`; the browser test is
registered in the existing CI browser job.
