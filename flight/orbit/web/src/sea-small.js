// sea-small.js — the small waves drawn from their spectrum (sea-spectrum.js) on the graphics card: each frame the waves of three tiles are turned to
// the time, and summed by the fast Fourier transform (Stockham's, radix two), a pass for each halving, the tiles side by side in one
// picture. What comes out is a texture a tile, with its smaller copies: the slopes east and north, and how the surface is folded together along
// each, which sharpens the crests and tells where one breaks. MIT.

import * as THREE from 'three';
import { PERIOD, TILES, spectrum, varianceOf } from './sea-spectrum.js';

const VERTEX = 'void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }';
const f = (x) => { const t = String(x); return /[.e]/.test(t) ? t : `${t}.0`; };

const TURN = /* glsl */ `
  precision highp float;
  precision highp int;
  uniform highp sampler2D uFrom;
  uniform float uT;                // s, within PERIOD
  const float SIZE[3] = float[3](${TILES.map((t) => f(t.size)).join(', ')});
  layout(location = 0) out vec4 o;
  void main() {
    ivec2 p = ivec2(gl_FragCoord.xy);
    int tile = p.x / N;
    vec4 h0 = texelFetch(uFrom, p, 0);
    ivec2 i = ivec2(p.x - tile * N, p.y);
    vec2 k2 = vec2(i - N * ivec2(greaterThanEqual(i, ivec2(N / 2)))) * (6.283185307 / SIZE[tile]);
    float k = max(length(k2), 1e-6), w = floor(sqrt(9.80665 * k) * ${f((PERIOD / (2 * Math.PI)).toFixed(9))} + 0.5) * ${f(((2 * Math.PI) / PERIOD).toFixed(12))} * uT;
    float c = cos(w), s = sin(w);
    vec2 h = vec2(h0.x * c + h0.y * s + h0.z * c - h0.w * s, h0.y * c - h0.x * s + h0.w * c + h0.z * s);
    // the slope east and, turned a quarter, the slope north; and the folding along each, so
    vec2 a = vec2(-k2.y, k2.x), b = k2 * k2 / k;
    o = vec4(a.x * h.x - a.y * h.y, a.x * h.y + a.y * h.x, b.x * h.x - b.y * h.y, b.x * h.y + b.y * h.x);
  }
`;
const HALVE = /* glsl */ `
  precision highp float;
  precision highp int;
  uniform highp sampler2D uFrom;
  uniform int uSpan;               // how many are summed so far
  uniform int uAlong;              // 0 along the rows, 1 up the columns
  layout(location = 0) out vec4 o;
  void main() {
    ivec2 p = ivec2(gl_FragCoord.xy);
    int tile = p.x / N, x = uAlong == 0 ? p.x - tile * N : p.y, two = 2 * uSpan, in_ = x % two, j = (x / two) * uSpan + in_ % uSpan;
    ivec2 a = uAlong == 0 ? ivec2(tile * N + j, p.y) : ivec2(p.x, j), b = uAlong == 0 ? a + ivec2(N / 2, 0) : a + ivec2(0, N / 2);
    float t = 6.283185307 * float(in_) / float(two);
    vec2 w = vec2(cos(t), sin(t));
    vec4 u = texelFetch(uFrom, a, 0), v = texelFetch(uFrom, b, 0);
    o = u + vec4(w.x * v.x - w.y * v.y, w.x * v.y + w.y * v.x, w.x * v.z - w.y * v.w, w.x * v.w + w.y * v.z);
  }
`;
const APART = /* glsl */ `
  precision highp float;
  precision highp int;
  uniform highp sampler2D uFrom;
  uniform int uTile;
  uniform float uBias;             // a half where it is kept in bytes, which hold nothing under nought: no slope of one tile's is over a half
  layout(location = 0) out vec4 o;
  void main() { o = texelFetch(uFrom, ivec2(gl_FragCoord.xy) + ivec2(uTile * N, 0), 0) + uBias; }
`;

