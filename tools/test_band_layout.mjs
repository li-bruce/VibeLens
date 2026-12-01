/** Geometry regressions for horizontal, viewport-aware 2D bands. */
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import { performance } from "node:perf_hooks";
import {
  horizontalPositions,
  bandHierarchy,
  bandRegions,
  layerBands,
} from "../skills/vibelens/assets/stategraph-viewer/band-layout.js";
import {
  emptyLayout,
  edgePorts,
  compoundEdges,
  applyLayout,
} from "../skills/vibelens/assets/stategraph-viewer/layout.js";
import { ObstacleIndex } from "../skills/vibelens/assets/stategraph-viewer/routing-geometry.js";
import {
  resizeBand,
  cleanBands,
} from "../skills/vibelens/assets/stategraph-viewer/band-controls.js";
import { readLayout } from "../skills/vibelens/assets/stategraph-viewer/layout.js";
const out = process.env.BO_BAND_EVIDENCE || ".validation/band-layout";
fs.mkdirSync(out, { recursive: true });
const context = { module: { exports: {} }, console, setTimeout, clearTimeout };
context.exports = context.module.exports;
vm.createContext(context);
vm.runInContext("global=this", context);
vm.runInContext(
  fs.readFileSync("skills/vibelens/assets/stategraph-viewer/elk.bundled.js", "utf8"),
  context,
);
vm.runInContext("elk=new module.exports()", context);
const elk = {
  layout(input) {
    context.input = JSON.stringify(input);
    return vm.runInContext("elk.layout(JSON.parse(input))", context);
  },
};
function graphOf(nodes, edges = []) {
  const boxes = nodes.map((node) => ({
    id: node.id,
    node,
    type: node.kind,
    x: 0,
    y: 0,
    w: 150,
    h: 90,
  }));
  return {
    banded: true,
    boxes,
    all: new Map(nodes.map((n) => [n.id, n])),
    byId: new Map(boxes.map((b) => [b.id, b])),
    edges,
    rawEdges: edges,
    regions: [],
  };
}
const result = { passed: false, checks: [] };
try {
  const nodes = ["business", "state", "rules", "entry", "structure", "symbols", "data"].flatMap(
    (layer, k) =>
      Array.from({ length: 12 }, (_, i) => ({
        id: `${layer}:${i}`,
        kind: { business: "action", state: "state", rules: "decision" }[layer] || "function",
        code_role: { entry: "endpoint", structure: "file", symbols: "function" }[layer],
        data_role: layer === "data" ? "dataset" : undefined,
        layer,
        network_ids: ["network:" + k],
      })),
  );
  const graph = graphOf(nodes),
    state = emptyLayout();
  state.algorithm = "sets";
  const original = JSON.stringify(nodes);
  const landscape = await horizontalPositions(elk, graph, state, { width: 1600, height: 600 });
  applyLayout(graph, state, landscape);
  const presentation = { glyphs: new Set(nodes.map((n) => n.id)), regions: new Set() };
  const bands = layerBands(graph, presentation);
  assert.equal(bands.length, 7);
  bands.forEach((band, i) => {
    assert.ok(band.top <= band.y && band.bottom >= band.y + band.h);
    if (i) assert.equal(bands[i - 1].bottom, band.top);
  });
  const width =
    Math.max(...graph.boxes.map((b) => b.x + b.w)) - Math.min(...graph.boxes.map((b) => b.x));
  const height =
    Math.max(...graph.boxes.map((b) => b.y + b.h)) - Math.min(...graph.boxes.map((b) => b.y));
  assert.ok(width / height > 2, "Landscape viewport still produces a narrow column");
  assert.equal(JSON.stringify(nodes), original);
  result.checks.push({
    case: "seven separated layers and horizontal fill",
    layers: bands.length,
    aspect: width / height,
  });
  const portrait = await horizontalPositions(elk, graph, state, { width: 1000, height: 900 });
  assert.ok(
    Math.max(...Object.values(landscape).map((p) => p.x)) >
      Math.max(...Object.values(portrait).map((p) => p.x)),
  );
  result.checks.push({ case: "viewport-dependent spacing", passed: true });
  const resizing = resizeBand(graph, state.positions, bands, 1, 180, state.bands);
  assert.equal(resizing.shift, 180);
  for (const box of graph.boxes) {
    const original = state.positions[box.id],
      next = resizing.positions[box.id];
    assert.equal(next.x, original.x);
    assert.equal(
      next.y,
      original.y + (bands.slice(2).some((b) => b.id === box.node.layer) ? 180 : 0),
    );
  }
  const resizedSaved = readLayout(
    { getItem: () => JSON.stringify({ ...state, bands: resizing.bands }) },
    "test",
  );
  assert.deepEqual(resizedSaved.state.bands, resizing.bands);
  assert.deepEqual(cleanBands({ heights: { bad: -10 }, edges: { bad: Infinity } }), {
    heights: {},
    edges: {},
  });
  result.checks.push({
    case: "band resize translates lower planes and persists sizing",
    passed: true,
  });

  const fanNodes = [
    { id: "fan", kind: "action", layer: "business" },
    ...Array.from({ length: 12 }, (_, i) => ({
      id: "leaf" + i,
      kind: "action",
      layer: "business",
      parent: "fan",
    })),
  ];
  const fan = graphOf(
    fanNodes,
    Array.from({ length: 11 }, (_, i) => ({
      id: "fork" + i,
      from: "leaf0",
      to: "leaf" + (i + 1),
      type: "flow",
    })),
  );
  const fanPoints = await horizontalPositions(elk, fan, emptyLayout(), {
    width: 1600,
    height: 700,
  });
  const leaves = Object.entries(fanPoints)
    .filter(([id]) => id.startsWith("leaf") && id !== "leaf0")
    .map(([, p]) => p);
  assert.ok(
    new Set(leaves.map((p) => p.x)).size > 1,
    "Parallel branches still form one vertical column",
  );
  assert.ok(
    leaves.every((p) => p.x > fanPoints.leaf0.x),
    "Fork order inverted",
  );
  result.checks.push({
    case: "wide parallel branch ranks preserve directional dependencies",
    columns: new Set(leaves.map((p) => p.x)).size,
  });
  const nested = graphOf(
    [
      { id: "root", kind: "function", layer: "symbols" },
      ...Array.from({ length: 12 }, (_, i) => ({
        id: "arg:" + i,
        kind: "data",
        layer: "symbols",
        parent: "root",
      })),
      { id: "business", kind: "action", layer: "business" },
      { id: "mapped", kind: "function", layer: "symbols", parent: "business" },
    ],
    [{ id: "contains", from: "business", to: "mapped", type: "contains" }],
  );
  const saved = emptyLayout();
  saved.algorithm = "sets";
  saved.positions.root = { x: 240, y: 180, pinned: true };
  const next = await horizontalPositions(elk, nested, saved, {
    width: 1600,
    height: 650,
    anchor: "root",
  });
  assert.deepEqual(next.root, saved.positions.root);
  applyLayout(nested, saved, next);
  const regions = bandRegions(nested);
  nested.regions = regions;
  const root = regions.find((r) => r.id === "root");
  assert.equal(root.shape, "rect");
  assert.ok(root.w > root.h * 2);
  assert.equal(bandHierarchy(nested).parents.has("mapped"), false);
  assert.equal(compoundEdges(nested).length, 1, "Cross-layer containment was hidden");
  const anchor = saved.positions.root;
  const again = await horizontalPositions(elk, nested, saved, {
    width: 1600,
    height: 650,
    anchor: "root",
  });
  assert.deepEqual(again.root, anchor);
  result.checks.push({
    case: "horizontal children, stable anchor and cross-layer containment",
    aspect: root.w / root.h,
  });
  const ports = edgePorts(nested, { from: "root", to: "mapped", sourceRegion: true });
  assert.ok(
    Math.min(
      Math.abs(ports.start.x - root.x),
      Math.abs(ports.start.x - root.x - root.w),
      Math.abs(ports.start.y - root.y),
      Math.abs(ports.start.y - root.y - root.h),
    ) < 1e-6,
  );
  const loop = edgePorts(nested, {
    from: "root",
    to: "root",
    sourceRegion: true,
    targetRegion: true,
  });
  assert.ok(Number.isFinite(loop.start.x) && Number.isFinite(loop.end.y));
  result.checks.push({ case: "rectangle boundary ports and self-loop", passed: true });
  const obstacle = {
    key: "rectangle",
    id: "r",
    kind: "region",
    x: 100,
    y: 0,
    w: 100,
    h: 20,
    r: 80,
  };
  const index = new ObstacleIndex([obstacle]);
  const outside = { from: "a", to: "b", a: { x: 0, y: 0 }, b: { x: 200, y: 0 } };
  assert.equal(index.clear([outside.a, outside.b], outside), false);
  assert.equal(
    index.clear(
      [
        { x: 0, y: 30 },
        { x: 200, y: 30 },
      ],
      outside,
    ),
    true,
    "Rectangle incorrectly uses enclosing circle",
  );
  assert.equal(
    index.clear(
      [
        { x: 100, y: 0 },
        { x: 200, y: 0 },
      ],
      { ...outside, a: { x: 100, y: 0 } },
    ),
    true,
  );
  result.checks.push({ case: "rectangle obstacle certificates and scope exits", passed: true });
  const pinnedForest = graphOf(
    ["a", "b", "c"].flatMap((id) => [
      { id, kind: "function" },
      ...Array.from({ length: 4 }, (_, i) => ({ id: id + i, kind: "data", parent: id })),
    ]),
  );
  const pins = emptyLayout();
  pins.positions.a = { x: 300, y: 100, pinned: true };
  pins.positions.b = { x: 3200, y: 100, pinned: true };
  const pinnedPoints = await horizontalPositions(elk, pinnedForest, pins, {
    width: 1500,
    height: 600,
  });
  assert.deepEqual(pinnedPoints.a, pins.positions.a);
  assert.deepEqual(pinnedPoints.b, pins.positions.b);
  applyLayout(pinnedForest, pins, pinnedPoints);
  const pinRegions = bandRegions(pinnedForest);
  for (const id of ["a", "b"]) {
    const r = pinRegions.find((r) => r.id === id),
      p = pinnedPoints[id];
    assert.ok(
      p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h,
      "Pinned parent left its children behind",
    );
  }
  const free = pinRegions.find((r) => r.id === "c");
  for (const r of pinRegions.filter((r) => r.id !== "c"))
    assert.ok(
      free.x >= r.x + r.w ||
        free.x + free.w <= r.x ||
        free.y >= r.y + r.h ||
        free.y + free.h <= r.y,
    );
  result.checks.push({
    case: "multiple pins carry children; free groups avoid them",
    passed: true,
  });
  const large = graphOf(
    Array.from({ length: 1200 }, (_, i) => ({
      id: "n" + i,
      kind: "function",
      layer: "symbols",
      network_ids: ["m" + (i % 30)],
    })),
  );
  const start = performance.now();
  const placed = await horizontalPositions(elk, large, emptyLayout(), { width: 1600, height: 900 });
  const elapsed = performance.now() - start;
  assert.equal(Object.keys(placed).length, 1200);
  assert.ok(elapsed < 10000);
  result.checks.push({ case: "1200-node packing", elapsed_ms: elapsed });
  result.passed = true;
} catch (error) {
  result.error = error.stack;
  process.exitCode = 1;
}
fs.writeFileSync(out + "/result.json", JSON.stringify(result, null, 2));
console.log(JSON.stringify(result));
