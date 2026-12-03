/** Horizontal 2D bands. All objects here are geometry, never model entities. */
import { layers, layerOf } from "./graph-layers.js";
import { selfRelationOwners } from "./containment-semantics.js";
import { unitOrderEdges } from "./concept-flow-layout.js";
import { layoutOrderEdges, evidenceMemberships, layoutFootprint } from "./layout-evidence.js";
import { layoutSets } from "./set-layout.js";
import { proximityOrder, proximityNeighbors } from "./proximity-layout.js";
import { alignLayerSets } from "./cross-layer-layout.js";
import { sizeBands } from "./band-controls.js";

export const bandAlgorithms = ["cluster", "sets", "sets-align", "sets-grid"];
const gutter = 54,
  inset = 26,
  footer = 44;

/** Geometric containment stops at a semantic plane boundary. Cross-plane
 * containment remains an original relation, rather than a giant spanning box.
 */
export function bandHierarchy(graph) {
  const parents = new Map(),
    children = new Map(),
    depths = new Map();
  for (const box of graph.boxes) {
    const seen = new Set([box.id]);
    let id = box.node.parent;
    while (id && !seen.has(id)) {
      seen.add(id);
      const parent = graph.byId.get(id);
      if (parent && layerOf(parent.node) === layerOf(box.node)) {
        parents.set(box.id, id);
        break;
      }
      id = graph.all.get(id)?.parent;
    }
  }
  // Reject malformed cycles for geometry too; never repair the source model.
  for (const id of parents.keys()) {
    let p = parents.get(id);
    const seen = new Set([id]);
    while (p && !seen.has(p)) {
      seen.add(p);
      p = parents.get(p);
    }
    if (p) parents.delete(id);
  }
  for (const [id, parent] of parents) {
    if (!children.has(parent)) children.set(parent, []);
    children.get(parent).push(id);
  }
  const depth = (id) => {
    if (!depths.has(id)) depths.set(id, parents.has(id) ? depth(parents.get(id)) + 1 : 0);
    return depths.get(id);
  };
  graph.boxes.forEach((b) => depth(b.id));
  return {
    parents,
    children,
    depths,
    roots: graph.boxes.filter((b) => !parents.has(b.id)).map((b) => b.id),
  };
}

const union = (boxes) => {
  const x = Math.min(...boxes.map((b) => b.x)),
    y = Math.min(...boxes.map((b) => b.y));
  return {
    x,
    y,
    w: Math.max(...boxes.map((b) => b.x + b.w)) - x,
    h: Math.max(...boxes.map((b) => b.y + b.h)) - y,
  };
};

/** Visible rectangles, including label space, are shared by drawing and routing. */
export function bandRegions(graph, presentation = null) {
  const tree = bandHierarchy(graph),
    owners = selfRelationOwners(graph),
    regions = [];
  function visit(id) {
    const box = graph.byId.get(id),
      children = tree.children.get(id) || [];
    const enabled = !presentation || presentation.regions.has(id);
    const self =
      children.length > 0 && owners.has(id) && (!presentation || presentation.glyphs.has(id));
    const glyph = presentation ? presentation.glyphs.has(id) : !children.length || self;
    const parts = children.map(visit).filter(Boolean);
    const ids = [id, ...parts.flatMap((p) => p.ids)];
    if (glyph) parts.push(box);
    if (!parts.length) return null;
    let bounds = union(parts);
    if (children.length && enabled)
      bounds = {
        x: bounds.x - inset,
        y: bounds.y - inset,
        w: bounds.w + inset * 2,
        h: bounds.h + inset + footer,
      };
    let root = id;
    while (tree.parents.has(root)) root = tree.parents.get(root);
    const region = {
      ...bounds,
      id,
      ids,
      root,
      self,
      shape: "rect",
      depth: tree.depths.get(id),
      cx: bounds.x + bounds.w / 2,
      cy: bounds.y + bounds.h / 2,
      radius: Math.hypot(bounds.w, bounds.h) / 2,
    };
    if (children.length && enabled) regions.push(region);
    return region;
  }
  tree.roots.forEach(visit);
  return regions.sort((a, b) => a.depth - b.depth);
}

