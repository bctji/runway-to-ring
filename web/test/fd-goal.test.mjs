// The flight director's goal on the page (src/fd-goal.js), without a browser: its names are the header's, its line says what
// comes next and never nothing where a goal is said, and the thrusters' cue points the way the keys push. MIT.

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { ACT, FDO, GOAL, GOAL_NAMES, GOAL_ORDER, GOAL_SAID, LEG, NO, goalLine, nextGoal, pushWords, thrusterCue } from '../src/fd-goal.js';
import { FD_PH, fdLabel } from '../src/fd-hud.js';

const header = readFileSync(new URL('../../core/orbit_fd.h', import.meta.url), 'utf8');
// the names of an enum's members that begin with a prefix, in the header's order
const members = (prefix) => [...header.matchAll(new RegExp(`^\\s+(${prefix}[A-Z_0-9]+)\\b`, 'gm'))].map((m) => m[1]);

test('the readouts, the goals, the legs, the reasons and the acts are the header\'s, in its order', () => {
  const lower = (names, prefix) => names.map((n) => n.slice(prefix.length).toLowerCase().replace(/_([a-z])/g, (m, c) => c.toUpperCase()));
  const fdo = lower(members('OC_FDO_').filter((n) => n !== 'OC_FDO_COUNT'), 'OC_FDO_').map((n) => n.replace(/Deg$/, ''));
  assert.deepEqual(fdo, FDO);
  const same = (prefix, obj, skip = []) => {
    const names = lower(members(prefix).filter((n) => !skip.includes(n)), prefix);
    assert.deepEqual(names, Object.keys(obj), prefix);
    Object.values(obj).forEach((v, i) => assert.equal(v, i, `${prefix}${names[i]}`));
  };
  same('OC_FD_GOAL_', GOAL, ['OC_FD_GOAL_COUNT']);
  same('OC_FD_LEG_', LEG);
  same('OC_FD_NO_', NO);
  same('OC_FD_ACT_', ACT);
  const phases = members('OC_FD_PH_');
  assert.equal(phases.length, 26);
  for (let i = 1; i < phases.length; i++) assert.ok(fdLabel(i).length > 0, `${phases[i]} has no words`);
  assert.equal(phases.indexOf('OC_FD_PH_AL_DESCEND'), FD_PH.al_descend);
});

test('the key goes round every goal, and each has a name and words', () => {
  let g = GOAL.crew;
  const seen = [];
  for (let i = 0; i < GOAL_ORDER.length; i++) { seen.push(g); g = nextGoal(g); }
  assert.equal(g, GOAL.crew);
  assert.deepEqual([...seen].sort(), Object.values(GOAL).sort());
  for (const v of Object.values(GOAL)) { assert.ok(GOAL_NAMES[v]); assert.ok(GOAL_SAID[v]); }
});

const flight = (over = {}) => ({ auto: 0, sas: 0, crashed: 0, fdValid: 1, fdPhase: FD_PH.ascent, fdThrottle: 1, fdGear: 0, gear: 0, window: 0, ringRange: 662000, ...over });
const said = (over = {}) => ({ goal: GOAL.dock, leg: LEG.climb, no: 0, arrived: 0, act: 0, hand: 0, reach: 1, marginKg: 4000, orbitKg: 4388, instead: 0, toPitch: 0, toHdg: 0, toBank: 0, toThrottle: 0, yaw: 0, hold: 0, pushX: 0, pushY: 0, pushZ: 0, dvX: 0, dvY: 0, dvZ: 0, closeWant: 0, closing: 0, toGo: 0, ...over });

test('no goal said, or only flying: no line', () => {
  assert.equal(goalLine(flight(), said({ goal: GOAL.crew })), null);
  assert.equal(goalLine(flight(), said({ goal: GOAL.none })), null);
});

