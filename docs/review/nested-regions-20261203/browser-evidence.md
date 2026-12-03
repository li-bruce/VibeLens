# Nested-region browser evidence

The test uses the unchanged colleague file-sharing recording, Chrome at
1920 × 1080, and identical view, expansion, focus and zoom actions. It checks
the complete graph, function view and project view in 2D, plus function and
project views in 3D. No business application is rerun and no new dialogue is
created.

## Findings

The original renderer paints a selected containment region with a white 88%
base and a 30% layer-color overlay. Unrelated node bodies and names are reduced
to 45% opacity. In 3D the selected surface reaches 13% opacity, while unrelated
glyphs are mixed 80% toward gray. Thus the weak foreground is partly caused by
focus styling, not a background being drawn in front of it.

The first fix made containment pale and foreground opaque. Its 61 automated
checks passed, but manual inspection of
[the function detail](intermediate/remaining-layout-wash.png) still found a
broad colored wash. Five overlapping layout-set envelopes each had a 5.5%
translucent fill. Those decorative fills were removed; their boundaries remain.
The [first-fix review](intermediate/first-fix-review.json) retains both the
passing automated checks and the failing visual review.

## Final browser result

[All 69 checks pass](after/result.json):

- Exact before/after graph identities, node positions and camera values match
  for all six captures.
- Actual double-click fold/reopen changes expansion and retains the camera.
- Pointer-wheel zoom retains graph identity.
- Every painted 2D node and node name has opacity 1; containment is painted
  earlier than the foreground.
- Each containment region uses one opaque, preblended pale fill. Decorative
  layout groups have no fill that can accumulate at intersections.
- 3D surfaces remain at or below 5% opacity in this case, with depth testing
  enabled and depth writing disabled.
- Selecting and clearing focus preserves 3D glyph colors, surface opacity,
  positions and camera. The region border returns to its neutral emphasis.
- The recording and viewer asset bytes remain unchanged during the run.
- No page exceptions or failed HTTP resources were reported.

The screenshots were visually inspected. The function detail now has a neutral
surrounding canvas, a pale selected region, and clearly drawn context icons and
names. The 3D view retains the original layer colors. Complete-graph overview
still requires zoom for reading dense labels; this change concerns background
and foreground contrast, not a new layout solve.

| View | Before | After |
|---|---|---|
| Function detail | [Original](before/functions-2d-detail.png) | [Updated](after/functions-2d-detail.png) |
| Function overview | [Original](before/functions-2d.png) | [Updated](after/functions-2d.png) |
| Project structure | [Original](before/project-2d.png) | [Updated](after/project-2d.png) |
| 3D functions | [Original](before/functions-3d.png) | [Updated](after/functions-3d.png) |
| 3D project | [Original](before/project-3d.png) | [Updated](after/project-3d.png) |
| All layers | [Original](before/all-2d.png) | [Updated](after/all-2d.png) |

## Boundaries and harness corrections

The retained case has sibling containment regions within each visible plane,
not a deep same-plane ancestor chain. The project view has one expanded region.
The initial harness incorrectly asserted otherwise; those failures are kept
separate from product defects in
[harness corrections](intermediate/harness-corrections.json). The final baseline
capture's single erroneous nesting assertion remains unchanged in
[before/result.json](before/result.json). The deep nesting guarantee is covered
by the separate style-depth and Three.js material tests.

Read-only HTTP getters inspect the actual Pixi draw objects and Three.js
materials. The getter text is retained in both before/after directories.
Only those test responses normalize line endings and add inspection getters;
the frozen and maintained asset files remain byte-identical. No screenshot is
edited.

Reproduce with `tools/test_region_readability_browser.py --out <new-directory>`.
Add `--assets <frozen-assets>` for a baseline and `--compare <baseline-result>`
for identity, camera, position and final paint assertions. Use the Chrome path
through `BO_BROWSER_EXECUTABLE` where needed.
