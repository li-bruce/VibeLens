/** The same local preview serves both renderers. It owns no business or network API. */
import { buildContextSnapshot, formatContextMarkdown } from "./context-snapshot.js";
import { locale, t } from "./i18n.js";

/**
 * A source-time selection can skip deliveries between its first and last events.
 * Keep exact Timeline ordinals (including the initial frame at index zero).
 * Reopening a saved loop can restore IDs even when the drag box is no longer visible.
 */
export function selectedContextIndices({ recording, cursor, items, timeline, selection }) {
  if (!recording) return null;
  let indices;
  if (timeline.index?.recording.id === recording.id && timeline.range) {
    const [start, end] = timeline.range;
    indices = timeline.points
      .filter(({ time }) => time >= start && time <= end)
      .map(({ raw }) => raw);
  } else if (selection?.loop) {
    const from = items.findIndex((item) => item.id === selection.from);
    const to = items.findIndex((item) => item.id === selection.to);
    if (from < 0 || to < 0) return [];
    const included = selection.included && new Set(selection.included);
    const skipped = new Set(selection.skipped);
    indices = [];
    for (let i = Math.min(from, to); i <= Math.max(from, to); i++) {
      const id = items[i].id;
      if (!skipped.has(id) && (!included || included.has(id))) indices.push(i);
    }
  } else return null;
  // An empty range must never expand into the complete recording.
  return [...new Set(indices.filter((raw) => raw <= cursor))].sort((a, b) => a - b);
}

function scopeLabel({ recording, cursor, items, position }) {
  if (!recording) return t("Graph only");
  const kind = items[cursor]?.kind;
  const label =
    kind === "start"
      ? t("Start of recording")
      : kind === "end"
        ? t("End of recording")
        : // Mirror visible steps even when a filter omits raw delivery ordinals.
          position;
  return t("Replay · {0}", label);
}

function downloadJson(text) {
  const url = URL.createObjectURL(new Blob([text], { type: "application/json" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = "vibelens-context.json";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Capture once on open. Copy and download the previewed strings, never a later live frame. */
export function mountContextPanel(dialog, trigger, read) {
  const element = (name) => dialog.querySelector("#context-" + name);
  const preview = element("preview"),
    time = element("time"),
    children = element("children");
  const copy = element("copy"),
    download = element("download"),
    status = element("status");
  let frame, indices, contents, format;

  function message(text, error = false) {
    status.textContent = text;
    status.dataset.error = String(error);
  }
  function show(next) {
    format = next;
    for (const key of ["markdown", "json"])
      element(key).setAttribute("aria-pressed", String(format === key));
    // Never interpret annotations, source paths or probe output as HTML.
    preview.value = contents?.[format] || "";
    preview.scrollTop = 0;
  }
  function refresh() {
    contents = null;
    copy.disabled = download.disabled = true;
    element("counts").textContent = "";
    message("");
    try {
      const { data, graph, nodeIds, edge, preferences, recording, cursor } = frame;
      const windowIndices = time.value === "range" ? indices : null;
      if (windowIndices && !windowIndices.length)
        throw Error(t("No selected events through this cursor"));
      const snapshot = buildContextSnapshot({
        data,
        graph,
        nodeIds,
        edge,
        preferences,
        recording,
        cursor,
        window: windowIndices ? [windowIndices[0], windowIndices.at(-1)] : null,
        windowIndices,
        includeDescendants: children.checked,
      });
      const { nodes, edges } = snapshot.graph;
      element("counts").textContent = t(
        "{0} nodes · {1} relations · {2} events",
        nodes.length,
        edges.length,
        snapshot.facts.length,
      );
      contents = {
        markdown: formatContextMarkdown(snapshot, locale()),
        json: JSON.stringify(snapshot, null, 2),
      };
      copy.disabled = download.disabled = false;
    } catch (error) {
      message(t("Could not prepare context") + " · " + error.message, true);
    }
    show(format);
  }

  trigger.onclick = () => {
    frame = read();
    indices = selectedContextIndices(frame);
    time.hidden = !frame.recording;
    time.value = "step";
    time.querySelector('[value="range"]').disabled = !indices?.length;
    element("scope").textContent = scopeLabel(frame);
    children.checked = false;
    children.closest("label").hidden = !!frame.edge;
    format = "markdown";
    refresh();
    if (indices && !indices.length && contents)
      message(t("No selected events through this cursor"));
    dialog.showModal();
  };
  children.onchange = time.onchange = refresh;
  for (const key of ["markdown", "json"]) element(key).onclick = () => show(key);
  element("close").onclick = () => dialog.close();
  dialog.addEventListener("keydown", (event) => event.stopPropagation());
  dialog.onclose = () => {
    frame = indices = contents = null;
    preview.value = "";
    document.getElementById("viewport").focus({ preventScroll: true });
  };
  download.onclick = () => downloadJson(contents.json);
  copy.onclick = async () => {
    const current = contents;
    try {
      await navigator.clipboard.writeText(current.markdown);
      if (contents === current) message(t("Markdown copied"));
    } catch {
      if (contents !== current) return;
      show("markdown");
      preview.focus();
      preview.select();
      message(t("Press Ctrl+C or ⌘C to copy the selection"));
    }
  };
}
