/** Containment surfaces stay behind readable content in both renderers.
 * A deeper region is identified by its boundary, not a darker wash. These are
 * presentation colors only; they never alter membership, layout or selection.
 */
function tint(color, amount) {
  return [16, 8, 0].reduce(
    (result, shift) =>
      result | (Math.round(255 + (((color >> shift) & 255) - 255) * amount) << shift),
    0,
  );
}

export function regionAppearance(
  color,
  {
    depth = 0,
    selected = false,
    core = false,
    related = false,
    dim = false,
    projection = false,
  } = {},
) {
  const level = Number.isFinite(depth) ? Math.max(0, depth) : 0;
  return {
    // Opaque, preblended 2D surfaces replace their parent's paint. Overlap cannot
    // compound the tint; parent outlines and labels retain the nesting context.
    fill: tint(color, Math.max(0.025, 0.055 - level * 0.01)),
    // 3D must remain transparent to other planes. A geometric depth budget keeps
    // any nested ancestor chain below 10% total alpha, even when all are focused.
    surfaceAlpha: 0.05 * Math.pow(0.5, level) * (projection ? 0.5 : 1),
    borderAlpha: selected ? 0.92 : core ? 0.8 : related ? 0.72 : dim ? 0.32 : 0.48,
    width: selected ? 2.4 : core || related ? 1.9 : 1.2,
  };
}

/** Count visible expanded ancestors once per spatial scene in linear time.
 * Non-region parents do not consume the fill budget. Invalid parent cycles
 * receive a neutral depth rather than hanging the viewer on an unfinished draft.
 */
export function regionDepths(model) {
  const nodes = model.nodes || [],
    byId = new Map(nodes.map((node) => [node.id, node])),
    children = new Map(),
    queue = [],
    depths = new Map(nodes.map((node) => [node.id, 0]));
  for (const node of nodes) {
    if (!byId.has(node.parent)) queue.push(node);
    else {
      if (!children.has(node.parent)) children.set(node.parent, []);
      children.get(node.parent).push(node);
    }
  }
  for (let i = 0; i < queue.length; i++) {
    const node = queue[i],
      depth = depths.get(node.id) + Number(Boolean(node.region));
    for (const child of children.get(node.id) || []) {
      depths.set(child.id, depth);
      queue.push(child);
    }
  }
  return depths;
}
