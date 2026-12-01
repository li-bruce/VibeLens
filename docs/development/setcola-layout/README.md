# Set-based 2D layout

Branch: `feat/setcola-group-layout`, based on `8d06a6cb`.

## Horizontal bands update

The default Cluster method and Set groups/rows/grid now use horizontal semantic
bands in 2D. Each occupied layer has a screen-sized name, a subtle fill and a
full-width separator. Empty layers do not receive a band. The arrangement uses
the drawable viewport's aspect ratio, including space reserved for playback.
Sparse layers can remain sparse; node and label sizes are not stretched.

Expanded same-layer subtrees use rounded rectangles and wide rows. Cross-layer
containment remains an original relation rather than an enclosure spanning
several bands. Declared directional relationships use ELK rightward ordering;
other children use bounded row packing and source proximity. Double-clicking
an expandable node automatically rearranges the visible layout around its saved
anchor. The camera stays unchanged. Reordering layers explicitly rearranges the
2D bands. Existing saved views retain their positions until Arrange or expansion.

Pins retain exact coordinates and carry their contained children. Free groups
make room horizontally. Conflicting manual pins can override ideal bands and
spacing; the layout never silently moves them. Undo restores an explicit Arrange.
Automatic expansion uses the existing expansion preferences, not an undo entry.

`band-layout.js` owns same-plane ancestry, row packing, viewport spacing and
rectangle bounds. `layout.js` selects this geometry for the 2D band methods;
rendering, picking, boundary ports and obstacle routing consume the same bounds.
The 3D renderer retains its existing circular containment, including immediately
after a renderer switch. Set rings and the older stress/layered methods remain
explicit alternatives; they do not use the new band solver.

[Horizontal layout checks, failure history and screenshots](../../review/horizontal-bands-20261202/README.md).

## Captions, cross-layer links and alignment

Node names remain visible at overview zoom, with a screen-space minimum font
size and bounded caption width. Long names still truncate; details retain the
full name. Captions are no longer hidden together below 24% zoom on dense graphs.

Cross-layer links are hidden at rest by default. The bottom toolbar switch shows
them continuously, and its setting is saved per project. When hidden, only the
connections matched to the current event appear during live or replay animation.
They disappear when animation finishes. This applies to 2D and 3D; it does not
change recording, graph membership, layout input or event matching.

2D band methods now align rigid groups across all visible layer pairs. Median
translations and same-row swaps reduce long diagonals while preserving local
order, pins, vertical bands and internal geometry. The bounded search rejects
worse overlap, local span, cross-layer span or pairwise inversions. Arrange and
expansion apply the optimizer. Existing saved positions remain on load.
Within-set cross-layer refinement and shared 3D optimization remain future work.
See [regression evidence](../../review/cross-layer-20261202/README.md).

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
   its constraints, measurable tradeoffs and proposed implementation stages. Design recorded;
   bounded rigid-set alignment implemented for 2D bands.

## Scope

This is a SetCoLa-inspired subset implemented using the existing ELK layout
service. It is not the complete SetCoLa expression language or a WebCoLa port.
No arbitrary JavaScript predicates are evaluated. The implementation creates
temporary layout sets, not business nodes or model edges. Existing model and
runtime protocols do not change. The first cross-layer optimization moves whole
groups horizontally while retaining their local shapes and existing edge facts.

## Use and implementation

Select a method beside Arrange in the bottom view toolbar. Existing saved views
keep their method and coordinates until explicitly rearranged.

| Method | Within each set |
|---|---|
| Set groups | Directional ordering for declared dependencies; horizontal rows otherwise |
| Set rings | Circular placement, reserving variable node/subtree footprints |
| Set rows | One aligned row |
| Set grid | Viewport-width rows of variable-size footprints |

Sets partition displayed root footprints by layer, then declared network
membership, route membership, or node type. Multi-network members form a shared
membership set; their nodes are never cloned. Source locality breaks ties within
a set. A complete same-plane expanded subtree remains a single coarse layout
unit, using the shared band geometry in 2D. Root sets are
composed within a layer before layers are stacked vertically in 2D.

| Module | Responsibility |
|---|---|
| `set-layout.js` | Temporary sets, local constraints, composition and visible envelopes |
| `band-layout.js` | Horizontal 2D subtree packing, layer bands and rectangular bounds |
| `cross-layer-layout.js` | Bounded cross-layer alignment of rigid 2D sets and quality metrics |
| `edge-visibility.js` | Shared display-only cross-layer switch and triggered-edge reveal |
| `layout.js` | Geometry selection, placement, exact pins and containment ports |
| `concept-flow-layout.js` | Typed ordering evidence; no inferred business sequence |
| `renderer.js` | Rounded, layer-colored set envelopes behind real nodes and regions |
| `viewer.js` | Method selection, acknowledged preference persistence and undo |
| `spatial-model.js` | Existing shared planar seeds for 3D placement |

The 2D implementation optimizes group-level cross-layer alignment. Band geometry splits
containment at semantic layer boundaries without changing model ancestry. Pins take
priority over ideal set shapes. Existing drawings are not silently rearranged
on every data update. New 2D envelopes are visual hints, not expandable model
nodes or drag targets. 3D reuses planar seeds but has no new set-envelope objects.

## Evidence and next design

- [Initial version checks and failure history](../../review/setcola-layout-20261202/README.md)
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
