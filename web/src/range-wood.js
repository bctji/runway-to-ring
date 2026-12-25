// The Range's trees, where the eye is near enough for a wood to be trees: spruces, and larches gone gold. Each stands at a place that is its own and
// on the ground the craft flies into (range-shade.js, ground), where the ground's own shader has the wood it is part of; further off that painting
// is all there is, and they sink into it. Nothing is laid out: the graphics card works each tree out of the number of the square it stands in. MIT.

import * as THREE from 'three';
import { RANGE } from './range-land.js';
import { HEIGHTS, LIT_PLACED, PLACED, WINDOW } from './range-shade.js';
import { STUFF } from './range-stuff.js';

const f = (v) => { const s = String(v); return /[.e]/.test(s) ? s : `${s}.0`; };
export const SQUARE = RANGE.tile * RANGE.net;   // m: they are drawn by squares this wide,
export const ROW = 13;                          // so many to a side of one
const BIG = 420;                                // m: nearer than this they are drawn with all their branches

const VERTEX = /* glsl */ `
  precision highp float;
  precision highp int;
  precision highp isampler2D;
  attribute vec2 square;       // the square's south-west corner, m
  attribute float tip;         // how far out along its branch a corner is: 0 at the trunk, 1 at the end
  uniform sampler2D uFine;
  uniform sampler2D uCover;
  uniform float uReach;        // m from the eye: they stand to here
  uniform float uClock;
  varying vec3 vColour;
  ${HEIGHTS}
  ${PLACED}
  ${LIT_PLACED}
  ${STUFF}
  uint dice(ivec2 c, uint seed) { uint h = seed ^ uint(c.x) * 0x8da6b343u ^ uint(c.y) * 0xd8163841u; h = (h ^ (h >> 13)) * 0x5bd1e995u; h = (h ^ (h >> 15)) * 0x27d4eb2du; return h ^ (h >> 16); }
  vec2 slopeOf(vec2 s) { vec2 q = s * 2.0 - 1.0; return q * abs(q) * 5.0; }
  void main() {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    vColour = vec3(0.0);
    int id = gl_InstanceID % ${ROW * ROW};
    ivec2 cell = ivec2(id % ${ROW}, id / ${ROW}) + ivec2(floor(square / ${f(SQUARE)} + 0.5)) * ${ROW};
    uint h1 = dice(cell, 11u), h2 = dice(cell, 12u), h3 = dice(cell, 13u);
    vec4 r = vec4(uvec4(h1 & 0xffffu, h1 >> 16, h2 & 0xffffu, h2 >> 16)) / 65535.0;
    vec2 p = (vec2(cell) + 0.08 + 0.84 * r.xy) * ${f(SQUARE / ROW)}, off = p - uEyeAt - uEyeOff;
    float far = length(off);
    if (far > uReach) return;
    vec2 wood = textureLod(uCover, p / ${f(2 * RANGE.half)} + 0.5, 0.0).rg;
    if (wood.r * 1.06 < 0.10 + r.z) return;
    vec4 net = textureLod(uFine, p / ${f(RANGE.net * WINDOW)}, 0.0);
    if (net.a < 0.002) return;
    vec2 q = floor(p / ${f(RANGE.net)}), t = p / ${f(RANGE.net)} - q, fine = slopeOf(net.rg);
    float sw = ground(q * ${f(RANGE.net)}, 0).x, ne = ground((q + 1.0) * ${f(RANGE.net)}, 0).x, side = t.x >= t.y ? ground((q + vec2(1.0, 0.0)) * ${f(RANGE.net)}, 0).x : ground((q + vec2(0.0, 1.0)) * ${f(RANGE.net)}, 0).x;
    float z = t.x >= t.y ? sw + (side - sw) * t.x + (ne - side) * t.y : sw + (side - sw) * t.y + (ne - side) * t.x;
    float wet = net.a * 255.0 - 128.0, thick = wood.r * smoothstep(-12.0, -34.0, wet) * smoothstep(-102.0, -100.4, wet);   // none in water, nor on the ice
    if (thick * 1.06 < 0.10 + r.z || length(fine) > 1.7) return;
    float larch = wood.g * 0.8, gold = step(1.0 - larch * larch, r.w + 0.12 * float(h3 & 255u) / 255.0);
    float line = smoothstep(TREES + 60.0, TREES - 420.0, z), tall = mix(5.0, 13.0 + 13.0 * float(h3 >> 24) / 255.0, line) * (0.55 + 0.55 * thick) * (0.72 + 0.5 * r.x * r.x), keep = 1.0 - smoothstep(0.78, 1.0, far / uReach);
    tall *= keep;
    if (tall < 0.4) return;
    float a = 6.2832 * r.w, c = cos(a), s = sin(a), wide = tall * mix(0.155, 0.19, gold) * (0.85 + 0.35 * r.z);
    vec3 at = vec3(position.x * wide, position.z * wide, position.y * tall);
    vec2 turned = vec2(at.x * c - at.y * s, at.x * s + at.y * c), sway = vec2(0.012, 0.007) * at.z * position.y * sin(uClock * 1.3 + p.x * 0.05 + p.y * 0.03 + 6.0 * r.x);
    vec3 rel = placed(p, off, z - 0.4) + uAxes * vec3(turned + sway, at.z);
    // the light: the Sun's on the side it comes from and a little through, the sky's more the higher up the tree
    vec3 n = normalize(uAxes * vec3(turned * 0.9 / max(wide, 0.1), 0.45)), up = uAxes[2];
    float mus = dot(up, uSun), clear = cleared(p, z + at.z) * unwinged(rel), high = position.y;
    vec3 sun = airSun(z, mus), sky = airSky(mus);
    vec2 open = textureLod(uOpen, p / ${f(2 * RANGE.half)} + 0.5, 0.0).rg;
    vec3 leaf = mix(vec3(0.036, 0.052, 0.026) * (0.75 + 0.55 * r.x), vec3(0.205, 0.134, 0.040) * (0.72 + 0.50 * r.y), gold) * mix(0.42, 1.30, tip);
    float white = smoothstep(SNOWS - 420.0, SNOWS - 60.0, z + 120.0 * r.z) * smoothstep(0.15, 0.8, n.y + 0.35);
    leaf = mix(leaf, vec3(0.62, 0.66, 0.70), 0.55 * white);
    vec3 d = normalize(rel);
    float face = max(dot(n, uSun), 0.0), through = mix(0.05, 0.42, gold) * pow(max(dot(d, uSun), 0.0), 3.0) * high;
    float deep = mix(0.42, 1.0, smoothstep(0.0, 0.75, high)) * mix(1.0, 0.75, thick);
    vec3 back = leaf * (sun * clear * (0.22 + 0.88 * face + through) * deep + sky * 1.3 * open.r * deep + (sun * max(mus, 0.15) + sky) * 0.16 * deep) / PI;
    vColour = seen(back * 1.12, rel, length(rel), z + at.z, clear);
    gl_Position = projectionMatrix * viewMatrix * vec4(rel, 1.0);
  }
`;
const FRAGMENT = /* glsl */ `
  precision highp float;
  varying vec3 vColour;
  void main() {
    gl_FragColor = vec4(vColour, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

// A tree one unit high and one in radius: tiers of branches that hang a little, each a cone with a ragged edge.
function tree(tiers, sides) {
  const pos = [], idx = [], tip = [];
  for (let t = 0; t < tiers; t++) {
    const low = 0.06 + (0.86 * t) / tiers, top = t === tiers - 1 ? 1 : low + 0.94 * (1 - low) * (1.35 / (tiers - t + 0.35)), r = (1 - low) ** 0.85, at = pos.length / 3;
    pos.push(0, top, 0);
    tip.push(t === tiers - 1 ? 0.8 : 0);
    for (let k = 0; k < sides; k++) { const a = ((k + 0.5 * (t % 2)) / sides) * 2 * Math.PI, w = r * (k % 2 ? 0.80 : 1.08); pos.push(w * Math.cos(a), low - (k % 2 ? 0 : 0.035), w * Math.sin(a)); tip.push(k % 2 ? 0.55 : 1); }
    for (let k = 0; k < sides; k++) idx.push(at, at + 1 + ((k + 1) % sides), at + 1 + k);
  }
  return { pos: new Float32Array(pos), idx: new Uint16Array(idx), tip: new Float32Array(tip) };
}

export class RangeWood {
  constructor(shared, reach) {
    this.reach = reach;
    this.group = new THREE.Group();
    this.group.name = 'orbit.range.wood';
    this.material = new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms: { ...shared, uReach: { value: reach } }, side: THREE.DoubleSide });
    this.kinds = [[5, 10], [2, 5]].map(([tiers, sides], k) => {
      const { pos, idx, tip } = tree(tiers, sides), g = new THREE.InstancedBufferGeometry(), most = 1600;
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      g.setAttribute('tip', new THREE.BufferAttribute(tip, 1));
      g.setIndex(new THREE.BufferAttribute(idx, 1));
      const square = new THREE.InstancedBufferAttribute(new Float32Array(most * 2), 2, false, ROW * ROW);
      square.setUsage(THREE.DynamicDrawUsage);
      g.setAttribute('square', square);
      g.instanceCount = 0;
      const m = Object.assign(new THREE.Mesh(g, this.material), { name: k ? 'orbit.range.wood.far' : 'orbit.range.wood.near', frustumCulled: false, renderOrder: -4 });
      this.group.add(m);
      return m;
    });
    this.count = 0;
  }

  // Which squares of trees are in sight. eye on the map; seen(x, y, size, low, high): whether the view has any of it.
  update(eye, land, seen) {
    const n = Math.ceil(this.reach / SQUARE), ci = Math.floor((eye[0] + RANGE.half) / SQUARE), cj = Math.floor((eye[1] + RANGE.half) / SQUARE), low = land.low[0], high = land.high[0], lists = this.kinds.map((m) => m.geometry.attributes.square), put = [0, 0];
    for (let j = Math.max(0, cj - n); j <= Math.min(511, cj + n); j++) for (let i = Math.max(0, ci - n); i <= Math.min(511, ci + n); i++) {
      const x = i * SQUARE - RANGE.half, y = j * SQUARE - RANGE.half, dx = Math.max(x - eye[0], 0, eye[0] - x - SQUARE), dy = Math.max(y - eye[1], 0, eye[1] - y - SQUARE), off = Math.hypot(dx, dy);
      const lo = low[j * 512 + i] / RANGE.units, hi = high[j * 512 + i] / RANGE.units;
      if (off > this.reach || hi <= 1 || lo > 1980 || !seen(x, y, SQUARE, lo - 30, hi + 55)) continue;
      const k = Math.hypot(off, Math.max(0, eye[2] - hi)) < BIG ? 0 : 1;
      if (put[k] >= 1600) continue;
      lists[k].array.set([x, y], 2 * put[k]++);
    }
    this.count = 0;
    this.kinds.forEach((m, k) => {
      m.geometry.instanceCount = put[k] * ROW * ROW;
      m.visible = put[k] > 0;
      lists[k].clearUpdateRanges();
      lists[k].addUpdateRange(0, put[k] * 2);
      lists[k].needsUpdate = true;
      this.count += (put[k] * ROW * ROW * m.geometry.index.count) / 3;
    });
  }

  dispose() { for (const m of this.kinds) m.geometry.dispose(); this.material.dispose(); this.group.parent?.remove(this.group); }
}