/** Fill rows to a viewport-derived width, preserving item order and full bounds. */
function shelves(items, width, single = false) {
  const rows = [];
  let row = [],
    used = 0;
  for (const item of items) {
    if (!single && row.length && used + gutter + item.width > width) {
      rows.push(row);
      row = [];
      used = 0;
    }
    row.push(item);
    used += item.width + (row.length > 1 ? gutter : 0);
  }
  if (row.length) rows.push(row);
  const positions = new Map();
  let y = 0;
  for (const row of rows) {
    const h = Math.max(...row.map((i) => i.height));
    const space =
      row.length > 1
        ? Math.max(
            gutter,
            Math.min(150, (width - row.reduce((n, i) => n + i.width, 0)) / (row.length - 1)),
          )
        : 0;
    let x = 0;
    for (const item of row) {
      positions.set(item.id, { x, y: y + (h - item.height) / 2 });
      x += item.width + space;
    }
    y += h + gutter;
  }
  return positions;
}

async function place(elk, items, edges, width, algorithm) {
  if (!items.length) return new Map();
  if (edges.length && algorithm !== "sets-grid" && algorithm !== "sets-align") {
    const result = await elk.layout({
      id: "band-local",
      layoutOptions: {
        "elk.algorithm": "layered",
        "elk.direction": "RIGHT",
        "elk.randomSeed": "42",
        "elk.spacing.nodeNode": String(gutter),
        "elk.layered.spacing.nodeNodeBetweenLayers": "62",
        "elk.layered.considerModelOrder.strategy": "NODES_AND_EDGES",
      },
      children: items.map(({ id, width, height }) => ({ id, width, height })),
      edges: edges.map((e, i) => ({ id: "order:" + i, sources: [e.from], targets: [e.to] })),
    });
    // Independent ELK components often stack vertically despite RIGHT. Pack
    // those components across the available width, retaining each route shape.
    const owners = new Map(items.map((item) => [item.id, item.id]));
    const find = (id) => {
      while (owners.get(id) !== id) id = owners.get(id);
      return id;
    };
    for (const edge of edges) owners.set(find(edge.to), find(edge.from));
    const components = new Map();
    for (const item of result.children) {
      const id = find(item.id);
      if (!components.has(id)) components.set(id, []);
      components.get(id).push(item);
    }
    const units = [...components].map(([id, members]) => {
      // A large independent branch rank can use several columns. No edge may
      // connect members within that rank; cycles and dependent ranks stay ELK-owned.
      // ELK centers different-width vertices inside one rank, so identical
      // ranks do not necessarily share an x coordinate. Partition by occupied
      // horizontal intervals; rounding x would split siblings and recenter
      // them onto the same point (notably parallel state transitions).
      const ranks = [];
      let rightEdge = -Infinity;
      for (const item of [...members].sort((a, b) => a.x - b.x)) {
        if (!ranks.length || item.x >= rightEdge - 0.01) {
          ranks.push([]);
          rightEdge = -Infinity;
        }
        ranks.at(-1).push(item);
        rightEdge = Math.max(rightEdge, item.x + item.width);
      }
      let extra = 0;
      for (const rank of ranks) {
        const ids = new Set(rank.map((item) => item.id));
        const left = Math.min(...rank.map((item) => item.x)),
          right = Math.max(...rank.map((item) => item.x + item.width));
        rank.forEach((item) => {
          item.x += extra;
        });
        const rankHeight =
          Math.max(...rank.map((item) => item.y + item.height)) -
          Math.min(...rank.map((item) => item.y));
        const tall = rankHeight > Math.max(360, width / 2);
        if (
          (rank.length < 5 && !tall) ||
          rank.length < 2 ||
          edges.some((edge) => ids.has(edge.from) && ids.has(edge.to))
        )
          continue;
        rank.sort((a, b) => a.y - b.y);
        // A few expanded functions can be taller than dozens of glyphs. Size
        // their independent rank from occupied area, not just item count.
        const rankArea = rank.reduce(
          (sum, item) => sum + (item.width + gutter) * (item.height + gutter),
          0,
        );
        const packingWidth = Math.max(
          right - left,
          Math.min(width, Math.max(900, Math.sqrt(rankArea * 2))),
        );
        const points = shelves(rank, packingWidth);
        const bounds = dimensions(rank, points),
          top = Math.min(...rank.map((item) => item.y));
        rank.forEach((item) =>
          Object.assign(item, {
            x: left + extra + points.get(item.id).x,
            y: top + points.get(item.id).y,
          }),
        );
        extra += Math.max(0, bounds.w - (right - left));
      }
      // Repacking a wide output rank shortens it. Recenter every rank against
      // that new height; retaining ELK's old y offsets leaves large empty strips
      // above inputs and pushes the owner below its newly compact outputs.
      const rankBounds = ranks.map((rank) => ({
        rank,
        bounds: union(rank.map((item) => ({ ...item, w: item.width, h: item.height }))),
      }));
      const height = Math.max(...rankBounds.map(({ bounds }) => bounds.h));
      for (const { rank, bounds } of rankBounds)
        for (const item of rank) item.y += (height - bounds.h) / 2 - bounds.y;
      const bounds = union(members.map((item) => ({ ...item, w: item.width, h: item.height })));
      return { id, width: bounds.w, height: bounds.h, members, bounds };
    });
    const packed = shelves(units, width);
    return new Map(
      units.flatMap((unit) =>
        unit.members.map((item) => [
          item.id,
          {
            x: item.x - unit.bounds.x + packed.get(unit.id).x,
            y: item.y - unit.bounds.y + packed.get(unit.id).y,
          },
        ]),
      ),
    );
  }
  return shelves(items, width, algorithm === "sets-align");
}

