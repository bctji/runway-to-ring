// walk-open.js — out in the open world, what the walk borrows from the flight's picture: the Ring as the flight sees it
// (ring.js) and the craft where it stands on its pad (craft.js), placed for the walker's eye and lit by the Sun that
// reaches them there; and the craft's ladder, down, with its hatch open over it. walk-view.js draws them in its two
// passes, with what the walk has of the near world. While a walk is on they stand in a scene of this file's; the flight's
// next frame takes them back. MIT.

import * as THREE from 'three';
import { RING } from './core.js';
import { WALK } from './walk-core.js';
import { carried, cooling, ringDirToSite, siteDirToRing, sunReach } from './walk-math.js';

const SUN = 3.2;                  // as main.js lights the craft above the air
const MARKS = RING.floor - 0.35;  // m from the axis: where the deck's painted marks are drawn (deck-view.js), a step over the floor

// The craft's ladder, in the craft's own axes (x forward, y up, z to the right wing): from its sill by the cockpit down to
// the deck, on the left; and the hatch it leaves by, open, a warm light in it. A stand-in: drawn only while the craft's own
// drawing has no hatch to open (craft.hatch).
function ladder() {
  const g = new THREE.Group();
  g.name = 'walk.ladder';
  const metal = new THREE.MeshStandardMaterial({ color: 0xaeb4bb, roughness: 0.35, metalness: 0.75 });
  const grip = new THREE.MeshStandardMaterial({ color: 0xd8a21c, roughness: 0.6, metalness: 0.1 });
  const x = WALK.ladderX, foot = -WALK.ladderY, top = -1.95, y0 = -3, y1 = -0.05, half = 0.24;   // m
  const lean = Math.atan2(top - foot, y1 - y0), long = Math.hypot(top - foot, y1 - y0);
  const rails = [], rungs = [];
  for (const side of [-1, 1]) rails.push(new THREE.CylinderGeometry(0.022, 0.022, long, 8).translate(side * half, long / 2, 0));
  for (let k = 0; k < 9; k++) rungs.push(new THREE.BoxGeometry(2 * half, 0.03, 0.075).translate(0, 0.22 + (k * (long - 0.36)) / 8, 0));
  const flight = new THREE.Group();
  for (const r of rails) flight.add(new THREE.Mesh(r, metal));
  for (const r of rungs) flight.add(new THREE.Mesh(r, grip));
  for (const side of [-1, 1]) flight.add(new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.02, 0.16).translate(side * half, 0.01, 0), grip));   // its feet
  // the flight's own x is along the craft, its y up the ladder
  flight.position.set(x, y0, foot);
  flight.rotation.x = lean;
  g.add(flight);
  // the hatch: a dark opening in the skin's side, a lit cabin wall within it, and the door swung up over it
  const glow = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 1.15, 0.72) });
  const dark = new THREE.MeshStandardMaterial({ color: 0x14171b, roughness: 0.8, metalness: 0.2 });
  const skin = new THREE.MeshStandardMaterial({ color: 0xcfd2d4, roughness: 0.45, metalness: 0.1 });
  const box = (w, h, d, m, px, py, pz, rx = 0) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(px, py, pz); b.rotation.x = rx; g.add(b); return b; };
  box(0.98, 0.98, 0.06, dark, x, 0.42, -2.0, 0.16);
  box(0.8, 0.8, 0.04, glow, x, 0.42, -2.035, 0.16);
  box(0.98, 0.07, 0.9, skin, x, 1.06, -2.4, -0.45);
  g.traverse((m) => { if (m.isMesh) { m.castShadow = m.receiveShadow = m.material !== glow; } });
  return g;
}

export class OpenStage {
  constructor() {
    this.scene = new THREE.Scene();
    this.sun = new THREE.DirectionalLight(0xffffff, SUN);
    this.sky = new THREE.HemisphereLight(0xb9cdf0, 0x6a675e, 0.3);
    this.scene.add(this.sun, this.sun.target, this.sky);
    this.ladder = ladder();
    this.shadow = -1;
  }

