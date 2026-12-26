/** A context handoff must be reproducible without clipboard or application access. */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { timeline } from "../skills/vibelens/assets/stategraph-viewer/recording.js";
import { graphInventory } from "../skills/vibelens/assets/stategraph-viewer/graph-inventory.js";
import {
  buildContextSnapshot as build,
  formatContextMarkdown,
  validateContextSnapshot,
} from "../skills/vibelens/assets/stategraph-viewer/context-snapshot.js";

const { view: data, recording } = JSON.parse(
  readFileSync(new URL("../docs/site/case-data/v2.json", import.meta.url)),
);
const graph = graphInventory(data);
const items = timeline(recording);
const cursor = items.findIndex((e) => e.seq === 2551);
const base = { data, graph, recording, cursor, nodeIds: ["authorize"] };
const denied = build(base);
assert.deepEqual(
  denied.facts.map((f) => f.outputs.decision),
  ["deny"],
);
assert.equal(denied.time.cursor_event_id, items[cursor].id);
assert.equal(denied.time.observer_run_id, recording.run_id);
assert.deepEqual(denied.time.producer_run_ids, [items[cursor].run_id]);
assert.notEqual(denied.time.observer_run_id, items[cursor].run_id);
assert.equal(denied.source_bindings[0].path, "app/service.py");
assert.ok(denied.source_bindings[0].line > 0);
assert.ok(!JSON.stringify(denied).includes(items.find((e) => e.seq === 2565).id));
assert.ok(!JSON.stringify(denied).includes("snippet"));
assert.ok(denied.graph.boundaries.length);
assert.match(formatContextMarkdown(denied, "zh-CN"), /app\/service.py/);
assert.match(formatContextMarkdown(denied, "en"), /deny/);
assert.equal(
  build({ ...base, cursor: items.findIndex((e) => e.seq === 2565) }).facts[0].outputs.allowed,
  true,
);
assert.deepEqual(build({ ...base, recording: null, cursor: null }).facts, []);
assert.equal(build({ ...base, cursor: 0 }).facts.length, 0);
assert.throws(() => build({ ...base, cursor: -1 }));
assert.throws(() => build({ ...base, cursor: items.length }));
assert.throws(() => build({ ...base, nodeIds: [] }));
const sourceEvent = items[cursor];
const fact = (id, phase, producer, fields) => ({
  ...sourceEvent,
  id,
  phase,
  producer_id: producer,
  seq: 90,
  call_id: "call",
  inputs: {},
  outputs: {},
  ...fields,
});
const mixed = {
  ...recording,
  events: [
    fact("enter", "enter", "one", {
      inputs: { accepted: 1, private: { accessToken: "private-text" } },
    }),
    fact("decoy", "enter", "two", { inputs: { accepted: 2 } }),
    fact("other", "return", "two", { outputs: { answer: 22 } }),
    fact("result", "return", "one", { revision: 111, outputs: { answer: 11 } }),
    fact("later", "return", "one", { outputs: { answer: 33 } }),
  ],
};
const original = JSON.stringify(mixed);
const call = build({ ...base, recording: mixed, cursor: 4 });
assert.deepEqual(
  call.facts.map((f) => f.id),
  ["result"],
);
assert.equal(call.facts[0].input_event_id, "enter");
assert.equal(call.facts[0].inputs.accepted, 1);
assert.ok(call.evidence_gaps.some((g) => g.includes("frame")));
assert.ok(!JSON.stringify(call).includes("private-text"));
const range = build({
  ...base,
  recording: mixed,
  cursor: 4,
  window: [1, 5],
  windowIndices: [1, 3, 4, 5],
});
assert.deepEqual(
  range.facts.map((f) => f.id),
  ["enter", "other", "result"],
);
assert.deepEqual(range.time.window_indices, [1, 3, 4]);
assert.equal(range.facts[1].inputs.accepted, 2);
assert.equal(JSON.stringify(mixed), original);
assert.throws(() =>
  validateContextSnapshot({ ...range, facts: [{ ...call.facts[0], raw_index: 5 }] }),
);
for (const change of [
  { build_id: "old" },
  { model_revision: "old" },
  { project_id: "other" },
  { origin: "observer" },
]) {
  const stale = build({
    ...base,
    recording: { ...mixed, events: [{ ...mixed.events[0], ...change }] },
    cursor: 1,
  });
  assert.equal(stale.facts.length, 0);
  assert.ok(stale.evidence_gaps.length > 0);
}
const replaced = build({ ...base, data: { ...data, binding_status: { status: "stale" } } });
assert.equal(replaced.source_bindings.length, 0);
assert.ok(replaced.evidence_gaps.length);
const nodes = [
  { id: "a", kind: "action", label: "Request" },
  { id: "b", parent: "a", kind: "action", label: "Rule" },
  { id: "c", kind: "call", source: { path: "src/guard.ts", symbol: "guard", line: 7 } },
  { id: "ref", referenceOf: "c", kind: "call" },
  { id: "field", parent: "c", event_node: "c", field: "total", direction: "out" },
];
const edges = [
  { id: "ab", from: "a", to: "b", type: "flow" },
  { id: "bc", from: "b", to: "c", type: "maps" },
];
const local = { data, graph: { all: new Map(nodes.map((n) => [n.id, n])), rawEdges: edges } };
const child = build({ ...local, nodeIds: ["a"], includeDescendants: true });
assert.deepEqual(
  child.graph.nodes.map((n) => n.id),
  ["a", "b"],
);
assert.equal(child.graph.boundaries[0].id, "bc");
const virtual = build({
  ...local,
  edge: {
    id: "display",
    from: "a",
    to: "c",
    members: [
      { id: "path", witness: { nodes: ["a", "b", "c"], edges: ["ab", "bc"], directions: [1, 1] } },
    ],
  },
});
assert.equal(virtual.graph.paths.length, 1);
assert.deepEqual(
  virtual.graph.edges.map((e) => e.id),
  ["ab", "bc"],
);
const folded = build({ ...local, edge: { id: "ab", from: "a", to: "c", members: [edges[1]] } });
assert.deepEqual(folded.selection.edge_ids, ["bc"]);
assert.deepEqual(
  folded.graph.nodes.map((n) => n.id),
  ["b", "c"],
);
const named = build({
  ...local,
  nodeIds: ["ref"],
  preferences: { annotations: { c: { label: "My function", note: "verify" } } },
});
assert.equal(named.graph.nodes[0].id, "c");
assert.equal(named.user_notes[0].note, "verify");
assert.equal(named.source_bindings[0].symbol, "guard");
assert.equal(
  build({ ...local, nodeIds: ["field"] }).source_bindings[0].provenance,
  "capture-owner",
);
const independentClocks = {
  ...mixed,
  events: [
    { ...mixed.events[0], stream_id: "one", seq: 100 },
    { ...mixed.events[1], stream_id: "two", seq: 1 },
  ],
};
assert.equal(build({ ...base, recording: independentClocks, cursor: 1 }).facts[0].id, "enter");
const partial = {
  ...mixed,
  events: [mixed.events[3]],
  context: { ...mixed.context, events: [mixed.events[0]] },
};
assert.equal(build({ ...base, recording: partial, cursor: 1 }).facts[0].input_event_id, "enter");
const wrongReceipt = build({ ...base, data: { ...data, replay: { id: "different" } } });
assert.deepEqual(wrongReceipt.facts, []);
assert.ok(wrongReceipt.evidence_gaps.includes("stale_recording"));
const empty = build({ ...base, recording: mixed, cursor: 3, window: [1, 4], windowIndices: [] });
assert.deepEqual(empty.facts, []);
assert.throws(() => build({ ...base, recording: mixed, cursor: 1, window: [2, 3] }));
const staleCode = build({
  ...local,
  nodeIds: ["c"],
  graph: { ...local.graph, all: new Map([["c", { ...nodes[2], code_role: "symbol" }]]) },
  data: {
    ...data,
    manifest: { ...data.manifest, source_index_revision: "old" },
    code_structure: { revision: "new" },
  },
});
assert.deepEqual(staleCode.source_bindings, []);
assert.ok(staleCode.evidence_gaps.includes("stale_source"));
console.log(
  "PASS: recorded denial and later grant, source identities, time bounds, call pairing, gaps, projections, notes and redaction.",
);
