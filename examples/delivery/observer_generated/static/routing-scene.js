/** Renderer adapters normalize geometry; routes never change the model's edges. */
import { edgePorts } from "./layout.js";
import { regionPort, regionVolume } from "./edge-routing.js";
import { layerOf } from "./graph-layers.js";
import { clearScopePorts } from "./routing-ports.js";
export function planarScene(
  graph,
  presentation,
  style,
  scale,
  bundling = false,
  labels = [],
  bands = [],
) {
  const obstacles = [];
  for (const id of presentation.glyphs) {
    const b = graph.byId.get(id);
    if (b)
      obstacles.push({
        key: "n:" + id,
        id,
        kind: "glyph",
        x: b.x + b.w / 2,
        y: b.y + 31,
        r: Math.max(33, 15 / scale),
        level: 0,
      });
  }
  for (const r of graph.regions || [])
    if (presentation.regions.has(r.id))
      obstacles.push({
        key: "r:" + r.id,
        id: r.id,
        kind: "region",
        ...(r.shape === "rect" ? { w: r.w, h: r.h } : {}),
        x: r.cx,
        y: r.cy,
        r: r.radius,
        level: 0,
      });
  // The renderer supplies its final caption rectangles. Routing and painting
  // therefore use the same label placement, including selected/focused labels.
  for (const [i, label] of labels.entries())
    if ([label.x, label.y, label.w, label.h].every(Number.isFinite) && label.w > 0 && label.h > 0)
      obstacles.push({
        key: `label:${label.id}:${i}`,
        id: label.id,
        kind: "label",
        x: label.x + label.w / 2,
        y: label.y + label.h / 2,
        w: label.w,
        h: label.h,
        level: 0,
      });
  const edges = presentation.edges.map((e) => {
    const { start, end } = edgePorts(graph, e);
    return {
      id: e.id,
      from: e.from,
      to: e.to,
      type: e.type,
      sourceRegion: e.sourceRegion,
      targetRegion: e.targetRegion,
      fromLayer: layerOf(graph.byId.get(e.from).node),
      toLayer: layerOf(graph.byId.get(e.to).node),
      a: { ...start, level: 0 },
      b: { ...end, level: 0 },
      allowed: [],
    };
  });
  return {
    style,
    bundling,
    spatial: false,
    channelGap: Math.max(22, 8 / Math.max(0.05, scale)),
    // Match the visible, user-adjustable band bounds; channels may not borrow
    // a neighboring semantic plane's space or sit on a separator.
    channelRanges: bands.map((band) => ({
      layer: band.id,
      top: band.top + Math.max(12, 6 / Math.max(0.05, scale)),
      bottom: band.bottom - Math.max(12, 6 / Math.max(0.05, scale)),
    })),
    obstacles,
    edges: clearScopePorts(edges, obstacles),
    parents: graph.boxes.map((b) => ({
      id: b.id,
      parent: b.node.parent || null,
    })),
  };
}
export function spatialScene(model, positions, volumes, style, bundling = false) {
  const flat = (p) => ({ x: p.x, y: p.z, level: p.y });
  const byId = model.byId || new Map(model.nodes.map((node) => [node.id, node]));
  const obstacles = model.nodes
    .filter((n) => n.glyph && positions[n.id])
    .map((n) => ({
      key: "n:" + n.id,
      id: n.id,
      kind: "glyph",
      ...flat(positions[n.id]),
      r: 32,
    }));
  for (const v of volumes)
    obstacles.push({
      key: `r:${v.id}:${v.layer}`,
      id: v.id,
      kind: "region",
      ...flat(v.center),
      r: v.radius,
    });
  const edges = model.edges.flatMap((e) => {
    let a = positions[e.from],
      b = positions[e.to];
    if (!a || !b) return [];
    const from = regionVolume(e.from, b, volumes)?.center || a;
    const to = regionVolume(e.to, a, volumes)?.center || b;
    if (e.sourceRegion) a = regionPort(e.from, e.to, to, positions, volumes);
    if (e.targetRegion) b = regionPort(e.to, e.from, from, positions, volumes);
    return [
      {
        id: e.id,
        from: e.from,
        to: e.to,
        type: e.type,
        sourceRegion: e.sourceRegion,
        targetRegion: e.targetRegion,
        fromLayer: byId.get(e.from)?.layer,
        toLayer: byId.get(e.to)?.layer,
        a: flat(a),
        b: flat(b),
        allowed: [],
      },
    ];
  });
  return {
    style,
    bundling,
    spatial: true,
    obstacles,
    edges: clearScopePorts(edges, obstacles),
    parents: model.nodes.map((n) => ({ id: n.id, parent: n.parent || null })),
  };
}
