// The Range's light and shade at the scale of mountains, worked out on the graphics card from the table of heights: how high the shadow of all that
// stands toward the Sun lies over every place, and how much of the sky every place sees. Whatever is over that height is in the Sun: ground, wing or
// tree. MIT.
//
// The shadow's height is the greatest, along the way to the Sun, of the ground there less what the ray has climbed by then. The first pass knows
// one step of the way, the next two, the next four: eleven have sixty kilometres of it. A step or two a frame keep up with the Sun. The way begins
// a pixel and a half off, so that no place throws a shadow on itself; what lies turned from the Sun is dark by the way it leans.

import * as THREE from 'three';
import { RANGE } from './range-land.js';

const f = (v) => { const s = String(v); return /[.e]/.test(s) ? s : `${s}.0`; };
export const SHADE_MID = 1800;     // m: heights are kept from here, for half a float has a metre in two thousand

const VERTEX = 'varying vec2 vUv; void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const TABLE = /* glsl */ `
  uniform isampler2D uTable;
  float h(vec2 m) { vec2 p = clamp(m, vec2(0.0), vec2(${f(RANGE.table - 1.01)})), q = floor(p), r = p - q; ivec2 c = ivec2(q);
    vec4 v = vec4(texelFetch(uTable, c, 0).r, texelFetch(uTable, c + ivec2(1, 0), 0).r, texelFetch(uTable, c + ivec2(0, 1), 0).r, texelFetch(uTable, c + ivec2(1, 1), 0).r);
    return mix(mix(v.x, v.y, r.x), mix(v.z, v.w, r.x), r.y) * ${f(1 / RANGE.units)}; }
`;
const FIRST = /* glsl */ `
  precision highp float;
  precision highp int;
  precision highp isampler2D;
  uniform vec2 uWay;
  uniform float uFar;
  uniform float uClimb;
  varying vec2 vUv;
  ${TABLE}
  void main() { gl_FragColor = vec4(h(vUv * ${f(RANGE.table)} + uWay * uFar / ${f(RANGE.cell)}) - uFar * uClimb - ${f(SHADE_MID)}, uFar * 0.001, 0.0, 1.0); }
`;
const NEXT = /* glsl */ `
  precision highp float;
  uniform sampler2D uFrom;
  uniform vec2 uWay;           // toward the Sun on the map, unit
  uniform float uFar;          // m of this step
  uniform float uClimb;        // m a ray to the Sun climbs in each m of the way
  varying vec2 vUv;
  void main() {
    vec2 here = textureLod(uFrom, vUv, 0.0).rg, at = vUv + uWay * uFar / ${f(2 * RANGE.half)};
    vec2 there = any(lessThan(at, vec2(0.0))) || any(greaterThan(at, vec2(1.0))) ? vec2(${f(-SHADE_MID)}, 0.0) : textureLod(uFrom, at, 0.0).rg;
    float h = there.x - uFar * uClimb;
    gl_FragColor = vec4(h > here.x ? vec2(h, there.y + uFar * 0.001) : here, 0.0, 1.0);   // and how far off what throws it is, km
  }
`;
// The heights once more, as numbers the card can read between, with smaller copies: for whatever marches through them.
const TALL = /* glsl */ `
  precision highp float;
  precision highp int;
  precision highp isampler2D;
  varying vec2 vUv;
  ${TABLE}
  void main() { gl_FragColor = vec4(h(vUv * ${f(RANGE.table)} - 0.5 + 0.001), 0.0, 0.0, 1.0); }
`;
const OPEN = /* glsl */ `
  precision highp float;
  precision highp int;
  precision highp isampler2D;
  varying vec2 vUv;
  ${TABLE}
  void main() {
    vec2 at = vUv * ${f(RANGE.table)};
    float here = h(at) + 2.0, near = 0.0, wide = 0.0;
    for (int k = 0; k < 12; k++) {
      float a = (float(k) + 0.5) * 0.5235988;
      vec2 d = vec2(cos(a), sin(a));
      float up = 0.0, low = 0.0, r = 1.4;
      for (int s = 0; s < 7; s++) {   // the steepest the ground stands that way
        float t = (h(at + d * r) - here) / (r * ${f(RANGE.cell)});
        up = max(up, t);
        if (s < 3) low = max(low, t);
        r *= 1.85;
      }
      wide += 1.0 - up / sqrt(1.0 + up * up);
      near += 1.0 - low / sqrt(1.0 + low * low);
    }
    gl_FragColor = vec4(wide / 12.0, near / 12.0, 0.0, 1.0);
  }
