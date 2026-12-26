import { machineFor, sameStateModel } from "./model-networks.js";
import { t as boTranslate } from "./i18n.js";
import { observedDataTransfer } from "./data-layer.js";
import { originalRelations } from "./edge-identities.js";
// Read-only replay. This module has no business-command endpoint.
import { applyRuntimeFrame } from "./runtime-frames.js";
import { parentEvent, spanLinkEvents } from "./trace-evidence.js";
import { apiObservationIds, observesNode } from "./api-observation.js";
const copy = (value) => structuredClone(value);
const millis = (value) => (Number.isFinite(Date.parse(value)) ? Date.parse(value) : 0);
/** Build the replay sequence from recorded events and its start/end boundaries. */
export function timeline(recording) {
  const items = [
    ...recording.events.map((e) => ({ ...e, kind: "probe" })),
    ...recording.commands.map((e) => ({ ...e, kind: "command" })),
  ].sort((a, b) =>
    a.stream_id && a.stream_id === b.stream_id
      ? a.seq - b.seq
      : // Independent collectors do not share a sequence counter. Stable sorting
        // retains the recorded order when their wall clocks tie.
        millis(a.observed_at) - millis(b.observed_at),
  );
  return [
    { kind: "start", id: "start", observed_at: recording.started_at },
    ...items,
    ...(recording.status !== "recording"
      ? [{ kind: "end", id: "end", observed_at: recording.ended_at }]
      : []),
  ];
}
/** Reconstruct the selected recorded step without executing application commands. */
export function frame(recording, index, items = timeline(recording)) {
  index = Math.max(0, Math.min(items.length - 1, index));
  const item = items[index],
    view = copy(recording.context),
    known = items.slice(0, index + 1).filter((e) => e.kind === "probe");
  view.events.push(...known);
  view.historical = true;
  view.replay = { id: recording.id, index, event: item, gaps: recording.gaps };
  view.binding_status = { status: "current", scope: "recorded sources" };
  view.busy = false;
  if (item.kind === "end") {
    Object.assign(view, copy(recording.final));
    view.binding_status = { status: "current", scope: "recorded sources" };
    view.historical = true;
    return view;
  }
  if (!known.length) return view;
  const last = known.at(-1),
    parent = machineFor(view.model, last.node).execution?.parent;
  if (applyRuntimeFrame(recording, last, view)) return view;
  // Registry snapshots are instance-qualified. An old attempt-only journal
  // cannot prove a historical state for any one of these models.
  if (view.model.machines) {
    view.machine = { current: null, configurations: [], journal: [] };
    view.authority.state = null;
    view.replay.gaps = [
      ...(view.replay.gaps || []),
      boTranslate("No runtime snapshot recorded for this step; state has not been inferred."),
    ];
    return view;
  }
  view.authority.parameters.attempt = last.attempt;
  view.authority.parameters.param_version = last.basis?.param_version;
  view.authority.basis = copy(last.basis || {});
  for (const [key, binding] of Object.entries(view.model.presentation?.replay_parameters || {})) {
    const actual = known
      .filter(
        (e) =>
          e.node === binding.node &&
          e.attempt === last.attempt &&
          Object.hasOwn(e[binding.direction === "in" ? "inputs" : "outputs"] || {}, binding.field),
      )
      .at(-1);
    if (actual && Object.hasOwn(view.authority.parameters, key))
      view.authority.parameters[key] = copy(
        actual[binding.direction === "in" ? "inputs" : "outputs"][binding.field],
      );
  }
  // Only a matching probe revision proves an internal configuration.
  const configurations = new Map((view.machine.configurations || []).map((c) => [c.attempt, c]));
  const finalConfigs = new Map(
    (recording.final.machine.configurations || []).map((c) => [c.attempt, c]),
  );
  for (const e of known) {
    if (e.node !== parent || !Number.isInteger(e.outputs?.revision)) continue;
    const original = finalConfigs.get(e.attempt),
      entry = original?.journal?.find((j) => j.seq === e.outputs.revision);
    if (!entry) continue;
    configurations.set(e.attempt, {
      attempt: e.attempt,
      param_version: e.basis?.param_version,
      ...copy(entry.after),
      phase: e.outputs.phase ?? entry.phase ?? null,
      revision: entry.seq,
      journal: copy(original.journal.filter((j) => j.seq <= entry.seq)),
      qualification: {},
      source_status: "current",
      run_build_id: recording.build_id,
    });
  }
  view.machine.configurations = [...configurations.values()];
  const configuration = configurations.get(last.attempt);
  const capacities = Object.values(configuration?.resources || {}).map((r) => r.capacity);
  if (capacities.length === 1) view.authority.parameters.capacity = capacities[0];
  view.machine.current = configuration?.phase ?? null;
  view.authority.state = view.machine.current;
  const boundary = millis(item.observed_at) / 1000;
  // Wall-clock journals are usable only up to the captured event and revision.
  // Logical/simulated clocks are not silently compared to browser time.
  view.machine.journal = (recording.final.machine.journal || []).filter(
    (j) =>
      j.clock > 1e9 &&
      j.clock <= boundary &&
      configurations.has(j.attempt) &&
      j.activity_revision != null &&
      j.activity_revision <= configurations.get(j.attempt).revision,
  );
  const phase = view.machine.journal.filter((j) => j.attempt === last.attempt).at(-1);
  if (phase) {
    view.machine.current = phase.target;
    view.authority.state = phase.target;
    if (configuration) configuration.phase = phase.target;
  }
  return view;
}
export function eventLabel(item, model) {
  if (item.kind === "start") return boTranslate("Recording started \u00B7 initial state");
  if (item.kind === "end") return boTranslate("Recording stopped \u00B7 last recorded state");
  const label = model.nodes.find((n) => n.id === item.node)?.label || item.node || item.action;
  if (model.presentation?.name_mode === "source")
    return `${label} · ${item.kind === "command" ? item.status : item.phase}`;
  if (item.kind === "command")
    return boTranslate(
      "Operation {0} \u00B7 {1} \u00B7 {2}",
      item.action,
      item.status === "error" ? boTranslate("Failed") : boTranslate("Returned"),
      label,
    );
  const phases = {
    enter: boTranslate("Started"),
    return: boTranslate("Returned result"),
    decision: boTranslate("Decision completed"),
    change: boTranslate("State changed"),
    wait: boTranslate("Wait"),
    error: boTranslate("Failed"),
    commit: boTranslate("Write committed"),
    read: boTranslate("Parameter read"),
  };
  return `${label} · ${phases[item.phase] || item.phase}`;
}
/** Find visible transfers supported by recorded calls or dependencies. */
export function transferEdges(event, events, edges, all, configuration = null) {
  if (!event || event.kind === "command" || !event.node) return [];
  const actualDependencies = [
    ...(event.depends || []),
    ...spanLinkEvents(event, events).map((link) => ({
      event: link.event.id,
      type: link.type,
    })),
  ];
  const dependencies = new Set(actualDependencies.map((d) => d.event));
  const prior = events.filter((e) => dependencies.has(e.id));
  const parent = parentEvent(event, events);
  if (parent) prior.push(parent);
  const canonical = (id) => all.get(id)?.referenceOf || all.get(id)?.event_node || id;
  const activityFrame = Number.isInteger(event.outputs?.revision)
    ? configuration?.journal?.find((j) => j.seq === event.outputs.revision)
    : null;
  return edges
    .filter(
      (edge) =>
        !edge.derived &&
        edge.type !== "shared" &&
        originalRelations(edge).some((member) => {
          if (member.mapping_role === "equivalent") return false;
          if (member.mapping_role === "http-observation")
            return (
              event.node === member.from &&
              apiObservationIds(all.get(member.to)).includes(event.node)
            );
          if (observedDataTransfer(member, event, all)) return true;
          const source = canonical(member.from),
            target = canonical(member.to);
          const transition = configuration?.state_transition;
          if (edge.type === "transition" && transition?.evidence_id === event.id)
            return (
              sameStateModel(all.get(source) || {}, transition) &&
              all.get(source)?.value === transition.source &&
              all.get(target)?.value === transition.target &&
              edge.event === transition.event
            );
          if (
            activityFrame?.event === "start" &&
            edge.type === "resource" &&
            target === activityFrame.activity
          )
            return activityFrame.after.resources?.[source]?.holders?.includes(target);
          if (
            activityFrame?.activity === target &&
            edge.type === "resource" &&
            activityFrame.before?.resources?.[source]?.holders?.includes(target)
          )
            return !activityFrame.after.resources?.[source]?.holders?.includes(target);
          if (
            activityFrame?.activity &&
            edge.type === "join" &&
            source === activityFrame.activity &&
            activityFrame.before?.activities[source] !== activityFrame.after.activities[source]
          )
            return ["succeeded", "failed", "rejected"].includes(
              activityFrame.after.activities[source],
            );
          if (member.origin === "capture-field")
            return (
              event.node === canonical(member.from) &&
              event.node === canonical(member.to) &&
              (all.get(member.from)?.field
                ? Object.hasOwn(event.inputs || {}, all.get(member.from).field)
                : Object.hasOwn(event.outputs || {}, all.get(member.to)?.field))
            );
          if (
            ["call", "flow"].includes(edge.type) &&
            observesNode(all.get(target) || { id: target }, event.node) &&
            parent &&
            observesNode(all.get(source) || { id: source }, parent.node)
          )
            return true;
          return (
            !["python-ast", "source-ast"].includes(member.origin) &&
            observesNode(all.get(target) || { id: target }, event.node) &&
            prior.some(
              (e) =>
                observesNode(all.get(source) || { id: source }, e.node) &&
                actualDependencies.some(
                  (d) =>
                    d.event === e.id &&
                    (d.type === member.type ||
                      (member.type === "flow" && ["control", "trigger"].includes(d.type)) ||
                      witnessedRuleInput(member, e, event, d, all)),
                ),
            )
          );
        }),
    )
    .map((e) => e.id);
}
/** A Boolean rule consumes child results; its graph edge describes the logic.
 * Only an explicit dependency in the same evaluation witnesses that transfer.
 * The root-to-business requirement is deliberately excluded.
 */
function witnessedRuleInput(member, source, target, dependency, all) {
  return (
    member.origin === "policy-definition" &&
    member.type === "guard" &&
    dependency.type === "data" &&
    ["all", "any", "not"].includes(all.get(member.to)?.operator) &&
    Boolean(source.inputs?.bo_check) &&
    Boolean(source.inputs?.bo_basis) &&
    source.inputs.bo_check === target.inputs?.bo_check &&
    source.inputs.bo_basis === target.inputs?.bo_basis
  );
}
export async function recordingRequest(path, body) {
  const response = await fetch(
    "/api/recordings" + path,
    body === undefined
      ? { cache: "no-store" }
      : {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        },
  );
  const value = await response.json();
  if (!response.ok)
    throw Error(value.message || value.error || boTranslate("Recording request failed"));
  return value;
}
