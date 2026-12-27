// fd-goal.js — the flight director's goal on the page, without a browser (orbit_fd.h): the goals a person can say, the
// names of the core's readouts of them (oc_fd_out), and the one line that says what comes next: where the craft is on
// the way, what to do with the hands now, or the one thing to do where there is nothing to chase. fd-view.js draws it;
// test/fd-goal.test.mjs holds the names to the header. MIT.

import { AUTO, SAS } from './core.js';
import { FD_PH, fdLabel } from './fd-hud.js';

// orbit_fd.h's OC_FDO_*, in its order
export const FDO = ['goal', 'leg', 'no', 'arrived', 'act', 'hand', 'reach', 'marginKg', 'orbitKg', 'instead', 'toPitch', 'toHdg', 'toBank', 'toThrottle', 'yaw', 'hold', 'pushX', 'pushY', 'pushZ', 'dvX', 'dvY', 'dvZ', 'closeWant', 'closing', 'toGo',
  'attRoll', 'attPitch', 'attYaw'];

// OC_FD_GOAL_*, OC_FD_LEG_*, OC_FD_NO_*, OC_FD_ACT_*
export const GOAL = { crew: 0, none: 1, orbit: 2, dock: 3, pad: 4, home: 5 };
export const LEG = { none: 0, climb: 1, rendezvous: 2, dock: 3, wayIn: 4, deck: 5, letGo: 6, lift: 7, home: 8, arrived: 9 };
export const NO = { none: 0, wayYet: 1, cueYet: 2, crashed: 3, act: 4, propellant: 5 };
export const ACT = { none: 0, letGo: 1, callAutoland: 2, callDeck: 3, callWayOut: 4, callTakeoff: 5 };

// The phases the docking and the way to a pad add to fd-hud.js's (OC_FD_PH_DK_*, OC_FD_PH_AL_TRANSFER)
export const FD_PH_MORE = { dkTransfer: 22, dkAlign: 23, dkClose: 24, alTransfer: 25 };
export const phaseLabel = (phase) => fdLabel(phase);

// What the key steps through, and what each is called. The first is the page's at every start that is a flight to
// somewhere: no goal said, and the director as it has always been, following what the crew would do. At a start that is
// a place to fly about in, the page says "no goal" by itself.
export const GOAL_ORDER = [GOAL.crew, GOAL.orbit, GOAL.dock, GOAL.pad, GOAL.home, GOAL.none];
export const GOAL_NAMES = { [GOAL.crew]: 'THE CREW\'S WAY', [GOAL.none]: 'NO GOAL', [GOAL.orbit]: 'ORBIT', [GOAL.dock]: 'THE DOCK', [GOAL.pad]: 'A PAD IN THE RING', [GOAL.home]: 'HOME · 17C' };
export const GOAL_SAID = {
  [GOAL.crew]: 'Goal: none said. The flight director shows what the crew would do',
  [GOAL.none]: 'No goal: only flying. The flight director is put away',
  [GOAL.orbit]: 'Orbit · match your controls to the director.',
  [GOAL.dock]: 'Hub dock · approach cues begin within reach of the Ring. Long-range transfer has no director yet.',
  [GOAL.pad]: 'Ring pad · crew transfer to the landing path. Long-range transfer has no director yet.',
  [GOAL.home]: 'Home · follow the director to runway 17C.',
};
export const nextGoal = (goal) => GOAL_ORDER[(GOAL_ORDER.indexOf(Math.round(goal)) + 1) % GOAL_ORDER.length];

const HOLD_KEYS = { [SAS.target]: ['4', 'HOLD', 'the nose on the Ring'], [SAS.port]: ['5', 'HOLD', 'on the port, turning with it'], [SAS.deck]: ['6', 'HOLD', 'the deck\'s'] };

// Which way to push, in a pilot's words, from the velocity wanting along the craft's axes (m/s): ahead or back (I K),
// left or right (J L), up or down (U M). Nothing under a fiftieth of a metre a second: that is on the cue.
export const DEAD = 0.02;
export function pushWords(f, touch = false) {
  const parts = [];
  const say = (v, plus, minus, keyPlus, keyMinus) => {
    if (Math.abs(v) < DEAD) return;
    parts.push(`${v > 0 ? plus : minus} ${Math.abs(v) < 10 ? Math.abs(v).toFixed(2) : Math.abs(v).toFixed(0)}${touch ? '' : ` (${v > 0 ? keyPlus : keyMinus})`}`);
  };
  say(f.dvX, 'ahead', 'back', 'I', 'K');
  say(f.dvY, 'right', 'left', 'L', 'J');
  say(f.dvZ, 'down', 'up', 'M', 'U');
  return parts;
}
const metres = (m) => (m >= 10000 ? `${(m / 1000).toFixed(0)} km` : m >= 1000 ? `${(m / 1000).toFixed(1)} km` : `${m.toFixed(m < 20 ? 1 : 0)} m`);