`;

export class RangeLight {
  constructor(table, side) {
    this.side = side;
    const half = { type: THREE.HalfFloatType, format: THREE.RGFormat, depthBuffer: false, stencilBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false };
    this.targets = [0, 1, 2].map((k) => { const t = new THREE.WebGLRenderTarget(side, side, half); t.texture.name = `orbit.range.shade${k}`; return t; });
    const s = Math.min(side, 1024);
    this.openness = new THREE.WebGLRenderTarget(s, s, { type: THREE.UnsignedByteType, format: THREE.RGBAFormat, depthBuffer: false, stencilBuffer: false, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true });
    this.openness.texture.name = 'orbit.range.open';
    this.tall = new THREE.WebGLRenderTarget(RANGE.table, RANGE.table, { ...half, format: THREE.RedFormat, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true });
    this.tall.texture.name = 'orbit.range.tall';
    const of = (fragmentShader, uniforms) => new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader, uniforms, depthTest: false, depthWrite: false, blending: THREE.NoBlending, toneMapped: false });
    this.first = of(FIRST, { uTable: { value: table }, uWay: { value: new THREE.Vector2(1, 0) }, uFar: { value: 1.5 * (2 * RANGE.half) / side }, uClimb: { value: 0.3 } });
    this.next = of(NEXT, { uFrom: { value: null }, uWay: { value: new THREE.Vector2(1, 0) }, uFar: { value: 32 }, uClimb: { value: 0.3 } });
    this.open = of(OPEN, { uTable: { value: table } });
    this.high = of(TALL, { uTable: { value: table } });
    this.scene = new THREE.Scene();
    this.mesh = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)), this.first);
    this.mesh.frustumCulled = false;
    this.scene.add(this.mesh);
    this.camera = new THREE.Camera();
    this.reads = { uShade: { value: this.targets[0].texture }, uOpen: { value: this.openness.texture }, uTall: { value: this.tall.texture } };
    this.front = 0;          // the target that is read; the other two are worked in
    this.at = -1;            // the pass that is next, or -1
    this.sun = null;
    this.opened = false;
    this.passes = Math.ceil(Math.log2(60000 / (2 * RANGE.half / side)));
  }

  // Its passes, [thing, camera] each, for whoever asks for shaders ahead (warm.js): one thing for each of its four.
  asides() { return (this.all ||= [this.first, this.next, this.open, this.high].map((m) => [Object.assign(new THREE.Mesh(this.mesh.geometry, m), { frustumCulled: false }), this.camera])); }

  pass(renderer, material, target) {
    const was = renderer.getRenderTarget(), auto = renderer.autoClear;
    renderer.autoClear = false;
    this.mesh.material = material;
    renderer.setRenderTarget(target);
    renderer.render(this.scene, this.camera);
    renderer.setRenderTarget(was);
    renderer.autoClear = auto;
  }

  // Each frame: the way to the Sun on the Range's own axes. all: the whole of it now, for a picture that has none yet.
  update(renderer, sun, all = false) {
    if (!this.opened) { this.opened = true; this.pass(renderer, this.open, this.openness); this.pass(renderer, this.high, this.tall); }
    const moved = this.sun ? Math.acos(Math.min(1, sun[0] * this.sun[0] + sun[1] * this.sun[1] + sun[2] * this.sun[2])) : 9;
    if (this.at < 0 && moved > 0.0022) { this.sun = sun.slice(); this.at = 0; }   // an eighth of a degree: half a minute
    let n = all || moved > 0.03 ? 99 : 1;
    for (; this.at >= 0 && n > 0; n--) {
      const [a, b] = [0, 1, 2].filter((k) => k !== this.front), up = Math.max(0.012, this.sun[2]), flat = Math.hypot(this.sun[0], this.sun[1]) || 1e-6;
      if (this.at === 0) {
        this.first.uniforms.uWay.value.set(this.sun[0] / flat, this.sun[1] / flat);
        this.first.uniforms.uClimb.value = up / flat;
        this.pass(renderer, this.first, this.targets[a]);
      } else {
        const odd = this.at % 2, u = this.next.uniforms;
        u.uFrom.value = this.targets[odd ? a : b].texture;
        u.uWay.value.set(this.sun[0] / flat, this.sun[1] / flat);
        u.uClimb.value = up / flat;
        u.uFar.value = ((2 * RANGE.half) / this.side) * 2 ** (this.at - 1);
        this.pass(renderer, this.next, this.targets[odd ? b : a]);
      }
      if (++this.at > this.passes) {
        this.front = (this.at - 1) % 2 ? b : a;
        this.reads.uShade.value = this.targets[this.front].texture;
        this.at = -1;
      }
    }
  }

  bytes() { return this.side ** 2 * 12 + this.openness.width ** 2 * 5.4 + RANGE.table ** 2 * 2.7; }
  dispose() { for (const t of [...this.targets, this.openness, this.tall]) t.dispose(); this.mesh.geometry.dispose(); for (const m of [this.first, this.next, this.open, this.high]) m.dispose(); }
}
