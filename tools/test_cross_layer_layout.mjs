/** Display policy and bounded cross-layer geometry; synthetic, not runtime evidence. */
import assert from "node:assert/strict";
import fs from "node:fs";
import { performance } from "node:perf_hooks";
import { alignLayerSets } from "../skills/vibelens/assets/stategraph-viewer/cross-layer-layout.js";
import { visibleConnections } from "../skills/vibelens/assets/stategraph-viewer/edge-visibility.js";
const out = process.env.BO_CROSS_LAYER_EVIDENCE || ".validation/cross-layer";
fs.mkdirSync(out, { recursive: true });
const result = { passed: false, checks: [] };
const fixture = (count = 4) => {
  const boxes = [],
    positions = {},
    sets = [],
    edges = [];
  for (const [layer, y] of [
    ["business", 0],
    ["state", 300],
    ["data", 600],
  ]) {
    for (let i = 0; i < count; i++) {
      const id = layer + i;
      const node = {
        id,
        layer,
        kind: layer === "state" ? "state" : "action",
        ...(layer === "data" ? { data_role: "dataset" } : {}),
      };
      boxes.push({ id, node, w: 100, h: 70 });
      positions[id] = { x: i * 220, y, pinned: layer === "business" };
      sets.push({ id, layer, ids: [id] });
      if (layer !== "business")
        edges.push({ id: "link:" + id, from: "business" + (count - 1 - i), to: id, type: "maps" });
    }
  }
  return { graph: { boxes, byId: new Map(boxes.map((b) => [b.id, b])), edges }, positions, sets };
};
try {
  const { graph, positions, sets } = fixture();
  const original = JSON.stringify({ boxes: graph.boxes, edges: graph.edges, positions });
  const layout = alignLayerSets(graph, positions, sets);
  assert.ok(layout.report.after.span < layout.report.before.span);
  assert.ok(layout.report.after.crossings < layout.report.before.crossings);
  assert.equal(JSON.stringify({ boxes: graph.boxes, edges: graph.edges, positions }), original);
  for (const [id, p] of Object.entries(positions)) {
    assert.equal(layout.positions[id].y, p.y);
    if (p.pinned) assert.deepEqual(layout.positions[id], p);
  }
  result.checks.push({ case: "three-layer forest with skipped-layer links", ...layout.report });
  const guarded = fixture();
  for (let i = 0; i < 3; i++)
    guarded.graph.edges.push({
      id: "flow" + i,
      from: "state" + i,
      to: "state" + (i + 1),
      type: "transition",
    });
  const constrained = alignLayerSets(guarded.graph, guarded.positions, guarded.sets);
  for (let i = 0; i < 3; i++)
    assert.ok(constrained.positions["state" + i].x < constrained.positions["state" + (i + 1)].x);
  assert.ok(constrained.report.after.span <= constrained.report.before.span);
  assert.ok(constrained.report.after.crossings <= constrained.report.before.crossings);
  result.checks.push({ case: "local transition order protected", ...constrained.report });
  const nested = fixture();
  nested.graph.boxes.push({ id: "child", node: { id: "child", kind: "state" }, w: 60, h: 40 });
  nested.graph.byId.set("child", nested.graph.boxes.at(-1));
  nested.positions.child = { x: 35, y: 325 };
  nested.sets.find((s) => s.id === "state0").ids.push("child");
  const grouped = alignLayerSets(nested.graph, nested.positions, nested.sets);
  assert.equal(grouped.positions.child.x - grouped.positions.state0.x, 35);
  assert.equal(grouped.positions.child.y - grouped.positions.state0.y, 25);
  const again = alignLayerSets(graph, positions, sets);
  assert.deepEqual(again.positions, layout.positions);
  const duplicated = alignLayerSets(
    { ...graph, edges: [...graph.edges, ...graph.edges] },
    positions,
    sets,
  );
  assert.deepEqual(duplicated.positions, layout.positions);
  result.checks.push({ case: "rigid contents, deterministic and duplicate-neutral", passed: true });
  const same = { id: "same", from: "business0", to: "business1", type: "flow" };
  const cross = graph.edges[0];
  const presentation = { edges: [same, cross], glyphs: new Set(graph.byId.keys()) };
  assert.deepEqual(visibleConnections(graph, presentation, false, new Set()).edges, [same]);
  assert.deepEqual(visibleConnections(graph, presentation, true, new Set()).edges, [same, cross]);
  assert.deepEqual(visibleConnections(graph, presentation, false, new Set([cross.id])).edges, [
    same,
    cross,
  ]);
  assert.deepEqual(visibleConnections(graph, presentation, false, new Set([cross.from])).edges, [
    same,
  ]);
  assert.equal(presentation.edges.length, 2);
  result.checks.push({
    case: "hidden-at-rest, exact triggered edge, and unchanged facts",
    passed: true,
  });
  const large = fixture(140),
    started = performance.now();
  const scaled = alignLayerSets(large.graph, large.positions, large.sets, { attempts: 120 });
  const elapsed = performance.now() - started;
  assert.equal(Object.keys(scaled.positions).length, 420);
  assert.ok(elapsed < 10000);
  assert.ok(scaled.report.after.span <= scaled.report.before.span);
  result.checks.push({ case: "bounded 420-set search", elapsed_ms: elapsed, ...scaled.report });
  result.passed = true;
} catch (error) {
  result.error = error.stack;
  process.exitCode = 1;
}
fs.writeFileSync(out + "/result.json", JSON.stringify(result, null, 2));
console.log(JSON.stringify(result));