  // The Sun's shadow on the craft, as the flight has it at this tier (main.js, setShadows).
  shadows(size) {
    if (size === this.shadow) return;
    this.shadow = size;
    const L = this.sun;
    L.castShadow = size > 0;
    if (L.shadow.map) { L.shadow.map.dispose(); L.shadow.map = null; }
    L.shadow.mapSize.set(size || 512, size || 512);
    Object.assign(L.shadow.camera, { left: -24, right: 24, top: 24, bottom: -24, near: 200, far: 1000 });
    L.shadow.camera.updateProjectionMatrix();
    L.shadow.bias = -0.0004;
    L.shadow.normalBias = 0.04;
    L.shadow.radius = 2;
  }

  // Everything put where it is for this eye. view: walk-view.js's viewNow; sun, earth: unit, ring frame; lit: the Sun not
  // behind the Earth; o: the walk's readouts.
  place(ctx, view, { sun, lit, litPart, earth, o }) {
    const fr = ctx.frames, s = ctx.core.s, { F0, F } = view, { rel } = ctx, now = ctx.now / 1000, pr = ctx.renderer.getPixelRatio();
    this.shadows(ctx.quality ? ctx.quality.shadowMap : 0);
    const sunSite = fr.three(ringDirToSite(F, sun));
    // the Ring
    ctx.ring.update(rel(F.centre), fr.three(F.y), fr.three(F.x), now, sunSite, lit ? 1 : 0, pr);
    this.ring = ctx.ring.group;
    this.scene.add(this.ring);
    this.ring.visible = true;
    const marks = ctx.ring.spin.getObjectByName('deck-marks');
    if (marks) { const k = (RING.floor - 0.012) / MARKS; marks.scale.set(k, 1, k); }   // the paint down on the plating, under the feet
    // the craft, on its legs
    const craft = ctx.craft;
    craft.group.visible = o.craft > 0.5;
    this.scene.add(craft.group);
    if (o.craft > 0.5) {
      const B = fr.bodyAxes([s.qw, s.qx, s.qy, s.qz]);
      const at = carried(F0, F, [s.siteE, s.siteN, s.siteU], [B.fwd, fr.scale(B.down, -1), B.right]), here = rel(at.P);
      craft.update(here, fr.three(at.axes[0]), fr.three(at.axes[1]), fr.three(at.axes[2]), s, now, pr, fr.three(at.axes[1]));
      if ('hatch' in craft) craft.hatch = 1;
      else if (this.ladder.parent !== craft.group) craft.group.add(this.ladder);
      if (craft.heat === undefined && craft.bellHeat) craft.bellHeat.uniforms.uHeat.value = cooling(s.t - (ctx.core.deck ? ctx.core.deck.tdT : NaN));   // the bells, cooling since it came down
      // its light: the Sun as far as it gets in over the walls to there, and the Earth's and the lamps' from up
      const p = siteDirToRing(F, fr.sub(at.P, F.centre)), up = fr.three(at.axes[1]);
      this.sun.intensity = lit ? SUN * sunReach(p, sun, true) : 0;
      this.sun.target.position.set(...here);
      this.sun.position.set(here[0] + sunSite[0] * 600, here[1] + sunSite[1] * 600, here[2] + sunSite[2] * 600);
      const over = Math.max(0, -(p[0] * earth[0] + p[2] * earth[2]) / Math.hypot(p[0], p[2]));   // how high the Earth stands over the deck
      this.sky.position.set(...up);
      this.sky.intensity = 0.3 + 0.45 * litPart * over;
    }
  }

  // near: the pass from the eye out; whole: the near world is drawn by another, which has the Ring's part of it too.
  render(renderer, camera, near, whole) {
    const ring = this.ring, hide = near && whole && ring;
    if (hide) ring.visible = false;
    renderer.render(this.scene, camera);
    if (hide) ring.visible = true;
  }

  // The walk is over: the flight's things as the flight has them.
  leave(ctx) {
    const marks = ctx.ring && ctx.ring.spin.getObjectByName('deck-marks');
    if (marks) marks.scale.set(1, 1, 1);
    this.ladder.parent?.remove(this.ladder);
    if (ctx.craft && 'hatch' in ctx.craft) ctx.craft.hatch = 0;
  }
}
