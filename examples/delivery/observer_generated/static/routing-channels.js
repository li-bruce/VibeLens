/** Horizontal interval channels complement obstacle routing in a layer band.
 *
 * Long same-row edges leave the node row, occupy a stable upper/lower track,
 * then return to the destination. Disjoint intervals reuse a track. This is a
 * display plan only: edge identity, endpoints, node position and model facts
 * remain unchanged. The router must still certify every proposed path.
 */
import { ObstacleIndex } from "./routing-geometry.js";
import { busGroups } from "./routing-bus.js";

const MAX_TRACKS_PER_SIDE = 24;
const compareId = (a, b) => String(a.id).localeCompare(String(b.id));

/** Group near-horizontal edges by semantic layer and endpoint row. */
function rowsOf(edges, tolerance) {
  const layers = new Map();
  for (const edge of edges) {
    // Missing classification is not evidence that two endpoints share a row.
    if (!edge.fromLayer || !edge.toLayer) continue;
    if (edge.a.level !== edge.b.level || edge.fromLayer !== edge.toLayer || edge.from === edge.to)
      continue;
    if (Math.abs(edge.a.y - edge.b.y) > tolerance || Math.abs(edge.a.x - edge.b.x) < 120) continue;
    const key = `${edge.a.level}:${edge.fromLayer || ""}`;
    if (!layers.has(key)) layers.set(key, []);
    layers.get(key).push(edge);
  }
  const rows = [];
  for (const [key, members] of [...layers].sort(([a], [b]) => a.localeCompare(b))) {
    members.sort((a, b) => a.a.y + a.b.y - b.a.y - b.b.y || compareId(a, b));
    let row;
    for (const edge of members) {
      const middle = (edge.a.y + edge.b.y) / 2;
      if (!row || middle - row.middle > tolerance) {
        row = { key: `${key}:${middle}`, middle, edges: [] };
        rows.push(row);
      }
      row.edges.push(edge);
    }
  }
  return rows;
}

/** Stable interval coloring is bounded by 48 tracks per row. Overflow keeps
 * ordinary obstacle routing instead of expanding an unbounded track stack.
 * R-tree row queries avoid testing every caption against every edge.
 */
export function channelPlan(scene, report = {}) {
  const plans = new Map();
  Object.assign(report, { candidates: 0, deferred: 0, outsideBand: 0 });
  if (
    scene.spatial ||
    scene.channelPlanning === false ||
    !["rounded", "orthogonal", "bus"].includes(scene.style)
  )
    return plans;
  const gap = Math.max(12, scene.channelGap || 24);
  const tolerance = Math.max(48, gap * 2);
  const index = new ObstacleIndex(scene.obstacles.filter((o) => o.kind !== "region"));
  const ranges = new Map((scene.channelRanges || []).map((range) => [range.layer, range]));
  for (const row of rowsOf(scene.edges, tolerance)) {
    report.candidates += row.edges.length;
    const range = ranges.get(row.edges[0].fromLayer);
    const endpoints = row.edges.flatMap((e) => [e.a, e.b]);
    const left = Math.min(...endpoints.map((p) => p.x));
    const right = Math.max(...endpoints.map((p) => p.x));
    let top = Math.min(...endpoints.map((p) => p.y));
    let bottom = Math.max(...endpoints.map((p) => p.y));
    const obstacles = index.tree.search({
      minX: left - gap,
      maxX: right + gap,
      minY: top - tolerance,
      maxY: bottom + tolerance * 2,
    });
    for (const o of obstacles) {
      top = Math.min(top, o.minY);
      bottom = Math.max(bottom, o.maxY);
    }
    // Only a bus can share overlapping intervals, and only actual fan-in/out
    // with matching type, direction and layer pair are placed in the same unit.
    const grouped =
      scene.style === "bus"
        ? busGroups(row.edges, (e) => `edge:${e.id}`)
        : new Map(row.edges.map((e) => [e.id, [e]]));
    const units = [...grouped.values()].map((members) => ({
      id: members.map((e) => String(e.id)).sort()[0],
      members,
      left: Math.min(...members.flatMap((e) => [e.a.x, e.b.x])) - gap / 2,
      right: Math.max(...members.flatMap((e) => [e.a.x, e.b.x])) + gap / 2,
    }));
    units.sort((a, b) => a.left - b.left || a.right - b.right || compareId(a, b));
    const above = [],
      below = [];
    for (const unit of units) {
      const available = (tracks) => {
        const reusable = tracks.findIndex((end) => end < unit.left);
        return reusable >= 0 ? reusable : tracks.length;
      };
      const up = available(above),
        down = available(below);
      const upDistance = row.middle - top + gap * (up + 1);
      const downDistance = bottom - row.middle + gap * (down + 1);
      const upY = top - gap * (up + 1),
        downY = bottom + gap * (down + 1);
      const insideBand = (y) => !range || (y >= range.top && y <= range.bottom);
      const canUp = up < MAX_TRACKS_PER_SIDE && insideBand(upY);
      const canDown = down < MAX_TRACKS_PER_SIDE && insideBand(downY);
      if (!canUp && !canDown) {
        report.deferred += unit.members.length;
        if (range) report.outsideBand += unit.members.length;
        continue;
      }
      const upper = canUp && (!canDown || upDistance <= downDistance);
      const track = upper ? up : down;
      (upper ? above : below)[track] = unit.right;
      const y = upper ? upY : downY;
      for (const edge of unit.members)
        plans.set(edge.id, {
          y,
          row: row.key,
          track: `${upper ? "above" : "below"}:${track}`,
          shared: unit.members.length,
          ...(range ? { bounds: { top: range.top, bottom: range.bottom } } : {}),
        });
    }
  }
  return plans;
}

/** Candidate vertices retain exact source/destination coordinates. */
export function channelPath(edge, channel) {
  return [edge.a, { x: edge.a.x, y: channel.y }, { x: edge.b.x, y: channel.y }, edge.b];
}
