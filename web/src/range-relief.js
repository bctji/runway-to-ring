// What is finer on the Range than its table, for as far as one sees: the gullies and the ledges of core/range_rock.h, worked out once on the graphics
// card for all of it at sixteen metres a pixel, as slopes for the light to fall on. Near by the ground's own corners have them, and they are the
// same ones: so nothing is there one moment and otherwise the next as one comes nearer. And with them, once instead of at every pixel of every frame,
// where the woods stand, and flat cuts through the globe's blocks of noise and of small waves. MIT.

import * as THREE from 'three';
import { RANGE } from './range-land.js';
import { STUFF } from './range-stuff.js';

const f = (v) => { const s = String(v); return /[.e]/.test(s) ? s : `${s}.0`; };
export const RELIEF = { tiles: 8, flat: 256 };   // pieces to a side that it is made in; and pixels to a side of the noise

const VERTEX = 'void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }';

// core/range_rock.h, word for word but for the card's own numbers; range.test.mjs holds the two against each other by their constants
export const ROCK_GLSL = /* glsl */ `
  uint dice(ivec2 c, uint seed) { uint h = seed ^ uint(c.x) * 0x8da6b343u ^ uint(c.y) * 0xd8163841u; h = (h ^ (h >> 13)) * 0x5bd1e995u; h = (h ^ (h >> 15)) * 0x27d4eb2du; return h ^ (h >> 16); }
  float swell(vec2 p, uint seed) {
    vec2 q = floor(p), r = p - q, s = r * r * (3.0 - 2.0 * r);
    ivec2 c = ivec2(q);
    vec4 v = vec4(uvec4(dice(c, seed), dice(c + ivec2(1, 0), seed), dice(c + ivec2(0, 1), seed), dice(c + ivec2(1, 1), seed)) >> 8) * (2.0 / 16777216.0) - 1.0;
    return mix(mix(v.x, v.y, s.x), mix(v.z, v.w, s.x), s.y);
  }
  void gullies(vec2 p, float wide, vec2 across, uint seed, out float run, out float lean) {
    vec2 u = p / (wide * 1.45), q = floor(u), r = u - q;
    float sum = 0.0, slant = 0.0, all = 0.0;
    for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
      uint h = dice(ivec2(q) + ivec2(i, j), seed);
      vec2 d = r - vec2(i, j) - 0.2 - vec2(uvec2(h & 0xffffu, h >> 16)) * (0.6 / 65535.0);
      float d2 = dot(d, d);
      if (d2 >= 1.44) continue;
      float w = 1.0 - d2 / 1.44, t = dot(d, across) * 1.45;
      w = w * w * w;
      t -= floor(t + 0.5);
      float z = 2.0 * abs(t);
      sum += w * (1.0 - 2.0 * z * z * (3.0 - 2.0 * z));
      slant += w * (t < 0.0 ? 3.82 : -3.82) * z * (1.0 - z);
      all += w;
    }
    run = sum / all;
    lean = slant / all;
  }
  float ledge(float t) { t -= floor(t) + 0.5; return t * (4.0 * t * t - 1.0); }
  float detail(vec2 p, float high, vec2 slope, float finest) {
    float s = length(slope), worn = smoothstep(0.18, 0.66, s), add = 0.0;
    if (worn > 0.0) {
      float stones = smoothstep(0.52, 0.60, s) * (1.0 - smoothstep(0.68, 0.80, s)), cut = worn * (1.0 - 0.70 * stones) * (0.85 + 0.45 * swell(p / 610.0, 11u)) * max(s, 1.0);
      vec2 g = slope;
      float wide = 236.0, tall = 11.0 * cut;
      for (int k = 0; k < 5; k++) {
        if (wide < finest) break;
        vec2 across = vec2(-g.y, g.x) / (length(g) + 1e-9);
        float run, lean;
        gullies(p, wide, across, 71u + 13u * uint(k), run, lean);
        add += tall * run;
        g += across * (lean * tall * 6.2832 / wide);
        wide *= k == 0 ? 0.47 : 0.44;
        tall *= k == 0 ? 0.62 : 0.46;
      }
    }
    float bare = smoothstep(0.96, 1.7, s);
    if (bare > 0.0) {
      float z = high + add + 0.055 * p.x - 0.030 * p.y + 22.0 * swell(p / 430.0, 21u) + 6.0 * swell(p / 83.0, 22u), bed = z / 67.0 + 0.60 * swell(vec2(z / 130.0, 0.5), 24u) + 0.16 * swell(p / 260.0, 26u);
      float kind = smoothstep(-0.45, 0.35, swell(p / 2700.0, 23u)), broken = smoothstep(-0.30, 0.60, swell(vec2(p.x / 210.0 + z / 90.0, p.y / 210.0), 25u) + 0.35 * swell(vec2(p.x / 60.0, p.y / 60.0 + z / 50.0), 27u));
      add += bare * (0.25 + 0.75 * kind) * broken * 67.0 * 0.72 * ledge(bed);
    }
    return add;
  }
`;

