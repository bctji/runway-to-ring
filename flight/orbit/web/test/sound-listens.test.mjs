// What the page's part of the sound (sound.js) listens to, and what it makes of it: the page stood in for (sound-stand.mjs), the
// core's own flight, and a stand-in for Web Audio that remembers what it was told. Which moment is played when, and once; from
// which side things come; that the ear of a camera over the craft hears the craft come into the air; that a mute, a hidden page, a
// broken readout and a fault each do what they should and nothing more. MIT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SCENE } from '../src/scenes-cards.js';
import { SHARED } from '../src/sound-engine.js';
import { LAND_PLAN } from '../src/sound-land.js';
import { MIX_KEYS } from '../src/sound-mix.js';
import { BELLS, bellArc } from '../src/sound-ring.js';
import { WalkCore } from '../src/walk-core.js';
import { reach, voice } from './fake-audio.mjs';
import { AUTO, DECK_PH, WORLD, add, airAt, cross, dot, ringPlace, scale, skip, stand, sub, unit } from './sound-stand.mjs';

const names = (L, name) => L.events.filter((e) => e.name === name);
const finite = (L) => L.sent.every(([, v, t]) => Number.isFinite(v) && Number.isFinite(t));
const gate = (L, key) => reach(voice(L.ctx.sound.engine, key), L.ac.destination);
const start = (L, scene, world) => {   // from the runway, where a world may be chosen (not from the deck of the other)
  L.core.m._oc_scene(SCENE.runway);
  L.core.m._oc_world(world);
  assert.equal(L.core.m._oc_scene(scene), 1);
  L.core.read();
  assert.equal(L.core.ringAir.open > 0.5, world === WORLD.open);
};
const on = (L, place, heading = 0) => {   // someone walking there
  const core = new WalkCore(L.core.m), look = { heading, pitch: 0 };
  core.reset(place);
  L.ctx.walk = { v: { on: true, core, look, warp: 1 } };
  return core;
};

test('the flight\'s moments are each played once, as they happen: the drive lit and the wheels up, the wheels down on the runway, the port', { skip }, async () => {
  const L = await stand({ view: 'cockpit' });
  L.watch('ignition', 'shutdown', 'gear', 'touchdown', 'crash', 'pad', 'capture');
  L.fly(70);   // from the brakes to well into the climb
  assert.deepEqual(L.events.map((e) => e.name), ['ignition', 'gear'], 'a take-off');
  assert.equal(L.events[1].args[0], false, 'the wheels go up');
  L.events.length = 0;
  start(L, SCENE.final, WORLD.roofed);
  L.core.auto(AUTO.return);
  L.until((s) => s.alt < 14, 5);
  L.fly(12);
  assert.ok(names(L, 'touchdown').length >= 1 && names(L, 'touchdown')[0].args[1] > 0.5, 'the wheels meet the runway, and chirp');
  assert.equal(names(L, 'crash').length + names(L, 'pad').length, 0);
  const D = await stand({ view: 'cockpit' });
  D.orbit();
  D.core.auto(AUTO.dock);
  D.until(() => D.core.dock.phase === 3 && D.core.dock.gap < 0.6 && D.core.dock.gap > -1, 5);
  D.watch('capture', 'seated', 'release', 'contact', 'crash');
  D.fly(25);
  assert.deepEqual(D.events.map((e) => e.name), ['capture', 'contact', 'seated'], 'at the port: the latches, with the soft contact that goes with them, and then home');
  assert.equal(D.events[0].at, D.events[1].at);
  D.after = (core) => { core.s.crashed = 1; };
  D.fly(1);
  assert.equal(names(D, 'crash').length, 1);
});

