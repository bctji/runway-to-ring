// game-stones.js — the stones off the Ring on the page (orbit_stones.h; stones-shape.js has what they look like): where the core has them, turning, lit as whatever is near is; the
// snow that the drive's plume beats off one, which is how one sees that it is in it; and what the job's line and its mark say of the next. MIT.

import * as THREE from 'three';
import { three } from './frames.js';
import { seeded } from './fx-math.js';
import { stoneShape, turned } from './stones-shape.js';

const FLAKES = 420, LASTS = 2.6;   // specks of snow at once, and s each is seen

export class Stones {
  constructor(ctx, many) {
    this.all = Array.from({ length: many }, (_, i) => {
      const shape = stoneShape(i, ctx.quality.name === 'low' ? 3 : 4), g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(shape.at, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(shape.tint, 3));
      g.setIndex(shape.index);
      g.computeVertexNormals();
      const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.96, metalness: 0 }));
      m.frustumCulled = false;
      m.visible = false;
      ctx.near.add(m);
      return m;
    });
    // the snow: a ring of specks, each from where on the stone the plume struck, off with it
    const at = new Float32Array(FLAKES * 3), age = new Float32Array(FLAKES).fill(9);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(at, 3));
    g.setAttribute('aAge', new THREE.BufferAttribute(age, 1));
    this.snow = new THREE.Points(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { uHigh: { value: 600 } },
      vertexShader: 'attribute float aAge; varying float vShow; uniform float uHigh; void main() { vec4 p = modelViewMatrix * vec4(position, 1.0); vShow = aAge < 1.0 ? (1.0 - aAge) * min(1.0, aAge * 12.0) : 0.0; gl_Position = projectionMatrix * p; gl_PointSize = clamp(uHigh * (0.35 + 1.5 * aAge) / max(1.0, -p.z), 1.0, 60.0); }',
      fragmentShader: 'varying float vShow; void main() { float r = length(gl_PointCoord - 0.5) * 2.0; float a = vShow * 0.34 * smoothstep(1.0, 0.1, r); if (a < 0.004) discard; gl_FragColor = vec4(vec3(0.93, 0.96, 1.0) * 0.9, a); }',
    }));
    this.snow.frustumCulled = false;
    this.snow.visible = false;
    ctx.near.add(this.snow);
    this.flakes = Array.from({ length: FLAKES }, () => ({ p: [0, 0, 0], v: [0, 0, 0], age: 9, on: 0 }));
    this.turn = 0;      // the next speck to be used again
    this.due = 0;
    this.t = null;
  }

  // Each frame. k: the core's readouts of them (STONES_OUT).
  update(ctx, k) {
    const t = ctx.s.t, dt = this.t === null || t < this.t || t - this.t > 0.5 ? 0 : t - this.t;
    this.t = t;
    let lit = -1;
    for (const [i, m] of this.all.entries()) {
      m.visible = i < Math.round(k.n) && !(k[`gone${i}`] > 0.5);
      if (!m.visible) continue;
      m.position.set(...ctx.rel([k[`e${i}`], k[`n${i}`], k[`u${i}`]]));
      m.scale.setScalar(k[`radius${i}`]);
      const { axis, angle } = turned(i, t);
      m.quaternion.setFromAxisAngle(new THREE.Vector3(...axis), angle);
      const push = k[`push${i}`];
      m.material.emissive.setRGB(0.16, 0.3, 0.62).multiplyScalar(Math.min(1.2, push * 9));   // the plume's own light on it
      if (push > 2e-3 && (lit < 0 || push > k[`push${lit}`])) lit = i;
    }
    // the specks: as many a second as the plume it stops, in the stone's own place, so that they stay by it as the eye moves
    if (lit >= 0) {
      const from = [ctx.P[0] - k[`e${lit}`], ctx.P[1] - k[`n${lit}`], ctx.P[2] - k[`u${lit}`]], l = Math.hypot(...from) || 1, way = from.map((x) => x / l), radius = k[`radius${lit}`];
      this.due += dt * Math.min(FLAKES / LASTS, 60 + 1500 * k[`push${lit}`]);
      while (this.due >= 1) {
        this.due -= 1;
        const q = this.turn++ % FLAKES, f = this.flakes[q], a = [0, 1, 2].map((c) => seeded(this.turn, 200 + c) * 2 - 1), n = a.map((x, c) => x * 0.95 + way[c] * 1.1), nl = Math.hypot(...n) || 1, side = n.map((x) => x / nl);
        // off the side that faces the bells, out and round it, and away with the blast
        const along = side.reduce((x, y, c) => x + y * way[c], 0), rim = side.map((x, c) => x - along * way[c]);
        f.p = side.map((x) => x * radius * 0.98);
        f.v = rim.map((x, c) => x * (9 + 12 * seeded(this.turn, 210)) - way[c] * (5 + 26 * seeded(this.turn, 211)));
        f.age = 0;
        f.on = lit;
      }
    }
    let seen = false;
    const at = this.snow.geometry.attributes.position, age = this.snow.geometry.attributes.aAge, eye = this.all[lit >= 0 ? lit : this.last ?? 0];
    if (lit >= 0) this.last = lit;
    this.flakes.forEach((f, q) => {
      if (f.age >= 1) { age.array[q] = 9; return; }
      f.age += dt / LASTS;
      f.p = f.p.map((x, c) => x + f.v[c] * dt);
      const i = f.on, o = three(f.p), base = this.all[i].position;
      at.array[3 * q] = base.x + o[0] - eye.position.x; at.array[3 * q + 1] = base.y + o[1] - eye.position.y; at.array[3 * q + 2] = base.z + o[2] - eye.position.z;
      age.array[q] = f.age;
      seen = true;
    });
    this.snow.visible = seen;
    if (seen) { this.snow.position.copy(eye.position); at.needsUpdate = age.needsUpdate = true; this.snow.material.uniforms.uHigh.value = ctx.renderer ? ctx.renderer.domElement.height * 0.9 : 600; }
  }

  dispose(ctx) {
    for (const m of this.all) { ctx.near.remove(m); m.geometry.dispose(); m.material.dispose(); }
    ctx.near.remove(this.snow);
    this.snow.geometry.dispose();
    this.snow.material.dispose();
  }
}

