// The moments the sound's laboratory plays (sound-lab-page.mjs): where the flight is to be brought to, unheard, and what
// then happens while it is heard. All of it is the core's own flight, flown by its crews or by a script of the hands. Each:
// { seconds, start(L), before(L, t) each frame ahead of the core's steps, each(L, t) after them }. MIT.

import { RE, cross, dot, scale, siteAxes, sub, unit } from '../src/frames.js';
import { Nearing } from '../src/score-near.js';
import { Range } from '../src/sound-range.js';
import { SCENE } from '../src/scenes-cards.js';
import { alongShore, crestAhead, greatAt } from '../src/sea-level.js';

// The turn, a quaternion [w, x, y, z], that takes a craft's axes, forward, right and down, to these of the site's.
function turnTo(f, r, d) {
  const w = Math.sqrt(Math.max(0, 1 + f[0] + r[1] + d[2])) / 2, x = Math.sqrt(Math.max(0, 1 + f[0] - r[1] - d[2])) / 2, y = Math.sqrt(Math.max(0, 1 - f[0] + r[1] - d[2])) / 2, z = Math.sqrt(Math.max(0, 1 - f[0] - r[1] + d[2])) / 2;
  return [w, Math.sign(r[2] - d[1] || 1) * x, Math.sign(d[0] - f[2] || 1) * y, Math.sign(f[1] - r[0] || 1) * z];
}

// ---- the walk ------------------------------------------------------------------------------------

function walking(seconds, put, controls, open = false) {
  return {
    seconds,
    start(L) {
      L.toOrbit();
      if (open) { L.core.m._oc_world(L.WORLD.open); L.core.read(); }
      const wc = new L.WalkCore(L.core.m), o = wc.reset(put.place === undefined ? L.PLACE.floor : L.PLACE[put.place]);
      if (put.s !== undefined) wc.put(put.s, put.c);
      L.walk = wc;
      L.look = { heading: put.heading ?? o.heading, pitch: 0 };
      L.ctx.walk = { v: { on: true, core: wc, look: L.look, warp: 1 } };
      L.debt = 0;
    },
    before(L, t) {
      L.debt += L.ctx.dt;
      const n = Math.floor(L.debt * 50 + 1e-9);
      L.debt -= n / 50;
      L.walk.controls({ fwd: 0, right: 0, heading: L.look.heading, pitch: 0, run: false, jump: false, use: false, ...controls(t, L) });
      if (n > 0) L.walk.step(n);
    },
  };
}

// The autoland, taken at its fix and brought to its final: the start point the page has for it (orbit_scene.h).
function approach(L) {
  L.core.m._oc_world(L.WORLD.open);
  if (L.core.m._oc_scene(SCENE.approach) !== 1) L.log('frame: no start point at the autoland\'s fix');
  L.core.auto(L.AUTO.autoland);
  if (Math.round(L.core.s.auto) !== L.AUTO.autoland) L.log(`frame: the autoland is refused, ${L.core.autoland.refused}`);
}

