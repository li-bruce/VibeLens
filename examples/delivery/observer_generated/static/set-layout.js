/** SetCoLa-inspired layout subset: partition, compose, order, align and circle.
 * Sets are temporary geometry. Never add their IDs or guide edges to the model.
 * ELK solves directional sets; explicit packing handles the other local shapes.
 */
import { layers, layerOf } from "./graph-layers.js";
import { proximityOrder, proximityNeighbors } from "./proximity-layout.js";
import { unitOrderEdges } from "./concept-flow-layout.js";

export const setAlgorithms = ["sets", "sets-circle", "sets-align", "sets-grid"];
const concepts = new Set(["business", "state", "rules"]);
const gap = 44,
  padding = 34,
  titleSpace = 26;
const compare = (a, b) => a.id.localeCompare(b.id);

/** Multi-network membership is an intersection set, not duplicated vertices.
 * Sorting membership makes the group identity independent of declaration order.
 * Optional relation-derived memberships replace only the type fallback; an
 * explicit network or route remains the user's declared grouping authority.
 */
export function layoutSets(units, memberships = new Map()) {
  const groups = new Map();
  for (const unit of [...units].sort(compare)) {
    const node = unit.node || unit;
    const layer = unit.layer || layerOf(node);
    const networks = [...new Set(node.network_ids || [])].sort();
    const routes = [...new Set(node.layout_routes || [])].sort();
    const membership = networks.length
      ? ["network", ...networks]
      : routes.length
        ? ["route", ...routes]
        : memberships.get(unit.id) || ["type", unit.type || node.kind || "unknown"];
    const id = JSON.stringify([layer, membership]);
    if (!groups.has(id))
      groups.set(id, {
        id,
        layer,
        membership,
        label: membership.slice(1).join(" ∩ "),
        members: [],
      });
    groups.get(id).members.push(unit);
  }
  return [...groups.values()].sort(compare);
}

/** Pack variable-size rectangles without pairwise repulsion or synthetic links. */
function grid(items, columns = Math.ceil(Math.sqrt(items.length))) {
  const positions = new Map();
  let y = 0;
  for (let start = 0; start < items.length; start += columns) {
    const row = items.slice(start, start + columns);
    let x = 0;
    const height = Math.max(...row.map((item) => item.height));
    for (const item of row) {
      positions.set(item.id, { x, y: y + (height - item.height) / 2 });
      x += item.width + gap;
    }
    y += height + gap;
  }
  return positions;
}

/** Measure local footprints, keeping space for their containing set's caption. */
function measure(items, positions) {
  const left = Math.min(...items.map((item) => positions.get(item.id).x));
  const top = Math.min(...items.map((item) => positions.get(item.id).y));
  const right = Math.max(...items.map((item) => positions.get(item.id).x + item.width));
  const bottom = Math.max(...items.map((item) => positions.get(item.id).y + item.height));
  for (const p of positions.values()) {
    p.x += padding - left;
    p.y += padding + titleSpace - top;
  }
  return {
    positions,
    width: right - left + 2 * padding,
    height: bottom - top + 2 * padding + titleSpace,
  };
}

/** Contract only for layout. Edge multiplicity and identities remain in graph.edges. */
function linksBetween(edges, owner) {
  const result = new Map();
  for (const edge of edges) {
    const from = owner.get(edge.from),
      to = owner.get(edge.to);
    if (from && to && from !== to) result.set(JSON.stringify([from, to]), { from, to });
  }
  return [...result.values()];
}

/** ELK handles directed cycles through layout ordering, without reversing model edges. */
async function orderedBoxes(elk, items, edges) {
  if (items.length < 2 || !edges.length) return grid(items);
  const output = await elk.layout({
    id: "set-order",
    layoutOptions: {
      "elk.algorithm": "layered",
      "elk.direction": "RIGHT",
      "elk.randomSeed": "42",
      "elk.spacing.nodeNode": String(gap),
      "elk.spacing.componentComponent": "90",
      "elk.layered.spacing.nodeNodeBetweenLayers": "100",
      "elk.layered.crossingMinimization.strategy": "LAYER_SWEEP",
      "elk.layered.considerModelOrder.strategy": "NODES_AND_EDGES",
    },
    children: items.map(({ id, width, height }) => ({ id, width, height })),
    edges: edges.map((edge, i) => ({ id: "order:" + i, sources: [edge.from], targets: [edge.to] })),
  });
  return new Map(output.children.map((item) => [item.id, { x: item.x, y: item.y }]));
}

/** Solve local sets first, then compose their whole footprints within each plane.
 * Cross-plane edges deliberately do not pull individual nodes out of local sets.
 * A future joint solver can move these rigid footprints and their ports together.
 */
