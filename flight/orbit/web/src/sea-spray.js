// sea-spray.js — water in the air: spray in soft puffs, each born once at a place and a time with a way to go and from then on worked out by the
// graphics card from its age, falling as drops do; and the spindrift the great wave's crest leaves streaming behind it. Lit as the sea is
// (sea-water.js), and against the Sun bright, for drops throw light on ahead. What raises it is worked out here too, from the core's
// readouts and from seeds: the jets where they strike the water, the craft's own weight and its shock at speed. No random number is unseeded. MIT.

import * as THREE from 'three';
import { AIR_GLSL } from './earth-air.js';
import { PRINT_GLSL, SKY_VIEW_GLSL } from './earth-sky.js';
import { RE } from './frames.js';
import { seeded } from './fx-math.js';
import { GREAT } from './sea-level.js';
import { WAVES_GLSL } from './sea-water.js';

const f = (x) => { const t = String(x); return /[.e]/.test(t) ? t : `${t}.0`; };

// ---- what raises it ------------------------------------------------------------------------------------------------

const smooth = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Where the drive's jet strikes the water, and how hard, Pa: over: m of the bells over it; down: the sine of how far under the level it points; thrust: N. */
export function jetOn({ over, down, thrust }) {
  if (!(down > 0.02) || !(thrust > 0) || !(over > 0)) return { way: Infinity, wide: 0, push: 0 };
  const way = over / down, wide = 1.3 + 0.11 * way;
  return { way, wide, push: thrust / (Math.PI * wide * wide) };
}
/** How hard the craft presses on the water under it as it goes over, Pa: its weight, spread as wide as it is high; and past Mach 1 the nose's shock (Whitham's far field). */
export function pressOn({ over, load, mach }) {
  if (!(over > 0) || over > 400) return 0;
  const lift = load / (2 * Math.PI * Math.max(over, 5) ** 2);
  const shock = mach > 1 ? 0.06 * 101325 * (mach * mach - 1) ** 0.125 * (33 / Math.max(over, 5)) ** 0.75 * smooth(1, 1.015, mach) : 0;
  return lift + shock;
}
/** How much spray that raises, 0 to 1: none under a breeze's push, all under a gale's. */
export const raised = (push) => smooth(260, 2600, push);

// ---- the puffs -----------------------------------------------------------------------------------------------------

