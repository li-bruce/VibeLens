# Horizontal bands: resizing, alignment and dense routes

Date: 2026-12-02. Branch: `feat/setcola-group-layout`. Base: `9b901fb7`.

## Findings and changes

| Request | Finding | Implemented change |
|---|---|---|
| Children still stack vertically | ELK's rightward direction does not prevent disconnected components and parallel branch ranks from stacking | Pack independent components horizontally; independent ranks with at least five members wrap across several columns. Dependencies and cycles retain their order |
| Resize each layer | Separators were painted guides only | Drag a bottom separator vertically. Lower visible layers and their saved members move rigidly; camera, node size and identities stay fixed. Save sizing and support Undo |
| Few adjacent-layer connections | Cross-layer links are hidden by default; adjacency of planes is not a required model relationship | Compare model, folded projection, display eligibility and routed paths separately. The explicit switch restores all 61 cross-layer edges in the collapsed fixture |
| One concept represented across several layers | Whole-set alignment cannot adjust separate root representations within a group | Add bounded root-subtree alignment inside each group's horizontal extent, after coarse alignment. Use every eligible visible layer pair, not only adjacent pairs |
| Cramped bands | Layer gap 110 and sibling gap 38 | Increase to 190 and 54 world units. Saved layouts retain their positions until Arrange/expansion |
| Too many local edges | Spatial bus grouping missed genuine shared-source/target fans | Prefer typed fan-in/fan-out bus groups, keep separate semantic layer pairs and directions; add certified rounded elbows. Existing curve bundling remains available |

The branch-rank rewrite preserves partial order: independent siblings may occupy
several columns, while later dependent ranks move right to make room. It does
not invent an execution sequence among siblings. Some vertical branching is
still useful and intentional. Wide groups wrap when their available width is used.

Dragging a separator changes the region's **height**. It does not stretch glyphs
or rescale the camera. Saved boundaries are keyed by adjacent layer IDs. Arrange
and expansion recompute natural boundaries and retain requested minimum heights.
Manual pins continue to override ideal automatic placement.

## Relationship inventory

The retained source contains 320 model edges. It is not a one-to-one count of the
folded view: state/rule projection and folding create a different presentation.
The tested collapsed projection contains **80 eligible relations** with no missing
endpoints. Default painting displays 19 same-layer relations and hides 61
cross-layer relations. Enabling the switch paints all 80, each with a route.
The switch does not modify the model or layout input.

Some semantic layers have no direct pairwise relation. For example, an API can
map directly to a function without a separate API-to-directory relation. Layer
order does not authorize inventing intermediate facts. This inventory verifies
the retained recording's presentation, not the completeness of every project.

One genuine routing failure was also discovered in the expanded function view:
a scope boundary port fell inside a nearby child glyph's screen-sized obstacle
at overview zoom. The shared adapter now finds a nearby free point on the same
boundary. Ordinary nodes remain connected at their icon centres. Fully blocked
boundaries still report failure; obstacles and edge facts are never discarded.

## Verification and failure history

| Check | Result | Evidence |
|---|---|---|
| Bands and resizing | 9 cases pass; eleven parallel branches occupy four columns; saved sizing round-trip; 1,200-node packing about 122 ms in this run | [Unit results](unit-final/result.json) |
| Joint layout invariants | 5 cases pass, including 420 sets, protected order, pins, determinism and unchanged model | [Cross-layer regression](cross-regression/result.json) |
| Real desktop browser | 41 checks pass, seven populated views, native double-click/drag/undo, captions, five route modes, both renderers' transient playback and preference persistence; no page/resource errors | [Final browser](browser-final/result.json) |
| Dense function routes | Rounded: 108/108; bus: 108/108 with 26 shared trunks; curve: 108/108 with six bundled edges. No unresolved paths | [Final browser](browser-final/result.json) |
| Actual libavoid | Rectangle/circle blocked exits reproduce failure, then route safely after boundary relocation. Movement, rectangular obstacles, bundles, cross-plane paths and 24 icon types also pass | [Routing](routing-ports/results.json) |
| Replay workspace | 32 desktop checks pass | [Replay](replay-workspace/result.json) |
| Existing graph regressions | 16 scripts pass: layout, captions, endpoint centres, filters, ownership, Timeline, strokes and spatial geometry | [Regressions](regression-first.json) |
| Routing control regression | Final worker message cancels delayed progress repaint; stale epochs ignored; compatible bus grouping retains all IDs | [Control checks](routing-controls.txt) |
| Maintained source | Syntax, lint and formatting pass: 251 Python and 157 JavaScript modules | [Source quality](source-quality-final.json) |