test('with a goal said there is always a line: a cue, an act, a wait, or why not', () => {
  const climb = goalLine(flight(), said());
  assert.equal(climb.name, 'THE DOCK');
  assert.match(climb.next, /ASCENT.*bars.*caret \(100 %\)/);
  assert.equal(climb.tone, 'cue');
  assert.match(goalLine(flight({ fdGear: 1 }), said()).next, /gear down \(G\)/);
  assert.match(goalLine(flight({ fdPhase: FD_PH.roll }), said({ yaw: -0.4 })).next, /rudder left \(Q\)/);
  assert.doesNotMatch(goalLine(flight({ fdPhase: FD_PH.roll }), said({ yaw: 0.1 })).next, /rudder/);
  assert.match(goalLine(flight({ fdValid: 0 }), said({ leg: LEG.rendezvous, no: NO.wayYet })).next, /no way from here yet: the Ring is 662 km off/);
  assert.equal(goalLine(flight({ fdValid: 0 }), said({ leg: LEG.rendezvous, no: NO.wayYet })).tone, 'no');
  assert.match(goalLine(flight({ fdValid: 0 }), said({ goal: GOAL.home, leg: LEG.letGo, no: NO.act, act: ACT.letGo })).next, /let go of the port: P/);
  assert.match(goalLine(flight({ fdValid: 0 }), said({ goal: GOAL.home, leg: LEG.letGo, no: NO.act, act: ACT.letGo }), true).next, /let go of the port: DOCK/);
  assert.match(goalLine(flight({ fdValid: 0 }), said({ goal: GOAL.pad, leg: LEG.wayIn, no: NO.act, act: ACT.callAutoland })).next, /the crew's: call it, Shift-C, and take it back at the fix/);
  assert.match(goalLine(flight({ fdValid: 0 }), said({ goal: GOAL.pad, leg: LEG.wayIn, no: NO.propellant })).next, /not enough propellant.*home instead/);
  assert.match(goalLine(flight({ auto: 7, fdValid: 0 }), said({ goal: GOAL.pad, leg: LEG.wayIn })).next, /the crew is flying this stretch/);
  assert.match(goalLine(flight({ auto: 7, fdValid: 0 }), said({ goal: GOAL.pad, leg: LEG.wayIn, hand: 1 })).next, /Space to take it, the cues are yours/);
  assert.equal(goalLine(flight({ fdValid: 0 }), said({ leg: LEG.arrived, arrived: 1 })).tone, 'there');
  assert.match(goalLine(flight(), said({ reach: 0, marginKg: -1391 })).next, /^out of reach: about 1390 kg of propellant short$/);
  assert.match(goalLine(flight(), said({ goal: GOAL.pad, reach: 0, marginKg: -200, instead: GOAL.home })).next, /out of reach: about 200 kg of propellant short · home can be had: 8/);
  assert.equal(goalLine(flight(), said({ reach: 0, marginKg: -1391 })).tone, 'no');
  assert.match(goalLine(flight(), said({ reach: -1 })).next, /ASCENT/);
  assert.match(goalLine(flight({ crashed: 1 }), said()).next, /wrecked/);
  // every leg and reason, with and without a cue: never an empty line
  for (const leg of Object.values(LEG)) for (const no of Object.values(NO)) for (const valid of [0, 1]) for (const auto of [0, 1, 7]) {
    const l = goalLine(flight({ fdValid: valid, auto }), said({ leg, no }));
    assert.ok(l && l.next.length > 3 && l.name.length > 3, `leg ${leg}, no ${no}`);
  }
});

test('near the Ring the line names the hold, then which way to push', () => {
  const s = flight({ fdPhase: 22, sas: 0 }), f = said({ leg: LEG.dock, hold: 3, dvX: 0.8, dvY: -0.3, dvZ: 0.01, closeWant: 40, closing: 39.2, toGo: 24300 });
  assert.match(goalLine(s, f).next, /TO THE HOLD POINT: set the hold the nose on the Ring, 4/);
  const held = goalLine({ ...s, sas: 3 }, f);
  assert.match(held.next, /push ahead 0\.80 \(I\), left 0\.30 \(J\) · closing 39\.2 of 40\.0 m\/s, 24 km/);
  assert.match(goalLine({ ...s, sas: 3 }, { ...f, dvX: 0, dvY: 0 }).next, /hands off/);
  assert.deepEqual(pushWords({ dvX: -0.1, dvY: 0.05, dvZ: -0.2 }), ['back 0.10 (K)', 'right 0.05 (L)', 'up 0.20 (U)']);
  assert.deepEqual(pushWords({ dvX: 0.019, dvY: 0, dvZ: 0 }), []);
  assert.match(goalLine({ ...s, fdPhase: FD_PH.al_final, sas: 5 }, { ...f, hold: 5 }).next, /FINAL: stick and lever to the velocity asked for/);
});

test('the arrow points the way to push: right wing to the right, belly down, half way out at half a metre a second', () => {
  const s = flight({ fdPhase: 23 });
  const right = thrusterCue(s, said({ hold: 4, dvY: 0.5 }), 100);
  assert.ok(Math.abs(right.arrow[0] - 45) < 1e-9 && right.arrow[1] === 0);
  const up = thrusterCue(s, said({ hold: 4, dvZ: -0.5 }), 100);
  assert.ok(up.arrow[1] < -44 && up.arrow[0] === 0);
  assert.equal(thrusterCue(s, said({ hold: 4 }), 100).onIt, true);
  assert.equal(thrusterCue(s, said({ hold: 0 }), 100), null);
  assert.equal(thrusterCue(s, said({ hold: 5 }), 100), null);   // the deck's hold flies a velocity, not the thrusters
  assert.equal(thrusterCue({ ...s, fdValid: 0 }, said({ hold: 4 }), 100), null);
  const bar = thrusterCue(s, said({ hold: 4, closeWant: 1, closing: 0.5 }), 100).bar;
  assert.ok(bar.want > bar.has && bar.want <= 1);
});
