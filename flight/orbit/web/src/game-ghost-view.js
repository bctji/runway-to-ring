// game-ghost-view.js — the ghost of one's best lap in the picture (game-ghost.js has where it is): a craft's outline in amber, the colour of everything on
// this page that is to be made for, a body, a delta wing and a fin, which nothing can be flown into and which throws no shadow; and a dashed thread from the
// craft to it, so that which of the two is oneself is never a question. It is not the craft's own model: that one is white, drawn once, by the eye's own
// lamps and with its plumes, and a second would be taken for somebody. Near the eye it thins to its edges: one that is a little behind stands between the eye
// and the craft, and was a pane of glass over it. MIT.

import * as THREE from 'three';
import { cross, three, unit } from './frames.js';

const COLOUR = 0xffb35c, SEEN_M = 9000;   // the page's --target; further off than this it is a pixel, and left out
const THIN_M = [45, 130], SKIN = 0.34, DASH_M = 7;   // m from the eye between which its skin comes in; how much of it there is; a dash of the thread, and a gap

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
    this.skin = new THREE.MeshBasicMaterial({ color: COLOUR, transparent: true, opacity: SKIN, depthWrite: false, side: THREE.DoubleSide, fog: false });
    this.line = new THREE.LineBasicMaterial({ color: 0xffe2b8, transparent: true, opacity: 0.95, depthWrite: false, fog: false });
    this.dashes = new THREE.LineDashedMaterial({ color: COLOUR, transparent: true, opacity: 0.7, depthWrite: false, fog: false, dashSize: DASH_M, gapSize: DASH_M });
    this.span = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(6, 3));
    this.thread = new THREE.Line(this.span, this.dashes);
    this.thread.name = 'ghost-thread';
    this.thread.frustumCulled = false;
    this.thread.renderOrder = 5;
    this.thread.visible = false;
    ctx.near.add(this.thread);
    this.group = new THREE.Group();
    this.group.name = 'ghost';
    this.group.add(new THREE.Mesh(this.shape, this.skin), new THREE.LineSegments(this.edges, this.line));
    this.group.traverse((m) => { m.frustumCulled = false; m.renderOrder = 5; });
    this.group.visible = false;
    ctx.near.add(this.group);
    this.basis = new THREE.Matrix4();
  }

  // Each frame: pose: { at, fwd, up }, the site's axes (game-ghost.js, poseOf), or null for none to show; from: the craft's own place, for the thread.
  update(ctx, pose, from = null) {
    const at = pose && ctx.rel(pose.at), far = at ? Math.hypot(...at) : 0;
    this.group.visible = Boolean(at) && far < SEEN_M;
    this.thread.visible = this.group.visible && Boolean(from);
    if (!this.group.visible) return;
    const u = Math.min(1, Math.max(0, (far - THIN_M[0]) / (THIN_M[1] - THIN_M[0])));
    this.skin.opacity = SKIN * u * u * (3 - 2 * u);
    this.line.opacity = 0.35 + 0.6 * u;
    if (from) {
      const p = this.span.attributes.position, a = ctx.rel(from);
      p.setXYZ(0, ...a); p.setXYZ(1, ...at);
      p.needsUpdate = true;
      this.thread.computeLineDistances();
    }
    const fwd = unit(pose.fwd), right = unit(cross(fwd, pose.up)), up = cross(right, fwd);
    this.group.position.set(...at);
    this.group.quaternion.setFromRotationMatrix(this.basis.makeBasis(new THREE.Vector3(...three(right)), new THREE.Vector3(...three(up)), new THREE.Vector3(...three(fwd)).negate()));
  }

  dispose(ctx) {
    ctx.near.remove(this.group, this.thread);
    for (const x of [this.shape, this.edges, this.skin, this.line, this.dashes, this.span]) x.dispose();
  }
}
