/** Read recorded evidence only. No current view fields or final snapshots are
 * substituted for a missing event at the selected replay cursor. */
import { timeline } from "./recording.js";
import { runtimeFrame } from "./runtime-frames.js";
import { pick } from "./context-selection.js";

const eventKeys = [
  "id",
  "node",
  "phase",
  "build_id",
  "model_revision",
  "project_id",
  "run_id",
  "producer_id",
  "seq",
  "stream_id",
  "call_id",
  "parent_call_id",
  "observed_at",
  "attempt",
  "entity",
  "state_model_id",
  "revision",
  "snapshot_instance",
  "trace_id",
  "span_id",
];
const secret =
  /password|passwd|secret|token|authorization|cookie|private[_-]?key|api[_-]?key|credential/i;
function redact(value) {
  if (Array.isArray(value)) return value.map(redact);
  if (!value || typeof value !== "object") return value;
  return Object.fromEntries(
    Object.entries(value).map(([key, item]) => [
      key,
      secret.test(key) ? "[redacted]" : redact(item),
    ]),
  );
}
function callIdentity(event) {
  if (
    !event.call_id ||
    !event.producer_id ||
    !event.entity ||
    !event.attempt ||
    event.call_id === event.attempt + ":" + event.node
  )
    return;
  return JSON.stringify([
    event.project_id,
    event.build_id,
    event.model_revision,
    event.run_id,
    event.producer_id,
    event.node,
    event.entity,
    event.attempt,
    event.call_id,
    event.basis?.param_version,
  ]);
}

function timeSelection(options, items) {
  const { recording, cursor, window: range, windowIndices } = options;
  const valid = (i) => Number.isInteger(i) && i >= 0 && i < items.length;
  if (!valid(cursor)) throw Error("Choose a valid replay cursor");
  const time = {
    recording_id: recording.id,
    observer_run_id: recording.run_id ?? null,
    producer_run_ids: [],
    cursor_event_id: items[cursor].id,
    cursor_index: cursor,
    window: null,
    window_indices: null,
  };
  if (range != null) {
    if (
      !Array.isArray(range) ||
      range.length !== 2 ||
      !range.every(valid) ||
      range[0] > range[1] ||
      range[0] > cursor
    )
      throw Error("Invalid replay range");
    time.window = [range[0], Math.min(range[1], cursor)];
    if (windowIndices != null) {
      if (!Array.isArray(windowIndices) || !windowIndices.every(valid))
        throw Error("Invalid event indices");
      time.window_indices = [
        ...new Set(windowIndices.filter((i) => i >= range[0] && i <= time.window[1])),
      ].sort((a, b) => a - b);
    }
  } else if (windowIndices != null) throw Error("Choose a replay range first");
  return time;
}

export function contextEvidence(options, identity, owners, gaps) {
  const { recording, data } = options;
  const facts = [];
  if (!recording)
    return {
      facts,
      time: {
        recording_id: null,
        observer_run_id: null,
        producer_run_ids: [],
        cursor_event_id: null,
        cursor_index: null,
        window: null,
        window_indices: null,
      },
    };
  const items = timeline(recording),
    time = timeSelection(options, items);
  const [lower, upper] = time.window || [time.cursor_index, time.cursor_index];
  const selected = time.window_indices && new Set(time.window_indices);
  const context = recording.context || {};
  if (
    !recording.id ||
    !identity.build_id ||
    recording.build_id !== identity.build_id ||
    (data.manifest?.model_revision != null &&
      data.manifest.model_revision !== identity.model_revision) ||
    (data.replay?.id && data.replay.id !== recording.id) ||
    (context.manifest?.build_id && context.manifest.build_id !== identity.build_id) ||
    (context.model?.revision != null && context.model.revision !== identity.model_revision) ||
    (context.model?.project_id && context.model.project_id !== identity.project_id)
  ) {
    gaps.add("stale_recording");
    return { facts, time };
  }
  if (recording.gaps?.length || data.replay?.gaps?.length) gaps.add("recording_gap");
  const entries = new Map(),
    runs = new Set();
  // A capture may begin after a call has started. Its carried input is never
  // itself an event inside the selected interval.
  for (const prior of context.events || []) {
    if (
      !prior.id ||
      !owners.has(prior.node) ||
      prior.origin === "observer" ||
      prior.observer_internal ||
      prior.scope === "observer"
    )
      continue;
    const key = callIdentity(prior);
    if (!key) continue;
    if (prior.phase === "enter") entries.set(key, entries.has(key) ? null : prior);
    if (prior.phase === "return" || prior.phase === "error") entries.delete(key);
  }
  // Index the recorded prefix once. Looking up frames linearly for each
  // selected event makes large Timeline selections unnecessarily quadratic.
  const frames = new Map();
  const byId = new Map();
  for (const frame of recording.runtime_frames?.frames || []) {
    if (!frames.has(frame.event_id)) frames.set(frame.event_id, []);
    frames.get(frame.event_id).push(frame);
  }
  // Inspect the prefix only to pair an earlier input. Do not export other steps
  // from the prefix, including returns with a recycled call ID.
  for (let i = 1; i <= upper; i++) {
    const event = items[i];
    if (event.kind !== "probe") continue;
    byId.set(event.id, i);
    if (!owners.has(event.node)) continue;
    const inScope = i >= lower && (!selected || selected.has(i));
    if (
      event.origin === "observer" ||
      event.observer_internal === true ||
      event.scope === "observer" ||
      !event.id ||
      !event.run_id ||
      event.build_id !== identity.build_id ||
      (identity.model_revision != null && event.model_revision !== identity.model_revision) ||
      (event.project_id && identity.project_id && event.project_id !== identity.project_id)
    ) {
      if (inScope) gaps.add("unmatched_event");
      continue;
    }
    const key = callIdentity(event);
    if (key && event.phase === "enter") entries.set(key, entries.has(key) ? null : event);
    const closed = ["return", "error"].includes(event.phase);
    const entry = closed && key && entries.get(key);
    if (closed && key) entries.delete(key);
    if (!inScope) continue;
    const fact = {
      ...pick(event, eventKeys),
      raw_index: i,
      inputs: redact({ ...entry?.inputs, ...event.inputs }),
      outputs: redact(event.outputs || {}),
    };
    if (entry) fact.input_event_id = entry.id;
    else if (closed && !Object.keys(event.inputs || {}).length) gaps.add("missing_entry");
    if (Array.isArray(event.depends))
      fact.depends = event.depends
        .filter((d) => byId.get(d.event) < i)
        .map((d) => pick(d, ["event", "type"]));
    if (Number.isInteger(event.revision)) {
      const exact = runtimeFrame(
        {
          build_id: recording.build_id,
          runtime_frames: {
            schema: recording.runtime_frames?.schema,
            frames: frames.get(event.id) || [],
          },
        },
        event,
      );
      if (!exact) gaps.add("missing_frame");
      else
        fact.frame = {
          revision: exact.revision,
          states: (exact.machine.configurations || [])
            .filter(
              (c) =>
                (!event.state_model_id || event.state_model_id === c.state_model_id) &&
                (event.snapshot_instance
                  ? event.snapshot_instance === c.snapshot_instance
                  : c.attempt === event.attempt),
            )
            .map((c) => pick(c, ["phase", "state_model_id", "snapshot_instance", "attempt"])),
        };
    }
    runs.add(event.run_id);
    facts.push(fact);
  }
  if (!facts.length) gaps.add("no_matching_event");
  time.producer_run_ids = [...runs];
  return { facts, time };
}
