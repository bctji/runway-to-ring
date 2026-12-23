// What stands on the flight deck's aprons, drawn (ring-yard-plan.js says what and where): all that stands still in one
// mesh, the tugs that move in another. The parked craft are the page's own, by its own shape's functions
// (craft-shape.js), cut coarse. MIT.

import * as THREE from 'three';
import { RF } from './ring-land.js';
import { HALF, RING_LIGHT, RING_OUT } from './ring-light.js';
import { boxShades } from './ring-built.js';
import { halfSpan, lowY, topY } from './craft-shape.js';
import { HAULS, hauls, yard } from './ring-yard-plan.js';

const f = (x) => { const t = Number(x).toFixed(6).replace(/0+$/, ''); return t.endsWith('.') ? `${t}0` : t; };
const LOOK = { metal: 0, skin: 1, dark: 2, glass: 3, lamp: 4, pod: 5, tank: 6, stripes: 7 };

const VERTEX = /* glsl */ `
  ${RING_LIGHT}
  attribute vec4 aLook;        // what it is made of, and its colour
  attribute vec3 aOn;          // where on it, m
  #ifdef MOVES
  attribute vec4 aFoot;        // its middle on the deck, the Ring's frame; which way it faces, rad from spinward toward +y
  #endif
  varying vec3 vPos;
  varying vec3 vN;
  varying vec3 vOn;
  flat varying float vLook;
  varying vec3 vTint;
  varying vec3 vFill;
  varying float vVis;
  void main() {
    vec3 p = position;
    vN = normal;
  #ifdef MOVES
    vec3 up = upAt(aFoot.xyz), spin = vec3(-up.z, 0.0, up.x), axis = vec3(0.0, 1.0, 0.0);
    float c = cos(aFoot.w), s = sin(aFoot.w);
    vec3 ahead = spin * c + axis * s, aside = axis * c - spin * s;
    p = aFoot.xyz + ahead * position.x + aside * position.z + up * position.y;
    vN = ahead * normal.x + aside * normal.z + up * normal.y;
  #endif
    vPos = p;
    vOn = aOn;
    vLook = aLook.x;
    vTint = aLook.yzw;
    vVis = sunReach(p, ${f(HALF)});
    vFill = fillLight(p, vN);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }
`;
const FRAGMENT = /* glsl */ `
  ${RING_LIGHT}
  varying vec3 vPos;
  varying vec3 vN;
  varying vec3 vOn;
  flat varying float vLook;
  varying vec3 vTint;
  varying vec3 vFill;
  varying float vVis;
  void main() {
    vec3 n = normalize(vN), v = normalize(uEye - vPos), up = upAt(vPos), albedo = vTint, emit = vec3(0.0);
    if (dot(n, v) < 0.0) n = -n;
    float vis = vVis, night = dusk(dot(up, uSun)), gloss = 0.15, px = max(fwidth(vOn.x) + fwidth(vOn.y), 1e-3), fine = 1.0 - smoothstep(0.08, 0.6, px);
    if (vLook > 0.5 && vLook < 1.5) {          // a craft's skin: white above, dark tiles below, a dark nose and edges
      albedo = mix(vec3(0.045, 0.047, 0.052), vec3(0.74, 0.735, 0.72), smoothstep(-0.62, -0.5, vOn.y));
      albedo = mix(albedo, vec3(0.05), smoothstep(14.2, 14.4, vOn.x));
      albedo = mix(albedo, vTint, step(abs(vOn.x + 9.2), 0.55) * step(-0.4, vOn.y));
      float canopy = step(7.6, vOn.x) * step(vOn.x, 12.7) * step(1.02 - 0.1 * abs(vOn.x - 10.0), vOn.y) * step(abs(vOn.z), 0.86);
      albedo = mix(albedo, vec3(0.03, 0.035, 0.045), canopy);
      gloss = mix(0.35, 1.0, canopy);
      albedo *= 1.0 - 0.18 * fine * max(step(0.97, fract(vOn.x / 1.7)), step(0.97, fract(vOn.z / 1.3)));
    } else if (vLook > 1.5 && vLook < 2.5) albedo = vec3(0.045, 0.047, 0.05);
    else if (vLook > 2.5 && vLook < 3.5) { albedo = vec3(0.03, 0.04, 0.05); emit = vec3(1.0, 0.8, 0.5) * night * 0.8; gloss = 1.0; }
    else if (vLook > 3.5 && vLook < 4.5) { albedo = vec3(0.6); emit = vTint * mix(0.25, 1.0, night); }
    else if (vLook > 4.5 && vLook < 5.5) {     // a pod: ribbed sides, a pale label, its corners
      albedo *= 0.86 + 0.14 * step(0.5, fract(vOn.x / 0.42)) * fine + 0.07 * (1.0 - fine);
      albedo = mix(albedo, vec3(0.62), step(abs(vOn.x), 0.9) * step(abs(vOn.y - 1.35), 0.42) * 0.8);
      albedo *= 1.0 - 0.45 * step(0.94, abs(vOn.x) / 3.2) * fine;
    } else if (vLook > 5.5 && vLook < 6.5) { albedo = mix(vTint, vec3(0.75, 0.42, 0.05), step(abs(vOn.y - 4.2), 0.35)); gloss = 0.8; }
    else if (vLook > 6.5) albedo = mix(vec3(0.6, 0.42, 0.04), vec3(0.03), step(0.5, fract((vOn.x + vOn.y) / 1.6)));
    float ao = 0.62 + 0.38 * smoothstep(-0.4, 2.4, dot(vec3(0.0, 1.0, 0.0), vec3(0.0, ${f(RF)} - length(vPos.xz), 0.0)));
    vec3 r = reflect(-v, n);
    vec3 colour = albedo * (uSunLight * max(dot(n, uSun), 0.0) * vis + vFill * ao + vec3(1.0, 0.94, 0.82) * night * 0.16 * (0.4 + 0.6 * max(dot(n, up), 0.0))) + emit;
    colour += gloss * (0.03 + 0.5 * graze(max(dot(n, v), 0.0))) * (uSunLight * vis * 7.0 * pow(max(dot(r, uSun), 0.0), 90.0) + vFill * 0.5);
    ${RING_OUT}
  }
`;

