/** Display-only connection policy. Event matching and layout keep the full graph. */
import { layerOf } from "./graph-layers.js";
import { relationIds } from "./edge-identities.js";

export function isCrossLayer(edge, nodes) {
  if (edge.guide) return true;
  const a = nodes.get(edge.from),
    b = nodes.get(edge.to);
  return !!a && !!b && layerOf(a.node || a) !== layerOf(b.node || b);
}

/** A transient reveal uses actual matched edge IDs, never mere node activity. */
export function edgeIsVisible(edge, nodes, showCrossLayer = false, active = new Set()) {
  return (
    showCrossLayer || !isCrossLayer(edge, nodes) || relationIds(edge).some((id) => active.has(id))
  );
}

export function visibleConnections(graph, presentation, showCrossLayer, active) {
  return {
    ...presentation,
    edges: presentation.edges.filter((edge) =>
      edgeIsVisible(edge, graph.byId, showCrossLayer, active),
    ),
  };
}
