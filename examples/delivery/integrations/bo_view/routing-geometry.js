/** Shared 2D geometry for flat scenes and individual X/Z planes of a spatial scene. */
import { RBush, line, curveBundle } from "./routing-tools.vendor.js";

export const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export const samePoint = (a, b) => distance(a, b) < 1e-7;
export function cleanPoints(points) {
  const result = [];
  for (const p of points) {
    if (result.length && samePoint(p, result.at(-1))) continue;
    while (result.length > 1) {
      const a = result.at(-2),
        b = result.at(-1),
        cross = (b.x - a.x) * (p.y - b.y) - (b.y - a.y) * (p.x - b.x);
      if (Math.abs(cross) > 0.001 || (b.x - a.x) * (p.x - b.x) + (b.y - a.y) * (p.y - b.y) < 0)
        break;
      result.pop();
    }
    result.push(p);
  }
  return result;
}
export function segmentDistance(point, a, b) {
  const dx = b.x - a.x,
    dy = b.y - a.y;
  const t = Math.max(
    0,
    Math.min(1, ((point.x - a.x) * dx + (point.y - a.y) * dy) / (dx * dx + dy * dy || 1)),
  );
  return Math.hypot(point.x - a.x - t * dx, point.y - a.y - t * dy);
}
export const bounds = (a, b, margin = 0) => ({
  minX: Math.min(a.x, b.x) - margin,
  minY: Math.min(a.y, b.y) - margin,
  maxX: Math.max(a.x, b.x) + margin,
  maxY: Math.max(a.y, b.y) + margin,
});

/** Rectangular 2D scopes and circular glyph/3D footprints share one predicate. */
export function obstacleContains(o, p) {
  return o.w != null
    ? Math.abs(p.x - o.x) <= o.w / 2 && Math.abs(p.y - o.y) <= o.h / 2
    : distance(o, p) <= o.r;
}
export function obstacleIntersects(o, a, b, margin = 0) {
  if (o.w == null) return segmentDistance(o, a, b) < o.r + margin - 1e-5;
  let lo = 0,
    hi = 1;
  for (const [axis, size] of [
    ["x", o.w],
    ["y", o.h],
  ]) {
    const min = o[axis] - size / 2 - margin + 1e-5,
      max = o[axis] + size / 2 + margin - 1e-5;
    const d = b[axis] - a[axis];
    if (Math.abs(d) < 1e-10) {
      if (a[axis] < min || a[axis] > max) return false;
    } else {
      const t0 = (min - a[axis]) / d,
        t1 = (max - a[axis]) / d;
      lo = Math.max(lo, Math.min(t0, t1));
      hi = Math.min(hi, Math.max(t0, t1));
      if (lo > hi) return false;
    }
  }
  return true;
}

/** R-tree queries restrict exact shape tests to obstacles near each segment. */
export class ObstacleIndex {
  constructor(obstacles = []) {
    this.items = obstacles.map((o) => ({
      ...o,
      minX: o.x - (o.w != null ? o.w / 2 : o.r),
      minY: o.y - (o.h != null ? o.h / 2 : o.r),
      maxX: o.x + (o.w != null ? o.w / 2 : o.r),
      maxY: o.y + (o.h != null ? o.h / 2 : o.r),
    }));
    this.tree = new RBush().load(this.items);
  }
  excluded(o, edge) {
    if (o.kind === "glyph") return o.id === edge.from || o.id === edge.to;
    // A caption is visible ink, not an enterable scope. In particular, sharing
    // the endpoint's ID must never let its incident edges run through its text.
    if (o.kind === "label") return false;
    // A region is a scope, rather than a solid object. Edges may leave a scope
    // containing an endpoint, including deliberately overlapping scope circles.
    return (
      edge.allowed?.includes(o.id) || obstacleContains(o, edge.a) || obstacleContains(o, edge.b)
    );
  }
  collisions(points, edge, margin = 0) {
    const hits = new Map();
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1],
        b = points[i];
      for (const o of this.tree.search(bounds(a, b, margin)))
        if (!this.excluded(o, edge) && obstacleIntersects(o, a, b, margin)) hits.set(o.key, o);
    }
    return [...hits.values()];
  }
  clear(points, edge) {
    // Most candidate paths fail at their first obstacle. Do not collect every
    // collision when the caller only needs a yes/no certificate.
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1],
        b = points[i];
      for (const o of this.tree.search(bounds(a, b)))
        if (!this.excluded(o, edge) && obstacleIntersects(o, a, b)) return false;
    }
    return true;
  }
  free(point, edge) {
    return !this.tree
      .search(bounds(point, point))
      .some((o) => !this.excluded(o, edge) && obstacleContains(o, point));
  }
}

