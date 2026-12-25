// game-gates.js — the frames a job asks to be flown through (orbit_job.h, OC_ASK_GATE), drawn where the core judges them: four bars, as wide and as
// high as the frame is, and rails before and behind it that show which way it is gone through, either way being good. The next one bright, the others
// faint, those done gone. MIT.

import * as THREE from 'three';
import { three } from './frames.js';

const THICK = 0.9, RAILS = 95;   // m: a bar's side; how far the rails go before and behind
const COLOUR = 0xffb35c;         // the page's --target
const D = Math.PI / 180;

export class Gates {
  constructor(ctx, job) {
    this.box = new THREE.BoxGeometry(1, 1, 1);
    this.all = job.asks.map((q, row) => ({ q, row })).filter(({ q }) => q.ask === 'gate').map(({ q, row }) => {
      const g = new THREE.Group(), frame = new THREE.MeshBasicMaterial({ color: COLOUR, transparent: true, depthWrite: false, fog: false }), rail = frame.clone();
      const bar = (material, x, y, z, w, h, d) => { const m = new THREE.Mesh(this.box, material); m.position.set(x, y, z); m.scale.set(w, h, d); g.add(m); };
      for (const s of [-1, 1]) {
        bar(frame, 0, s * q.high, 0, 2 * q.wide + THICK, THICK, THICK);
        bar(frame, s * q.wide, 0, 0, THICK, 2 * q.high + THICK, THICK);
        for (const t of [-1, 1]) for (let i = 1; i <= 6; i++) bar(rail, s * q.wide, -q.high, (t * RAILS * (i - 0.25)) / 6, THICK * 0.6, THICK * 0.6, (RAILS / 6) * 0.55);
      }
      // its own axes: across, up, and the way through
      const across = new THREE.Vector3(...three([Math.cos(q.way * D), -Math.sin(q.way * D), 0])), up = new THREE.Vector3(0, 1, 0);
      g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(across, up, new THREE.Vector3().crossVectors(across, up)));
      g.frustumCulled = false;
      ctx.near.add(g);
      return { g, frame, rail, row, at: [q.e, q.n, q.u], must: q.must };
    });
  }

  // Each frame: next, the row to do next, counted from 1; stands: how each row does.
  update(ctx, next, stands) {
    for (const { g, frame, rail, row, at, must } of this.all) {
      const now = next === row + 1, soon = !now && next > 0 && stands[row] === 0 && must !== undefined;
      g.visible = now || soon;
      if (!g.visible) continue;
      g.position.set(...ctx.rel(at));
      frame.opacity = now ? 0.92 : 0.3;
      rail.opacity = now ? 0.6 : 0.14;
    }
  }

  dispose(ctx) {
    for (const { g, frame, rail } of this.all) { ctx.near.remove(g); frame.dispose(); rail.dispose(); }
    this.box.dispose();
    this.all = [];
  }
}
