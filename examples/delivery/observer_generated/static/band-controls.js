/** Per-view band sizing. A separator is geometry, never a graph node. */
import { layerOf } from "./graph-layers.js";

export function cleanBands(value) {
  const result = { heights: {}, edges: {} };
  for (const key of ["heights", "edges"])
    for (const [id, number] of Object.entries(value?.[key] || {}))
      if (Number.isFinite(number) && Math.abs(number) < 1e7 && (key !== "heights" || number >= 0))
        result[key][id] = number;
  return result;
}

/** Use saved boundaries only for the same adjacent pair. Hidden/reordered layers
 * get natural boundaries instead of inheriting an unrelated split position.
 */
export const boundaryKey = (row, next) => JSON.stringify([row.id, next?.id || null]);

export function sizeBands(rows, settings) {
  if (!rows.length) return rows;
  let top = rows[0].y - 72;
  return rows.map((row, i) => {
    const next = rows[i + 1];
    const natural = next ? (row.y + row.h + next.y) / 2 : row.y + row.h + 72;
    const wanted = settings?.edges?.[boundaryKey(row, next)];
    // Nodes may be dragged after a resize. Keep the boundary outside content;
    // impossible manual overlaps use the natural midpoint without moving pins.
    const min = row.y + row.h + 24,
      max = next ? next.y - 24 : 1e7;
    const bottom =
      min <= max && Number.isFinite(wanted) ? Math.max(min, Math.min(max, wanted)) : natural;
    const result = { ...row, top, bottom, boundary: boundaryKey(row, next) };
    top = bottom;
    return result;
  });
}

/** Resize the selected band's bottom edge; lower layers translate rigidly.
 * Explicit resizing carries hidden nodes and pins on those layers too. It
 * never scales node shapes, rewrites ancestry or changes the camera.
 */
export function resizeBand(graph, positions, bands, index, delta, settings) {
  const row = bands[index];
  if (!row) return null;
  const shift = Math.max(row.y + row.h + 30 - row.bottom, Math.min(20000, delta));
  const lower = new Set(bands.slice(index + 1).map((b) => b.id));
  const next = Object.fromEntries(
    Object.entries(positions).map(([id, p]) => [
      id,
      {
        ...p,
        y:
          p.y +
          (lower.has(layerOf(graph.all.get(id) || graph.byId.get(id)?.node || {})) ? shift : 0),
      },
    ]),
  );
  const sizing = cleanBands(settings);
  for (let i = 0; i < bands.length; i++) {
    const band = bands[i];
    sizing.edges[band.boundary] = band.bottom + (i >= index ? shift : 0);
  }
  sizing.heights[row.id] = row.bottom - row.top + shift;
  return { positions: next, bands: sizing, shift };
}
