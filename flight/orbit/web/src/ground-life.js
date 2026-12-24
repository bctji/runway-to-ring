// The people, the birds and the boats that move, drawn near the walker: a few shapes, each drawn as many times as there are
// of them about (ground-folk.js), their limbs moved by the GPU from where each is in their stride. MIT.

import * as THREE from 'three';
import { BONE, DYE, birds, ferries, figure, sitters, walkers } from './ground-folk.js';
import { NEAR_LIGHT, RING_LIGHT } from './ground-light.js';
import { LAMPLIGHT, onFloor } from './ground-land.js';
import { PLACE, manyGeometry, meshGeometry, putMany, share, stand } from './ground-mesh.js';
import { EDGE, along } from './ground-plan.js';
import { SHAPES } from './ground-street.js';

const f = (x) => { const t = Number(x).toFixed(6).replace(/0+$/, ''); return t.endsWith('.') ? `${t}0` : t; };

// The figure's pose, before it is put down. aSize: its scale, where it is in its stride (rad), its pace (0 stands, under 0
// sits), its own number.
const POSE = /* glsl */ `
  attribute float aBone;
  void turnAt(inout vec3 p, inout vec3 n, vec3 o, float a) {   // about the axis across the body, at o
    float c = cos(a), s = sin(a);
    p -= o;
    p = vec3(p.x * c + p.y * s, p.y * c - p.x * s, p.z) + o;
    n = vec3(n.x * c + n.y * s, n.y * c - n.x * s, n.z);
  }
  void pose(inout vec3 p, inout vec3 n, float phase, float pace) {
    int b = int(aBone + 0.5);
    float left = b == ${BONE.legL} || b == ${BONE.shinL} || b == ${BONE.armL} || b == ${BONE.foreL} ? 1.0 : 0.0, w = phase + left * 3.14159;
    if (pace < -0.5) {         // sitting: the thighs level, the shins down, the hands in the lap
      vec3 hip = vec3(0.0, 0.9, 0.0), knee = vec3(0.0, 0.5, 0.0);
      if (b == ${BONE.shinL} || b == ${BONE.shinR}) turnAt(p, n, knee, 1.5);
      if (b == ${BONE.legL} || b == ${BONE.legR} || b == ${BONE.shinL} || b == ${BONE.shinR}) turnAt(p, n, hip, -1.5);
      if (b == ${BONE.skirt} && p.y < 0.9) { float k = (0.9 - p.y) / 0.6; p = vec3(0.12 + k * 0.42 + p.x * 0.4, 0.9 - 0.02 - 0.1 * k * step(0.0, -p.x) + p.x * 0.35, p.z * 0.85); }
      if (b == ${BONE.foreL} || b == ${BONE.foreR}) turnAt(p, n, vec3(0.0, 1.13, 0.0), -1.3);
      if (b == ${BONE.armL} || b == ${BONE.armR} || b == ${BONE.foreL} || b == ${BONE.foreR}) turnAt(p, n, vec3(0.0, 1.4, 0.0), -0.35);
      if (b == ${BONE.head}) turnAt(p, n, vec3(0.0, 1.45, 0.0), 0.12 * sin(phase + 1.0));
      p.y -= 0.46;
      p.x -= 0.02;
      return;
    }
    float go = clamp(pace, 0.0, 1.6) / 1.4, swing = 0.52 * go;
    if (b == ${BONE.shinL} || b == ${BONE.shinR}) turnAt(p, n, vec3(0.0, 0.5, 0.0), (0.12 + 0.95 * max(0.0, sin(w + 1.05)) * step(0.0, 1.0)) * go);
    if (b == ${BONE.legL} || b == ${BONE.legR} || b == ${BONE.shinL} || b == ${BONE.shinR}) turnAt(p, n, vec3(0.0, 0.9, 0.0), -swing * sin(w) - 0.05 * go);
    if (b == ${BONE.foreL} || b == ${BONE.foreR}) turnAt(p, n, vec3(0.0, 1.13, 0.0), -(0.25 + 0.35 * go));
    if (b == ${BONE.armL} || b == ${BONE.armR} || b == ${BONE.foreL} || b == ${BONE.foreR}) turnAt(p, n, vec3(0.0, 1.4, 0.0), 0.62 * go * sin(w));
    if (b == ${BONE.skirt} && p.y < 0.92) {   // a skirt is pushed out before and behind by the legs in it, one to a side
      float k = (0.92 - p.y) / 0.62;
      p.x *= 1.0 + 1.25 * k * go * abs(sin(phase));
      p.x += k * 0.13 * go * sin(phase) * clamp(p.z * 9.0, -1.0, 1.0);
    }
    p.y += 0.022 * go * abs(cos(phase)) - 0.012 * go;
    p.x += (p.y - 0.9) * 0.05 * go;
  }
`;
const VERTEX = /* glsl */ `
  attribute vec4 aLook;
  attribute vec4 aTint;
  varying vec3 vPos;
  varying vec3 vN;
  varying vec4 vWear;          // which of their colours this is; their own number; the Sun's reach over the walls; how open
  varying vec2 vUv;
  ${RING_LIGHT}
  ${PLACE}
  ${POSE}
  void main() {
    vec3 p = position, n = normal;
    pose(p, n, aSize.y, aSize.z);
    float c = cos(aPut.w), s = sin(aPut.w), t = asin(clamp(aPut.x / 5000.0, -1.0, 1.0)), ct = cos(t), st = sin(t);
    p *= aSize.x;
    p = vec3(p.x * c - p.z * s, p.y, p.z * c + p.x * s);
    n = vec3(n.x * c - n.z * s, n.y, n.z * c + n.x * s);
    p = vec3(p.x * ct - p.y * st, p.x * st + p.y * ct, p.z) + aPut.xyz;
    n = vec3(n.x * ct - n.y * st, n.x * st + n.y * ct, n.z);
    vPos = (modelMatrix * vec4(p, 1.0)).xyz;
    vN = mat3(modelMatrix) * n;
    vUv = uv;
    vWear = vec4(floor(aTint.a * 10.2 + 0.5), aSize.w, sunReach(vPos, EDGE), aLook.y / 255.0);
    gl_Position = uMirror > 0.5 ? projectionMatrix * viewMatrix * vec4(mirrored(vPos), 1.0) : projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }
`;
const FRAGMENT = /* glsl */ `
  ${NEAR_LIGHT}
  ${LAMPLIGHT}
  varying vec3 vPos;
  varying vec3 vN;
  varying vec4 vWear;
  varying vec2 vUv;
  // the colours people wear here, washed and faded: linen, madder, woad, weld, walnut, moss, white, sea, heather; each its own shade
  vec3 dye(float k) {
    float own = fract(k * 7.7);
    k = fract(k) * 11.0;
    vec3 c = k < 2.0 ? vec3(0.44, 0.4, 0.33) : k < 3.0 ? vec3(0.3, 0.085, 0.06) : k < 4.5 ? vec3(0.06, 0.095, 0.16) : k < 5.3 ? vec3(0.33, 0.235, 0.085) : k < 6.6 ? vec3(0.125, 0.085, 0.06)
      : k < 7.7 ? vec3(0.1, 0.125, 0.07) : k < 9.0 ? vec3(0.53, 0.5, 0.45) : k < 10.0 ? vec3(0.085, 0.155, 0.165) : vec3(0.225, 0.14, 0.17);
    return mix(c, vec3(dot(c, vec3(0.3333))), 0.3 * own) * (0.75 + 0.5 * fract(own * 5.3));
  }
  void main() {
    vec3 n = normalize(gl_FrontFacing ? vN : -vN), v = normalize(uEye - vPos), up = upAt(vPos), albedo;
    float w = vWear.x, own = vWear.y, vis = vWear.z;
    if (w < 1.5) albedo = mix(vec3(0.52, 0.32, 0.22), vec3(0.075, 0.04, 0.025), pow(fract(own * 5.7), 1.3));
    else if (w < 2.5) albedo = dye(own * 13.0);
    else if (w < 3.5) albedo = dye(own * 29.0 + 0.4) * 0.62;
    else if (w < 4.5) albedo = mix(vec3(0.02, 0.014, 0.01), vec3(0.3, 0.19, 0.09), pow(fract(own * 11.3), 2.5));
    else albedo = vec3(0.05, 0.035, 0.025);
    if (w > 1.5 && w < 3.5) {   // cloth hangs in folds, darker in them, and shows its weave close to
      float fold = vnoise(vec2(vUv.x * 26.0 + own * 40.0, vUv.y * 3.5)) * 0.65 + vnoise(vec2(vUv.x * 60.0, vUv.y * 9.0 + own * 20.0)) * 0.35;
      albedo *= 0.62 + 0.62 * fold;
    } else if (w < 1.5) albedo = mix(albedo, albedo * vec3(1.12, 0.82, 0.78), 0.5 * vnoise(vUv * 30.0));
    float sn = max(dot(n, uSun), 0.0), sun = vis > 0.001 && sn > 0.0 ? vis * nearSun(vPos, n) : 0.0;
    vec3 light = uSunLight * sn * sun + nearFill(vPos, n, vWear.w) + uGlow * dusk(vis, dot(up, uSun)) * 1.25 * (lampAt(vPos, n) + 0.03);
    vec4 air = nearAir(vPos, vis);
    gl_FragColor = vec4(albedo * light * air.a + air.rgb, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

// The dark where feet meet the ground, whatever the light: a soft patch under each person
const FEET = /* glsl */ `
  attribute vec4 aPut;
  attribute vec4 aSize;
  varying vec2 vQ;
  void main() {
    float c = cos(aPut.w), s = sin(aPut.w), t = asin(clamp(aPut.x / 5000.0, -1.0, 1.0));
    vec2 q = position.xz * vec2(0.42 + 0.16 * clamp(aSize.z, 0.0, 1.6), 0.3) * aSize.x * step(-0.5, aSize.z);
    vQ = position.xz;
    q = vec2(q.x * c - q.y * s, q.y * c + q.x * s);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(vec3(q.x, q.x * t + 0.02, q.y) + aPut.xyz, 1.0);
  }