const LIT = /* glsl */ `
  uniform vec3 uSun;
  uniform float uSunE;
  uniform float uEyeHigh;
  uniform vec3 uEyeUp;
  const float RE = ${RE.toFixed(1)};
  const float PI = 3.14159265;
  ${AIR_GLSL}
  ${SKY_VIEW_GLSL}
  ${PRINT_GLSL}
  // Drops in the air, at rel from the eye: what they send there of the Sun and the sky. shade: how much of the Sun's light comes to them.
  vec3 dropsLit(vec3 rel, float shade) {
    vec3 d = normalize(rel), up = normalize(uEyeUp * (RE + uEyeHigh) + rel), T;
    float mus = dot(up, uSun), nu = dot(d, uSun), t = length(rel);
    vec3 sun = airSun(0.0, mus), sky = airSky(mus);
    float ahead = 0.075 + 0.75 * pow(max(nu, 0.0), 6.0) + 2.2 * pow(max(nu, 0.0), 40.0);
    vec3 c = sun * shade * ahead + sky * 0.27, light = uSunE * skyLight(d, dot(d, uUp) < uSkyView.x, nu, T);
    float over = max(uEyeHigh, 1.0);
    vec3 Tc = exp(-(AIR_R * exp(-over / 16000.0) + AIR_MX * exp(-over / 2400.0)) * t);
    return print(uSunE * c * Tc + light * clamp((1.0 - Tc) / max(1.0 - T, vec3(1e-3)), 0.0, 1.0));
  }
`;
const PUFF_VERTEX = /* glsl */ `
  attribute vec4 aBorn;    // where, m from the anchor, and when, s
  attribute vec4 aGo;      // m/s, and the share of its way it loses in a second
  attribute vec4 aLook;    // its size at birth and how it grows, m and m a root second; its life, s; how much it hides
  attribute float aFall;   // m/s: how fast its drops come to fall
  uniform float uNow;
  uniform vec3 uAnchor;    // from the eye
  uniform vec3 uEyeUp;
  varying vec2 vQuad;
  varying vec3 vSeed;
  varying vec3 vRel;
  varying float vHide;
  varying float vF;
  void main() {
    float age = uNow - aBorn.w, x = age / max(aLook.z, 1e-3);
    if (age < 0.0 || x >= 1.0) { gl_Position = vec4(0.0, 0.0, 2.0, 1.0); return; }
    float gone = (1.0 - exp(-aGo.w * age)) / aGo.w, size = aLook.x + aLook.y * sqrt(age);
    vec3 at = uAnchor + aBorn.xyz + (aGo.xyz + uEyeUp * aFall) * gone - uEyeUp * aFall * age;
    vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
    float turn = 6.2832 * fract(aBorn.w * 7.31 + aBorn.x * 0.37) + age * (fract(aBorn.w * 3.7) - 0.5);
    vec2 c = vec2(position.x * cos(turn) - position.y * sin(turn), position.x * sin(turn) + position.y * cos(turn));
    vRel = at + (right * position.x + up * position.y) * size;
    vQuad = position.xy;
    vSeed = vec3(c * 0.21 + fract(aBorn.xz * 0.137), fract(aBorn.w * 1.13) + age * 0.06);
    vF = x;
    vHide = aLook.w * smoothstep(0.0, 0.06, x) * pow(1.0 - x, 1.2);
    gl_Position = projectionMatrix * viewMatrix * vec4(vRel, 1.0);
  }
`;
const PUFF_FRAGMENT = /* glsl */ `
  precision highp float;
  uniform highp sampler3D uGrain;
  varying vec2 vQuad;
  varying vec3 vSeed;
  varying vec3 vRel;
  varying float vHide;
  varying float vF;
  ${LIT}
  void main() {
    float r = length(vQuad);
    if (r > 1.0) discard;
    vec4 n = textureLod(uGrain, vSeed, 0.0), m = textureLod(uGrain, vSeed * 3.1 + 0.4, 0.0);
    float body = 1.0 - smoothstep(0.15, 1.0, r + 0.75 * (n.r - 0.5) + 0.35 * (m.g - 0.5)), torn = smoothstep(0.25 + 0.4 * vF, 0.75 + 0.4 * vF, 0.6 * n.b + 0.4 * m.b + 0.35 * body);
    float a = vHide * body * torn;
    if (a < 0.004) discard;
    gl_FragColor = vec4(dropsLit(vRel, 0.55 + 0.45 * n.g), a);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

const LIGHT = ['uAirT', 'uAirM', 'uAirE', 'uSkyView', 'uSkyR', 'uSkyS', 'uSkyT', 'uUp', 'uSunFlat', 'uSun', 'uSunE', 'uGain', 'uLook', 'uGrain'];

export class Spray {
  constructor(air, water, most = 900) {
    this.most = most;
    this.next = this.count = 0;
    this.anchor = [0, 0, 0];     // three.js's axes at the start point, m, in doubles
    this.from = null;            // the time its times are counted from
    this.ends = -1e9;
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    this.data = [['aBorn', 4], ['aGo', 4], ['aLook', 4], ['aFall', 1]].map(([name, k]) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(k * most), k).setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, a); return a; });
    this.uniforms = { ...Object.fromEntries(LIGHT.map((n) => [n, air[n]])), uEyeUp: water.uEyeUp, uEyeHigh: water.uEyeHigh, uNow: { value: 0 }, uAnchor: { value: new THREE.Vector3() } };
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: PUFF_VERTEX, fragmentShader: PUFF_FRAGMENT, uniforms: this.uniforms, transparent: true, depthWrite: false }));
    Object.assign(this.mesh, { frustumCulled: false, renderOrder: 5, visible: false, name: 'sea.spray' });
  }

  clear() { for (let i = 0; i < this.most; i++) this.data[2].setZ(i, 0); this.data[2].needsUpdate = true; this.ends = -1e9; }

  // One puff, born at a time t at p (three.js's axes at the start point), going at v, m/s.
  add(t, p, v, { drag = 0.6, size = 1, grow = 2, life = 3, hide = 0.5, fall = 3 } = {}) {
    if (this.from === null || Math.abs(t - this.from) > 900) { this.clear(); this.from = t; }
    if (t > this.ends) this.hold(p);
    const i = this.next, [born, go, look, down] = this.data;
    this.next = (i + 1) % this.most;
    born.setXYZW(i, p[0] - this.anchor[0], p[1] - this.anchor[1], p[2] - this.anchor[2], t - this.from);
    go.setXYZW(i, v[0], v[1], v[2], drag);
    look.setXYZW(i, size, grow, life, hide);
    down.setX(i, fall);
    for (const d of this.data) d.needsUpdate = true;
    this.ends = Math.max(this.ends, t + life);
    this.last = t;
  }
  hold(p) {   // the anchor put near by, with nothing alive to carry
    this.anchor = p.map((x) => Math.round(x));
  }

  update(t, cam) {
    if (this.last !== undefined && t < this.last - 0.5) { this.clear(); this.last = t; }   // the flight was begun again
    this.mesh.visible = t < this.ends;
    if (!this.mesh.visible) return;
    this.uniforms.uNow.value = t - this.from;
    this.uniforms.uAnchor.value.set(this.anchor[0] - cam[0], this.anchor[1] - cam[1], this.anchor[2] - cam[2]);
  }

  // What a craft raises between the last frame and this one. now: { t, dt, P, up, fwd, right, down (three.js's axes, P from the start point), way (over
  // the water, m/s), over (m), jet: jetOn's, struck (where), press: Pa, mach }; many: the tier's share.
  raise(now, many = 1) {
    const { t, dt, up, over } = now, S = this;
    if (!(dt > 0) || dt > 0.5) return;
    const add3 = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
    // the jets, blown outward over the water all round from where they strike it
    const hard = raised(now.jet.push);
    if (hard > 0.02 && now.jet.way < 160) {
      S.owedJet = (S.owedJet || 0) + dt * 46 * hard * many;
      const e = now.along, n = now.aside, blown = 7 + 15 * Math.sqrt(hard);
      for (; S.owedJet > 1; S.owedJet -= 1) {
        const i = ++S.count, a = 2 * Math.PI * seeded(i, 1), r = now.jet.wide * (0.8 + 0.6 * seeded(i, 2)), out = add3(e.map((x) => x * Math.cos(a)), n, Math.sin(a)), speed = blown * (0.6 + 0.7 * seeded(i, 3));
        S.add(t - dt * seeded(i, 5), add3(now.struck, out, r), add3(add3(out.map((x) => x * speed), up, 1.5 + 5 * hard * seeded(i, 4)), now.slip, 0.6), { drag: 1.1, size: 0.9 + 0.5 * now.jet.wide * 0.3, grow: 3.4, life: 1.7 + 1.7 * seeded(i, 6), hide: 0.42 * (0.5 + 0.5 * hard), fall: 2.2 });
      }
    }
    // the craft going over: two walls, one to each side of its track, thrown up and out
    const much = raised(now.press) * smooth(35, 110, now.fast);
    if (much > 0.02) {
      const fastest = now.fast, every = 5.2 / many, late = Math.min(40, over * 0.5 + 6), way = now.way.map((x) => x / fastest), side = now.side, tall = (7 + 15 * smooth(0.97, 1.02, now.mach)) * Math.sqrt(much);
      S.owedWall = (S.owedWall || 0) + (fastest * dt) / every;
      for (; S.owedWall > 1; S.owedWall -= 1) {
        const back = late + fastest * dt * seeded(S.count + 1, 7);
        for (const s of [-1, 1]) for (let layer = 0; layer < 2; layer++) {
          const i = ++S.count, off = 5 + 0.28 * over + 3 * seeded(i, 1), foot = add3(add3(now.foot, way, -back), side, s * off), k = 0.55 + 0.45 * seeded(i, 2);
          S.add(t, foot, add3(add3(side.map((x) => x * s * (3 + 6 * much) * (0.7 + 0.6 * seeded(i, 3))), up, tall * k * (layer ? 0.55 : 1.05)), way, fastest * 0.025), { drag: 0.55, size: 1.5 + 1.2 * much, grow: 2.6 + 1.2 * much, life: 2.4 + 2.2 * seeded(i, 4), hide: 0.55 * Math.sqrt(much), fall: 5.5 });
        }
      }
    }
  }

  // The great wave where it meets the platform: sheets of it thrown up the legs and over the decks. toFeet: s before its crest is there; place(along, up, aside): a place on it.
  burst(t, dt, eta, place, way, up) {
    const hard = smooth(9, 6, eta) * smooth(1.5, 3, eta);
    if (!(hard > 0) || !(dt > 0) || dt > 0.5) return;
    this.owedBurst = (this.owedBurst || 0) + dt * 130 * hard;
    for (; this.owedBurst > 1; this.owedBurst -= 1) {
      const i = ++this.count, along = -78 + 116 * seeded(i, 1) * smooth(9, 4, eta), aside = 60 * (seeded(i, 2) - 0.5), high = 10 + 46 * smooth(8, 4, eta) * seeded(i, 3), v = 16 + 26 * seeded(i, 4);
      this.add(t - dt * seeded(i, 8), place(along, high, aside), [0, 1, 2].map((c) => way[c] * (14 + 16 * seeded(i, 5)) + up[c] * v), { drag: 0.45, size: 3 + 4 * seeded(i, 6), grow: 5, life: 2.6 + 2.4 * seeded(i, 7), hide: 0.62, fall: 8 });
    }
  }

  dispose() { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}

// ---- the spindrift -------------------------------------------------------------------------------------------------

// The wave runs out from under the drops it throws up: in still air they stream off behind its crest at its own pace, spread and thin, and fall down its
// back. Three sheets of them, one over the other, from the crest back; where the crest spills (sea-foam.js, by the same throw) they are thick.
const DRIFT_VERTEX = /* glsl */ `
  attribute vec3 aAt;            // along the crest, 0 to 1; how long since it was thrown up, 0 to 1; which sheet
  uniform vec3 uEyeUp;
  uniform float uEyeHigh;
  uniform vec3 uGulfE;
  uniform vec3 uGulfN;
  uniform vec3 uGulfU;
  uniform vec2 uRidge;
  uniform float uPace;           // m/s: the wave's
  const float RE = ${RE.toFixed(1)};
  ${WAVES_GLSL}
  varying vec3 vRel;
  varying vec4 vAt;              // m along the crest, s since, the sheet, how far to its end
  void main() {
    float w = aAt.x * 2.0 - 1.0, k = log(1.0 + ${f(2 * GREAT.gone)} / uRidge.y), aside = clamp(uRidge.x + sign(w) * uRidge.y * (exp(k * abs(w)) - 1.0), -${f(GREAT.gone)}, ${f(GREAT.gone)});
    float age = 5.5 * aAt.y * aAt.y, sheet = aAt.z, on;
    vec2 p = vec2(crestAhead(aside) + 3.0 - uPace * age * (0.80 - 0.06 * sheet), aside), g0 = vec2(crestAhead(aside), aside);
    float top = greatHigh(g0, on), rise = (3.0 + 5.5 * sheet) * (1.0 - exp(-age / 0.7)) + 5.0 * sheet * (1.0 - exp(-age / 2.2)) - (2.6 - 0.5 * sheet) * age, under = greatHigh(p, on);
    float high = max(top + rise, under + 0.5) + 1.2 * sin(aside / 23.0 + 2.1 * age) * min(age, 1.0);
    p -= uGreat.xy;
    vec2 g = vec2(p.x * SHOREWARD.x + p.y * SHOREWARD.y, p.x * SHOREWARD.y - p.y * SHOREWARD.x), at = uSeaEye + g;
    float z0 = sqrt(RE * RE - dot(uSeaEye, uSeaEye)), z1 = sqrt(RE * RE - dot(at, at));
    vec3 up = (uGulfE * at.x + uGulfN * at.y + uGulfU * z1) / RE;
    vRel = uGulfE * g.x + uGulfN * g.y - uGulfU * (dot(g, 2.0 * uSeaEye + g) / (z0 + z1)) + up * high - uEyeUp * uEyeHigh;
    vAt = vec4(aside, age, sheet, (1.0 - smoothstep(${f(GREAT.full)}, ${f(GREAT.gone * 0.85)}, abs(aside))));
    gl_Position = projectionMatrix * viewMatrix * vec4(vRel, 1.0);
  }
