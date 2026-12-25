// The gardens behind the open Ring's houses (ring-garden-plan.js), one shape drawn as many times as there are near the eye: a plot
// laid out in lawn, beds and vegetables in rows with a paved strip along the house and a path down it, a hedge on its three open
// sides, and to some a shed. From the air they are what makes a street of houses somebody's. MIT.

import * as THREE from 'three';
import { RF, heightAt, land } from './ring-land.js';
import { gardens } from './ring-garden-plan.js';
import { RING_LIGHT, RING_OUT } from './ring-light.js';
import { LAND_REACH } from './ring-ground.js';
import { DRAWN } from './ring-walls.js';

const VERTEX = /* glsl */ `
  ${RING_LIGHT}
  attribute vec3 aOff;         // metres added to the corner after the plot's size
  attribute vec2 aPart;        // 0 the ground, 1 a hedge, 2 the shed's walls, 3 its roof; and which way the face looks: 0 up, 1 and 2 along, 3 and 4 back and to the house
  attribute vec4 aFoot;        // the plot's middle, the Ring's frame; its turn from along the band
  attribute vec4 aPlot;        // m along the house, m back from it, 1 or -1 the side of the house it is on, a number 0..1 of its own
  uniform float uFar;
  varying vec3 vPos;
  varying vec3 vN;
  varying vec3 vAt;            // m along from the middle, m back from the house, m up
  varying vec2 vSc;
  varying float vPart;
  varying vec3 vFill;
  varying float vVis;
  flat varying vec4 vPlot;
  flat varying vec2 vBeyond;   // the land a few metres past the far hedge, round the band and across it: what the plot is set in
  void main() {
    vec3 up = upAt(aFoot.xyz), spin = vec3(-up.z, 0.0, up.x), axis = vec3(0.0, 1.0, 0.0);
    float c = cos(aFoot.w), s = sin(aFoot.w), hedge = 1.0 + 0.7 * fract(aPlot.w * 7.0), hand = fract(aPlot.w * 3.0) < 0.5 ? -1.0 : 1.0;
    vec3 along = spin * c + axis * s, out_ = (axis * c - spin * s) * aPlot.z;
    vec3 q = vec3(position.x * aPlot.x, position.y * hedge, position.z * aPlot.y) + aOff;
    if (aPart.x > 1.5) {       // the shed: in a far corner, where there is room for one
      bool has = aPlot.y > 7.5 && fract(aPlot.w * 13.0) < 0.5;
      q = has ? vec3(hand * (0.5 * aPlot.x - 2.3) + position.x * 2.6, position.y, aPlot.y - 2.0 + (position.z - 0.5) * 2.1) : vec3(0.0);
    }
    vAt = q;
    vPart = aPart.x;
    vPlot = aPlot;
    vN = aPart.y < 0.5 ? up : aPart.y < 1.5 ? along : aPart.y < 2.5 ? -along : aPart.y < 3.5 ? out_ : -out_;
    if (aPart.x > 2.5) vN = normalize(up * 1.6 + out_ * (aPart.y > 3.5 ? -1.0 : 1.0));
    vPos = aFoot.xyz + along * q.x + out_ * (q.z - 0.5 * aPlot.y);
    float r = length(vPos.xz);
    vSc = vec2(atan(vPos.x, vPos.z) * RF, vPos.y);
    vPos.xz *= (length(aFoot.xz) - q.y - 0.07) / r;                                           // bent to the floor, a hand over it
    vVis = sunReach(vPos + up * 0.4, EDGE);
    vec3 past = aFoot.xyz + out_ * (0.5 * aPlot.y + 5.0);
    vBeyond = vec2(atan(past.x, past.z) * RF, past.y);
    vFill = fillLight(vPos, vN);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(vPos, 1.0);
    if (distance(uEye, aFoot.xyz) > uFar || (uNearM.y > 0.0 && distance(aFoot.xyz, uNear) < uNearM.y)) gl_Position = vec4(0.0, 0.0, 2.0, 1.0);
  }
`;

