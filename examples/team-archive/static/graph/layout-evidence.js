/** Translate declared relations into geometry hints, without editing the graph.
 * A left-to-right constraint describes a reading direction. Its purpose keeps a
 * static call, a parameter declaration and a runtime data transfer distinct.
 */
import { layerOf } from "./graph-layers.js";
import { conceptOrderEdges } from "./concept-flow-layout.js";
import { relationType } from "./graph-core.js";

const implementationPlanes = new Set(["symbols", "entry", "structure"]);
const dependencyRelations = new Set(["code-imports", "code-dependency", "code-exports"]);

/** Include real invocation and value direction in implementation layouts.
 * Containment, source bindings and indirect projections never imply execution
 * order. A declared parameter is placed before its function solely for reading.
 */
export function layoutOrderEdges(graph) {
  const result = conceptOrderEdges(graph);
  for (const edge of graph.edges) {
    const source = graph.byId.get(edge.from)?.node,
      target = graph.byId.get(edge.to)?.node;
    if (!source || !target || edge.guide || edge.type === "indirect") continue;
    const layer = layerOf(source),
      type = relationType(edge);
    if (!implementationPlanes.has(layer) || layer !== layerOf(target)) continue;
    let purpose,
      reverse = false;
    if (["call", "code-calls", "code-handles"].includes(type)) purpose = "call";
    else if (type === "data") purpose = edge.origin === "capture-field" ? "capture" : "value";
    else if (type === "code-parameter") {
      // Scanners describe function -> parameter ownership, not data flow. The
      // type check prevents an unrelated edge from becoming an invented input.
      if (target.code_role === "parameter") reverse = true;
      else if (source.code_role !== "parameter") continue;
      purpose = "parameter";
    } else if (layer === "structure" && dependencyRelations.has(type)) purpose = "dependency";
    else continue;
    result.push({
      id: edge.id,
      from: reverse ? edge.to : edge.from,
      to: reverse ? edge.from : edge.to,
      layer,
      purpose,
    });
  }
  return result;
}

/** Local connected implementation sets supersede fallback type-only strips.
 * Explicit network/route membership still wins in layoutSets. Shared callees
 * have one vertex; the component is a temporary packing unit, not a new owner.
 */
export function evidenceMemberships(units, ordering) {
  const byId = new Map(units.map((unit) => [unit.id, unit])),
    parents = new Map(units.map((unit) => [unit.id, unit.id]));
  const find = (id) => {
    let root = id;
    while (parents.get(root) !== root) root = parents.get(root);
    while (id !== root) {
      const next = parents.get(id);
      parents.set(id, root);
      id = next;
    }
    return root;
  };
  for (const edge of ordering) {
    const source = byId.get(edge.from),
      target = byId.get(edge.to);
    if (!source || !target || !implementationPlanes.has(edge.layer)) continue;
    const a = find(source.id),
      b = find(target.id);
    if (a !== b) parents.set(a < b ? b : a, a < b ? a : b);
  }
  const components = new Map();
  for (const unit of units) {
    const root = find(unit.id);
    if (!components.has(root)) components.set(root, []);
    components.get(root).push(unit.id);
  }
  const membership = new Map();
  for (const [root, ids] of components)
    if (ids.length > 1) for (const id of ids) membership.set(id, ["relations", root]);
  return membership;
}

/** Reserve caption space before ELK. Renderers may provide exact measurements;
 * headless callers get a bounded estimate, including wide CJK glyphs. Returning
 * new sizes keeps the source boxes, hit targets and saved coordinates intact.
 */
export function layoutFootprint(box, measurements) {
  const measured = measurements?.get?.(box.id) || measurements?.[box.id];
  if (Number.isFinite(measured?.w) && Number.isFinite(measured?.h))
    return { w: Math.max(box.w, measured.w), h: Math.max(box.h, measured.h) };
  const node = box.node || {},
    label = String(node.label || node.source_name || node.source?.symbol || box.id),
    units = [...label].reduce((size, char) => size + (/[^\u0000-\u00ff]/.test(char) ? 1.8 : 1), 0);
  return { w: Math.max(box.w, Math.min(330, units * 7.2 + 24)), h: Math.max(box.h, 96) };
}