// The table between its places by Catmull and Rom's curve, with its slope, as core/range.cpp reads it; and what is finer, but where there is water.
const HEIGHT = (side) => /* glsl */ `
  precision highp float;
  precision highp int;
  precision highp isampler2D;
  uniform isampler2D uTable;
  uniform sampler2D uSlopes;
  uniform vec2 uFrom;          // m on the map: the tile's south-west corner
  ${ROCK_GLSL}
  vec4 curve(float x) { float a = x * x, b = a * x; return 0.5 * vec4(-b + 2.0 * a - x, 3.0 * b - 5.0 * a + 2.0, -3.0 * b + 4.0 * a + x, b - a); }
  vec4 lean(float x) { float a = x * x; return 0.5 * vec4(-3.0 * a + 4.0 * x - 1.0, 9.0 * a - 10.0 * x, -9.0 * a + 8.0 * x + 1.0, 3.0 * a - 2.0 * x); }
  void main() {
    vec2 p = uFrom + (gl_FragCoord.xy - 1.0) * ${f((2 * RANGE.half) / side)}, u = p / ${f(RANGE.cell)} + ${f(RANGE.table / 2)}, q = floor(u), r = u - q;
    vec4 a = curve(r.x), da = lean(r.x), b = curve(r.y), db = lean(r.y);
    float h = 0.0;
    vec2 g = vec2(0.0);
    for (int j = 0; j < 4; j++) {
      vec4 row;
      for (int i = 0; i < 4; i++) row[i] = float(texelFetch(uTable, clamp(ivec2(q) + ivec2(i, j) - 1, ivec2(0), ivec2(${RANGE.table - 1})), 0).r) * ${f(1 / RANGE.units)};
      h += b[j] * dot(a, row);
      g += vec2(b[j] * dot(da, row), db[j] * dot(a, row));
    }
    g /= ${f(RANGE.cell)};
    float wet = textureLod(uSlopes, (p / ${f(RANGE.cell)} + ${f(RANGE.table / 2 + 0.5)}) / ${f(RANGE.table)}, 0.0).a * 255.0 - 128.0;
    float add = h > 0.0 ? detail(p, h, g, ${f((2.5 * 2 * RANGE.half) / side)}) * smoothstep(0.0, 30.0, -wet) : 0.0;
    gl_FragColor = vec4(add, g, h);
  }
`;
// And its slopes, by the root as every slope of the Range's is kept; whether it is a hollow or an edge; and how far it lies under the table's ground.
const SLOPES = (side) => /* glsl */ `
  precision highp float;
  uniform highp sampler2D uHigh;
  uniform vec2 uAt;            // the tile's first pixel
  void main() {
    ivec2 c = ivec2(gl_FragCoord.xy - uAt) + 1;
    vec4 here = texelFetch(uHigh, c, 0);
    float e = texelFetch(uHigh, c + ivec2(1, 0), 0).r, w = texelFetch(uHigh, c - ivec2(1, 0), 0).r, n = texelFetch(uHigh, c + ivec2(0, 1), 0).r, s = texelFetch(uHigh, c - ivec2(0, 1), 0).r;
    const float A = ${f((2 * RANGE.half) / side)};
    vec2 g = here.gb + vec2(e - w, n - s) / (2.0 * A), q = sign(g) * sqrt(min(abs(g) / 5.0, 1.0));
    gl_FragColor = vec4(0.5 + 0.5 * q, 0.5 + 0.5 * clamp((e + w + n + s - 4.0 * here.r) / (1.25 * A), -1.0, 1.0), 0.5 + 0.5 * clamp(-here.r / 26.0, -1.0, 1.0));
  }
`;