// Triangles in a thing's own axes: x the way it faces, y up, z to its side. put(): laid on the deck, turned, or left there.
class Things {
  constructor() { this.pos = []; this.nor = []; this.look = []; this.on = []; this.idx = []; this.at = (p) => p; this.dir = (n) => n; }
  on_(s, c, turn) {
    const t = s / RF, up = [-Math.sin(t), 0, -Math.cos(t)], spin = [Math.cos(t), 0, -Math.sin(t)], o = [RF * Math.sin(t), c, RF * Math.cos(t)], ca = Math.cos(turn), sa = Math.sin(turn);
    const X = [spin[0] * ca, sa, spin[2] * ca], Z = [-spin[0] * sa, ca, -spin[2] * sa];
    this.dir = ([x, y, z]) => [0, 1, 2].map((i) => X[i] * x + up[i] * y + Z[i] * z);
    this.at = (p) => { const d = this.dir(p); return [o[0] + d[0], o[1] + d[1], o[2] + d[2]]; };
  }
  quad(pts, look, tint, on = pts) {
    const o = this.pos.length / 3, d = (a, b) => [0, 1, 2].map((i) => b[i] - a[i]), a = d(pts[0], pts[1]), b = d(pts[0], pts[pts.length - 1]), n = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], l = Math.hypot(...n) || 1;
    pts.forEach((p, i) => { this.pos.push(...this.at(p)); this.nor.push(...this.dir(n.map((x) => x / l))); this.look.push(look, ...tint); this.on.push(...on[i]); });
    this.idx.push(o, o + 1, o + 2);
    if (pts.length > 3) this.idx.push(o, o + 2, o + 3);
  }
  box(x0, x1, y0, y1, z0, z1, look, tint, bottom = false) {
    const q = (...p) => this.quad(p, look, tint);
    q([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]); q([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]);
    q([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]); q([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]);
    q([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]);
    if (bottom) q([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]);
  }
  // a surface of points(u, v) -> [x, y, z], smooth, nu by nv cells
  sheet(nu, nv, look, tint, point) {
    const o = this.pos.length / 3, e = 1e-3;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const u = i / nu, v = j / nv, p = point(u, v), a = point(Math.min(1, u + e), v), b = point(Math.max(0, u - e), v), c = point(u, Math.min(1, v + e)), d = point(u, Math.max(0, v - e));
      const x = [0, 1, 2].map((k) => a[k] - b[k]), y = [0, 1, 2].map((k) => c[k] - d[k]), n = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]], l = Math.hypot(...n) || 1;
      this.pos.push(...this.at(p)); this.nor.push(...this.dir(n.map((q) => q / l))); this.look.push(look, ...tint); this.on.push(...p);
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = o + j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; this.idx.push(a, b, c, b, d, c); }
  }
  geometry(G = new THREE.BufferGeometry()) {
    G.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    G.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    G.setAttribute('aLook', new THREE.Float32BufferAttribute(this.look, 4));
    G.setAttribute('aOn', new THREE.Float32BufferAttribute(this.on, 3));
    G.setIndex(this.idx);
    return G;
  }
}

