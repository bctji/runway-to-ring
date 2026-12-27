// Browser-independent advisory cue tests. If the v6 core has been staged, also fly its real telemetry. MIT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { AUTO, Core, DT, SAS } from '../src/core.js';
import { FDO, GOAL, NO, LEG, goalLine } from '../src/fd-goal.js';
import { FD_PH as PH } from '../src/fd-hud.js';
import { PilotGuide, horizontalToGo } from '../src/fd-guide.js';
import { RE } from '../src/frames.js';
import { MU } from '../src/map-math.js';

const basic = { t: 0, fdPhase: PH.climb, auto: AUTO.off, fdOn: 1, fdValid: 1, crashed: 0, sas: SAS.hold,
  alt: 200, tas: 140, onGround: 0, pitch: 20, roll: 0, hdg: 179, throttle: 0.9, gear: 0, airLaw: 1,
  fdPitch: 20, fdBank: 0, fdHdg: 179, fdThrottle: 0.9, fdGear: 0, vs: 0, vorb: 0, prop: 28500, mass: 58500 };
const route = { goal: GOAL.orbit, leg: LEG.climb, no: NO.none, hold: 0, act: 0, arrived: 0, reach: 1, yaw: 0 };
const hand = { pitch: 0, roll: 0, yaw: 0, throttle: 0.9, gear: false, brake: 0 };
const sample = (s = {}, f = {}, h = {}, opts = {}) => new PilotGuide().sample({ ...basic, ...s }, { ...route, ...f }, { ...hand, ...h }, opts);
const near = (a, b, tol = 1e-9) => assert.ok(Math.abs(a - b) < tol, `${a} vs ${b}`);

test('normalised pitch, roll, yaw and power advice is bounded, signed and independent of live input objects', () => {
  const s = Object.freeze({ ...basic, fdPitch: 29, fdBank: -40, fdThrottle: 0.7 });
  const h = Object.freeze({ ...hand, roll: -0.2 });
  const o = new PilotGuide().sample(s, Object.freeze(route), h);
  assert.ok(o.aim.pitch > 0 && o.aim.roll < 0 && o.aim.yaw === 0);
  assert.equal(o.aim.throttle, 0.7);
  assert.equal(o.hand.roll, -0.2);
  assert.equal(o.onTarget, false);
  assert.equal(sample().onTarget, true);
  const space = sample({ hdg: 359, fdHdg: 1, airLaw: 0, fdPitch: -70, fdBank: 140, fdPhase: PH.insert });
  assert.ok(space.aim.yaw > 0 && space.aim.yaw < 0.25);
  assert.equal(space.aim.pitch, -1);
  assert.equal(space.aim.roll, 1);
  const steer = sample({ fdPhase: PH.roll, onGround: 1, fdBank: 50 }, { yaw: -0.4 });
  assert.equal(steer.aim.roll, 0);
  assert.equal(steer.aim.yaw, -0.4);
  assert.match(steer.text, /Rudder left/);
});

test('the guide clears on a crew, a guard intervention, a mode change or a leg it cannot fly', () => {
  for (const s of [{ auto: AUTO.crew }, { fdOn: 0 }, { fdValid: 0 }, { crashed: 1 }, { fdPhase: PH.al_final }, { sas: SAS.deck }, { tas: NaN }]) assert.equal(sample(s), null);
  for (const f of [{ goal: GOAL.none }, { reach: 0 }, { act: 2 }, { arrived: 1 }, { hold: SAS.port }, { no: NO.wayYet }, { no: NO.cueYet }, { leg: LEG.rendezvous }]) assert.equal(sample({}, f), null);
  for (const opt of [{ guard: { flying: 1 } }, { warp: 0 }, { warp: 5 }, { free: true }]) assert.equal(sample({}, {}, {}, opt), null);
  assert.equal(sample({}, {}, { pitch: Infinity }), null);
  const unsupported = goalLine({ ...basic, ringRange: 1e6 }, { ...route, leg: LEG.rendezvous });
  assert.equal(unsupported.tone, 'no');
  assert.match(unsupported.next, /no long-range transfer cues/);
  const crew = goalLine({ ...basic, auto: AUTO.crew, ringRange: 1e6 }, { ...route, leg: LEG.rendezvous, hand: 1 });
  assert.equal(crew.tone, 'no');
  assert.match(goalLine(basic, { ...route, arrived: 1 }, false, hand).next, /cut throttle/);
  assert.equal(goalLine(basic, { ...route, arrived: 1 }, false, { ...hand, throttle: 0 }).tone, 'there');
});