test('over the Ring\'s deck: the gear on the plating once, and in the open Ring the roar comes with the plume\'s first of the air though the chase view looks down from over the craft', { skip }, async () => {
  for (const world of [WORLD.roofed, WORLD.open]) {
    const L = await stand({ view: 'chase' });
    L.orbit();
    L.core.m._oc_world(world);
    L.core.auto(AUTO.deck);
    const d = L.core.deck;
    L.until(() => d.phase >= DECK_PH.glide && d.height < 330, 5);
    L.watch('pad', 'swivelStop', 'touchdown', 'shutdown');
    let first = NaN;
    for (let k = 0; k < 200 * 60 && !(d.onDeck > 0.5 && L.core.s.throttle < 0.003); k++) {
      L.frame();
      const m = L.ctx.sound.targets;
      if (Number.isNaN(first) && m.out * (m.roar + m.wash) > 0) first = d.height;
    }
    L.fly(1);
    assert.ok(d.onDeck > 0.5 && !(L.core.s.crashed > 0));
    assert.equal(names(L, 'pad').length, 1); assert.equal(names(L, 'touchdown').length, 0); assert.equal(names(L, 'shutdown').length, 1);
    if (world === WORLD.open) assert.ok(first > 270 && first <= 300, `first heard outside with the craft ${first.toFixed(1)} m up`);
    else assert.ok(Number.isNaN(first), `heard outside in the vacuum, ${first} m up`);
  }
});

test('down to the open Ring by the autoland, from the pilot\'s seat: the structure alone, a thread of wind out of nothing, the wings\' rush, the plume\'s voice over it, the deck\'s answer; each in its turn, over a minute', { skip }, async () => {
  const L = await stand({ view: 'cockpit' }), d = L.core.deck;
  start(L, SCENE.approach, WORLD.open);
  L.core.auto(AUTO.autoland);
  const when = {}, once = (k, on) => { if (on && !(k in when)) when[k] = { t: L.core.s.t, h: d.height }; };
  let most = 0, mostAt = 0, was = null;
  for (let k = 0; k < 400 * 60 && !(d.onDeck > 0.5); k++) {
    L.frame();
    const m = L.ctx.sound.targets, roar = m.roar * m.jetAboard, wash = m.wash * m.jetAboard;
    if (L.core.ringAir.sigma === 0) assert.equal(m.wind + roar + wash, 0, `${d.height.toFixed(0)} m up, where there is no air`);
    once('structure', m.vib > 0.02); once('thread', m.wind > 0.05); once('rush', m.wind > 0.13); once('plume', roar > m.wind); once('deck', wash > 0.1);
    if (m.wind > most) { most = m.wind; mostAt = d.height; }
    // nothing of the air's comes in with a bump: no frame is louder than the last by half a decibel, once it is loud enough to be heard at all
    if (was) for (const [k2, v] of Object.entries({ wind: m.wind, roar })) if (was[k2] > 0.02) assert.ok(v < 1.06 * was[k2], `${k2} jumps at ${d.height.toFixed(0)} m`);
    was = { wind: m.wind, roar };
  }
  const { structure, thread, rush, plume, deck } = when, told = JSON.stringify(when, (k, v) => (typeof v === 'number' ? Math.round(v) : v));
  assert.ok(structure.t <= thread.t && thread.t < rush.t && rush.t < plume.t && plume.t < deck.t, told);
  // (64 s from the fix to the pad, as the way down is solved now; while it took 87 the deck answered after 60 of them, and this said 50)
  assert.ok(deck.t - structure.t > 40 && L.core.s.t - structure.t > 60, `all in ${(deck.t - structure.t).toFixed(0)} s, down in ${(L.core.s.t - structure.t).toFixed(0)}: ${told}`);
  assert.ok(rush.h > 80 && mostAt > 40 && mostAt < 110 && L.ctx.sound.targets.wind < 0.03 * most, `the rush is greatest ${mostAt.toFixed(0)} m up, and over by the touch`);
});

