# Viewer cleanup and regression evidence

The cleanup separates drawing primitives, visible-body selection and transient
playback from the renderer controllers. It preserves graph identity, schemas,
layout, saved positions, cameras, routing and lazy loading of the 3D renderer.
Baseline: `fcf4b4f9` on `feat/setcola-group-layout`.

## Module boundaries

| Module | Responsibility | Inputs and ownership |
| --- | --- | --- |
| `planar-edge-paint.js` | Stroke and arrow drawing; route sampling | Receives accepted paths, styles and a Graphics-compatible surface. Owns no graph, DOM, pools or router. |
| `spatial-visibility.js` | Visible glyphs, region bounds and containment projection guides | Pure selectors over current geometry. Owns no GPU resources. |
| `spatial-playback.js` | Pulse rings, instanced transfer arrows, animation timing and teardown | Receives the scene, current geometry, projection and frame callbacks. Disposes only resources it creates. |
| `renderer.js` | 2D scene paint order, pooling and render-state interpretation | Delegates line primitives; retains the accepted routing paths. |
| `spatial-renderer.js` | 3D scene, camera, layout, selection and picking | Delegates visibility and playback. Keeps prior helper exports and debug getters. |
| `semantic-view.js` | Accessible graph controls and their event metadata | Receives current transfers both when updating and rebuilding controls. |

The local-module import audit found no cycles in the scanned static and literal
dynamic imports. It excludes vendor/generated assets. This is an import-boundary
check, not a proof of all runtime dependencies. The remaining large modules are
`viewer.js` (application composition), `layout.js` (layout orchestration),
`graph-core.js` (graph projection) and `recording-timeline.js` (timeline controls).
They retain existing behavior in this release; this cleanup does not claim that
all controllers are now small. See [module inventory](frontend/module-audit.json).

## Failures, fixes and retests

| Failure | Cause and correction | Retest |
| --- | --- | --- |
| Edge-color test expected a cross-layer edge that was hidden. | The test predates the default hidden cross-layer display. Its setup now explicitly enables persistent cross-layer edges before checking colors and moving arrows. | Both renderers pass. Exact color and payload assertions remain. |
| Geometry test could not find a cross-layer port. | The geometry fixture now explicitly enables the connections whose ports it checks. | All six containment, drag, visibility and port checks pass. |
| Timeline transfer IDs were present, but accessible edge payloads were empty. | A real defect: playback rebuilt accessible controls after transfer metadata was written. `SemanticView` now receives current transfers on every rebuild and on event updates. | Focused test fails before the fix and passes after; the full timeline test also passes. |
| Earlier CI reported a SetCoLa browser failure. | The current 41-check test was rerun unchanged. No new layout defect was reproduced. | All 41 checks pass, including hidden-link defaults and transient playback reveal. |
| The rebuilt legacy demo kept application actions disabled after starting capture. | Its overview adapter first unfolded and arranged 197 implementation nodes, then tried to hide almost all of them. The adapter now selects business/state types before the native layout. Source and parameter exploration retain their full scopes. | Both languages pass the complete demo test, including eight presets, 3D, source, v2 archive and denied-download replay. A new exact-ID assertion checks all confirmed business nodes, every declared state and their ancestors. |

The display-default test changes do not remove assertions. The separate SetCoLa
test still verifies default hiding, triggering-edge reveal, reduced motion and
preference persistence. The timeline correction changes shared accessible
metadata, not recorded events or graph relations.

Failure logs: [colors](frontend/edge-colors-before.log),
[ports](frontend/graph-quality-before.log),
[timeline](frontend/timeline-before.log),
[focused transfer regression](frontend/semantic-transfer-before.log).
Retests: [colors](frontend/edge-colors-after.log),
[geometry](frontend/graph-quality-result.json),
[timeline](frontend/timeline-result.json),
[focused transfer](frontend/semantic-transfer-after.log),
[SetCoLa](frontend/set-layout-result.json).

Legacy demo evidence: [original timeout](frontend/legacy-demo-before.json),
[instrumented broad layout](frontend/legacy-capture-broad-layout.log),
[narrowed layout](frontend/legacy-capture-narrowed.log),
[complete retest](frontend/legacy-demo-after.json). The targeted diagnosis showed
34 intermediate nodes instead of 197, then the intended 12-node overview. The
change is confined to the static story adapter; canonical viewer code and the
full archive are unchanged.

## Release CI: expansion test maintenance

CI run `47045222912` and an unchanged local run both passed 7 of 14 expansion
cases. The first repair passed 10; the final retest passed all **14 cases across
seven layers in 2D and 3D**, with no browser errors. These changes affect the
test harness only; canonical renderer, graph and layout code are unchanged.