export const MOMENTS = {
  // the core's own flight, flown by the crew
  takeoff: { seconds: 46, start: (L) => L.until((s) => s.t >= 17, 10) },
  climb: { seconds: 60, start: (L) => L.until((s) => s.t >= 60, 10) },
  // through Mach 1 on the crew's climb, with the sound barrier's own part of the sound
  mach1: { seconds: 14, boom: true, start: (L) => { L.until((s) => s.mach >= 0.93 && s.t > 20, 2); } },
  thinning: { seconds: 130, start: (L) => L.until((s) => s.t >= 100, 10) },
  vacuum: { seconds: 15, start: (L) => L.until((s) => s.t >= 400) },
  cutoff: { seconds: 24, start: (L) => { L.until((s) => s.t >= 600); L.until((s) => s.throttle < 0.5, 10); L.until((s) => s.throttle < 0.2, 5); } },
  coast: { seconds: 40, start: (L) => { L.toOrbit(); L.until((s) => s.t >= L.core.s.t + 20); } },
  docking: { seconds: 26, start: (L) => { L.toOrbit(); L.core.auto(L.AUTO.dock); L.until(() => L.core.dock.phase === 3 && L.core.dock.gap < 1.2 && L.core.dock.gap > -1, 25); } },
  deck: { seconds: 55, start: (L) => { L.toOrbit(); L.core.auto(L.AUTO.deck); L.until(() => L.core.deck.phase === L.DECK_PH.glide, 25); L.until(() => L.core.deck.phase > L.DECK_PH.glide || (L.core.deck.planTime > 0 && L.core.deck.planTime < 14), 5); } },
  hover: { seconds: 6, start: (L) => { L.toOrbit(); L.core.auto(L.AUTO.deck); L.until(() => L.core.deck.phase >= L.DECK_PH.hover, 5); } },
  entry: { seconds: 30, start: (L) => { L.toOrbit(); L.core.auto(L.AUTO.return); L.until((s) => s.alt < 300000 && s.vs < 0); L.until((s) => s.alt < (L.args.alt || 68000), 25); } },
  terminal: { seconds: 40, start: (L) => { L.toOrbit(); L.core.auto(L.AUTO.return); L.until((s) => s.alt < 300000 && s.vs < 0); L.until((s) => s.mach < 1.25, 25); } },
  landing: { seconds: 58, start: (L) => { L.toOrbit(); L.core.auto(L.AUTO.return); L.until((s) => s.alt < 300000 && s.vs < 0); L.until((s) => s.alt < 180, 10); } },
  parked: { seconds: 8, start: (L) => L.until((s) => s.t >= 5, 10) },
  // the ear moved about while little sounds: from the cockpit to the chase view and back, muted and not; parked, and coasting in orbit
  about: { seconds: 9, start: (L) => { if (L.args.orbit) { L.toOrbit(); L.until((s) => s.t >= L.core.s.t + 20); } else L.until((s) => s.t >= 5, 10); },
    before: (L, t) => { const v = t < 1.5 || (t > 3 && t < 4.5) || t > 6 ? 1 : 0; L.ctx.state.view = v; if (t > 7 && !L.off) { L.off = true; L.ctx.sound.mute(true); } if (t > 7.6 && !L.back) { L.back = true; L.ctx.sound.mute(false); } } },
  // the throttle stepped from nothing to full and back, on the hold's brakes
  steps: { seconds: 10, start: (L) => { L.until((s) => s.t >= 5, 10); L.core.auto(L.AUTO.off); }, before: (L, t) => { L.ctx.input.hands.throttle = (t > 1 && t < 3) || (t > 5 && t < 5.4) ? 1 : 0; } },
  // the autoland into the open Ring: from a little over its air (args.from, m up) to well after the touch
  openRing: { seconds: 75, start: (L) => { approach(L); L.until(() => L.core.deck.height < (L.args.from || 62), 5); },
    each: (L, t) => { if (L.args.trace && Math.round(60 * t) % 300 === 0) { const a = L.core.ringAir, d = L.core.deck; L.log(`${t.toFixed(0)} s: ${d.height.toFixed(0)} m up, ${a.airspeed.toFixed(0)} m/s, air ${a.sigma.toFixed(3)}, at the bells ${a.nozzleSigma.toFixed(3)}, q ${a.qbar.toFixed(0)} Pa, thrust ${L.core.s.throttle.toFixed(2)}, wing ${L.core.s.alpha.toFixed(0)}`); } } },
  // the way there by the deck's crew, from over the top of the air: out of a vacuum. It says when it is in the air, and how high
  overTop: { seconds: 40, start: (L) => { L.toOrbit(); L.core.m._oc_world(L.WORLD.open); L.core.auto(L.AUTO.deck); L.until(() => L.core.deck.phase >= L.DECK_PH.glide && L.core.deck.height < (L.args.from || 480), 5); },
    each: (L, t) => { if (!L.into && Math.max(L.core.ringAir.sigma, L.core.ringAir.nozzleSigma) > 0) { L.into = true; L.log(`air ${t.toFixed(3)} ${L.core.deck.height.toFixed(1)}`); } } },
  // and the last twenty metres of it alone
  openHover: { seconds: 12, start: (L) => { approach(L); L.until(() => L.core.autoland.phase >= L.AL_PH.hover, 5); } },
  // the great wave, from beside a craft that stands on the platform with its drive stopped: let go by the core for its crest to come args.wave s from now, heard from args.from
  // of them on. The core's own craft is elsewhere: what is read of it is put on the platform here, and of the sea what the core has at the platform; and it is a wreck, as the core has it, once the water
  // is over the deck, lies where it fell, and has the water over its head
  greatWave: { seconds: 150, start: (L) => {
    L.core.m._oc_scene(SCENE.gulf); if (L.core.m._oc_wave(L.args.wave || 170) !== 1) L.log('frame: the wave is refused');
    L.core.read();
    L.until(() => L.core.sea.waveEta <= (L.args.from || 125), 25);
    L.stands = Object.fromEntries(['siteE', 'siteN', 'siteU', 'alt', 'qw', 'qx', 'qy', 'qz', 'pitch', 'roll', 'hdg', 'beta'].map((key) => [key, L.core.s[key]])); },
    each: (L, t) => {
      const k = L.core.sea, [along, aside] = alongShore(0, 0), h = greatAt(k, along, aside)[0];
      if (h > 38 || L.core.rig.gone > 0.5) L.lost = true;
      Object.assign(L.core.s, L.stands, { throttle: L.lost ? 0 : L.args.throttle || 0, onGround: 1, tas: 0, mach: 0, qbar: 0, vs: 0, alpha: 0, g: 1, gear: 1, crashed: L.lost ? 1 : 0, auto: 0 });
      Object.assign(k, { x: 0, y: 0, near: 1, over: (L.args.over || 42) - h, waveAway: k.wave > 0.5 ? along - k.waveCrest - crestAhead(aside) : 0 });
      if (Math.round(60 * t) % 300 === 0) L.log(`${k.waveEta.toFixed(0)} s to the crest: water ${h.toFixed(0)} m, gone ${L.core.rig.gone}`); } },
  // coming nearer: the craft held as it is, and the way to a place halved each nine seconds, from args.from m: the Ring in the quiet above the air (and at 45 s its port), or with args.pass the mountains, at cruise
  nearing: { seconds: 66, start: (L) => {
    const a = L.args;
    if (a.pass) { L.core.m._oc_scene(SCENE.gulf); L.core.read(); const n = new Nearing(L.ctx.START); n.survey(Range.of(L.core.m, L.ctx.START)); L.n = n.at.pass; } else { L.toOrbit(); L.core.auto(L.AUTO.off); L.core.read(); }
    L.hold = true; L.t0 = L.core.s.t; Object.assign(L.core.s, { gear: 0, throttle: a.pass ? a.thr ?? 0.3 : 0, ...(a.pass ? { tas: 200, mach: 0.6, qbar: 22000, onGround: 0 } : {}) }); },
    before: (L, t) => {
      const s = L.core.s, a = L.args, d = (a.from ?? 20e3) * 2 ** (-(a.pass ? t : Math.min(t, 45)) / 9);
      s.t = L.t0 + t;
      if (a.pass) Object.assign(s, { siteE: L.n[0] + d, siteN: L.n[1], siteU: L.n[2] + 700, alt: 3000 });
      else { Object.assign(s, { ringE: s.siteE + d, ringN: s.siteN, ringU: s.siteU, ringRange: d }); L.core.dock.docked = t > 45 ? 1 : 0; } } },
  // between the gorge's walls, args.along m into the Way, args.up over the river and args.off to the right of its middle, the nose along it: carried through at args.v m/s, or held there; half
  // throttle, and from args.cut s on none. args.nowhere: the same, with no mountains about
  gorge: { seconds: 12, start: (L) => {
    const a = L.args, m = L.core.m, p = m._oc_range_way_out() / 8, n = m._oc_range_way_out_len(), w = m.HEAPF64.slice(p, p + n), A = siteAxes(37.5, -105.5), S = siteAxes(L.ctx.START.lat, L.ctx.START.lon), site = (v) => [dot(v, S.east), dot(v, S.north), dot(v, S.up)];
    L.until((s) => s.tas > 120 && s.onGround < 0.5, 5); L.core.auto(L.AUTO.off); L.core.read(); L.hold = true;
    let i = 0;
    L.put = (along) => {
      while (i < n - 16 && w[i + 13] < along) i += 8;
      const f = Math.min(1, Math.max(0, (along - w[i + 5]) / (w[i + 13] - w[i + 5]))), at = (k) => w[i + k] + (w[i + 8 + k] - w[i + k]) * f, long = Math.hypot(at(6), at(7)), hx = at(6) / long, hy = at(7) / long, x = at(0) + hy * (a.off || 0), y = at(1) - hx * (a.off || 0), alt = at(2) + (a.up ?? 120);
      const q = [0, 1, 2].map((k) => A.up[k] * Math.sqrt(1 - (x * x + y * y) / RE ** 2) + (A.east[k] * x) / RE + (A.north[k] * y) / RE), up = site(q), P = scale(up, RE + alt), ahead = site([0, 1, 2].map((k) => A.east[k] * hx + A.north[k] * hy)), fwd = unit(sub(ahead, scale(up, dot(ahead, up)))), v = a.v ?? 0;
      const [qw, qx, qy, qz] = turnTo(fwd, cross(fwd, up), scale(up, -1)), nowhere = a.nowhere ? 0 : 1;
      Object.assign(L.core.s, { lat: nowhere * (Math.asin(q[2]) * 180) / Math.PI, lon: nowhere * (Math.atan2(q[1], q[0]) * 180) / Math.PI, alt, siteE: P[0], siteN: P[1], siteU: P[2] - RE, qw, qx, qy, qz, gear: 0, onGround: 0, vs: 0, tas: v, mach: v / 335, qbar: 0.55 * v * v, alpha: v ? 3 : 0, g: 1 });
    };
    L.put(a.along ?? 16000); L.core.s.throttle = a.thr ?? 0.55; },
    before: (L, t) => { const a = L.args, cut = a.cut ?? 4; if (a.v) { L.core.s.t += 1 / 60; L.put((a.along ?? 16000) + a.v * t); } if (a.move) (0, eval)(`(${a.move})`)(L, t); if (t > cut) L.core.s.throttle = Math.max(0, (a.thr ?? 0.55) - (t - cut) * 4); } },
  // down a street: the craft held as it is just off the runway, at 160 m/s, and towers going by on either side; what nerve reads of them made up here as
  // the core works it out (orbit_nerve.h): the nearest solid thing, m off, the way there, m/s past it; and an act called at each it goes by closely
  street: { seconds: 16, start: (L) => { L.until((s) => s.tas > 158 && s.onGround < 0.5, 5); L.core.auto(L.AUTO.off); L.core.read(); L.hold = true; Object.assign(L.core.s, { gear: 0, throttle: L.args.throttle ?? 0.5 });
    L.core.nerve = { on: 1, why: 0, gap: 999, wayE: 0, wayN: 1, wayU: 0, past: 0, hot: 0, links: 0, left: 0, sum: 0, acts: 0, ends: 0, end: 0, endLinks: 0 }; L.core.nerveCalls = { act0: 0, nth0: 0 }; },
    each: (L, t) => {
      const v = STREET_MS, x = v * t, h = (L.core.s.hdg * Math.PI) / 180, right = [Math.cos(h), -Math.sin(h)], n = L.core.nerve, was = { gap: 999, side: 1, k: -1, dx: 0 };
      STREET.forEach(([at, long, side, off], k) => { const dx = Math.max(at - x, 0) - Math.max(x - at - long, 0), gap = Math.hypot(dx, off); if (gap < was.gap && gap < 60) Object.assign(was, { gap, side, k, dx, off }); });
      const g = Math.max(1, was.gap), across = (was.side * (was.off || 1)) / g, along = was.dx / g;
      Object.assign(n, { gap: was.gap, wayE: across * right[0] + along * Math.sin(h), wayN: across * right[1] + along * Math.cos(h), wayU: 0, past: was.k < 0 ? 0 : v * Math.sqrt(Math.max(0, 1 - along * along)), hot: Math.max(0, 1 - was.gap / 40) });
      if (L.args.acts !== 0 && was.k >= 0 && Math.abs(was.dx) < 1 && was.k !== L.told && was.off < 26) { L.told = was.k; n.acts++; n.links = Math.min(9, n.links + 1); n.left = 1; L.core.nerveCalls.act0 = n.links; L.core.nerveCalls.nth0 = 1; L.toldAt = t; }
      n.left = n.links > 0 ? Math.max(0, 1 - (t - (L.toldAt || 0)) / 6) : 0;
      if (n.links > 0 && n.left === 0) { n.ends++; n.end = 1; n.endLinks = n.links; n.links = 0; }
      if (L.args.saved && t > L.args.saved && !L.saved) { L.saved = true; if (n.links > 0) { n.ends++; n.end = 2; n.endLinks = n.links; n.links = 0; } L.core.guard = { on: 1, flying: 1, close: 1 }; }
      if (L.saved && t > L.args.saved + 1.6) L.core.guard.flying = 0;
    } },
  // thrust vectoring by a script of the stick: over the top and round, a snap to the side, a second pull; the speed bled away and won back
  vectoring: { seconds: 30, start: (L) => {
    L.until((s) => s.t >= 62, 10);
    L.core.auto(L.AUTO.off);
    Object.assign(L.ctx.input.hands, { throttle: 0.25, gear: false, brake: 0 });
    L.core.controls(L.ctx.input.hands);
    L.until((s) => s.tas < 190, 10, 6000);
    L.core.m._oc_tv(1);
    L.core.read();
  }, before: (L, t) => {
    const h = L.ctx.input.hands, on = (a, b) => t >= a && t < b;
    h.throttle = t < 1 ? 0.6 : 0.95;
    h.pitch = on(2, 5.5) ? 1 : on(5.5, 6.2) ? -0.5 : on(12, 13.5) ? -1 : on(18, 20) ? 0.8 : 0;
    h.roll = on(8, 9.5) ? 1 : on(15, 16) ? -1 : 0;
    h.yaw = on(10, 11.5) ? 1 : 0;
  } },
  // the pilot's alerts, one after another, over a quiet cabin
  alerts: { seconds: 12, start: (L) => L.until((s) => s.t >= 5, 10), each: (L, t) => { const all = ['gear', 'attack', 'path low', 'path high', 'prop', 'prop last'], k = Math.floor(t / 2); if (k !== L.said && all[k]) { L.said = k; L.ctx.sound.cue('speak', { what: all[k], delay: 0.3 }); } } },
  // the walk, on its own core
  band: walking(20, { s: 1500, c: 120, heading: 0 }, (t) => ({ fwd: t > 2 && t < 12 ? 1 : 0 })),
  canal: walking(12, { s: 1500, c: 34, heading: 0 }, () => ({})),
  lobby: walking(14, { place: 'hatch' }, (t) => ({ fwd: t > 2 && t < 9 ? 1 : 0 })),
  lift: walking(40, { place: 'lift' }, (t) => ({ use: t > 1 && t < 1.2 })),
  // the land and who lives on it, a turn of the wheel at each: in a wood, on a pasture, at a wall's foot by the trams
  wood: walking(142, { s: 5258, c: 250, heading: 0 }, () => ({}), true),
  pasture: walking(142, { s: 10626, c: 164, heading: 0 }, () => ({}), true),
  tramway: walking(142, { s: 9000, c: 409, heading: 0 }, () => ({}), true),
  // up the mast by the flight deck, out of the air, until the breath is gone and the hands bring the climber down (orbit_walk.h)
  mast: { ...walking(48, { s: 2024, c: 174.4, heading: 0 }, () => ({ fwd: 1 }), true), start(L) {
    MOMENTS.openBand.start(L);
    const w = L.walk, still = { fwd: 0, right: 0, heading: 0, pitch: 0, run: false, jump: false, use: false };
    w.put(2024, 174.4); w.controls(still); w.step(1); w.controls({ ...still, use: true }); w.step(1); w.controls(still); w.step(1);
    for (let n = 0; w.o.h < 28 && n < 5000; n++) { w.controls({ ...still, fwd: 1 }); w.step(1); }
    if (!(w.o.climbing > 0.5)) L.log('frame: not on the mast');
  } },
  openBand: walking(20, { s: 1500, c: 120, heading: 0 }, (t) => ({ fwd: t > 2 && t < 12 ? 1 : 0 }), true),
};

// The towers of that street: m along it where each begins, how long it is, on which side (1 the right), and how far off the craft's line; and how fast it goes down it.
export const STREET_MS = 160;
export const STREET = [[190, 40, 1, 24], [330, 45, -1, 15], [470, 38, 1, 11], [560, 50, -1, 20], [690, 42, 1, 8], [800, 40, -1, 9], [880, 36, 1, 14], [980, 60, -1, 6], [1120, 40, 1, 7], [1230, 34, -1, 18], [1330, 48, 1, 5]];
