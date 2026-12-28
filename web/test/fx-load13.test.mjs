// Physical sightlines, real pilot input and CPU-side scene state. The
// browser still has to verify the two shaded eye buffers. MIT.

import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import test from 'node:test';
import * as THREE from 'three';
import { AUTO, START } from '../src/core.js';
import { Craft } from '../src/craft.js';
import { sub3, moved, dot3, cross3 } from '../src/craft-mesh.js';
import { buildCraft, ZONE } from '../src/craft-parts.js';
import { EYE, BONE, poseAll } from '../src/craft-shape.js';
import { direction, lowAt, weatherAt } from '../src/earth-below.js';
import { CLOUD_COVER_GLSL, CLOUD_GLSL } from '../src/earth-cloud.js';
import { GRAIN_TURN_GLSL } from '../src/earth-ground.js';
import { noiseBlocks } from '../src/earth-noise.js';
import { townsAt } from '../src/earth-town.js';
import { LAYERS, paintWeather } from '../src/earth-weather.js';
import { add, bodyAxes, dot, latLonOf, length, RE, scale, sub, three, unit } from '../src/frames.js';
import { fx } from '../src/fx.js';
import { load13, station13 } from '../src/fx-load13.js';
import { SAMPLES13 } from '../src/fx-load13-wake.js';
import { humidity, leeMist, transonic } from '../src/fx-math.js';
import { alongCraft, atCraft } from '../src/fx-now.js';
import { SETTINGS } from '../src/quality.js';
import { SCENE } from '../src/scenes-cards.js';
import { built, start, vessel } from './city-guard-flight.mjs';

const rad = Math.PI / 180;
const close = (a, b, tol = 1e-5) => assert(Math.abs(a - b) <= tol, a + ' vs ' + b);
const coreAvailable = { skip: !existsSync(built) && 'build the browser simulation first' };

test('only loaded wet wings form the new cloud, with a distinct load signal for sound', () => {
  const air = { T: 268.65, p: 70108, damp: humidity(3000) };
  const speed = { q: 18900, p: air.p, rho: 0.91, v: 204 };
  const state = { t: 9901.6, alpha: 16.9, mass: 45100, g: 5.9, mach: 0.62 };
  const read = (override = {}, wind = speed, weather = air, ring = false) => {
    const s = { ...state, ...override };
    const mist = leeMist(s.alpha, wind.q, weather, null, s.mach);
    return load13(s, wind, weather, mist, transonic(s.mach), ring);
  };
  const pull = read();
  assert(pull.cloud > 0.8 && pull.vortex > 0.8 && pull.blend === 1);
  close(pull.strength, 1);
  close(read({ t: state.t + 16 }).phase, pull.phase);
  assert.deepEqual(read({ roll: 85 }), pull, 'bank by itself is irrelevant');
  const dry = read({}, speed, { ...air, damp: 0 });
  assert.equal(dry.strength, pull.strength);
  assert.deepEqual([dry.cloud, dry.vortex, dry.thread], [0, 0, 0]);
  for (const override of [{ g: 1, roll: 82 }, { alpha: 0 }, { onGround: 1 }, { crashed: 1 }]) {
    assert.equal(read(override).strength, 0);
    assert.equal(read(override).cloud, 0);
    assert.equal(read(override).vortex, 0);
  }
  for (const override of [{ p: 0 }, { q: 0 }, { rho: 0 }, { v: 0 }, { q: NaN }]) {
    const none = read({}, { ...speed, ...override });
    assert.deepEqual([none.air, none.g, none.strength, none.cloud, none.vortex], [false, 0, 0, 0, 0]);
  }
  assert.equal(read({ mach: 1 }).blend, 0, 'the shock-front volume takes over');
  assert.equal(read({ alpha: 54 }).cloud, 0, 'the separated wake takes over');
  assert.equal(read({ g: 8, alpha: -15 }).cloud, 0, 'no positive-lift cloud on the wrong face');
  assert(read({ g: 0 }, speed, air, true).strength > 0.9, 'the Ring uses lift in its own air');
});

