/** Screen-aware caption placement shared by every semantic layer.
 * Only caption rectangles move. Nodes, names, fonts and graph identities remain
 * intact; unresolved physical overlaps stay explicit in diagnostics.
 */
import { RBush } from "./routing-tools.vendor.js";

const offsets = [0, -12, 12, -24, 24, -40, 40, -60, 60, -84, 84];
const reach = 84;
const indexed = (r) => ({ ...r, minX: r.x, minY: r.y, maxX: r.x + r.w, maxY: r.y + r.h });
const intersection = (a, b) =>
  Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) *
  Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
const priority = (a, b) => (b.priority || 0) - (a.priority || 0);
const areaOrder = (a, b) => b.w * b.h - a.w * a.h || a.id.localeCompare(b.id);

function gridCandidates(item, scale) {
  return offsets.flatMap((dy) =>
    offsets.map((dx) => ({
      x: item.preferred.x + dx / scale,
      y: item.preferred.y + dy / scale,
      w: item.w,
      h: item.h,
    })),
  );
}

/** Grid positions keep ordinary layouts cheap. Dense fallback adds bounded
 * combinations of nearby obstacle boundaries, finding narrow but valid gaps
 * between the grid coordinates. Both axes retain their original 84 px limit.
 */
function candidatesFor(item, tree, scale, dense) {
  const p = item.preferred,
    candidates = gridCandidates(item, scale);
  if (Number.isFinite(item.x) && Number.isFinite(item.y))
    candidates.push({ x: item.x, y: item.y, w: item.w, h: item.h });
  const nearby = tree.search(
    indexed({
      x: p.x - reach / scale,
      y: p.y - reach / scale,
      w: item.w + (reach * 2) / scale,
      h: item.h + (reach * 2) / scale,
    }),
  );
  const margin = (dense ? 0.5 : 3) / scale;
  const xs = nearby.flatMap((other) => [other.x - item.w - margin, other.x + other.w + margin]);
  const ys = nearby.flatMap((other) => [other.y - item.h - margin, other.y + other.h + margin]);
  const cuts = (values, preferred) =>
    [...new Set(values)]
      .filter((value) => Math.abs(value - preferred) * scale <= reach)
      .sort((a, b) => Math.abs(a - preferred) - Math.abs(b - preferred) || a - b)
      .slice(0, 64);
  const horizontal = cuts(xs, p.x),
    vertical = cuts(ys, p.y);
  for (const x of horizontal) candidates.push({ x, y: p.y, w: item.w, h: item.h });
  for (const y of vertical) candidates.push({ x: p.x, y, w: item.w, h: item.h });
  if (dense)
    for (const x of horizontal.slice(0, 20))
      for (const y of vertical.slice(0, 20)) candidates.push({ x, y, w: item.w, h: item.h });
  return candidates.sort(
    (a, b) =>
      Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y) || a.y - b.y || a.x - b.x,
  );
}

/** Try nearby positions without dropping captions or reducing their font.
 * Physical overlap is the primary objective. The two-pixel breathing room is
 * a soft preference: sacrificing that margin must never be scored worse than
 * painting text over a glyph. A second solve runs only for a conflicting layout.
 */
export function placeLabels(items, obstacles, scale = 1) {
  let evaluations = 0;
  const ordered = [...items].sort((a, b) => priority(a, b) || areaOrder(a, b));
  function solve(order, dense = false) {
    const tree = new RBush().load(obstacles.map(indexed)),
      placements = new Map(),
      entries = new Map();
    function choose(item) {
      const p = item.preferred;
      let best,
        bestActual = Infinity,
        bestPreference = Infinity;
      for (const candidate of candidatesFor(item, tree, scale, dense)) {
        evaluations++;
        const padded = {
          x: candidate.x - 2 / scale,
          y: candidate.y - 2 / scale,
          w: candidate.w + 4 / scale,
          h: candidate.h + 4 / scale,
        };
        const neighbors = tree.search(indexed(padded));
        const actual = neighbors.reduce((sum, other) => sum + intersection(candidate, other), 0);
        const clearance = neighbors.reduce((sum, other) => sum + intersection(padded, other), 0);
        const preference =
          clearance * scale * scale * 10 + Math.hypot(candidate.x - p.x, candidate.y - p.y) * scale;
        if (actual < bestActual || (actual === bestActual && preference < bestPreference)) {
          best = candidate;
          bestActual = actual;
          bestPreference = preference;
        }
        if (!clearance) break;
      }
      return { ...item, ...best, moved: Math.hypot(best.x - p.x, best.y - p.y) * scale > 1 };
    }
    function insert(item) {
      const entry = indexed({ ...item, kind: "label" });
      placements.set(item.id, item);
      entries.set(item.id, entry);
      tree.insert(entry);
    }
    const overlap = (item) =>
      tree
        .search(indexed(item))
        .reduce(
          (sum, other) => sum + (other === entries.get(item.id) ? 0 : intersection(item, other)),
          0,
        );
    const conflicts = (item) => overlap(item) > 0.01;
    for (const item of order) insert(choose(item));
    let passes = 0;
    // Revisit both sides of actual conflicts. A fixed pass count prevents
    // pathological user positions from causing an unbounded relaxation loop.
    for (; passes < 3; passes++) {
      const blocked = [...placements.values()]
        .filter(conflicts)
        .sort((a, b) => priority(b, a) || a.id.localeCompare(b.id));
      if (!blocked.length) break;
      let changed = false;
      for (const item of blocked) {
        tree.remove(entries.get(item.id));
        const next = choose(item);
        changed ||= next.x !== item.x || next.y !== item.y;
        insert(next);
      }
      if (!changed) break;
    }
    return {
      placements,
      unresolved: [...placements.values()].filter(conflicts).length,
      overlap: [...placements.values()].reduce((sum, item) => sum + overlap(item), 0),
      passes,
    };
  }
  let result = solve(ordered),
    retries = 0;
  if (result.unresolved) {
    // Hard-to-place captions claim scarce gaps first. Count candidate positions
    // against immutable glyphs only, so enumeration order cannot bias the score.
    const fixed = new RBush().load(obstacles.map(indexed));
    const freedom = new Map(
      items.map((item) => [
        item.id,
        gridCandidates(item, scale).filter((candidate) =>
          fixed.search(indexed(candidate)).every((other) => !intersection(candidate, other)),
        ).length,
      ]),
    );
    const constrained = [...items].sort(
      (a, b) => priority(a, b) || freedom.get(a.id) - freedom.get(b.id) || areaOrder(a, b),
    );
    const retry = solve(constrained, true);
    retries = 1;
    if (
      retry.unresolved < result.unresolved ||
      (retry.unresolved === result.unresolved && retry.overlap < result.overlap)
    )
      result = retry;
  }
  return {
    placements: result.placements,
    diagnostics: {
      total: items.length,
      unresolved: result.unresolved,
      evaluations,
      passes: result.passes,
      retries,
    },
  };
}
