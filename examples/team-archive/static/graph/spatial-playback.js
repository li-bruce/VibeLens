/** Own only transient 3D playback resources: pulses, transfer arrows and visual time.
 * Scene facts and routed curves are read through a narrow snapshot callback.
 * The owner retains camera, selection, layout and the business event cursor.
 */
import * as T from "./spatial-three.vendor.js";
import { createTransferClock, transferDuration } from "./playback-appearance.js";
import { transferGeometry } from "./spatial-geometry.js";
import { transferPose } from "./transfer-glyph.js";
import { crossLayerColor } from "./edge-color.js";

const vector = (p) => new T.Vector3(p.x, p.y, p.z);

export class SpatialPlayback {
  constructor({
    scene,
    state,
    project,
    glyphScale,
    requestFrame,
    onEnd,
    now = () => performance.now(),
    reducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches,
  }) {
    Object.assign(this, {
      scene,
      state,
      project,
      glyphScale,
      requestFrame,
      onEnd,
      now,
      reducedMotion,
    });
    this.animation = null;
    this.particles = null;
    this.pulseRings = [];
    this.transferPoints = [];
  }

  start(ids, transfers, owners = new Set()) {
    const state = this.state();
    if (this.reducedMotion()) return;
    this.animation = {
      ids,
      transfers,
      owners,
      start: null,
      clock: createTransferClock(),
      requested: this.now(),
    };
    this.clearPulses();
    let geometry;
    this.pulseRings = [...owners].flatMap((id) => {
      const node = state.model.byId.get(id);
      if (!node) return [];
      const volumes = state.volumes.filter((volume) => volume.id === id);
      const bodies = volumes.length
        ? volumes.map((volume) => ({
            position: volume.center,
            radius: volume.radius,
          }))
        : [
            {
              position: state.positions[id],
              radius: this.glyphScale(node, state.positions[id], 37),
            },
          ];
      return bodies.map((body) => {
        geometry ||= new T.RingGeometry(0.94, 1, 48);
        const ring = new T.Mesh(
          geometry,
          new T.MeshBasicMaterial({
            color: node.color,
            transparent: true,
            opacity: 0.9,
            depthWrite: false,
            depthTest: false,
            side: T.DoubleSide,
          }),
        );
        ring.rotation.x = -Math.PI / 2;
        ring.position.copy(vector(body.position));
        ring.userData.radius = body.radius;
        ring.renderOrder = 24;
        this.scene.add(ring);
        return ring;
      });
    });
    for (const item of state.labels || [])
      if (owners.has(item.id))
        item.el.animate?.([{ opacity: 0.4 }, { opacity: 1 }, { opacity: 1 }], {
          duration: transferDuration,
        });
    this.requestFrame();
  }
  clearPulses() {
    const geometries = new Set();
    for (const ring of this.pulseRings || []) {
      this.scene.remove(ring);
      geometries.add(ring.geometry);
      ring.material.dispose();
    }
    for (const geometry of geometries) geometry.dispose();
    this.pulseRings = [];
  }
  stop() {
    this.clearPulses();
    this.animation = null;
    this.transferPoints = [];
    if (this.particles) this.particles.visible = false;
    this.requestFrame();
  }
  /** Animate retained transfer facts along the same paths as the visible relations. */
  update(now) {
    const { curves } = this.state();
    if (
      this.animation &&
      this.animation.start === null &&
      (!this.animation.ids.length ||
        this.animation.ids.some((id) => curves.has(id)) ||
        now - this.animation.requested > 1800)
    )
      this.animation.start = now;
    if (!this.animation || this.animation.clock.done) {
      const finished = !!this.animation;
      this.clearPulses();
      this.animation = null;
      this.transferPoints = [];
      if (this.particles) this.particles.visible = false;
      if (finished) this.onEnd();
      return;
    }
    if (this.animation.start === null) return;
    const active = this.animation.ids.filter((id) => curves.has(id));
    if (!this.particles || this.particles.instanceMatrix.count < active.length) {
      if (this.particles) {
        this.scene.remove(this.particles);
        this.particles.geometry.dispose();
        this.particles.material.dispose();
      }
      this.particles = new T.InstancedMesh(
        transferGeometry(),
        new T.MeshBasicMaterial({ depthWrite: false, depthTest: false }),
        Math.max(1, active.length),
      );
      this.particles.renderOrder = 25;
      this.scene.add(this.particles);
    }
    this.particles.visible = true;
    this.particles.count = active.length;
    const matrix = new T.Object3D(),
      up = new T.Vector3(0, 1, 0),
      color = new T.Color(),
      progress = this.animation.clock.advance(now);
    for (const ring of this.pulseRings || []) {
      ring.scale.setScalar(ring.userData.radius * (1 + 0.2 * progress));
      ring.material.opacity = 0.4 + 0.55 * Math.sin(Math.PI * progress);
    }
    this.transferPoints = [];
    for (const [i, id] of active.entries()) {
      const curve = curves.get(id);
      const pose = transferPose(
        (position) => curve.getPoint(position),
        progress,
        this.animation.transfers.get(id)?.reverse,
      );
      this.transferPoints.push({
        id,
        ...this.project(pose.point),
        color: curve.boTransferColor,
      });
      matrix.position.copy(pose.point);
      matrix.quaternion.setFromUnitVectors(up, vector(pose.direction));
      matrix.scale.setScalar((2.1 * this.glyphScale(null, pose.point, 29)) / 29);
      matrix.updateMatrix();
      this.particles.setMatrixAt(i, matrix.matrix);
      this.particles.setColorAt(i, color.setHex(curve.boTransferColor ?? crossLayerColor));
    }
    this.particles.instanceMatrix.needsUpdate = true;
    if (this.particles.instanceColor) this.particles.instanceColor.needsUpdate = true;
    this.particles.computeBoundingSphere();
  }

  /** Dispose only resources allocated here; shared scene geometry stays with its owner. */
  dispose() {
    this.clearPulses();
    this.animation = null;
    this.transferPoints = [];
    if (this.particles) {
      this.scene.remove(this.particles);
      this.particles.geometry.dispose();
      this.particles.material.dispose();
      this.particles = null;
    }
  }
}
