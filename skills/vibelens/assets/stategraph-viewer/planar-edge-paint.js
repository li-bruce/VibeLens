/** Draw relation primitives through a supplied Pixi Graphics-compatible surface.
 * No graph, selection, routing worker, DOM or object-pool ownership lives here.
 * The renderer supplies certified paths and chooses visibility/emphasis.
 */
import { strokePasses } from "./relation-strokes.js";
import { polylineAt } from "./edge-routing.js";

export function bezierAt(path, t) {
  if (path.points) return polylineAt(path.points, t);
  const { start: a, c1: b, c2: c, end: d } = path,
    u = 1 - t;
  return {
    x: u * u * u * a.x + 3 * u * u * t * b.x + 3 * u * t * t * c.x + t * t * t * d.x,
    y: u * u * u * a.y + 3 * u * u * t * b.y + 3 * u * t * t * c.y + t * t * t * d.y,
  };
}
export function strokeRelation(g, path, style, width, alpha) {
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
        .reduce((sum, p, i) => sum + Math.hypot(p.x - path.points[i].x, p.y - path.points[i].y), 0)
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
export function drawRelationArrow(arrow, path, style, scale) {
  const end = bezierAt(path, 0.84),
    col = style.color;
  const tangent = bezierAt(path, 0.83);
  const angle = Math.atan2(end.y - tangent.y, end.x - tangent.x);
  const af = Math.max(1, 0.6 / scale),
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
}
