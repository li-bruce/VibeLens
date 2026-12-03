/** Regression evidence for typed, local call and parameter layout. */
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import { performance } from "node:perf_hooks";
import { horizontalPositions } from "../skills/vibelens/assets/stategraph-viewer/band-layout.js";

const folder = process.env.BO_LAYOUT_EVIDENCE || ".validation/readability-20261203";
fs.mkdirSync(folder, { recursive: true });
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
function graphOf(nodes, edges) {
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
    boxes,
    all: new Map(nodes.map((node) => [node.id, node])),
    byId: new Map(boxes.map((box) => [box.id, box])),
    edges,
    rawEdges: edges,
    regions: [],
  };
}
const state = () => ({ algorithm: "sets", positions: {}, bands: { heights: {} } });
const options = { width: 1600, height: 700, crossAlign: false };
const report = { passed: false, checks: [] };
try {
  const nodes = [
    { id: "owner", kind: "function", label: "Resolve shared file", layer: "symbols" },
    {
      id: "input",
      kind: "data",
      label: "actor",
      parent: "owner",
      direction: "in",
      origin: "capture-field",
    },
    {
      id: "output",
      kind: "data",
      label: "allowed",
      parent: "owner",
      direction: "out",
      origin: "capture-field",
    },
    { id: "helper", kind: "function", label: "Read current grant", layer: "symbols" },
  ];
  const edges = [
    { id: "read-input", from: "input", to: "owner", type: "data", origin: "capture-field" },
    { id: "write-output", from: "owner", to: "output", type: "data", origin: "capture-field" },
    { id: "invoke-helper", from: "owner", to: "helper", type: "call" },
  ];
  const graph = graphOf(nodes, edges);
  const original = JSON.stringify(graph);
  const points = await horizontalPositions(elk, graph, state(), options);
  assert.ok(
    points.input.x < points.owner.x && points.owner.x < points.output.x,
    "Recorded input must precede the expanded owner and its recorded output",
  );
  assert.ok(
    points.owner.x < points.helper.x,
    "Calls between root units retain left-to-right reading order",
  );
  assert.equal(
    JSON.stringify(graph),
    original,
    "Layout must not mutate graph identities, fields or edges",
  );
  report.checks.push({
    case: "expanded owner retains input, call and output evidence",
    passed: true,
  });

  const { layoutOrderEdges, evidenceMemberships } = await import(
    "../skills/vibelens/assets/stategraph-viewer/layout-evidence.js"
  );
  const declaration = graphOf(
    [
      { id: "physical", kind: "function", code_role: "function" },
      { id: "parameter", kind: "data", code_role: "parameter", parent: "physical" },
      { id: "callee", kind: "function", code_role: "function" },
      { id: "mapped", kind: "function" },
    ],
    [
      { id: "parameter-edge", from: "physical", to: "parameter", type: "code-parameter" },
      {
        id: "static-call",
        from: "physical",
        to: "callee",
        type: "flow",
        code_relation: "calls",
        origin: "source-ast",
      },
      {
        id: "source-map",
        from: "physical",
        to: "mapped",
        type: "data",
        code_relation: "maps",
        origin: "source-ast",
      },
      { id: "scope", from: "physical", to: "callee", type: "code-contains" },
    ],
  );
  const ordering = layoutOrderEdges(declaration);
  assert.deepEqual(ordering.map((edge) => edge.id).sort(), ["parameter-edge", "static-call"]);
  assert.equal(ordering.find((edge) => edge.id === "parameter-edge").from, "parameter");
  assert.equal(ordering.find((edge) => edge.id === "parameter-edge").purpose, "parameter");
  const declared = await horizontalPositions(elk, declaration, state(), options);
  assert.ok(declared.parameter.x < declared.physical.x && declared.physical.x < declared.callee.x);
  const groups = evidenceMemberships(declaration.boxes, ordering);
  assert.deepEqual(groups.get("physical"), groups.get("callee"));
  assert.equal(groups.has("mapped"), false, "A source mapping must not create a call component");
  report.checks.push({
    case: "declarations, calls and mappings have distinct layout semantics",
    passed: true,
  });

  const explicit = graphOf(
    [
      { id: "first", kind: "function", network_ids: ["upload"] },
      { id: "second", kind: "function", network_ids: ["audit"] },
    ],
    [{ id: "between-groups", from: "first", to: "second", type: "call" }],
  );
  const explicitPoints = await horizontalPositions(elk, explicit, state(), options);
  assert.ok(
    explicitPoints.first.x < explicitPoints.second.x,
    "Explicit groups must retain their connecting call direction",
  );
  report.checks.push({ case: "calls between explicit groups remain directional", passed: true });

  const conceptCases = [
    { layer: "business", kind: "action", type: "flow" },
    { layer: "state", kind: "state", type: "transition" },
    { layer: "rules", kind: "decision", type: "guard" },
  ];
  for (const definition of conceptCases) {
    const conceptual = graphOf(
      [
        { id: "earlier", kind: definition.kind, layer: definition.layer, network_ids: ["z"] },
        { id: "later", kind: definition.kind, layer: definition.layer, network_ids: ["a"] },
      ],
      [{ id: "original", from: "earlier", to: "later", type: definition.type }],
    );
    const ordered = await horizontalPositions(elk, conceptual, state(), options);
    assert.ok(
      ordered.earlier.x < ordered.later.x,
      `${definition.layer} must preserve ordering across its groups`,
    );
  }
  report.checks.push({
    case: "business, state and rule groups share ordering behavior",
    passed: true,
  });

  const footprintGraph = graphOf(
    [
      { id: "wide", kind: "function" },
      { id: "following", kind: "function" },
    ],
    [{ id: "wide-call", from: "wide", to: "following", type: "call" }],
  );
  const measured = await horizontalPositions(elk, footprintGraph, state(), {
    ...options,
    footprints: new Map([["wide", { w: 460, h: 125 }]]),
  });
  assert.ok(
    measured.following.x - measured.wide.x >= 460,
    "Measured label footprint must reserve horizontal space",
  );
  report.checks.push({
    case: "measured label footprints participate without mutating boxes",
    passed: true,
  });

  const saved = state();
  saved.positions.owner = { x: -275, y: 120, pinned: true };
  saved.camera = { x: 20, y: 30, scale: 0.8 };
  const beforeSaved = JSON.stringify(saved);
  const anchored = await horizontalPositions(elk, graph, saved, { ...options, anchor: "owner" });
  assert.deepEqual(anchored.owner, saved.positions.owner);
  assert.equal(JSON.stringify(saved), beforeSaved);
  assert.deepEqual(Object.keys(anchored).sort(), nodes.map((node) => node.id).sort());
  report.checks.push({
    case: "pins, camera, expanded anchor and unique identities are unchanged",
    passed: true,
  });

  const { graphInventory } = await import(
    "../skills/vibelens/assets/stategraph-viewer/graph-inventory.js"
  );
  const { layoutGraph } = await import("../skills/vibelens/assets/stategraph-viewer/graph-core.js");
  const { layerOf } = await import("../skills/vibelens/assets/stategraph-viewer/graph-layers.js");
  const recording = JSON.parse(
    fs.readFileSync(
      "docs/review/2026-11-06-coupling-flow/concept-browser/focused-recording.json",
      "utf8",
    ),
  );
  const view = { ...recording.context, ...recording.final, events: recording.events };
  const inventory = graphInventory(view);
  const caseGraph = layoutGraph(
    view,
    new Set(inventory.all.keys()),
    new Set(),
    new Map(),
    "latest",
    "latest",
    {
      include: (node) => layerOf(node) === "symbols",
    },
  );
  const caseIdentity = JSON.stringify({ nodes: [...caseGraph.all], edges: caseGraph.edges });
  const caseStart = performance.now();
  const casePoints = await horizontalPositions(elk, caseGraph, state(), options);
  const typed = layoutOrderEdges(caseGraph);
  const captured = typed.filter(
    (edge) =>
      caseGraph.all.get(edge.from)?.origin === "capture-field" ||
      caseGraph.all.get(edge.to)?.origin === "capture-field",
  );
  assert.ok(
    captured.length > 10,
    "The real file-sharing case must exercise expanded capture fields",
  );
  for (const edge of captured)
    assert.ok(
      casePoints[edge.from].x < casePoints[edge.to].x,
      `Capture direction reversed: ${edge.id}`,
    );
  assert.equal(JSON.stringify({ nodes: [...caseGraph.all], edges: caseGraph.edges }), caseIdentity);
  const bounds = {
    width:
      Math.max(...caseGraph.boxes.map((box) => casePoints[box.id].x + box.w)) -
      Math.min(...Object.values(casePoints).map((point) => point.x)),
    height:
      Math.max(...caseGraph.boxes.map((box) => casePoints[box.id].y + box.h)) -
      Math.min(...Object.values(casePoints).map((point) => point.y)),
  };
  assert.ok(
    bounds.width / bounds.height > 1.7,
    "Expanded real groups must fill a landscape band instead of a tall column",
  );
  assert.ok(
    bounds.height < 4500,
    "Compacted ranks must not retain their obsolete ELK vertical offsets",
  );
  report.checks.push({
    case: "saved file-sharing recording, fully expanded code plane",
    nodes: caseGraph.boxes.length,
    edges: caseGraph.edges.length,
    directed: typed.length,
    captures: captured.length,
    bounds,
    milliseconds: performance.now() - caseStart,
  });

  const { selfRelationOwners } = await import(
    "../skills/vibelens/assets/stategraph-viewer/containment-semantics.js"
  );
  const { bandHierarchy } = await import(
    "../skills/vibelens/assets/stategraph-viewer/band-layout.js"
  );
  const stateGraph = layoutGraph(
    view,
    new Set(inventory.all.keys()),
    new Set(),
    new Map(),
    "latest",
    "latest",
    {
      include: (node) => layerOf(node) === "state",
    },
  );
  const statePoints = await horizontalPositions(elk, stateGraph, state(), options);
  const stateTree = bandHierarchy(stateGraph),
    selfOwners = selfRelationOwners(stateGraph);
  const glyphs = stateGraph.boxes.filter(
    (box) => !stateTree.children.has(box.id) || selfOwners.has(box.id),
  );
  for (let index = 0; index < glyphs.length; index++)
    for (const other of glyphs.slice(index + 1)) {
      const box = glyphs[index],
        a = statePoints[box.id],
        b = statePoints[other.id];
      const distance = Math.hypot(a.x + box.w / 2 - b.x - other.w / 2, a.y - b.y);
      assert.ok(distance >= 66, `State glyph centers collide: ${box.id} / ${other.id}`);
    }
  report.checks.push({
    case: "real state branches with different label widths never overlap",
    glyphs: glyphs.length,
    passed: true,
  });

  const largeNodes = [],
    largeEdges = [];
  for (let group = 0; group < 80; group++) {
    const owner = `fn:${group}`;
    largeNodes.push({ id: owner, kind: "function", source: { path: "app.py", symbol: owner } });
    for (let field = 0; field < 10; field++) {
      const id = `${owner}:value:${field}`;
      largeNodes.push({
        id,
        kind: "data",
        parent: owner,
        direction: field < 5 ? "in" : "out",
        origin: "capture-field",
      });
      largeEdges.push({
        id: `e:${id}`,
        from: field < 5 ? id : owner,
        to: field < 5 ? owner : id,
        type: "data",
        origin: "capture-field",
      });
    }
  }
  const large = graphOf(largeNodes, largeEdges),
    start = performance.now();
  const largePositions = await horizontalPositions(elk, large, state(), options);
  const milliseconds = performance.now() - start;
  assert.equal(Object.keys(largePositions).length, largeNodes.length);
  assert.ok(milliseconds < 10000, "Local ELK layout must stay bounded for 880 nodes");
  report.checks.push({
    case: "880-node local call groups",
    nodes: largeNodes.length,
    milliseconds,
  });
  report.passed = true;
} catch (error) {
  report.error = error.stack;
  throw error;
} finally {
  fs.writeFileSync(
    `${folder}/${process.env.BO_LAYOUT_RUN || "layout-evidence"}.json`,
    JSON.stringify(report, null, 2),
  );
  console.log(JSON.stringify(report, null, 2));
}