test('the drive is heard from where it is, and what stands on the Ring\'s floor from its own side, from a camera and on foot', { skip }, async () => {
  const L = await stand({ view: 'chase' });
  L.until((s) => s.t > 20, 10);
  const beside = (side) => (s, axes, P, up) => { const eye = add(P, scale([1, 0, 0], side * -70)); return { eye, target: add(eye, [0, 1, 0]), up }; };   // 70 m west of it or east, looking north
  L.eye = beside(1); L.fly(0.1); assert.ok(L.ctx.sound.targets.outX > 0.9, 'to the east, on the right');
  L.eye = beside(-1); L.fly(0.1); assert.ok(L.ctx.sound.targets.outX < -0.9);

  start(L, SCENE.deck, WORLD.open);
  const fall = LAND_PLAN.falls.find((f) => f.c > 300 && LAND_PLAN.falls.every((g) => g === f || Math.abs(g.s - f.s) > 700 || g.c < 0)), c = fall.c - 140;
  // spinward ahead, the axis is on the right: so is the fall
  const looking = (way) => (s) => { const q = ringPlace(s, fall.s, c, 4); return { eye: q.p, target: add(q.p, scale(q.spinward, way)), up: q.up }; };
  const pan = () => { L.ctx.sound.engine.ac.currentTime += 1; L.fly(0.05); return L.ctx.sound.targets.fallsPan; };
  L.eye = looking(1); assert.ok(pan() > 0.3, 'from a camera facing spinward');
  L.eye = looking(-1); assert.ok(pan() < -0.3, 'and the other way');
  const walk = on(L, 2);
  walk.put(fall.s, c);
  const look = L.ctx.walk.v.look;
  look.heading = 0; assert.ok(pan() > 0.3, 'on foot, facing spinward');
  look.heading = Math.PI; assert.ok(pan() < -0.3, 'and turned round');
});

test('the bells tell the Ring\'s time: each as the Sun stands over its spoke\'s foot, once a turn, and from its own side', { skip }, async () => {
  const L = await stand({ view: 'chase' });
  start(L, SCENE.deck, WORLD.open);
  L.watch('bell');
  L.eye = (s) => { const q = ringPlace(s, 2618, 0, 4); return { eye: q.p, target: add(q.p, q.axis), up: q.up }; };   // on the deck, looking along the axis: the band runs off to both sides
  const seen = [], sides = new Set();
  for (let k = 0; k < 1450; k++) {   // a turn and a little, a tenth of a second at a time
    const n = L.events.length;
    L.frame(0.1);
    for (const e of L.events.slice(n)) {
      const s = L.core.s, k_ = BELLS.findIndex((b) => Math.abs(b.hz / BELLS[0].hz - e.args[0]) < 1e-9), q = ringPlace(s, bellArc(k_), -150, 0), sun = [s.sunE, s.sunN, s.sunU];
      const flat = unit(sub(sun, scale(q.axis, dot(sun, q.axis)))), view = L.ctx.camera.matrixWorldInverse.elements, way = unit(sub(q.p, L.ctx.cam));
      const x = view[0] * way[0] + view[4] * way[2] - view[8] * way[1];   // to the camera's right
      seen.push(k_);
      assert.ok(dot(flat, q.up) > Math.cos((1.5 * Math.PI) / 180), `bell ${k_}: the Sun ${((Math.acos(dot(flat, q.up)) * 180) / Math.PI).toFixed(1)} degrees from overhead`);
      assert.ok(Math.abs(x) > 0.3 && Math.sign(e.args[2]) === Math.sign(x), `bell ${k_}: from the wrong side`);
      sides.add(Math.sign(x));
    }
  }
  // the two on the far side of the wheel are thirteen kilometres off, and too faint
  assert.deepEqual([...new Set(seen)].sort(), [0, 1, 2, 5]);
  assert.ok(seen.length <= 5 && sides.size === 2, `${seen.length} strokes in a turn and a little`);
});

test('the craft speaks when a person flies it with the wheels up on short final, once; not to a crew, and not when the sound is off', { skip }, async () => {
  const wheelsUp = (auto) => (core) => Object.assign(core.s, { gear: 0, alt: 110, vs: -3, onGround: 0, tas: 120, qbar: 8000, mach: 0.36, alpha: 6, auto });
  for (const [auto, muted, want] of [[0, false, ['gear']], [AUTO.return, false, []], [0, true, []]]) {
    const L = await stand({ view: 'cockpit' });
    L.watch('speak');
    L.after = wheelsUp(auto);
    if (muted) L.ctx.sound.mute(true);
    L.fly(3);
    assert.deepEqual(names(L, 'speak').map((e) => e.args[0]), want);
  }
});

