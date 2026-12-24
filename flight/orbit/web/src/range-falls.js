// Falling water in the Range: the horseshoe at the head of the gorge, over whose lip the lake goes, and the thin falls that come off the gorge's rim.
// Each is a sheet hung from its lip a little clear of the rock, that breaks into strands as it drops; and over the foot of it stands its mist, where
// the Sun, if one has it behind, makes a bow. Drawn from the flight's own clock, so the same moment has the same water. MIT.

import * as THREE from 'three';
import { RANGE } from './range-land.js';
import { LIT, PLACED, STUFF } from './range-shade.js';

const f = (v) => { const s = String(v); return /[.e]/.test(s) ? s : `${s}.0`; };
const COMMON = /* glsl */ `
  precision highp float;
  precision highp int;
  uniform float uClock;
  ${PLACED}
  ${LIT.replace('uniform mat3 uAxes;', '').replace('uniform float uEyeH;', '')}
  ${STUFF}
`;
const SHEET_VERTEX = /* glsl */ `
  attribute vec4 lip;          // the lip's place on the map, m, its height, and how far the water has to fall
  attribute vec3 out_;         // the way it falls clear of the rock, on the map; and m along the lip
  varying vec3 vRel;
  varying vec2 vMap;
  varying float vHigh;
  varying vec4 vAt;            // m along the lip and m down, how far down of all, how far it falls
  ${COMMON}
  void main() {
    float down = uv.y, drop = down * lip.w, clear_ = 1.5 + 2.1 * sqrt(max(drop, 0.0));   // thrown clear as a stone is
    vec2 p = lip.xy + out_.xy * clear_, off = p - uEyeAt - uEyeOff;
    float z = lip.z + 0.5 - drop;
    vRel = placed(p, off, z);
    vMap = p;
    vHigh = z;
    vAt = vec4(out_.z, drop, down, lip.w);
    gl_Position = projectionMatrix * viewMatrix * vec4(vRel, 1.0);
  }
`;
const SHEET_FRAGMENT = /* glsl */ `
  varying vec3 vRel;
  varying vec2 vMap;
  varying float vHigh;
  varying vec4 vAt;
  uniform vec2 uCut;
  uniform float uDepthSign;
  uniform float uThin;         // 1 for the thin falls: their edges fray
  ${COMMON}
  void main() {
    float far = length(vRel), t = uClock;
    if (far < uCut.x || far > uCut.y) discard;
    // water let go falls faster and faster: the time since it left the lip is what its pattern goes by
    float since = sqrt(2.0 * max(vAt.y, 0.0) / 9.81), flow = (since - t) * 0.42;
    vec4 a = texture(uGrain, vec3(vAt.x / 17.0, flow, 0.31)), b = texture(uGrain, vec3(vAt.x / 5.3 + 0.2, flow * 2.3, 0.77)), c = texture(uGrain, vec3(vAt.x / 46.0, flow * 0.35, 0.5));
    float strands = 0.55 * a.r + 0.30 * b.r + 0.25 * c.g, solid = 1.0 - smoothstep(0.0, 0.10, vAt.z);
    float thick = smoothstep(0.30 + 0.20 * vAt.z, 0.62, strands + 0.35 * solid) * mix(1.0, 0.72, vAt.z);
    if (uThin > 0.5) { float x = abs(uvx()) ; thick *= 1.0; }
    vec3 up = normalize(uAxes * vec3(vMap / RE, 1.0));
    float mus = dot(up, uSun), clear = cleared(vMap, vHigh) * unwinged(vRel);
    vec3 sun = airSun(vHigh, mus), sky = airSky(mus), d = vRel / far;
    vec2 open = textureLod(uOpen, vMap / ${f(2 * RANGE.half)} + 0.5, 0.0).rg;
    float glow = 0.55 + 0.45 * pow(max(dot(d, uSun), 0.0), 4.0) * 2.0;   // it lets light through
    vec3 white = mix(vec3(0.42, 0.60, 0.60), vec3(0.86, 0.90, 0.92), smoothstep(0.0, 0.12, vAt.z) * (0.55 + 0.45 * strands));
    vec3 back = white * (sun * clear * glow * (0.45 + 0.55 * max(mus, 0.0)) + sky * 1.35 * (0.35 + 0.65 * open.r) + (sun * max(mus, 0.15) + sky) * 0.12) / PI;
    gl_FragColor = vec4(seen(back, vRel, far, vHigh), thick);
    if (gl_FragColor.a < 0.02) discard;
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`.replace(/\n\s*if \(uThin > 0\.5\)[^\n]*/, '');
// Mist: soft balls that rise from the foot, spread and go
const MIST_VERTEX = /* glsl */ `
  attribute vec4 foot;         // where it rises, m on the map and over the sphere; and how large it grows, m
  attribute vec4 seed;
  varying vec3 vRel;
  varying vec2 vMap;
  varying float vHigh;
  varying vec2 vAt;
  varying float vThick;
  ${COMMON}
  void main() {
    float life = fract(uClock * (0.045 + 0.03 * seed.x) + seed.y), size = foot.w * (0.35 + 0.9 * life);
    vec2 p = foot.xy + (seed.zw - 0.5) * foot.w * 1.1 + vec2(0.35, 0.2) * foot.w * life, off = p - uEyeAt - uEyeOff;
    float z = foot.z + foot.w * (0.15 + 0.95 * life * (0.7 + 0.6 * seed.x));
    vec3 mid = placed(p, off, z), right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), over = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
    vRel = mid + (right * position.x + over * position.y) * size;
    vMap = p;
    vHigh = z;
    vAt = position.xy;
    vThick = smoothstep(0.0, 0.15, life) * (1.0 - life) * smoothstep(20.0, 90.0, length(mid));
    gl_Position = projectionMatrix * viewMatrix * vec4(vRel, 1.0);
  }
`;
const MIST_FRAGMENT = /* glsl */ `
  varying vec3 vRel;
  varying vec2 vMap;
  varying float vHigh;
  varying vec2 vAt;
  varying float vThick;
  uniform vec2 uCut;
  ${COMMON}
  // The bow a drop makes: 42 degrees from the way opposite the Sun, red outermost.
  vec3 bow(vec3 d) { float a = degrees(acos(clamp(dot(d, -uSun), -1.0, 1.0))); vec3 x = (vec3(a) - vec3(42.1, 41.3, 40.4)) / vec3(0.75, 0.7, 0.8); return exp(-x * x); }
  void main() {
    float far = length(vRel), r2 = dot(vAt, vAt);
    if (far < uCut.x || far > uCut.y || r2 > 1.0) discard;
    vec3 up = normalize(uAxes * vec3(vMap / RE, 1.0)), d = vRel / far;
    float mus = dot(up, uSun), clear = cleared(vMap, vHigh), n = texture(uGrain, vec3(vMap / 90.0 + vAt * 0.25, uClock * 0.03 + vHigh / 90.0)).r;
    float thick = vThick * (1.0 - r2) * (1.0 - r2) * smoothstep(0.15, 0.7, n + 0.25) * 0.55;
    vec3 sun = airSun(vHigh, mus), sky = airSky(mus);
    vec3 back = vec3(0.92) * (sun * clear * (0.30 + 1.1 * airPhaseM(dot(d, uSun)) * 6.0) + sky * 1.3) / PI + sun * clear * bow(d) * 0.55;
    gl_FragColor = vec4(seen(back, vRel, far, vHigh), thick);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

/** The lip of the horseshoe, from side to side: places on the map, m, with the way the water falls from each. */
export function horseshoe(way) {
  const k = way.findIndex((w, i) => i > 0 && w.z > 699 && way[i - 1].z < 690);
  if (k < 0) return null;
  const at = way[k], side = [at.hy, -at.hx], half = at.floor * 0.93, out = [];
  for (let u = -1; u <= 1.0001; u += 1 / 28) {
    const off = u * half, back = -(off * off) / 190 + 1;   // further down at the sides: range.cpp has the same curve
    const fall = [-at.hx * 190 + 2 * off * -side[0], -at.hy * 190 + 2 * off * -side[1]], n = Math.hypot(...fall);
    out.push({ x: at.x + side[0] * off + at.hx * back, y: at.y + side[1] * off + at.hy * back, z: 700, out: [fall[0] / n, fall[1] / n], drop: 700 - way[k - 1].z, along: off });
  }
  return { lip: out, foot: way[k - 1].z, at };
}

export class RangeFalls {
  constructor(shared, land) {
    const near = new THREE.Vector2(0, 4000), far = new THREE.Vector2(3880, 1e9);
    this.group = [new THREE.Group(), new THREE.Group()];   // among the near things, and before them
    const shoe = horseshoe(land.way), pos = [], lip = [], out = [], uv = [], idx = [], ROWS = 14;
    shoe.lip.forEach((p, i) => { for (let j = 0; j <= ROWS; j++) { pos.push(0, 0, 0); lip.push(p.x, p.y, p.z, p.drop); out.push(p.out[0], p.out[1], p.along); uv.push(i, (j / ROWS) ** 1.5); if (i && j) { const a = pos.length / 3 - 1, b = a - ROWS - 1; idx.push(a, a - 1, b, b, a - 1, b - 1); } } });
    const g = new THREE.BufferGeometry(), put = (name, a, n) => g.setAttribute(name, new THREE.Float32BufferAttribute(a, n));
    put('position', pos, 3); put('lip', lip, 4); put('out_', out, 3); put('uv', uv, 2);
    g.setIndex(idx);
    this.sheet = g;
    const N = 90, h = (k) => { const x = Math.sin(k * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); }, foot = [], seed = [];
    for (let k = 0; k < N; k++) { const p = shoe.lip[Math.floor(h(k) * shoe.lip.length)]; foot.push(p.x + p.out[0] * (14 + 75 * h(k + 99) ** 1.5), p.y + p.out[1] * (14 + 75 * h(k + 99) ** 1.5), shoe.foot, 30 + 46 * h(k + 7)); seed.push(h(k + 201), h(k + 302), h(k + 403), h(k + 504)); }
    const m = new THREE.InstancedBufferGeometry();
    m.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    m.setAttribute('foot', new THREE.InstancedBufferAttribute(new Float32Array(foot), 4));
    m.setAttribute('seed', new THREE.InstancedBufferAttribute(new Float32Array(seed), 4));
    m.instanceCount = N;
    this.mist = m;
    const of = (vertexShader, fragmentShader, cut) => new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms: { ...shared, uCut: { value: cut } }, side: THREE.DoubleSide, transparent: true, depthWrite: false });
    this.materials = [];
    [near, far].forEach((cut, k) => {
      for (const [geo, v, fr, order] of [[g, SHEET_VERTEX, SHEET_FRAGMENT, 2], [m, MIST_VERTEX, MIST_FRAGMENT, 3]]) {
        const mat = of(v, fr, cut), mesh = new THREE.Mesh(geo, mat);
        Object.assign(mesh, { frustumCulled: false, renderOrder: order, name: `orbit.range.falls.${order}.${k}` });
        this.materials.push(mat);
        this.group[k].add(mesh);
      }
    });
    this.at = [shoe.at.x, shoe.at.y, 660];
  }

  // eye on the map: beyond ten kilometres the falls are the ground's own white
  update(eye) { const off = Math.hypot(eye[0] - this.at[0], eye[1] - this.at[1], eye[2] - this.at[2]); this.group[0].visible = off < 4600; this.group[1].visible = off > 3300 && off < 16000; }
  dispose() { this.sheet.dispose(); this.mist.dispose(); for (const m of this.materials) m.dispose(); for (const g of this.group) g.parent?.remove(g); }
}
