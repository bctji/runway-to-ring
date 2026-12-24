// Clouds that hang on the Range's summits: the wind that has to climb a peak cools and leaves its water behind it, on the lee side, where it streams away and is
// gone. Each is a dozen soft puffs that are born at the crest and die a kilometre down the wind, by the flight's own clock, in the Sun's light over whatever shadow
// lies below. MIT.

import * as THREE from 'three';
import { RANGE } from './range-land.js';
import { LIT_PLACED, PLACED } from './range-shade.js';
import { STUFF } from './range-stuff.js';

const f = (v) => { const s = String(v); return /[.e]/.test(s) ? s : `${s}.0`; };
const PEAKS = [[-128, 1376, 1], [-4128, 1344, 0.8], [-7168, -1056, 0.75], [-192, -9568, 0.9], [12832, -3392, 0.7], [-11008, 6624, 0.8], [-2912, 13056, 0.6]];   // about where a summit is, m on the map, and how much of a cloud it has
const PUFFS = 11;
const WIND = [0.86, 0.51];      // where the wind blows to: out of the west-south-west, as it mostly does up there

const VERTEX = /* glsl */ `
  precision highp float;
  precision highp int;
  attribute vec4 peak;         // the summit on the map, m, how high, and how large its cloud is
  attribute vec4 seed;
  uniform float uClock;
  varying vec3 vRel;
  varying vec2 vMap;
  varying float vHigh;
  varying vec2 vAt;
  varying float vThick;
  varying vec3 vBall;          // the way out of the puff there, the page's axes
  varying float vSeed;
  ${PLACED}
  ${LIT_PLACED}
  void main() {
    float life = fract(uClock * (0.0042 + 0.0022 * seed.x) + seed.y), size = (150.0 + 300.0 * sin(2.6 * life)) * peak.w * (0.75 + 0.5 * seed.z);
    vec2 wind = vec2(${f(WIND[0])}, ${f(WIND[1])}), p = peak.xy + wind * (-140.0 + 1250.0 * life) * peak.w + vec2(-wind.y, wind.x) * (seed.w - 0.5) * (300.0 + 500.0 * life) * peak.w;
    float z = peak.z - 40.0 + (90.0 * seed.x - 330.0 * life * life + 110.0 * sin(3.1 * life)) * peak.w;
    vec3 mid = placed(p, p - uEyeAt - uEyeOff, z), right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), over = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
    vBall = right * position.x + over * position.y;
    vRel = mid + vBall * size * vec3(1.0);
    vMap = p + (transpose(uAxes) * vBall).xy * size;
    vHigh = z + (transpose(uAxes) * vBall).z * size;
    vAt = position.xy;
    vSeed = seed.x * 7.0 + seed.y;
    vThick = smoothstep(0.0, 0.16, life) * smoothstep(1.0, 0.45, life) * smoothstep(120.0, 420.0, length(mid));
    gl_Position = projectionMatrix * viewMatrix * vec4(vRel, 1.0);
  }
`;
const FRAGMENT = /* glsl */ `
  precision highp float;
  precision highp int;
  precision highp isampler2D;
  varying vec3 vRel;
  varying vec2 vMap;
  varying float vHigh;
  varying vec2 vAt;
  varying float vThick;
  varying vec3 vBall;
  varying float vSeed;
  uniform float uClock;
  uniform vec2 uCut;
  uniform isampler2D uTable;
  ${PLACED}
  ${LIT_PLACED}
  ${STUFF}
  float tableAt(vec2 m) {
    vec2 q = m / ${f(RANGE.cell)} + ${f(RANGE.table / 2)}, i = floor(q), r = q - i;
    ivec2 c = clamp(ivec2(i), ivec2(0), ivec2(${RANGE.table - 2}));
    vec4 v = vec4(texelFetch(uTable, c, 0).r, texelFetch(uTable, c + ivec2(1, 0), 0).r, texelFetch(uTable, c + ivec2(0, 1), 0).r, texelFetch(uTable, c + ivec2(1, 1), 0).r);
    return mix(mix(v.x, v.y, r.x), mix(v.z, v.w, r.x), r.y) * ${f(1 / RANGE.units)};
  }
  void main() {
    float far = length(vRel), r2 = dot(vAt, vAt);
    if (far < uCut.x || far > uCut.y || r2 > 1.0) discard;
    vec3 q = vec3(vMap, vHigh) / 620.0 - vec3(${f(WIND[0])}, ${f(WIND[1])}, 0.0) * uClock * 0.006;
    float n = 0.62 * texture(uGrain, q).r + 0.38 * texture(uGrain, q * 3.1 + 0.3).g;
    float ball = 1.0 - r2, body = smoothstep(0.30, 0.78, ball * 0.80 + 0.95 * (n - 0.42)) * vThick * smoothstep(-15.0, 80.0, vHigh - tableAt(vMap));
    if (body < 0.004) discard;
    vec3 d = vRel / far, up = normalize(uAxes * vec3(vMap / RE, 1.0)), out_ = normalize(vBall - d * sqrt(max(ball, 0.0)) + 0.7 * (n - 0.5) * up);
    float mus = dot(up, uSun), clear = cleared(vMap, vHigh + 30.0), lit = 0.5 + 0.5 * dot(out_, uSun), thin = 1.0 - body;
    vec3 sun = airSun(vHigh, mus), sky = airSky(mus);
    vec3 back = vec3(0.90) * (sun * clear * (0.10 + 0.74 * lit * lit + 2.6 * thin * airPhaseM(dot(d, uSun))) + sky * (0.95 + 0.35 * dot(out_, up)) + (sun * max(mus, 0.1) + sky) * 0.14) / PI;
    gl_FragColor = vec4(seen(back, vRel, far, vHigh, 0.3 + 0.7 * clear), min(body * 0.92, 0.92));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

/** The summits the clouds hang on: the highest place of the table near each. */
export function summits(land) {
  return PEAKS.map(([x, y, much]) => {
    let best = [x, y, 0];
    for (let b = -1200; b <= 1200; b += RANGE.cell) for (let a = -1200; a <= 1200; a += RANGE.cell) { const h = land.rough(x + a, y + b); if (h > best[2]) best = [x + a, y + b, h]; }
    return [...best, much];
  });
}

export class RangeCloud {
  constructor(shared, land, cuts) {
    const h = (k) => { const x = Math.sin(k * 91.7 + 4.1) * 24634.6345; return x - Math.floor(x); }, peak = [], seed = [];
    this.peaks = summits(land);
    // each puff begun a while after the last, so that there are always some of every age
    this.peaks.forEach((p, i) => { for (let k = 0; k < PUFFS; k++) { const q = 50 * i + k; peak.push(...p); seed.push(h(q), (k + 0.8 * h(q + 1000)) / PUFFS, h(q + 2000), h(q + 3000)); } });
    const g = this.geometry = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    g.setAttribute('peak', new THREE.InstancedBufferAttribute(new Float32Array(peak), 4));
    g.setAttribute('seed', new THREE.InstancedBufferAttribute(new Float32Array(seed), 4));
    g.instanceCount = seed.length / 4;
    this.group = cuts.map((cut, k) => {
      const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms: { ...shared, uCut: { value: new THREE.Vector2(...cut) } }, transparent: true, depthWrite: false }));
      return Object.assign(m, { frustumCulled: false, renderOrder: 4, name: `orbit.range.cloud.${k}` });
    });
  }

  update(eye) {
    const off = this.peaks.map((p) => Math.hypot(eye[0] - p[0], eye[1] - p[1], eye[2] - p[2]));
    this.group[0].visible = off.some((d) => d < 5800);
    this.group[1].visible = off.some((d) => d > 2200 && d < 90000);
  }

  dispose() { this.geometry.dispose(); for (const m of this.group) { m.material.dispose(); m.parent?.remove(m); } }
}