test('flown at the ground with the guard on: its two notes close for some seconds, it takes the craft with one chord and gives it back with two notes, and says nothing else', { skip }, async () => {
  const L = await stand({ view: 'cockpit' }), g = L.core.guard;
  L.until((s) => s.alt > 7000, 10);
  L.core.auto(AUTO.off);
  L.core.m._oc_guard(1);
  L.watch('caught', 'freed', 'speak');
  Object.assign(L.ctx.input.hands, { throttle: 0.4, gear: false, pitch: -0.6 });
  L.after = (core) => { if (g.flying > 0.5) core.s.prop = 1400; };   // while it has the craft there would be something else to say: it waits
  const heard = [];
  let taken = NaN;
  for (let k = 0; k < 90 * 60 && !(g.saves > 0 && !(g.flying > 0.5) && g.since > 1); k++) {
    if (g.flying > 0.5 && Number.isNaN(taken)) taken = L.core.s.t;
    if (L.core.s.vs < -160 || g.saves > 0) L.ctx.input.hands.pitch = g.saves > 0 ? 0.1 : 0;   // down, and left at it
    L.frame();
    const m = L.ctx.sound.targets;
    if (m.hands > 0) heard.push([L.core.s.t, m.hands, m.handsHigh / m.handsLow]);
  }
  assert.ok(g.saves === 1 && !(L.core.s.crashed > 0), `taken ${g.saves} times`);
  const before = heard.filter(([t]) => t <= taken);
  assert.ok(before.length > 1.5 * 60 && before.at(-1)[0] - before[0][0] < 6, `${(before.length / 60).toFixed(1)} s of warning`);
  assert.ok(before.length >= 0.97 * 60 * (before.at(-1)[0] - before[0][0]), `heard on ${before.length} frames of ${(60 * (before.at(-1)[0] - before[0][0])).toFixed(0)}`);
  assert.ok(before.at(-1)[1] > 4 * before[Math.floor(before.length / 3)][1] && before.at(-1)[2] < 1.25 && before[0][2] > 1.9, `from ${before[0][2].toFixed(2)} apart to ${before.at(-1)[2].toFixed(2)}`);
  assert.deepEqual(names(L, 'caught').length, 1); assert.deepEqual(names(L, 'freed').length, 1); assert.deepEqual(names(L, 'speak').map((e) => e.args[0]), []);
  // taken once more, and another start point chosen in the middle of it, where a person flies: nothing was given back
  L.ctx.input.hands.pitch = -0.6;
  for (let k = 0; k < 120 * 60 && !(g.flying > 0.5); k++) L.frame();
  L.fly(0.1);
  assert.equal(names(L, 'caught').length, 2);
  assert.equal(L.core.m._oc_scene(SCENE.final), 1); L.core.m._oc_guard(1); L.core.read();
  Object.assign(L.ctx.input.hands, { pitch: 0, throttle: 0.3 });
  L.fly(1);
  assert.ok(Math.round(L.core.s.auto) === AUTO.off && !(g.flying > 0.5));
  assert.equal(names(L, 'freed').length, 1, 'a new start is no rescue');
});

test('muted, nothing is let through, the pilot\'s alerts among it; a hidden page is a silent one, and wakes when it is seen again', { skip }, async () => {
  const L = await stand({ view: 'cockpit' }), e = L.ctx.sound.engine;
  L.fly(0.2);
  assert.ok(e.master.gain.value > 0 && e.ui.gain.value > 0);
  L.ctx.sound.mute(true);
  assert.equal(e.master.gain.value, 0); assert.equal(e.ui.gain.value, 0);
  assert.equal(L.ctx.sound.state, 'muted');
  L.ctx.sound.mute(false);
  L.fly(0.2);
  assert.ok(e.master.gain.value > 0 && e.ui.gain.value > 0, 'and back');
  globalThis.document.hidden = true; L.fire('visibilitychange');
  assert.equal(L.ac.state, 'suspended');
  L.fire('keydown', { key: 'x' });
  assert.equal(L.ac.state, 'suspended', 'nothing wakes it while it is hidden');
  globalThis.document.hidden = false; L.fire('visibilitychange');
  assert.equal(L.ac.state, 'running');
  L.ctx.sound.mute(true);
  globalThis.document.hidden = true; L.fire('visibilitychange'); globalThis.document.hidden = false; L.fire('visibilitychange');
  assert.equal(L.ac.state, 'suspended', 'muted, it stays asleep');
});

