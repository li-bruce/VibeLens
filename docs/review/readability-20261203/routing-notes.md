# Route channel and caption checks

The route planner changes display geometry only. It retains edge IDs, glyph-center ports, scope-boundary ports and the sampled paths used by playback. Straight lines remain straight. The new interval planner is planar; the existing spatial route engine remains in use for 3D.

## Failure retained

`routing-labels-before.log` captures the regression before the fix: a rectangle with `kind: label` containing an endpoint was implicitly treated as an enterable region. `ObstacleIndex.free()` returned true. The generic navigation index also omitted label rectangles.

The real viewer's `after-02` run exposed two additional issues. Twelve function routes had clear endpoints but could not find a certified path: the reusable navigator omitted scope regions, so its shortest path crossed another expanded scope and was rejected by the final certificate. A bounded, cached scope-aware fallback found all twelve paths. The unchanged scene is retained in `tests/fixtures/routing-caption-scene.json`.

The fixture then exposed an older direction error. The bidirectional A* result was unconditionally reversed, although its assembled chain could already begin at the source. Twenty-one paths had reversed or incomplete endpoints. `routing-direction-failure.json` retains the failing check. Paths are now oriented using the actual start/end vertex IDs before shortening and joining, preserving playback direction as well as endpoint positions.

## Changes

- The renderer's measured caption rectangles become hard routing obstacles, including captions owned by either endpoint. The obstacle index and reusable navigation graph preserve this distinction from regions.
- Long same-row edges use deterministic interval tracks above/below their node row. Disjoint intervals reuse a track. Bus trunks share only compatible fan-in/out relationships. Other semantics keep distinct tracks.
- Track allocation is bounded to 24 tracks on each side. In banded views it also respects the currently displayed, user-adjustable band bounds. Overflow falls back to existing obstacle routing and increments diagnostics.
- libavoid and R-tree-certified navigation remain the fallback. Every accepted channel is rechecked against the complete obstacle index. An obstructed endpoint is reported with the first blocking glyph/label IDs; it is not accepted by weakening obstacle checks.
- Scope-aware fallback graphs are limited to 512 obstacles and 16 cached scope combinations. Larger scenes use a bounded R-tree neighborhood and report a limit when it cannot produce a bounded problem. Each candidate is still certified against the full scene.
- Cached path keys include the selected channel and its band bounds. Every reused path is checked against current obstacles.

## Targeted retest

- `node tools/test_routing_labels.mjs`: pass; ownership, endpoint overlap, hard-label navigation and finite rectangle navigation vertices.
- `node tools/test_routing_channels.mjs`: pass; overlapping/disjoint intervals, deterministic ordering, typed bus sharing, 21 combinations of layer/style, endpoint identity, input immutability, moved-caption invalidation, band overflow without dropped IDs and occupied-endpoint diagnostics.
- The 5,000-edge planner sample took approximately 11 ms in this environment. This measures interval allocation, not total rendering time.
- `node tools/test_routing_controls.mjs`: pass; existing collision, navigation, smoothing, picking and saved-control regressions.
- `node tools/test_routing_browser.mjs`: pass in real Chrome. `routing-wasm/results.json` retains Wasm obstacle routing and spatial regressions, plus 28 glyphs/28 captions and 12 long calls in each of orthogonal, rounded and bus modes. Each accepted route retains its exact endpoints and clears the actual caption rectangles.
- The captured real function scene now returns 108/108 routes, zero unresolved, zero obstacle intersections and exact source-to-target endpoints for every edge. One observed full solve took 143.8 ms in Chrome; this includes Wasm and fallback navigation and is separate from the 5,000-edge interval-allocation measurement.
- ESLint and the repository's Prettier configuration pass for the changed routing modules.

Real viewer screenshots and end-to-end layout findings are recorded separately by the browser test. These synthetic routing checks do not establish that every possible user layout has a clear path.
