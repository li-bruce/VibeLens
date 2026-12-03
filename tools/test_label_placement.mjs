import assert from "node:assert/strict";
import { placeLabels } from "../skills/vibelens/assets/stategraph-viewer/label-placement.js";

const item = (id, x, y, extra = {}) => ({ id, preferred: { x, y }, w: 80, h: 22, ...extra });
const overlap = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
const names = [item("function", 0, 40), item("input", 40, 40), item("output", 70, 40)];
const before = JSON.stringify(names),
  plan = placeLabels(names, []);
assert.equal(plan.placements.size, names.length);
assert.equal(plan.diagnostics.unresolved, 0);
assert.equal(JSON.stringify(names), before, "placement must not mutate graph-derived inputs");
assert.deepEqual(
  [...placeLabels([...names].reverse(), []).placements],
  [...plan.placements],
  "stable identity makes input enumeration irrelevant",
);
for (const a of plan.placements.values())
  for (const b of plan.placements.values()) {
    if (a.id !== b.id) assert.ok(!overlap(a, b));
  }
const obstacle = { x: 0, y: 30, w: 100, h: 40 };
assert.ok(!overlap(placeLabels([names[0]], [obstacle]).placements.get("function"), obstacle));
const tiny = placeLabels(
  names.map((n) => ({
    ...n,
    w: n.w / 0.2,
    h: n.h / 0.2,
    preferred: { x: n.preferred.x / 0.2, y: n.preferred.y / 0.2 },
  })),
  [],
  0.2,
);
assert.equal(
  tiny.diagnostics.unresolved,
  0,
  "minimum screen text must participate at overview scale",
);
const impossible = placeLabels([names[0]], [{ x: -1000, y: -1000, w: 2000, h: 2000 }]);
assert.equal(impossible.placements.size, 1, "a conflict must not delete a name");
assert.equal(impossible.diagnostics.unresolved, 1, "unavoidable conflicts remain observable");
const selected = placeLabels([item("a", 0, 0), item("b", 0, 0, { priority: 3 })], []);
assert.equal(selected.placements.get("b").moved, false);
const start = performance.now(),
  dense = placeLabels(
    Array.from({ length: 1500 }, (_, i) => item(String(i), (i % 50) * 96, Math.floor(i / 50) * 40)),
    [],
  );
assert.equal(dense.diagnostics.unresolved, 0);
console.log(
  JSON.stringify({ checks: 8, dense: { labels: 1500, ms: Math.round(performance.now() - start) } }),
);