test('a readout that is not a number for a moment is a moment\'s loss: every one of them in turn, on the take-off roll and in a hard turn', { skip }, async () => {
  const L = await stand({ view: 'chase' }), e = L.ctx.sound.engine;
  L.until((s) => s.t > 24 && s.tas > 30, 5);
  const keys = Object.keys(L.core.s).filter((k) => typeof L.core.s[k] === 'number');
  assert.ok(keys.length > 60);
  L.after = null;
  // its state is set back each time, so that the roll goes on for as long as this takes
  const roll = (core) => Object.assign(core.s, { onGround: 1, tas: 80, mach: 0.24, qbar: 3900, gear: 1, crashed: 0, alt: 0, g: 1 });
  L.after = roll; L.fly(0.2);
  for (const k of keys) {
    L.after = (core) => { roll(core); core.s[k] = NaN; };
    L.fly(0.05);
    L.after = roll;
    L.fly(0.3);
    for (const m of MIX_KEYS) assert.ok(Number.isFinite(L.ctx.sound.targets[m]), `${m} after ${k}`);
  }
  assert.ok(finite(L), 'the instrument is only ever told numbers');
  L.watch('bump', 'creak');
  L.fly(1);
  assert.ok(names(L, 'bump').length > 10, 'the joints are still under the wheels');
  assert.ok(L.ctx.sound.targets.roar > 0.3 && L.ctx.sound.targets.roll > 0.3 && L.ctx.sound.targets.out > 0.3, 'and everything else is as it was');
  // and the load factor gone for a second and a half, then a hard turn: the airframe groans, in numbers
  const turn = (core) => Object.assign(core.s, { onGround: 0, alt: 3000, tas: 220, mach: 0.67, qbar: 22000, g: 3 + 1.4 * Math.sin(3 * core.s.t), crashed: 0 });
  L.after = (core) => { turn(core); core.s.g = NaN; }; L.fly(1.5);
  L.after = turn; L.fly(12);
  assert.ok(names(L, 'creak').length > 3 && finite(L));
  assert.equal(L.ctx.sound.state, 'running'); assert.deepEqual(L.said, []);
});

test('and in the open Ring\'s air, coming down, landed and on foot: a place or an attitude that is no number is a moment\'s loss too, and no fault', { skip }, async () => {
  const L = await stand({ view: 'chase' }), was = console.error, faults = [];
  console.error = (m, e) => { faults.push(`${m} ${e && e.message}`); };
  try {
    start(L, SCENE.approach, WORLD.open);
    L.core.auto(AUTO.autoland);
    L.until(() => L.core.deck.height < 60, 5);
    const spoil = (block, name) => {
      const keys = Object.keys(block).filter((k) => typeof block[k] === 'number');
      for (const k of keys) {
        const good = block[k];
        L.after = () => { block[k] = NaN; }; L.fly(0.034);
        L.after = null; block[k] = good; L.fly(0.034);
        for (const m of MIX_KEYS) assert.ok(Number.isFinite(L.ctx.sound.targets[m]), `${m} after ${name}.${k}`);
        assert.deepEqual(faults, [], `${name}.${k}`);
      }
      return keys.length;
    };
    assert.ok(spoil(L.core.s, 's') + spoil(L.core.ringAir, 'ringAir') + spoil(L.core.deck, 'deck') > 110);
    start(L, SCENE.deck, WORLD.open);
    const w = on(L, 2);
    w.put(3700, 260);
    L.fly(0.3);
    assert.ok(spoil(L.core.s, 's') + spoil(w.o, 'walk') > 110);
    assert.ok(finite(L));
  } finally { console.error = was; }
  assert.equal(L.ctx.sound.state, 'running'); assert.deepEqual(L.said, []);
});

