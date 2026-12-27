// Input-independent checks for the menu and First Light's guidance. MIT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JOBS, nextJob } from '../src/game-jobs.js';
import { bindFlightControls, menuSpeed, nextPlayable, needsSoundGesture } from '../src/welcome.js';
import { firstLightGuide, outsidePass } from '../src/welcome-flight.js';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const first = JOBS.find((j) => j.id === 'first-light');
const pass = first.asks.find((q) => q.ask === 'pass');
const state = { siteE: 0, siteN: -1000, siteU: 170, hdg: 180.3, roll: 0, alt: 170, pitch: 4, vs: 4, tas: 180 };
const hands = { pitch: 0, throttle: 1 };
const cue = (over, stick = false) => firstLightGuide(pass, { ...state, ...over }, hands, 600, stick);

test('an idle visitor keeps the menu and cannot leave the brakes behind', () => {
  let left = 20;
  for (let i = 0; i < 600; i++) left -= 0.1 * menuSpeed(true, false, left);
  assert.ok(left > 1.8 && left <= 2);
  assert.equal(menuSpeed(false, false, left), Infinity);
  assert.equal(menuSpeed(false, true, left), 0);
});

test('all entry routes are present in the offline template, including the XR insertion point', () => {
  assert.deepEqual([...html.matchAll(/data-first="([a-z-]+)"/g)].map((m) => m[1]), ['help', 'pads', 'scene-approach', 'guide-start', 'pad-start', 'sonic', 'scene-loops', 'log', 'places', 'tour-landing', 'tour', 'cruise']);
  for (const marker of ['id="xr-entry-slot"', 'id="sound-invite"', '<!--BODY-->', '<!--SCRIPTS-->']) assert.equal(html.split(marker).length, 2, marker);
});

test('audio prompts distinguish waiting for a gesture from a saved mute', () => {
  for (const state of ['waiting for a key or a tap', 'suspended', 'interrupted']) assert.equal(needsSoundGesture(state), true);
  for (const state of ['off', 'muted', 'failed: unavailable', 'running']) assert.equal(needsSoundGesture(state), false);
});

test('the next job agrees with the log on desktop and never offers a touch-incompatible route on a phone', () => {
  const done = {};
  for (const job of JOBS) {
    assert.equal(nextPlayable(JOBS, done, false), nextJob(done));
    const phone = nextPlayable(JOBS, done, true);
    assert.ok(phone.touch);
    assert.notEqual(nextPlayable(JOBS, done, true, phone), phone);
    done[job.id] = { mark: 3 };
  }
  assert.equal(nextPlayable(JOBS, done, false), nextJob(done));
  assert.ok(nextPlayable(JOBS, done, true).touch);
});

test('First Light coaches lift-off, roll, turn, wings level and descent from the measured attitude', () => {
  assert.equal(cue({ onGround: 1 }), null);
  assert.equal(firstLightGuide({ ask: 'mach' }, state, hands), null);
  assert.match(firstLightGuide(first.asks[0], { ...state, alt: 20, pitch: 12 }, { pitch: 1 }).hint, /Release S/);
  assert.match(cue({}).hint, /Tap A.*left/);
  assert.match(cue({ hdg: 60 }).hint, /Tap D.*right/);
  assert.match(cue({ roll: -35 }).hint, /tap S to turn/);
  const heading = Math.atan2(pass.e, pass.n - state.siteN) * 180 / Math.PI;
  assert.match(cue({ hdg: heading, roll: -20 }).hint, /Tap D.*level/);
  assert.match(cue({ hdg: heading, siteU: 680, alt: 685 }).hint, /Tap W.*lower/);
  assert.match(cue({ hdg: heading, alt: 85, vs: -18 }).hint, /lift/);
  assert.match(cue({ hdg: heading }).hint, /460 m/);
  assert.match(cue({ hdg: heading, roll: -21 }, true).hint, /Stick right.*level/);
  assert.doesNotMatch(cue({}, true).hint, /\b[ASDW]\b/);
});

test('a missed pass reports the best gap to the edge, never a miss while still closing', () => {
  assert.equal(outsidePass(pass, pass.within), '');
  assert.equal(outsidePass(pass, 1e8), '');
  assert.match(outsidePass(pass, pass.within + 10.5), /11 m outside/);
  assert.equal(cue({}).line, undefined);
  assert.match(cue({ siteE: pass.e + 860, siteN: pass.n, hdg: 85 }).line, /140 m outside.*turn back/);
  assert.equal(cue({ siteE: pass.e + 610, siteN: pass.n, hdg: 85 }).line, undefined);
});

test('the flight controls only change on activation and survive motion and clear view', () => {
  const classes = new Set(), attrs = new Map(), label = {};
  const body = { classList: { toggle: (name, value) => value ? classes.add(name) : classes.delete(name) } };
  let blurred = 0;
  const button = Object.assign(new EventTarget(), {
    querySelector: () => label, blur: () => { blurred++; },
    setAttribute: (name, value) => attrs.set(name, value), getAttribute: (name) => attrs.get(name),
  });
  bindFlightControls(button, body);
  const check = (open) => {
    assert.equal(classes.has('controls-open'), open);
    assert.equal(classes.has('alone'), !open);
    assert.equal(attrs.get('aria-expanded'), String(open));
    assert.equal(label.textContent, open ? 'Hide controls' : 'Flight controls');
  };
  for (const open of [false, true]) {
    check(open);
    for (const event of ['pointermove', 'pointerenter', 'focusin', 'keydown', 'pointerdown', 'wheel']) {
      button.dispatchEvent(new Event(event));
      check(open);
    }
    classes.add('clear');
    classes.delete('clear');
    check(open);
    button.dispatchEvent(Object.assign(new Event('click'), { detail: open ? 1 : 0 }));
    check(!open);
  }
  assert.equal(blurred, 1, 'a mouse click gives Space back to the flight');
  assert.match(html, /body:not\(\.controls-open\) #buttons \{ display: none/);
  assert.doesNotMatch(html, /#buttons(?::hover|:focus-within)/);
});