const FRAGMENT = /* glsl */ `
  ${RING_LIGHT}
  ${DRAWN}
  ${LAND_REACH}
  varying vec3 vPos;
  varying vec3 vN;
  varying vec3 vAt;
  varying vec2 vSc;
  varying float vPart;
  varying vec3 vFill;
  varying float vVis;
  flat varying vec4 vPlot;
  flat varying vec2 vBeyond;   // the land a few metres past the far hedge, round the band and across it: what the plot is set in
  void main() {
    vec3 n = normalize(vN), up = upAt(vPos), albedo;
    float sunUp = dot(up, uSun), vis = vVis, own = vPlot.w, px = max(length(vec2(dFdx(vAt.x), dFdy(vAt.x))), 1e-3), pz = max(length(vec2(dFdx(vAt.z), dFdy(vAt.z))), 1e-3), p1 = max(px, pz);
    vec4 C = textureLod(uColour, planUv(vSc), 0.0);
    float night = dusk(sunUp);
    vec3 glow = uGlow * C.a * 1.15 * night;
    float g = vnoise(vAt.xz * 1.9 + own * 90.0), near = 1.0 - smoothstep(0.4, 1.6, p1);
    if (vPart < 0.5) {
      // in plots back from the house, each its own way: lawn, rows of something green, flowers, bare soil just dug; the path down one side of the middle
      float z = vAt.z - 2.3, deep = 3.1 + 1.6 * fract(own * 5.0), k = floor(z / deep), half_ = step(0.0, vAt.x - (fract(own * 11.0) - 0.5) * 2.0);
      float who = hash12(vec2(k + 3.0 + 7.0 * half_, floor(own * 900.0)));
      vec3 lawn = vec3(0.075, 0.16, 0.036) * (0.8 + 0.4 * g), soil = vec3(0.115, 0.08, 0.05) * (0.8 + 0.4 * g);
      vec3 rows = mix(soil, vec3(0.05, 0.13, 0.03) * (0.7 + 0.6 * g), share(vAt.x, 0.8, 0.15, 0.8, px));
      vec3 bloom = fract(who * 7.0) < 0.35 ? vec3(0.42, 0.05, 0.06) : fract(who * 7.0) < 0.6 ? vec3(0.5, 0.4, 0.06) : fract(who * 7.0) < 0.8 ? vec3(0.48, 0.44, 0.42) : vec3(0.24, 0.12, 0.36);
      vec3 bed = mix(vec3(0.05, 0.1, 0.03), bloom, mix(0.35, smoothstep(0.45, 0.6, vnoise(vAt.xz * 3.7 + who * 50.0)), near) * 0.75);
      albedo = who < 0.42 ? lawn : who < 0.68 ? rows : who < 0.86 ? bed : soil;
      albedo = mix(albedo, lawn, share(z, deep, 0.0, 0.1, pz));
      float path = edge(abs(vAt.x - (fract(own * 11.0) - 0.5) * 2.0) - 0.45, px);
      albedo = mix(albedo, vec3(0.36, 0.31, 0.235) * (0.85 + 0.3 * g), path);
      albedo = mix(albedo, vec3(0.34, 0.315, 0.275) * (0.88 + 0.2 * mix(0.5, hash12(floor(vAt.xz / vec2(0.9, 0.75)) + own * 40.0), near)), edge(vAt.z - 2.2, pz));
      // By night a lawn is no greener than the meadow beyond its hedge, nor a bed of flowers redder: the plot keeps its pattern, as
      // lighter and darker, and takes the colour of the land it is set in (the map under the plot itself is painted as a garden).
      vec3 land = textureLod(uColour, planUv(vBeyond), 0.0).rgb;
      float mine = dot(albedo, vec3(0.3, 0.55, 0.15)), lands = max(dot(land, vec3(0.3, 0.55, 0.15)), 0.01);
      albedo = mix(albedo, land * clamp(mine / lands, 0.6, 1.15), 0.85 * night);
    } else if (vPart < 1.5) {
      float l = mix(vnoise(vec2(vAt.x + vAt.z, vAt.y * 1.3) * 2.6 + own * 30.0), 0.5, 1.0 - near);
      albedo = mix(vec3(0.022, 0.048, 0.014), vec3(0.075, 0.13, 0.035), l) * (0.55 + 0.45 * smoothstep(0.0, 1.0, vAt.y));
      n = normalize(n + 0.5 * (l - 0.5) * vec3(1.0, 0.7, -0.6));
    } else {
      albedo = vPart < 2.5 ? vec3(0.23, 0.155, 0.1) * (1.0 - 0.3 * share(vAt.x + vAt.z, 0.24, 0.0, 0.14, p1)) : vec3(0.15, 0.14, 0.13);
      if (fract(own * 29.0) < 0.4 && vPart < 2.5) albedo *= vec3(0.6, 1.1, 1.15);                // some of them painted
    }
  #if TIER > 0
    if (vis > 0.0 && sunUp > 0.02) {
      vec3 spin = vec3(-up.z, 0.0, up.x);
      vec2 way = vec2(dot(uSun, spin), uSun.y);
      float l = max(length(way), 1e-3);
      vis *= landReach(vSc, vAt.y, sunUp / l, way / l, 0.0);
    }
  #endif
    vec3 colour = albedo * (uSunLight * max(dot(n, uSun), 0.0) * vis + vFill * (vPart > 0.5 ? 0.75 + 0.25 * smoothstep(0.0, 1.2, vAt.y) : 1.0) + glow);
    ${RING_OUT}
  }
`;

