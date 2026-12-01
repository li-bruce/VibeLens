# Overview captions and cross-layer connections

Date: 2026-12-02. Branch: `feat/setcola-group-layout`; base: `29d460b3`.

## Changes and causes

| Issue | Cause | Change |
|---|---|---|
| Names disappeared in dense 2D overviews | The renderer skipped non-business captions below 24% zoom when more than 30 glyphs were visible | Always draw visible glyph captions, with a 10px minimum and bounded width; long names still truncate |
| Too many static cross-layer connections | Rendering used all eligible edges | Shared display policy hides cross-layer edges by default; the bottom toolbar can show them continuously |
| Hidden connections needed during playback | Event matching and painting used the same presentation | Keep all eligible facts for matching; reveal only matched edge IDs during animation, then clear them |
| Layers were arranged independently | Joint alignment was still a design document | Add bounded horizontal translations and swaps of rigid groups after local band packing |

The visibility switch is saved per project and works in 2D and 3D. Live events
and recorded events share `animateEvent`; browser evidence here uses retained
recordings, not a new live application execution. Reduced motion briefly shows
the triggered line without arrows. Opening a recording, completing an animation
or stopping it clears transient connections. A paused step continues the existing
repeat animation, including the static gap between repetitions.

The layout reads all eligible connections regardless of the display switch. It
considers arbitrary visible layer pairs, including nonadjacent layers. Local
coordinates, pins, expansion anchors, vertical bands and local edge direction
stay fixed. Candidates cannot increase overlaps, local horizontal span,
cross-layer horizontal span or pairwise straight-link inversions. Search uses
at most 240 candidates. Graph facts and IDs do not change.

The optimizer moves whole 2D groups; it does not yet refine nodes within a group
or replace the 3D force layout. Existing positions remain until Arrange or
expansion. It does not guarantee an optimum or eliminate dense many-to-many
crossings. Pairwise inversions are a layout metric, not routed-curve crossings.

## Results

| Check | Result | Evidence |
|---|---|---|
| Shared visibility and joint layout | 5 cases pass, including skipped-layer links, protected state order, unchanged graph, rigid members, pins, deterministic/duplicate-neutral geometry and 420 sets | [Unit](unit-final/result.json) |
| Horizontal bands | 7 cases pass, including 1,200 nodes, viewport aspect, expansion anchor, pins, rectangle ports and obstacles | [Bands](band-final/result.json) |
| Actual browser | 31 checks pass; seven populated views, low-zoom captions, default/explicit visibility, actual transient arrows in both renderers, automatic reveal completion, reduced motion and acknowledged persistence | [Final browser](browser-final/result.json) |
| Replay dock | 32 desktop combinations pass, English/Chinese and 2D/3D | [Replay](replay-workspace/result.json) |
| Routing | Real libavoid obstacle, movement, bundle, cross-layer and 24 icon checks pass | [Routing](routing/results.json) |
| Existing unit regressions | 15 scripts pass, including captions, endpoints, views, shared geometry, replay ownership, Timeline and relation strokes | [Final regressions](regression-final.json) |
| Maintained source | Syntax, lint and format pass: 251 Python and 154 JavaScript modules | [Quality](source-quality.json) |
| Distribution artifacts | All 4 tests pass, retaining byte identity, compact package limits and host isolation | [Distribution](distribution-retest.txt) |
| Full package gate | Viewer/runtime byte checks pass after example sync; global documentation check remains blocked by 47 existing absolute links in an older transcript | [Package](package-retest.txt), [scope](document-scope.json) |

At 17% overview zoom the real fixture rendered captions for all 32 glyphs.
The default hid 61 cross-layer connections; the switch restored their routed
paths. After two expansion steps, rigid-set alignment reduced total cross-layer
horizontal span from 337,686.63 to 261,848.10 (22.46%). Pairwise inversions stayed
at 135; nine groups and 88 unique endpoint-pair links were evaluated. These are
world-coordinate layout metrics, not observed execution times or browser FPS.

