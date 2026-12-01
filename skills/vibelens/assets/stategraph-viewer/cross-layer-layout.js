/** Bounded horizontal alignment of rigid sets across arbitrary visible layers.
 * Local coordinates, vertical bands and graph facts are immutable. Candidate
 * moves must preserve pins, local edge order, spacing and cross-link quality.
 */
import { layerOf } from "./graph-layers.js";

const median = (numbers) => [...numbers].sort((a, b) => a - b)[Math.floor(numbers.length / 2)];

/** Count straight-line inversions per layer pair, excluding shared/tied ends.
 * Fenwick prefix counts keep this O(E log E), including skipped-layer links.
 */
function crossings(links, x) {
  const pairs = new Map();
  for (const link of links) {
    const forward = link.a.layer < link.b.layer;
    const a = forward ? link.a : link.b,
      b = forward ? link.b : link.a;
    const key = JSON.stringify([a.layer, b.layer]);
    if (!pairs.has(key)) pairs.set(key, []);
    pairs.get(key).push([x(a), x(b)]);
  }
  let total = 0;
  for (const points of pairs.values()) {
    points.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const ys = [...new Set(points.map((p) => p[1]))].sort((a, b) => a - b);
    const ranks = new Map(ys.map((y, i) => [y, i + 1])),
      tree = new Int32Array(ys.length + 1);
    let seen = 0;
    for (let start = 0; start < points.length; ) {
      let end = start + 1;
      while (end < points.length && points[end][0] === points[start][0]) end++;
      for (let k = start; k < end; k++) {
        let count = 0;
        for (let i = ranks.get(points[k][1]); i > 0; i -= i & -i) count += tree[i];
        total += seen - count;
      }
      for (let k = start; k < end; k++)
        for (let i = ranks.get(points[k][1]); i < tree.length; i += i & -i) tree[i]++;
      seen += end - start;
      start = end;
    }
  }
  return total;
}

/** Members describe disjoint same-layer sets. Returned coordinates are copies;
 * callers may persist them only after their normal stale-layout job check.
 */