`;
const DRIFT_FRAGMENT = /* glsl */ `
  precision highp float;
  uniform highp sampler3D uGrain;
  uniform float uDriftTime;
  uniform float uMuch;
  uniform float uBroken;
  varying vec3 vRel;
  varying vec4 vAt;
  ${LIT}
  void main() {
    float born = uDriftTime - vAt.y, x = vAt.y / 5.5;
    // thrown up in gusts that keep their place in the stream; finer threads in them, drawn out along it
    float spills = textureLod(uGrain, vec3(vAt.x / 740.0, born * 0.011, 0.3), 0.0).r, gust = textureLod(uGrain, vec3(vAt.x / 61.0, born * 0.34, 0.2 + 0.31 * vAt.z), 0.0).r;
    float thread = textureLod(uGrain, vec3(vAt.x / 9.5 + 0.35 * vAt.y, born * 0.55 + 0.17 * vAt.z, 0.1 * uDriftTime), 0.0).b;
    float much = smoothstep(0.28 - 0.5 * uBroken, 0.80 - 0.5 * uBroken, spills) * 0.85 + 0.15;
    float a = much * smoothstep(0.22 + 0.45 * x, 0.72 + 0.3 * x, 0.55 * gust + 0.45 * thread + 0.15 * much) * smoothstep(0.0, 0.05, vAt.y) * pow(1.0 - x, 1.6) * vAt.w * uMuch * (0.62 - 0.10 * vAt.z);
    if (a < 0.004) discard;
    gl_FragColor = vec4(dropsLit(vRel, 1.0), a);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export class Spindrift {
  constructor(air, water, along = 220) {
    const back = 12, sheets = 3, at = [], index = [];
    for (let s = 0; s < sheets; s++) for (let j = 0; j <= back; j++) for (let i = 0; i <= along; i++) {
      at.push(i / along, j / back, s);
      if (i < along && j < back) { const a = (s * (back + 1) + j) * (along + 1) + i, b = a + along + 1; index.push(a, a + 1, b, b, a + 1, b + 1); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('aAt', new THREE.Float32BufferAttribute(at, 3));
    g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(at.length), 3));
    g.setIndex(index);
    const shared = ['uEyeUp', 'uEyeHigh', 'uGulfE', 'uGulfN', 'uGulfU', 'uRidge', 'uWave', 'uSeaEye', 'uGreat', 'uGreatLong', 'uDrawLong'];
    this.uniforms = { ...Object.fromEntries(LIGHT.map((n) => [n, air[n]])), ...Object.fromEntries(shared.map((n) => [n, water[n]])), uPace: { value: 50 }, uDriftTime: { value: 0 }, uMuch: { value: 1 }, uBroken: { value: 0 } };
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: DRIFT_VERTEX, fragmentShader: DRIFT_FRAGMENT, uniforms: this.uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
    Object.assign(this.mesh, { frustumCulled: false, renderOrder: 6, visible: false, name: 'sea.spindrift' });
  }

  update(t, k) {
    const on = k.wave > 0 && k.waveHigh > 30;
    this.mesh.visible = on;
    if (!on) return;
    const u = this.uniforms;
    u.uPace.value = Math.max(8, k.wavePace);
    u.uDriftTime.value = t % 4096;
    u.uMuch.value = smooth(30, 80, k.waveHigh);
    u.uBroken.value = k.waveBreaks;
  }

  dispose() { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}