// Nearest visible face in the actual posed triangles, including the cabin
// lining and crew. A test using only a convenient box around the craft
// would miss the rear seats and the deep rim of the side lights.
function sightLines(detail, state = { aboard: 1, gear: 0 }) {
  const { craft, glass } = buildCraft(detail, true), pose = poseAll(state);
  const faces = [];
  for (const shape of [craft, glass]) {
    const p = Array.from({ length: shape.corners }, (_, k) => moved(pose[shape.bone[k]], shape.at(k)));
    for (let n = 0; n < shape.idx.length; n += 3) {
      const i = shape.idx[n], a = p[i], b = p[shape.idx[n + 1]], c = p[shape.idx[n + 2]];
      faces.push([a, sub3(b, a), sub3(c, a), shape === glass ? 'glass' : shape.tone[i * 4 + 3]]);
    }
  }
  return (eye, target) => {
    const d = sub3(target, eye);
    let pane = Infinity, nearest = Infinity, zone = null;
    for (const [p, e1, e2, kind] of faces) {
      const h = cross3(d, e2), determinant = dot3(e1, h);
      if (Math.abs(determinant) < 1e-10 || (determinant < 0 && kind !== 'glass')) continue;
      const from = sub3(eye, p), u = dot3(from, h) / determinant;
      if (u < 0 || u > 1) continue;
      const r = cross3(from, e1), v = dot3(d, r) / determinant, t = dot3(e2, r) / determinant;
      if (v < 0 || u + v > 1 || t <= 0) continue;
      if (kind === 'glass') pane = Math.min(t, pane);
      else if (t < nearest) { nearest = t; zone = kind; }
    }
    return { pane, nearest, zone };
  };
}

function pupil(side, eye, lean = 0) {
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-6 * rad, -side * 153 * rad, 0, 'YXZ'));
  const delta = new THREE.Vector3(eye * 0.033, 0, 0).applyQuaternion(q);
  return [EYE[0] - delta.z, EYE[1] + delta.y + lean * 0.25, side * lean + delta.x];
}

test('both pupils see the actual wing, mist and trailing water through glass over either shoulder', () => {
  for (const detail of [1, 2]) {
    const ray = sightLines(detail);
    for (const side of [-1, 1]) for (const eye of [-1, 1]) for (const lean of [0, 0.18]) {
      const from = pupil(side, eye, lean);
      const wing = ray(from, [-12.3, -0.60, side * 8.15]);
      assert(wing.pane < wing.nearest && wing.nearest > 0.8 && wing.nearest < 1);
      assert.equal(wing.zone, ZONE.skin);
      for (const [x, y, z] of [[7, 0, 2.2], [5, -0.4, 2.7], [0, 0.5, 3.4], [-18.6, 0.44, 9], [-38, 8, 9], [-60, 12, 10], [0, 5, 0.3]]) {
        const line = ray(from, [x, y, side * z]);
        assert(line.pane < 1 && line.nearest > 1, JSON.stringify({ detail, side, eye, lean, x, line }));
      }
      const blocked = ray(from, [-40, 0, 0]);
      assert(blocked.nearest < blocked.pane && blocked.nearest < 0.1 && blocked.zone === ZONE.cabin);
    }
  }
});

function scene(core) {
  const quality = { ...SETTINGS.low, craft: { ...SETTINGS.low.craft, detail: 1 } };
  const craft = new Craft(quality), effects = { ...fx }, s = core.s;
  const ctx = {
    core, s, craft, quality, AUTO, VIEWS: ['chase', 'cockpit'], state: { view: 1, warp: 1 },
    input: { hands: { pitch: 0, roll: 0, yaw: 0, throttle: 1, tx: 0, ty: 0, tz: 0, gear: false, brake: 0 } },
    renderer: { toneMappingExposure: 1.4, domElement: { width: 960, height: 600 } },
    camera: new THREE.PerspectiveCamera(89, 1, 0.055, 300000), earth: { uniforms: {} },
    near: new THREE.Scene(), ring: { spin: new THREE.Group() }, pipeline: { bend: new THREE.Scene() },
    ready: () => true, xr: { active: true }, windshield: { mode: null }, dt: 0.02,
  };
  ctx.near.add(craft.group, new THREE.DirectionalLight(0xffffff, 3), new THREE.HemisphereLight());
  effects.init(ctx);
  const draw = (view = 1) => {
    ctx.state.view = view;
    ctx.P = [s.siteE, s.siteN, s.siteU];
    ctx.alt = s.alt;
    ctx.up = unit([s.siteE, s.siteN, s.siteU + RE]);
    ctx.axes = bodyAxes([s.qw, s.qx, s.qy, s.qz]);
    ctx.sunSite = [s.sunE, s.sunN, s.sunU];
    ctx.cam = atCraft(ctx.P, ctx.axes, view ? EYE : [-52, 12, 0]);
    ctx.rel = (p) => three(sub(p, ctx.cam));
    craft.update(ctx.rel(ctx.P), three(ctx.axes.fwd), three(scale(ctx.axes.down, -1)), three(ctx.axes.right), s, s.t);
    craft.group.visible = !view;
    const q = ctx.camera.quaternion.clone(), hash = core.hash();
    effects.update(ctx);
    assert.equal(core.hash(), hash, 'presentation changed the physical state');
    if (ctx.xr.active) assert(q.equals(ctx.camera.quaternion), 'the effect turned a tracked eye');
  };
  const step = (k, view = 1) => {
    Object.assign(ctx.input.hands, { roll: k <= 20 ? 1 : 0, pitch: k > 20 ? 1 : 0 });
    core.controls(ctx.input.hands);
    core.step(1);
    draw(view);
  };
  return { ctx, craft, effects, draw, step, dispose: () => { effects.clear(); craft.dispose(); } };
}