| Finding | Test correction | Retained check |
| --- | --- | --- |
| Six 2D cases tried to close a region at a coordinate calculated from an obsolete circular boundary. | Double-click the center of the actual painted caption rectangle, transformed through the current camera. | Real pointer expansion/closure and identity checks in business, state, rules, structure, code and data. |
| The 3D state camera rounded a component by at most `2.84e-14`. | Compare position/target components within 16 scaled machine epsilons; compare any other camera fields exactly. Negative guards reject `1e-7` drift and any 2D pan drift. | Exact 2D camera equality and numerically unchanged 3D position/target. Raw camera values are saved. |
| Once caption targeting worked, four 2D cases expected every initial automatic placement to remain fixed during automatic expansion. | Establish a manual layout through native selection and the `P` pin shortcut; verify every initial node's pin and server-acknowledged saved preference before taking the baseline. | Every original before/after position assertion, real drag, two expansion cycles, original edge membership and bound-definition checks remain. |

The intermediate position failures were in business, state, rules and code.
Automatic layout is allowed to arrange unpinned nodes. Preserving those initial
automatic coordinates would conflict with the requested automatic expansion
layout. The separate unchanged `test_set_layout_browser.py` still checks native
automatic expansion across all seven views, fixed expansion anchors, unchanged
cameras and rectangular regions. `test_readability_browser.py` checks visible
labels, routing, graph identity and manual-layout persistence.

[CI failure](frontend/expansion-ci-before.json),
[local reproduction](frontend/expansion-before.json),
[caption/camera repair](frontend/expansion-caption-fix.json),
[final snapshots](frontend/expansion-after.json), and
[compact comparison](frontend/expansion-summary.json) preserve every case,
failure, pin confirmation and camera difference. The [retest output](frontend/expansion-after.log)
records the successful browser process. Screenshots retain the
[failed close](frontend/expansion-state-before.png),
[successful close](frontend/expansion-state-after.png) and
[expanded 3D state model](frontend/expansion-state-3d.png).

The next CI run (`47046380053`) exposed an intermittent SetCoLa test race after
38 completed checks. Its 3D transfer wait succeeded, but a separate browser read
observed the idle gap after that animation. The test compared different frames.
`layout_browser_checks.py` now returns the complete witness from the successful
wait predicate. Painted paths, active/moving IDs, event sequence, recorded time
and sampling time are captured together. Completion and reduced-motion checks
use the same atomic observation. The original visibility, arrow, active-edge
subset, completion, persistence and zero-error assertions remain.

The full focused retest passed **41 checks**, with no browser/resource errors
and the recording hash unchanged. Evidence: [CI failure](frontend/set-layout-ci-race-before.json),
[failed frame](frontend/set-layout-ci-race-before.png),
[retest](frontend/set-layout-atomic-after.json),
[timed witnesses](frontend/set-layout-atomic-summary.json),
[3D retest capture](frontend/set-layout-atomic-after-3d.png) and
[process output](frontend/set-layout-atomic-after.log). The helper passes the
repository's Black configuration (100 columns, Python 3.11) and Ruff checks.

## Verification

- Thirty exact drawing-command traces captured from the pre-extraction 2D
  renderer match the extracted implementation. The cases cover straight and
  curved paths, polylines, solid and dashed strokes, borders, arrow types and
  zoom scales. Route inputs remain unchanged.
- The isolated 3D playback test covers route readiness, reverse transfers,
  clocks, bounded waiting, geometry reuse, reduced motion, completion and
  resource disposal. It also checks that model IDs and coordinates are unchanged.
- Nested-region browser comparison: **69 checks passed**, including unchanged
  IDs, positions and camera, opaque glyphs and bounded region fill.
- Readability browser comparison: **124 checks passed** across functions,
  business, states, rules, API, project and database views. All **108 function
  labels** are visible; every tested view has zero measured label overlap and
  zero truncation. Saved manual layout survives reload.
- Timeline: **12 scenario groups passed**, including exact transfer payloads,
  cursor alignment, seeking, looping, zoom, persistence and zero business writes.
- Existing region emphasis and spatial interaction/bounds/plane/workspace/object
  regressions pass. Changed canonical JavaScript passes ESLint and Prettier.

[Comparison checks](frontend/comparison-results.json) contain each result.
Full geometry captures and raw logs remain under
`.validation/release-cleanup-20261203/frontend/`. Original historical evidence in
`docs/review/recording-timeline/browser-01/` was restored and left unchanged.
These are renderer and interaction tests against immutable recordings/fixtures;
they do not establish new business-runtime correctness or application acceptance.

## Screenshots

The same function view remains readable after the module extraction:

![Functions after cleanup](frontend/functions-2d.png)

Expanded regions keep labels and glyphs readable in both renderers:

![Expanded function detail](frontend/functions-2d-detail.png)
![Spatial function regions](frontend/functions-3d.png)

The timeline regression retains its failing capture and the passing run:

![Timeline before metadata fix](frontend/timeline-before.png)
![Timeline after fix in 2D](frontend/timeline-after-2d.png)
![Timeline after fix in 3D](frontend/timeline-after-3d.png)