test('motion over several display frames looks ahead without a rate spike or motion through a pause', () => {
  const p = new PilotGuide(), s = { ...basic };
  let last = p.sample(s, route, hand);
  for (let i = 0; i < 60; i++) {
    s.t += DT; s.fdPitch += DT * 2; s.fdBank += DT * 8;
    const o = p.sample(s, route, hand);
    assert.equal(p.sample(s, route, hand), o, 'a repeated state must not advance any filters');
    assert.ok(Math.abs(o.aim.pitch - last.aim.pitch) <= DT * 2.2 + 1e-9);
    assert.ok(Math.abs(o.aim.roll - last.aim.roll) <= DT * 2.5 + 1e-9);
    last = o;
  }
  const still = sample(s);
  assert.ok(last.aim.pitch > still.aim.pitch && last.aim.roll > still.aim.roll);
  s.t += 2;
  assert.deepEqual(p.sample(s, route, hand).aim, still.aim);
  s.t -= 0.4;
  assert.equal(p.sample(s, route, hand), null);
  s.fdPhase = PH.ascent;
  assert.deepEqual(p.sample(s, route, hand).aim, still.aim);
  s.t += DT;
  s.fdThrottle = 0;
  assert.equal(p.sample(s, route, hand).aim.throttle, 0);
});

test('rotation follows actual airspeed, remains silent when slowing or braking, and resets after a jump', () => {
  const p = new PilotGuide(), s = { ...basic, fdPhase: PH.roll, onGround: 1, alt: 3, tas: 81 };
  let o;
  for (let i = 0; i <= 100; i++) { s.t = DT * i; s.tas = 81 + 5 * s.t; o = p.sample(s, route, hand); }
  near(o.secondsToRotate, 0.8, 1e-5);
  assert.equal(o.beginRotation, false);
  s.t += 0.1; s.tas -= 0.2;
  assert.equal(p.sample(s, route, hand).secondsToRotate, null);
  s.t += 0.1; s.tas += 0.6;
  assert.equal(p.sample(s, route, { ...hand, brake: 1 }).secondsToRotate, null);
  s.t += 2; s.tas = 94;
  assert.equal(p.sample(s, route, hand).secondsToRotate, null);
  for (let i = 0; i < 10; i++) { s.t += DT; s.tas += 0.1; o = p.sample(s, route, hand); }
  assert.ok(o.beginRotation && o.aim.pitch === 0.25);
  const guarded = sample({ fdPhase: PH.rotate, alt: 6, pitch: 13, fdPitch: 10 }, {}, {}, { guard: { on: 1 } });
  assert.equal(guarded.aim.pitch, 0.25);
});

test('insertion uses transverse inertial speed, measured progress and the drive tail, never a fixed mission time', () => {
  const target = Math.sqrt(MU / (RE + 500000));
  near(horizontalToGo({ alt: 500000, vorb: Math.hypot(target, 120), vs: 120 }), 0);
  const p = new PilotGuide(), s = { ...basic, fdPhase: PH.insert, alt: 500000, mass: 35000, throttle: 0.1, fdThrottle: 0.05, pitch: 0, airLaw: 0 };
  const h = { ...hand, throttle: 0.1 }, speed = 1.2 * 60000 * 9.80665 * 0.1 / s.mass;
  let o;
  for (let i = 0; i <= 50; i++) {
    s.t = DT * i; s.vorb = target - speed * (2 - s.t);
    o = p.sample(s, route, h);
  }
  near(o.secondsToCut, 0.62, 1e-6);
  assert.equal(o.cutNow, false);
  s.t += 0.1; s.vorb += speed * 0.1;
  o = p.sample(s, route, h);
  assert.equal(o.cutNow, true);
  assert.equal(o.aim.throttle, 0);
  assert.match(o.text, /Cut throttle/);
  s.t += DT; s.vorb -= speed * DT;
  assert.equal(p.sample(s, route, h).secondsToCut, null);
  s.t += DT; s.vorb += speed * DT;
  assert.equal(p.sample(s, route, h).secondsToCut, null, 'reacquire a stable observation first');
  assert.ok(Number.isNaN(horizontalToGo({ alt: 1e5, vorb: 20, vs: 25 })));
});

