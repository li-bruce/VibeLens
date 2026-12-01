import { layerColor, displayChildren } from "./graph-layers.js";
import { strokePasses } from "./relation-strokes.js";
import { polylineAt, cleanRoute } from "./edge-routing.js";
import { t as boTranslate } from "./i18n.js";
// Graph drawing owns Pixi objects and hit geometry, but no fetching, storage or UI commands.
import { colors as C, nodeTypes } from "./graph-core.js";
import { annotationFor, displayName, relationStyle, relationCaption } from "./layout.js";
import { drawGlyph, glyphAppearance } from "./glyphs.js";
import { boKinds } from "./replay-steps.js";
import { RoutingClient } from "./routing-client.js";
import { planarScene } from "./routing-scene.js";
import { fitCaption } from "./caption-layout.js";
import { setAlgorithms, setEnvelopes } from "./set-layout.js";
import { layerPalette } from "./layer-style.js";
import { layerBands } from "./band-layout.js";
export function short(value, count = 27) {
  const chars = [...String(value)];
  return chars.length > count ? chars.slice(0, count - 1).join("") + "…" : String(value);
}
export function bezierAt(path, t) {
  if (path.points) return polylineAt(path.points, t);
  const { start: a, c1: b, c2: c, end: d } = path,
    u = 1 - t;
  return {
    x: u * u * u * a.x + 3 * u * u * t * b.x + 3 * u * t * t * c.x + t * t * t * d.x,
    y: u * u * u * a.y + 3 * u * u * t * b.y + 3 * u * t * t * c.y + t * t * t * d.y,
  };
}
export function nodePoint(graph, presentation, b) {
  const region =
    presentation?.regions.has(b.id) && !presentation.glyphs.has(b.id)
      ? graph.regions.find((r) => r.id === b.id)
      : null;
  return region ? { x: region.cx, y: region.cy } : { x: b.x + b.w / 2, y: b.y + 31 };
}
/** Create the Pixi renderer and its hit regions; graph layout and facts are supplied by callers. */
export function createGraphRenderer({
  PIXI,
  app,
  scene,
  metrics,
  hits,
  edgePaths,
  onMetrics = () => {},
  onRoutes = () => {},
}) {
  const router = new RoutingClient(onRoutes);
  let graph, presentation, focusContext, preferences, selected, selectedNodes, scale, pan;
  let renderedEdges, boDetail, boTransfers, formatChange, formatValue, contextLost;
  let drawCount = 0;
  const captions = [];
  const point = (box) => nodePoint(graph, presentation, box);
  function visible(x, y, w, h) {
    return (
      x + w >= -pan.x / scale - 60 &&
      y + h >= -pan.y / scale - 60 &&
      x <= (-pan.x + app.screen.width) / scale + 60 &&
      y <= (-pan.y + app.screen.height) / scale + 60
    );
  }
  // Objects keep stable owner/slot keys across redraws. Only a small inactive
  // reserve survives folding or panning; shared Pixi textures are never force-freed.
  const renderPool = new Map(),
    allocations = { graphics: 0, text: 0 };
  let renderScope = "",
    renderSlot = 0;
  function scope(key) {
    renderScope = key;
    renderSlot = 0;
  }
  function retained(kind, create) {
    const key = renderScope + ":" + kind + ":" + renderSlot++;
    let item = renderPool.get(key);
    if (!item) {
      item = { object: create(), frame: drawCount };
      renderPool.set(key, item);
      allocations[kind]++;
    }
    item.frame = drawCount;
    const object = item.object;
    object.alpha = 1;
    object.scale.set(1);
    object.position.set(0);
    return object;
  }
  function graphic() {
    return retained("graphics", () => new PIXI.Graphics()).clear();
  }
  function text(value, x, y, size = 12, color = C.ink, align = "left", weight = "400", bounds) {
    const t = retained("text", () => new PIXI.Text({ text: "", resolution: 1 })),
      raw = String(value);
    const styleKey = [size, color, weight, !!bounds].join(":");
    if (t._observerStyle !== styleKey) {
      t.style = {
        fontFamily: "Segoe UI, Microsoft YaHei, sans-serif",
        fontSize: size,
        fill: color,
        fontWeight: weight,
        ...(bounds ? { lineHeight: size * 1.1 } : {}),
      };
      t._observerStyle = styleKey;
    }
    const layoutKey = JSON.stringify([raw, styleKey, bounds]);
    if (t._observerCaption !== layoutKey) {
      let label = raw;
      if (bounds) {
        const measure = (value) => PIXI.CanvasTextMetrics.measureText(value, t.style).width;
        for (let lines = bounds.lines || 2; lines > 0; lines--) {
          label = fitCaption(raw, {
            maxWidth: bounds.width,
            maxLines: lines,
            measure,
          });
          if (!label || PIXI.CanvasTextMetrics.measureText(label, t.style).height <= bounds.height)
            break;
          label = "";
        }
      }
      if (t.text !== label) t.text = label;
      t._observerCaption = layoutKey;
    }
    t.anchor.set(align === "center" ? 0.5 : 0, 0);
    t.position.set(x, y);
    scene.addChild(t);
    metrics.texts++;
    return t;
  }
  function trimPool() {
    const idle = [...renderPool]
      .filter(([, item]) => item.frame !== drawCount)
      .sort((a, b) => b[1].frame - a[1].frame);
    for (const [key, item] of idle.slice(128)) {
      item.object.destroy();
      renderPool.delete(key);
    }
    onMetrics({
      drawCount: String(drawCount + 1),
      poolSize: String(renderPool.size),
      activeObjects: String(renderPool.size - Math.min(128, idle.length)),
      createdGraphics: String(allocations.graphics),
      createdText: String(allocations.text),
      contextLost: String(contextLost),
    });
  }
  function clear() {
    scene.removeChildren();
    for (const item of renderPool.values()) item.object.destroy();
    renderPool.clear();
  }
  function drawRegions() {
    const labels = [];
    for (const r of graph.regions || []) {
      if (!presentation.regions.has(r.id) || !visible(r.x, r.y, r.w, r.h)) continue;
      scope("region:" + r.id);
      const owner = graph.byId.get(r.id),
        color = layerColor(owner.node);
      const highlighted = focusContext.regions.has(r.id),
        dim = focusContext.active && !highlighted;
      const core = annotationFor(preferences, owner.node.referenceOf || r.id).core;
      const outline = (g) =>
        r.shape === "rect" ? g.roundRect(r.x, r.y, r.w, r.h, 18) : g.circle(r.cx, r.cy, r.radius);
      const shape = outline(graphic()).fill({ color: 0xffffff, alpha: 0.88 });
      outline(shape)
        .fill({
          color,
          alpha: dim
            ? 0.045
            : selectedNodes?.has(r.id)
              ? 0.3
              : core
                ? 0.26
                : highlighted
                  ? 0.22
                  : 0.14 + Math.min(r.depth, 3) * 0.02,
        })
        .stroke({
          color,
          width: highlighted ? 2.3 : 1.3,
          alpha: dim ? 0.2 : highlighted ? 0.8 : 0.45,
        });
      scene.addChild(shape);
      hits.push({
        ...(r.shape === "rect" ? { x: r.x, y: r.y, w: r.w, h: r.h } : {}),
        cx: r.cx,
        cy: r.cy,
        radius: r.shape === "rect" ? undefined : r.radius,
        region: r.id,
        border: true,
      });
      labels.push({ r, owner, color, dim });
    }
    return labels;
  }
  /** Full-width separators explain the semantic plane even when zoomed out.
   * Labels remain screen-sized and never become draggable model elements.
   */
  function drawLayerBands() {
    if (!graph.banded) return;
    const left = -pan.x / scale,
      width = app.screen.width / scale;
    for (const band of layerBands(graph, presentation, preferences.bands)) {
      if (!visible(left, band.top, width, band.bottom - band.top)) continue;
      scope("layer-band:" + band.id);
      const g = graphic()
        .rect(left, band.top, width, band.bottom - band.top)
        .fill({ color: band.color, alpha: 0.022 });
      g.moveTo(left, band.top)
        .lineTo(left + width, band.top)
        .stroke({ color: band.color, alpha: 0.4, width: 1 / scale });
      g.moveTo(left, band.bottom)
        .lineTo(left + width, band.bottom)
        .stroke({ color: band.color, alpha: 0.36, width: 1 / scale });
      // A small grip identifies the full-width draggable boundary without
      // adding another DOM toolbar over the graph.
      for (const offset of [-2, 2])
        g.moveTo(left + 185 / scale, band.bottom + offset / scale)
          .lineTo(left + 207 / scale, band.bottom + offset / scale)
          .stroke({ color: band.color, alpha: 0.8, width: 1 / scale });
      scene.addChild(g);
      text(
        boTranslate(band.label),
        left + 190 / scale,
        band.top + 9 / scale,
        12 / scale,
        band.color,
        "left",
        "600",
      );
    }
  }
  /** Layout groups stay behind real containment, links and glyphs. No hit region
   * is added: a grouping envelope must not impersonate a business/parent node.
   */
  function drawLayoutSets() {
    if (!setAlgorithms.includes(preferences.algorithm)) return;
    for (const group of setEnvelopes(graph, presentation)) {
      if (!visible(group.x, group.y, group.w, group.h)) continue;
      scope("layout-set:" + group.id);
      const color = layerPalette[group.layer] || C.muted;
      const caption =
        group.membership[0] === "type"
          ? nodeTypes[group.membership[1]]?.label || group.label
          : group.label;
      const shape = graphic()
        .roundRect(group.x, group.y, group.w, group.h, 24)
        .fill({ color, alpha: 0.055 })
        .stroke({ color, alpha: 0.28, width: 1 });
      scene.addChild(shape);
      text(
        short(caption, 28) + " · " + group.count,
        group.x + 16,
        group.y + 9,
        11,
        color,
        "left",
        "500",
        { width: group.w - 32, height: 18, lines: 1 },
      );
    }
  }
  function drawRegionTitles(labels) {
    // Titles are controls: keep them above enclosure fills and crossing links.
    const occupied = [];
    for (const { r, owner, color, dim } of labels) {
      scope("region-title:" + r.id);
      const font = Math.max(13, 11 / scale),
        name =
          (annotationFor(preferences, owner.node.referenceOf || r.id).core ? "★ " : "") +
          short(displayName(owner.node, preferences), 22);
      const label = text(
        `${name} · ${displayChildren(graph, owner.id).length} ${{ active: "▶", ok: "✓", blocked: "!", historical: "·" }[owner.state] || ""}`,
        0,
        0,
        font,
        color,
        "center",
        "500",
      );
      const w = label.width + 16 / scale,
        h = font + 8 / scale;
      const candidates = [90].map((deg) => {
        const angle = (deg * Math.PI) / 180,
          cx = r.cx + Math.cos(angle) * r.radius,
          cy =
            (r.shape === "rect" ? r.y + r.h : r.cy + Math.sin(angle) * r.radius) +
            h / 2 +
            5 / scale;
        return { x: cx - w / 2, y: cy - h / 2, w, h, cx, cy };
      });
      const box =
        candidates.find(
          (a) =>
            !occupied.some(
              (b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y,
            ),
        ) || candidates[0];
      occupied.push(box);
      const background = graphic()
        .roundRect(box.x, box.y, w, h, 4 / scale)
        .fill({ color: 0xffffff, alpha: dim ? 0.55 : 0.94 });
      scene.addChild(background);
      scene.removeChild(label);
      scene.addChild(label);
      label.position.set(box.cx, box.cy - font / 2);
      label.alpha = dim ? 0.28 : 1;
      hits.push({ x: box.x, y: box.y, w, h, region: r.id });
      boDrawChange(owner, box.cx, box.y + box.h + 4 / scale);
    }
  }
  function strokeRelation(g, path, style, width, alpha) {
    const points = path.points || Array.from({ length: 33 }, (_, i) => bezierAt(path, i / 32));
    for (const pass of strokePasses(points, style, width)) {
      if (pass.points.length < 2) continue;
      strokeLine(
        g,
        {
          ...path,
          points: pass.points,
          start: pass.points[0],
          end: pass.points.at(-1),
        },
        { ...style, color: pass.color },
        pass.width,
        alpha,
      );
    }
  }
  /** Dashes continue along the routed polyline, including around bends. */
  function strokeLine(g, path, style, width, alpha) {
    const { start, end, c1, c2 } = path;
    if (!style.dash.length && path.points) {
      g.moveTo(start.x, start.y);
      for (const point of path.points.slice(1)) g.lineTo(point.x, point.y);
      g.stroke({ color: style.color, width, alpha });
      return;
    }
    if (!style.dash.length) {
      g.moveTo(start.x, start.y)
        .bezierCurveTo(c1.x, c1.y, c2.x, c2.y, end.x, end.y)
        .stroke({ color: style.color, width, alpha });
      return;
    }
    const length = path.points
      ? path.points
          .slice(1)
          .reduce(
            (sum, p, i) => sum + Math.hypot(p.x - path.points[i].x, p.y - path.points[i].y),
            0,
          )
      : Math.hypot(start.x - c1.x, start.y - c1.y) +
        Math.hypot(c1.x - c2.x, c1.y - c2.y) +
        Math.hypot(c2.x - end.x, c2.y - end.y);
    const steps = Math.max(24, Math.min(700, Math.ceil(length / 6)));
    let previous = start,
      index = 0,
      remaining = style.dash[0];
    const samples =
      path.points || Array.from({ length: steps + 1 }, (_, i) => bezierAt(path, i / steps));
    for (let i = 1; i < samples.length; i++) {
      const next = samples[i];
      let from = previous,
        distance = Math.hypot(next.x - from.x, next.y - from.y);
      while (distance > 1e-6) {
        const part = Math.min(distance, remaining),
          to = {
            x: from.x + ((next.x - from.x) * part) / distance,
            y: from.y + ((next.y - from.y) * part) / distance,
          };
        if (index % 2 === 0) g.moveTo(from.x, from.y).lineTo(to.x, to.y);
        remaining -= part;
        distance -= part;
        from = to;
        if (remaining < 1e-6) {
          index = (index + 1) % style.dash.length;
          remaining = style.dash[index];
        }
      }
      previous = next;
    }
    g.stroke({ color: style.color, width, alpha });
  }
  function drawEdges(foreground, labelBoxes) {
    for (const e of renderedEdges) {
      const a = graph.byId.get(e.from),
        b = graph.byId.get(e.to);
      if (!a || !b) continue;
      if (!!e.crossing !== foreground) continue;
      scope("edge:" + e.id);
      const highlight = [...e.edgeIds].some((id) => focusContext.edges.has(id)),
        dim = focusContext.active && !highlight,
        style = relationStyle(e, graph.byId),
        col = style.color;
      const resolved = router.routes.get(e.id);
      if (!resolved) continue;
      const path = {
        start: resolved[0],
        end: resolved.at(-1),
        points: resolved,
        // Playback follows this exact rendered route and its layer color.
        color: col,
      };
      // Like the spatial renderer, place the direction marker along the route.
      // Its endpoint still reaches the icon center underneath the node body.
      const end = bezierAt(path, 0.84);
      let mid = bezierAt(path, 0.5);
      edgePaths.set(e.id, path);
      const alpha = dim ? 0.18 : highlight ? 0.98 : 0.78,
        g = graphic();
      if (foreground && !dim)
        strokeRelation(g, path, { color: 0xf6f8fa, dash: [] }, Math.max(5, 3 / scale), 0.9);
      strokeRelation(
        g,
        path,
        { ...style, dash: style.dash.map((n) => n / Math.min(1, scale)) },
        Math.max(highlight ? 2.3 : e.observed ? 1.5 : 1.2, (highlight ? 1.5 : 0.9) / scale),
        alpha,
      );
      scene.addChild(g);
      metrics.edges++;
      const tangent = bezierAt(path, 0.83);
      const angle = Math.atan2(end.y - tangent.y, end.x - tangent.x);
      const af = Math.max(1, 0.6 / scale),
        arrow = graphic(),
        left = {
          x: end.x - 10 * af * Math.cos(angle - 0.45),
          y: end.y - 10 * af * Math.sin(angle - 0.45),
        },
        right = {
          x: end.x - 10 * af * Math.cos(angle + 0.45),
          y: end.y - 10 * af * Math.sin(angle + 0.45),
        };
      if (style.arrow === "filled")
        arrow.poly([end.x, end.y, left.x, left.y, right.x, right.y]).fill(col);
      else if (style.arrow === "diamond")
        arrow
          .poly([
            end.x,
            end.y,
            left.x,
            left.y,
            end.x - 18 * af * Math.cos(angle),
            end.y - 18 * af * Math.sin(angle),
            right.x,
            right.y,
          ])
          .fill(0xffffff)
          .stroke({ color: col, width: 1.5 * af });
      else if (style.arrow === "bar")
        arrow
          .moveTo(
            end.x - 7 * af * Math.cos(angle + Math.PI / 2),
            end.y - 7 * af * Math.sin(angle + Math.PI / 2),
          )
          .lineTo(
            end.x + 7 * af * Math.cos(angle + Math.PI / 2),
            end.y + 7 * af * Math.sin(angle + Math.PI / 2),
          )
          .stroke({ color: col, width: 3 * af });
      else if (style.arrow !== "none")
        arrow
          .moveTo(left.x, left.y)
          .lineTo(end.x, end.y)
          .lineTo(right.x, right.y)
          .stroke({ color: col, width: 1.8 });
      arrow.alpha = alpha;
      scene.addChild(arrow);
      if (e.observed && !dim) {
        const marker = bezierAt(path, 0.72);
        scene.addChild(
          graphic()
            .circle(marker.x, marker.y, 4)
            .fill(e.current ? 0x238065 : 0x8a949e),
        );
      }
      if (!dim && scale > 0.24 && (highlight || scale > 0.38)) {
        const font = Math.max(11.5 / Math.sqrt(Math.min(1, scale)), 10 / scale),
          description = relationCaption(e, preferences);
        const payload = boTransfers.get(e.id);
        const caption = payload?.label || description;
        if (!caption) continue;
        const label = short(caption, payload ? 40 : highlight ? 34 : 23),
          w = Math.min(
            340,
            [...label].reduce((n, c) => n + (c.charCodeAt(0) > 255 ? font : font * 0.57), 0) + 12,
          ),
          h = font + 7;
        // Put labels along the curve where they avoid nodes and previous labels.
        const candidates = [0.5, 0.32, 0.68, 0.2, 0.8].map((t) => bezierAt(path, t));
        const collision = (x, y, b) =>
          x - w / 2 < b.x + b.w && x + w / 2 > b.x && y - h / 2 < b.y + b.h && y + h / 2 > b.y;
        const candidate = candidates.find(
          (p) =>
            !graph.boxes.some((b) => presentation.glyphs.has(b.id) && collision(p.x, p.y, b)) &&
            !labelBoxes.some((b) => collision(p.x, p.y, b)),
        );
        if (candidate) {
          mid = candidate;
          const bg = graphic()
            .roundRect(mid.x - w / 2, mid.y - h / 2, w, h, 4)
            .fill({ color: 0xffffff, alpha: 0.94 });
          scene.addChild(bg);
          text(label, mid.x, mid.y - font / 2, font, col, "center");
          labelBoxes.push({ x: mid.x - w / 2, y: mid.y - h / 2, w, h });
          hits.push({ x: mid.x - w / 2, y: mid.y - h / 2, w, h, edge: e });
        }
      }
    }
  }
  function drawNode(b) {
    if (!presentation.glyphs.has(b.id) || !visible(b.x - 10, b.y - 10, b.w + 20, b.h + 30)) return;
    metrics.nodes++;
    scope("node:" + b.id);
    const p = point(b),
      stroke = layerColor(b.node),
      g = graphic(),
      r = b.type === "business" ? 29 : 24;
    const size = Math.max(1, 11 / (r * scale));
    if (focusContext.active && focusContext.nodes.has(b.id) && selected !== b.id)
      g.circle(p.x, p.y, r + 5).stroke({
        color: 0x5d87b1,
        width: 1.6,
        alpha: 0.65,
      });
    if (selectedNodes?.has(b.id))
      g.circle(p.x, p.y, r + 8).stroke({ color: 0x356ba4, width: 3, alpha: 1 });
    const appearance = glyphAppearance(stroke, {
      core: annotationFor(preferences, b.node.referenceOf || b.id).core,
      selected: selectedNodes?.has(b.id),
      related: focusContext.nodes.has(b.id),
    });
    drawGlyph(g, b.type, p.x, p.y, stroke, appearance);
    g.scale.set(size);
    g.position.set(p.x * (1 - size), p.y * (1 - size));
    scene.addChild(g);
    if (b.node.data_metadata?.primary_key === true)
      scene.addChild(
        graphic()
          .circle(p.x + 24 * size, p.y - 22 * size, 4)
          .fill(0xba8b24),
      );
    if (b.state !== "declared") {
      const statusColor =
        {
          active: 0x22876e,
          ok: 0x22876e,
          blocked: 0xbd8237,
          historical: 0x8192a2,
        }[b.state] || 0x8192a2;
      const badgeX = p.x + 23 * size,
        badgeY = p.y + 21 * size,
        font = Math.max(11, 8 / scale);
      scene.addChild(
        graphic()
          .circle(badgeX, badgeY, Math.max(8, 6 / scale))
          .fill(0xffffff)
          .stroke({ color: statusColor, width: Math.max(1.5, 0.8 / scale) }),
      );
      text(
        b.state === "ok" ? "✓" : b.state === "active" ? "▶" : b.state === "blocked" ? "!" : "·",
        badgeX,
        badgeY - font * 0.6,
        font,
        statusColor,
        "center",
        "600",
      );
    }
    if (b.node.referenceOf)
      text(
        "↗",
        p.x - 29 * size,
        p.y - 26 * size,
        Math.max(14, 10 / scale),
        stroke,
        "center",
        "600",
      );
    if (b.pinned) {
      const pin = graphic()
        .circle(p.x + 29, p.y - 24, 5)
        .fill(0x4f7598);
      scene.addChild(pin);
    }
    const annotation = annotationFor(preferences, b.node.referenceOf || b.id);
    if (annotation.label || annotation.note) text("✎", p.x - 35, p.y - 31, 14, 0x5075b5, "center");
    if (annotation.core) text("★", p.x - 32, p.y + 20, 14, 0xb18c3c, "center");
    const children = displayChildren(graph, b.id);
    if (children.length && !b.open) {
      text(
        "+ " + children.length,
        p.x + 52 * size,
        p.y - 5,
        Math.max(14, 9 / scale),
        0x467795,
        "center",
      );
      hits.push({
        x: p.x + 34 * size,
        y: p.y - 15 * size,
        w: 42 * size,
        h: 28 * size,
        expand: b.id,
      });
    }
    let detailY = p.y + r * size + 7 / scale;
    {
      const raw = displayName(b.node, preferences),
        font = Math.max(14 / Math.sqrt(Math.min(1, scale)), 10 / scale),
        // Icons retain a minimum screen size while node boxes shrink. Reserve
        // one caption line below them even when it extends past the world box.
        limitBottom = Math.max(b.y + b.h, detailY + font * 1.6),
        label = text(
          raw,
          p.x,
          detailY,
          font,
          0x2b4658,
          "center",
          b.type === "business" ? "600" : "500",
          // Retain a readable caption at overview scale. Full names stay in
          // details; shortening a label must never remove an entire node type.
          { width: Math.max(b.w - 12, 84 / scale), height: limitBottom - detailY, lines: 2 },
        );
      if (label.text && captions.length < 500)
        captions.push({
          id: b.id,
          raw,
          text: label.text,
          x: label.x - label.width / 2,
          y: label.y,
          w: label.width,
          h: label.height,
          limitBottom,
          node: { x: b.x, y: b.y, w: b.w, h: b.h },
        });
      detailY += (label.text ? label.height : 0) + 4 / scale;
    }
    // Detail rows consume the remaining box height; overview captions keep priority.
    function detail(value, color, font) {
      const label = text(value, p.x, detailY, font, color, "center", "400", {
        width: b.w - 12,
        height: b.y + b.h - detailY,
        lines: 1,
      });
      if (label.text) detailY += label.height + 3 / scale;
    }
    if (scale > 0.48) {
      let rows;
      if (b.type === "state") rows = b.rows.filter((r) => r.role === "value").slice(0, 1);
      else if (b.type === "business")
        rows = b.rows.filter((r) => ["value", "good", "bad"].includes(r.role)).slice(0, 2);
      else if (b.node.field) rows = b.rows.slice(0, 2);
      else if (b.node.data_role)
        rows = b.rows.slice(0, ["query", "transform"].includes(b.node.data_role) ? 4 : 2);
      else
        rows = [
          b.rows[0],
          ...b.rows.filter((r) => r !== b.rows[0] && ["good", "bad", "value"].includes(r.role)),
        ]
          .filter(Boolean)
          .slice(0, 2);
      rows.forEach((row) =>
        detail(
          row.text,
          row.role === "bad" ? 0xa76d2c : row.role === "good" ? 0x327e6b : 0x637c8d,
          11.5 / Math.sqrt(Math.min(1, scale)),
        ),
      );
      if (annotation.note)
        detail(
          boTranslate("Note: ") + annotation.note.replace(/\s+/g, " "),
          0x5075b5,
          11.5 / Math.sqrt(Math.min(1, scale)),
        );
    } else if (presentation.glyphs.size <= 30) {
      const row =
        b.rows.find((r) => ["good", "bad"].includes(r.role)) ||
        b.rows.find((r) => r.role === "value");
      if (row)
        detail(
          row.text,
          row.role === "bad" ? 0xa76d2c : row.role === "good" ? 0x327e6b : 0x637c8d,
          Math.max(11, 9 / scale),
        );
    }
    boDrawChange(b, p.x, b.y + b.h + 3);
    hits.push({
      id: b.id,
      x: b.x,
      y: b.y + 5,
      w: b.w,
      h: Math.max(b.h - 4, detailY - b.y),
      cx: p.x,
      cy: p.y,
      r: (r + 6) * size,
    });
  }
  function boDrawChange(box, x, y) {
    const rows = boDetail?.rows.filter((r) => r.owner === box.id) || [];
    if (!rows.length) return;
    const row =
      rows.find((r) => r.kind === "business") ||
      rows.find((r) => r.kind === "state") ||
      rows.find((r) => r.kind === "resource" && r.field === "available") ||
      rows.at(-1);
    const font = Math.max(11, 9 / scale),
      value =
        scale < 0.48
          ? box.type === "business"
            ? short(formatChange(row), 24)
            : "→ " + short(formatValue(row.after, row), 9)
          : short(formatChange(row), 34) + (rows.length > 1 ? ` (+${rows.length - 1})` : "");
    const label = text(value, x, y, font, boKinds[row.kind].color, "center", "500");
    const back = graphic()
      .roundRect(x - label.width / 2 - 5, y - 3, label.width + 10, font + 7, 4)
      .fill({ color: 0xffffff, alpha: 0.96 });
    scene.addChild(back);
    scene.removeChild(label);
    scene.addChild(label);
  }
  function draw(state) {
    ({
      graph,
      presentation,
      focusContext,
      preferences,
      selected,
      selectedNodes,
      scale,
      pan,
      boDetail,
      boTransfers,
      formatChange,
      formatValue,
      contextLost,
    } = state);
    renderedEdges = presentation.edges;
    router.request(
      planarScene(
        graph,
        presentation,
        cleanRoute(preferences.routing),
        scale,
        preferences.bundling,
      ),
    );
    scene.removeChildren();
    edgePaths.clear();
    captions.length = 0;
    scene.position.set(pan.x, pan.y);
    scene.scale.set(scale);
    hits.length = 0;
    metrics.nodes = metrics.edges = metrics.texts = 0;
    const labelBoxes = [];
    drawLayerBands();
    drawLayoutSets();
    const regionLabels = drawRegions();
    drawEdges(false, labelBoxes);
    // Inter-group links clear region fills, but every node body stays above links.
    drawEdges(true, labelBoxes);
    drawRegionTitles(regionLabels);
    for (const box of graph.boxes) {
      const start = scene.children.length;
      drawNode(box);
      if (focusContext.active && !focusContext.nodes.has(box.id)) {
        for (let i = start; i < scene.children.length; i++) scene.children[i].alpha *= 0.22;
      }
    }
    trimPool();
    drawCount++;
  }
  return {
    draw,
    clear,
    dispose: () => router.dispose(),
    get routing() {
      return router.stats;
    },
    get frames() {
      return drawCount;
    },
    get captions() {
      return captions.map((caption) => ({
        ...caption,
        node: { ...caption.node },
      }));
    },
  };
}
