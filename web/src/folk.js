// folk.js — people, anywhere, by one call: ctx.folk.put([{ kind: 'suit', at, way, does: 'run', since }, ...]) in a frame draws them in that frame. What they look
// like is folk-shape.js's, what they do folk-pose.js's, what they wear folk-clothes.js's; here it is drawn, by the light the place has. A person is a row of a small
// texture, their bones and their colours, worked out afresh each frame, and all of a kind are one draw; those near by are whole, the rest of fewer pieces, and those far off of few. Each lays the Sun's
// shadow of themselves on the ground they stand on, their own shape, laid flat. MIT.
//
// Of a person: kind (KINDS' names); at: where their feet are, and way: where they face, a vector or a course in rad clockwise from north, both in the site's axes (east, north,
// up), as everything of the core's is; does (CAN) and since: what, and for how many seconds; own: a number of their own, 0 to 1, by which they look and
// move otherwise than the next. And if it matters: arm (WITH), pace m/s, wind [e, n, u] m/s, look: a point to follow, or 'craft'; was, before: what they did until then and
// for how long; up; scale; shade: how much of the Sun gets to them, 0 to 1; and seat, grip, rung, rate, out, first (folk-pose.js).

import * as THREE from 'three';
import { within } from './airfield-plan.js';
import { clothes, DYES } from './folk-clothes.js';
import { BONES, bones, poseOf, skin } from './folk-pose.js';
import { DYE, FACE, KINDS, person } from './folk-shape.js';
import { RE, add, cross, dot, scale, sub, three, unit } from './frames.js';
import { LADDER, hatchway } from './walk-hatch.js';

const COLOURS = BONES * 3, WIND = COLOURS + DYES, AT = WIND + 1, UP = WIND + 2, WAY = WIND + 3, FLOOR = WIND + 4, WIDE = WIND + 5;   // a person's texels: their bones, their colours, and what else is theirs
const f = (x) => { const t = Number(x).toFixed(5).replace(/0+$/, ''); return t.endsWith('.') ? `${t}0` : t; };

const ROW = /* glsl */ `
  uniform highp sampler2D uFolk;
  attribute float aRow;
  vec4 cell(int x) { return texelFetch(uFolk, ivec2(x, int(aRow + 0.5)), 0); }`;
const CARRIED = /* glsl */ `
  ${ROW}
  uniform float uWhen;
  attribute vec3 aOn;          // three bones
  attribute vec4 aHow;         // the second's and the third's share, how much it flies in a wind, how much of the sky it sees
  void carried(out vec3 at, out vec3 way) {
    vec3 share = vec3(1.0 - aHow.x - aHow.y, aHow.xy);
    vec4 r[3];
    for (int i = 0; i < 3; i++) r[i] = share.x * cell(int(aOn.x + 0.5) * 3 + i) + share.y * cell(int(aOn.y + 0.5) * 3 + i) + share.z * cell(int(aOn.z + 0.5) * 3 + i);
    vec4 p = vec4(position, 1.0), W = cell(${WIND});
    at = vec3(dot(r[0], p), dot(r[1], p), dot(r[2], p));
    way = normalize(vec3(dot(r[0].xyz, normal), dot(r[1].xyz, normal), dot(r[2].xyz, normal)));
    float fly = aHow.z * W.w;
    if (fly > 0.0) {           // cloth lies over with the wind, and beats
      float on = uWhen * (8.0 + 9.0 * W.w) + cell(${AT}).w * 40.0, along = dot(position, vec3(6.0, 11.0, 7.0));
      at += W.xyz * fly * (0.15 + 0.07 * sin(on - along)) + way * fly * (0.045 * sin(on * 1.37 - along * 1.8) + 0.02) + cell(${UP}).xyz * fly * (0.05 + 0.035 * sin(on * 0.83 - along * 0.7));
    }
  }`;