test('unmodified Dallas controls load all four 3D streams, hold them on pause, clear them on a seek', coreAvailable, async (t) => {
  const core = await vessel();
  start(core, SCENE.aerobatics);
  const rig = scene(core);
  t.after(rig.dispose);
  const { ctx, craft, effects, step, draw } = rig;
  draw();
  assert(!effects.parts.mist.mesh.visible && !effects.parts.wake13.mesh.visible);
  for (let k = 1; k <= 80; k++) step(k);
  const { mist, wake13: wake } = effects.parts;
  const s = core.s, load = effects.load13;
  t.diagnostic(JSON.stringify({ t: s.t, bank: s.roll, indicatedG: s.g, attack: s.alpha, ...load, segments: wake.count }));
  assert(s.roll > 57 && s.roll < 63 && s.g > 5.7 && s.alpha > 15 && s.alpha < 19);
  assert(load.strength > 0.95 && load.blend === 1 && load.cloud > 0.8 && load.vortex > 0.8);
  assert(mist.mesh.visible && wake.mesh.visible && effects.eyeDepth);
  assert.deepEqual(mist.uniforms.uLoad13.value.toArray(), [load.cloud, load.vortex, load.phase, 1]);
  assert(wake.mesh.geometry.isInstancedBufferGeometry && wake.count > 40 && wake.count <= 4 * SAMPLES13);
  assert.equal(wake.mesh.geometry.instanceCount, wake.count);
  for (const key of ['uCraftOn', 'uOrigin', 'uPicture', 'uCraftRange', 'uCraftDepth', 'uClear']) {
    assert.equal(mist.uniforms[key], effects.depth.uniforms[key]);
    assert.equal(wake.uniforms[key], effects.depth.uniforms[key]);
  }
  for (const c of wake.channels) assert(c.array.every(Number.isFinite));
  function sources() {
    const found = new Set();
    for (let i = 0; i < wake.count; i++) {
      const id = wake.vane.getW(i);
      if (found.has(id)) continue;
      found.add(id);
      const p = new THREE.Vector3().fromBufferAttribute(wake.fresh, i);
      const point = station13(Math.sign(id), Math.abs(id) === 1);
      const hinge = id < 0 ? BONE.elevonOutL : BONE.elevonOutR;
      const q = new THREE.Vector3(...(Math.abs(id) === 1 ? moved(poseAll(craft.state)[hinge], point) : point));
      close(p.distanceTo(craft.group.localToWorld(q)), 0);
    }
    assert.deepEqual([...found].sort(), [-1, -2, 1, 2]);
  }
  sources();
  const ray = sightLines(1, craft.state);
  for (const side of [-1, 1]) {
    const seen = [0, 0];
    for (let i = 0; i < wake.count; i++) {
      if (wake.vane.getW(i) !== side || wake.old.getW(i) > 0.24) continue;
      const actual = craft.group.worldToLocal(new THREE.Vector3().fromBufferAttribute(wake.old, i));
      for (const eye of [-1, 1]) {
        const line = ray(pupil(side, eye), actual.toArray());
        if (line.pane < 1 && line.nearest > 1) seen[eye < 0 ? 0 : 1]++;
      }
    }
    t.diagnostic('Stream over ' + (side < 0 ? 'port' : 'starboard') + ' shoulder, unobstructed samples by eye ' + seen.join(', '));
    assert(seen.every((count) => count > 2), 'the actual flight left no visible trail through the canopy');
  }
  const held = wake.channels.map((a) => a.array.slice()), history = structuredClone(effects.tips[1].points);
  draw();
  assert.deepEqual(wake.channels.map((a) => a.array), held);
  assert.deepEqual(effects.tips[1].points, history);
  assert.deepEqual(effects.load13, load);
  draw(0);
  sources();
  assert.equal(mist.uniforms.uClear.value, 0);
  assert.equal(craft.state.aboard, 0);
  assert.deepEqual(effects.tips[1].points, history, 'the camera moved a shed point');
  ctx.xr.escape = { active: true };
  draw(0);
  assert.equal(craft.state.aboard, 1);
  assert.equal(craft.glass.visible, false, 'the canopy leaves with the escape');
  assert(wake.mesh.visible && mist.mesh.visible, 'the abandoned aircraft still carries the load');
  assert(craft.skeleton.boneMatrices.slice(BONE.pilot * 16, BONE.pilot * 16 + 12).every((x) => x === 0));
  ctx.xr.review = { active: true };
  draw(0);
  assert.equal(craft.state.aboard, 0, 'live separation leaked into review');
  assert.equal(craft.glass.visible, true, 'review did not restore the canopy');
  ctx.xr.review.active = false;
  ctx.cinema = { playing: {} };
  draw(0);
  assert.equal(craft.glass.visible, true, 'desktop replay inherits the ejection');
  assert.equal(craft.state.aboard, 0);
  ctx.cinema.playing = null;
  ctx.xr.escape.active = ctx.xr.review.active = false;
  ctx.xr.active = false;
  ctx.windshield.mode = 'hud';
  draw();
  assert(!mist.mesh.visible && !wake.mesh.visible && !effects.eyeDepth);
  ctx.xr.active = true;
  draw();
  assert(mist.mesh.visible && wake.mesh.visible && effects.eyeDepth);
  assert.equal(mist.uniforms.uClear.value, 2.6);
  const tipPath = effects.tips[1].points;
  const old = tipPath.find((x) => s.t - x.t > 0.65);
  assert(old);
  const previous = [...old.p];
  // A real turn leaves a curve behind the plane, rather than a rigid
  // streamer translated and rotated with today's wing.
  const chord = sub(old.p, tipPath[0].p), mid = sub(tipPath[Math.floor(tipPath.indexOf(old) / 2)].p, tipPath[0].p);
  assert(Math.hypot(...cross3(chord, mid)) / Math.hypot(...chord) > 1, 'shed points followed a straight line');
  step(81);
  assert.deepEqual(effects.tips[1].points.find((x) => x.t === old.t).p, previous);
  Object.assign(ctx.input.hands, { pitch: 0, roll: 0, throttle: 0.12 });
  let lingering = 0;
  for (let k = 0; k < 150; k++) {
    // Roll out and unload. A neutral stick in a 60° bank can still hold 2 g.
    ctx.input.hands.roll = k < 20 ? -1 : 0;
    ctx.input.hands.pitch = k < 27 ? -0.38 : 0;
    core.controls(ctx.input.hands);
    core.step(1);
    draw();
    if (effects.load13.cloud < 0.005 && wake.mesh.visible) lingering++;
  }
  t.diagnostic('Wake visible for ' + (lingering / 50).toFixed(2) + ' s after unloading');
  assert(lingering > 40 && lingering <= 80, 'a genuine unload should leave a short fading wake');
  assert(!wake.mesh.visible && effects.load13.strength < 0.01);
  for (let k = 81; k <= 130; k++) step(k);
  assert(wake.mesh.visible, 'another pull adds a fresh trail');
  start(core, SCENE.aerobatics);
  draw();
  assert(!effects.parts.mist.mesh.visible && !effects.parts.wake13.mesh.visible);
  assert.equal(effects.tips[1].points.length, 0);
  assert.equal(craft.glass.visible, true, 'new flight did not restore the canopy');
  start(core, SCENE.orbit);
  draw();
  assert(!effects.load13.air && !mist.mesh.visible && !wake.mesh.visible);
  assert.equal(wake.mesh.geometry.instanceCount, 0);
});