function dimensions(items, points) {
  return union(items.map((i) => ({ ...points.get(i.id), w: i.width, h: i.height })));
}

/** Choose a compact landscape shelf arrangement for independent groups. A
 * bounded search absorbs row-packing waste from unequal expanded containers;
 * it never wraps a dependent call chain or changes the order inside a group.
 */
function packBand(items, width, aspect, limit) {
  let best;
  const area = items.reduce((sum, item) => sum + item.width * item.height, 0);
  for (const factor of [0.8, 1, 1.15, 1.3, 1.45]) {
    const points = shelves(items, Math.min(limit, width * factor)),
      bounds = dimensions(items, points);
    const shape = Math.abs(Math.log(bounds.w / Math.max(1, bounds.h) / aspect));
    const waste = (bounds.w * bounds.h) / Math.max(1, area);
    const score = shape + waste * 0.12;
    if (!best || score < best.score) best = { points, score };
  }
  return best.points;
}

/** Position whole same-plane subtrees in wide rows. Directed dependencies retain
 * their order; generic children use rows rather than radial placement. Pins and
 * the clicked expansion anchor override the ideal arrangement.
 */
export async function horizontalPositions(elk, graph, state, options = {}) {
  if (!graph.boxes.length) return {};
  const tree = bandHierarchy(graph),
    order = layoutOrderEdges(graph),
    neighbors = proximityNeighbors(graph.edges);
  const footprints = new Map(
    graph.boxes.map((box) => [box.id, layoutFootprint(box, options.footprints)]),
  );
  const layerIds = new Set(graph.boxes.map((b) => layerOf(b.node)));
  const aspect = Math.max(1.5, Math.min(4, (options.width || 1400) / (options.height || 700)));
  const area = [...footprints.values()].reduce(
    (n, box) => n + (box.w + gutter) * (box.h + gutter),
    0,
  );
  const width = Math.max(1000, Math.min(4000, Math.sqrt(area * aspect) + layerIds.size * 90));
  const algorithm = state.algorithm || "sets",
    templates = new Map();
  const self = selfRelationOwners(graph);
  async function build(id) {
    const b = graph.byId.get(id),
      footprint = footprints.get(id),
      childIds = tree.children.get(id) || [];
    const children = [];
    for (const child of childIds) children.push(await build(child));
    if (!children.length) {
      const leaf = {
        id,
        node: b.node,
        type: b.type,
        width: footprint.w,
        height: footprint.h,
        items: [{ id, x: 0, y: 0 }],
      };
      templates.set(id, leaf);
      return leaf;
    }
    // An expanded owner remains a real participant when internal edges use it.
    // Include that vertex in the local solve so input -> owner -> output is not
    // discarded by child-only coarsening. No synthetic model node is needed.
    const local = self.has(id)
      ? [
          ...children,
          {
            id,
            node: b.node,
            width: footprint.w,
            height: footprint.h,
            items: [{ id, x: 0, y: 0 }],
          },
        ]
      : children;
    const ranked = proximityOrder(local, neighbors);
    const edges = unitOrderEdges(ranked, order, tree.parents);
    const points = await place(elk, ranked, edges, width - inset * 2, algorithm);
    const bounds = dimensions(ranked, points);
    const items = self.has(id)
      ? []
      : [{ id, x: (bounds.w + inset * 2 - b.w) / 2, y: (bounds.h - b.h) / 2 + inset }];
    for (const child of ranked) {
      const p = points.get(child.id);
      items.push(
        ...child.items.map((item) => ({
          ...item,
          x: item.x + p.x - bounds.x + inset,
          y: item.y + p.y - bounds.y + inset,
        })),
      );
    }
    const value = {
      id,
      node: b.node,
      type: b.type,
      width: bounds.w + inset * 2,
      height: bounds.h + inset + footer,
      items,
    };
    templates.set(id, value);
    return value;
  }
  for (const id of tree.roots) await build(id);
  const roots = tree.roots.map((id) => templates.get(id));
  const rootOrder = unitOrderEdges(roots, order, tree.parents),
    groups = layoutSets(roots, evidenceMemberships(roots, rootOrder)),
    groupOf = new Map(groups.flatMap((group) => group.members.map((unit) => [unit.id, group.id])));
  const groupOrder = rootOrder.flatMap((edge) => {
    const from = groupOf.get(edge.from),
      to = groupOf.get(edge.to);
    return from !== to ? [{ ...edge, from, to }] : [];
  });
  for (const group of groups) {
    const members = proximityOrder(group.members, neighbors),
      ids = new Set(members.map((i) => i.id));
    group.positions = await place(
      elk,
      members,
      rootOrder.filter((e) => ids.has(e.from) && ids.has(e.to)),
      width,
      algorithm,
    );
    const bounds = dimensions(members, group.positions);
    for (const p of group.positions.values()) {
      p.x -= bounds.x;
      p.y -= bounds.y;
    }
    group.width = bounds.w + inset * 2;
    group.height = bounds.h + inset * 2;
  }
  const result = {},
    sequence = [...new Set([...(options.order || layers.map((l) => l.id)), ...layerIds])];
  let top = 50;
  for (const layer of sequence) {
    const members = groups.filter((g) => g.layer === layer);
    if (!members.length) continue;
    const groupIds = new Set(members.map((group) => group.id));
    // Expanded subtrees have their own margins and local call ranks. Their
    // actual area, rather than the original glyph area, determines the band
    // width. Otherwise two readable groups are each almost as wide as the old
    // limit and become a very tall one-column stack at overview zoom.
    const groupArea = members.reduce(
      (sum, group) => sum + (group.width + gutter) * (group.height + gutter),
      0,
    );
    const bandWidth = Math.max(width, Math.min(width * 2.5, Math.sqrt(groupArea * aspect)));
    const edges = groupOrder.filter((edge) => groupIds.has(edge.from) && groupIds.has(edge.to));
    const positions =
      !edges.length && algorithm !== "sets-align"
        ? packBand(members, bandWidth, aspect, width * 2.5)
        : await place(elk, members, edges, bandWidth, algorithm);
    const bounds = dimensions(members, positions);
    for (const group of members) {
      const p = positions.get(group.id);
      for (const unit of group.members) {
        const q = group.positions.get(unit.id);
        for (const item of unit.items)
          result[item.id] = {
            x: p.x + q.x + item.x + inset,
            y: top + p.y + q.y + item.y + inset,
            pinned: !!state.positions[item.id]?.pinned,
          };
      }
    }
    top += Math.max(bounds.h + 190, state.bands?.heights?.[layer] || 0);
  }
  // A tall stack of sparse planes otherwise occupies a narrow central column.
  // Spread centers horizontally toward the available viewport aspect; glyph and
  // text sizes stay unchanged. This is spacing, not a stretched canvas transform.
  const extent = union(graph.boxes.map((b) => ({ ...result[b.id], w: b.w, h: b.h })));
  const spread =
    layerIds.size > 1 ? Math.max(1, Math.min(4, (extent.h * aspect) / Math.max(1, extent.w))) : 1;
  // Spread root units, keeping their local call/parameter geometry compact.
  // A one-plane view should wrap into readable rows instead of widening until
  // automatic fit makes every label tiny.
  for (const root of roots) {
    const delta = (result[root.id].x - extent.x) * (spread - 1);
    for (const item of root.items) result[item.id].x += delta;
  }
  // Translate the entire proposed layout around the current point of attention.
  // This keeps the camera unchanged when a child row becomes wider on expansion.
  const anchor = options.anchor || graph.boxes.find((b) => state.positions[b.id]?.pinned)?.id;
  if (result[anchor] && state.positions[anchor]) {
    const dx = state.positions[anchor].x - result[anchor].x,
      dy = state.positions[anchor].y - result[anchor].y;
    for (const p of Object.values(result)) {
      p.x += dx;
      p.y += dy;
    }
    // Avoid accumulating floating-point drift over repeated open/close cycles.
    Object.assign(result[anchor], state.positions[anchor]);
  }
  // Each pinned container carries its local contents. Applying a pinned point
  // alone would strand children at the unconstrained, ideal group location.
  const fixed = graph.boxes
    .filter((b) => state.positions[b.id]?.pinned)
    .sort((a, b) => tree.depths.get(a.id) - tree.depths.get(b.id));
  for (const b of fixed) {
    const saved = state.positions[b.id],
      dx = saved.x - result[b.id].x,
      dy = saved.y - result[b.id].y;
    for (const item of templates.get(b.id).items) {
      result[item.id].x += dx;
      result[item.id].y += dy;
    }
    Object.assign(result[b.id], saved);
  }
  // Free root groups yield horizontally to pinned groups. Conflicting pins stay
  // exact; an explicit user constraint must never be silently moved by packing.
  const footprint = (root) =>
    union(
      root.items.map(({ id }) => ({
        ...result[id],
        w: footprints.get(id).w + inset * 2,
        h: footprints.get(id).h + footer,
      })),
    );
  const held = (root) => root.items.some((i) => i.id === anchor || state.positions[i.id]?.pinned);
  const occupied = roots.filter(held).map((r) => ({ ...footprint(r), layer: layerOf(r.node) }));
  for (const root of roots.filter((r) => !held(r))) {
    const box = footprint(root),
      layer = layerOf(root.node),
      initialX = box.x;
    for (let pass = 0; pass <= occupied.length; pass++) {
      const collisions = occupied.filter(
        (o) =>
          o.layer === layer &&
          box.x < o.x + o.w + gutter &&
          box.x + box.w + gutter > o.x &&
          box.y < o.y + o.h &&
          box.y + box.h > o.y,
      );
      if (!collisions.length) break;
      box.x = Math.max(...collisions.map((o) => o.x + o.w + gutter));
    }
    for (const item of root.items) result[item.id].x += box.x - initialX;
    occupied.push({ ...box, layer });
  }
  if (options.crossAlign === false) return result;
  const aligned = alignLayerSets(
    graph,
    result,
    groups.map((g) => ({
      id: g.id,
      layer: g.layer,
      ids: g.members.flatMap((unit) => unit.items.map((item) => item.id)),
    })),
    { anchor },
  );
  // Refine individual root subtrees inside their already placed group. This
  // lets separate representations of a shared value align across several layers
  // without breaking containment or pulling a member out of its cluster.
  const fineSets = groups.flatMap((g) => {
    const ids = g.members.flatMap((unit) => unit.items.map((item) => item.id));
    const left = Math.min(...ids.map((id) => aligned.positions[id].x)),
      right = Math.max(...ids.map((id) => aligned.positions[id].x + graph.byId.get(id).w + 52));
    return g.members.map((unit) => ({
      id: unit.id,
      layer: g.layer,
      ids: unit.items.map((item) => item.id),
      range: { left, right },
    }));
  });
  const refined = alignLayerSets(graph, aligned.positions, fineSets, { anchor, attempts: 120 });
  options.onAlignment?.({
    ...refined.report,
    before: aligned.report.before,
    coarse: aligned.report,
    refinement: refined.report,
  });
  return refined.positions;
}

/** Bands follow visible geometry and survive panning; empty layers consume no row. */
export function layerBands(graph, presentation, settings) {
  const regions = new Map(graph.regions.map((r) => [r.id, r])),
    groups = new Map();
  for (const b of graph.boxes) {
    const parts = [];
    if (presentation.glyphs.has(b.id)) parts.push(b);
    if (presentation.regions.has(b.id) && regions.has(b.id)) parts.push(regions.get(b.id));
    if (!parts.length) continue;
    const layer = layerOf(b.node);
    if (!groups.has(layer)) groups.set(layer, []);
    groups.get(layer).push(...parts);
  }
  const rows = [...groups]
    .map(([id, parts]) => ({ ...union(parts), id, ...layers.find((l) => l.id === id) }))
    .sort((a, b) => a.y - b.y);
  return sizeBands(rows, settings);
}
