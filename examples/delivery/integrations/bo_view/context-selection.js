/** Resolve the focused slice from the pre-fold inventory used by both renderers.
 * A projected path is evidence for navigation, never a new source assertion. */
import { originalRelations } from "./edge-identities.js";
import { apiObservationIds } from "./api-observation.js";
import { conceptActivityIds } from "./concept-observation.js";
import { sourceBinding } from "./graph-core.js";

export const pick = (row, keys) =>
  Object.fromEntries(keys.filter((k) => row?.[k] !== undefined).map((k) => [k, row[k]]));
const nodeKeys = [
  "id",
  "label",
  "authored_label",
  "source_name",
  "kind",
  "layer",
  "origin",
  "parent",
  "code_role",
  "concept_kind",
  "concept_id",
  "state_model_id",
  "data_role",
  "field",
  "field_path",
  "direction",
  "event_node",
];
const relationKeys = [
  "id",
  "from",
  "to",
  "type",
  "label",
  "origin",
  "code_relation",
  "data_relation",
  "event",
  "negated",
  "evidence_kind",
];
function sourceFor(data, all, node, identity, gaps) {
  if (data.stage === "design") return;
  const bindings = data.manifest?.bindings || {};
  const binding = data.manifest?.bindings && sourceBinding(data, all, node.id);
  const owner = node.event_node || node.parent;
  const source =
    binding || node.source || (node.field && (bindings[owner] || all.get(owner)?.source));
  if (!source?.path) return;
  const digest = data.manifest?.files?.[source.path];
  const index = data.code_structure;
  const stale =
    (data.binding_status?.status && data.binding_status.status !== "current") ||
    (source.file_sha256 && typeof digest === "string" && source.file_sha256 !== digest) ||
    (source.build_id && source.build_id !== identity.build_id) ||
    (node.code_role && index?.revision && identity.source_index_revision !== index.revision);
  if (stale) {
    gaps.add("stale_source");
    return;
  }
  const ref = {
    node: node.id,
    ...pick(source, ["path", "symbol", "line", "end_line", "file_sha256", "provenance"]),
  };
  if (node.field && !bindings[node.id]) {
    ref.provenance = "capture-owner";
    ref.owner = owner;
  } else if (source.selection) {
    ref.selection = pick(source.selection, ["line", "column", "end_line", "end_column", "symbol"]);
  }
  return ref;
}

/** Map symbols to their explicit observation owners in a single walk. Unqualified
 * HTTP routes cannot acquire events merely because they share a handler. */
function mappedOwners(all, edges, selected) {
  const bindings = new Map();
  for (const edge of edges) {
    if (edge.code_relation !== "maps") continue;
    if (!bindings.has(edge.to)) bindings.set(edge.to, []);
    bindings.get(edge.to).push(edge.from);
  }
  const result = new Set(),
    todo = [...selected],
    seen = new Set();
  for (let i = 0; i < todo.length; i++) {
    const id = todo[i];
    if (seen.has(id)) continue;
    seen.add(id);
    const node = all.get(id);
    if (!node) continue;
    result.add(node.event_node || node.referenceOf || id);
    for (const source of [...apiObservationIds(node), ...conceptActivityIds(node)])
      result.add(source);
    if (node.code_role === "endpoint") continue;
    if (node.code_role === "reference") todo.push(node.declaration_id);
    if (node.code_role === "parameter") todo.push(node.parent);
    todo.push(...(bindings.get(id) || []));
  }
  return result;
}

export function contextSelection(
  { data, graph, nodeIds = [], edge, preferences, includeDescendants = false },
  identity,
  gaps,
) {
  const { all, rawEdges } = graph;
  const ids = new Set(),
    edgeIds = new Set(),
    paths = [];
  const select = (id) => {
    const real = all.get(id)?.referenceOf || id;
    if (!all.has(real)) throw Error("Unknown graph selection");
    ids.add(real);
  };
  for (const id of nodeIds) select(id);
  const relations = new Map();
  for (const raw of rawEdges) for (const e of originalRelations(raw)) relations.set(e.id, e);
  if (edge) {
    for (const member of originalRelations(edge)) {
      const witness = member.witness;
      if (witness) paths.push(pick(witness, ["id", "nodes", "edges", "directions", "types"]));
      for (const id of witness?.edges || [member.id]) {
        const actual = relations.get(id);
        if (!actual) {
          gaps.add("unresolved_relation");
          continue;
        }
        edgeIds.add(id);
        select(actual.from);
        select(actual.to);
      }
    }
    if (edge.witnesses_complete === false || edge.search_complete === false)
      gaps.add("partial_paths");
    if (!edgeIds.size) throw Error("Cannot resolve original graph relations");
  }
  if (!ids.size) throw Error("Choose a node or relation");
  const selection = {
    node_ids: [...ids],
    edge_ids: [...edgeIds],
    include_descendants: includeDescendants,
  };
  if (includeDescendants) {
    const children = new Map();
    for (const n of all.values()) {
      if (!n.parent || n.referenceOf) continue;
      if (!children.has(n.parent)) children.set(n.parent, []);
      children.get(n.parent).push(n.id);
    }
    // Set iteration visits additions once, including nested and cyclic declarations.
    for (const id of ids) for (const child of children.get(id) || []) ids.add(child);
  }
  const nodes = [],
    edges = [],
    boundaries = [],
    source_bindings = [],
    user_notes = [];
  for (const id of ids) {
    const n = all.get(id);
    nodes.push(pick(n, nodeKeys));
    const source = sourceFor(data, all, n, identity, gaps);
    if (source) source_bindings.push(source);
    const note = preferences?.annotations?.[id];
    if (note && (note.label || note.note || note.core))
      user_notes.push({ node: id, ...pick(note, ["label", "note", "core"]) });
  }
  for (const e of relations.values()) {
    const from = ids.has(e.from),
      to = ids.has(e.to);
    if (from && to) {
      if (!edge || edgeIds.has(e.id) || includeDescendants) edges.push(pick(e, relationKeys));
    } else if (from || to) {
      const external = from ? e.to : e.from;
      boundaries.push({
        ...pick(e, relationKeys),
        external,
        label_external: all.get(external)?.label || external,
      });
    }
  }
  return {
    selection,
    graph: { nodes, edges, boundaries, paths },
    source_bindings,
    user_notes,
    owners: mappedOwners(all, rawEdges, ids),
  };
}
