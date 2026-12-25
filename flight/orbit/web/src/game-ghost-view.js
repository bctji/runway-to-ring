// game-ghost-view.js — the ghost of one's best lap in the picture (game-ghost.js has where it is): a craft's outline in pale light, a body, a delta wing and
// a fin, which nothing can be flown into and which throws no shadow. It is not the craft's own model: that one is drawn once, by the eye's own lamps and
// with its plumes, and a second would be taken for somebody. MIT.

import * as THREE from 'three';
import { cross, three, unit } from './frames.js';

const COLOUR = 0xa8dcff, SEEN_M = 9000;   // further off than this it is a pixel, and left out

// Its shape, in its own axes: x to the right, y up, z back, m.
function outline() {
  const tri = [], nose = [0, 0.3, -14], tail = [0, 0.6, 12.5];
  const face = (a, b, c) => tri.push(...a, ...b, ...c);
  const ring = [[0, 2.1], [1.7, 0.9], [1.5, -0.9], [-1.5, -0.9], [-1.7, 0.9]].map(([x, y]) => [x, y, 2]);   // the body's widest, a third of the way back
  ring.forEach((p, i) => { const q = ring[(i + 1) % ring.length]; face(nose, p, q); face(tail, q, p); });
  for (const s of [-1, 1]) face([s * 1.2, -0.3, -4], [s * 9, -0.2, 9.5], [s * 1.2, -0.3, 11]);   // the wing
  face([0, 1.5, 4], [0, 6.2, 12], [0, 1.2, 11.5]);                                                // the fin
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(tri, 3));
  return g;
}

export class GhostView {
  constructor(ctx) {
    this.shape = outline();
    this.edges = new THREE.EdgesGeometry(this.shape, 12);
    this.skin = new THREE.MeshBasicMaterial({ color: COLOUR, transparent: true, opacity: 0.2, depthWrite: false, side: THREE.DoubleSide, fog: false, blending: THREE.AdditiveBlending });
    this.line = new THREE.LineBasicMaterial({ color: COLOUR, transparent: true, opacity: 0.85, depthWrite: false, fog: false });
    this.group = new THREE.Group();
    this.group.name = 'ghost';
    this.group.add(new THREE.Mesh(this.shape, this.skin), new THREE.LineSegments(this.edges, this.line));
    this.group.traverse((m) => { m.frustumCulled = false; m.renderOrder = 5; });
    this.group.visible = false;
    ctx.near.add(this.group);
    this.basis = new THREE.Matrix4();
  }

  // Each frame: pose: { at, fwd, up }, the site's axes (game-ghost.js, poseOf), or null for none to show.
  update(ctx, pose) {
    const at = pose && ctx.rel(pose.at);
    this.group.visible = Boolean(at) && Math.hypot(...at) < SEEN_M;
    if (!this.group.visible) return;
    const fwd = unit(pose.fwd), right = unit(cross(fwd, pose.up)), up = cross(right, fwd);
    this.group.position.set(...at);
    this.group.quaternion.setFromRotationMatrix(this.basis.makeBasis(new THREE.Vector3(...three(right)), new THREE.Vector3(...three(up)), new THREE.Vector3(...three(fwd)).negate()));
  }

  dispose(ctx) {
    ctx.near.remove(this.group);
    for (const x of [this.shape, this.edges, this.skin, this.line]) x.dispose();
  }
}
