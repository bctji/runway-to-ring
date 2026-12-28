// The Range on the page (core/orbit_range.h, handoff/MOUNTAINS.md): made when one comes within sight of it, drawn from the core's own ground, and
// the eye kept out of that ground. ?scene=range starts in the mouth of its valley. MIT.

import * as THREE from 'three';
import { RANGE, RangeLand, heldBy, mapFrom } from './range-land.js';
import { RangeView, SEEN, SPLIT } from './range-view.js';
import { sky } from './sky.js';

const SIGHT = 420000;            // m from its middle: nearer than this it is drawn
const READY = 650000;            // and nearer than this it is made, bit by bit between the frames, a few milliseconds of each
const A_FRAME = 3;               // ms
const OFF_GROUND = 3.5;          // m: the eye is kept so far over it
const START_AT = 11;             // orbit_scene.h, OC_SCENE_RANGE

const turn = new THREE.Matrix4();
const ahead = new THREE.Vector3();
let ctx = null, map = null, land = null, view = null, failed = '', lifted = 0, maker = null;

// The land and its view, made bit by bit; or, at another tier than it was made for, the view afresh.
function* making() {
  if (!land) land = yield* RangeLand.make(ctx.core);
  const made = yield* RangeView.make(land, ctx.earth.uniforms, ctx.quality.name);
  view = made;
  ctx.near.add(view.close);
  ctx.far.add(view.mask);
  ctx.camera.layers.enable(SEEN);
  ctx.warmer?.watch(view.far, ctx.camera);   // a scene of its own, drawn by under(): its shader is asked for ahead too (warm.js)
  ctx.warmer?.also(view.asides());           // and so are those of the passes into its own maps
}
// So many milliseconds more of that; all of it, for who has to stand there now. True once it is done.
function make(ms = Infinity) {
  if (failed) return false;
  if (view && view.quality !== ctx.quality.name && !maker) { view.dispose(); view = null; }
  if (view) return true;
  const began = performance.now();
  try {
    maker = maker || making();
    do if (maker.next().done) { maker = null; return true; } while (performance.now() - began < ms);
  } catch (e) { maker = null; failed = `The mountains cannot be drawn: ${e.message || e}`; }
  return false;
}

// Down among the mountains nothing is seen of the globe but the sky and the plain in the distance: there it is worked out at under half the size each way, which
// looks the same (web/test/earth-half.test.mjs), and what that saves the mountains spend. Not at the tiers that have it to spare.
const EASE = 0.4;
let globe = null;   // the size it had, and at which tier
function easier(c, among) {
  const tier = c.quality.name;
  if (globe && globe.tier !== tier) globe = null;   // another tier has set its own since
  if (among && tier === 'medium' && c.earth.resolution > EASE) { globe = { tier, was: c.earth.resolution }; c.earth.setResolution(EASE); }
  if (!among && globe) { if (c.earth.resolution === EASE) c.earth.setResolution(globe.was); globe = null; }
}

