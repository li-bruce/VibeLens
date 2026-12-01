# Set-based layout

Use the viewer's layout selector beside Arrange. `sets` orders conceptual groups
by their declared dependencies and packs other groups compactly. `sets-circle`,
`sets-align` and `sets-grid` offer ring, row and compact arrangements. The old
cluster layout remains the default for existing views.

Reuse the model's existing `network_ids` and confirmed `layout_routes`. When
neither exists, node type supplies a layout-only grouping. Do not add business
steps, duplicate canonical nodes, infer permissions or invent flow edges for a
more orderly picture. Group backgrounds are geometry, not model entities.

Keep the normal model, binding and runtime verification workflow. Layout is
independent of event collection. A changed graph refreshes set membership and
envelopes; Arrange explicitly recomputes positions. Saved coordinates and exact
pins retain their normal precedence. Undo restores both geometry and method.

Expanded subtrees keep the existing containment layout. Multiple network
memberships form shared sets rather than duplicate nodes. This version does not
implement the full SetCoLa language, arbitrary predicates, overlapping set hulls,
or a joint optimizer for cross-layer links. It uses the existing ELK dependency.

For implementation and evidence see
[set layout development](../../../docs/development/setcola-layout/README.md).