export class SmallWaves {
  // bytes: what is read is kept in bytes, not halves, which a small card filters twice as fast.
  // n: texels a side of a tile (a power of two); long: how far along the pixel's foot each tile is filtered, in its widths
  constructor(renderer, n = 256, long = [4, 2, 1], bytes = false) {
    this.n = n;
    this.bias = bytes ? 0.5 : 0;
    this.canFloat = Boolean(renderer.getContext().getExtension('EXT_color_buffer_float') || renderer.getContext().getExtension('EXT_color_buffer_half_float'));
    if (!this.canFloat) return;
    const target = (w, h, over = {}) => new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false, stencilBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false, ...over });
    // the waves as they start, the three tiles side by side
    const all = new Float32Array(3 * n * n * 4);
    TILES.forEach((t, k) => { const s = spectrum(t, n, 1845 + 7 * k); for (let j = 0; j < n; j++) all.set(s.subarray(j * n * 4, (j + 1) * n * 4), (j * 3 * n + k * n) * 4); });
    this.start = new THREE.DataTexture(all, 3 * n, n, THREE.RGBAFormat, THREE.FloatType);
    Object.assign(this.start, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false });
    this.start.needsUpdate = true;
    this.pair = [target(3 * n, n), target(3 * n, n)];
    this.tiles = TILES.map((t, k) => {
      const m = target(n, n, { minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: long[k], type: bytes ? THREE.UnsignedByteType : THREE.HalfFloatType });
      m.texture.name = `orbit.sea.small.${k}`;
      return m;
    });
    const pass = (fragmentShader, uniforms) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VERTEX, fragmentShader, uniforms: { uFrom: { value: null }, ...uniforms }, defines: { N: n }, depthTest: false, depthWrite: false, blending: THREE.NoBlending, toneMapped: false });
    this.turn = pass(TURN, { uT: { value: 0 } });
    this.halve = pass(HALVE, { uSpan: { value: 1 }, uAlong: { value: 0 } });
    this.apart = pass(APART, { uTile: { value: 0 }, uBias: { value: this.bias } });
    this.mesh = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)), this.turn);
    this.mesh.frustumCulled = false;
    this.scene = new THREE.Scene();
    this.scene.add(this.mesh);
    this.camera = new THREE.Camera();
    this.t = null;
  }

  // What the water reads: the textures, and for each tile what a shader wants to know of it: a metre as a share of it, the variance of its
  // slopes, and the levels of its smaller copies between which its waves are averaged away.
  reads() {
    const n = this.n;
    return TILES.map((t, k) => ({ texture: this.tiles[k].texture, per: 1 / t.size, turn: t.turn, variance: varianceOf(t), from: Math.log2((t.short * n) / (2 * t.size)), to: Math.log2((t.long * n) / (1.4 * t.size)) }));
  }

  // The waves at a time of the flight. Whatever was being drawn into is bound again.
  draw(renderer, t) {
    if (!this.canFloat || t === this.t) return;
    this.t = t;
    const was = renderer.getRenderTarget(), face = renderer.getActiveCubeFace(), mip = renderer.getActiveMipmapLevel(), auto = renderer.autoClear;
    renderer.autoClear = false;
    const go = (material, from, to) => { material.uniforms.uFrom.value = from; this.mesh.material = material; renderer.setRenderTarget(to); renderer.render(this.scene, this.camera); };
    let [a, b] = this.pair;
    this.turn.uniforms.uT.value = t % PERIOD;
    go(this.turn, this.start, a);
    for (const along of [0, 1]) {
      this.halve.uniforms.uAlong.value = along;
      for (let span = 1; span < this.n; span *= 2) { this.halve.uniforms.uSpan.value = span; go(this.halve, a.texture, b); [a, b] = [b, a]; }
    }
    this.tiles.forEach((m, k) => { this.apart.uniforms.uTile.value = k; go(this.apart, a.texture, m); });
    renderer.setRenderTarget(was, face, mip);
    renderer.autoClear = auto;
  }

  // Its passes, [thing, camera] each, for whoever asks for shaders ahead (warm.js): one thing for each of its three.
  asides() { return this.canFloat ? (this.all ||= [this.turn, this.halve, this.apart].map((m) => [Object.assign(new THREE.Mesh(this.mesh.geometry, m), { frustumCulled: false }), this.camera])) : []; }

  dispose() { if (!this.canFloat) return; for (const x of [this.start, ...this.pair, ...this.tiles, this.turn, this.halve, this.apart, this.mesh.geometry]) x.dispose(); }
}