export function alignLayerSets(graph, positions, sets, { anchor, attempts = 240 } = {}) {
  const blocks = [],
    owner = new Map();
  for (const set of sets) {
    const ids = [...new Set(set.ids)].filter((id) => positions[id] && graph.byId.has(id));
    if (!ids.length) continue;
    const boxes = ids.map((id) => ({
      ...positions[id],
      w: graph.byId.get(id).w,
      h: graph.byId.get(id).h,
    }));
    const left = Math.min(...boxes.map((b) => b.x)),
      top = Math.min(...boxes.map((b) => b.y));
    const block = {
      id: set.id,
      layer: set.layer,
      ids,
      x: left,
      y: top,
      w: Math.max(...boxes.map((b) => b.x + b.w)) - left + 52,
      h: Math.max(...boxes.map((b) => b.y + b.h)) - top + 70,
      shift: 0,
      fixed: ids.some((id) => id === anchor || positions[id].pinned),
      range: set.range,
    };
    blocks.push(block);
    ids.forEach((id) => owner.set(id, block));
  }
  const endpoint = (id) => {
    const box = graph.byId.get(id),
      block = owner.get(id);
    return box && block
      ? { id, block, layer: layerOf(box.node), x: positions[id].x + box.w / 2 }
      : null;
  };
  const cross = [],
    local = [],
    seen = new Set();
  for (const edge of graph.edges) {
    const a = endpoint(edge.from),
      b = endpoint(edge.to);
    if (!a || !b || a.block === b.block || edge.guide) continue;
    // Parallel assertions and several witnesses do not add artificial attraction.
    // This deduplication is only a geometric weight; no relation is removed.
    const key = JSON.stringify([...[a.id, b.id].sort(), a.layer === b.layer]);
    if (seen.has(key)) continue;
    seen.add(key);
    const link = { a, b, sign: Math.sign(b.x - a.x) };
    (a.layer === b.layer ? local : cross).push(link);
  }
  const x = (e) => e.x + e.block.shift;
  const span = (links) => links.reduce((sum, e) => sum + Math.abs(x(e.a) - x(e.b)), 0);
  const measure = () => ({ span: span(cross), crossings: crossings(cross, x) });
  const before = measure(),
    localLimit = span(local);
  let best = before,
    evaluated = 0,
    accepted = 0;
  const left = Math.min(...blocks.map((b) => b.x)),
    right = Math.max(...blocks.map((b) => b.x + b.w));
  const widthLimit = (right - left) * 1.1 + 60;
  const valid = () => {
    if (
      blocks.some(
        (b) =>
          b.range &&
          (b.x + b.shift < b.range.left - 1e-6 || b.x + b.shift + b.w > b.range.right + 1e-6),
      )
    )
      return false;
    // Preserve every inter-set local ordering, including the chosen orientation
    // of a cycle. Connections wholly inside a set never change at all.
    if (local.some((e) => e.sign && Math.sign(x(e.b) - x(e.a)) !== e.sign)) return false;
    if (span(local) > localLimit + 1e-6) return false;
    if (
      Math.max(...blocks.map((b) => b.x + b.shift + b.w)) -
        Math.min(...blocks.map((b) => b.x + b.shift)) >
      widthLimit
    )
      return false;
    for (let i = 0; i < blocks.length; i++)
      for (let j = i + 1; j < blocks.length; j++) {
        const a = blocks[i],
          b = blocks[j];
        if (a.layer !== b.layer || a.y + a.h <= b.y || b.y + b.h <= a.y) continue;
        const overlap = (da, db) =>
          Math.max(
            0,
            Math.min(a.x + da + a.w + 24, b.x + db + b.w + 24) - Math.max(a.x + da, b.x + db),
          );
        // Manual constraints may already overlap. Preserve that limit too;
        // a shorter cross-layer link must never deepen an existing collision.
        if (overlap(a.shift, b.shift) > overlap(0, 0) + 1e-6) return false;
      }
    return true;
  };
  const propose = (moves) => {
    if (evaluated++ >= attempts) return false;
    const old = moves.map(([block]) => block.shift);
    moves.forEach(([block, shift]) => {
      block.shift = shift;
    });
    const score = valid() ? measure() : null;
    if (
      score &&
      score.span <= best.span + 1e-6 &&
      score.crossings <= best.crossings &&
      (score.span < best.span - 0.01 || score.crossings < best.crossings)
    ) {
      best = score;
      accepted++;
      return true;
    }
    moves.forEach(([block], i) => {
      block.shift = old[i];
    });
    return false;
  };
  if (cross.length)
    for (let sweep = 0; sweep < 4 && evaluated < attempts; sweep++) {
      const ordered = sweep % 2 ? [...blocks].reverse() : blocks;
      for (const block of ordered) {
        if (block.fixed || evaluated >= attempts) continue;
        const goals = cross.flatMap((e) =>
          e.a.block === block ? [x(e.b) - e.a.x] : e.b.block === block ? [x(e.a) - e.b.x] : [],
        );
        if (!goals.length) continue;
        const desired = median(goals),
          old = block.shift;
        // A full median move may collide with a neighbor; bounded partial moves
        // can still reduce long diagonals without widening the layer.
        for (const factor of [1, 0.5, 0.25]) {
          if (evaluated >= attempts) break;
          if (propose([[block, old + (desired - old) * factor]])) break;
        }
        // Exchange same-row rigid groups where free translation is blocked.
        const neighbors = blocks
          .filter(
            (b) =>
              b !== block &&
              !b.fixed &&
              b.layer === block.layer &&
              Math.abs(b.y - block.y) < Math.min(b.h, block.h) / 2,
          )
          .sort(
            (a, b) =>
              Math.abs(a.x + a.shift - block.x - desired) -
              Math.abs(b.x + b.shift - block.x - desired),
          );
        for (const other of neighbors.slice(0, 2)) {
          if (evaluated >= attempts) break;
          propose([
            [block, other.x + other.shift - block.x],
            [other, block.x + block.shift - other.x],
          ]);
        }
      }
    }
  const result = Object.fromEntries(
    Object.entries(positions).map(([id, p]) => [
      id,
      { ...p, x: p.x + (owner.get(id)?.shift || 0) },
    ]),
  );
  return {
    positions: result,
    report: {
      before,
      after: best,
      sets: blocks.length,
      crossLinks: cross.length,
      evaluated: Math.min(evaluated, attempts),
      accepted,
      method: "rigid-set-median-v1",
    },
  };
}