// Whether an eye at a place has the Sun: the way to it followed over the coarse table.
function inSun(c, eye) {
  const s = c.earth.uniforms.uSun.value.toArray(), way = (v) => { const t = c.frames.three(v); return t[0] * s[0] + t[1] * s[1] + t[2] * s[2]; }, d = [way(map.E), way(map.N), way(map.U)];
  let clear = 1;
  for (let r = 120; r < 26000 && clear > 0; r *= 1.22) clear = Math.min(clear, Math.max(0, 0.5 + (eye[2] + d[2] * r - land.rough(eye[0] + d[0] * r, eye[1] + d[1] * r)) / (60 + 0.02 * r)));
  return clear;
}
// An eye down between walls opens: by how much of the sky the ground hides from it, along sixteen ways, less one way and the other smoothly as it goes.
let opened = 1;
function adapt(c, eye) {
  let shut = 0;
  for (let k = 0; k < 16; k++) {
    const a = (k * Math.PI) / 8, dx = Math.cos(a), dy = Math.sin(a);
    let up = 0;
    for (let r = 90; r < 3200; r *= 1.55) up = Math.max(up, (land.rough(eye[0] + dx * r, eye[1] + dy * r) - eye[2]) / r);
    shut += up / Math.hypot(1, up) / 16;
  }
  // and in an open valley that lies in a mountain's shadow, flown along into the light: the eye opens for the ground it looks at, a quarter of a kilometre to
  // two and a half ahead, where that has no Sun (the village at the lake's head was all but black against the afternoon)
  const f = c.camera.getWorldDirection(ahead).toArray(), along = (v) => { const t = c.frames.three(v); return t[0] * f[0] + t[1] * f[1] + t[2] * f[2]; }, fx = along(map.E), fy = along(map.N), flat = Math.hypot(fx, fy) || 1;
  let shade = 0;
  for (const r of [250, 600, 1200, 2400]) { const x = eye[0] + (fx / flat) * r, y = eye[1] + (fy / flat) * r; shade += (1 - inSun(c, [x, y, land.rough(x, y) + 20])) / 4; }
  const want = Math.max(1 + 1.15 * Math.min(1, Math.max(0, (shut - 0.24) / 0.44)) + (0.25 + 0.55 * Math.min(1, Math.max(0, (shut - 0.2) / 0.3))) * (1 - inSun(c, eye)), 1 + 1.2 * shade);
  opened = c.state.cut || c.range.look ? want : opened + (want - opened) * (1 - Math.exp(-c.dt / 1.6));
  c.earth.adapt = opened;
}

/** The ground's height under a point of the site frame, m over the sphere: the core's own; nought where there is only the plain. */
export function groundUnder(p) {
  if (!map) return 0;
  const [x, y, , up] = map.of(p);
  if (!up || x * x + y * y > RANGE.out ** 2) return 0;
  const r = Math.hypot(p[0], p[1], p[2] + 6371000), { east, north, up: u } = ctx.siteEcef;
  const q = [0, 1, 2].map((i) => (east[i] * p[0] + north[i] * p[1] + u[i] * (p[2] + 6371000)) / r);
  return ctx.core.m._oc_range_height((Math.asin(q[2]) * 180) / Math.PI, (Math.atan2(q[1], q[0]) * 180) / Math.PI);
}