`;
const FEET_FRAGMENT = 'varying vec2 vQ; void main() { float d = max(1.0 - dot(vQ, vQ), 0.0); gl_FragColor = vec4(0.0, 0.0, 0.0, 0.5 * d * d); }';

// A bird: two triangles a wing and a body, its wings beaten by its own clock (aSize.y)
const BIRD = /* glsl */ `
  varying vec3 vPos;
  varying float vVis;
  ${RING_LIGHT}
  ${PLACE}
  void main() {
    vec3 p = position;
    float beat = sin(aSize.y), a = abs(p.z);
    p.y += a * a * 1.2 * beat + a * 0.25;
    p.x -= a * 0.25 * (0.6 + 0.4 * beat);

    float c = cos(aPut.w), s = sin(aPut.w), lean = aSize.z;
    p = vec3(p.x, p.y + p.z * lean, p.z) * aSize.x;
    p = vec3(p.x * c - p.z * s, p.y, p.z * c + p.x * s) + aPut.xyz;
    vPos = (modelMatrix * vec4(p, 1.0)).xyz;
    vVis = sunReach(vPos, EDGE);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }
`;
const BIRD_FRAGMENT = /* glsl */ `
  ${RING_LIGHT}
  varying vec3 vPos;
  varying float vVis;
  void main() {
    vec3 up = upAt(vPos);
    gl_FragColor = vec4(vec3(0.55, 0.54, 0.5) * (uSunLight * vVis * (0.35 + 0.65 * max(dot(up, uSun), 0.0)) + fillLight(vPos, up) * 1.5), 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export class NearLife {
  constructor(parent, casters, uniforms, mats, q, defines) {
    Object.assign(this, { parent, casters, q, seats: [] });
    this.material = new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, defines: { ...defines, MANY: 1 }, uniforms: { ...uniforms }, side: THREE.DoubleSide });
    this.cast = new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: 'void main() { gl_FragColor = vec4(1.0); }', defines: { MANY: 1 }, uniforms: { ...uniforms, uMirror: { value: 0 } }, side: THREE.DoubleSide, colorWrite: false });
    this.figures = [0, 1, 2].map((kind) => {
      const { kit, bones } = figure(kind, q.folkFine), one = meshGeometry(kit);
      one.setAttribute('aBone', new THREE.Float32BufferAttribute(bones, 1));
      const m = stand(parent, casters, manyGeometry(one, q.folk), this.material, this.cast);
      m.name = 'near.folk';
      return m;
    });
    const flat_ = new THREE.BufferGeometry();
    flat_.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, -1, -1, 0, 1, 1, 0, 1, 1, 0, -1], 3));
    flat_.setIndex([0, 1, 2, 0, 2, 3]);
    this.feetMaterial = new THREE.ShaderMaterial({ vertexShader: FEET, fragmentShader: FEET_FRAGMENT, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 });
    this.feet = stand(parent, null, manyGeometry(flat_, 3 * q.folk + 1), this.feetMaterial);
    this.feet.name = 'near.feet';
    // the walker's own shadow, and nothing else of them: a figure among the casters alone
    this.self = new THREE.Mesh(this.selfGeometry(), this.cast);
    casters.add(this.self);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([0.16, 0, 0, -0.14, 0, 0.03, -0.14, 0, -0.03, 0.05, 0, 0.02, 0, 0, 0.45, -0.09, 0, 0.02, 0.05, 0, -0.02, -0.09, 0, -0.02, 0, 0, -0.45], 3));
    g.setIndex([0, 1, 2, 3, 4, 5, 6, 7, 8]);
    this.birdMaterial = new THREE.ShaderMaterial({ vertexShader: BIRD, fragmentShader: BIRD_FRAGMENT, defines: { ...defines, MANY: 1 }, uniforms: { ...uniforms }, side: THREE.DoubleSide });
    this.birds = stand(parent, null, manyGeometry(g, 160), this.birdMaterial);
    this.birds.name = 'near.birds';
    this.boats = stand(parent, casters, manyGeometry(SHAPES.barge(), 8), mats.many, mats.castMany);
    this.boats.name = 'near.ferries';
    for (const m of [...this.figures, this.self, this.feet, this.birds, this.boats]) { m.frustumCulled = false; m.matrixAutoUpdate = false; if (m.userData.twin) m.userData.twin.frustumCulled = false; }
  }
  selfGeometry() { const { kit, bones } = figure(0), one = meshGeometry(kit); one.setAttribute('aBone', new THREE.Float32BufferAttribute(bones, 1)); return manyGeometry(one, 1); }

  // Those who sit are asked after only when the things about are
  settle(things) { this.seats = things && things.furniture ? sitters(things.furniture) : []; }

  // Everyone where they are at t; frame: the one about (s, c); me: { s, c, h, turn, speed, step }: the walker
  move(place, frame, s, c, t, me) {
    const p = [0, 0, 0], lists = [[], [], []], put = (w) => { const y = Math.max(0, place.groundAt(w.s, w.c)); onFloor(w.s, w.c, y, s, c, p); lists[w.kind].push([p[0], p[1], p[2], w.turn, w.scale, w.phase % 6.28319, w.pace, w.own]); };
    for (const w of walkers(place, s, c, this.q.folkFar, t, this.q.folk)) if (!bridgeAt(place, w)) put(w);
    for (const w of this.seats) if (Math.abs(along(w.s, s)) < this.q.folkFar && Math.abs(w.c - c) < this.q.folkFar) put(w);
    onFloor(me.s, me.c, me.h, s, c, p);
    for (const list of lists) { for (const q of list) q.d = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) - 2; list.sort((a, b) => a.d - b.d); }
    this.figures.forEach((m, i) => { m.visible = putMany(m.geometry, lists[i]) > 0; m.userData.d = lists[i].map((q) => q.d); this.frame(m, frame); });
    putMany(this.self.geometry, [[p[0], p[1], p[2], me.turn, 1.06, me.step, me.speed, 0.3]]);
    this.frame(this.self, frame);
    putMany(this.feet.geometry, [[p[0], p[1], p[2], me.turn, 1.06, 0, me.speed, 0], ...lists.flat()]);
    this.frame(this.feet, frame);
    const flock = birds(s, c, this.q.folkFar * 1.6, t).map((b) => { onFloor(b.s, b.c, b.h, s, c, p); return [p[0], p[1], p[2], b.turn, 1, b.phase, b.bank, 0]; });
    this.birds.visible = putMany(this.birds.geometry, flock) > 0;
    this.frame(this.birds, frame);
    const plying = ferries(place, s, this.q.folkFar * 1.4, t).map((b) => { onFloor(b.s, b.c, b.h + 0.015 * Math.sin(t * 1.1 + b.own * 9), s, c, p); return [p[0], p[1], p[2], b.turn, 1, 1, 1, b.own]; });
    this.boats.visible = putMany(this.boats.geometry, plying) > 0;
    this.frame(this.boats, frame);
  }
  share(to) { for (const m of this.figures) share(m, to); }   // of the people, those within `to` m, or all of them (0)
  frame(m, frame) { m.matrix.copy(frame); m.matrixWorldNeedsUpdate = true; const twin = m.userData.twin; if (twin) { twin.matrix.copy(frame); twin.matrixWorldNeedsUpdate = true; twin.visible = m.visible; } }

  dispose() {
    for (const m of [...this.figures, this.feet, this.birds, this.boats]) { this.parent.remove(m); if (m.userData.twin) this.casters.remove(m.userData.twin); m.geometry.dispose(); }
    this.casters.remove(this.self);
    this.self.geometry.dispose();
    for (const m of [this.material, this.cast, this.feetMaterial, this.birdMaterial]) m.dispose();
  }
}
// Over the water there is only a bridge to be on: whoever is out over it, and not on one, is left out
function bridgeAt(place, w) { return place.wetAt(w.s, w.c) > -0.3 && !(w.on = false); }
export { DYE, f };
