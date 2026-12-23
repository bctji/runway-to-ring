// The coach (tv-coach.js): flown on the WebAssembly build's core by a script on keys, each figure is called what it is, with
// its numbers, once and after it is over, at a fast page's rate and at a slow one's; and ordinary flight gets no word.
// ORBIT_CORE names another core. MIT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { AUTO, Core, START } from '../src/core.js';
import { bodyAxes, dot, unit } from '../src/frames.js';
import { Coach } from '../src/tv-coach.js';
import { TV_OUT } from '../src/tv-hud.js';

const here = dirname(fileURLToPath(import.meta.url));
const built = resolve(process.env.ORBIT_CORE || join(here, '..', '..', 'build-wasm', 'orbit_core.js'));
const skip = !existsSync(built) && `no WebAssembly core at ${built}`;

// A craft over Dallas (orbit_scene.h's start point) slowed to a speed, the mode on; and a pilot whose every frame is `frame`
// steps long, with the coach listening.
async function aloft(frame) {
  const c = new Core(await createRequire(import.meta.url)(built)());
  c.addBlock('tv', '_oc_tv_out', '_oc_tv_out_len', TV_OUT);
  c.reset(START);
  assert.equal(c.m._oc_scene(1), 1, 'no start point over Dallas');
  c.auto(AUTO.off);
  c.m._oc_tv(1);
  c.read();
  const coach = new Coach(), said = [];
  const nose = () => (Math.asin(dot(bodyAxes([c.s.qw, c.s.qx, c.s.qy, c.s.qz]).fwd, unit([c.s.siteE, c.s.siteN, c.s.siteU + 6371000]))) * 180) / Math.PI;
  const fly = (pitch, roll, yaw, throttle, secs, until) => {
    for (let t = 0; t < secs; t += frame * 0.02) {
      c.controls({ pitch, roll, yaw, throttle, tx: 0, ty: 0, tz: 0, gear: false, brake: 0 });
      c.step(frame);
      const word = coach.feed(c.s, c.tv);
      if (word) said.push(word);
      if (until && until(c.s, c.tv, nose())) return true;
    }
    return !until;
  };
  // slowed by climbing, the throttle well under the weight or it would come to a stand; then level again, and the coach told
  // to forget it
  const slow = (speed) => {
    fly(1, 0, 0, 0.3, 6, (s, t, n) => n > 55 || t.attack > 70);
    fly(0, 0, 0, 0.3, 30, (s) => s.tas < speed + 8);
    fly(-1, 0, 0, 0.9, 6, (s, t, n) => n < 22);
    for (let i = 0; i < 30; i++) fly(Math.abs(nose() - 6) < 2 ? 0 : Math.max(-0.4, Math.min(0.4, (6 - nose()) * 0.06)), 0, 0, c.s.tas < speed ? 1 : 0.3, 0.2);
    coach.reset();
    said.length = 0;
  };
  return { c, fly, slow, said, nose };
}

const figures = {
  cobra: { fly: ({ fly }) => { fly(1, 0, 0, 0.8, 4, (s, t) => t.attack > 80); fly(0, 0, 0, 0.8, 1.4); fly(-1, 0, 0, 0.9, 4, (s, t, n) => n < 26 && Math.abs(s.roll) < 90); fly(0, 0, 0, 1, 4); }, says: /^A (8|9|10|11)\d?° cobra, held for \d\.\d s: \d+ to \d+ m\/s$/ },
  somersault: { fly: ({ fly }) => { let deg = 0; fly(1, 0, 0, 1, 9, (s, t) => { deg += t.pitchRate * 0.02 * (figures.frame || 1); return deg > 335; }); fly(0, 0, 0, 1, 5); }, says: /^A somersault, right over the tail, in [5-8]\.\d s/ },
  round: { fly: ({ fly }) => { let deg = 0; fly(0, 0, 1, 1, 12, (s, t) => { deg += t.yawRate * 0.02 * (figures.frame || 1); return deg > 345; }); fly(0, 0, 0, 1, 5); }, says: /^Once right round the horizon in \d+\.\d s/ },
  back: { fly: ({ fly }) => { let deg = 0; fly(1, 0, 0, 1, 9, (s, t, n) => { deg += t.pitchRate * 0.02 * (figures.frame || 1); return deg > 140 && n < 35; }); fly(0, 1, 0, 1, 5, (s) => Math.abs(s.roll) < 35); fly(0, 0, 0, 1, 14); }, says: /^Back the way you came: the nose round in \d\.\d s, and the craft inside \d{3} m$/ },
  roll: { fly: ({ fly }) => { let deg = 0; fly(0, 1, 0, 0.7, 5, (s, t) => { deg += t.rollRate * 0.02 * (figures.frame || 1); return deg > 335; }); fly(0, 0, 0, 0.7, 3); }, says: /^A roll in [2-4]\.\d s$/ },
  stand: { fly: ({ fly, c }) => { fly(1, 0, 0, c.tv.hover, 5, (s, t, n) => n > 72); fly(0, 0, 0, c.tv.hover, 40, (s, t) => t.hang > 0.5 && s.tas < 3); fly(0, 0, 0, c.tv.hover, 8); fly(0, 0, 0, 1, 4); }, says: /^Stood on the thrust for (\d|1\d) s$/ },
};

test('each figure is called what it is, once, when it is over; at fifty frames a second and at ten', { skip, timeout: 240000 }, async () => {
  for (const frame of [1, 5]) {
    figures.frame = frame;
    for (const [name, f] of Object.entries(figures)) {
      if (name === 'frame') continue;
      const pilot = await aloft(frame);
      pilot.slow(name === 'roll' ? 140 : 105);
      f.fly(pilot);
      const own = pilot.said.filter((w) => f.says.test(w));
      if (process.env.HEAR) console.log(`${50 / frame} a second  ${pilot.said.join('  |  ')}`);
      assert.equal(own.length, 1, `${name}, ${50 / frame} frames a second: said ${JSON.stringify(pilot.said)}`);
      assert.ok(pilot.said.length <= 2, `${name}: too much said, ${JSON.stringify(pilot.said)}`);
    }
  }
});

test('ordinary flight gets no word, nor the way back, nor a gap in time', { skip, timeout: 120000 }, async () => {
  const pilot = await aloft(2);
  pilot.slow(140);
  for (let i = 0; i < 6; i++) { pilot.fly(0.3, 0.2, 0, 0.7, 1.2); pilot.fly(-0.3, -0.2, 0, 0.7, 1.2); pilot.fly(0, 0, 0, 0.6, 1.5); }
  assert.deepEqual(pilot.said, []);
  // switched off past the stall: the way back is not the pilot's figure
  pilot.fly(1, 0, 0, 0.9, 5, (s, t) => t.attack > 80);
  pilot.c.m._oc_tv(0);
  pilot.fly(0, 0, 0, 0.9, 25);
  assert.deepEqual(pilot.said, []);
  const coach = new Coach();
  assert.equal(coach.feed({ ...pilot.c.s }, { ...pilot.c.tv, flying: 1, back: 0 }), '');
  assert.equal(coach.feed({ ...pilot.c.s, t: pilot.c.s.t + 500 }, { ...pilot.c.tv, flying: 1, back: 0, attack: 90 }), '', 'time skipped: nothing is known of it');
});