The 420-set unit search took about 46ms on this machine; the 1,200-node band
packing case took about 153ms. The latter is an edgeless packing case, not a
dense cross-layer stress test. The retained 20,000-edge Three.js buffer check
still builds one line batch and one filled-arrow instance batch.

Both browser runs had zero page exceptions and zero failed resources. The
replay suite's intentionally missing SVG remains its diagnostic negative
control. The existing Miniforge location warning accompanies a successful source
check. The recording remains byte-identical, SHA-256:
`a11c42405b454495c01351cefd6a45b2657460be68064bafb01a62e62a9af45e`.

## Failure, correction and retest

1. The prior caption gate and lack of a joint solver were identified in source.
   [Earlier horizontal-layout evidence](../horizontal-bands-20261202/README.md)
   remains unchanged.
2. [First browser run](browser-first/result.json) passed the initial 30 checks.
   The final run adds reduced-motion coverage and verifies reveal completion
   between held-step loops and server-acknowledged persistence.
3. [First regression run](regression-first.json) passed 14 scripts and failed
   `test_relation_strokes.mjs`: it expected 1,000 rendered edges but the new
   default hid the 500 cross-layer edges. This synthetic full-buffer benchmark
   now explicitly sets `showCrossLayerLinks: true`. Its full-count, shader,
   seven-style and bounded-batch assertions were retained. No product behavior
   was changed to make the old expectation pass.
4. [Retest](regression-final.json) passes all 15 scripts. Browser tests separately
   prove default hiding and the explicit switch using real rendering paths.
5. Distribution initially stopped when its Windows `mklink /J` test command
   returned exit code 1 under the sandbox. The unchanged test passed outside
   that sandbox; no assertion or path-security check was removed.
6. [Package first](package-first.txt) found stale shipped example viewers,
   including the earlier missing `band-layout.js`. The three example viewer
   directories now match maintained assets. Their managed manifests were
   refreshed after a plan proved zero runtime changes and zero retired files.
   [Sync inventory](example-viewer-sync.json), [manifest plans](example-managed-manifests.json).
7. The next package run reached the global link check and reported 47 absolute
   links in `repair-29/application-pending-fixes.md`. That historical file matches
   HEAD; it was not rewritten or exempted. Changed documents pass their link
   check. This pre-existing documentation failure remains open, so the full
   repository package gate is not reported as passing.

No new dialogue trial, native application acceptance, release tag or main-branch
merge was performed. These are targeted UI/layout checks on retained evidence.

## Screenshots

Names and separate layer bands at overview scale; cross-layer links hidden:

![Overview captions](browser-final/captions-and-bands.png)

The same view with the cross-layer switch enabled:

![Cross-layer links enabled](browser-final/cross-links-enabled.png)

A recorded event temporarily reveals its matched connection:

![Triggered connection in 2D](browser-final/2D-triggered.png)

The [3D frame](browser-final/3D-triggered.png) verifies the shared visibility
policy. Its existing 3D placement is not evidence of the new 2D alignment solver.

## Reproduce

```powershell
$env:BO_CROSS_LAYER_EVIDENCE = '.validation/cross-layer-unit'
node tools/test_cross_layer_layout.mjs
$env:BO_BROWSER_EXECUTABLE = 'C:/Program Files/Google/Chrome/Application/chrome.exe'
.venv/Scripts/python.exe -B -X utf8 tools/test_set_layout_browser.py --out .validation/cross-layer-browser-new
$env:BO_REPLAY_WORKSPACE_EVIDENCE = '.validation/cross-layer-replay'
node tools/test_replay_workspace_browser.mjs
```

Use a fresh browser output directory. New unit checks are registered in
`tools/verify.py`; the browser helper runs through the existing layout browser
entry point. [Implementation and remaining work](../../development/setcola-layout/cross-layer-design.md).