// Where the woods stand, at half as fine: how thick, and which of them are larches.
const KEPT = 4;
const COVER = (side) => /* glsl */ `
  precision highp float;
  uniform highp sampler2D uHigh;
  uniform vec2 uFrom;
  uniform vec2 uAt;
  uniform vec3 uKept[${KEPT}];   // where something is built: x and y, and how far about it no tree stands, m
  ${STUFF}
  void main() {
    vec2 q = gl_FragCoord.xy - uAt;
    ivec2 c = ivec2(q) * 2 + 1;
    vec4 t = 0.25 * (texelFetch(uHigh, c, 0) + texelFetch(uHigh, c + ivec2(1, 0), 0) + texelFetch(uHigh, c + ivec2(0, 1), 0) + texelFetch(uHigh, c + 1, 0));
    vec2 p = uFrom + q * ${f((4 * RANGE.half) / side)};
    float wood = woods(p, t.a + t.r, t.gb, clamp(-t.r / 26.0, -1.0, 1.0));
    for (int k = 0; k < ${KEPT}; k++) wood *= smoothstep(uKept[k].z - 20.0, uKept[k].z + 40.0, length(p - uKept[k].xy) + (uKept[k].z > 0.0 ? 0.0 : 100.0));
    gl_FragColor = vec4(wood, larches(p, t.a), 0.0, 1.0);
  }
`;
const FLAT = /* glsl */ `
  precision highp float;
  uniform highp sampler3D uBlock;
  void main() { gl_FragColor = textureLod(uBlock, vec3(gl_FragCoord.xy / ${f(RELIEF.flat)}, 0.31), 0.0); }
`;

