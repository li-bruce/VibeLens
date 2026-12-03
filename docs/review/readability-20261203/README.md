# Call groups, captions and routing channels

Date: 2026-12-03. Branch: `feat/setcola-group-layout`. Base: `2bacf5c6`.

This change uses the retained colleague file-sharing recording to improve the
function view and the shared layout/rendering pipeline. It does not modify the
recording, model identities, source bindings, business rules or native execution.
No new dialogue trial was created.

## Implementation

| Problem | Change |
|---|---|
| Functions and values were grouped mainly by type | Canonical call and input/output relations form temporary local layout groups. Explicit network membership remains authoritative |
| Expanded owners lost their input/output constraints | Include the owner's real glyph in the local solve when internal relationships use it |
| Large expanded groups became narrow vertical stacks | Pack independent ranks and components horizontally using actual expanded footprints and a bounded landscape search |
| Different-width parallel state nodes overlapped | Recognize ranks by their horizontal occupied intervals, retaining sibling separation |
| Names did not participate in routing | Measure node/region text, place it without moving owners, and share its rectangles with routing |
| Source names wrapped their last character onto another line | Prefer source separators, such as `FileService.` / `connect`, while retaining all characters |
| Long same-row links crossed many names | Allocate bounded interval tracks inside the current band, then certify against the complete obstacle set |
| Dense scopes produced missing routes | Add bounded, cached navigation using the current edge's scope; keep strict clearance checks |
| Some fallback paths were reversed | Orient reconstructed paths by their actual source/target IDs before joining and smoothing |
| Relation captions overlapped | Measure their actual font bounds and paint captions after all line strokes |
| Fit placed moved names behind floating controls | Include planned caption bounds in explicit Fit/Arrange; saved cameras and expansion behavior remain unchanged |

The implementation is shared across semantic layers. Source mappings,
containment and indirect projections do not become execution order. Declared
parameters placed before a function indicate a reading direction, not an
invented runtime value. Geometric groups never create model nodes or edges.

`layout-evidence.js` owns typed ordering; `band-layout.js` owns horizontal packing;
`caption-plan.js` owns measured text blocks; `label-placement.js` owns bounded
collision avoidance; `routing-channels.js` owns interval tracks. Existing ELK,
R-tree indexing and libavoid remain in use. No new dependency was introduced.

## Evidence and failures

The original recording SHA-256 is
`a11c42405b454495c01351cefd6a45b2657460be68064bafb01a62e62a9af45e`.
Before and after use the same recording, 1920 × 1080 viewport, preset, full
expansion, selected function and rounded routing. A native mouse wheel gesture
also captures a focused function view. Baseline assets were frozen before edits.
The baseline server injects only a read-only path getter; its exact text and
asset hashes are retained in [before](before/result.json).

The baseline function view has 177 boxes, 108 painted glyph names and 108
eligible relations. It paints 107 routes, with 334 route/name intersections.
Names themselves have zero mutual overlap. These are different measurements;
the original issue is not presented as a failed name/name test.

Failures were retained and addressed together:

1. [First layout regression](failures/layout-failure-before.json): expanded
   owner omitted from local input/output ordering.
2. [First browser run](failures/after-01/result.json): narrow, tall packing;
   legacy source mappings misclassified as data-flow order.
3. [Second run](failures/after-02/result.json): state branch overlap and missing
   routes through dense expanded scopes.
4. [Third run](failures/after-03/result.json): remaining name collisions and
   inaccurate relation-caption width estimates in the focused view.
5. [Fit regression](failures/after-05/result.json): fitting all captions cleared
   the controls but exposed another dense-label placement case.
6. [Navigation direction](failures/routing-direction-failure.json): exact
   endpoint assertions caught reversed/incomplete paths in an older fallback.
7. [Caption test](failures/caption-browser-first/result.json): its former
   assertion required labels to stay inside owner boxes. The updated contract
   checks their actual reserved rectangle and bounded displacement, retaining
   overlap, identity, camera and pointer assertions.
8. [Source check](failures/source-lint-failure.json): removed the unused renderer
   import left after extracting caption planning into its own module.

Detailed implementation notes: [layout](layout-notes.md),
[routing](routing-notes.md), [browser sequence](browser-evidence.md).

The final dense-label fix separates physical intersection from preferred
two-pixel spacing. It first removes actual overlaps, then optimizes clearance
and distance. Only a conflicting layout receives a second bounded solve that
places constrained labels first and tries nearby obstacle boundaries. Both
captured 116-label fixtures pass without removing text, shrinking fonts, moving
nodes or exceeding the original 84-pixel displacement limit.

