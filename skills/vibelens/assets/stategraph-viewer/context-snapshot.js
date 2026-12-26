/** Single read-only handoff contract for the native viewer and archived runs. */
import { contextSelection } from "./context-selection.js";
import { contextEvidence } from "./context-evidence.js";

export function buildContextSnapshot(options) {
  const { data, recording } = options;
  const identity = {
    project_id: data.model.project_id ?? null,
    build_id: data.manifest?.build_id ?? data.build_id ?? null,
    model_revision: data.model.revision ?? data.manifest?.model_revision ?? null,
    source_index_revision:
      recording?.context?.code_structure?.revision ??
      data.manifest?.source_index_revision ??
      data.code_structure?.revision ??
      null,
  };
  const gaps = new Set();
  const { owners, ...scope } = contextSelection(options, identity, gaps);
  if (!identity.source_index_revision && scope.graph.nodes.some((n) => n.code_role))
    gaps.add("missing_source_index");
  const events = contextEvidence(options, identity, owners, gaps);
  const snapshot = structuredClone({
    schema: "vibelens.context/v1",
    identity,
    ...scope,
    ...events,
    evidence_gaps: [...gaps],
  });
  validateContextSnapshot(snapshot);
  return snapshot;
}

/** Reject detached endpoints, unverifiable producer membership and out-of-scope facts. */
export function validateContextSnapshot(snapshot) {
  const { identity, graph, time, selection, facts } = snapshot;
  const ids = new Set(graph.nodes.map((n) => n.id)),
    edges = new Set(graph.edges.map((e) => e.id));
  if (
    snapshot.schema !== "vibelens.context/v1" ||
    !ids.size ||
    ids.size !== graph.nodes.length ||
    !selection.node_ids.every((id) => ids.has(id)) ||
    !selection.edge_ids.every((id) => edges.has(id)) ||
    graph.edges.some((e) => !ids.has(e.from) || !ids.has(e.to)) ||
    graph.paths.some((p) => p.edges.some((id) => !edges.has(id))) ||
    snapshot.source_bindings.some((s) => !ids.has(s.node)) ||
    snapshot.user_notes.some((s) => !ids.has(s.node))
  )
    throw Error("Invalid graph context");
  const runs = new Set(time.producer_run_ids);
  const included = time.window_indices && new Set(time.window_indices);
  let previous = -1;
  for (const f of facts) {
    if (
      !time.recording_id ||
      !f.id ||
      !f.run_id ||
      !runs.has(f.run_id) ||
      !Number.isInteger(time.cursor_index) ||
      (f.project_id && identity.project_id && f.project_id !== identity.project_id) ||
      f.build_id !== identity.build_id ||
      (identity.model_revision != null && f.model_revision !== identity.model_revision) ||
      !Number.isInteger(f.raw_index) ||
      f.raw_index <= previous ||
      f.raw_index > time.cursor_index ||
      (time.window
        ? f.raw_index < time.window[0] || f.raw_index > time.window[1]
        : f.raw_index !== time.cursor_index) ||
      (included && !included.has(f.raw_index)) ||
      (f.raw_index === time.cursor_index && f.id !== time.cursor_event_id)
    )
      throw Error("Fact outside selected recording");
    previous = f.raw_index;
  }
  return true;
}

const gapNames = {
  missing_frame: ["Missing state snapshot", "缺少当时的状态快照"],
  missing_entry: ["No unique call input", "未找到唯一的调用输入"],
  recording_gap: ["Recording reports missing evidence", "录制存在缺口"],
  missing_source_index: ["Source index revision unavailable", "缺少源码索引版本"],
  stale_recording: ["Recording and model differ", "录制与模型版本不一致"],
  stale_source: ["Stale source binding omitted", "已略过失效的源码位置"],
  no_matching_event: ["No matching event here", "所选时刻没有匹配事件"],
  unmatched_event: ["Excluded unrelated events", "已排除归属不符的事件"],
  unresolved_relation: ["Unresolved original relation", "缺少部分原始关系"],
  partial_paths: ["Limited path search", "路径检索范围有限"],
};

/** Quoted project data stays separate from the developer's own instructions.
 * Only the conversational summary is shortened. JSON retains the exact scope. */
export function formatContextMarkdown(snapshot, lang = "en") {
  validateContextSnapshot(snapshot);
  const zh = lang === "zh-CN",
    t = (en, cn) => (zh ? cn : en);
  const { identity, graph, time, facts, source_bindings, user_notes, evidence_gaps } = snapshot;
  const quote = (value) =>
    "`" +
    String(value)
      .replace(/[\r\n]+/g, " ")
      .replaceAll("`", "ˋ") +
    "`";
  const lines = [
    "## VibeLens · " + t("Graph context", "图上所选内容"),
    t("Build ", "构建 ") +
      quote(identity.build_id ?? "—") +
      " · " +
      t("Model ", "模型 ") +
      quote(identity.model_revision ?? "—"),
  ];
  if (time.recording_id)
    lines.push(
      t("Recording ", "录制 ") +
        quote(time.recording_id) +
        " · " +
        t("Cursor ", "当前事件 ") +
        quote(time.cursor_event_id),
    );
  function section(title, rows, describe, max = 8) {
    if (!rows.length) return;
    // Keep the cursor result visible even in a long interval.
    const excerpt = rows === facts ? rows.slice(-max) : rows.slice(0, max);
    lines.push("", "### " + title, ...excerpt.map((row) => "- " + describe(row)));
    if (rows.length > max)
      lines.push(t("More in JSON", "其余见 JSON") + " (+" + (rows.length - max) + ")");
  }
  if (time.window)
    lines.push(
      t("Timeline range ", "时间选区 ") +
        quote(time.window.join("–")) +
        " · " +
        t("Matching events ", "匹配事件 ") +
        facts.length,
    );
  section(
    t("Nodes", "节点"),
    graph.nodes,
    (n) => quote(n.id) + " · " + quote(n.label || n.source_name || n.kind || n.id),
  );
  section(
    t("Relations", "原始关系"),
    graph.edges,
    (e) => quote(e.from) + " → " + quote(e.to) + " · " + quote(e.type) + " " + quote(e.id),
  );
  section(
    t("Source", "源码"),
    source_bindings,
    (s) =>
      quote(s.node) +
      " → " +
      quote(s.path + (s.line ? ":" + s.line : "")) +
      (s.symbol ? " " + quote(s.symbol) : "") +
      (s.provenance === "capture-owner" ? t(" (capture owner)", "（采集位置）") : ""),
  );
  section(t("Recorded facts", "运行记录"), facts, (f) => {
    const values = JSON.stringify({ inputs: f.inputs, outputs: f.outputs, frame: f.frame });
    return (
      quote(f.id) +
      " " +
      quote(f.node) +
      " · " +
      quote(f.phase) +
      " " +
      quote(values.length > 420 ? values.slice(0, 419) + "…" : values)
    );
  });
  section(
    t("Outside selection", "范围外关联"),
    graph.boundaries,
    (e) => quote(e.from) + " → " + quote(e.to) + " · " + quote(e.type),
    4,
  );
  section(
    t("Personal notes", "个人标注"),
    user_notes,
    (n) => quote(n.node) + " · " + quote([n.label, n.note].filter(Boolean).join(" ")),
  );
  section(
    t("Evidence gaps", "证据缺口"),
    evidence_gaps,
    (g) => gapNames[g]?.[zh ? 1 : 0] || quote(g),
  );
  return lines.join("\n");
}
