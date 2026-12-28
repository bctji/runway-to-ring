// Actual deckView inputs and uniforms without a browser or a GPU. MIT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AUTO } from '../src/core.js';
import { inRing, onDeck, DECK_ANGLE } from '../src/ring-deck-plan.js';
import { deckView } from '../src/ring-deck-view.js';
import { mouth } from '../src/craft-shape.js';
import { packSurface17, unpackSurface17 } from '../src/surface-tape17.js';
import { mountSurface17 } from '../src/surface17.js';
import { bodyAxes } from '../src/frames.js';
import { vessel, start } from './city-guard-flight.mjs';

const close = (a, b, e = 1e-5) => assert(Math.abs(a - b) <= e, a + ' expected ' + b);
const filmOf = g => unpackSurface17(packSurface17(g));
function output() {
  const view = { ...deckView };
  view.init();
  let frame;
  const ring = { deck: { update() {}, before() {}, setFlight(v) { frame = { ...v, hot: [...v.hot] }; } } };
  return (core, P, axes) => {
    view.update({ s: core.s, core, P, axes, ring, craft: { group: {} } });
    return frame;
  };
}
function rig() {
  const s = { t: 20, auto: AUTO.deck, crashed: 0, throttle: .5, ringRange: 5000, ringE: 0, ringN: 0, ringU: 0,
    ringRefE: 1, ringRefN: 0, ringRefU: 0, ringAxE: 0, ringAxN: 1, ringAxU: 0 };
  const deck = { nozzle: 90, phase: 5, pad: 1, onDeck: 0 };
  const jets = [[6.475, -3, 0], [-16.5, -3, -1.35], [-16.5, -3, 1.35]].map((point, i) =>
    ({ point, gap: i ? .8 : 2, radius: i ? 1 : .78, wash: i ? 130 : 295, on: true }));
  const g = { enabled: true, zone: 2, rho: 1.225, suction: 0, fountain: 0, lift: 0, savedDrag: 0, jets,
    wheels: Array.from({ length: 3 }, () => ({ load: 0, speed: 0, work: 0, spin: 0 })) };
  const x = Math.cos(DECK_ANGLE), z = Math.sin(DECK_ANGLE), core = { s, deck, ground17: g };
  const axes = { fwd: [x, 0, -z], right: [0, 1, 0], down: [z, 0, x] }, draw = output();
  return { s, g, core, deck, jets, axes, run: () => draw(core, inRing(0, 0, 3), axes) };
}

test('Three lights follow physical strike points, one spray follows the strongest, both grates use local heat', () => {
  const { run, jets } = rig();
  const a = run();
  assert.equal(a.fire.length, 3);
  for (const [i, lamp] of a.fire.entries()) {
    const [along, across, h] = onDeck(lamp.at.toArray());
    close(along, jets[i].point[0], .001);
    close(across, jets[i].point[2]);
    close(h, .7);
  }
  close(a.strike[0], 6.475, .001);
  assert(a.hot[1] > .5 && a.hot[0] < .01 && a.steam[2] < .01);
  jets[0].on = jets[1].on = false;
  jets[2].point = [17.6, -3, 2];
  const b = run();
  assert.equal(b.fire.length, 1);
  assert(b.strike[2] < a.strike[2] && b.hot[0] > .2);
  close(b.strike[0], 17.6, .001);
  close(b.strike[1], 2);
  assert(b.steam[2] > .5);
  close(b.steam[0], -17.6);
});

test('Film seeks, revisits and changing pads never move live heat or borrow a previous approach', () => {
  const { run, core, g, s, deck, jets } = rig();
  const a = run();
  const film = core.ground17 = filmOf(g);
  film.jets[2].point = [17.6, -3, 0];
  const b = run();
  assert(b.hot[0] > .3);
  s.t -= 1;
  film.jets.forEach(j => { j.on = false; });
  assert.deepEqual(run().hot, [0, 0]);
  s.t += 1;
  core.ground17 = g;
  jets.forEach(j => { j.on = false; });
  const back = run();
  assert.deepEqual(back.hot, a.hot);
  assert.deepEqual(back.strike, [0, 0, 0]);
  assert.deepEqual(back.fire, []);
  s.t += 26;
  close(run().hot[1], a.hot[1] / Math.E);
  deck.pad = 0;
  assert.deepEqual(run().hot, [0, 0]);
});

