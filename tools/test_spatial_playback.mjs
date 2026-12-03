/** Test transient GPU playback ownership without a browser or a business engine. */
import assert from "node:assert/strict";
import * as T from "../skills/vibelens/assets/stategraph-viewer/spatial-three.vendor.js";
import { SpatialPlayback } from "../skills/vibelens/assets/stategraph-viewer/spatial-playback.js";

const scene = new T.Scene(),
  permanent = new T.Mesh(new T.BoxGeometry(), new T.MeshBasicMaterial()),
  nodes = [
    { id: "a", color: 0x18866b },
    { id: "b", color: 0x9658b5 },
  ],
  route = { getPoint: (t) => new T.Vector3(t * 100, 0, 0), boTransferColor: 0x327db9 },
  state = {
    model: { byId: new Map(nodes.map((node) => [node.id, node])) },
    positions: { a: { x: 0, y: 0, z: 0 }, b: { x: 100, y: 0, z: 0 } },
    volumes: [{ id: "a", center: { x: 30, y: 0, z: 20 }, radius: 80 }],
    curves: new Map(),
    labels: [],
  };
scene.add(permanent);
const factsBefore = JSON.stringify({ nodes, positions: state.positions, volumes: state.volumes });
let time = 100,
  scheduled = 0,
  completed = 0,
  reduced = false;
const playback = new SpatialPlayback({
  scene,
  state: () => state,
  project: ({ x, z }) => ({ x, y: z }),
  glyphScale: (_node, _position, size) => size,
  requestFrame: () => scheduled++,
  onEnd: () => completed++,
  now: () => time,
  reducedMotion: () => reduced,
});

playback.start(["call"], new Map(), new Set(["a", "b"]));
assert.equal(playback.pulseRings.length, 2);
assert.equal(playback.pulseRings[0].userData.radius, 80);
assert.equal(playback.pulseRings[1].userData.radius, 37);
assert.equal(playback.pulseRings[0].geometry, playback.pulseRings[1].geometry);
let ringDisposals = 0;
playback.pulseRings[0].geometry.addEventListener("dispose", () => ringDisposals++);
playback.update(200);
assert.equal(playback.animation.start, null, "Animation waits for the actual rendered route");
assert.equal(playback.particles, null);
state.curves.set("call", route);
playback.update(300);
assert.equal(playback.animation.start, 300);
assert.equal(playback.particles.count, 1);
assert.equal(playback.transferPoints[0].x, 0);
playback.update(400);
assert(playback.transferPoints[0].x > 0 && playback.transferPoints[0].x < 100);
const arrow = playback.particles,
  color = new T.Color();
arrow.getColorAt(0, color);
assert.equal(color.getHex(), route.boTransferColor);
for (let now = 500; now <= 1800; now += 100) playback.update(now);
assert.equal(completed, 1, "Completion is reported exactly once");
assert.equal(playback.animation, null);
assert.equal(playback.particles.visible, false);
assert.equal(ringDisposals, 1, "Shared ring geometry is disposed once");
assert.deepEqual(playback.transferPoints, []);

time = 2000;
const transfers = new Map([["call", { reverse: true }]]);
playback.start(["call"], transfers);
playback.update(2000);
assert.equal(playback.transferPoints[0].x, 100, "Return transfer starts at the other endpoint");
playback.update(2100);
assert(playback.transferPoints[0].x < 100);
assert.equal(playback.particles, arrow, "Repeated steps reuse arrow capacity");
playback.stop();
assert.equal(completed, 1, "Manual stop does not fabricate completion");
assert.equal(playback.animation, null);
assert.equal(playback.particles.visible, false);
assert.equal(transfers.get("call").reverse, true);

reduced = true;
playback.start(["call"], new Map());
assert.equal(playback.animation, null, "Reduced-motion preference suppresses visual playback");
reduced = false;
state.curves.clear();
playback.start(["unavailable"], new Map());
playback.update(time + 1801);
assert.equal(playback.animation.start, time + 1801, "Missing routes do not wait forever");
assert.equal(playback.particles.count, 0);

let arrowDisposals = 0,
  permanentDisposals = 0;
arrow.geometry.addEventListener("dispose", () => arrowDisposals++);
permanent.geometry.addEventListener("dispose", () => permanentDisposals++);
playback.dispose();
playback.dispose();
assert.equal(arrowDisposals, 1);
assert.equal(permanentDisposals, 0);
assert.deepEqual(scene.children, [permanent]);
assert.equal(
  JSON.stringify({ nodes, positions: state.positions, volumes: state.volumes }),
  factsBefore,
);
assert(scheduled >= 3);
console.log(
  "PASS: route readiness, reverse transfer, timing, reuse, reduced motion, disposal and unchanged facts",
);
