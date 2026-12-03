# Layout implementation and evidence

## Scope

`layout-evidence.js` turns canonical typed relations into temporary geometry constraints. Static calls, recorded calls, recorded inputs/outputs, declared parameters and module dependencies retain their different meanings. Source bindings, containment and projected indirect edges do not become execution order. Explicit network/route memberships still take precedence over relation-derived packing groups.

`band-layout.js` includes an expanded owner's own glyph in a local solve when its internal relations use that owner. Input fields remain on the left, outputs on the right; sibling branches retain separate positions. The same local packing and inter-group ordering apply to every layer. Layout reserves caption space using bounded name estimates or optional measured footprints. Drawing and routing use their own shared actual caption plan.

No source node, relation, ID, containment parent, event or saved camera is changed. Pins and the expanded anchor remain exact. The solver returns positions only.

## Failures retained

1. `layout-failure-before.json`: baseline loses input-to-owner ordering because local ELK receives children but not the expanded owner.
2. `after-01/`: first browser run exposed a tall stack. Packing a parallel rank changed its size but left the old ELK vertical offsets on its neighbors. Additionally, legacy `type: data, code_relation: maps` bindings were incorrectly admitted as value order. Fixed by canonical `relationType`, rank compaction and actual expanded-area shelf sizing.
3. `after-02/`: variable-width parallel state transitions overlapped. Their ELK x coordinates differ within one rank; grouping by rounded x split and recentered them separately. Fixed by horizontal-interval rank partitioning. The actual state recording now has a glyph separation regression.
4. `layout-rank-retest.json`: correcting overlap exposed extra real occupied area. A bounded candidate-width shelf search now targets landscape shape and packing waste, without wrapping or rewriting dependent paths.

## Final targeted checks

- `layout-final.json`: nine cases, including canonical legacy mappings, explicit network boundaries, three conceptual layers, optional footprints, pins/camera/anchor, the actual recording and 880-node scale.
- Actual fully expanded code plane: 194 nodes, 216 relations, 160 typed ordering hints; all 115 recorded input/output directions preserved. This inventory differs from the browser's selected 177-node Functions preset. Geometry is roughly 10,159 by 3,960 world units, with no data changes; layout takes about 0.65 seconds on this host.
- Actual state plane: 11 glyphs, every pair of centers separated by at least 66 world units. This checks the overlap that prevented ten routes from leaving their endpoints.
- 880 nodes in 80 expanded call groups: approximately 2.4 seconds. 1,200-node existing band packing: approximately 0.7 seconds. These are layout timings, not frame rate measurements.
- Existing band, set, conceptual flow, cross-layer alignment and source-proximity regressions passed. Final browser screenshots and route/label metrics are collected separately by the parent task.

## Known scope

The layout is a deterministic heuristic, not an optimal crossing-minimization proof. An overview of hundreds of nodes still requires zooming for full captions. Explicit manual pin conflicts are preserved rather than silently moved. A source parameter's left-side placement is a reading convention; it does not assert a runtime call or fabricated parameter value.