test('a fast screen hears what a slow one does: the core steps fifty times a second, and on a frame without a step nothing is put out', { skip }, async () => {
  const heard = {};
  for (const fps of [50, 144]) {
    const L = await stand({ view: 'cockpit' }), sum = { kick: 0, brake: 0, actuator: 0, posts: 0 }, gone = { kick: 0, brake: 0 }, fly = (seconds, each) => { for (let k = 0; k < seconds * fps; k++) { L.frame(1 / fps); each(L.ctx.sound.targets); } };
    L.until((s) => s.t > 5, 10);
    L.core.auto(AUTO.off);
    const hands = Object.assign(L.ctx.input.hands, { throttle: 0, brake: 0 });
    L.fly(0.2);
    for (let k = 0; k < fps; k++) { hands.throttle = k / fps; L.frame(1 / fps); const m = L.ctx.sound.targets; if (k > 0.2 * fps) { sum.kick += m.kick / fps; if (!(m.kick > 0)) gone.kick++; } }   // the throttle opened over a second
    fly(9, () => {});
    Object.assign(hands, { throttle: 0, brake: 1 });
    fly(1.5, () => {});
    assert.ok(L.core.s.onGround > 0.5 && L.core.s.tas > 25);
    fly(2, (m) => { sum.brake += m.brake / fps; if (!(m.brake > 0)) gone.brake++; });
    // thrust vectoring's gimbals and, over the Ring's deck, the roll posts
    start(L, SCENE.hover, WORLD.open);
    L.fly(1);
    for (let k = 0; k < 3 * fps; k++) { hands.roll = Math.sin((6 * k) / fps); L.frame(1 / fps); sum.posts += L.ctx.sound.targets.posts / fps; }
    heard[fps] = { sum, gone };
  }
  assert.deepEqual(heard[144].gone, { kick: 0, brake: 0 }, 'frames with nothing in them');
  for (const k of ['kick', 'brake', 'posts']) { const a = heard[50].sum[k], b = heard[144].sum[k]; assert.ok(a > 0.01 && Math.abs(b / a - 1) < 0.2, `${k}: ${b.toFixed(3)} against ${a.toFixed(3)}`); }
});

test('a fault in the sound is said and does not stop the flight; after the third the sound is off and says why', { skip }, async () => {
  const L = await stand({ view: 'cockpit' }), e = L.ctx.sound.engine, was = console.error, apply = e.apply.bind(e);
  L.fly(0.1);
  console.error = () => {};
  try {
    e.apply = () => { throw new Error('a broken string'); };
    L.frame();
    assert.match(L.said.join(), /fault.*a broken string/);
    e.apply = apply;
    L.fly(0.5);
    assert.equal(L.ctx.sound.state, 'running', 'one is got over');
    e.apply = () => { throw new Error('a broken string'); };
    const t = L.core.s.t;
    L.fly(1);
    assert.ok(L.core.s.t > t + 0.9, 'the flight goes on');
    assert.match(L.ctx.sound.state, /failed: a broken string/); assert.match(L.said.at(-1), /No sound: a broken string/);
    assert.ok(!L.ctx.sound.on && L.ac.state === 'suspended' && L.said.length === 2, 'said once each');
  } finally { console.error = was; }
});