1. [First expanded unit run](unit-expanded/result.json) failed because the
   synthetic branch fixture omitted its business-layer declaration. Adding the
   actual layer contract made it exercise directed business layout. The order
   assertion was retained; the [retest](unit-final/result.json) passes.
2. [Initial browser](browser-first/result.json) passed the initial 38 checks.
   The added dense-view assertions then caught stale-frame sampling and a real
   missing route. [Dense failure](browser-dense/result.json) and
   [settled failure](browser-settled/result.json) are retained.
3. The dense failure was isolated to a blocked boundary port:
   [scene and blockers](browser-diagnose/unresolved-scene.json). After relocation,
   the worker solved 108/108 paths, but a pending 150 ms progress notification
   could still leave the painted map temporarily empty while reporting idle:
   [retest exposing repaint delay](browser-fixed/result.json).
4. Final worker completion now repaints immediately. Tests wait for scheduled
   layout/routing work before comparing actual painted paths. The
   [final run](browser-final/result.json) retains exact edge-ID equality checks
   and passes all 41 cases.
5. Three shipped example viewers were synchronized with maintained assets.
   Managed manifest plans reported zero runtime changes, conflicts or retired
   files. [Copy inventory](example-sync.json), [manifest plans](example-manifests.json).

The final retained-recording layout reduces summed cross-layer horizontal span
from 336,141 to 231,788 world units (about **31%**). Coarse placement reaches
252,730; within-set refinement supplies the remaining improvement. The inversion
metric falls from 138 to 133. These are geometric proxies on one fixture, not
counts of all intersections in the routed curves or a global-optimum guarantee.
The second pass protects existing local order, pins, vertical placement, group
extent, overlap and horizontal span. Its limit is 120 additional candidates.

This is targeted desktop layout/routing acceptance on an unchanged retained
recording (SHA-256 recorded in browser results), not a new native application or
dialogue trial. No mobile acceptance was added. The full repository package gate
still has the pre-existing 47 nonportable links in the historical
`repair-29/application-pending-fixes.md`; that file and its checks were not
weakened. See [package check](package-check.txt).

## Visual evidence

Horizontal business flow using a shared bus:

![Horizontal bus](browser-final/horizontal-bus.png)

Dense functions with certified rounded elbows; the current selection emphasizes
its immediate neighborhood:

![Dense rounded routes](browser-final/dense-rounded.png)

The [bus view](browser-final/dense-bus.png) retains the same identities.
[Resized band](browser-final/resized-band.png) records a real pointer drag.

## Routing choices and limits

Use **rounded elbows** for a broad horizontal flow with obstacles, **bus** for
compatible fan-out/fan-in, or **curve + bundling** for softer shared channels.
Straight mode preserves straight geometry. Modes do not guarantee a crossing-free
drawing, and shared trunks do not reduce the number of selectable relations.

The implementation reuses [ELK Layered](https://eclipse.dev/elk/reference/algorithms/org-eclipse-elk-layered.html)
for local dependency ordering and [libavoid](https://www.adaptagrams.org/documentation/libavoid)
for obstacle-aware paths. The grouping, boundary-port selection and constrained
cross-layer refinement are VibeLens adaptations. Shared 3D joint placement and a
worker-based incremental global solver remain future work.

## Reproduce

```powershell
$env:BO_BAND_EVIDENCE = '.validation/bands-new'
node tools/test_band_layout.mjs
node tools/test_routing_controls.mjs
$env:BO_BROWSER_EXECUTABLE = 'C:/Program Files/Google/Chrome/Application/chrome.exe'
$env:BO_BROWSER_EVIDENCE = '.validation/routing-new'
node tools/test_routing_browser.mjs
.venv/Scripts/python.exe -B -X utf8 tools/test_set_layout_browser.py --out .validation/band-browser-new
```
