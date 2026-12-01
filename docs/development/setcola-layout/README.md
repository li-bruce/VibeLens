# Set-based 2D layout — first implementation

Branch: `feat/setcola-group-layout`, based on `8d06a6cb`.

## Work sequence

1. Read SetCoLa and inspect the maintained layout/containment pipeline. Done.
2. Implement a set-based layout option: partition existing footprints by layer
   and declared network membership, compose groups, select directional/aligned/
   circular/compact geometry, retain node identities, containment and pins. Done.
3. Add shared 2D grouping envelopes and a compact layout selector. Keep saved
   manual positions; changing graph membership does not implicitly rearrange them. Done.
4. Test grouping, cycles, forests, shared membership, pins, expansion, large
   inputs and actual browser controls. Preserve failed and successful results. Done.
5. After verifying this version, analyze joint intra-/inter-layer optimization,
   its constraints, measurable tradeoffs and proposed implementation stages. Design recorded.

## Scope

This is a SetCoLa-inspired subset implemented using the existing ELK layout
service. It is not the complete SetCoLa expression language or a WebCoLa port.
No arbitrary JavaScript predicates are evaluated. The implementation creates
temporary layout sets, not business nodes or model edges. Existing model and
runtime protocols do not change. Cross-layer joint optimization is a subsequent
design task; first-version groups retain local shapes and existing edge facts.

## Use and implementation

Select a method beside Arrange in the bottom view toolbar. Existing saved views
keep their method and coordinates until explicitly rearranged.

| Method | Within each set |
|---|---|
| Set groups | Directional ordering for declared business/state/rule dependencies; compact packing otherwise |
| Set rings | Circular placement, reserving variable node/subtree footprints |
| Set rows | One aligned row |
| Set grid | Compact rows of variable-size footprints |

Sets partition displayed root footprints by layer, then declared network
membership, route membership, or node type. Multi-network members form a shared
membership set; their nodes are never cloned. Source locality breaks ties within
a set. A complete expanded subtree remains a single coarse layout unit; its
internal containment uses the existing shared implementation. Root sets are
composed within a layer before layers are stacked vertically in 2D.

| Module | Responsibility |
|---|---|
| `set-layout.js` | Temporary sets, local constraints, composition and visible envelopes |
| `layout.js` | Existing containment templates, exact pins and final collision handling |
| `concept-flow-layout.js` | Typed ordering evidence; no inferred business sequence |
| `renderer.js` | Rounded, layer-colored set envelopes behind real nodes and regions |
| `viewer.js` | Method selection, acknowledged preference persistence and undo |
| `spatial-model.js` | Existing shared planar seeds for 3D placement |

The first version does not optimize cross-layer alignment. A subtree containing
several semantic layers is kept intact and grouped by its root's layer. Pins take
priority over ideal set shapes. Existing drawings are not silently rearranged
on every data update. New 2D envelopes are visual hints, not expandable model
nodes or drag targets. 3D reuses planar seeds but has no new set-envelope objects.

## Evidence and next design

- [Retained checks and failure history](../../review/setcola-layout-20261202/README.md)
- [Cross-layer joint layout design](cross-layer-design.md)
- [中文分析与下一步方案](cross-layer-design.zh-CN.md)
- [Agent-facing usage reference](../../../skills/vibelens/references/set-layout.md)

## Sources

- [SetCoLa paper, EuroVis 2018](https://idl.cs.washington.edu/files/2018-SetCoLa-EuroVis.pdf),
  sections 3–4: set construction/composition and layout constraints.
- [Author implementation](https://github.com/uwdata/setcola): supported operators
  and conversion to instance-level solver constraints.
- [ELK Layered](https://eclipse.dev/elk/reference/algorithms/org-eclipse-elk-layered.html):
  directional layout, crossing reduction and compound graphs.
