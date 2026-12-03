/** Pure visible-body, framing and projection rules. No GPU or DOM ownership. */
import { SPATIAL_GLYPH_RADIUS } from "./containment-geometry.js";

/** Resolve actual drawn bodies once for meshes, picking, labels and routing.
 * Hiding projection rings leaves a glyph for an owner represented only on
 * other planes. Its canonical identity and saved coordinates stay unchanged.
 */
export function visibleSpatialBodies(model, volumes, projections = true) {
  const visibleVolumes = volumes.filter((volume) => projections || !volume.projection),
    ringOwners = new Set(visibleVolumes.map((volume) => volume.id)),
    glyphs = new Set(
      model.nodes
        .filter((node) => node.glyph || (node.region && !ringOwners.has(node.id)))
        .map((node) => node.id),
    );
  return { volumes: visibleVolumes, glyphs, ringOwners };
}

/** Camera and plane bounds follow rendered bodies, including ring boundaries.
 * Hidden owner anchors remain useful for saved layouts and group movement, but
 * cannot make a fitted viewport mostly empty. An optional ID set scopes focus.
 */
export function visibleSpatialPoints(positions, volumes, glyphs, ids = null) {
  const points = [];
  for (const id of glyphs) {
    if (ids && !ids.has(id)) continue;
    const point = positions[id];
    if (!point) continue;
    for (const sign of [-1, 1])
      points.push({
        x: point.x + sign * SPATIAL_GLYPH_RADIUS,
        y: point.y + sign * SPATIAL_GLYPH_RADIUS,
        z: point.z + sign * SPATIAL_GLYPH_RADIUS,
      });
  }
  for (const volume of volumes) {
    if (ids && !ids.has(volume.id)) continue;
    for (const sign of [-1, 1])
      points.push({
        x: volume.center.x + sign * volume.radius,
        y: volume.center.y,
        z: volume.center.z + sign * volume.radius,
      });
  }
  return points;
}

/** Connect repeated owner regions through visible bodies, never a hidden anchor.
 * A real self glyph is the source when present. Otherwise the first occupied
 * owner region connects its other projections; it needs no guide to itself.
 */
export function spatialProjectionGuides(positions, volumes, glyphs) {
  const primary = new Map();
  for (const volume of volumes)
    if (!primary.has(volume.id) || !volume.projection) primary.set(volume.id, volume);
  return volumes.flatMap((volume) => {
    if (!volume.projection) return [];
    const source = glyphs.has(volume.id) ? positions[volume.id] : primary.get(volume.id)?.center;
    if (!source || source === volume.center) return [];
    return [
      {
        id: `projection:${volume.id}:${volume.layer}`,
        from: volume.id,
        to: volume.id,
        type: "contains",
        guide: true,
        fromPosition: source,
        toPosition: volume.center,
      },
    ];
  });
}
