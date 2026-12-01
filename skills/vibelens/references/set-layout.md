# Set-based layout

Use the viewer's layout selector beside Arrange. In 2D, the default `cluster`
and `sets` methods use named horizontal layer bands. Declared dependencies retain
their direction; other groups fill wide rows. `sets-align` uses a single row and
`sets-grid` wraps to the available width. `sets-circle` remains an explicit legacy
alternative. The 3D renderer retains its existing containment geometry.

Reuse the model's existing `network_ids` and confirmed `layout_routes`. When
neither exists, node type supplies a layout-only grouping. Do not add business
steps, duplicate canonical nodes, infer permissions or invent flow edges for a
more orderly picture. Group backgrounds are geometry, not model entities.

Keep the normal model, binding and runtime verification workflow. Layout is
independent of event collection. A changed graph refreshes set membership and
envelopes. Arrange recomputes positions; double-click expansion automatically
arranges visible content while preserving the camera and clicked anchor. Band
methods also align connected groups across visible layers, protecting local
order, pins and internal coordinates. Existing
saved views are not rearranged on loading. Exact pins carry their contained
children; conflicting pins take precedence over ideal spacing. Undo restores
an explicit layout change together with its method.

In 2D band layouts, expanded same-layer subtrees use rounded rectangles and
horizontal rows. Cross-layer containment remains an inspectable relation.
Multiple network
memberships form shared sets rather than duplicate nodes. This version does not
implement the full SetCoLa language, arbitrary predicates, overlapping set hulls,
or within-set cross-layer refinement. The bounded joint step moves rigid 2D
groups only; the 3D layout still uses its existing geometry. ELK remains the
dependency for local directional layout.

Cross-layer lines are hidden at rest by default. The bottom toolbar's
Cross-layer links switch enables persistent display. While hidden, actual
triggered connections appear during live/replay animation and disappear when
it finishes. This switch applies in 2D and 3D and is saved per project. It only
changes painting: collection, edge identities, event matching and layout still
use all eligible relations. Overview captions remain visible, with bounded width.

For implementation and evidence see
[set layout development](../../../docs/development/setcola-layout/README.md).
