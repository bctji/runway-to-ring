// The challenges: each can be won by hand, from its start point, by a made-up pilot who reads what a person reads and moves
// what a person moves; each is lost the ways its judge says; the score is the flight's, the same each time, and more for
// flying it better; the best is kept, and a page that may keep nothing goes on. The last test plays them on the built page,
// with Playwright's Chromium; the others need the core as WebAssembly. MIT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CHALLENGES, GATES, GATE_R, Judge, STORE, challengeOf, fmtTime, keepBest, loadBests, medal, padAlong, share, through } from '../src/challenges.js';
import { AUTO, Core, RING, SAS } from '../src/core.js';
import { DECK_OUT } from '../src/deck-hud.js';
import { DOCK_OUT } from '../src/dock-hud.js';
import { handsFor } from '../src/scenes-cards.js';

const here = dirname(fileURLToPath(import.meta.url)), require = createRequire(import.meta.url);
const built = resolve(process.env.ORBIT_CORE || join(here, '..', '..', 'build-wasm', 'orbit_core.js'));
const noCore = !existsSync(built) && `no module at ${built}: build it first`;
const D = Math.PI / 180, clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v)), wrap = (a) => ((((a + 540) % 360) + 360) % 360) - 180;
// the way home's readouts by name, as return-view.js has them (which draws, with three.js): its own test holds them to the header
const RET_OUT = readFileSync(join(here, '..', 'src', 'return-view.js'), 'utf8').match(/export const RET_OUT = \[([^\]]+)\]/)[1].match(/\w+/g);

async function core() {
  const c = new Core(await require(built)());
  c.reset();
  c.addBlock('deck', '_oc_deck_out', '_oc_deck_out_len', DECK_OUT);
  c.addBlock('dock', '_oc_dock_out', '_oc_dock_out_len', DOCK_OUT);
  c.addBlock('ret', '_oc_return_out', '_oc_return_out_len', RET_OUT);
  return c;
}

