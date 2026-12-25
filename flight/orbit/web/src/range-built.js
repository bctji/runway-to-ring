// What is built in the Range, drawn (range-shape.js has its shapes): in the light, the mountains' shadow and the air that the ground about it stands in
// (range-shade.js), its windows lit once the Sun is down there, and the train going over the bridge and back by the flight's own clock. MIT.

import * as THREE from 'three';
import { TRAIN, builtFrom, shapeOf, sitesOf, trainAt, trainOf } from './range-shape.js';
import { LIT, LIT_PLACED, PLACED } from './range-shade.js';
import { RANGE } from './range-land.js';

const f = (v) => { const s = String(v); return /[.e]/.test(s) ? s : `${s}.0`; };
const VERTEX = /* glsl */ `
  precision highp float;
  precision highp int;
  attribute vec3 way;          // which way a face looks, on the map
  attribute vec3 tint;
  attribute vec4 stuff;        // what it is made of (range-shape.js, MADE), m along it and up it, and a number of its own
  uniform vec2 uSite;          // the place's middle on the map, m; and from the whole metre the eye's place is told by
  uniform vec2 uFrom;
  uniform vec2 uGone;          // m on the map: how far the train has gone; else nought
  varying vec3 vRel;
  varying vec2 vMap;
  varying float vHigh;
  varying vec3 vWay;
  varying vec3 vTint;
  varying vec4 vStuff;
  varying vec3 vSun;
  varying vec3 vSky;
  varying vec3 vLeft;
  varying vec3 vVeil;
  varying float vMus;
  ${PLACED}
  ${LIT_PLACED}
  void main() {
    vec2 at = position.xy + uGone;
    vMap = uSite + at;
    vHigh = position.z;
    vRel = placed(vMap, uFrom + at - uEyeOff, vHigh);
    vWay = way;
    vTint = tint;
    vStuff = stuff;
    vMus = dot(normalize(uAxes * vec3(vMap / RE, 1.0)), uSun);
    vSun = airSun(vHigh, vMus);
    vSky = airSky(vMus);
    vLeft = aired(vRel, length(vRel), vHigh, sunned(vMap, vHigh), vVeil);
    gl_Position = projectionMatrix * viewMatrix * vec4(vRel, 1.0);
  }
`;
const FRAGMENT = /* glsl */ `
  precision highp float;
  precision highp int;
  uniform vec2 uCut;           // m ahead of the eye: from here to there, for the rest is the other picture's
  uniform float uDeep;         // m along the deck beyond which the train is in the mountain, and the deck's way
  uniform vec4 uDeck;
  uniform sampler2D uFlat;
  varying vec3 vRel;
  varying vec2 vMap;
  varying float vHigh;
  varying vec3 vWay;
  varying vec3 vTint;
  varying vec4 vStuff;
  varying vec3 vSun;
  varying vec3 vSky;
  varying vec3 vLeft;
  varying vec3 vVeil;
  varying float vMus;
  ${LIT}
  float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
  void main() {
    float far = length(vRel), depth = dot(vRel, -vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]));
    if (depth < uCut.x || depth > uCut.y) discard;
    if (uDeep > 0.0 && abs(dot(vMap - uDeck.xy, uDeck.zw)) > uDeep) discard;
    vec3 n = normalize(vWay), tone = vTint, glow = vec3(0.0);
    vec2 at = vStuff.yz;
    float px = max(length(fwidth(at)), 1e-4), dark = smoothstep(0.075, -0.02, vMus);
    vec4 g = texture(uFlat, vMap / 37.0 + vHigh / 53.0), s = texture(uFlat, at / 5.1 + vStuff.w * 0.37);
    tone *= 0.84 + 0.32 * g.g;
    if (vStuff.x > 0.5 && vStuff.x < 1.5) {        // windows in a wall: two and a half metres apart, one row to a storey
      bool train = vStuff.w < 0.0;
      vec2 cell = train ? vec2(1.55, 1.2) : vec2(2.5, 2.75), q = at - vec2(0.0, train ? -0.1 : 1.95), w = abs(q / cell - floor(q / cell) - 0.5) * cell, half_ = train ? vec2(0.62, 0.36) : vec2(0.52, 0.66);
      vec2 in_ = smoothstep(half_ + px, half_ - px, w);
      float pane = in_.x * in_.y * (train ? 1.0 : step(0.0, q.y)), seen_ = smoothstep(1.4, 0.35, px);
      float kept = hash(floor(q / cell) + vStuff.w * 7.3);
      if (!train) { vec2 fr = smoothstep(half_ + 0.16 + px, half_ + 0.16 - px, w); tone = mix(tone, vec3(0.10, 0.065, 0.045), (fr.x * fr.y * step(0.0, q.y) - pane) * seen_); }
      tone = mix(tone, vec3(0.030, 0.036, 0.042), pane * mix(0.25, 1.0, seen_));
      glow = vec3(1.0, 0.56, 0.20) * dark * mix(0.30, pane, seen_) * (train ? 1.0 : mix(0.6, step(0.42, kept) * (0.5 + kept), seen_)) * 1.7;   // from afar the wall shines as its windows do on the whole
    } else if (vStuff.x > 1.5 && vStuff.x < 2.5) {  // boards, upright
      float b = at.x / 0.24, edge = abs(fract(b) - 0.5);
      tone *= mix(1.0, (0.78 + 0.44 * hash(vec2(floor(b), vStuff.w))) * (0.6 + 0.4 * smoothstep(0.5, 0.42, edge)), smoothstep(0.30, 0.06, px));
    } else if (vStuff.x > 2.5 && vStuff.x < 3.5) {  // shingles in rows
      float r = at.y / 0.55, c = at.x / 0.42 + 0.5 * mod(floor(r), 2.0);
      tone *= mix(1.0, (0.72 + 0.5 * hash(vec2(floor(c), floor(r)))) * (0.62 + 0.38 * smoothstep(0.0, 0.28, fract(r))), smoothstep(0.55, 0.12, px)) * (0.8 + 0.4 * s.r);
    } else if (vStuff.x > 3.5) {                    // ballast, sleepers and two rails
      float a = abs(at.y), rail = smoothstep(0.10 + px, 0.10 - px, abs(a - 0.72)), sleeper = smoothstep(1.28 + px, 1.28 - px, a) * smoothstep(0.32, 0.27, abs(fract(at.x / 0.62) - 0.5));
      tone = mix(tone * (0.7 + 0.6 * s.g), vec3(0.085, 0.065, 0.05), sleeper * smoothstep(0.4, 0.1, px));
      tone = mix(tone, vec3(0.32, 0.30, 0.28), rail);
    }
    float clear = cleared(vMap, vHigh + 1.0) * unwinged(vRel), lit = max(dot(uAxes * n, uSun), 0.0) * clear;
    float open = textureLod(uOpen, vMap / ${f(2 * RANGE.half)} + 0.5, 0.0).r;
    vec3 round_ = (vSun * max(vMus, 0.15) * mix(0.25, 1.0, clear) + vSky) * vec3(0.30, 0.285, 0.265);
    vec3 back = tone * (vSun * lit + vSky * 1.22 * open * (0.62 + 0.38 * n.z) + round_ * (0.55 - 0.35 * n.z)) / PI;
    gl_FragColor = vec4(print(uSunE * (back * vLeft + vVeil)) + glow * vLeft, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

function geometry(shape) {
  const g = new THREE.BufferGeometry();
  for (const [name, n] of [['pos', 3], ['way', 3], ['tint', 3], ['stuff', 4]]) g.setAttribute(name === 'pos' ? 'position' : name, new THREE.BufferAttribute(shape[name], n));
  g.setIndex(new THREE.BufferAttribute(shape.idx, 1));
  return g;
}

export class RangeBuilt {
  // cuts: m ahead of the eye, the near picture's and the far one's
  constructor(shared, land, cuts) {
    this.sites = sitesOf(builtFrom(land.m));
    this.group = [new THREE.Group(), new THREE.Group()];
    this.group.forEach((g, k) => { g.name = `orbit.range.built.${k}`; });
    this.parts = [];
    const add = (site, shape, more = {}) => {
      const g = geometry(shape), uSite = { value: new THREE.Vector2(site.x, site.y) }, uFrom = { value: new THREE.Vector2() }, uGone = { value: new THREE.Vector2() };
      const meshes = cuts.map((cut, k) => {
        const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms: { ...shared, uCut: { value: new THREE.Vector2(...cut) }, uSite, uFrom, uGone, uDeep: { value: 0 }, uDeck: { value: new THREE.Vector4() }, ...more } }));
        Object.assign(m, { frustumCulled: false, renderOrder: -6, name: 'orbit.range.built' });
        this.group[k].add(m);
        return m;
      });
      const part = { site, uFrom, uGone, meshes };
      this.parts.push(part);
      return part;
    };
    for (const s of this.sites) {
      const deck = s.boxes.find((b) => b.kind === 'deck');
      let walls = null;
      if (deck) {   // how far along its deck the rock is met, each way
        const high = (u) => land.rough(deck.x + deck.hx * u, deck.y + deck.hy * u);
        walls = [-1, 1].map((k) => { let u = 0; while (u < deck.long / 2 - 2 && high(k * u) < deck.top + 5) u += 1; return k * u; });
      }
      add(s, shapeOf(s, walls));
      if (deck) { this.deck = deck; this.train = add({ ...s, x: deck.x, y: deck.y }, trainOf(deck), { uDeep: { value: Math.min(...walls.map(Math.abs)) }, uDeck: { value: new THREE.Vector4(deck.x, deck.y, deck.hx, deck.hy) } }); }
    }
  }

  // Where no tree may stand: x and y on the map and how far about it, m, a triple for each.
  static kept(land) { return sitesOf(builtFrom(land.m)).flatMap((s) => { const village = s.boxes.length > 3 && !s.boxes.some((b) => b.kind === 'deck'); return [s.x, s.y, village ? s.out + 15 : s.boxes.length === 1 ? 45 : 0]; }); }

  // eye on the map, m; whole: the metre its place is told from; t: the flight's clock, s
  update(eye, whole, t) {
    const at = this.deck ? trainAt(t, this.deck.long) : null;
    for (const p of this.parts) {
      const off = Math.hypot(eye[0] - p.site.x, eye[1] - p.site.y), on = off < 16000 && (p !== this.train || (at !== null && off < 6000));
      p.uFrom.value.set(p.site.x - whole[0], p.site.y - whole[1]);
      p.meshes[0].visible = on && off < 4000 + p.site.out;
      p.meshes[1].visible = on && off > 3400 - p.site.out;
    }
    if (at !== null) this.train.uGone.value.set(this.deck.hx * at, this.deck.hy * at);
  }

  dispose() { for (const p of this.parts) { p.meshes[0].geometry.dispose(); for (const m of p.meshes) m.material.dispose(); } for (const g of this.group) g.parent?.remove(g); }
}
