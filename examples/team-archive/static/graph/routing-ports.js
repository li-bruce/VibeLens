/** Expanded scopes offer boundary ports; ordinary nodes keep their icon centre. */
import { ObstacleIndex, distance } from "./routing-geometry.js";

/** A screen-sized child icon can overlap a scope boundary at overview zoom.
 * Move only the scope's presentation port to the nearest free boundary point.
 * A bounded search leaves an explicit routing failure if every candidate is
 * blocked; it never drops an obstacle or changes an edge's semantic endpoint.
 */
export function clearScopePorts(edges, obstacles) {
  const indices = new Map(),
    regions = new Map();
  for (const o of obstacles)
    if (o.kind === "region") regions.set(JSON.stringify([o.id, o.level]), o);
  const indexAt = (level) => {
    if (!indices.has(level))
      indices.set(level, new ObstacleIndex(obstacles.filter((o) => o.level === level)));
    return indices.get(level);
  };
  return edges.map((original) => {
    let edge = original;
    for (const [side, id, isScope] of [
      ["a", edge.from, edge.sourceRegion],
      ["b", edge.to, edge.targetRegion],
    ]) {
      if (!isScope) continue;
      const p = edge[side],
        region = regions.get(JSON.stringify([id, p.level]));
      if (!region) continue;
      const index = indexAt(p.level);
      if (index.free(p, edge)) continue;
      const candidates = [];
      if (region.w != null) {
        const left = region.x - region.w / 2,
          right = region.x + region.w / 2;
        const top = region.y - region.h / 2,
          bottom = region.y + region.h / 2;
        for (let i = 0; i <= 32; i++) {
          const x = left + ((right - left) * i) / 32,
            y = top + ((bottom - top) * i) / 32;
          candidates.push({ x, y: top }, { x, y: bottom }, { x: left, y }, { x: right, y });
        }
      } else {
        const start = Math.atan2(p.y - region.y, p.x - region.x);
        for (let i = 1; i < 128; i++) {
          const angle = start + (Math.PI * 2 * i) / 128;
          candidates.push({
            x: region.x + region.r * Math.cos(angle),
            y: region.y + region.r * Math.sin(angle),
          });
        }
      }
      candidates.sort((a, b) => distance(a, p) - distance(b, p));
      for (const point of candidates) {
        const candidate = { ...edge, [side]: { ...point, level: p.level } };
        if (index.free(candidate[side], candidate)) {
          edge = candidate;
          break;
        }
      }
    }
    return edge;
  });
}
