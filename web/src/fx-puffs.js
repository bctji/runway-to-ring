// Smoke, dust and spray: soft puffs, a few hundred at most, each born once at a place and a time with a way to go, and
// from then on worked out by the graphics card alone from its age: it slows as the air takes it, swells, thins and is
// gone. They keep to a frame of their own (the Earth's, or the turning Ring's), so what the craft leaves behind stays
// where it was left. Which puff goes where is the caller's, from seeds; nothing here is random. MIT.

import * as THREE from 'three';
import { KEEP } from './fx-math.js';
import { noiseBlock } from './fx-volume.js';

// The craft kept in sight through what its own jets blow up as it sets down (fx-math.js, KEEP has the sizes and why): the one craft there is, for
// every mist that may lie before it, these puffs and the flight deck's spray (ring-deck-haze.js). fx.js sets it each frame.
export const keepUniforms = { uKeep: { value: new THREE.Vector4(0, 0, 0, 0) }, uKeepAlong: { value: new THREE.Vector3(1, 0, 0) } };
// keep: { at: the craft's middle, along: from there to a place toward its nose, both in the picture's axes from the eye; much: 0 to 1 }, or none.
export function setKeep(keep) {
  if (keep && keep.much > 0) { keepUniforms.uKeep.value.set(keep.at[0], keep.at[1], keep.at[2], keep.much); keepUniforms.uKeepAlong.value.set(...keep.along); } else keepUniforms.uKeep.value.w = 0;
}
// How much of a mist is left at a place, seen: from the eye, in the eye's own axes. What is nearer than the hull and on the way to it is thinned to a
// veil; beside the craft and behind it, all of it stays.
export const KEPT = /* glsl */ `
  uniform vec4 uKeep;       // the craft's middle, the picture's axes from the eye, and how much it is kept in sight (0: not at all)
  uniform vec3 uKeepAlong;  // from its middle to a place toward its nose, and as far toward its tail
  float kept(vec3 seen) {
    if (uKeep.w <= 0.0) return 1.0;
    vec3 way = normalize(seen), mid = (viewMatrix * vec4(uKeep.xyz, 1.0)).xyz, along = (viewMatrix * vec4(uKeepAlong, 0.0)).xyz;
    float off = 1e9, far = 0.0;
    for (int i = -1; i <= 1; i++) { vec3 c = mid + along * float(i); float t = dot(c, way); off = min(off, length(c - way * t)); far = max(far, t); }
    float window = 1.0 - smoothstep(${KEEP.clear.toFixed(1)}, ${KEEP.all.toFixed(1)}, off), before = 1.0 - smoothstep(far - ${KEEP.behind.toFixed(1)}, far + ${KEEP.behind.toFixed(1)}, length(seen));
    return 1.0 - uKeep.w * ${(1 - KEEP.veil).toFixed(2)} * window * before;
  }`;

const VERT = /* glsl */ `
  attribute vec4 aBorn;    // where, m from the anchor, and when, s
  attribute vec4 aGo;      // m/s, and the share of its speed it loses in a second
  attribute vec4 aSwell;   // its size at birth and how it grows (m, m a root second), its life, s, its climb, m/s
  attribute vec4 aTint;    // colour, and how much it hides
  uniform float uNow;
  uniform vec4 uLamp[2];   // what burns near by: where, the picture's axes from the eye, and its size; and how bright
  uniform vec3 uLampColour[2];
  uniform vec3 uUp;        // the floor's up and the floor's height along it, the picture's axes from the eye
  uniform float uFloorAt;
  varying vec2 vQuad;
  varying vec4 vTint;
  varying vec3 vSeed;
  varying float vHeight;
  varying float vSize;
  varying float vFire;     // 0 smoke; else how hot this puff of fire still is
  varying float vClear;    // 0 for an eye within it, 1 well away
  varying vec3 vGlow;      // the lamps' light on it
  varying vec3 vToSun;     // the way to the Sun over the quad, as the noise is laid on it
  varying vec3 vSeen;      // where this corner is from the eye, the eye's own axes
  uniform vec3 uSunWay;    // the camera's axes
  void main() {
    float age = uNow - aBorn.w, f = age / aSwell.z;
    if (age < 0.0 || f >= 1.0 || aSwell.z <= 0.0) { gl_Position = vec4(0.0, 0.0, 2.0, 1.0); return; }
    vec3 way = aGo.xyz * (1.0 - exp(-aGo.w * age)) / max(aGo.w, 1e-3);
    float size = aSwell.x + aSwell.y * sqrt(age), turn = fract(aBorn.w * 7.31 + aBorn.x) * 6.2832 + age * (fract(aBorn.w * 3.7) - 0.5) * 0.8;
    vec3 at = (modelMatrix * vec4(aBorn.xyz + way, 1.0)).xyz + uUp * aSwell.w * age;
    vec2 c = vec2(position.x * cos(turn) - position.y * sin(turn), position.x * sin(turn) + position.y * cos(turn));
    vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
    vec3 corner = at + (right * position.x + up * position.y) * size;
    vQuad = position.xy;
    vSeen = (viewMatrix * vec4(corner, 1.0)).xyz;
    vSeed = vec3(c * 0.22 + fract(aBorn.xy * 0.37), fract(aBorn.w * 1.13) + age * 0.05);
    vToSun = vec3(uSunWay.x * cos(turn) - uSunWay.y * sin(turn), uSunWay.x * sin(turn) + uSunWay.y * cos(turn), 0.0);
    float fire = step(1.0, aTint.a);
    vTint = vec4(aTint.rgb, (aTint.a - fire) * smoothstep(0.0, 0.07, f) * pow(1.0 - f, 1.35));
    vFire = fire * (1.0 - f) * (1.0 - f) + fire * 1e-3;
    vHeight = dot(corner, uUp) - uFloorAt;
    vSize = size;
    vClear = smoothstep(0.7 * size, 2.2 * size + 2.0, length(at));
    vGlow = vec3(0.0);
    for (int i = 0; i < 2; i++) { vec3 to = uLamp[i].xyz - at; vGlow += uLampColour[i] / (dot(to, to) + uLamp[i].w * uLamp[i].w + 0.3 * size * size); }
    vGlow *= 0.08;           // sent on every way alike
    gl_Position = projectionMatrix * viewMatrix * vec4(corner, 1.0);
  }`;
