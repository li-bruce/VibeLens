/** Measure and place visible captions for every semantic layer.
 * This module owns display geometry only. It never edits node coordinates,
 * graph relationships, source names, personal layout or runtime evidence.
 */
import { displayChildren } from "./graph-layers.js";
import { annotationFor, displayName } from "./layout.js";
import { t as boTranslate } from "./i18n.js";
import { fitCaption } from "./caption-layout.js";
import { placeLabels } from "./label-placement.js";
const short = (value, count) => {
  const chars = Array.from(String(value));
  return chars.length > count ? chars.slice(0, count - 1).join("") + "…" : String(value);
};
export function createCaptionPlanner(PIXI) {
  let graph, presentation, preferences, selected, scale;
  let labelPlan = { placements: new Map(), diagnostics: {} },
    labelPlanKey = "";
  const measuredStyles = new Map();
  let inputs;
  /** Measure the exact text that will be painted before asking the router for paths.
   * The resulting rectangles are shared by label placement and routing. This is
   * display geometry only: neither model IDs nor manually positioned nodes change.
   */
  function measuredCaption(raw, font, weight, width, lines = 2) {
    const key = `${font}:${weight}`;
    if (measuredStyles.size > 96) measuredStyles.clear();
    if (!measuredStyles.has(key))
      measuredStyles.set(
        key,
        new PIXI.TextStyle({
          fontFamily: "Segoe UI, Microsoft YaHei, sans-serif",
          fontSize: font,
          fontWeight: weight,
          lineHeight: font * 1.1,
        }),
      );
    const style = measuredStyles.get(key),
      value = fitCaption(raw, {
        maxWidth: width,
        maxLines: lines,
        measure: (s) => PIXI.CanvasTextMetrics.measureText(s, style).width,
      }),
      measured = PIXI.CanvasTextMetrics.measureText(value, style);
    return { value, font, weight, w: measured.width, h: measured.height };
  }
  function detailRows(b) {
    if (scale <= 0.48) {
      const row =
        b.rows.find((r) => ["good", "bad"].includes(r.role)) ||
        b.rows.find((r) => r.role === "value");
      return presentation.glyphs.size <= 30 && row ? [row] : [];
    }
    if (b.type === "state") return b.rows.filter((r) => r.role === "value").slice(0, 1);
    if (b.type === "business")
      return b.rows.filter((r) => ["value", "good", "bad"].includes(r.role)).slice(0, 2);
    if (b.node.field) return b.rows.slice(0, 2);
    if (b.node.data_role)
      return b.rows.slice(0, ["query", "transform"].includes(b.node.data_role) ? 4 : 2);
    return [
      b.rows[0],
      ...b.rows.filter((r) => r !== b.rows[0] && ["good", "bad", "value"].includes(r.role)),
    ]
      .filter(Boolean)
      .slice(0, 2);
  }
  function plan(state) {
    ({ graph, presentation, preferences, selected, scale } = state);
    const items = [],
      obstacles = [];
    for (const b of graph.boxes) {
      if (!presentation.glyphs.has(b.id)) continue;
      const p = { x: b.x + b.w / 2, y: b.y + 31 },
        size = Math.max(1, 11 / ((b.type === "business" ? 29 : 24) * scale)),
        radius = 29 * size,
        font = Math.max(14 / Math.sqrt(Math.min(1, scale)), 10 / scale),
        raw = displayName(b.node, preferences),
        name = measuredCaption(
          raw,
          font,
          b.type === "business" ? "600" : "500",
          Math.max(b.w - 12, 84 / scale),
        ),
        top = p.y + radius + 7 / scale,
        rows = [{ ...name, y: 0, color: 0x2b4658 }];
      let h = name.h,
        w = name.w;
      for (const row of detailRows(b)) {
        const line = measuredCaption(
          row.text,
          scale > 0.48 ? 11.5 / Math.sqrt(Math.min(1, scale)) : Math.max(11, 9 / scale),
          "400",
          b.w - 12,
          1,
        );
        if (!line.value || top + h + line.h + 4 / scale > b.y + b.h) break;
        rows.push({
          ...line,
          y: h + 4 / scale,
          color: row.role === "bad" ? 0xa76d2c : row.role === "good" ? 0x327e6b : 0x637c8d,
        });
        h += line.h + 4 / scale;
        w = Math.max(w, line.w);
      }
      const note = annotationFor(preferences, b.node.referenceOf || b.id).note;
      if (note && scale > 0.48) {
        const line = measuredCaption(
          boTranslate("Note: ") + note,
          11.5 / Math.sqrt(Math.min(1, scale)),
          "400",
          b.w - 12,
          1,
        );
        if (line.value && top + h + line.h + 4 / scale <= b.y + b.h) {
          rows.push({ ...line, y: h + 4 / scale, color: 0x5075b5 });
          h += line.h + 4 / scale;
          w = Math.max(w, line.w);
        }
      }
      obstacles.push({ id: b.id, x: p.x - radius, y: p.y - radius, w: radius * 2, h: radius * 2 });
      items.push({
        id: "node:" + b.id,
        owner: b.id,
        raw,
        rows,
        w,
        h,
        preferred: { x: p.x - w / 2, y: top },
        priority: selected === b.id ? 3 : 1,
      });
    }
    for (const r of graph.regions || []) {
      if (!presentation.regions.has(r.id)) continue;
      const owner = graph.byId.get(r.id),
        name =
          (annotationFor(preferences, owner.node.referenceOf || r.id).core ? "★ " : "") +
          short(displayName(owner.node, preferences), 22),
        raw = `${name} · ${displayChildren(graph, owner.id).length} ${{ active: "▶", ok: "✓", blocked: "!", historical: "·" }[owner.state] || ""}`,
        row = measuredCaption(raw, Math.max(13, 11 / scale), "500", 260 / scale, 1),
        w = row.w + 16 / scale,
        h = row.h + 8 / scale;
      items.push({
        id: "region:" + r.id,
        owner: r.id,
        raw,
        rows: [row],
        w,
        h,
        preferred: {
          x: r.cx - w / 2,
          y: (r.shape === "rect" ? r.y + r.h : r.cy + r.radius) + 5 / scale,
        },
        priority: 2,
      });
    }
    // Panning and replay pulses do not rearrange labels. Replan only when their
    // visible geometry, text, scale or explicit selection changes.
    const key = JSON.stringify([scale, items, obstacles]);
    inputs = { scale, items, obstacles };
    if (key !== labelPlanKey) {
      labelPlan = placeLabels(items, obstacles, scale);
      labelPlanKey = key;
    }
    return labelPlan;
  }
  return {
    plan,
    measure: measuredCaption,
    get inputs() {
      return structuredClone(inputs);
    },
  };
}
