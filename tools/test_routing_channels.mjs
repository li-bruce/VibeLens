/** Interval tracks are a presentation aid; route and model identity remain intact. */
import assert from "node:assert/strict";
import { channelPlan } from "../skills/vibelens/assets/stategraph-viewer/routing-channels.js";
import { routeScene } from "../skills/vibelens/assets/stategraph-viewer/routing-engine.js";
import { ObstacleIndex } from "../skills/vibelens/assets/stategraph-viewer/routing-geometry.js";

const edge = (id, x1, x2, overrides = {}) => ({
  id,
  from: `${id}:source`,
  to: `${id}:target`,
  type: "call",
  fromLayer: "code",
  toLayer: "code",
  a: { x: x1, y: 0, level: 0 },
  b: { x: x2, y: 0, level: 0 },
  ...overrides,
});
const scene = (edges, extra = {}) => ({
  style: "rounded",
  edges,
  obstacles: [],
  parents: [],
  ...extra,
});
const members = [edge("left", 0, 240), edge("overlap", 100, 500), edge("right", 700, 1000)];
const snapshot = JSON.stringify(members);
const plan = channelPlan(scene(members));
assert.notEqual(
  plan.get("left").y,
  plan.get("overlap").y,
  "Overlapping intervals need separate tracks",
);
assert.equal(plan.get("left").y, plan.get("right").y, "Disjoint intervals reuse space");
assert.deepEqual(
  channelPlan(scene([...members].reverse())),
  plan,
  "Input order must not reorder tracks",
);
assert.equal(
  JSON.stringify(members),
  snapshot,
  "Track allocation must not edit identities or geometry",
);
assert.equal(
  channelPlan(scene(members, { spatial: true })).size,
  0,
  "3D keeps its existing plane routing",
);
assert.equal(channelPlan(scene(members, { style: "straight" })).size, 0);
assert.equal(channelPlan(scene([edge("cross-layer", 0, 300, { toLayer: "data" })])).size, 0);
assert.equal(
  channelPlan(scene([edge("other-row", 0, 300, { b: { x: 300, y: 300, level: 0 } })])).size,
  0,
);
const boundedReport = {};
const bounded = channelPlan(
  scene(members, {
    channelRanges: [{ layer: "code", top: -30, bottom: 30 }],
  }),
  boundedReport,
);
assert([...bounded.values()].every((p) => p.y >= -30 && p.y <= 30));
const crowded = Array.from({ length: 80 }, (_, i) => edge(`crowded:${i}`, i, 400 + i));
const crowdedScene = scene(crowded, { channelRanges: [{ layer: "code", top: -30, bottom: 30 }] });
const crowdedResult = await routeScene(crowdedScene, null);
assert.equal(
  crowdedResult.routes.size,
  crowded.length,
  "A full band defers separation without dropping edges",
);
assert.equal(crowdedResult.stats.channelDeferredByBand, 78, "Two tracks fit; overflow is reported");
const occupied = edge("occupied", 0, 300);
const occupiedResult = await routeScene(
  scene([occupied], {
    obstacles: [
      { key: "label:occupied", id: "other", kind: "label", x: 0, y: 0, w: 40, h: 20, level: 0 },
    ],
  }),
  null,
);
assert.equal(occupiedResult.stats.unresolved, 1);
assert.equal(occupiedResult.stats.failureDetails[0].reason, "occupied_endpoint");
assert.equal(occupiedResult.stats.failureDetails[0].source[0].kind, "label");

const fan = [
  edge("call-1", 0, 300, { from: "shared" }),
  edge("call-2", 0, 600, { from: "shared" }),
  edge("value-1", 0, 500, { from: "shared", type: "value" }),
];
const fanPlan = channelPlan(scene(fan, { style: "bus" }));
assert.equal(
  fanPlan.get("call-1").y,
  fanPlan.get("call-2").y,
  "Compatible bus branches share a trunk",
);
assert.notEqual(
  fanPlan.get("call-1").y,
  fanPlan.get("value-1").y,
  "Different relation meanings remain separate",
);

// Every layer uses the same path mechanism. The label across the direct edge
// ensures these tests exercise avoidance rather than merely returning a path.
const certificates = [];
for (const layer of ["business", "state", "rule", "api", "structure", "code", "data"])
  for (const style of ["orthogonal", "rounded", "bus"]) {
    const e = edge(`${layer}:${style}`, 0, 400, { fromLayer: layer, toLayer: layer });
    const obstacles = [
      { key: "caption", id: e.from, kind: "label", x: 200, y: 0, w: 100, h: 35, level: 0 },
    ];
    const input = scene([e], { style, obstacles });
    const before = JSON.stringify(input);
    const result = await routeScene(input, null);
    assert.equal(result.routes.size, 1);
    const path = result.routes.get(e.id);
    assert(
      new ObstacleIndex(obstacles).clear(path, e),
      "Displayed paths must clear actual text rectangles",
    );
    assert.deepEqual(path[0], e.a);
    assert.deepEqual(path.at(-1), e.b);
    assert.equal(JSON.stringify(input), before);
    assert.equal(result.stats.channelRoutes, 1);
    certificates.push({ layer, style, points: path.length });
  }
const straight = await routeScene(scene([members[0]], { style: "straight" }), null);
assert.equal(straight.routes.get("left").length, 2, "Straight remains straight");

// Moving an unrelated caption invalidates a cached path and recomputes the
// track without losing the edge or replacing its source and destination.
const moving = edge("moving", 0, 500),
  cache = new Map();
const first = await routeScene(scene([moving]), null, cache);
const y = first.routes.get("moving")[1].y;
const movedObstacles = [
  { key: "label:moved", id: "unrelated", kind: "label", x: 250, y, w: 100, h: 20, level: 0 },
];
const second = await routeScene(scene([moving], { obstacles: movedObstacles }), null, cache);
assert(new ObstacleIndex(movedObstacles).clear(second.routes.get("moving"), moving));
assert.notDeepEqual(second.routes.get("moving"), first.routes.get("moving"));

const many = Array.from({ length: 5000 }, (_, i) =>
  edge(`large:${i}`, (i % 100) * 300, (i % 100) * 300 + 200, {
    a: { x: (i % 100) * 300, y: Math.floor(i / 100) * 300, level: 0 },
    b: { x: (i % 100) * 300 + 200, y: Math.floor(i / 100) * 300, level: 0 },
  }),
);
const start = performance.now();
const large = channelPlan(scene(many));
const elapsed = performance.now() - start;
assert.equal(large.size, many.length);
assert(elapsed < 2000, `5,000 interval allocations took ${elapsed.toFixed(1)} ms`);
console.log(
  JSON.stringify(
    { status: "pass", certificates, large: { edges: many.length, elapsedMs: elapsed } },
    null,
    2,
  ),
);