// The goal's line: its name, and what comes next. s the flight's readouts, f the goal's (FDO), touch for a phone's
// words (buttons, not keys). null where nothing is to be said: no goal said, or only flying.
//   tone: 'cue' (there is something to chase), 'act' (one thing to do), 'wait' (a crew flies), 'no' (no way), 'there'
export function goalLine(s, f, touch = false, hand = null) {
  const goal = Math.round(f.goal);
  if (goal === GOAL.crew || goal === GOAL.none) return null;
  const name = GOAL_NAMES[goal], leg = Math.round(f.leg), no = Math.round(f.no), act = Math.round(f.act), auto = Math.round(s.auto);
  const key = (k, button) => (touch ? button : k);
  if (s.crashed > 0.5 || no === NO.crashed) return { name, next: 'the craft is wrecked', tone: 'no' };
  if (f.arrived > 0.5 || leg === LEG.arrived) {
    if (goal === GOAL.orbit && auto === AUTO.off && hand?.throttle > 0.001) return { name, next: `Speed reached · cut throttle now${touch ? '' : ' (X)'}`, tone: 'act' };
    return { name, next: goal === GOAL.orbit ? 'Orbit reached' : 'there', tone: 'there' };
  }
  // out of reach with the propellant aboard: said before anything else, with what can be had instead
  if (f.reach === 0) {
    const short = Math.max(10, Math.round(-f.marginKg / 10) * 10), instead = Math.round(f.instead);
    return { name, next: `out of reach: about ${short} kg of propellant short${instead ? ` · ${GOAL_NAMES[instead].toLowerCase().replace(' · 17c', '')} can be had: ${key('8', 'GOAL')}` : ''}`, tone: 'no' };
  }
  if (no === NO.wayYet || leg === LEG.rendezvous) return { name, next: `no way from here yet: the Ring is ${metres(s.ringRange)} off · no long-range transfer cues`, tone: 'no' };
  if (auto !== AUTO.off) {
    if (f.hand > 0.5) return { name, next: `the crew is flying: ${key('Space', 'CREW')} to take it, the cues are yours from here`, tone: 'wait' };
    return { name, next: 'the crew is flying this stretch: no hand can', tone: 'wait' };
  }
  if (no === NO.propellant) return { name, next: 'not enough propellant for the way in: home instead', tone: 'no' };
  if (no === NO.act) {
    const acts = {
      [ACT.letGo]: `let go of the port: ${key('P', 'DOCK')}`,
      [ACT.callAutoland]: `out into the wheel is the crew's: call it, ${key('Shift-C', 'AUTOLAND')}, and take it back at the fix`,
      [ACT.callDeck]: `the deck's landing is the crew's: call it, ${key('C', 'LAND')}`,
      [ACT.callWayOut]: `up and out is the crew's: call it, ${key('7', 'TAKE OFF')}`,
      [ACT.callTakeoff]: `up and out is the crew's: call it, ${key('7', 'TAKE OFF')}`,
    };
    return { name, next: acts[act] || 'nothing to chase here', tone: 'act' };
  }
  if (!(s.fdValid > 0.5)) return { name, next: no === NO.cueYet ? 'no cue for this stretch yet' : 'no cue', tone: 'no' };
  const phase = Math.round(s.fdPhase), label = phaseLabel(phase);
  if (f.hold > 0.5) {   // a stretch flown by the small thrusters, or in the deck's hold
    const hold = Math.round(f.hold), want = HOLD_KEYS[hold];
    if (want && Math.round(s.sas) !== hold) return { name, next: `${label}: set the hold ${want[2]}, ${key(want[0], want[1])}`, tone: 'act' };
    if (hold === SAS.deck) return { name, next: `${label}: stick and lever to the velocity asked for`, tone: 'cue' };
    const push = pushWords(f, touch);
    const closing = f.toGo > 0 ? `closing ${f.closing.toFixed(f.closeWant < 2 ? 2 : 1)} of ${f.closeWant.toFixed(f.closeWant < 2 ? 2 : 1)} m/s, ${metres(f.toGo)}` : '';
    return { name, next: `${label}: ${push.length ? `push ${push.join(', ')}` : 'hands off'}${closing ? ` · ${closing}` : ''}`, tone: 'cue' };
  }
  const gear = s.fdGear > 0.5 !== s.gear > 0.5 ? ` · gear ${s.fdGear > 0.5 ? 'down' : 'up'}${touch ? '' : ' (G)'}` : '';
  const rudder = Math.abs(f.yaw) > 0.15 ? ` · rudder ${f.yaw > 0 ? 'right' : 'left'}${touch ? '' : ` (${f.yaw > 0 ? 'E' : 'Q'})`}` : '';
  if (phase === FD_PH.hold) return { name, next: `HOLD: brakes off in ${Math.max(0, s.window).toFixed(0)} s, then chase the bars and the throttle's caret`, tone: 'cue' };
  if (phase === FD_PH.orbit) return { name, next: 'ORBIT: the engine off', tone: 'cue' };
  return { name, next: `${label}: the nose to the bars, the throttle to its caret (${(s.fdThrottle * 100).toFixed(0)} %)${gear}${rudder}`, tone: 'cue' };
}

// The thrusters' cue as the docking reticle draws it, in pixels from its middle for a reticle R to its edge: an arrow
// the way to push across the craft (x right, y down, as the pilot sees it: the craft's y is its right wing and its z its
// belly), on a soft scale that is half way out at half a metre a second; and how far along a bar the closing speed
// stands and should stand, from nought at its foot to `top` m/s at its head. null where there is none to draw.
export function thrusterCue(s, f, R) {
  if (!(s.fdValid > 0.5) || !(f.hold > 0.5) || Math.round(f.hold) === SAS.deck) return null;
  const across = Math.hypot(f.dvY, f.dvZ), k = across > 1e-9 ? (R * 0.9) / (across + 0.5) : 0;
  const top = Math.max(0.5, 1.25 * Math.max(Math.abs(f.closeWant), Math.abs(f.closing)));
  return {
    arrow: [f.dvY * k, f.dvZ * k],
    across,
    ahead: f.dvX,
    bar: { want: Math.max(-0.2, Math.min(1, f.closeWant / top)), has: Math.max(-0.2, Math.min(1, f.closing / top)), top },
    onIt: across < DEAD && Math.abs(f.dvX) < DEAD,
  };
}