test('No Earth or non-deck strike makes Ring spray, classic tapes retain their aft estimate', () => {
  const { run, core, g, jets } = rig();
  g.zone = 1;
  assert.equal(run().strike[2], 0);
  g.zone = 2;
  jets.forEach(j => { j.point[2] = 501; });
  assert.equal(run().strike[2], 0);
  core.ground17 = null;
  const f = run();
  assert.equal(f.fire.length, 2);
  assert(f.strike[0] < -17 && f.strike[2] > .45);
});

test('An aft burn lights the walls from the articulated outlets without inventing deck contact', () => {
  const { run, core, s, deck, jets } = rig();
  jets.forEach(j => { j.on = false; });
  deck.nozzle = 0;
  core.tv = { flying: 1, gimbalYaw: 5 };
  core.systems = { bias: 1 };
  const a = run();
  const bell = mouth(1, { gimbalYaw: 5 * Math.PI / 180 });
  assert.equal(a.fire.length, 1);
  close(a.fire[0].at.y, bell.p[2] + (3 + 5 * s.throttle) * bell.d[2]);
  assert.equal(a.strike[2], 0);
  assert(a.hot.every(x => x === 0) && a.sway.every(x => x === 0));
  s.prop = 0;
  assert.deepEqual(run().fire, []);
});

test('A banked craft uses body points, and pressure spread over a larger area preserves brightness', () => {
  const { run, axes, jets, g } = rig();
  const down = axes.down, right = axes.right;
  axes.down = down.map((v, i) => (v - right[i]) * Math.SQRT1_2);
  axes.right = right.map((v, i) => (v + down[i]) * Math.SQRT1_2);
  const a = run();
  close(a.strike[1], -3 * Math.SQRT1_2);
  jets[0].radius *= 2;
  jets[0].wash /= 2;
  g.impulse = 1e8; // lifetime counter, not a frame's thrust or heat
  const b = run();
  close(a.fire[0].light[2], b.fire[0].light[2]);
  close(a.strike[2], b.strike[2]);
  jets[0].gap = 85;
  assert(run().strike[2] < b.strike[2]);
});

test('Blast drops with distance to the assigned pad and moves the nearer diagonal pair more', () => {
  const { run, jets, deck } = rig();
  jets[1].on = jets[2].on = false;
  jets[0].point = [44, -3, 57];
  const near = run().sway;
  jets[0].point[2] *= -1;
  const across = run().sway;
  assert(Math.abs(near[0]) > Math.abs(across[0]) && Math.abs(near[2]) < Math.abs(across[2]));
  deck.pad = 2;
  const far = run().sway;
  far.forEach((v, i) => assert(Math.abs(v) < .15 * Math.abs(across[i])));
});

test('Pad 2 live and packed film agree on three lamps and wash without changing the flight', async () => {
  const core = await vessel();
  start(core, 6);
  mountSurface17(core);
  core.step(3050);
  const { s, ground17 } = core, before = core.hash(), draw = output();
  const P = [s.siteE, s.siteN, s.siteU], axes = bodyAxes([s.qw, s.qx, s.qy, s.qz]);
  const live = draw(core, P, axes), replay = draw({ ...core, ground17: filmOf(ground17) }, P, axes);
  assert.equal(live.fire.length, 3);
  assert(live.strike[2] > .1);
  for (const [i, lamp] of live.fire.entries()) {
    close(lamp.light[2], replay.fire[i].light[2], .0001);
    close(lamp.at.distanceTo(replay.fire[i].at), 0);
  }
  live.strike.forEach((v, i) => close(v, replay.strike[i]));
  live.hot.forEach((v, i) => close(v, replay.hot[i]));
  live.sway.forEach((v, i) => close(v, replay.sway[i]));
  assert.equal(core.hash(), before);
  core.step(400);
  const stopped = draw(core, [s.siteE, s.siteN, s.siteU], bodyAxes([s.qw, s.qx, s.qy, s.qz]));
  assert(core.deck.onDeck && !s.crashed);
  assert.equal(stopped.fire.length, 0);
  assert(stopped.steam[2] > .3);
  close(stopped.steam[0], 17.6);
});
