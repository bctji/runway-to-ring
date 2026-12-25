// storm-rain.js — the storm's rain as the eye meets it: drops in the air about the eye, drawn out into streaks by the speed they go past at; water running
// off the lens, outward from the point the craft flies toward; and water streaming back over the craft from its nose and its leading edges. All three are
// lines, two ends each, placed by the card from a seed and the flight's clock: nothing is kept from one frame to the next but how far the air has gone by.
// How many are seen goes with the rain's rate where the craft is, as the core has it (orbit_storm.h). Drawn over the storm's cloud (storm.js), for the
// cloud's own pass knows nothing of what is nearer than it. MIT.

import * as THREE from 'three';
import { seeded } from './fx-math.js';
import { RAIN } from './storm-level.js';


// the craft's leading edges and spine, body axes (x forward, y right, z down), m: where water gathers and runs back from (craft-shape.js's outline, near enough)
const EDGES = [[[18, 0, -0.4], [-2, -4.6, 0.2]], [[18, 0, -0.4], [-2, 4.6, 0.2]], [[-2, -4.6, 0.2], [-12, -9, 0.3]], [[-2, 4.6, 0.2], [-12, 9, 0.3]], [[15, 0, -1.3], [-6, 0, -1.9]]];

const AIR_VERT = /* glsl */ `
  attribute vec4 seed;
  uniform vec3 uScroll;    // how far the air has gone by the eye, in boxes
  uniform vec3 uStreak;    // a drop's way past the eye while the shutter is open, m
  uniform float uBox, uShown;
  varying float vFade;
  void main() {
    vec3 p = (fract(seed.xyz + uScroll) - 0.5) * uBox;
    float far = length(p);
    vFade = step(seed.w, uShown) * smoothstep(1.5, 5.0, far) * (1.0 - smoothstep(0.38 * uBox, 0.5 * uBox, far)) * (0.35 + 0.45 * fract(seed.w * 17.0));
    gl_Position = projectionMatrix * viewMatrix * vec4(p - uStreak * position.x, 1.0);
  }
`;
const LENS_VERT = /* glsl */ `
  attribute vec4 seed;
  uniform vec2 uFrom;      // where on the picture the craft flies toward
  uniform float uClock, uShown, uAspect, uFast;
  varying float vFade;
  void main() {
    float a = 6.2831853 * seed.x, along = fract(seed.y + uClock * (0.5 + seed.z) * uFast), r = 0.15 + 1.7 * along * along;
    vec2 way = vec2(cos(a), sin(a) * uAspect);
    vFade = step(seed.w, uShown) * smoothstep(0.0, 0.15, along) * (1.0 - smoothstep(0.75, 1.0, along)) * 0.22;
    gl_Position = vec4(uFrom + way * (r + position.x * (0.015 + 0.07 * along)), 0.0, 1.0);
  }
`;
const HULL_VERT = /* glsl */ `
  attribute vec4 seed;
  attribute vec3 from;     // where on the craft it begins, body axes
  uniform vec3 uCraft, uFwd, uRight, uDown;   // the craft from the eye, and its axes, three.js's
  uniform vec3 uWind;      // the air's way past the craft, body axes, unit
  uniform float uClock, uShown, uFast;
  varying float vFade;
  void main() {
    float along = fract(seed.y + uClock * (1.5 + 2.0 * seed.z) * uFast), run = 2.0 + 14.0 * seed.x;
    vec3 b = from + uWind * (run * (along + position.x * 0.22)) + vec3(0.0, 0.0, -0.12 - 0.5 * along * seed.z);
    vFade = step(seed.w, uShown) * smoothstep(0.0, 0.1, along) * (1.0 - along) * 0.5;
    gl_Position = projectionMatrix * viewMatrix * vec4(uCraft + uFwd * b.x + uRight * b.y + uDown * b.z, 1.0);
  }
`;
const FRAG = /* glsl */ `
  precision highp float;
  uniform vec3 uLight;
  varying float vFade;
  void main() {
    if (vFade <= 0.003) discard;
    gl_FragColor = vec4(uLight * vFade, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

function lines(count, seedOf, more = null) {
  const g = new THREE.BufferGeometry(), pos = new Float32Array(count * 6), seed = new Float32Array(count * 8);
  for (let i = 0; i < count; i++) {
    pos[i * 6 + 3] = 1;   // its other end
    for (let e = 0; e < 2; e++) for (let k = 0; k < 4; k++) seed[(i * 2 + e) * 4 + k] = seeded(i * 4 + k, seedOf);
  }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('seed', new THREE.BufferAttribute(seed, 4));
  if (more) more(g, count);
  return g;
}

/** The three kinds of streak for a tier; drawn by draw() over the picture that is bound. */
export class StormRain {
  constructor(tier) {
    const [air, lens, hull] = RAIN.counts[tier] || RAIN.counts.medium;
    this.scene = new THREE.Scene();
    this.light = { value: new THREE.Vector3(1, 1, 1) };
    const make = (vertexShader, uniforms, geometry) => {
      const m = new THREE.LineSegments(geometry, new THREE.ShaderMaterial({ vertexShader, fragmentShader: FRAG, uniforms: { ...uniforms, uLight: this.light }, depthTest: false, depthWrite: false, transparent: true, blending: THREE.AdditiveBlending }));
      m.frustumCulled = false;
      this.scene.add(m);
      return m;
    };
    this.air = air ? make(AIR_VERT, { uScroll: { value: new THREE.Vector3() }, uStreak: { value: new THREE.Vector3() }, uBox: { value: RAIN.box }, uShown: { value: 0 } }, lines(air, 71)) : null;
    this.lens = lens ? make(LENS_VERT, { uFrom: { value: new THREE.Vector2() }, uClock: { value: 0 }, uShown: { value: 0 }, uAspect: { value: 1 }, uFast: { value: 1 } }, lines(lens, 72)) : null;
    this.hull = hull ? make(HULL_VERT, {
      uCraft: { value: new THREE.Vector3() }, uFwd: { value: new THREE.Vector3() }, uRight: { value: new THREE.Vector3() }, uDown: { value: new THREE.Vector3() }, uWind: { value: new THREE.Vector3(-1, 0, 0) },
      uClock: { value: 0 }, uShown: { value: 0 }, uFast: { value: 1 },
    }, lines(hull, 73, (g, n) => {
      const from = new Float32Array(n * 6);
      for (let i = 0; i < n; i++) {
        const [a, b] = EDGES[i % EDGES.length], u = seeded(i, 74);
        for (let e = 0; e < 2; e++) for (let k = 0; k < 3; k++) from[(i * 2 + e) * 3 + k] = a[k] + (b[k] - a[k]) * u;
      }
      g.setAttribute('from', new THREE.BufferAttribute(from, 3));
    })) : null;
    this.scroll = [0, 0, 0];
    this.t = null;
    this.shown = 0;
  }

  get materials() { return [this.air, this.lens, this.hull].filter(Boolean).map((m) => m.material); }
  asides(camera, screen) { return [this.air, this.lens, this.hull].filter(Boolean).map((m) => [m, camera, screen]); }

  // rain: mm/h where the craft is; t: the flight's clock; fwd, right, down: the craft's axes, and craft: its place from the eye, all three.js's; up: up there;
  // tas: m/s through the air; slip: [alpha, beta], rad; light: what the rain shines with; camera: the frame's; inside: the eye is in the cockpit.
  update({ rain, t, fwd, right, down, up, craft, tas, slip, light, camera, inside }) {
    const shown = this.shown = Math.min(1, Math.max(0, rain / RAIN.full)) ** 0.6 * (rain > 0.3 ? 1 : 0);
    for (const m of [this.air, this.lens, this.hull]) if (m) m.visible = shown > 0;
    if (!(shown > 0)) { this.t = t; return; }
    // the air's way past the craft, m/s: back along its way through the air, and the drops' own fall
    const [a, b] = slip, wind = [-Math.cos(a) * Math.cos(b), -Math.sin(b), -Math.sin(a) * Math.cos(b)];   // body axes, unit
    const past = [0, 1, 2].map((i) => tas * (fwd[i] * wind[0] + right[i] * wind[1] + down[i] * wind[2]) - RAIN.fall * up[i]);
    const dt = this.t === null ? 0 : Math.min(0.2, Math.max(0, t - this.t));
    this.t = t;
    this.scroll = this.scroll.map((v, i) => { const s = v + (past[i] * dt) / RAIN.box; return s - Math.floor(s); });
    this.light.value.set(...light);
    if (this.air) {
      const u = this.air.material.uniforms;
      u.uScroll.value.set(...this.scroll);
      u.uStreak.value.set(...past.map((v) => v * RAIN.shutter));
      u.uShown.value = shown;
    }
    if (this.lens) {
      // the point of the picture the air comes from: where the craft flies toward, if that is before the eye
      const v = new THREE.Vector3(-past[0], -past[1], -past[2]).normalize().applyQuaternion(camera.quaternion.clone().invert());
      const u = this.lens.material.uniforms, k = 1 / Math.tan((camera.fov * Math.PI) / 360);
      if (v.z < -0.05) u.uFrom.value.set((-v.x / v.z) * k / camera.aspect, (-v.y / v.z) * k); else u.uFrom.value.set(0, 0.2);
      u.uClock.value = t;
      u.uShown.value = shown * (v.z < 0.3 ? 1 : 0.4);
      u.uAspect.value = camera.aspect;
      u.uFast.value = Math.min(2.5, tas / 120);
    }
    if (this.hull) {
      const u = this.hull.material.uniforms;
      this.hull.visible = shown > 0 && !inside && tas > 25;
      u.uCraft.value.set(...craft);
      u.uFwd.value.set(...fwd);
      u.uRight.value.set(...right);
      u.uDown.value.set(...down);
      u.uWind.value.set(...wind);
      u.uClock.value = t;
      u.uShown.value = shown;
      u.uFast.value = Math.min(2, tas / 150);
    }
  }

  draw(renderer, camera) { if (this.shown > 0) renderer.render(this.scene, camera); }

  dispose() { for (const m of [this.air, this.lens, this.hull]) if (m) { m.geometry.dispose(); m.material.dispose(); } }
}