test('all desktop tiers request the opaque depth pass for a real loaded wing and release the old meshes', coreAvailable, async (t) => {
  const core = await vessel();
  start(core, SCENE.aerobatics);
  const rig = scene(core);
  t.after(rig.dispose);
  const { ctx, effects, step, draw } = rig;
  for (let k = 1; k <= 80; k++) step(k);
  ctx.xr.active = false;
  for (const q of Object.values(SETTINGS)) {
    const previous = effects.parts;
    ctx.quality = q;
    // Remake the effect as the tier switch does, then observe its depth call.
    effects.build(ctx);
    assert.equal(previous.mist.mesh.parent, null);
    assert.equal(previous.wake13.mesh.parent, null);
    let depth = 0;
    effects.depth.draw = (_renderer, craft, camera, w, h) => {
      assert.equal(ctx.craft, craft);
      assert.equal(ctx.camera, camera);
      assert.equal(w, 960);
      assert.equal(h, 600);
      depth++;
    };
    draw(0);
    assert.equal(depth, 1);
    assert(effects.parts.mist.mesh.visible && effects.parts.wake13.mesh.visible);
    ctx.ready = () => false;
    draw(0);
    assert(!effects.parts.mist.mesh.visible && !effects.parts.wake13.mesh.visible);
    ctx.ready = () => true;
  }
});

