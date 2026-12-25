// sea-spray.js — water in the air: spray in soft puffs, each born once at a place and a time with a way to go and from then on worked out by the
// graphics card from its age, falling as drops do; and the spindrift the great wave's crest leaves streaming behind it. Lit as the sea is
// (sea-water.js), and against the Sun bright, for drops throw light on ahead. What raises it is worked out here too, from the core's
// readouts and from seeds: the jets where they strike the water, the craft's own weight and its shock at speed. No random number is unseeded. MIT.

import * as THREE from 'three';
import { AIR_GLSL } from './earth-air.js';
import { PRINT_GLSL, SKY_VIEW_GLSL } from './earth-sky.js';
import { RE } from './frames.js';
import { seeded } from './fx-math.js';
import { raised } from './sea-blown.js';
import { GREAT } from './sea-level.js';
import { WAVES_GLSL } from './sea-water.js';

const smooth = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const f = (x) => { const t = String(x); return /[.e]/.test(t) ? t : `${t}.0`; };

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
  // Drops in the air, at rel from the eye: what they send there of the Sun and the sky, by day white, and against the Sun bright, for drops throw light on
  // ahead. ball: a puff's own round, as a normal; thick: 0 to 1, how little of the light comes through it.
  vec3 dropsLit(vec3 rel, vec3 ball, float thick) {
    vec3 d = normalize(rel), up = normalize(uEyeUp * (RE + uEyeHigh) + rel), T;
    float mus = dot(up, uSun), nu = dot(d, uSun), t = length(rel);
    vec3 sun = airSun(0.0, mus), sky = airSky(mus);
    float side = mix(0.13, 0.20 * clamp(0.5 + 0.6 * dot(ball, uSun), 0.12, 1.0), thick), ahead = (0.55 * pow(max(nu, 0.0), 6.0) + 1.7 * pow(max(nu, 0.0), 40.0)) * (1.0 - 0.6 * thick);
    vec3 c = sun * (side + ahead) * vec3(0.90, 0.96, 1.0) + sky * (0.30 + 0.05 * dot(ball, up)), light = uSunE * skyLight(d, dot(d, uUp) < uSkyView.x, nu, T);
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
  uniform float uEyeHigh;
  uniform vec3 uGulfE;
  uniform vec3 uGulfN;
  const float RE = ${RE.toFixed(1)};
  ${WAVES_GLSL}
  varying float vOver;     // m over the water, in shares of its size
  varying vec2 vQuad;
  varying vec3 vSeed;
  varying vec3 vRel;
  varying float vHide;
  varying float vF;
  varying vec3 vBall;
  void main() {
    float age = uNow - aBorn.w, x = age / max(aLook.z, 1e-3);
    if (age < 0.0 || x >= 1.0) { gl_Position = vec4(0.0, 0.0, 2.0, 1.0); return; }
    float still = exp(-aGo.w * age), gone = (1.0 - still) / aGo.w, size = aLook.x + aLook.y * sqrt(age);
    vec3 at = uAnchor + aBorn.xyz + (aGo.xyz + uEyeUp * aFall) * gone - uEyeUp * aFall * age, goes = (aGo.xyz + uEyeUp * aFall) * still - uEyeUp * aFall;
    // never into the water: a wave that comes under it lifts it
    float flat_ = length(at - uEyeUp * dot(at, uEyeUp)), over = dot(at, uEyeUp) + uEyeHigh + flat_ * flat_ / (2.0 * RE) - seaHigh(vec2(dot(at, uGulfE), dot(at, uGulfN)), 0.0), low = 0.35 * size;
    if (over < low) { at += uEyeUp * (low - over); over = low; }
    vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
    vec2 way = vec2(dot(goes, right), dot(goes, up));
    float fast = length(way), turn = 6.2832 * fract(aBorn.w * 7.31 + aBorn.x * 0.37), drawn = 1.0 + min(1.6, 0.075 * fast);
    vec2 e = fast > 0.2 ? way / fast : vec2(cos(turn), sin(turn)), c = position.xy * vec2(drawn, 1.0);
    vBall = right * (e.x * position.x - e.y * position.y) + up * (e.y * position.x + e.x * position.y);
    vec3 from = (right * (e.x * c.x - e.y * c.y) + up * (e.y * c.x + e.x * c.y)) * size;
    vRel = at + from;
    vOver = (over + dot(from, uEyeUp)) / size;
    vQuad = position.xy;
    vSeed = vec3(c * 0.21 + fract(aBorn.xz * 0.137) + turn, fract(aBorn.w * 1.13) + age * 0.06);
    vF = x;
    vHide = aLook.w * smoothstep(0.0, 0.06, x) * pow(1.0 - x, 1.2);
    gl_Position = projectionMatrix * viewMatrix * vec4(vRel, 1.0);
  }
`;
const PUFF_FRAGMENT = /* glsl */ `
  precision highp float;
  uniform highp sampler3D uGrain;
  varying float vOver;
  varying vec2 vQuad;
  varying vec3 vSeed;
  varying vec3 vRel;
  varying float vHide;
  varying float vF;
  varying vec3 vBall;
  ${LIT}
  void main() {
    float r = length(vQuad);
    if (r > 1.0) discard;
    vec4 n = textureLod(uGrain, vSeed, 0.0), m = textureLod(uGrain, vSeed * 3.1 + 0.4, 0.0);
    float body = 1.0 - smoothstep(0.0, 1.0, r + 0.45 * (n.r - 0.5) + 0.25 * (m.g - 0.5)), torn = mix(0.45, 1.0, smoothstep(0.15 + 0.4 * vF, 0.95, 0.55 * n.b + 0.45 * m.b));
    float a = vHide * body * body * torn * smoothstep(0.0, 0.55, vOver);
    if (a < 0.004) discard;
    vec3 ball = normalize(vBall + (n.rgb - 0.5) * 0.9 - normalize(vRel) * sqrt(max(0.0, 1.0 - r * r)));
    gl_FragColor = vec4(dropsLit(vRel, ball, 0.35 + 0.65 * a), a);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

const ON_WATER = ['uEyeUp', 'uEyeHigh', 'uGulfE', 'uGulfN', 'uWave', 'uSeaEye', 'uGreat', 'uGreatLong', 'uDrawLong'];
const LIGHT = ['uAirT', 'uAirM', 'uAirE', 'uSkyView', 'uSkyR', 'uSkyS', 'uSkyT', 'uUp', 'uSunFlat', 'uSun', 'uSunE', 'uGain', 'uLook', 'uGrain'];

export class Spray {
  constructor(air, water, most = 900) {
    this.most = most;
    this.next = this.count = 0;
    this.anchor = [0, 0, 0];     // three.js's axes at the start point, m, in doubles
    this.from = null;            // the time its times are counted from
    this.ends = -1e9;
    this.owedJet = [];
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    this.data = [['aBorn', 4], ['aGo', 4], ['aLook', 4], ['aFall', 1]].map(([name, k]) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(k * most), k).setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, a); return a; });
    this.uniforms = { ...Object.fromEntries(LIGHT.map((n) => [n, air[n]])), ...Object.fromEntries(ON_WATER.map((n) => [n, water[n]])), uNow: { value: 0 }, uAnchor: { value: new THREE.Vector3() } };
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
  // the water, m/s), over (m), jets: where each strikes, { at, wide, push }, press: Pa, mach }; many: the tier's share.
  raise(now, many = 1) {
    const { t, dt, up, over } = now, S = this;
    if (!(dt > 0) || dt > 0.5) return;
    const add3 = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
    // the jets, blown outward over the water all round from where each strikes it: streaks of it, low and fast; and further out, where the wind of it
    // slackens, the rim, which curls up
    const e = now.along, n = now.aside;
    now.jets.forEach((j, k) => {
      const hard = raised(j.push);
      if (!(hard > 0.02)) return;
      const share = hard * many * Math.min(1, j.wide / 2.4), blown = 12 + 18 * Math.sqrt(hard), rim = j.wide * (2.6 + 2.2 * hard);
      let left = (S.owedJet[k] || 0) + dt * 210 * share;
      for (; left > 1; left -= 1) {
        const i = ++S.count, a = 2 * Math.PI * seeded(i, 1), out = add3(e.map((x) => x * Math.cos(a)), n, Math.sin(a)), low = seeded(i, 7) < 0.55, r = low ? j.wide * (0.9 + 0.5 * seeded(i, 2)) : rim * (0.75 + 0.6 * seeded(i, 2));
        const speed = low ? blown * (0.7 + 0.5 * seeded(i, 3)) : 0.34 * blown * (0.6 + 0.8 * seeded(i, 3)), lift = low ? 0.6 + 1.5 * seeded(i, 4) : (2.5 + 6.5 * seeded(i, 4) ** 1.5) * (0.4 + 0.6 * hard);
        S.add(t - dt * seeded(i, 5), add3(j.at, out, r), add3(add3(out.map((x) => x * speed), up, lift), now.slip, 0.6),
          low ? { drag: 1.5, size: 0.45 + 0.06 * j.wide, grow: 1.3, life: 0.6 + 0.7 * seeded(i, 6), hide: 0.40 * (0.4 + 0.6 * hard), fall: 1.5 } : { drag: 0.9, size: 1.1 + 0.14 * j.wide, grow: 2.6, life: 1.4 + 1.8 * seeded(i, 6), hide: 0.30 * (0.4 + 0.6 * hard), fall: 3.4 });
      }
      S.owedJet[k] = left;
    });
    // the craft going over: what the air takes off the tops of the two walls behind it (Walls)
    const { much, tall } = now.stands;
    if (much > 0.02 && now.fast > 1) {
      const way = now.way.map((x) => x / now.fast), every = 15 / many;
      S.owedWall = (S.owedWall || 0) + (now.fast * dt) / every;
      for (; S.owedWall > 1; S.owedWall -= 1) for (const s of [-1, 1]) {
        const i = ++S.count, late = 0.3 + 0.5 * seeded(i, 1), back = now.fast * (late + dt * seeded(i, 7)) - now.ahead, k = 0.45 + 0.55 * seeded(i, 2), high = tall * k * (1 - Math.exp(-RISE * late)), out = now.off + (LEAN * k + SPREADS * Math.sqrt(late)) * (0.8 + 0.4 * seeded(i, 3));
        S.add(t, add3(add3(add3(now.foot, way, -back), now.side, s * out), up, high), add3(add3(now.side.map((x) => x * s * (2 + 3 * seeded(i, 4))), up, 5 * (1 - k) + 1), way, 3), { drag: 0.6, size: 2.2 + 2.4 * k, grow: 3.2, life: 2.2 + 2 * seeded(i, 5), hide: 0.42 * Math.sqrt(much), fall: 3.2 });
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

// ---- the walls -----------------------------------------------------------------------------------------------------

// A craft that goes over the water low and fast enough drives it apart: two sheets of spray stand up, one to each side of its track, tear at the top, lean
// out, and come down again some seconds behind it. Kept as the pieces of the track they stand on, each with the time it was passed; all else follows from
// how long ago that is.
const PIECES = 260, PIECE = 8, ROWS = 7, RISE = 3.4, LEAN = 5.5, SPREADS = 4, STANDS = 5.5;   // m a piece; how fast it rises, 1/s; m it leans out at its top, and a root second; s it lasts
const WALL_VERTEX = /* glsl */ `
  attribute vec3 aAt;            // along the piece, 0 or 1; up it, 0 to 1; which sheet: its side, -1 or 1, and a half more for the outer one
  attribute vec4 aFrom;          // where it begins, m from the anchor, and when it was passed
  attribute vec4 aTo;
  attribute vec4 aSideA;         // to the right of the track there, and how tall it stands, m
  attribute vec4 aSideB;
  attribute vec4 aMore;          // m along the track at its beginning and its end; how much of it there is; how far from the track it stands, m
  uniform float uNow;
  uniform vec3 uAnchor;
  uniform vec3 uEyeUp;
  uniform float uEyeHigh;
  uniform vec3 uGulfE;
  uniform vec3 uGulfN;
  uniform highp sampler3D uGrain;
  const float RE = ${RE.toFixed(1)};
  ${WAVES_GLSL}
  varying vec3 vRel;
  varying vec3 vOut;
  varying vec4 vAt;              // m along; m up; s since; the sheet
  varying vec2 vMuch;            // how much of it there is; how far up it, 0 to 1
  void main() {
    vec4 from = mix(aFrom, aTo, aAt.x), side = mix(aSideA, aSideB, aAt.x);
    float age = uNow - from.w, v = aAt.y, s = mix(aMore.x, aMore.y, aAt.x), sgn = sign(aAt.z), outer = step(1.2, abs(aAt.z));
    if (age < 0.0 || age > ${f(STANDS)} || aMore.z <= 0.0) { gl_Position = vec4(0.0, 0.0, 2.0, 1.0); return; }
    float up_ = 1.0 - exp(-${f(RISE)} * age), sinks = 1.0 - 0.62 * smoothstep(1.2, ${f(STANDS)}, age), tall = side.w * (0.82 + 0.42 * (textureLod(uGrain, vec3(s / 210.0, 0.31 * sgn, 0.4), 0.0).r - 0.5) * 2.0 * 0.6);
    float billow = (textureLod(uGrain, vec3(s / 95.0, v * 0.35 + age * 0.07, 0.2 + 0.3 * sgn), 0.0).g - 0.5) * 5.0 * v * up_;
    float high = v * tall * up_ * sinks, off = aMore.w + (${f(LEAN)} * v * up_ + ${f(SPREADS)} * sqrt(age) * (0.35 + 0.65 * v)) + billow + outer * (0.6 + 1.6 * v);
    vec3 at = uAnchor + from.xyz + normalize(side.xyz) * sgn * off;
    float flat_ = length(at - uEyeUp * dot(at, uEyeUp));
    // from the water up, wherever the waves have it
    at += uEyeUp * (seaHigh(vec2(dot(at, uGulfE), dot(at, uGulfN)), 0.0) - flat_ * flat_ / (2.0 * RE) - uEyeHigh - dot(at, uEyeUp) + high - 0.3);
    vRel = at;
    vOut = normalize(side.xyz) * sgn;
    vAt = vec4(s, high, age, outer + 0.37 * sgn);
    vMuch = vec2(aMore.z, v);
    gl_Position = projectionMatrix * viewMatrix * vec4(vRel, 1.0);
  }
`;
const WALL_FRAGMENT = /* glsl */ `
  precision highp float;
  uniform highp sampler3D uGrain;
  varying vec3 vRel;
  varying vec3 vOut;
  varying vec4 vAt;
  varying vec2 vMuch;
  ${LIT}
  void main() {
    float s = vAt.x, high = vAt.y, age = vAt.z, x = age / ${f(STANDS)}, v = vMuch.y;
    // plumes side by side, each going up, and finer streaks in them; the older, the more torn
    vec4 a = textureLod(uGrain, vec3(s / 31.0 + 0.012 * high, high / 60.0 - 0.10 * age, vAt.w), 0.0), b = textureLod(uGrain, vec3(s / 9.0 + 0.05 * high, high / 24.0 - 0.33 * age, vAt.w + 0.3), 0.0), c = textureLod(uGrain, vec3(s / 3.1, high / 6.5 - 0.7 * age, vAt.w + 0.6), 0.0);
    float body = 0.50 * a.r + 0.32 * b.r + 0.18 * c.b, need = 0.12 + 0.58 * pow(v, 1.35) + 0.30 * x;
    float alpha = (0.78 * smoothstep(need - 0.12, need + 0.26, body) + 0.22 * smoothstep(1.05, 0.2, v) * smoothstep(0.0, 0.6, body)) * (1.0 - smoothstep(0.86, 1.0, v)) * smoothstep(0.0, 0.06, age) * pow(1.0 - x, 1.1) * smoothstep(0.0, 0.03, v) * min(1.0, 0.35 + vMuch.x) * 0.78;
    if (alpha < 0.004) discard;
    vec3 d = normalize(vRel), out_ = vOut * (dot(vOut, d) > 0.0 ? -1.0 : 1.0), ball = normalize(out_ * 0.8 + (vec3(a.g, b.g, c.g) - 0.5) * 1.5 + 0.25 * uEyeUp);
    gl_FragColor = vec4(dropsLit(vRel, ball, 0.45 + 0.55 * alpha), alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;
export class Walls {
  constructor(air, water, sheets = 2) {
    const at = [], index = [], g = new THREE.InstancedBufferGeometry();
    for (const side of [-1, 1]) for (let k = 0; k < sheets; k++) for (let j = 0; j <= ROWS; j++) for (const x of [0, 1]) {
      const i = at.length / 3;
      at.push(x, j / ROWS, side * (1 + 0.5 * k));
      if (j < ROWS && x === 0) index.push(i, i + 1, i + 2, i + 1, i + 3, i + 2);
    }
    g.setAttribute('aAt', new THREE.Float32BufferAttribute(at, 3));
    g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(at.length), 3));
    g.setIndex(index);
    this.data = ['aFrom', 'aTo', 'aSideA', 'aSideB', 'aMore'].map((name) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(4 * PIECES), 4).setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, a); return a; });
    this.uniforms = { ...Object.fromEntries(LIGHT.map((n) => [n, air[n]])), ...Object.fromEntries(ON_WATER.map((n) => [n, water[n]])), uNow: { value: 0 }, uAnchor: { value: new THREE.Vector3() } };
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: WALL_VERTEX, fragmentShader: WALL_FRAGMENT, uniforms: this.uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
    Object.assign(this.mesh, { frustumCulled: false, renderOrder: 4, visible: false, name: 'sea.walls' });
    this.clear();
  }

  clear() { this.data[4].array.fill(0); this.data[4].needsUpdate = true; this.next = this.run = 0; this.ends = -1e9; this.was = this.anchor = null; }

  // The track gone on to p (three.js's axes at the start point, on the water, abeam of where it is driven up): side: to its right; off: m to each side of it.
  pass(t, p, side, up, { much, tall }, off) {
    if (this.was && (t < this.was.t || t - this.was.t > 1)) this.was = null;
    if (!(much > 0.02)) { this.was = null; return; }
    if (t > this.ends || !this.anchor) { this.anchor = p.map((x) => Math.round(x)); this.from = t; }
    const now = { t, p, side, much, tall, off }, was = this.was;
    if (!was) { this.was = now; return; }
    const far = Math.hypot(...p.map((x, i) => x - was.p[i])), n = Math.min(24, Math.floor(far / PIECE));
    if (n < 1) return;
    const mix = (a, b, k) => (Array.isArray(a) ? a.map((x, i) => x + (b[i] - x) * k) : a + (b - a) * k);
    for (let j = 0; j < n; j++) {
      const a = j / n, b = (j + 1) / n, i = this.next, [A, B, C, D, E] = this.data, pa = mix(was.p, p, a), pb = mix(was.p, p, b), sa = mix(was.side, side, a), sb = mix(was.side, side, b), step = far / n;
      this.next = (i + 1) % PIECES;
      A.setXYZW(i, ...pa.map((x, k) => x - this.anchor[k]), mix(was.t, t, a) - this.from);
      B.setXYZW(i, ...pb.map((x, k) => x - this.anchor[k]), mix(was.t, t, b) - this.from);
      C.setXYZW(i, ...sa, mix(was.tall, tall, a));
      D.setXYZW(i, ...sb, mix(was.tall, tall, b));
      E.setXYZW(i, this.run, this.run + step, mix(was.much, much, b), mix(was.off, off, b));
      this.run = (this.run + step) % 65536;
    }
    for (const d of this.data) d.needsUpdate = true;
    this.ends = t + STANDS;
    this.was = now;
  }

  update(t, cam) {
    if (this.was && t < this.was.t - 0.5) this.clear();   // the flight was begun again
    this.mesh.visible = t < this.ends && this.anchor !== null;
    if (!this.mesh.visible) return;
    this.uniforms.uNow.value = t - this.from;
    this.uniforms.uAnchor.value.set(this.anchor[0] - cam[0], this.anchor[1] - cam[1], this.anchor[2] - cam[2]);
  }

  dispose() { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}

// ---- the spindrift -------------------------------------------------------------------------------------------------

// The great wave runs out from under the drops it throws up. They go up off its crest with it, and the still air holds them back: seen from its foot, a torn
// white edge along the top; from the side, banners streaming off it. Gusts of them, each a soft piece, in three sizes: small ones round the place on the
// crest nearest the eye, and wider ones out along it, so that it is never a clean line. None is kept from picture to picture: where each is, and what it is
// thrown from, follows from the time, its own number and the wave as the core has it.
const SPANS = [[760, 2.4, 1], [4600, 7, 0.9], [23000, 26, 0.8]];   // m of the crest each size is spread over; how wide it is born, m; how much it hides
const DRIFT_VERTEX = /* glsl */ `
  attribute vec4 aSeed;          // its place in its span, its part in the round, and two more of chance: 0 to 1
  attribute vec3 aSpan;          // SPANS
  uniform vec3 uEyeUp;
  uniform float uEyeHigh;
  uniform vec3 uGulfE;
  uniform vec3 uGulfN;
  uniform vec3 uGulfU;
  uniform vec2 uRidge;           // where along the crest the eye is nearest, m aside
  uniform float uPace;           // m/s: the wave's
  uniform float uDriftTime;
  uniform float uMuch;
  uniform float uBroken;
  uniform highp sampler3D uGrain;
  const float RE = ${RE.toFixed(1)};
  ${WAVES_GLSL}
  varying vec3 vRel;
  varying vec3 vBall;
  varying vec2 vQuad;
  varying vec3 vSeed;
  varying float vHide;
  varying float vF;
  void main() {
    float life = mix(2.4, 5.2, aSeed.z), turn = uDriftTime / life + aSeed.y * 7.0, nth = mod(floor(turn), 512.0), x = fract(turn), age = x * life;
    float chance = fract(sin(nth * 12.9898 + aSeed.w * 78.233) * 43758.5453), span = aSpan.x;
    float aside = uRidge.x + (fract((aSeed.x + 0.37 * chance) - uRidge.x / span + 0.5) - 0.5) * span, out_ = abs(aside - uRidge.x) / span, on;
    // the gusts, and where the crest spills, which is where the water has it so (sea-foam.js)
    float born = uDriftTime - age, spills = textureLod(uGrain, vec3(aside / 740.0, born * 0.011, 0.3), 0.0).r, gust = textureLod(uGrain, vec3(aside / 170.0, born * 0.13, 0.7), 0.0).r;
    float much = uMuch * (0.30 + 0.70 * smoothstep(0.30 - 0.5 * uBroken, 0.75 - 0.5 * uBroken, spills)) * smoothstep(0.22, 0.62, gust + 0.4 * uBroken) * (1.0 - smoothstep(0.40, 0.50, out_));
    much *= 1.0 - smoothstep(${f(GREAT.full)}, ${f(GREAT.gone * 0.8)}, abs(aside));
    if (much < 0.02) { gl_Position = vec4(0.0, 0.0, 2.0, 1.0); return; }
    // up off the crest with the wave, then held back by the air, and down
    float lag = 0.55, ran = uPace * (age - lag * (1.0 - exp(-age / lag))), throw_ = mix(7.0, 25.0, aSeed.w * aSeed.w) * (0.55 + 0.6 * gust) * (0.6 + 0.4 * much);
    float rise = throw_ * 0.8 * (1.0 - exp(-age / 0.8)) - 3.4 * max(age - 0.6, 0.0);
    vec2 p = vec2(crestAhead(aside) + 2.0 - 5.0 * chance - ran, aside);
    float high = max(greatHigh(vec2(crestAhead(aside), aside), on) + rise, greatHigh(p, on) + 1.0) + 0.6;
    p -= uGreat.xy;
    vec2 g = vec2(p.x * SHOREWARD.x + p.y * SHOREWARD.y, p.x * SHOREWARD.y - p.y * SHOREWARD.x), at = uSeaEye + g;
    float z0 = sqrt(RE * RE - dot(uSeaEye, uSeaEye)), z1 = sqrt(RE * RE - dot(at, at));
    vec3 up = (uGulfE * at.x + uGulfN * at.y + uGulfU * z1) / RE, along = uGulfE * SHOREWARD.x + uGulfN * SHOREWARD.y, right = uGulfE * SHOREWARD.y - uGulfN * SHOREWARD.x;
    vec3 mid = uGulfE * g.x + uGulfN * g.y - uGulfU * (dot(g, 2.0 * uSeaEye + g) / (z0 + z1)) + up * high - uEyeUp * uEyeHigh;
    // drawn out the way it streams, the small; along the crest, the wide
    vec3 streams = along * (-uPace * (1.0 - exp(-age / lag))) + up * (throw_ * exp(-age / 0.8) - 3.4 * step(0.6, age)), way = span < 1000.0 ? streams / uPace : right * 1.6;
    vec3 R = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), U = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
    vec2 seen = vec2(dot(way, R), dot(way, U));
    float long_ = length(seen);
    vec2 e = long_ > 0.05 ? seen / long_ : vec2(1.0, 0.0);
    float size = (span < 1000.0 ? 1.0 : 1.4) * (min(aSpan.y, 9.0) + 3.4 * sqrt(age) * (0.6 + 0.8 * aSeed.z)), wide = span < 1000.0 ? size * (1.0 + 0.9 * long_) : max(size, aSpan.y * (0.7 + 0.8 * aSeed.z));
    vBall = (R * e.x + U * e.y) * position.x + (U * e.x - R * e.y) * position.y;
    vRel = mid + (R * e.x + U * e.y) * position.x * wide + (U * e.x - R * e.y) * position.y * size;
    vQuad = position.xy;
    vSeed = vec3(position.x * wide / 38.0 + aSeed.w * 7.0, position.y * size / 38.0 + aSeed.x * 11.0, chance + 0.05 * age);
    vF = x;
    vHide = 0.7 * aSpan.z * much * smoothstep(0.0, 0.05, x) * pow(1.0 - x, 1.3);   // (gusts in the veil, and not all there is of it)
    gl_Position = projectionMatrix * viewMatrix * vec4(vRel, 1.0);
  }
`;
const DRIFT_FRAGMENT = /* glsl */ `
  precision highp float;
  uniform highp sampler3D uGrain;
  varying vec3 vRel;
  varying vec3 vBall;
  varying vec2 vQuad;
  varying vec3 vSeed;
  varying float vHide;
  varying float vF;
  ${LIT}
  void main() {
    float r = length(vQuad);
    if (r > 1.0) discard;
    vec4 n = textureLod(uGrain, vSeed, 0.0), m = textureLod(uGrain, vSeed * 2.9 + 0.4, 0.0);
    float body = 1.0 - smoothstep(0.05, 1.0, r + 0.7 * (n.r - 0.5) + 0.3 * (m.g - 0.5)), torn = smoothstep(0.22 + 0.45 * vF, 0.80 + 0.35 * vF, 0.55 * n.b + 0.45 * m.b + 0.4 * body);
    float a = vHide * body * torn;
    if (a < 0.004) discard;
    vec3 ball = normalize(vBall + (n.rgb - 0.5) * 0.9 - normalize(vRel) * sqrt(max(0.0, 1.0 - r * r)));
    gl_FragColor = vec4(dropsLit(vRel, ball, 0.25 + 0.6 * a), a);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

// And the veil: what all that spray is from further off than a gust can be told. A sheet of it stands up off the crest and lies back over the wave's back, as snow
// streams off a mountain's ridge in a storm: for the hill goes on at fifty metres a second and the air does not, so what the crest throws up is left hanging where it
// was thrown, and the crest is gone from under it. Its grain keeps its place in the air, and so streams back along the sheet as fast as the wave goes. From before
// the wave it is a pale, torn edge along the top, which no horizon has; from above and from the side a plume, by which the eye has the crest's line and its pace.
// Three sheets of it, one over the other: the heavy spray low and close behind the crest, and over it the mist, which the eddy in the lee of the hill carries up
// higher than the crest and lets sink slowly; so it has a depth from the side, and from before the wave there is something of it over the top.
const VEIL = { back: 420, grid: [176, 20], sheets: [[11, 8, 70, 0.26, 1, 0.55], [34, 28, 120, 0.13, 0.5, 0.38], [64, 60, 160, 0.08, 0.22, 0.30]] };   // m behind the crest it reaches; its corners, along the crest and back; each sheet's rise, m, in how many m, how far it thins out, how much it hides, how fast it sinks, and the most it hides however it is looked along: mist is seen through
const VEIL_VERTEX = /* glsl */ `
  attribute vec2 aAt;            // along the crest and behind it, 0 to 1
  attribute float aSheet;        // which of the sheets
  uniform vec3 uEyeUp;
  uniform float uEyeHigh;
  uniform vec3 uGulfE;
  uniform vec3 uGulfN;
  uniform vec3 uGulfU;
  uniform vec2 uRidge;
  uniform vec4 uSheet[${VEIL.sheets.length}];
  uniform float uSink[${VEIL.sheets.length}];
  uniform float uMost[${VEIL.sheets.length}];
  uniform float uPace;
  uniform float uDriftTime;
  uniform float uMuch;
  uniform highp sampler3D uGrain;
  const float RE = ${RE.toFixed(1)};
  ${WAVES_GLSL}
  varying vec3 vRel;
  varying vec3 vOn;              // m behind the crest, aside, and along the wave's way on the ground
  varying vec3 vLie;             // how the sheet lies there, as a normal
  varying vec2 vEdge;
  varying float vThrown;
  varying vec3 vThins;           // over how many m the sheet thins out, how much it hides, and at the most
  vec3 placed(float s, float aside, float thrown, out float ground) {
    vec4 sheet = uSheet[int(aSheet)];
    float on, top = greatHigh(vec2(crestAhead(aside), aside), on);
    vec2 p = vec2(crestAhead(aside) - s, aside);
    // up off the crest in a few metres, then held where it is, and sinking as drops do while the wave's back falls away under it
    float high = max(top + 0.4 + thrown * sheet.x * (1.0 - exp(-s / sheet.y)) - uSink[int(aSheet)] * 3.4 * s / uPace, greatHigh(p, on) + 0.8 + 0.02 * s);
    p -= uGreat.xy;
    vec2 g = vec2(p.x * SHOREWARD.x + p.y * SHOREWARD.y, p.x * SHOREWARD.y - p.y * SHOREWARD.x), at = uSeaEye + g;
    ground = dot(at, SHOREWARD);
    float z0 = sqrt(RE * RE - dot(uSeaEye, uSeaEye)), z1 = sqrt(RE * RE - dot(at, at));
    vec3 up = (uGulfE * at.x + uGulfN * at.y + uGulfU * z1) / RE;
    return uGulfE * g.x + uGulfN * g.y - uGulfU * (dot(g, 2.0 * uSeaEye + g) / (z0 + z1)) + up * high - uEyeUp * uEyeHigh;
  }
  void main() {
    float w = aAt.x * 2.0 - 1.0, wide = ${f(GREAT.gone)} * 2.0, k = log(1.0 + wide / uRidge.y);
    float aside = clamp(uRidge.x + sign(w) * uRidge.y * (exp(k * abs(w)) - 1.0), -${f(GREAT.gone)}, ${f(GREAT.gone)}), s = ${f(VEIL.back)} * aAt.y * aAt.y, ground, unused;
    // thrown higher here and lower there along the crest, and never the same for long
    float thrown = uMuch * (0.42 + 0.62 * textureLod(uGrain, vec3(aside / 310.0, uDriftTime * 0.045, 0.4 + 0.13 * aSheet), 0.0).r + 0.3 * textureLod(uGrain, vec3(aside / 71.0, uDriftTime * 0.11, 0.8), 0.0).g);
    vRel = placed(s, aside, thrown, ground);
    vLie = normalize(cross(placed(s + 2.0, aside, thrown, unused) - vRel, uGulfE * SHOREWARD.y - uGulfN * SHOREWARD.x));
    vOn = vec3(s, aside, ground);
    vEdge = vec2(abs(w), aAt.y);
    vThrown = thrown;
    vThins = vec3(uSheet[int(aSheet)].zw, uMost[int(aSheet)]);
    gl_Position = projectionMatrix * viewMatrix * vec4(vRel, 1.0);
  }
`;
const VEIL_FRAGMENT = /* glsl */ `
  precision highp float;
  uniform highp sampler3D uGrain;
  uniform float uDriftTime;
  uniform float uMuch;
  varying vec3 vRel;
  varying vec3 vOn;
  varying vec3 vLie;
  varying vec2 vEdge;
  varying float vThrown;
  varying vec3 vThins;
  ${LIT}
  void main() {
    float s = vOn.x;
    // drawn out the way the wave goes, where the air has it; finer close to the crest
    vec4 n = textureLod(uGrain, vec3(vOn.y / 46.0, vOn.z / 230.0, uDriftTime * 0.03), 0.0), m = textureLod(uGrain, vec3(vOn.y / 13.0 + 0.3, vOn.z / 64.0, uDriftTime * 0.07), 0.0);
    float thick = smoothstep(0.0, 0.04 * vThins.x, s) * exp(-s / vThins.x) * (0.45 + 0.55 * smoothstep(0.3, 0.9, vThrown));
    float fine = textureLod(uGrain, vec3(vOn.y / 3.7 + 0.6, vOn.z / 19.0, uDriftTime * 0.19), 0.0).g;   // seen near by, it is drops and threads
    float torn = smoothstep(0.34, 0.80, 0.42 * n.b + 0.34 * m.r + 0.24 * fine + 0.45 * thick);
    float a = uMuch * vThins.y * thick * torn * (1.0 - smoothstep(0.88, 1.0, vEdge.x)) * (1.0 - smoothstep(0.80, 1.0, vEdge.y)) * (1.0 - smoothstep(${f(GREAT.full)}, ${f(GREAT.gone * 0.8)}, abs(vOn.y)));
    // a sheet stands for a layer of mist as deep as the sheets are apart: looked along, there is the more of it in the way
    float square = abs(dot(normalize(vRel), normalize(vLie)));
    a = vThins.z * (1.0 - exp(-a / (vThins.z * max(square, 0.28)))) * smoothstep(0.015, 0.20, square);   // but where a sheet is seen on edge it would be a line in the sky, which mist has not
    if (a < 0.004) discard;
    vec3 lie = normalize(vLie + (n.rgb - 0.5) * 1.6);   // lit as drops in the air are, from all round: it has no side of its own
    lie *= sign(-dot(lie, vRel));   // seen from either side
    gl_FragColor = vec4(dropsLit(vRel, lie, 0.15 + 0.3 * a), a);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export class Spindrift {
  constructor(air, water, many = [620, 340, 260]) {
    const g = new THREE.InstancedBufferGeometry(), seeds = [], spans = [];
    SPANS.forEach((span, k) => { for (let i = 0; i < many[k]; i++) { seeds.push((i + seeded(i, 11 + k)) / many[k], seeded(i, 21 + k), seeded(i, 31 + k), seeded(i, 41 + k)); spans.push(...span); } });
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(new Float32Array(seeds), 4));
    g.setAttribute('aSpan', new THREE.InstancedBufferAttribute(new Float32Array(spans), 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    const shared = [...ON_WATER, 'uGulfU', 'uRidge'];
    this.uniforms = { ...Object.fromEntries(LIGHT.map((n) => [n, air[n]])), ...Object.fromEntries(shared.map((n) => [n, water[n]])), uPace: { value: 50 }, uDriftTime: { value: 0 }, uMuch: { value: 1 }, uBroken: { value: 0 } };
    this.puffs = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: DRIFT_VERTEX, fragmentShader: DRIFT_FRAGMENT, uniforms: this.uniforms, transparent: true, depthWrite: false }));
    Object.assign(this.puffs, { frustumCulled: false, renderOrder: 6, name: 'sea.spindrift' });
    // the veil: a sheet along the crest, its strips closest where the eye is nearest, as the wave's own are (sea-water.js, RIDGE)
    const [along, back] = VEIL.grid, sheets = VEIL.sheets.length, one = (along + 1) * (back + 1), at = new Float32Array(sheets * one * 2), which = new Float32Array(sheets * one), index = [];
    for (let k = 0, n = 0; k < sheets; k++) for (let j = 0; j <= back; j++) for (let i = 0; i <= along; i++) { which[n / 2] = k; at[n++] = i / along; at[n++] = j / back; }
    for (let k = 0; k < sheets; k++) for (let j = 0; j < back; j++) for (let i = 0; i < along; i++) { const a = k * one + j * (along + 1) + i, b = a + along + 1; index.push(a, a + 1, b, b, a + 1, b + 1); }
    const sheet = new THREE.BufferGeometry();
    sheet.setAttribute('aAt', new THREE.BufferAttribute(at, 2));
    sheet.setAttribute('aSheet', new THREE.BufferAttribute(which, 1));
    sheet.setAttribute('position', new THREE.BufferAttribute(new Float32Array(sheets * one * 3), 3));
    sheet.setIndex(index);
    Object.assign(this.uniforms, { uSheet: { value: VEIL.sheets.map((v) => new THREE.Vector4(...v.slice(0, 4))) }, uSink: { value: VEIL.sheets.map((v) => v[4]) }, uMost: { value: VEIL.sheets.map((v) => v[5]) } });
    this.veil = new THREE.Mesh(sheet, new THREE.ShaderMaterial({ vertexShader: VEIL_VERTEX, fragmentShader: VEIL_FRAGMENT, uniforms: this.uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
    Object.assign(this.veil, { frustumCulled: false, renderOrder: 5, name: 'sea.veil' });
    this.mesh = new THREE.Group();
    this.mesh.add(this.veil, this.puffs);
    Object.assign(this.mesh, { visible: false, name: 'sea.spindrift' });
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

  dispose() { this.mesh.removeFromParent(); for (const m of [this.veil, this.puffs]) { m.geometry.dispose(); m.material.dispose(); } }
}