const YELLOW = [0.6, 0.41, 0.045], STEEL = [0.36, 0.37, 0.38], BANDS = [[0.5, 0.1, 0.05], [0.06, 0.2, 0.36], [0.07, 0.3, 0.26], [0.45, 0.3, 0.05]], PODS = [[0.5, 0.49, 0.46], [0.42, 0.12, 0.06], [0.07, 0.2, 0.33], [0.5, 0.34, 0.05], [0.1, 0.25, 0.2]];

// a craft on its wheels (craft-shape.js: they touch 3 m under its middle), its fins, its two mouths
function craft(G, own, fine) {
  const nx = fine ? 22 : 10, nz = fine ? 12 : 6, band = BANDS[Math.floor(own * 3.999)], X = (u) => 15.9 - 31.2 * u;
  for (const [face, up] of [[topY, 1], [lowY, 0]]) G.sheet(nx, nz, LOOK.skin, band, (u, v) => { const x = X(u), z = (up ? 1 - 2 * v : 2 * v - 1) * halfSpan(x) * 0.995; return [x, 3 + face(x, z) + (up ? 0 : 0), z]; });
  for (const g of [-1, 1]) {
    const P = [[-10.6, 4.3, g * 4.1], [-15.2, 4.3, g * 4.1], [-16.2, 8.1, g * 5.6], [-14.2, 8.1, g * 5.6]];
    G.quad(P, LOOK.metal, [0.7, 0.695, 0.68]);
    G.quad([P[3], P[2], P[1], P[0]].map(([x, y, z]) => [x, y, z + g * 0.12]), LOOK.metal, band);
    G.sheet(fine ? 10 : 6, 1, LOOK.dark, STEEL, (u, v) => { const a = u * 6.2832; return [-15.4 - 2.4 * v, 3.05 + (1.05 - 0.15 * v) * Math.sin(a), g * 1.35 + (1.05 - 0.15 * v) * Math.cos(a)]; });
    G.box(-3.4, -2.6, 0, 2.4, g * 3.5 - 0.22, g * 3.5 + 0.22, LOOK.dark, STEEL);
  }
  G.box(9.7, 10.3, 0, 2.6, -0.2, 0.2, LOOK.dark, STEEL);
}
function pod(G, tint, y = 0) { G.box(-3.2, 3.2, y, y + 2.6, -1.3, 1.3, LOOK.pod, tint, true); }
function tug(G) {
  G.box(-2.3, 2.3, 0.4, 1.05, -1.15, 1.15, LOOK.metal, YELLOW, true);
  G.box(-0.4, 1.3, 1.05, 1.75, -0.8, 0.8, LOOK.glass, STEEL);
  G.box(-0.5, 1.4, 1.75, 1.85, -0.9, 0.9, LOOK.metal, YELLOW);
  for (const x of [-1.5, 1.5]) for (const z of [-1.05, 1.05]) G.box(x - 0.42, x + 0.42, 0, 0.8, z - 0.16, z + 0.16, LOOK.dark, STEEL);
  G.box(0.3, 0.6, 1.85, 2.05, -0.15, 0.15, LOOK.lamp, [9, 4.5, 0.5]);
}

