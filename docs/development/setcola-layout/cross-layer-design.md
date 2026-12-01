# Joint layout across visible layers

Status: bounded 2D rigid-set and within-set root-subtree alignment are implemented
and tested. The broader worker and 3D design below remains staged work. Chinese detail:
[跨层联合布局方案](cross-layer-design.zh-CN.md).

## Implemented on 2026-12-02

`cross-layer-layout.js` runs after `band-layout.js` packs each layer. It considers
connections across every visible layer pair, including skipped layers. Up to
four alternating sweeps propose median horizontal translations and same-row set
swaps, with at most 240 candidates. Members move together. Pins, the expansion
anchor, vertical bands, internal coordinates and local connection order stay
fixed. Candidates may not increase existing overlaps, local total horizontal
span, cross-layer total horizontal span or straight-link inversion counts.
Search also bounds the total drawing width.

The comparison deduplicates unordered endpoint pairs as geometric weights; it
does not remove facts. It does not yet normalize different projected endpoint
pairs that refer to the same underlying path. Inversions are measured per layer
pair, not by intersections of the final routed curves. Both measures are layout
proxies, not claims that every line is straight or that routing is optimal.

The solver receives all eligible graph connections even when cross-layer lines
are hidden at rest. The new toolbar switch changes painting only. Actual
triggered edges appear during live/replay animation and disappear on completion.
The same visibility policy is shared by 2D and 3D. Reduced motion reveals the
connection briefly without moving arrows. Saved coordinates remain until an
explicit Arrange or expansion; toggling visibility does not rearrange nodes.

The second pass now considers root subtrees within each set's horizontal bounds,
with at most 120 additional candidates. Each expanded subtree stays rigid; the
same order, overlap, span and pin protections apply. This completes the geometry/
metric portion of J0 and a bounded 2D version of J1 plus part of J2, not the full
plan below. Shared local coordinates for 3D, an incremental worker and the full
J4 benchmark remain open. The updated retained-recording check measures both
passes separately in the [current evidence](../../review/band-interactions-20261202/README.md).

## Decision

Use constrained, multilevel placement. Solve each set's internal shape, optimize
whole-set placement against connections across all visible layers, then allow a
small constrained adjustment near connection endpoints. Route edges last.
Independent layer layout followed by edge bundling cannot repair poorly aligned
endpoints. Unrestricted attraction between layers can destroy the local reading
order and containment that the first version preserves.

## Evidence and repository boundaries

[SetCoLa](https://idl.cs.washington.edu/files/2018-SetCoLa-EuroVis.pdf) supplies the
set/constraint abstraction. The joint objective here is a proposed VibeLens
extension, not a result reported by that paper.
[ELK Layered](https://eclipse.dev/elk/reference/algorithms/org-eclipse-elk-layered.html)
already offers directional and compound layout. Its
[hierarchical sweep option](https://eclipse.dev/elk/reference/options/org-eclipse-elk-layered-crossingMinimization-hierarchicalSweepiness.html)
can coordinate ordering across containment levels;
[port constraints](https://eclipse.dev/elk/reference/options/org-eclipse-elk-portConstraints.html)
can preserve endpoint side/order. ELK rank levels and VibeLens semantic planes
are different concepts. These options alone do not solve semantic multi-plane
alignment or arbitrary overlapping membership.

Current integration points are `set-layout.js` for root sets, `layout.js` for
containment/pins, `hidden-paths.js` for typed indirect connectors,
`spatial-model.js` for XY-to-XZ seeds, and `routing-client.js`/`routing-engine.js`
for paths. Preserve these responsibilities. A joint layout module should consume
geometry and edge evidence, return coordinates and diagnostics, and never write
model nodes, event IDs, bindings or state declarations.

## Model for the solver

1. One canonical node identity; separate per-plane geometric footprints for
   containers spanning layers. A projected container footprint is not a second
   runtime node. Distinct conceptual nodes with equivalence mappings stay distinct.
2. Sets contain rigid local footprints and permitted local degrees of freedom.
   Shared membership uses an intersection set rather than duplicated instances.
3. Aggregate inter-set links carry original edge IDs, relation class and endpoint
   ports. Deduplicate evidence, not graph facts. A displayed hidden-path connector
   must not multiply the weight of its same original path.
4. Include links between any visible layer pair, not just adjacent planes. Hidden
   planes use the existing typed path projection and its evidence limits.

## Solve order and invariants

Hard constraints: identity preservation, exact user pins, declared containment,
layer membership, no new overlaps, protected local ordering. Cyclic components
are not forced into an impossible forward-only order.

Compare feasible candidates lexicographically: keep protected local quality;
reduce cross-layer crossings and detour; improve footprint compactness and
displacement from the saved view. Measure each separately. A weighted sum alone
could trade a broken business route for a shorter physical mapping edge.

- Compile local sets and their endpoint incidence once.
- Arrange a coarse graph of sets, considering all incident visible layers.
  Alternate weighted-median ordering sweeps and bounded block translation.
- Permit internal reorder only among locally equivalent ranks. Preserve flow
  direction, pinned descendants and parameter/source grouping. Rotation is only
  an option for non-directional sets; never rotate a business flow arbitrarily.
- Place geometry-only ports on expanded boundaries. Preserve real edge endpoints
  and path witnesses. Edge routing and optional bundling run on the new geometry.
- Re-measure local and cross-layer quality. Reject regressions and retain the
  previous feasible coordinates when constraints or time budgets prevent progress.

For a flat 2D band view, align connected groups horizontally while respecting
separate layer bands. For 3D, align local X/Z group coordinates and add semantic
height separately. Keep a layer-band offset separate from group-local geometry;
otherwise lifting the first version's global vertical stacking gives long
diagonal inter-plane links. Explicit Arrange may choose a new solution; filtering
alone should preserve the saved mental map, with an optional reflow action.

## Implementation stages

| Stage | Change | Required evidence |
|---|---|---|
| J0 | Immutable set/port/incidence representation and metrics | IDs and original paths unchanged; arbitrary layer subsets |
| J1 | Rigid set ordering and translation | Lower crossings/detour without local inversion, overlap or pin displacement |
| J2 | Bounded within-set refinement and boundary ports | Shared predicates, cycles, mixed-layer containment and labels remain readable |
| J3 | Shared 2D/3D local geometry and incremental worker | Same identities; stale jobs discarded; drag, visibility and layer-order tests |
| J4 | Comparative acceptance | Existing layout vs first version vs joint solver on identical graphs and viewports |

Test chains, fork/join, cycles, independent networks, shared rules, many-to-many
mappings, skipped layers, mixed-layer containers, conflicting pins, and source
updates adding/removing nodes. Record crossing counts, normalized cross-plane
span, routed detour/bends, local order violations, label/node overlaps, movement,
solver time, interaction latency and frame time. Include graphs where no
crossing-free arrangement exists. Use 100/1,000/5,000-node inputs with varied
edge density; collect a baseline before choosing latency thresholds. Solver
timing alone is not evidence of rendering performance.

No claim is made that every edge can become straight or that a global optimum
can be guaranteed. Dense many-to-many relations and conflicting pins have
unavoidable compromises. Prefer preserving model meaning and local readability.
