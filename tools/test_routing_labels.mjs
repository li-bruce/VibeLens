/** Labels remain hard obstacles, including captions belonging to either endpoint. */
import assert from "node:assert/strict";
import { ObstacleIndex } from "../skills/vibelens/assets/stategraph-viewer/routing-geometry.js";
import {
  Navigation,
  scopedNavigation,
} from "../skills/vibelens/assets/stategraph-viewer/routing-navigation.js";

const edge = { id: "e", from: "a", to: "b", a: { x: 0, y: 0 }, b: { x: 200, y: 0 } };
const label = { key: "label:a", id: "a", kind: "label", x: 0, y: 20, w: 80, h: 20, level: 0 };
const index = new ObstacleIndex([label]);
assert.equal(index.excluded(label, edge), false, "An endpoint caption is not its glyph");
assert.equal(index.clear([edge.a, { x: 0, y: 40 }, edge.b], edge), false);
const containing = { ...label, y: 0 };
assert.equal(
  new ObstacleIndex([containing]).free(edge.a, edge),
  false,
  "An overlapping caption must not silently disappear",
);
const navigation = new Navigation(index);
assert.equal(navigation.index.items.length, 1, "Reusable navigation includes labels");
assert(navigation.points.every((p) => Number.isFinite(p.x) && Number.isFinite(p.y)));
const sharedCache = new Map();
const firstPlane = scopedNavigation(index, edge, sharedCache);
const secondPlane = scopedNavigation(
  new ObstacleIndex([{ ...label, level: 200, x: 300 }]),
  edge,
  sharedCache,
);
assert.notEqual(firstPlane, secondPlane, "Spatial plane graphs must not share a cache entry");
console.log("PASS label obstacles: endpoint ownership, endpoint overlap, reusable navigation");