export async function setLayoutUnits(elk, units, edges, ordering, parents, algorithm = "sets") {
  if (!setAlgorithms.includes(algorithm)) throw new Error("Unknown set layout");
  if (!units.length) return [];
  if (
    new Set(units.map((unit) => unit.id)).size !== units.length ||
    units.some((unit) => !Number.isFinite(unit.radius) || unit.radius <= 0)
  )
    throw new Error("Set layout needs unique units with positive finite footprints");
  const groups = layoutSets(units),
    neighbors = proximityNeighbors(edges);
  const order = unitOrderEdges(units, ordering, parents);
  const owner = new Map(
    groups.flatMap((group) => group.members.map((unit) => [unit.id, group.id])),
  );
  const groupEdges = linksBetween(order, owner);
  const internal = new Map(groups.map((group) => [group.id, []]));
  for (const edge of order) {
    const groupId = owner.get(edge.from);
    if (groupId && groupId === owner.get(edge.to)) internal.get(groupId).push(edge);
  }
  for (const group of groups) {
    const members = proximityOrder(group.members, neighbors);
    const localEdges = internal.get(group.id);
    const items = members.map((unit) => ({
      id: unit.id,
      width: 2 * unit.radius,
      height: 2 * unit.radius,
    }));
    let positions;
    if (algorithm === "sets" && concepts.has(group.layer) && localEdges.length) {
      positions = await orderedBoxes(elk, items, localEdges);
    } else if (algorithm === "sets-circle" && members.length > 1) {
      // Equal angular slots reserve the largest footprint; adjacent chords bound
      // every pair's minimum separation. This is an explicit circle constraint.
      const radius =
        (Math.max(...members.map((unit) => unit.radius)) + gap / 2) /
        Math.sin(Math.PI / members.length);
      positions = new Map(
        members.map((unit, i) => {
          const angle = -Math.PI / 2 + (i * 2 * Math.PI) / members.length;
          return [
            unit.id,
            {
              x: radius * Math.cos(angle) - unit.radius,
              y: radius * Math.sin(angle) - unit.radius,
            },
          ];
        }),
      );
    } else {
      positions = grid(items, algorithm === "sets-align" ? items.length : undefined);
    }
    Object.assign(group, measure(items, positions));
  }
  const result = [],
    planes = new Map();
  for (const group of groups) {
    if (!planes.has(group.layer)) planes.set(group.layer, []);
    planes.get(group.layer).push(group);
  }
  const planeOrder = [...layers.map((layer) => layer.id), ...planes.keys()];
  let top = 0;
  for (const layer of new Set(planeOrder)) {
    const members = planes.get(layer);
    if (!members) continue;
    const ids = new Set(members.map((group) => group.id));
    const positions = await orderedBoxes(
      elk,
      members,
      groupEdges.filter((edge) => ids.has(edge.from) && ids.has(edge.to)),
    );
    const plane = measure(members, positions);
    for (const group of members) {
      const outer = plane.positions.get(group.id);
      for (const unit of group.members) {
        const local = group.positions.get(unit.id);
        result.push({
          id: unit.id,
          x: outer.x + local.x + unit.radius,
          y: top + outer.y + local.y + unit.radius,
        });
      }
    }
    top += plane.height + 120;
  }
  return result;
}

/** Display-only set envelopes follow the current visible footprints on every draw.
 * These are not containment regions or hit targets; dragging and expanding still
 * use the graph's existing, shared containment implementation.
 */
export function setEnvelopes(graph, presentation) {
  const regions = new Map((graph.regions || []).map((region) => [region.id, region]));
  const visible = new Set([...presentation.glyphs, ...presentation.regions]);
  const hasVisibleParent = (box) => {
    const seen = new Set([box.id]);
    let parent = box.node.parent;
    while (parent && !seen.has(parent)) {
      if (
        visible.has(parent) &&
        (!graph.banded || layerOf(graph.all.get(parent)) === layerOf(box.node))
      )
        return true;
      seen.add(parent);
      parent = graph.all.get(parent)?.parent;
    }
    return false;
  };
  const roots = graph.boxes.filter((box) => visible.has(box.id) && !hasVisibleParent(box));
  return layoutSets(roots)
    .filter((group) => group.members.length > 1)
    .map((group) => {
      const boxes = group.members.map((box) => regions.get(box.id) || box);
      const left = Math.min(...boxes.map((box) => box.x));
      const top = Math.min(...boxes.map((box) => box.y));
      const right = Math.max(...boxes.map((box) => box.x + box.w));
      const bottom = Math.max(...boxes.map((box) => box.y + box.h));
      return {
        id: group.id,
        layer: group.layer,
        label: group.label,
        membership: group.membership,
        count: group.members.length,
        ids: group.members.map((unit) => unit.id),
        x: left - padding / 2,
        y: top - titleSpace - padding / 2,
        w: right - left + padding,
        h: bottom - top + padding + titleSpace,
      };
    });
}
