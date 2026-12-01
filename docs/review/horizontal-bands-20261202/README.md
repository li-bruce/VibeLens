# Horizontal 2D bands — implementation and checks

Date: 2026-12-02. Branch: `feat/setcola-group-layout`; base: `3846a26b`.

## Delivered

- Named, colored horizontal bands separate the occupied semantic layers.
- Default Cluster and Set groups/rows/grid layouts use landscape space. Expanded
  same-layer groups use rounded rectangles and horizontal packing.
- Double-click expansion arranges visible content automatically, keeping the
  camera and clicked anchor. Pins carry their descendants; free groups yield.
- Layer reordering rearranges 2D bands. Rectangle bounds are shared by drawing,
  picking, endpoint placement and obstacle routing. 3D keeps circular containment.
- Existing IDs, relationships, observations and saved recordings are unchanged.

An existing saved layout remains in place on load. Choose **Set groups** and
**Arrange** once to apply the new arrangement. Subsequent double-click expansion
arranges automatically. Ring/stress/layered alternatives retain their old solver.
Manual pins can override band spacing; release conflicting pins before Arrange.

## Results

| Check | Result | Evidence |
|---|---|---|
| Horizontal geometry | 7 cases pass: seven bands, viewport aspect, children/anchor, rectangle ports, obstacle certificates, multiple pins, 1,200 nodes | [Unit](unit-final/result.json) |
| Actual browser interactions | 24 checks pass: all seven populated views, native double-click in five expandable views, exact anchor/camera, drag/pin/reload, undo, renderer switch, wide viewports, layer reorder | [Browser](browser-release/result.json) |
| Routing engine | Real libavoid routes avoid rectangular obstacles; existing movement, bundles, cross-layer routes and 24 icon types pass | [Routing](routing-retest/results.json) |
| Existing layout regressions | Six scripts pass: containment, expansion, routing controls, shared layout, concept flow and source proximity | [Regressions](regressions.json) |
| View and renderer compatibility | Eight scripts pass: prior set solver, view selection, layer order, edge centers, graph controls, layer ruler, spatial bounds and planes | [Compatibility](compatibility.json) |
| Replay workspace | 32 desktop combinations pass, with English/Chinese and 2D/3D | [Replay](replay-workspace/result.json) |
| Source quality | Syntax, lint and format pass for 251 Python and 152 JavaScript maintained modules | [Quality](source-quality.json) |

The final layout browser run recorded zero page exceptions and zero failed
resource requests. Its immutable recording SHA-256 is
`a11c42405b454495c01351cefd6a45b2657460be68064bafb01a62e62a9af45e`.
Business and API views have no same-layer expandable parent in this fixture;
their bands were checked, while five other views exercise native double-click.
The replay suite's deliberately missing diagnostic SVG is its existing negative
control, not an unresolved viewer resource. The local source checker retains
the existing Miniforge location warning and exits successfully.

This is layout/UI regression on retained facts, not a new application execution,
dialogue trial, P7 reacceptance, or main-branch release. No new chat was opened.

## Failure history and corrections

| Evidence | Cause | Correction |
|---|---|---|
| [Initial visual](initial-browser/sets.png) | Root grouping alone left narrow arrangements; expanded children still used circles | Shared horizontal subtree packing and viewport-aware spacing |
| [Unit first](unit-first/result.json) | Synthetic fixture used arbitrary `layer` labels instead of the real type/facet protocol | Supply real state/decision/endpoint/file/dataset classifications |
| [Browser second](browser-second/result.json) | Test selected children hidden by the active view | Use the viewer's shared `displayChildren` eligibility |
| [Browser third](browser-third/result.json) | Test imported a module from an incorrect `/assets/` URL | Use the fixture's real root URL; retain the 404 evidence |
| [Browser fourth](browser-fourth/result.json), [fifth](browser-fifth/result.json) | Translation introduced a roughly 0.00000000000006 coordinate difference on expansion | Restore the exact saved anchor after translation; equality assertions retained |
| [Routing first](routing/results.json) | Legacy icon test omitted four types already implemented in the repository | Include reference, unknown, write and transaction; retain exact type, mesh and routing assertions |

Review also found two integration issues: a pinned parent could leave its new
children behind, and the 2D geometry flag could survive a switch into 3D until
Arrange. Both have dedicated regression checks in the final run. The unit suite
is registered in `tools/verify.py`; the expanded browser script remains in CI.

## Screenshots

![Seven named horizontal layers](browser-release/landscape-1600.png)

![Horizontal business flow](browser-release/business-zh-CN.png)

![Expanded state model](browser-release/states-zh-CN.png)

![Expanded project hierarchy](browser-release/project-zh-CN.png)

The [rule view](browser-release/rules-zh-CN.png),
[code view](browser-release/functions-zh-CN.png), and
[1920px layout](browser-release/landscape-1920.png) are retained too.
Names are the original recording's names; this change does not rewrite history.

## Performance and remaining scope

On this machine, the 1,200-node, edgeless packing fixture took about 150 ms with
pin-aware separation. This measures geometry, not browser frame rate or dense
ELK routing. A seven-layer fixture reaches a 2.62 width/height ratio in a 1600×600
layout area. Dense all-layer views still require zoom or filtering for individual
labels. Crossing minimization across layers remains the separately recorded
[next design](../../development/setcola-layout/cross-layer-design.md).

## Reproduce

```sh
node tools/test_band_layout.mjs
python tools/test_set_layout_browser.py --out .validation/horizontal-bands-new
node tools/test_routing_browser.mjs
node tools/test_replay_workspace_browser.mjs
python tools/check_source.py --format --out .validation/source-quality-new.json
```

Install the pinned viewer and test dependencies first. Set `BO_BROWSER_EXECUTABLE`
to an installed Chromium if needed. Set `BO_BROWSER_EVIDENCE` and
`BO_REPLAY_WORKSPACE_EVIDENCE` to fresh `.validation` directories before running
the corresponding browser scripts. Archived text uses LF; parsed payloads match
the original local evidence.