export class Yard {
  // maps: the land's (ring-open.js), which the shades ask; q: the tier's (OPEN_TIERS)
  constructor(light, maps, q, tier) {
    this.group = new THREE.Group();
    const G = new Things(), fine = tier > 0, list = yard().filter((o) => fine || (o.kind !== 'stairs' && o.kind !== 'pod') || o.own < 0.5);
    for (const o of list) {
      G.on_(o.s, o.c, o.turn);
      if (o.kind === 'craft') craft(G, o.own, fine);
      else if (o.kind === 'pod') pod(G, PODS[Math.floor(o.own * 4.999)], o.h - 2.7);
      else if (o.kind === 'tug') tug(G);
      else if (o.kind === 'tank') {
        G.sheet(fine ? 14 : 8, fine ? 9 : 5, LOOK.tank, [0.72, 0.72, 0.7], (u, v) => { const a = -u * 6.2832, e = (v - 0.5) * Math.PI; return [3.5 * Math.cos(e) * Math.cos(a), 4.9 + 3.5 * Math.sin(e), 3.5 * Math.cos(e) * Math.sin(a)]; });
        for (const [x, z] of [[2.2, 2.2], [-2.2, 2.2], [2.2, -2.2], [-2.2, -2.2]]) G.box(x - 0.16, x + 0.16, 0, 4.2, z - 0.16, z + 0.16, LOOK.metal, STEEL);
      } else if (o.kind === 'mast') {
        G.box(-0.35, 0.35, 0, 16.4, -0.35, 0.35, LOOK.metal, [0.5, 0.505, 0.51]);
        G.box(-0.3, 0.3, 16.4, 17, -4.5, 4.5, LOOK.metal, [0.5, 0.505, 0.51]);
        for (const z of [-4, -2.4, -0.8, 0.8, 2.4, 4]) G.quad([[0.31, 16.35, z - 0.55], [0.31, 16.35, z + 0.55], [0.75, 17, z + 0.55], [0.75, 17, z - 0.55]], LOOK.lamp, [9, 8.4, 7.2]);
      } else if (o.kind === 'screen') {   // plates raked back, on props
        const g = o.c > 0 ? 1 : -1;
        G.quad([[-15, 0.1, -g * 1.2], [15, 0.1, -g * 1.2], [15, 3.4, g * 0.7], [-15, 3.4, g * 0.7]], LOOK.stripes, YELLOW);
        for (let x = -14; x <= 14; x += 7) G.box(x - 0.12, x + 0.12, 0, 2.9, Math.min(g * 0.7, g * 1.1), Math.max(g * 0.7, g * 1.1), LOOK.metal, STEEL);
      } else if (o.kind === 'stairs') {
        for (let i = 0; i < 8; i++) G.box(-2.75 + i * 0.6, -2.15 + i * 0.6, 0.3 + i * 0.35, 0.42 + i * 0.35, -0.7, 0.7, LOOK.metal, YELLOW);
        G.box(2.05, 2.75, 2.9, 3.05, -0.8, 0.8, LOOK.metal, YELLOW);
        for (const z of [-0.74, 0.74]) G.quad([[-2.75, 1.2, z], [-2.75, 1.32, z], [2.1, 4.15, z], [2.1, 4.03, z]], LOOK.metal, YELLOW);
      }
    }
    const material = (defines) => new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, defines: { TIER: tier, ...defines }, side: THREE.DoubleSide, uniforms: { ...light } });
    this.still = new THREE.Mesh(G.geometry(), material({}));
    this.still.name = 'open.yard';
    // under way: a tug and its two trucks, one shape, as many times as there are of them
    const H = new Things();
    tug(H);
    for (const [k, x] of [[0, -7.2], [1, -14.6]]) { H.at = (p) => [p[0] + x, p[1], p[2]]; H.box(-3.3, 3.3, 0.55, 0.8, -1.2, 1.2, LOOK.dark, STEEL, true); pod(H, PODS[1 + 2 * k], 0.8); H.at = (p) => p; }
    const M = H.geometry(new THREE.InstancedBufferGeometry());
    this.foot = new THREE.InstancedBufferAttribute(new Float32Array(HAULS * 2 * 4), 4).setUsage(THREE.DynamicDrawUsage);
    M.setAttribute('aFoot', this.foot);
    M.instanceCount = HAULS * 2;
    this.moving = new THREE.Mesh(M, material({ MOVES: 1 }));
    this.moving.name = 'open.hauls';
    // their shadows: a box each, about as big as the thing
    const SIZE = { craft: [27, 8.5, 3.9], pod: [6.4, 2.6, 0], tug: [4.6, 2.3, 1.6], tank: [6, 6, 7.6], mast: [0.7, 0.7, 16], screen: [30, 2.2, 3], stairs: [5.5, 1.5, 1.8] };
    const cast = list.filter((o) => o.kind !== 'pod' || o.h < 2.8), n = cast.length + HAULS * 2;
    this.at = { aFoot: new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage), aSize: new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4) };
    cast.forEach((o, i) => {
      const a = o.s / RF, [l, w, h] = SIZE[o.kind], tall = o.kind === 'pod' ? Math.max(...list.filter((q) => q.kind === 'pod' && Math.abs(q.s - o.s) < 1 && q.c === o.c).map((q) => q.h)) : h;
      this.at.aFoot.array.set([RF * Math.sin(a), o.c, RF * Math.cos(a), o.turn], i * 4);
      this.at.aSize.array.set([l, w, tall, 0], i * 4);
    });
    this.cast = cast.length;
    for (let i = 0; i < HAULS * 2; i++) this.at.aSize.array.set([22, 2.5, 2.8, 0], (this.cast + i) * 4);
    this.shade = boxShades(light, maps, tier, this.at, HALF);
    this.shade.geometry.instanceCount = n;
    this.shade.name = 'open.shade.yard';
    for (const m of [this.still, this.moving, this.shade]) { m.frustumCulled = false; this.group.add(m); }
    const mid = yard().reduce((t, o) => t + o.s, 0) / yard().length / RF;
    this.mid = [RF * Math.sin(mid), 0, RF * Math.cos(mid)];
    this.far = q.yardFar;
    this.last = NaN;
  }

  // where the tugs are at the flight's time t, for an eye in the Ring's frame
  refresh(eye, t) {
    this.group.visible = Math.hypot(eye.x - this.mid[0], eye.y, eye.z - this.mid[2]) < this.far;
    if (!this.group.visible || t === this.last) return;
    this.last = t;
    hauls(t).forEach((h, i) => {
      const a = h.s / RF, turn = h.way > 0 ? 0 : Math.PI, b = (h.s - h.way * 7.3) / RF;
      this.foot.array.set([RF * Math.sin(a), h.c, RF * Math.cos(a), turn], i * 4);
      this.at.aFoot.array.set([RF * Math.sin(b), h.c, RF * Math.cos(b), turn], (this.cast + i) * 4);
    });
    this.foot.needsUpdate = this.at.aFoot.needsUpdate = true;
  }

  dispose() { for (const m of [this.still, this.moving, this.shade]) { m.geometry.dispose(); m.material.dispose(); } }
}