export const range = {
  init(c) {
    ctx = c;
    map = mapFrom(ctx.START.lat, ctx.START.lon);
    ctx.siteEcef = ctx.frames.siteAxes(ctx.START.lat, ctx.START.lon);
    ctx.groundUnder = groundUnder;
    ctx.range = { map, among: false, wanted: false, get land() { make(); return land; }, get view() { return view; }, enter };   // among: a pilot flies low between them; wanted: somebody is about to go there, so have it made meanwhile
    // asked for by the address, and nobody has gone there yet
    const s = ctx.s;
    if (new URLSearchParams(location.search).get('scene') === 'range' && Math.hypot(...map.of([s.siteE, s.siteN, s.siteU]).slice(0, 2)) > RANGE.half) enter();
  },

  // the eye over the ground, however the drag or the hill behind swings it
  pose(c, base, { up }) {
    if (c.range.look) {   // the eye put somewhere on the map, for pictures: [x, y, h] and what it looks at, h over the sphere, or over the ground with `over`
      const { from, at, fov } = c.range.look, place = ([x, y, h, over]) => map.at(x, y, h + (over ? groundUnder(map.at(x, y, 0)) : 0)), e = place(from);
      return { eye: e, target: place(at), up: c.frames.unit(c.frames.add(e, [0, 0, 6371000])), fov: fov || 60 };
    }
    const eye = base.eye, [x, y, h, there] = map.of(eye);
    if (!there || x * x + y * y > RANGE.out ** 2) { lifted = 0; return null; }
    const lacks = groundUnder(eye) + OFF_GROUND - h;
    lifted = Math.max(lacks, lifted * Math.exp(-c.dt * 1.5));   // up at once, and gently down again
    if (lifted < 0.01) { lifted = 0; return null; }
    return { ...base, eye: eye.map((v, i) => v + up[i] * lifted) };
  },

  update(c) {
    const eye = map.of(c.cam), off = Math.hypot(eye[0], eye[1], eye[2]), at = map.of(c.P);
    c.earth.adapt = 1;
    c.range.among = at[3] && Math.hypot(at[0], at[1]) < RANGE.half * 1.3 && at[2] < 9000 && Math.round(c.s.auto) === c.AUTO.off;
    if (off < SIGHT) make();
    else if (off < READY || c.range.wanted) make(A_FRAME);
    if (!view) return;
    const on = eye[3] && off < SIGHT;
    view.on = on;
    view.close.visible = view.under.visible = view.mask.visible = on;
    easier(c, on && eye[2] < 9000 && off < 60000);
    if (!on) return;
    adapt(c, eye);
    const first = !view.count.made, u = view.shared, craft = c.craft.group;
    u.uClock.value = c.s.t % 3600;
    view.fill(c.renderer, eye, first ? 90 : 3);   // the first time, enough to stand on
    view.update(eye, map, c.camera);
    view.lit = first;
    u.uPlan.value = c.craft.contact.material.uniforms.uPlan.value;
    u.uCraftOn.value = u.uPlan.value && at[2] < 9000 ? 1 : 0;
    u.uCraftAt.value.copy(craft.position);
    // the mountains' shadow falls on the craft as on all else (main.js sets the light afresh each frame)
    // and what the eye has opened by for shaded ground ahead (adapt), a craft out in the Sun is not given: a camera that held its white wing would have
    // left the village black, one that opened for the village burnt the wing out; an eye does both at once, each part of it for what it looks at
    if (at[3] && Math.hypot(at[0], at[1]) < RANGE.half * 1.5 && at[2] < 9000) {
      const lit = inSun(c, at), held = heldBy(opened, lit);
      for (const L of c.near.children) { if (L.isDirectionalLight) L.intensity *= (0.03 + 0.97 * lit) * held; else if (L.isHemisphereLight) L.intensity *= 0.5 + 0.5 * held; }
    }
    u.uCraftAxes.value.setFromMatrix4(turn.makeRotationFromQuaternion(craft.quaternion));
  },

  // between the globe and the near things: all of it that is further off than SPLIT, with depths of its own
  under(c) {
    if (!view || !view.on) return;
    const sun = c.earth.uniforms.uSun.value.toArray(), way = (v) => { const t = c.frames.three(v); return t[0] * sun[0] + t[1] * sun[1] + t[2] * sun[2]; };
    view.light.update(c.renderer, [way(map.E), way(map.N), way(map.U)], view.lit);
    for (const k of ['uShade', 'uOpen']) view.shared[k].value = view.light.reads[k].value;
    view.relief.update(c.renderer, map.of(c.cam), view.lit ? 99 : 1);
    if (!view.far.children.some((m) => m.geometry && m.geometry.instanceCount) && !view.under.userData.also.some((m) => m.geometry.instanceCount)) return;
    const cam = c.camera, was = [cam.near, cam.far];
    c.renderer.clearDepth();
    cam.near = SPLIT * 0.95;
    cam.far = 6e5;
    cam.updateProjectionMatrix();
    c.renderer.render(view.far, cam);
    [cam.near, cam.far] = was;
    cam.updateProjectionMatrix();
  },

  // Made while nobody waits for it, a step a frame (features.js, ahead), wherever the craft is: so that who starts there next finds its shaders made.
  ahead() { return view || failed || maker ? null : (function* () { while (!make(A_FRAME) && !failed) yield; })(); },
  // the passes into its own maps, which the first picture there waits for with its own
  asides() { return view ? view.asides() : []; },

  status() { return failed ? { line: failed, hint: '' } : null; },
};

// The start point, for the address (?scene=range) and whoever else asks: as any start is taken, the flight and the eye afresh.
function enter() {
  if (ctx.core.m._oc_scene(START_AT) !== 1) return false;
  ctx.core.enableSurface17?.();
  sky.begin(ctx, 'range');
  const s = ctx.core.read(), hands = ctx.input.hands;
  Object.assign(hands, { throttle: s.throttle, gear: false, brake: 0, pitch: 0, roll: 0, yaw: 0 });
  Object.assign(ctx.state, { warp: 1, skipping: false, debt: 0, view: 0, heading: null, cut: true });
  Object.assign(ctx.input.look, { az: 0, el: 0.2, dist: 70 });
  return true;
}
