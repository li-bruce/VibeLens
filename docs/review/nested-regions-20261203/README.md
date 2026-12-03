# Readable containment backgrounds

Date: 2026-12-03. Branch: `feat/setcola-group-layout`. Baseline: `c9b69c89`.

## Cause and change

The background does not paint over nodes: 2D draws glyphs last and 3D has a
separate final glyph pass. Three other effects reduced their contrast:

- 2D containment used a 14–20% tint, rising to 30% on selection. Context nodes
  and names were then faded to 45% opacity.
- 3D transparent regions accumulated, with each focused ancestor contributing
  13% opacity. Context glyphs were blended 80% toward pale gray.
- Five overlapping layout envelopes in the function view each added 5.5% tint.
  Fixing containment alone left a broad colored wash across the canvas.

`region-style.js` now supplies one shared appearance policy. Real 2D regions
have an opaque, preblended pale fill, so nesting cannot accumulate their tint.
3D preserves transparency with a depth budget: 5%, 2.5%, 1.25%, and so on.
A nested ancestor chain contributes less than 10% combined opacity; this is
not a claim about unrelated regions or all projected planes combined.

Selection strengthens boundaries instead of changing the background fill.
Context nodes and names retain their normal opacity/color. Decorative layout
envelopes use outlines, while real containment retains its colored surface.
Clearing a 3D selection also restores the boundary emphasis immediately.

Graph identities, membership, coordinates, camera, manual layout, hit regions
and routing are unchanged. The new styling is shared across semantic layers.

## Verification

The same immutable colleague file-sharing recording is used before and after,
at 1920 × 1080. Native pointer selection, wheel zoom, double-click folding,
view selection and 2D/3D switching exercise the actual viewer.

The final run passes 69 assertions with no browser errors or missing resources.
All six compared captures retain the exact graph identities, positions and
cameras. The maintained-source gate passes syntax, lint and formatting for 251
Python and 162 JavaScript modules; the final envelope change also passes its
targeted formatter/linter check. All 138 viewer assets match each of the three
shipped copies, with no runtime or project-definition changes in the upgrade.

The retained case has multiple sibling regions within its planes. It does not
establish deep same-plane containment by itself. Separate tests cover 64 levels
for all eight layer colors, plus a real Three.js material update with three
nested ancestors. These check the tint budget, unchanged geometry, readable
normal icon/name colors, stable selection fill and restored borders.

Read-only HTTP getters inspect actual Pixi draw order/opacity and Three.js
materials in both builds. They do not modify styles or graph facts. See the
browser evidence for the injections, hashes, screenshots and exact assertions.

The first visual review found the remaining layout-envelope wash even though
the containment assertions passed. That intermediate screenshot and its result
are retained separately from the final result. Early test-harness assumptions
about the number/depth of regions are distinguished from product defects.

- [Browser sequence and boundaries](browser-evidence.md)
- [Before](before/functions-2d-detail.png) / [after](after/functions-2d-detail.png)
- [Final browser assertions](after/result.json)
- [Source checks](checks/source-check.json) / [viewer copy check](checks/viewer-sync.json)

![Updated focused function view](after/functions-2d-detail.png)

## Reproduce

```sh
node tools/test_region_style.mjs
node tools/test_region_emphasis.mjs
python -B -X utf8 tools/test_region_readability_browser.py --out .validation/region-review
```

The browser script uses the current assets by default. `--assets PATH` selects
a frozen viewer and `--compare PATH/result.json` verifies before/after identity,
camera and coordinates. It writes screenshots and diagnostics without changing
the recording or the business application.