## Final verification

| Check | Result | Evidence |
|---|---|---|
| Real desktop viewer | 124 assertions pass; seven overview views and a native-wheel focused view; no page/resource errors | [Browser result](after/result.json) |
| Function view | 177 boxes and all 108 glyph names retained; 108/108 routes; zero name collisions, zero unresolved label placements and zero route/name crossings | [Overview](after/functions.png) |
| Focused function | Actual inputs, function, outputs and call direction remain visible; names and relation captions do not overlap | [Mouse-wheel detail](after/functions-detail.png) |
| Other semantic views | States 32/32 routes; rules 41/41; business 4/4; project 2/2; storage 2/2. All seven views have zero unresolved captions | [Browser result](after/result.json) |
| Controls and identity | Actual ID equality, expansion camera/owner, native drag, pin, arrange, fold and reload checks pass. Overview text clears the measured floating controls | [Browser result](after/result.json) |
| Old personal configuration | 11 checks pass using the baseline viewer's saved preferences: exact pin coordinates, camera, folds and expanded owners restore in current assets; Arrange preserves the old pin | [Preference migration](preferences/result.json) |
| Existing layout interactions | 41 checks pass, including layer resizing, routing modes and 2D/3D replay | [Interaction regression](checks/interaction.json) |
| Caption pointer regression | Four checks pass; saved node positions and camera remain unchanged | [Caption checks](checks/captions.json) |
| Shared regressions | 16 existing/new scripts pass; exact-label fixtures retain every label and have no glyph/text overlap | [Regressions](checks/regressions-final.json), [label fixtures](checks/label-placement-final.json) |
| Real Wasm and route direction | Captured scene has 108/108 clear paths with exact source-to-target endpoints; synthetic obstacles, cross-plane routes and icons pass | [Routing result](checks/routing-wasm.json) |
| Maintained source | Syntax, lint and formatting pass: 251 Python and 161 JavaScript modules | [Source quality](checks/source-retest.json) |
| Shipped viewer copies | All 137 assets match in each of three viewer copies; managed plans have no runtime changes, conflicts or retired files | [Copy check](checks/example-sync-final.json), [manifests](checks/example-manifests-final.json) |

The API preset contains six independent endpoints and no declared peer-to-peer
API relation in this recording. The test preserves that inventory rather than
inventing an API sequence. Its handler mappings remain in the complete graph.

Observed performance: the actual 194-node unfiltered code plane lays out in
about 0.62 seconds; 880 nodes in 80 expanded groups take about 2.45 seconds.
The 5,000-edge interval allocator takes about 11–13 ms. The captured 108-edge
complete routing solve takes about 144 ms. The two dense-label fixtures take
about 100–130 ms; 1,500 sparse labels take about 97 ms. These measure individual
layout/routing operations on this host, not rendering frame rate.

The full package check still reports the same 47 pre-existing nonportable links
in historical `repair-29/application-pending-fixes.md`. Its code-copy and
dependency checks run before that failure. The historical evidence and strict
link checks were not weakened. See [package output](checks/package-check.txt).

## Before and after

Original function overview:

![Original function overview](before/functions.png)

Updated function overview:

![Function groups with measured captions and routed channels](after/functions.png)

The same function after a native mouse-wheel zoom:

![Function inputs, calls and outputs](after/functions-detail.png)

[Original focused view](before/functions-detail.png),
[state view](after/states.png), [rule view](after/rules.png),
[saved manual layout](after/manual-layout-reloaded.png).

## Reproduce

```powershell
node tools/test_layout_evidence.mjs
node tools/test_label_placement.mjs
node tools/test_label_fixtures.mjs
node tools/test_routing_labels.mjs
node tools/test_routing_channels.mjs
$env:BO_BROWSER_EXECUTABLE = 'C:/Program Files/Google/Chrome/Application/chrome.exe'
.venv/Scripts/python.exe -B -X utf8 tools/test_readability_browser.py --out .validation/readability-new
.venv/Scripts/python.exe -B -X utf8 tools/test_set_layout_browser.py --out .validation/interaction-new
```

## Scope

The new horizontal layout, caption planner and interval tracks target 2D.
Existing shared 3D routing and playback are regression-tested, not replaced by
a new 3D layout. A complete overview still requires zooming for detailed source
inspection. Manual pins can make a collision-free arrangement impossible; they
remain fixed and unresolved geometry is reported. Straight mode remains straight.

This is desktop viewer acceptance over retained runtime evidence. It does not
claim a new application run, new dialogue acceptance, mobile coverage, an
optimal layout or a universal guarantee for arbitrary manually overlapping nodes.
