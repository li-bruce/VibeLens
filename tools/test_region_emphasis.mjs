/** Exercise real Three materials through the renderer's focus-update path.
 * No WebGL context is needed: this guards state changes, not pixel rendering.
 */
import assert from "node:assert/strict";
import * as T from "../skills/vibelens/assets/stategraph-viewer/spatial-three.vendor.js";
import { SpatialRenderer } from "../skills/vibelens/assets/stategraph-viewer/spatial-renderer.js";
import { regionDepths } from "../skills/vibelens/assets/stategraph-viewer/region-style.js";

const nodes = [
  { id: "outer", color: 0xa75438, region: true },
  { id: "inner", parent: "outer", color: 0xa75438, region: true },
  { id: "leaf", parent: "inner", color: 0xa75438, region: true },
  { id: "value", parent: "leaf", color: 0xa75438, glyph: true },
];
const renderer = Object.create(SpatialRenderer.prototype);
renderer.model = { nodes, byId: new Map(nodes.map((node) => [node.id, node])) };
renderer.regionDepths = regionDepths(renderer.model);
renderer.input = {
  graph: { byId: new Map(nodes.map((node) => [node.id, { node }])) },
  preferences: {},
  selectedNodes: new Set(),
  focusContext: { active: false, nodes: new Set(), edges: new Set(), regions: new Set() },
};
renderer.group = new T.Group();
renderer.labelItems = [];
renderer.positions = { value: { x: 12, y: 260, z: -14 } };
renderer.glyphScale = (_node, _position, size) => size;
renderer.schedule = () => {};
renderer.updateTransferLabels = () => {};
const glyph = new T.InstancedMesh(new T.BoxGeometry(), new T.MeshBasicMaterial(), 1);
glyph.userData.ids = ["value"];
renderer.pickable = [glyph];
const surfaces = [],
  borders = [];
for (const node of nodes.filter((node) => node.region)) {
  const volume = { id: node.id, projection: false };
  const surface = new T.Mesh(new T.CircleGeometry(), new T.MeshBasicMaterial());
  surface.userData.volume = volume;
  const border = new T.Line(new T.BufferGeometry(), new T.LineBasicMaterial());
  border.userData.regionBorder = volume;
  renderer.group.add(surface, border);
  surfaces.push(surface);
  borders.push(border);
}
const geometryIds = renderer.group.children.map((object) => object.geometry.uuid);
renderer.updateEmphasis();
const baselineAlpha = surfaces.map((surface) => surface.material.opacity),
  baselineBorders = borders.map((border) => border.material.opacity),
  matrix = new T.Matrix4();
glyph.getMatrixAt(0, matrix);
const baselineMatrix = matrix.toArray();
assert.deepEqual(baselineAlpha, [0.05, 0.025, 0.0125]);
assert.ok(1 - baselineAlpha.reduce((remaining, alpha) => remaining * (1 - alpha), 1) < 0.1);

// Focus all ancestors: boundaries respond, but the complete nested wash stays fixed.
renderer.input.focusContext = {
  active: true,
  nodes: new Set(),
  edges: new Set(),
  regions: new Set(["outer", "inner", "leaf"]),
};
renderer.input.selectedNodes.add("inner");
renderer.updateEmphasis();
assert.deepEqual(
  surfaces.map((surface) => surface.material.opacity),
  baselineAlpha,
);
assert.ok(borders[1].material.opacity > borders[0].material.opacity);
assert.ok(borders[1].material.opacity > baselineBorders[1]);
assert.equal(borders[1].material.linewidth, 2.4);
const actualColor = new T.Color(),
  expectedColor = new T.Color(nodes[3].color);
glyph.getColorAt(0, actualColor);
for (const channel of ["r", "g", "b"])
  assert.ok(Math.abs(actualColor[channel] - expectedColor[channel]) < 1e-7);
glyph.getMatrixAt(0, matrix);
assert.deepEqual(matrix.toArray(), baselineMatrix, "Focus cannot move or shrink context glyphs");

// Clearing focus must restore rings as well as surfaces; old outlines cannot linger.
renderer.input.selectedNodes.clear();
renderer.input.focusContext = {
  active: false,
  nodes: new Set(),
  edges: new Set(),
  regions: new Set(),
};
renderer.updateEmphasis();
assert.deepEqual(
  borders.map((border) => border.material.opacity),
  baselineBorders,
);
assert.equal(borders[1].material.linewidth, 1.2);
assert.deepEqual(
  surfaces.map((surface) => surface.material.opacity),
  baselineAlpha,
);
assert.deepEqual(
  renderer.group.children.map((object) => object.geometry.uuid),
  geometryIds,
);
assert.deepEqual(
  renderer.model.nodes.map((node) => node.id),
  ["outer", "inner", "leaf", "value"],
);

// Projected containment uses half the same budget and remains pickable by its original owner.
surfaces[2].userData.volume.projection = true;
renderer.updateEmphasis();
assert.equal(surfaces[2].material.opacity, baselineAlpha[2] / 2);
assert.equal(surfaces[2].userData.volume.id, "leaf");
console.log(
  "PASS: nested 3D tint budget, stable focus fill, restored borders, context color and geometry",
);