test('the far Dallas towers lie behind the same low cloud as the ground seen over the wing', coreAvailable, async (t) => {
  // Replay the sampled right-wrist pull. Keep the original throttle.
  const c = await vessel();
  start(c, SCENE.aerobatics);
  const throttle = c.s.throttle, grip = (n) => 1 - Math.exp(-Math.ceil(n / 2) * 0.04 / 0.024);
  for (let k = 1; k <= 110; k++) {
    const n = k - 32;
    c.controls({ pitch: n > 18 ? grip(n - 18) : 0, roll: n > 0 && n <= 18 ? grip(n) : 0,
      yaw: 0, throttle, tx: 0, ty: 0, tz: 0, gear: false, brake: 0 });
    c.step(1);
  }
  const s = c.s;
  close(s.qbar, 17249.23, 0.1);
  const axes = bodyAxes([s.qw, s.qx, s.qy, s.qz]), p = [s.siteE, s.siteN, s.siteU];
  const head = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.10, -2.67, 0, 'YXZ'));
  const startAt = [START.lat, START.lon], blocks = noiseBlocks(SETTINGS.low.earth.grain);
  const world = { blocks, start: direction(...startAt), weather: paintWeather({ w: SETTINGS.low.earth.weather, start: startAt, blocks }) };
  const towns = townsAt(startAt, {}, false);
  t.after(() => { for (const m of towns.children) { m.geometry.dispose(); m.material.dispose(); } });
  const dallas = towns.getObjectByName('towers Dallas'), clear = towns.getObjectByName('towers Las Colinas');
  assert(CLOUD_GLSL.includes(CLOUD_COVER_GLSL));
  assert(dallas.material.fragmentShader.includes(CLOUD_COVER_GLSL));
  assert(dallas.material.fragmentShader.includes(GRAIN_TURN_GLSL));
  assert.equal(dallas.material.blending, THREE.CustomBlending);
  assert.equal(dallas.material.blendSrc, THREE.SrcAlphaFactor);
  assert(dallas.material.depthWrite && !dallas.material.transparent);

  for (const dx of [-0.032, 0.032]) {
    const delta = new THREE.Vector3(dx, 0, 0).applyQuaternion(head);
    const eye = atCraft(p, axes, [EYE[0] - delta.z, EYE[1] + 0.02, 0.10 + delta.x]);
    function sample(m) {
      const { stand, tower } = m.geometry.attributes;
      return Array.from({ length: stand.count }, (_, i) => {
        const x = stand.getX(i), y = stand.getY(i);
        const roof = [x, y, tower.getZ(i) - (x*x + y*y) / (2*RE)];
        const ray = sub(roof, eye), d = unit(ray), o = add(eye, [0, 0, RE]);
        const h = LAYERS.low, b = dot(o, d), alt = length(o) - RE, a = (alt - h) * (2 * RE + alt + h);
        const at = a / (-b + Math.sqrt(b*b - a));
        assert(at > 0 && at < length(ray), 'cloud layer must be between eye and roof');
        const ll = latLonOf(add(eye, scale(d, at)), ...startAt);
        const water = Math.max(0, lowAt(world, direction(...ll), weatherAt(world, ...ll)));
        const [ahead, up, right] = alongCraft(axes, ray);
        const v = new THREE.Vector3(right, up, -ahead).applyQuaternion(head.clone().invert());
        return { x: 320 * (1 - dx * 0.45) - 352 * v.x / v.z, y: 320 + 352 * v.y / v.z,
          visible: Math.exp(-water * (4 + 26 * water)) };
      });
    }
    const covered = sample(dallas), unaffected = sample(clear);
    assert.equal(covered.length, 74);
    assert(covered.every((q) => q.x > 352 && q.x < 430 && q.y > 139 && q.y < 206));
    assert(covered.every((q) => q.visible > 0.01 && q.visible < 0.09));
    assert(unaffected.every((q) => q.visible > 0.99), 'clear sky should not dim a city');
  }
});