const FRAG = /* glsl */ `
  precision highp sampler3D;
  uniform sampler3D uNoise;
  uniform vec3 uSun;        // the way to it, the camera's axes
  uniform vec3 uSunLight, uSkyLight;
  varying vec2 vQuad;
  varying vec4 vTint;
  varying vec3 vSeed;
  varying float vHeight;
  varying float vSize;
  varying float vFire;
  varying float vClear;
  varying vec3 vGlow;
  varying vec3 vToSun;
  varying vec3 vSeen;
  ${KEPT}
  // What burning gas looks like, from where it has all but gone out to its heart; its colours are chosen, by eye, dark enough
  // that the page's tone curve leaves them their red.
  vec3 flame(float h) {
    vec3 c = vec3(0.42, 0.030, 0.002) * smoothstep(0.02, 0.30, h);
    c = mix(c, vec3(1.9, 0.34, 0.022), smoothstep(0.22, 0.55, h));
    c = mix(c, vec3(4.6, 1.55, 0.18), smoothstep(0.50, 0.85, h));
    return mix(c, vec3(8.0, 4.4, 1.3), smoothstep(0.82, 1.20, h));
  }
  void main() {
    float r = length(vQuad);
    if (r > 1.0) discard;
    #ifdef PLAIN
      vec2 n = vec2(0.10 * sin(vQuad.x * 7.0 + vSeed.x * 40.0) * sin(vQuad.y * 6.0 + vSeed.y * 40.0), 0.0);
      float relief = 0.0;
    #else
      vec2 n = texture(uNoise, vSeed).rg - 0.5;
      float relief = n.x + 0.5 * n.y - dot(texture(uNoise, vSeed + vToSun * 0.05).rg - 0.5, vec2(1.0, 0.5));   // thicker here than toward the Sun: a billow's bright side
    #endif
    float thick = (1.0 - smoothstep(0.12, 1.0, r + n.x * 0.85 + n.y * 0.35)) * (1.0 - smoothstep(0.72, 1.0, r)) * vClear * smoothstep(0.0, 0.8 * vSize, vHeight + 0.12 * vSize);   // nothing at its rim, nor for an eye in it; and it lies on the floor, not cut by it
    float a = vTint.a * thick * (vFire > 0.0 ? 1.0 : kept(vSeen));   // a fire is not seen through
    if (a < 0.004) discard;
    vec3 round_ = vec3(vQuad, sqrt(1.0 - r * r) * 0.8 + n.x);   // lit as a ball is, softly, light coming through it
    float lit = clamp(0.40 + 0.60 * clamp(dot(normalize(round_), uSun) * 0.6 + 0.4, 0.0, 1.0) + 1.5 * relief, 0.12, 1.25);
    vec3 c = vTint.rgb * (uSunLight * lit + uSkyLight) + (vTint.rgb + 0.05) * vGlow * (1.0 + 2.0 * relief);
    if (vFire > 0.0) c += flame(vFire * 1.35 + n.x * 1.5 + n.y * 0.9 - r * 0.42) * smoothstep(0.0, 0.05, vFire);   // hottest within, out first at its rim and where the soot is thick
    gl_FragColor = vec4(c, a);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

export class Puffs {
  constructor(most = 256, plain = false) {
    this.most = most;
    this.next = 0;
    this.last = -1e9;      // when the youngest was born, and
    this.ends = -1e9;      // when the last of them will be gone
    this.anchor = [0, 0, 0];
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    this.data = ['aBorn', 'aGo', 'aSwell', 'aTint'].map((name) => {
      const a = new THREE.InstancedBufferAttribute(new Float32Array(4 * most), 4).setUsage(THREE.DynamicDrawUsage);
      g.setAttribute(name, a);
      return a;
    });
    this.uniforms = {
      uNow: { value: 0 }, uUp: { value: new THREE.Vector3(0, 1, 0) }, uFloorAt: { value: -1e6 }, uNoise: { value: noiseBlock() },
      uLamp: { value: [new THREE.Vector4(0, 0, 0, 1), new THREE.Vector4(0, 0, 0, 1)] }, uLampColour: { value: [new THREE.Vector3(), new THREE.Vector3()] }, uSunWay: { value: new THREE.Vector3(0, 1, 0) },
      uSun: { value: new THREE.Vector3(0, 1, 0) }, uSunLight: { value: new THREE.Vector3(1, 1, 1) }, uSkyLight: { value: new THREE.Vector3(0.3, 0.3, 0.3) },
      ...keepUniforms,
    };
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: this.uniforms, defines: plain ? { PLAIN: 1 } : {}, transparent: true, depthWrite: false }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 5;
    this.mesh.visible = false;
  }

  // One puff (fire: it burns as it goes, and is smoke at the end): p, its place in the frame the pool keeps (metres; the anchor is taken off), v its speed there.
  add(t, p, v, { drag = 1, size = 1, grow = 1, life = 3, rise = 0, tint = [0.8, 0.8, 0.8], hide = 0.4, fire = false }) {
    const i = this.next, a = this.anchor, [born, go, swell, colour] = this.data;
    this.next = (i + 1) % this.most;
    born.setXYZW(i, p[0] - a[0], p[1] - a[1], p[2] - a[2], t - this.epoch(t));
    go.setXYZW(i, v[0], v[1], v[2], drag);
    swell.setXYZW(i, size, grow, life, rise);
    colour.setXYZW(i, tint[0], tint[1], tint[2], fire ? 1 + Math.min(0.99, hide) : Math.min(0.99, hide));
    for (const d of this.data) d.needsUpdate = true;
    this.last = t;
    this.ends = Math.max(this.ends, t + life);
  }

  // Times go to the card as seconds from a round one near by, so that a float holds them to a millisecond.
  epoch(t) {
    if (this.from === undefined || Math.abs(t - this.from) > 900) { this.from = t; this.clear(); }
    return this.from;
  }

  clear() {
    for (let i = 0; i < this.most; i++) this.data[2].setZ(i, 0);
    this.data[2].needsUpdate = true;
    this.ends = -1e9;
  }

  // Move the anchor (it is put near the craft, so that places near it are told apart by a float), carrying what lives.
  hold(anchor) {
    const d = [0, 1, 2].map((k) => anchor[k] - this.anchor[k]), born = this.data[0];
    for (let i = 0; i < this.most; i++) born.setXYZ(i, born.getX(i) - d[0], born.getY(i) - d[1], born.getZ(i) - d[2]);
    born.needsUpdate = true;
    this.anchor = [...anchor];
  }

  // lamps: up to two, [{ p: from the eye, the picture's axes, size, colour }].
  update(t, { up, floorAt, sun, sunLight, skyLight, lamps = [] }) {
    if (t < this.last - 1) { this.clear(); this.last = t; }   // the flight started again
    this.mesh.visible = t < this.ends;
    if (!this.mesh.visible) return;
    const u = this.uniforms;
    u.uNow.value = t - this.epoch(t);
    u.uUp.value.set(...up);
    u.uFloorAt.value = floorAt;
    u.uSun.value.copy(sun);
    u.uSunWay.value.copy(sun);
    for (let i = 0; i < 2; i++) { const l = lamps[i]; u.uLampColour.value[i].set(...(l ? l.colour : [0, 0, 0])); if (l) u.uLamp.value[i].set(l.p[0], l.p[1], l.p[2], l.size); }
    u.uSunLight.value.set(...sunLight);
    u.uSkyLight.value.set(...skyLight);
  }

  dispose() { this.mesh.parent?.remove(this.mesh); this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}