/** Cheap certified candidates handle ordinary interactions before invoking Wasm. */
export function simpleRoute(a, b, index, edge, orthogonal = true) {
  if (!orthogonal && index.clear([a, b], edge)) return [a, b];
  const midX = (a.x + b.x) / 2,
    midY = (a.y + b.y) / 2;
  const candidates = [
    [a, { x: b.x, y: a.y }, b],
    [a, { x: a.x, y: b.y }, b],
    [a, { x: midX, y: a.y }, { x: midX, y: b.y }, b],
    [a, { x: a.x, y: midY }, { x: b.x, y: midY }, b],
  ];
  for (const points of candidates) if (index.clear(points, edge)) return cleanPoints(points);
  return null;
}

/** Find a common portal outside obstacles; a failure remains an explicit gap. */
export function freePortal(preferred, index, edge) {
  if (index.free(preferred, edge)) return preferred;
  for (let radius = 32; radius <= 4096; radius *= 2)
    for (let i = 0; i < 16; i++) {
      const angle = (i * Math.PI) / 8;
      const p = {
        x: preferred.x + Math.cos(angle) * radius,
        y: preferred.y + Math.sin(angle) * radius,
      };
      if (index.free(p, edge)) return p;
    }
  return null;
}

/** Round certified elbows locally; retain exact ports and every long straight
 * segment. Reject rounded corners if their sampled path enters an obstacle.
 */
export function roundedRoute(points, index, edge, radius = 22) {
  if (points.length < 3) return points;
  const result = [points[0]];
  for (let i = 1; i < points.length - 1; i++) {
    const a = points[i - 1],
      b = points[i],
      c = points[i + 1];
    const r = Math.min(radius, distance(a, b) * 0.4, distance(b, c) * 0.4);
    const near = (p) => ({
      x: b.x + ((p.x - b.x) * r) / (distance(p, b) || 1),
      y: b.y + ((p.y - b.y) * r) / (distance(p, b) || 1),
    });
    const start = near(a),
      end = near(c);
    result.push(start);
    for (let k = 1; k <= 6; k++) {
      const t = k / 6,
        u = 1 - t;
      result.push({
        x: u * u * start.x + 2 * u * t * b.x + t * t * end.x,
        y: u * u * start.y + 2 * u * t * b.y + t * t * end.y,
      });
    }
  }
  result.push(points.at(-1));
  return index.clear(result, edge) ? result : points;
}

/** Sample D3's bundle spline near corners and certify the drawn segments.
 * Failed smoothing keeps the safe polyline instead of clipping an obstacle.
 */
export function smoothRoute(points, index, edge) {
  if (points.length < 3 || points.length > 12) return points;
  const knots = [points[0]];
  for (let i = 1; i < points.length - 1; i++) {
    const a = points[i - 1],
      b = points[i],
      c = points[i + 1];
    const near = (p) => {
      const t = Math.min(0.45, 5 / (distance(p, b) || 1));
      return { x: b.x + (p.x - b.x) * t, y: b.y + (p.y - b.y) * t };
    };
    knots.push(near(a), b, near(c));
  }
  knots.push(points.at(-1));
  const output = [],
    context = {
      moveTo(x, y) {
        output.push({ x, y });
      },
      lineTo(x, y) {
        output.push({ x, y });
      },
      bezierCurveTo(x1, y1, x2, y2, x, y) {
        const a = output.at(-1);
        for (let i = 1; i <= 2; i++) {
          const t = i / 2,
            u = 1 - t;
          output.push({
            x: u ** 3 * a.x + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t ** 3 * x,
            y: u ** 3 * a.y + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t ** 3 * y,
          });
        }
      },
    };
  line()
    .x((p) => p.x)
    .y((p) => p.y)
    .curve(curveBundle.beta(1))
    .context(context)(knots);
  return index.clear(output, edge) ? cleanPoints(output) : points;
}