// ---- what is said of the next one ------------------------------------------------------------------------------------------

const TURNS = 12.6, SURE = 14;   // s to turn the craft about, and m to spare as it stops

/** One line on how to go about the next stone, by where the craft is with it: k: the readouts; s: the craft's; sas: what holds it (SAS); push: m/s2 the whole drive gives it. */
export function stoneHint(k, s, SAS, { touch = false, push = 16 } = {}) {
  const i = Math.round(k.next) - 1;
  if (i < 0) return '';
  const range = k[`range${i}`], closing = k[`closing${i}`], sas = Math.round(s.sas), at = touch ? 'HOLD: the Ring' : '4', about = touch ? 'HOLD: retrograde' : '3', go = touch ? 'THR' : '=';
  const stops = (closing * closing) / (2 * 0.92 * push) + SURE + 0.4 * closing;
  if (sas === SAS.retrograde) {
    if (closing > 1 && range + 18 < stops + 1.2 * closing) return `${go}, now: brake, and blow it off · keep it on past the stop`;
    if (closing > 1) return `the bells at it · ${go} as it gets near: ${Math.max(0, (range + 18 - stops) / closing).toFixed(0)} s`;
    return k[`push${i}`] > 0.004 ? `${go}: keep it on, it is going` : `${at}: the nose at it, and in again`;
  }
  if (closing * TURNS + stops > range + 18 && closing > 6) return `${about}, now: turn the bells to it`;
  if (sas === SAS.target) return closing > 12 ? `${about}: turn the bells to it, in good time` : `${go}, two or three seconds: off you go`;
  return `${at}: the nose at the next stone`;
}