// ---- made-up pilots: ten times a second, from what is on the screen, the stick, the throttle and the keys ----
const PILOTS = {
  // the thrusters' keys: in as fast as the way left allows, kept in the middle
  dock({ dock: d }, h) {
    const key = (e) => (e > 0.015 ? 1 : e < -0.015 ? -1 : 0);
    h.tx = key(clamp(0.05 * d.gap, 0.1, 1.5) - d.closing);
    h.ty = key(clamp(-0.3 * d.offY, -0.5, 0.5) - d.rateY);
    h.tz = key(clamp(-0.3 * d.offZ, -0.5, 0.5) - d.rateZ);
  },
  // the deck's hold: along the line to pad 3, slower as it nears, and down once it is still
  pad({ deck: d }, h, { fast = 10 }) {
    const to = padAlong(2) - d.sectorS;
    h.pitch = -clamp(to * 0.12, -fast, fast) / 10;
    h.roll = clamp(-d.c * 0.02, -0.4, 0.4);
    h.throttle = Math.abs(to) > 0.6 || Math.abs(d.along) > 0.3 ? 0.5 : d.height > 6 ? 0.2 : 0.42;
  },
  // the glide: the nose where it keeps the speed; what is too high flown off by turning from side to side across the line;
  // then the gear, a flare, and the brakes
  glide({ s }, h, { m, speed = 115, keep = 260 }) {
    const c = Math.cos(0.3 * D), n = Math.sin(0.3 * D), along = -(s.siteN * c + s.siteE * n), off = -(s.siteE * c - s.siteN * n);   // m past the threshold; to the right of the line
    const was = m.was || [along - s.tas * 0.1, off, s.t - 0.1], dt = Math.max(1e-3, s.t - was[2]);
    m.was = [along, off, s.t];
    const drift = (off - was[1]) / dt, on = (along - was[0]) / dt, angle = Math.atan2(drift, Math.max(20, on)) / D;
    if (s.onGround > 0.5) {
      h.pitch = clamp(-s.pitch / 10, -0.6, 0.3);
      h.roll = 0;
      h.yaw = clamp(-off * 0.03 - drift * 0.15, -1, 1);
      h.brake = s.tas < 90 ? 1 : 0;
      return;
    }
    if (s.alt < 450) h.gear = true;
    const over = s.alt - (285 - along) / 5.75;                               // m too high, by the craft's own glide
    if (over < keep || s.alt < 900) m.side = 0;                              // the way back to the line takes some of it
    else m.side = !m.side ? 1 : off * m.side > 450 ? -m.side : m.side;
    const course = m.side ? 48 * m.side : clamp(-off * 0.09, -40, 40);
    const low = s.alt < 75, bank = clamp((course - angle) * 1.6, low ? -10 : -48, low ? 10 : 48);
    h.roll = clamp((bank - s.roll) / 16, -1, 1);
    // the flare: a sink that goes with the height, had by the attack that lifts a little more than the weight
    const sink = -clamp((s.alt - 3) * 0.27, 0.7, 24), more = clamp((sink - s.vs) * 0.8, -3, 4), attack = 4.8 * (122 / s.tas) ** 2 * (1 + more / 9.81);
    const nose = low ? Math.asin(s.vs / s.tas) / D + attack : clamp((s.tas - speed - (m.side ? 0 : clamp(over * 0.35, 0, 45))) * 0.8, -12, 10) - 5;   // the last of it: faster, which is steeper
    h.pitch = clamp((nose - s.pitch) * (low ? 0.3 : 0.1), -1, 1);
  },
  // the rings: along a smooth way through them, the bank for the bend a little ahead
  slalom({ s }, h, { speed = 170, judge }) {
    const line = [-Math.sin(126 * D), -Math.cos(126 * D)], right = [line[1], -line[0]], X = 17000;
    const at = (e, n) => [X + e * line[0] + n * line[1], e * right[0] + n * right[1]];
    const pts = [[0, 0, 3000], ...GATES.map((g) => [...at(g.at[0], g.at[1]), g.at[2]]), [21000, 0, 160]];
    const way = (x) => {
      let i = 0;
      while (i < pts.length - 2 && x > pts[i + 1][0]) i++;
      const [a, b] = [pts[i], pts[i + 1]], u = clamp((x - a[0]) / (b[0] - a[0]), 0, 1), k = Math.PI / (b[0] - a[0]);
      const f = (j) => a[j] + ((b[j] - a[j]) * (1 - Math.cos(Math.PI * u))) / 2, f1 = (j) => ((b[j] - a[j]) * k * Math.sin(Math.PI * u)) / 2, f2 = (j) => ((b[j] - a[j]) * k * k * Math.cos(Math.PI * u)) / 2;
      return { y: f(1), y1: f1(1), y2: f2(1), z: a[2] + (b[2] - a[2]) * u, z1: (b[2] - a[2]) / (b[0] - a[0]) };
    };
    const [x, y] = at(s.siteE, s.siteN), m = judge.run.pilot || (judge.run.pilot = {}), was = m.was || [x - s.tas * 0.1, y, s.siteU, s.t - 0.1], dt = Math.max(1e-3, s.t - was[3]);
    m.was = [x, y, s.siteU, s.t];
    const vy = (y - was[1]) / dt, vx = Math.max(50, (x - was[0]) / dt), vz = (s.siteU - was[2]) / dt, w = way(x + vx * 0.9), v = way(x);
    const a = vx * vx * w.y2 + 0.13 * (v.y - y) + 0.6 * (v.y1 * vx - vy);
    h.roll = clamp((clamp(Math.atan(a / 9.81) / D, -68, 68) - s.roll) / 18, -1, 1);
    // the nose: along the way it goes, and over it by the attack that carries the craft and bends the way up or down
    const more = clamp((v.z1 * vx + 0.2 * (v.z - s.siteU) - vz) * 0.7, -4, 5);
    h.pitch = clamp((Math.asin(clamp(vz / s.tas, -1, 1)) / D + (3.6 * (200 / s.tas) ** 2) * (1 + more / 9.81) - s.pitch) * 0.25, -1, 1);
    h.throttle = clamp(0.3 + (speed - s.tas) * 0.05, 0, 1);
  },
};

// Flies one, by its pilot, till the judge is done: steps of the core's own, the hands moved every fifth of them.
async function fly(id, how = {}, shared = null) {
  const c = shared || await core(), task = challengeOf(id);
  assert.equal(c.m._oc_scene(task.scene), 1, `${id}: its start point`);
  c.read();
  const h = handsFor(c.s, c.deck, SAS), now = { s: c.s, dock: c.dock, deck: c.deck, ret: c.ret }, judge = new Judge(task, now), o = { m: {}, ...how, judge };
  const from = c.s.t;
  let g = 0, said = '';
  while (!judge.watch(now) && c.s.t - from < 900) {
    said = judge.line(now);
    assert.doesNotMatch(said, /NaN|undefined|Infinity/, `${id}: "${said}"`);
    if (!how.hands) PILOTS[id](now, h, o);
    else how.hands(now, h, o);
    c.controls(h);
    c.step(5);
    g = Math.max(g, c.s.g);
  }
  return { ...(judge.over || { lost: 'never over' }), took: c.s.t - from, g, run: judge.run, c };
}
const told = (r) => (r.lost ? r.lost : `${r.points}: ${r.parts.map(([w, n]) => `${w} ${n}`).join(', ')}`);

export { PILOTS, fly, core, told };