const VERTEX = /* glsl */ `
  ${CARRIED}
  attribute float aDye;
  varying vec3 vPos;
  varying vec3 vN;
  varying vec3 vCloth;         // where on them, m: across and up; and how much of the sky
  flat varying vec4 vTint;     // its colour, and how it shines
  flat varying vec4 vWho;      // which dye; their own number; the Sun's share; the wind's
  flat varying vec3 vUp;
  void main() {
    carried(vPos, vN);
    vCloth = vec3(uv, aHow.w);
    vTint = cell(${COLOURS} + int(aDye + 0.5));
    vWho = vec4(aDye, cell(${AT}).w, cell(${UP}).w, cell(${WIND}).w);
    vUp = cell(${UP}).xyz;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(vPos, 1.0);
  }`;
const FRAGMENT = /* glsl */ `
  precision highp float;
  uniform vec3 uEye;
  uniform vec3 uSun;           // toward it
  uniform vec3 uSunLight;      // what each light sends, already over pi: a white wall square to it is so bright
  uniform vec3 uSky;
  uniform vec3 uGround;
  uniform vec3 uLamp;          // from all round, by night
  uniform vec4 uAir;           // the haze's colour, and its share a metre
  uniform float uWhen;
  varying vec3 vPos;
  varying vec3 vN;
  varying vec3 vCloth;
  flat varying vec4 vTint;
  flat varying vec4 vWho;
  flat varying vec3 vUp;
  float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float vnoise(vec2 p) { vec2 i = floor(p), g = fract(p); g = g * g * (3.0 - 2.0 * g); return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), g.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), g.x), g.y); }
  ${FACE}
  void main() {
    vec3 n = normalize(gl_FrontFacing ? vN : -vN), v = normalize(uEye - vPos), c = vTint.rgb;
    int dye = int(vWho.x + 0.5);
    float own = vWho.y, px = length(fwidth(vCloth.xy)), soft = 0.0, gloss = vTint.a;
    bool bare = dye == ${DYE.skin} || dye == ${DYE.ear} || dye == ${DYE.face}, cloth = dye == ${DYE.top} || dye == ${DYE.legs} || dye == ${DYE.coat} || dye == ${DYE.bag} || dye == ${DYE.vest} || dye == ${DYE.cuff} || dye == ${DYE.hood};
    if (dye == ${DYE.face}) c = face(c, vCloth.xy, own, 1.0 - step(0.972, fract(uWhen * 0.23 + own * 7.0)));   // and now and then they blink
    if (bare) soft = 0.22;
    else if (cloth && px < 0.03) {   // cloth hangs in folds, which run along it in a wind
      vec2 q = vCloth.xy + vec2(uWhen * 0.35 * vWho.w, 0.0);
      float near = 1.0 - smoothstep(0.008, 0.03, px), h = vnoise(vec2(q.x * 15.0 + own * 40.0, q.y * 5.0)) * 0.62 + vnoise(vec2(q.x * 36.0, q.y * 13.0 + own * 20.0)) * 0.38;
      vec3 dx = dFdx(vPos), dy = dFdy(vPos), a = cross(dy, n), b = cross(n, dx);
      float d = dot(dx, a), high = near * h * (dye == ${DYE.vest} || dye == ${DYE.bag} ? 0.004 : 0.013);
      n = normalize(abs(d) * n - sign(d) * (dFdx(high) * a + dFdy(high) * b));
      c *= mix(1.0, 0.72 + 0.56 * h, near);
      if (dye == ${DYE.vest}) c *= 1.0 - 0.35 * near * (1.0 - smoothstep(0.004, 0.012, abs(fract(vCloth.y * 9.0) - 0.5) / 9.0));   // sewn across
    } else if (dye == ${DYE.hair}) c *= 0.6 + 0.8 * vnoise(vec2(vCloth.x * 520.0, vCloth.y * 22.0 + own * 9.0));
    else if (dye == ${DYE.rope}) c *= 0.6 + 0.6 * step(0.5, fract((vCloth.x + vCloth.y) * 34.0));
    float facing = dot(n, uSun), sn = max((facing + soft) / (1.0 + soft), 0.0), up = 0.5 + 0.5 * dot(n, vUp);
    vec3 round_ = bare ? mix(vec3(1.0, 0.5, 0.36), vec3(1.0), smoothstep(-0.05, 0.4, facing)) : vec3(1.0);   // light goes a little way round in skin, and comes back red
    vec3 light = uSunLight * sn * vWho.z * round_ + (mix(uGround, uSky, up) + uLamp * (0.6 + 0.4 * up)) * vCloth.z;
    vec3 hh = normalize(v + uSun);
    float graze = clamp(1.0 - dot(n, v), 0.0, 1.0), edge = pow(graze, 5.0), tight = mix(14.0, 160.0, gloss);
    vec3 shine = (uSunLight * vWho.z * step(0.0, facing) * pow(max(dot(n, hh), 0.0), tight) * (0.3 + 0.045 * tight) + uSky * (0.25 + 0.75 * edge) * up) * gloss * (0.05 + 0.6 * edge);
    c = c * light + shine * vCloth.z;
    if (dye == ${DYE.band}) c += vTint.rgb * uLamp * 1.5;   // tape gives a lamp's light back the way it came
    if (dye == ${DYE.wand}) c = vTint.rgb * 1.2;
    float seen = exp(-uAir.a * distance(uEye, vPos));
    gl_FragColor = vec4(c * seen + uAir.rgb * (1.0 - seen), 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

// The Sun's shadow of them on the ground, a plane: the same corners, slid down along the light onto it. Every triangle that covers a pixel has the depth of the plane
// there, to the bit, so that the first is drawn and no other, and a shadow is as dark where an arm crosses the body, or somebody else's crosses it, as where it does not.
const SHADE_VERTEX = /* glsl */ `
  ${CARRIED}
  uniform vec3 uSun;
  flat varying vec3 vOn;       // a place on it, and its way up, from the eye's side
  flat varying vec3 vUp;
  flat varying float vDark;
  varying float vHigh;
  void main() {
    vec4 ground = cell(${FLOOR});   // the plane they stand on: its way up, and how far up that way it is; nought on a ladder, where nobody has said where the ground is
    vec3 p, n, up = ground.xyz;
    carried(p, n);
    float level = ground.w, high = max(dot(p, up) - level, 0.0), slope = dot(uSun, up);
    vec3 flat_ = p - up * (dot(p, up) - level) - (uSun - up * slope) * min(high / max(slope, 0.02), 40.0);
    vHigh = high;
    vDark = cell(${UP}).w * smoothstep(0.02, 0.09, slope);
    vOn = (modelViewMatrix * vec4(up * (level + 0.012), 1.0)).xyz;
    vUp = (modelViewMatrix * vec4(up, 0.0)).xyz;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(flat_ + up * 0.012, 1.0);
  }`;
const SHADE_FRAGMENT = /* glsl */ `
  precision highp float;
  uniform mat4 projectionMatrix;
  uniform vec4 uView;          // the picture's place, in its pixels
  uniform float uDark;
  uniform float uOver;         // by how many of its own slopes the ground's paint is drawn nearer than it is (polygonOffsetFactor)
  flat varying vec3 vOn;
  flat varying vec3 vUp;
  flat varying float vDark;
  varying float vHigh;
  void main() {
    if (vDark < 0.01) discard;
    vec2 q = (gl_FragCoord.xy - uView.xy) / uView.zw * 2.0 - 1.0;
    vec3 d = vec3((q.x + projectionMatrix[2][0]) / projectionMatrix[0][0], (q.y + projectionMatrix[2][1]) / projectionMatrix[1][1], -1.0);
    float z = -dot(vOn, vUp) / dot(d, vUp);
    float deep = 0.5 + 0.5 * (projectionMatrix[2][2] * z + projectionMatrix[3][2]) / -z;
    gl_FragDepth = clamp(deep - uOver * max(abs(dFdx(deep)), abs(dFdy(deep))), 0.0, 1.0);
    gl_FragColor = vec4(0.0, 0.0, 0.0, uDark * vDark * (1.0 - 0.3 * smoothstep(0.0, 2.0, vHigh)));
  }`;
// And the dark where feet meet the ground, whatever the light
const FEET_VERTEX = /* glsl */ `
  ${ROW}
  varying vec3 vQ;
  void main() {
    vec4 at = cell(${AT}), up = cell(${UP}), way = cell(${WAY});
    vec3 z = cross(way.xyz, up.xyz);
    vQ = vec3(position.xz, way.w);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(at.xyz + (way.xyz * (position.x * 0.4) + z * (position.z * 0.3)) * length(up.xyz) + up.xyz * 0.018, 1.0);
  }`;
const FEET_FRAGMENT = 'varying vec3 vQ; void main() { float d = max(1.0 - dot(vQ.xy, vQ.xy), 0.0); gl_FragColor = vec4(0.0, 0.0, 0.0, 0.42 * vQ.z * d * d); }';

// The shape as geometry, its corners' bones with them. What is only the flight deck's (its lit wands) stays there.
function geometryOf(kind, fine) {
  const s = person(kind, fine), { on, share, flies } = skin(s), A = s.kit.arrays(), g = new THREE.BufferGeometry(), how = new Float32Array(s.kit.nv * 4);
  for (let i = 0; i < s.kit.nv; i++) how.set([share[i * 2], share[i * 2 + 1], flies[i], s.kit.look[i * 4 + 1] / 255], i * 4);
  g.setAttribute('position', new THREE.BufferAttribute(A.position, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(A.normal, 4, true));
  g.setAttribute('uv', new THREE.BufferAttribute(A.uv, 2));
  g.setAttribute('aOn', new THREE.BufferAttribute(on, 3));
  g.setAttribute('aHow', new THREE.BufferAttribute(how, 4));
  g.setAttribute('aDye', new THREE.BufferAttribute(Float32Array.from(s.dyes), 1));
  g.setIndex(Array.from(A.index).filter((_, i, all) => s.dyes[all[i - (i % 3)]] !== DYE.wand));
  return g;
}

const WHITE_DAY = { sun: [0.3, 0.8, 0.5], sunLight: [1, 0.96, 0.9], sky: [0.2, 0.26, 0.36], ground: [0.08, 0.075, 0.06], lamp: [0, 0, 0], air: [0, 0, 0, 0] };

/**
 * People in the axes of whatever they are hung on: at, way (a vector), up and wind are its own. For the site's own axes, and to be asked by any part of the page, there is
 * ctx.folk, below. light: { sun: toward it; sunLight, sky, ground, lamp: rgb, over pi; air: rgb and its share a metre; plane: [up, how far up that
 * way], the ground their shadows fall on, where it is not what each stands on: who is on a ladder has no shadow without it; over: by how many of its slopes that floor's paint is drawn nearer than it is, for the shadows to lie on it }.
 */
export class Folk {
  // most: how many at once; near: within how many m they are whole, and past how many a few pieces do; fine: of how many pieces each is, 1 being all; shadows: whether each lays one
  constructor(parent, { most = 96, near = [16, 34], fine = [1, 0.42, 0.2], shadows = true, casters = null } = {}) {
    Object.assign(this, { parent, most, near, fine, shadows, casters, sets: new Map(), n: 0 });
    this.data = new Float32Array(WIDE * most * 4);
    this.texture = new THREE.DataTexture(this.data, WIDE, most, THREE.RGBAFormat, THREE.FloatType);
    this.view = new THREE.Vector4();
    const U = this.uniforms = { uFolk: { value: this.texture }, uWhen: { value: 0 }, uEye: { value: new THREE.Vector3() }, uSun: { value: new THREE.Vector3(0, 1, 0) }, uSunLight: { value: new THREE.Vector3() }, uSky: { value: new THREE.Vector3() }, uGround: { value: new THREE.Vector3() }, uLamp: { value: new THREE.Vector3() }, uAir: { value: new THREE.Vector4() }, uView: { value: this.view }, uDark: { value: 0.6 }, uOver: { value: 0 } };
    const pick = (...k) => Object.fromEntries(k.map((x) => [x, U[x]]));
    this.material = new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, side: THREE.DoubleSide, uniforms: pick('uFolk', 'uWhen', 'uEye', 'uSun', 'uSunLight', 'uSky', 'uGround', 'uLamp', 'uAir') });
    this.shade = new THREE.ShaderMaterial({ vertexShader: SHADE_VERTEX, fragmentShader: SHADE_FRAGMENT, side: THREE.DoubleSide, transparent: true, depthFunc: THREE.LessDepth, uniforms: pick('uFolk', 'uWhen', 'uSun', 'uView', 'uDark', 'uOver') });
    this.feetMaterial = new THREE.ShaderMaterial({ vertexShader: FEET_VERTEX, fragmentShader: FEET_FRAGMENT, transparent: true, depthWrite: false, polygonOffset: true, uniforms: pick('uFolk') });
    this.cast = casters && new THREE.ShaderMaterial({ vertexShader: `${CARRIED}\n void main() { vec3 p, n; carried(p, n); gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`, fragmentShader: 'void main() { gl_FragColor = vec4(1.0); }', side: THREE.DoubleSide, colorWrite: false, uniforms: pick('uFolk', 'uWhen') });
    const quad = new THREE.BufferGeometry();
    quad.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, -1, -1, 0, 1, 1, 0, 1, 1, 0, -1], 3));
    quad.setIndex([0, 1, 2, 0, 2, 3]);
    this.feet = this.many(quad, this.feetMaterial, 1);
  }

  // One shape, drawn for as many rows as are asked for
  many(one, material, order = 0, parent = this.parent) {
    const g = new THREE.InstancedBufferGeometry();
    for (const [k, a] of Object.entries(one.attributes)) g.setAttribute(k, a);
    g.setIndex(one.index);
    g.setAttribute('aRow', new THREE.InstancedBufferAttribute(new Float32Array(this.most), 1).setUsage(THREE.DynamicDrawUsage));
    g.instanceCount = 0;
    const m = Object.assign(new THREE.Mesh(g, material), { frustumCulled: false, visible: false, renderOrder: order, name: 'folk' });
    parent.add(m);
    return m;
  }
  set(kind, far) {   // far: 0 near by, 1, 2 far off
    const key = kind * 3 + far;
    if (!this.sets.has(key)) {
      const one = geometryOf(kind, this.fine[far]), meshes = [this.many(one, this.material)];
      if (this.shadows) {
        const s = this.many(one, this.shade, 2);
        s.onBeforeRender = (renderer) => { renderer.getCurrentViewport(this.view); this.shade.uniformsNeedUpdate = true; };
        meshes.push(s);
      }
      if (this.cast) meshes.push(this.many(one, this.cast, 0, this.casters));
      this.sets.set(key, { one, meshes, rows: [] });
    }
    return this.sets.get(key);
  }

  /** These people, and nobody else, until it is asked again. eye: where they are looked at from, in the same axes. */
  put(list, light = {}, eye = [0, 0, 0], when = 0) {
    const L = { ...WHITE_DAY, ...light }, U = this.uniforms, lum = (c) => 0.3 * c[0] + 0.55 * c[1] + 0.15 * c[2];
    if (list.length > this.most) list = [...list].sort((a, b) => Math.hypot(...sub(a.at, eye)) - Math.hypot(...sub(b.at, eye))).slice(0, this.most);
    for (const s of this.sets.values()) s.rows.length = 0;
    // who stand on one floor, to 4 mm, have one plane for their shadows, and the very same numbers for it
    const floors = L.plane ? [[...L.plane[0], L.plane[1]]] : [], floorOf = (q) => {
      if (L.plane) return floors[0];
      if (q.does === 'climb') return [0, 0, 0, 0];
      const up = unit(q.up || [0, 1, 0]);
      let one = floors.find((p) => dot(p, up) > 0.999999 && Math.abs(dot(p, q.at) - p[3]) < 0.004);
      if (!one) floors.push(one = [...up, dot(up, q.at)]);
      return one;
    };
    list.forEach((q, i) => this.set(KINDS[q.kind] ?? unknown(q.kind), this.near.filter((m) => Math.hypot(...sub(q.at, eye)) > m).length).rows.push(this.row(q, i, floorOf(q))));
    for (const { meshes, rows } of this.sets.values()) for (const m of meshes) this.rows(m, rows);
    this.rows(this.feet, list.map((_, i) => i));
    this.n = list.length;
    U.uWhen.value = when % 3600;
    U.uEye.value.set(...eye); U.uSun.value.set(...unit(L.sun)); U.uSunLight.value.set(...L.sunLight); U.uSky.value.set(...L.sky); U.uGround.value.set(...L.ground); U.uLamp.value.set(...L.lamp); U.uAir.value.set(...L.air);
    U.uOver.value = L.over ?? 0;
    Object.assign(this.feetMaterial, { polygonOffsetFactor: -1 - (L.over ?? 0), polygonOffsetUnits: -4 });
    // what a shadow takes away is the Sun's share of what the ground gets
    const s = lum(L.sunLight) * Math.max(0, dot(unit(L.sun), L.plane ? L.plane[0] : list[0]?.up || [0, 1, 0])), k = lum(L.sky) + lum(L.lamp);
    U.uDark.value = Math.min(0.92, s / Math.max(1e-6, s + k));
    this.texture.needsUpdate = list.length > 0;
    if (this.shadows) for (const { meshes } of this.sets.values()) if (U.uDark.value < 0.02) meshes[1].visible = false;
  }
  rows(m, rows) { const g = m.geometry, a = g.attributes.aRow; a.array.set(rows); a.needsUpdate = true; g.instanceCount = rows.length; m.visible = rows.length > 0; }

  // Somebody's bones and the rest, into their row of the texture
  row(q, i, floor) {
    const D = this.data, o = i * WIDE * 4, up = unit(q.up || [0, 1, 0]), k = (q.scale ?? 1), own = q.own ?? ((i * 0.618) % 1), x = unit(sub(q.way, scale(up, dot(q.way, up)))), z = cross(x, up), mine = (v) => [dot(v, x), dot(v, up), dot(v, z)];
    const wind = q.wind ? mine(q.wind) : null, M = bones(poseOf({ ...q, own, wind, look: q.look ? scale(mine(sub(q.look, q.at)), 1 / k) : null }));
    for (let j = 0; j < BONES; j++) for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) D[o + (j * 3 + r) * 4 + c] = k * (x[r] * M[j * 12 + c] + up[r] * M[j * 12 + 4 + c] + z[r] * M[j * 12 + 8 + c]) + (c === 3 ? q.at[r] : 0);
    const pace = q.does === 'run' ? q.pace ?? 4.6 : q.does === 'walk' ? q.pace ?? 1.4 : 0, felt = sub(q.wind || [0, 0, 0], scale(x, pace)), blown = Math.hypot(...felt), wears = q.wears || clothes(KINDS[q.kind], own);   // the wind their clothes feel is less their own way through it
    for (let d = 0; d < DYES; d++) D.set(wears[d] || [0, 0, 0, 0], o + (COLOURS + d) * 4);
    D.set([...(blown > 0 ? scale(felt, 1 / blown) : [0, 0, 0]), Math.min(1.2, blown / 20)], o + WIND * 4);
    D.set([...q.at, own], o + AT * 4);
    D.set([...up, q.shade ?? 1], o + UP * 4);
    D.set([...x, q.does === 'climb' ? 0 : 1], o + WAY * 4);
    D.set(floor, o + FLOOR * 4);
    return i;
  }

  dispose() {
    for (const { one, meshes } of this.sets.values()) { one.dispose(); for (const m of meshes) { m.parent?.remove(m); m.geometry.dispose(); } }
    this.parent.remove(this.feet); this.feet.geometry.dispose();
    for (const m of [this.material, this.shade, this.feetMaterial, this.cast, this.texture]) m?.dispose();
    this.sets.clear();
  }
}
function unknown(kind) { throw new Error(`nobody is a ${kind}: ${Object.keys(KINDS).join(', ')}`); }

/** The light at the start point and wherever the eye is over the Earth: what near things there are lit by (main.js), over pi, as they are. */
export function nearLight(near) {
  const sun = near.children.find((x) => x.isDirectionalLight), sky = near.children.find((x) => x.isHemisphereLight), over = (c, k) => [c.r, c.g, c.b].map((v) => (v * k) / Math.PI), fog = near.fog;
  return { sun: sun.position.clone().sub(sun.target.position).normalize().toArray(), sunLight: over(sun.color, sun.intensity), sky: over(sky.color, sky.intensity), ground: over(sky.groundColor, sky.intensity), air: fog ? [fog.color.r, fog.color.g, fog.color.b, fog.density] : [0, 0, 0, 0] };
}

/**
 * Somebody going aboard: where they are after `since` s on the craft's ladder, in the site's axes, to be put as they are; done: they are in. P: the craft's middle; axes: its own
 * ways, { fwd, right, down } (frames.js, bodyAxes); rate: m/s up it.
 */
export function aboard(P, axes, since, { rate = 0.62, ...who } = {}) {
  const site = (p) => add(P, add(add(scale(axes.fwd, p[0]), scale(axes.down, -p[1])), scale(axes.right, p[2]))), foot = site(LADDER.foot), head = site(LADDER.sill), long = Math.hypot(...sub(head, foot)), up = unit(sub(head, foot));
  const inward = axes.right, way = unit(sub(inward, scale(up, dot(inward, up)))), out = 0.3, gone = Math.min(rate * since, long - 0.55);
  return { kind: 'suit', ...who, at: add(add(foot, scale(up, gone)), scale(way, -out)), way, up, does: 'climb', since: gone / rate, rate, out, rung: LADDER.apart * long, first: LADDER.first * long, done: rate * since >= long - 0.55 };
}

// ---- for any part of the page -----------------------------------------------------------------------------------------------------------

const NEAR = { low: [6, 16], medium: [14, 32], high: [26, 60], ultra: [45, 110] }, FINE = { low: [0.68, 0.42, 0.2], medium: [1, 0.42, 0.2], high: [1, 0.55, 0.3], ultra: [1, 0.68, 0.42] };
export const folk = {
  name: 'folk', asked: [], light: null, all: null, open: false, way: null,
  init(ctx) { ctx.folk = this; this.ctx = ctx; },

  /** These too, this frame, in the site's axes: asked again each frame by whoever has them, in its update. light: as Folk.put's, what is not given being what near things there have. */
  put(list, light = null) { this.asked.push(...list); if (light) this.light = { ...this.light, ...light }; },

  /** The craft's hatch open and its ladder down, this frame: for whoever has people come aboard, from before they come till they are in. It stands on its wheels, on anything. */
  hatch() { this.open = true; },
  /** Somebody who has been going up that ladder for so long, to be put with the others; done: they are in. who: their kind, own, rate. */
  aboard(since, who = {}) { this.open = true; return aboard(this.ctx.P, this.ctx.axes, since, who); },

  // After every part that may ask (features.js)
  update(ctx) {
    const list = this.asked, tier = ctx.quality.name, walking = document.body.classList.contains('walking');   // on foot out of the craft the walk has it out (walk-open.js)
    this.asked = [];
    if (this.open && !this.way) ctx.craft.group.add(this.way = hatchway());
    if (this.way) this.way.visible = this.open && !walking;
    this.open = false;
    if (this.all && this.tier !== tier) { this.all.dispose(); this.all = null; }
    if (!list.length) { if (this.all && this.all.n) this.all.put([]); this.light = null; return; }
    if (!this.all) { this.all = new Folk(ctx.near, { near: NEAR[tier] ?? NEAR.medium, fine: FINE[tier] ?? FINE.medium, shadows: tier !== 'low' }); this.tier = tier; }
    const course = (w) => (typeof w === 'number' ? [Math.sin(w), Math.cos(w), 0] : w);
    // the start's field is drawn with its concrete a hand over the level the craft stands on, and that and its paint pulled toward the eye (flight/web, airport.js): they stand on it, and so do their shadows
    const field = ctx.alt < 2000 && Math.hypot(ctx.cam[0], ctx.cam[1]) < 9000 && ctx.airfield, on = (p) => (field && Math.abs(p[2]) < 0.08 && field.paved.some((r) => within(r, p[0], p[1])) ? [p[0], p[1], p[2] + 0.13] : p);
    this.all.put(list.map((q) => ({ ...q, at: ctx.rel(on(q.at)), way: three(course(q.way ?? 0)), up: three(q.up || unit(add(q.at, [0, 0, RE]))), wind: q.wind ? three(q.wind) : null, look: q.look === 'craft' ? ctx.rel(ctx.P) : q.look ? ctx.rel(q.look) : null })), { ...nearLight(ctx.near), over: field ? 9 : 0, ...this.light }, [0, 0, 0], ctx.s.t);
    this.light = null;
  },
};
export { AT, UP, WIDE, f };