const built = process.env.ORBIT_CORE ? resolve(process.env.ORBIT_CORE) : fileURLToPath(new URL('../../build-web-core/orbit_core.js', import.meta.url));
test('a noisy lever can hold a steady burn, but a deliberate sweep cancels the countdown', () => {
  const p = new PilotGuide();
  const s = { ...basic, fdPhase: PH.insert, alt: 500000, mass: 35000, throttle: 0.05, fdThrottle: 0.05, pitch: 0, airLaw: 0 };
  const target = Math.sqrt(MU / (RE + 500000));
  const speed = 1.2 * 60000 * 9.80665 * 0.05 / s.mass;
  let o;
  for (let i = 0; i < 30; i++) {
    s.t = i * DT;
    s.vorb = target - speed * (2 - s.t);
    o = p.sample(s, route, { ...hand, throttle: 0.05 + 0.001 * Math.sin(i) });
  }
  assert.ok(o.secondsToCut > 0.9 && o.secondsToCut < 1.1);
  s.t += DT; s.vorb += DT * speed;
  assert.equal(p.sample(s, route, { ...hand, throttle: 0.1 }).secondsToCut, null);
});

test('reference telemetry brackets rotation and cutoff without changing the flight', { skip: !existsSync(built) }, async (t) => {
  const core = new Core(await createRequire(import.meta.url)(built)());
  const f = core.addBlock('fdo', '_oc_fd_out', '_oc_fd_out_len', FDO);
  const s = core.reset(), p = new PilotGuide();
  // Compare against the same WebAssembly module, not a different compiler's floating point hash.
  while (s.t <= 759 && !s.crashed) core.step(1);
  const reference = core.hash();
  core.reset();
  let rotate, pull, cut, stop, notice;
  // A detached copy of the crew's telemetry, replayed as the pilot's view. No writes to the core.
  // orbit_run 10 760 stops on the first step greater than 759 once in orbit.
  while (s.t <= 759 && !s.crashed) {
    core.step(s.t < 40 || s.t > 600 ? 1 : 10);
    const o = p.sample({ ...s, auto: AUTO.off }, f, { ...hand, throttle: s.fdThrottle });
    if (s.tas >= 95) rotate ??= s.t;
    if (o?.beginRotation) pull ??= s.t;
    if (o?.secondsToCut != null) notice ??= s.t;
    if (o?.cutNow) cut ??= s.t;
    if (s.fdPhase === PH.orbit) stop ??= s.t;
  }
  const hex = (v) => v.toString(16).padStart(8, '0');
  t.diagnostic(JSON.stringify({ rotate, pull, cut, stop, notice, t: s.t, baseline: hex(reference), hash: hex(core.hash()) }));
  assert.equal(core.hash(), reference);
  assert.ok(rotate - pull > 0.42 && rotate - pull < 0.65);
  assert.ok(stop - notice > 1 && stop - notice < 3 && stop - cut > 0.45 && stop - cut < 1.1);
});

test('a lever held at 5% after taking over from the crew can close on the advisory with a 0.56 s delay', { skip: !existsSync(built) }, async (t) => {
  const core = new Core(await createRequire(import.meta.url)(built)());
  const f = core.addBlock('fdo', '_oc_fd_out', '_oc_fd_out_len', FDO), p = new PilotGuide();
  const s = core.reset(), h = { ...hand, throttle: 0.05, tx: 0, ty: 0, tz: 0 };
  core.m._oc_fd_goal(GOAL.orbit);
  core.step(37525);    // 750.5 s, during the gentle last part of the insertion
  core.auto(AUTO.off);
  let called, closed, announced;
  for (let i = 0; i < 360; i++) {
    core.controls(h);
    core.step(1);
    const out = p.sample(s, f, h);
    if (out?.secondsToCut != null) announced ??= s.t;
    if (out?.cutNow) called ??= i;
    if (called != null && i === called + 28) { h.throttle = 0; closed = s.t; }
    if (closed && out?.fading) assert.equal(out.aim.throttle, 0, 'do not cue reopening during spool-down');
  }
  t.diagnostic(JSON.stringify({ announced, called, closed, finalSpeedDeficit: horizontalToGo(s), apo: s.apo, peri: s.peri, fdPhase: s.fdPhase }));
  assert.ok(announced < closed - 0.55 && called >= 0 && closed > 0);
  assert.ok(Math.abs(horizontalToGo(s)) < 0.15, 'finish within 0.15 m/s of the v6 speed gate');
  assert.equal(s.throttle, 0);
});
