/** Actual ELK/packing regressions. Synthetic topology is not runtime evidence. */
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import { performance } from "node:perf_hooks";
import {
  layoutSets,
  setLayoutUnits,
  setAlgorithms,
  setEnvelopes,
} from "../skills/vibelens/assets/stategraph-viewer/set-layout.js";
import {
  calculateLayout,
  applyLayout,
  emptyLayout,
  placeIncremental,
} from "../skills/vibelens/assets/stategraph-viewer/layout.js";
import { planarSeeds } from "../skills/vibelens/assets/stategraph-viewer/spatial-model.js";
import { solveSpatial } from "../skills/vibelens/assets/stategraph-viewer/spatial-layout.js";

const out = process.env.BO_SET_LAYOUT_EVIDENCE || ".validation/set-layout";
fs.mkdirSync(out, { recursive: true });
const sandbox = { module: { exports: {} }, console, setTimeout, clearTimeout };
sandbox.exports = sandbox.module.exports;
vm.createContext(sandbox);
vm.runInContext("global = this;", sandbox);
vm.runInContext(
  fs.readFileSync("skills/vibelens/assets/stategraph-viewer/elk.bundled.js", "utf8"),
  sandbox,
);
vm.runInContext("elk = new module.exports();", sandbox);
const elk = {
  layout(input) {
    sandbox.inputJson = JSON.stringify(input);
    return vm.runInContext("elk.layout(JSON.parse(inputJson))", sandbox);
  },
};
const result = { passed: false, checks: [] };
const units = Array.from({ length: 24 }, (_, i) => ({
  id: "unit:" + i,
  type: "action",
  layer: "business",
  radius: 55 + (i % 3) * 5,
  node: { kind: "action", layer: "business", network_ids: [i < 12 ? "sharing" : "announcements"] },
}));
const edges = units.flatMap((unit, i) =>
  i % 12 < 11 ? [{ from: unit.id, to: units[i + 1].id, layer: "business" }] : [],
);
const byId = (positions) => new Map(positions.map((point) => [point.id, point]));
function separated(positions, members) {
  const points = byId(positions);
  for (let i = 0; i < members.length; i++)
    for (let j = i + 1; j < members.length; j++) {
      const a = points.get(members[i].id),
        b = points.get(members[j].id);
      assert.ok(
        Math.hypot(a.x - b.x, a.y - b.y) >= members[i].radius + members[j].radius - 0.01,
        `${members[i].id}/${members[j].id} overlap`,
      );
    }
}
try {
  const original = JSON.stringify({ units, edges });
  const shared = { ...units[0], id: "shared", node: { network_ids: ["sharing", "announcements"] } };
  const groups = layoutSets([...units, shared]);
  assert.equal(groups.length, 3);
  assert.equal(
    groups.flatMap((group) => group.members).filter((unit) => unit.id === "shared").length,
    1,
  );
  assert.equal(
    layoutSets([{ ...shared, node: { network_ids: ["announcements", "sharing"] } }])[0].id,
    layoutSets([shared])[0].id,
  );
  result.checks.push({ case: "shared membership", uniqueIdentity: true, orderIndependent: true });
  for (const algorithm of setAlgorithms) {
    const start = performance.now();
    const positions = await setLayoutUnits(elk, units, edges, edges, new Map(), algorithm);
    const repeated = await setLayoutUnits(
      elk,
      [...units].reverse(),
      edges,
      edges,
      new Map(),
      algorithm,
    );
    assert.deepEqual(
      [...positions].sort((a, b) => a.id.localeCompare(b.id)),
      [...repeated].sort((a, b) => a.id.localeCompare(b.id)),
    );
    assert.equal(positions.length, units.length);
    separated(positions, units);
    const points = byId(positions),
      sharing = units.slice(0, 12).map((unit) => points.get(unit.id));
    if (algorithm === "sets")
      for (const edge of edges) assert.ok(points.get(edge.from).x < points.get(edge.to).x);
    if (algorithm === "sets-align")
      assert.ok(
        Math.max(...sharing.map((p) => p.y)) - Math.min(...sharing.map((p) => p.y)) < 0.001,
      );
    if (algorithm === "sets-circle") {
      const center = {
        x: sharing.reduce((s, p) => s + p.x, 0) / 12,
        y: sharing.reduce((s, p) => s + p.y, 0) / 12,
      };
      const radii = sharing.map((p) => Math.hypot(p.x - center.x, p.y - center.y));
      assert.ok(Math.max(...radii) - Math.min(...radii) < 0.001);
    }
    result.checks.push({
      case: algorithm,
      nodes: positions.length,
      elapsed_ms: performance.now() - start,
      positions,
    });
  }
  assert.equal(JSON.stringify({ units, edges }), original);
  const cycle = [...edges, { from: "unit:11", to: "unit:0", layer: "business" }];
  const cyclic = await setLayoutUnits(elk, units, cycle, cycle, new Map());
  separated(cyclic, units);
  result.checks.push({ case: "cycle and disconnected forest", finite: true, modelUnchanged: true });
  await assert.rejects(
    () => setLayoutUnits(elk, [units[0], units[0]], [], [], new Map()),
    /unique/,
  );
  await assert.rejects(
    () => setLayoutUnits(elk, [{ ...units[0], radius: NaN }], [], [], new Map()),
    /finite/,
  );
  assert.deepEqual(await setLayoutUnits(elk, [], [], [], new Map()), []);
  result.checks.push({ case: "empty and invalid input", strict: true });
  const nodes = [
    { id: "parent", kind: "action", layer: "business", label: "Sharing", network_ids: ["sharing"] },
    ...units
      .slice(0, 5)
      .map((unit) => ({ id: unit.id, ...unit.node, label: unit.id, parent: "parent" })),
    ...units.slice(12, 16).map((unit) => ({ id: unit.id, ...unit.node, label: unit.id })),
  ];
  const boxes = nodes.map((node) => ({
    id: node.id,
    node,
    type: node.kind,
    x: 0,
    y: 0,
    w: 150,
    h: 80,
  }));
  const graph = {
    boxes,
    all: new Map(nodes.map((n) => [n.id, n])),
    byId: new Map(boxes.map((b) => [b.id, b])),
    edges: edges
      .filter((e) => nodes.some((n) => n.id === e.from) && nodes.some((n) => n.id === e.to))
      .map((e, i) => ({ ...e, id: "flow:" + i, type: "flow" })),
  };
  const state = emptyLayout();
  state.expanded = ["parent"];
  placeIncremental(graph, state);
  const identities = JSON.stringify({ nodes, edges: graph.edges });
  const positions = await calculateLayout(elk, graph, state, "sets");
  applyLayout(graph, state, positions);
  const pin = { ...state.positions["unit:1"], pinned: true };
  state.positions["unit:1"] = pin;
  const pinned = await calculateLayout(elk, graph, state, "sets-circle");
  assert.deepEqual(pinned["unit:1"], pin);
  assert.equal(JSON.stringify({ nodes, edges: graph.edges }), identities);
  assert.equal(Object.keys(pinned).length, nodes.length);
  const planar = planarSeeds(graph, pinned);
  const spatial = solveSpatial({
    nodes: boxes.map((b) => ({ id: b.id, type: b.type, layer: "business", parent: b.node.parent })),
    edges: graph.edges,
    layers: [{ id: "business" }],
    gap: 260,
    planar,
  });
  for (const node of nodes) {
    assert.equal(spatial[node.id].x, planar[node.id].x);
    assert.equal(spatial[node.id].z, planar[node.id].z);
  }
  result.checks.push({
    case: "expanded containment, pin and shared 3D seeds",
    sameIds: true,
    pinsExact: true,
  });
  // A filtered intermediate parent must not turn one subtree into two sets.
  const hidden = { id: "hidden-parent", parent: "parent", kind: "action" };
  const child = { id: "filtered-child", parent: hidden.id, kind: "action", layer: "business" };
  const root = { id: "root-peer", kind: "action", layer: "business", network_ids: ["sharing"] };
  const visibleNodes = [nodes[0], root, child];
  const visibleBoxes = visibleNodes.map((node, i) => ({
    id: node.id,
    node,
    type: node.kind,
    x: i * 200,
    y: 50,
    w: 100,
    h: 90,
  }));
  const envelopeGraph = {
    boxes: visibleBoxes,
    all: new Map([...visibleNodes, hidden].map((node) => [node.id, node])),
    regions: [{ id: "parent", x: 0, y: 0, w: 180, h: 150 }],
  };
  const shown = { glyphs: new Set([root.id, child.id]), regions: new Set(["parent"]) };
  const envelopes = setEnvelopes(envelopeGraph, shown);
  assert.equal(envelopes.length, 1);
  assert.deepEqual(envelopes[0].ids, ["parent", root.id]);
  visibleBoxes[1].x += 200;
  const moved = setEnvelopes(envelopeGraph, shown)[0];
  assert.equal(moved.w - envelopes[0].w, 200);
  assert.equal(moved.x, envelopes[0].x);
  result.checks.push({ case: "filtered containment and moving envelopes", noDuplicateChild: true });
  const large = Array.from({ length: 1500 }, (_, i) => ({
    id: "n" + i,
    layer: ["symbols", "entry", "data"][i % 3],
    type: "function",
    radius: 50,
    node: { network_ids: ["module" + (i % 30)] },
  }));
  const started = performance.now();
  const positionsLarge = await setLayoutUnits(elk, large, [], [], new Map(), "sets");
  separated(positionsLarge, large);
  const elapsed = performance.now() - started;
  assert.ok(elapsed < 10000, "1500-unit grouping exceeds the regression budget");
  result.checks.push({
    case: "1500-unit set solver",
    elapsed_ms: elapsed,
    unique: new Set(positionsLarge.map((p) => p.id)).size,
  });
  const fullNodes = large.slice(0, 600).map((unit) => ({
    id: unit.id,
    kind: "function",
    layer: unit.layer,
    network_ids: unit.node.network_ids,
  }));
  const fullBoxes = fullNodes.map((node) => ({
    id: node.id,
    node,
    type: node.kind,
    x: 0,
    y: 0,
    w: 150,
    h: 80,
  }));
  const fullGraph = {
    boxes: fullBoxes,
    all: new Map(fullNodes.map((n) => [n.id, n])),
    byId: new Map(fullBoxes.map((b) => [b.id, b])),
    edges: [],
  };
  const fullStarted = performance.now();
  const fullPositions = await calculateLayout(elk, fullGraph, emptyLayout(), "sets");
  const fullElapsed = performance.now() - fullStarted;
  assert.equal(Object.keys(fullPositions).length, 600);
  assert.ok(fullElapsed < 10000, "Full layout pipeline exceeds the regression budget");
  result.checks.push({
    case: "600-node full layout pipeline",
    elapsed_ms: fullElapsed,
    unique: 600,
  });
  result.passed = true;
} catch (error) {
  result.error = String(error.stack);
  process.exitCode = 1;
}
fs.writeFileSync(out + "/result.json", JSON.stringify(result, null, 2));
console.log(
  JSON.stringify({ ...result, checks: result.checks.map(({ positions, ...rest }) => rest) }),
);