export class RangeRelief {
  constructor(table, slopes, uniforms, side, slant = 4, kept = []) {   // slant: how finely they are read at a slant; kept: where no tree may stand (range-built.js)
    this.side = side;
    this.tile = side / RELIEF.tiles;
    this.grain = uniforms.uGrain;
    this.bump = uniforms.uBump;
    const near = { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false, stencilBuffer: false, generateMipmaps: false };
    const target = (w, format, name, more) => { const t = new THREE.WebGLRenderTarget(w, w, { type: THREE.UnsignedByteType, format, depthBuffer: false, stencilBuffer: false, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, anisotropy: slant, ...more }); t.texture.name = `orbit.range.${name}`; return t; };
    this.high = new THREE.WebGLRenderTarget(this.tile + 2, this.tile + 2, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, ...near });
    this.target = target(side, THREE.RGBAFormat, 'relief');
    this.cover = target(side / 2, THREE.RGFormat, 'cover', { anisotropy: 1 });
    [this.flat, this.waves] = ['noise', 'waves'].map((n) => target(RELIEF.flat, THREE.RGBAFormat, n, { anisotropy: 1, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping }));
    this.reads = { uRelief: { value: this.target.texture }, uCover: { value: this.cover.texture }, uFlat: { value: this.flat.texture }, uWaves: { value: this.waves.texture } };
    const of = (fragmentShader, more) => new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader, uniforms: more, depthTest: false, depthWrite: false, blending: THREE.NoBlending, toneMapped: false }), high = { value: this.high.texture };
    this.first = of(HEIGHT(side), { uTable: { value: table }, uSlopes: { value: slopes }, uFrom: { value: new THREE.Vector2() } });
    this.next = of(SLOPES(side), { uHigh: high, uAt: { value: new THREE.Vector2() } });
    this.woods = of(COVER(side), { uHigh: high, uGrain: uniforms.uGrain, uFrom: this.first.uniforms.uFrom, uAt: { value: new THREE.Vector2() }, uKept: { value: Array.from({ length: KEPT }, (_, k) => new THREE.Vector3(...(3 * k < kept.length ? kept.slice(3 * k, 3 * k + 3) : [0, 0, 0]))) } });
    this.cut = of(FLAT, { uBlock: { value: null } });
    // before all that the table's own slopes, so that there is something to see by, and no woods
    this.rough = of(`precision highp float; uniform sampler2D uSlopes; void main() { vec4 t = textureLod(uSlopes, gl_FragCoord.xy / ${f(side)} + ${f(0.5 / RANGE.table)}, 0.0); gl_FragColor = vec4(t.rg, 0.5, 0.5); }`, { uSlopes: { value: slopes } });
    this.none = of('void main() { gl_FragColor = vec4(0.0); }', {});
    this.scene = new THREE.Scene();
    this.mesh = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)), this.rough);
    this.mesh.frustumCulled = false;
    this.scene.add(this.mesh);
    this.camera = new THREE.Camera();
    this.todo = null;
  }

  // Its passes, [thing, camera] each, for whoever asks for shaders ahead (warm.js): one thing for each of its six.
  asides() { return (this.all ||= [this.rough, this.none, this.first, this.next, this.woods, this.cut].map((m) => [Object.assign(new THREE.Mesh(this.mesh.geometry, m), { frustumCulled: false }), this.camera])); }

  pass(renderer, material, target) {
    const was = renderer.getRenderTarget(), auto = renderer.autoClear;
    renderer.autoClear = false;
    this.mesh.material = material;
    renderer.setRenderTarget(target);
    renderer.render(this.scene, this.camera);
    renderer.setRenderTarget(was);
    renderer.autoClear = auto;
  }

  // So many of its pieces more, the nearest to the eye first. True once all of it is made.
  update(renderer, eye, most) {
    const per = RELIEF.tiles, wide = (2 * RANGE.half) / per;
    if (!this.todo) {
      if (!this.grain.value || !this.bump.value) return false;   // the globe has not made its noise yet
      this.pass(renderer, this.rough, this.target);
      this.pass(renderer, this.none, this.cover);
      for (const [block, to] of [[this.grain, this.flat], [this.bump, this.waves]]) { this.cut.uniforms.uBlock.value = block.value; this.pass(renderer, this.cut, to); }
      const off = ([i, j]) => Math.hypot((i + 0.5) * wide - RANGE.half - eye[0], (j + 0.5) * wide - RANGE.half - eye[1]);
      this.todo = Array.from({ length: per * per }, (_, k) => [k % per, Math.floor(k / per)]).filter(([i, j]) => Math.hypot((i + 0.5) * wide - RANGE.half, (j + 0.5) * wide - RANGE.half) < RANGE.out + wide * 0.71).sort((a, b) => off(b) - off(a));
    }
    if (!this.todo.length) return true;
    for (let n = 0; n < most && this.todo.length; n++) {
      const [i, j] = this.todo.pop(), copies = this.todo.length % 13 === 0;   // the smaller copies, now and then and at the end
      this.first.uniforms.uFrom.value.set(i * wide - RANGE.half, j * wide - RANGE.half);
      this.pass(renderer, this.first, this.high);
      for (const [target, material, w] of [[this.target, this.next, this.tile], [this.cover, this.woods, this.tile / 2]]) {
        material.uniforms.uAt.value.set(i * w, j * w);
        target.viewport.set(i * w, j * w, w, w);
        target.scissor.set(i * w, j * w, w, w);
        target.scissorTest = true;
        target.texture.generateMipmaps = copies;
        this.pass(renderer, material, target);
      }
    }
    if (!this.todo.length) { this.high.dispose(); for (const m of this.made()) m.dispose(); }
    return !this.todo.length;
  }

  made() { return [this.first, this.next, this.woods, this.cut, this.rough, this.none]; }
  bytes() { return this.side ** 2 * (5.34 + 0.67) + RELIEF.flat ** 2 * 10.7; }
  dispose() { for (const t of [this.high, this.target, this.cover, this.flat, this.waves]) t.dispose(); this.mesh.geometry.dispose(); for (const m of this.made()) m.dispose(); }
}