// The shape: the plot, its three hedges, the shed. x -0.5 to 0.5 along, z 0 to 1 back from the house, and metres added after that.
function shape(hedged) {
  const pos = [], off = [], part = [], idx = [];
  const quad = (pts, kind, way) => { const o = pos.length / 3; for (const [x, y, z, dx = 0, dz = 0] of pts) { pos.push(x, y, z); off.push(dx, 0, dz); part.push(kind, way); } idx.push(o, o + 1, o + 2, o, o + 2, o + 3); };
  quad([[-0.5, 0, 0], [0.5, 0, 0], [0.5, 0, 1], [-0.5, 0, 1]], 0, 0);
  if (hedged) {
    const T = 0.8;   // m: a hedge's thickness
    for (const g of [-1, 1]) {
      const x = g / 2;
      quad([[x, 1, 0], [x, 1, 1], [x, 1, 1, -g * T], [x, 1, 0, -g * T]], 1, 0);
      quad([[x, 0, 0], [x, 0, 1], [x, 1, 1], [x, 1, 0]], 1, g > 0 ? 1 : 2);
      quad([[x, 0, 0, -g * T], [x, 0, 1, -g * T], [x, 1, 1, -g * T], [x, 1, 0, -g * T]], 1, g > 0 ? 2 : 1);
    }
    quad([[-0.5, 1, 1], [0.5, 1, 1], [0.5, 1, 1, 0, -T], [-0.5, 1, 1, 0, -T]], 1, 0);
    quad([[-0.5, 0, 1], [0.5, 0, 1], [0.5, 1, 1], [-0.5, 1, 1]], 1, 3);
    quad([[-0.5, 0, 1, 0, -T], [0.5, 0, 1, 0, -T], [0.5, 1, 1, 0, -T], [-0.5, 1, 1, 0, -T]], 1, 4);
    for (const g of [-1, 1]) {
      quad([[g / 2, 0, 0], [g / 2, 0, 1], [g / 2, 2, 1], [g / 2, 2, 0]], 2, g > 0 ? 1 : 2);
      quad([[-0.5, 0, (g + 1) / 2], [0.5, 0, (g + 1) / 2], [0.5, 2, (g + 1) / 2], [-0.5, 2, (g + 1) / 2]], 2, g > 0 ? 3 : 4);
      quad([[-0.5, 2, (g + 1) / 2], [0.5, 2, (g + 1) / 2], [0.5, 2.7, 0.5], [-0.5, 2.7, 0.5]], 3, g > 0 ? 3 : 4);
    }
  }
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geometry.setAttribute('aOff', new THREE.Float32BufferAttribute(off, 3));
  geometry.setAttribute('aPart', new THREE.Float32BufferAttribute(part, 2));
  geometry.setIndex(idx);
  return geometry;
}

export class Gardens {
  // maps: the land's (ring-open.js); q: the tier's: gardens (the most drawn at once), gardenFar (how far off, m)
  constructor(light, maps, q, tier) {
    this.q = q;
    const g = shape(tier > 0), at = () => new THREE.InstancedBufferAttribute(new Float32Array(q.gardens * 4), 4).setUsage(THREE.DynamicDrawUsage);
    this.foot = at();
    this.plot = at();
    g.setAttribute('aFoot', this.foot);
    g.setAttribute('aPlot', this.plot);
    g.instanceCount = 0;
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      vertexShader: VERTEX, fragmentShader: FRAGMENT, defines: { TIER: tier }, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2,
      uniforms: { ...light, uFar: { value: q.gardenFar }, uColour: { value: maps.colour }, uDistance: { value: maps.distance } },
    }));
    this.mesh.frustumCulled = false;
    this.mesh.name = 'open.gardens';
    const houses = land().houses;
    this.all = gardens().map((p) => {
      const h = houses[p.house], a = p.s / RF, r = RF - Math.max(0, heightAt(h.s, h.c));
      return { foot: [r * Math.sin(a), p.c, r * Math.cos(a), p.a], plot: [p.l, p.d, p.back, p.own] };
    });
    this.last = null;
  }

  refresh(eye) {
    if (this.last && Math.hypot(eye.x - this.last.x, eye.y - this.last.y, eye.z - this.last.z) < 20) return;
    this.last = eye.clone();
    const { q, all } = this, near = [];
    for (const p of all) { p.d = Math.hypot(p.foot[0] - eye.x, p.foot[1] - eye.y, p.foot[2] - eye.z); if (p.d < q.gardenFar + 20) near.push(p); }
    near.sort((a, b) => a.d - b.d);
    const n = Math.min(near.length, q.gardens);
    for (let i = 0; i < n; i++) { this.foot.array.set(near[i].foot, i * 4); this.plot.array.set(near[i].plot, i * 4); }
    this.mesh.geometry.instanceCount = n;
    this.mesh.visible = n > 0;
    this.foot.needsUpdate = this.plot.needsUpdate = true;
  }

  dispose() {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