test('in the page nothing is made at one go, what will be wanted is asked for on the way, and a moment is never set for a time gone by', { skip }, async () => {
  const L = await stand({ view: 'cockpit', wait: true }), now = SHARED.now, made = [];
  SHARED.done.clear(); SHARED.queue.length = 0;          // whatever other tests have had made
  SHARED.now = (name) => { made.push(name); return now.call(SHARED, name); };
  try {
    L.orbit();
    L.core.m._oc_world(WORLD.open);
    L.fly(0.1);
    assert.ok(L.core.s.ringRange < 300000 && L.core.s.ringRange > 1000);
    for (const what of [/^hall's answer/, /^leaves$/, /^wheel$/]) assert.ok(SHARED.queue.some((n) => what.test(n)), `${what} is asked for with the Ring ${(L.core.s.ringRange / 1000).toFixed(0)} km off`);
    L.core.auto(AUTO.deck);
    const d = L.core.deck;
    L.until(() => d.phase === DECK_PH.descend && d.height < 6, 5);
    const e = L.ctx.sound.engine, open = e.openAir.bind(e);
    let stalls = 0;
    e.openAir = (...a) => { if (d.onDeck > 0.5 && !stalls++) L.ac.currentTime += 0.2; return open(...a); };   // as if building something held the page up as it touches
    const late = [];
    for (const name of ['pad', 'strike', 'thump', 'shutdown', 'swivelStop']) { const f = e[name].bind(e); e[name] = (at, ...a) => { if (at < L.ac.currentTime) late.push(name); return f(at, ...a); }; }
    L.watch('pad');
    L.fly(20);
    assert.ok(names(L, 'pad').length === 1 && stalls > 0);
    assert.deepEqual(late, []);
    on(L, 0); L.fly(1);   // into the hub's lobby
    assert.deepEqual(made, []);
  } finally { SHARED.now = now; }
});

test('the wheel is heard turning in every place inside it, and the open band\'s own sounds whatever view the walk was begun from', { skip }, async () => {
  const L = await stand({ view: 'from the ground' });
  start(L, SCENE.deck, WORLD.roofed);
  on(L, 0); L.fly(0.5);
  L.ctx.walk.v.on = false;                               // aboard again, in a frame that the walk still drew: the sound's own turn comes before the flight's
  for (const f of L.raf.splice(0)) f(L.ctx.now + 16);
  L.fly(0.5);
  assert.deepEqual([...L.ctx.sound.engine.asked], ['hub'], 'back in the flight, no other room is made for a frame that nobody has drawn yet');
  for (const place of [0, 1, 2]) { on(L, place); L.fly(0.5); assert.ok(gate(L, 'turning') > 0, `place ${place}`); }
  L.watch('bell');
  L.fly(30);
  assert.equal(names(L, 'bell').length, 0, 'under the roof there are no bells');
  start(L, SCENE.deck, WORLD.open);
  L.ctx.sound.engine.ext.gain.value = 0;                 // as the sound barrier's part leaves it for a listener on the ground
  const walk = on(L, 2);
  walk.put(3700, 260);
  L.fly(6);
  for (const k of ['leaves', 'water', 'wheel', 'eyeWind']) assert.ok(gate(L, k) > 0, `the place's ${k}`);
});

test('a climb into thin air by the mast: a rung every thirty centimetres, the place thinning away below, and then one\'s own breath and heart, faster as the breath goes, and the way back down', { skip }, async () => {
  const L = await stand({ view: 'chase' });
  start(L, SCENE.deck, WORLD.open);
  L.watch('step', 'breathe', 'heart');
  const w = on(L, 2), still = { fwd: 0, right: 0, heading: 0, pitch: 0, run: false, jump: false, use: false };
  w.put(2024, 174.4);
  w.controls(still); w.step(1); w.controls({ ...still, use: true }); w.step(1); w.controls(still); w.step(1);
  assert.equal(w.o.climbing, 1);
  L.after = () => { w.controls({ ...still, fwd: 1 }); w.step(1); };
  const place = () => L.ctx.sound.targets.place * L.ctx.sound.targets.wheel;
  for (let k = 0; k < 20 * 50; k++) L.frame(0.02);
  const low = place(), rungs = names(L, 'step');
  assert.ok(rungs.every((e) => e.args[0] === 'rung') && Math.abs(rungs.length - w.o.h / 0.3) < 3, `${rungs.length} rungs in ${w.o.h.toFixed(1)} m`);
  assert.equal(names(L, 'breathe').length + names(L, 'heart').length, 0, 'in good air nobody hears themselves');
  for (let k = 0; k < 330 * 50 && w.o.breath > 0.3; k++) L.frame(0.02);   // five minutes and a half up there
  assert.ok(w.o.breath < 0.62, `a breath of ${w.o.breath.toFixed(2)} left`);
  assert.ok(Math.abs(place() / low - Math.sqrt(w.o.sigma / airAt(L.core, 12).sigma)) < 0.08 && place() < 0.9 * low, `the place at ${(place() / low).toFixed(2)} of itself, ${w.o.h.toFixed(0)} m up`);
  const n = names(L, 'heart').length, beats = names(L, 'heart').map((e) => e.at), pace = (a, b) => (beats.slice(a, b).at(-1) - beats[a]) / (beats.slice(a, b).length - 1);
  assert.ok(n > 8 && names(L, 'breathe').length > 4 && pace(n - 5, n) < 0.85 * pace(0, 5), `${n} beats, from ${pace(0, 5).toFixed(2)} s apart to ${pace(n - 5, n).toFixed(2)}`);
  L.after = () => { w.controls({ ...still, fwd: w.o.h > 20 ? -1 : 0 }); w.step(1); };   // down to where a breath comes back
  for (let k = 0; k < 90 * 50 && !(w.o.breath > 0.98); k++) L.frame(0.02);
  const quiet = names(L, 'heart').length;
  assert.ok(w.o.breath > 0.98, 'down again, and breathing');
  for (let k = 0; k < 50; k++) L.frame(0.02);
  assert.ok(names(L, 'heart').length <= quiet + 1, 'and no longer heard');
});
