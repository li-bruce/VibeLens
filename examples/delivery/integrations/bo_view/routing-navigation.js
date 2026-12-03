import { Delaunay, createGraph, aGreedy, RBush } from "./routing-tools.vendor.js";
import { ObstacleIndex, simpleRoute, distance, cleanPoints, bounds } from "./routing-geometry.js";

/** Dense scenes first reuse a glyph/label navigation graph. If its shortest
 * path crosses an unrelated expanded scope, build a bounded graph that treats
 * those scopes as obstacles too. Endpoint-containing scopes remain enterable.
 * Keep glyph ownership out of the cache key: terminal connections already use
 * the actual edge's ownership, so many edges can share one scoped graph.
 */
export function scopedNavigation(index, edge, cache) {
  const limit = 512;
  const items =
    index.items.length <= limit
      ? index.items
      : index.tree.search(
          bounds(edge.a, edge.b, Math.max(120, Math.min(800, distance(edge.a, edge.b) / 5))),
        );
  if (items.length > limit) return null;
  const scope = { ...edge, from: "", to: "" };
  const excluded = items.filter((o) => o.kind === "region" && index.excluded(o, scope));
  const key = JSON.stringify([
    "scope",
    index.items[0]?.level,
    items.length === index.items.length ? "plane" : items.map((o) => o.key).sort(),
    excluded.map((o) => o.key).sort(),
  ]);
  if (!cache.has(key)) {
    // A drag epoch already invalidates this map. The cap additionally bounds
    // memory while many distinct scope combinations are queried in one epoch.
    const scopedKeys = [...cache.keys()].filter(
      (key) => typeof key === "string" && key.startsWith('["scope",'),
    );
    if (scopedKeys.length >= 16) cache.delete(scopedKeys[0]);
    cache.set(
      key,
      new Navigation(items.length === index.items.length ? index : new ObstacleIndex(items), scope),
    );
  }
  return cache.get(key);
}

/** One reusable free-space channel graph per plane. Delaunay limits candidate
 * neighbors; ngraph A* searches validated channels, without all-pairs edge work.
 * Scope circles are checked by the caller, since their interiors are meaningful.
 */
export class Navigation {
  constructor(index, scope = null) {
    this.index = new ObstacleIndex(
      index.items
        .filter((o) => (scope ? !index.excluded(o, scope) : ["glyph", "label"].includes(o.kind)))
        .map((o) => ({ ...o, kind: o.kind === "label" ? "label" : "glyph" })),
    );
    this.graph = createGraph();
    this.points = [];
    const context = {
      from: "",
      to: "",
      a: { x: Infinity, y: Infinity },
      b: { x: Infinity, y: Infinity },
    };
    for (const o of this.index.items)
      for (let k = 0; k < 8; k++) {
        const angle = (k * Math.PI) / 4,
          // Rectangles use corners and side midpoints. A circle around a long
          // caption would waste space and erase useful channels beside its text.
          p =
            o.w != null
              ? {
                  x: o.x + Math.round(Math.cos(angle)) * (o.w / 2 + 12),
                  y: o.y + Math.round(Math.sin(angle)) * (o.h / 2 + 12),
                }
              : { x: o.x + Math.cos(angle) * (o.r + 12), y: o.y + Math.sin(angle) * (o.r + 12) };
        if (this.index.free(p, context)) this.points.push(p);
      }
    this.tree = new RBush().load(
      this.points.map((p, id) => ({ ...p, id, minX: p.x, maxX: p.x, minY: p.y, maxY: p.y })),
    );
    this.triangulation = Delaunay.from(
      this.points,
      (p) => p.x,
      (p) => p.y,
    );
    this.points.forEach((p, id) => this.graph.addNode(id, p));
    for (let i = 0; i < this.points.length; i++)
      for (const j of this.triangulation.neighbors(i))
        if (j > i) {
          const path = simpleRoute(this.points[i], this.points[j], this.index, context);
          if (path)
            this.graph.addLink(i, j, {
              path,
              weight: path.slice(1).reduce((n, p, k) => n + distance(p, path[k]), 0),
            });
        }
    this.paths = new Map();
    this.finder = aGreedy(this.graph, {
      distance: (_, __, link) => link.data.weight,
      heuristic: (a, b) => Math.abs(a.data.x - b.data.x) + Math.abs(a.data.y - b.data.y),
    });
  }
  find(a, b, edge, globalIndex) {
    const key = JSON.stringify([a.x, a.y, b.x, b.y, edge.from, edge.to]);
    if (this.paths.has(key)) return this.paths.get(key);
    const connect = (id, p) => {
      this.graph.addNode(id, p);
      let candidates = [];
      for (let radius = 80; radius <= 5120 && candidates.length < 4; radius *= 2)
        candidates = this.tree.search({
          minX: p.x - radius,
          minY: p.y - radius,
          maxX: p.x + radius,
          maxY: p.y + radius,
        });
      let count = 0;
      for (const q of candidates.sort((x, y) => distance(x, p) - distance(y, p)).slice(0, 32)) {
        const path = simpleRoute(p, q, globalIndex, edge);
        if (!path) continue;
        this.graph.addLink(id, q.id, {
          path,
          weight: path.slice(1).reduce((n, p, k) => n + distance(p, path[k]), 0),
        });
        if (++count >= 6) break;
      }
    };
    try {
      connect("@start", a);
      connect("@end", b);
      const nodes = this.finder.find("@start", "@end");
      // Bidirectional search can assemble its meeting chain in either order.
      // Orient by the terminal IDs, never an unconditional reverse: playback
      // and arrowheads require the model's source-to-target direction.
      if (nodes[0]?.id !== "@start") nodes.reverse();
      if (nodes.length < 2 || nodes[0].id !== "@start" || nodes.at(-1).id !== "@end") return null;
      const path = [];
      for (let i = 1; i < nodes.length; i++) {
        const link =
          this.graph.getLink(nodes[i - 1].id, nodes[i].id) ||
          this.graph.getLink(nodes[i].id, nodes[i - 1].id);
        const segment =
          link.fromId === nodes[i - 1].id ? link.data.path : [...link.data.path].reverse();
        path.push(...segment);
      }
      const raw = cleanPoints(path),
        result = [raw[0]];
      // Remove triangulation zigzags with certified shortcuts before sending
      // routes to the main thread. This also bounds GPU and worker-copy costs.
      for (let i = 0; i < raw.length - 1; ) {
        let next = i + 1,
          shortcut;
        const candidates = [
          ...new Set([
            raw.length - 1,
            ...[64, 32, 16, 8, 4, 2, 1].map((n) => Math.min(raw.length - 1, i + n)),
          ]),
        ];
        for (const j of candidates) {
          shortcut = simpleRoute(raw[i], raw[j], globalIndex, edge);
          if (shortcut) {
            next = j;
            break;
          }
        }
        if (!shortcut) return null;
        result.push(...shortcut.slice(1));
        i = next;
      }
      if (!globalIndex.clear(result, edge)) return null;
      const accepted = cleanPoints(result);
      if (this.paths.size > 50000) this.paths.clear();
      this.paths.set(key, accepted);
      return accepted;
    } finally {
      this.graph.removeNode("@start");
      this.graph.removeNode("@end");
    }
  }
}
