// rehearsal.mjs — a made-up flight of the autoland for the page's tests and for looking at what it draws: the readouts of
// orbit_autoland.h, orbit_deck.h and orbit_ring_air.h, and the craft's place and attitude, moved along the header's path as
// a point mass would go down it. It stands for the core where a test wants a flight it can choose (a craft off the path, a
// wave-off, a firm touch), and it is not the core: nothing it says is a measurement. Pure, but for overlay(), which writes
// it over a core's readouts. MIT.
//
// Its clock is t, seconds from the fix: under 0 the coast and the burn that put the craft on the path, then the final, the
// conversion, the hover, the descent, and at rest on the pad. On the path the thrust leans back a constant angle, found so
// that the speeds are the header's; so the slowing grows with the weight, and is eased to nothing over the last 8 s.

import { AL_PH, AUTOLAND } from '../src/autoland-hud.js';
import { DECIDE_OUT, FIX_OUT, SLOPE, overPad, pathHeight, waysAt } from '../src/autoland-math.js';
import { AUTO, RING, SAS } from '../src/core.js';
import { DECK, DECK_PH, DECK_V } from '../src/deck-hud.js';
import { add, cross, scale } from '../src/frames.js';
import { SV } from '../src/autoland-way.js';
import { AIR_TOP_M } from '../src/ring-air.js';

const D2R = Math.PI / 180, W = RING.spin, R = RING.floor, G0 = 9.80665, ISP = 2000, T_MAX = 1.2 * 60000 * G0;
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const pullAt = (r, u) => r * (W - u / R) ** 2;   // m/s2, for a craft moving at u against the spin, along the floor's arc
const HOVER_S = 4, COAST = 112, BURN = 18, MASS = 34000;

// The deep air of handoff/DEEP_AIR.md, near enough to draw by: all of it on the floor, half at 50 m, a breath at the fix, none at 300 m.
// The core's own is oc_ring_air.
export const DEEP_TOP = 300;
export const deepAir = (h) => (h >= DEEP_TOP ? 0 : Math.exp(-Math.max(h, 0) / 75) * (1 - smooth(150, DEEP_TOP, h)));

// A made-up solver of the rest of the way (orbit_autoland.h's readouts for one, autoland-way.js): three times a second it finds the way
// on from where the craft is, near the one before, the less it has left to find the nearer; shoved off the path, back to it. Its
// guesses are a sine of its count: made up, and the same every time.
const TRY_S = 1 / 3, guess = (k, j) => Math.sin(k * 12.9898 + j * 78.233);
function solved(t, r, at, touch, end) {
  if (t < 0 || t >= touch) return { solveN: t < 0 ? 0 : 0, solveAge: 0, solveState: 0, solveMoved: 0, touchT: 0, touchS: 0, touchC: 0, touchSink: 0, touchSpread: 0, way: [] };
  const k = Math.floor(t / TRY_S), t0 = k * TRY_S, left = Math.max(0, touch - t0) / touch, how = (j, n = k) => 7 * left ** 1.2 * guess(n, j);
  const n = 26, rows = [], from = at(t);
  for (let i = 0; i <= n; i++) {
    const f = i / n, x = t + (touch - t) * f, p = at(x), bump = Math.sin(Math.PI * f) ** 2, back = 1 - smooth(0, 0.4, f);
    rows.push({ t: x - t, s: p.toGo, h: p.gsFree + from.gs * back + (p.toGo > 30 ? how(1) * bump : 0), c: from.loc * back + how(2) * bump, speed: p.speed, pitch: p.pitch });
  }
  const spread = 0.1 + 2.4 * left ** 1.3;
  return {
    solveN: k + 1, solveAge: t - t0, solveState: SV.solved, solveMoved: k ? Math.hypot(how(1) - how(1, k - 1), how(2) - how(2, k - 1)) : 0, touchT: touch - t, touchS: spread * 0.8 * guess(k, 3), touchC: spread * 0.6 * guess(k, 4),
    touchSink: 0.27 + 0.05 * left * guess(k, 5), touchSpread: spread, way: rows,
  };
}

// The way down worked back from the hover point, a hundredth of a second at a time: [seconds before it, m out, m/s, lean].
function schedule(lean) {
  const rows = [];
  let s = 0, u = 0, tau = 0;
  const dt = 0.01;
  while (s < FIX_OUT && tau < 400) {
    const l = lean * smooth(0, 8, tau);
    rows.push([tau, s, u, l]);
    u += Math.tan(l) * pullAt(R - pathHeight(s), u) * dt;
    s += u * dt;
    tau += dt;
  }
  rows.push([tau, s, u, lean]);
  return rows;
}
function fitted() {   // the lean that has the header's speed at the fix
  let lo = 4 * D2R, hi = 30 * D2R;
  for (let k = 0; k < 40; k++) { const m = (lo + hi) / 2, end = schedule(m).at(-1); if (end[2] / Math.cos(AUTOLAND.glide * D2R) < AUTOLAND.fixSpeed) lo = m; else hi = m; }
  return schedule((lo + hi) / 2);
}
let made = null;
const table = () => made || (made = fitted());

// The descent from the hover: the sink ramped up to 2 m/s, eased at 0.45 m/s2 to 0.3 at the touch, as the deck crew's.
function descent() {
  const rows = [];
  let h = DECK.hover, t = 0;
  while (h > 3 && t < 60) {
    const v = Math.min(2 * smooth(0, 2.5, t) + 0.02, Math.sqrt(0.09 + 0.9 * Math.max(h - 3.75, 0)));
    rows.push([t, h, v]);
    h -= v * 0.02;
    t += 0.02;
  }
  return rows;
}
const DOWN = descent();

export const LAND = { hoverAt: () => table().at(-1)[0], touchAt: () => table().at(-1)[0] + HOVER_S + DOWN.at(-1)[0] };

function onTable(tau) {
  const T = table(), i = Math.min(T.length - 1, Math.max(0, tau / 0.01)), k = Math.min(T.length - 2, Math.floor(i)), f = i - k;
  return T[k].map((v, j) => v + (T[k + 1][j] - v) * f);
}

// The flight at t. off(t): how far a person flying it is off the path there, { gs, loc, fast } in m, m and m/s (none: on it).
// sigmaAt(h): the air's density over the floor's, h m up (a test gives the core's own function). waved: the wave-off's reason,
// from waveAt on. Returns the craft in the Ring's frame (place, velocity against the floor, fwd, right, down) and the blocks.
export function rehearse(t, { pad = 1, off = null, hand = false, sigmaAt = (h) => (h < AIR_TOP_M ? 1 : 0), airTop = AIR_TOP_M, prop0 = 4388, waveAt = Infinity, waved = 1, verdict = DECK_V.landed, solver = false } = {}) {
  const T = table(), end = T.at(-1)[0], lean0 = T.at(-1)[3];
  let phase, s, h, along, up, lean = 0, c = 0, across = 0, used, place, velocity, coasting = false;
  const e = off ? off(t) : { gs: 0, loc: 0, fast: 0 }, e1 = off ? off(t + 0.05) : e;
  if (t < 0) {   // the coast and its burn, among the stars: straight, then a steady push onto the path's velocity at the fix
    const p1 = overPad(pad, FIX_OUT, AUTOLAND.fix), w = waysAt(p1), u1 = onTable(end)[2];
    const v1 = add(scale(w.spin, W * (R - AUTOLAND.fix) - u1 * (R - AUTOLAND.fix) / R), scale(w.up, -u1 * SLOPE));
    const p0 = add(scale(w.up, -200), [0, -650, 0]), v0 = scale(add(add(p1, scale(p0, -1)), scale(v1, -BURN / 2)), 1 / (COAST + BURN / 2));
    const at = (x) => {
      if (x > -BURN) { const y = x + BURN, a = scale(add(v1, scale(v0, -1)), 1 / BURN); const start = add(p1, add(scale(v1, -BURN), scale(a, (BURN * BURN) / 2))); return [add(start, add(scale(v0, y), scale(a, (y * y) / 2))), add(v0, scale(a, y))]; }
      return [add(p0, scale(v0, x + COAST + BURN)), v0];
    };
    const [p, v] = at(Math.max(t, -COAST - BURN)), a = -W * t;   // the wheel turns back by W t to then
    const turn = (q) => [q[0] * Math.cos(a) + q[2] * Math.sin(a), q[1], q[2] * Math.cos(a) - q[0] * Math.sin(a)];
    place = turn(p);
    velocity = add(turn(v), scale([place[2], 0, -place[0]], -W));
    const over = waysAt(place);
    s = R * Math.atan2(Math.sin(Math.atan2(place[0], place[2]) - Math.atan2(p1[0], p1[2])), Math.cos(Math.atan2(place[0], place[2]) - Math.atan2(p1[0], p1[2]))) + FIX_OUT;
    h = R - Math.hypot(place[0], place[2]);
    c = place[1];
    along = velocity[0] * over.spin[0] + velocity[2] * over.spin[2];
    up = velocity[0] * over.up[0] + velocity[2] * over.up[2];
    across = velocity[1];
    phase = t < -COAST - 4 ? AL_PH.depart : AL_PH.capture;
    coasting = t < -BURN;
    used = 90 + (coasting ? 0 : 224 * (1 + t / BURN));
    lean = lean0;
  } else {
    if (t < end) {
      const [, s0, u, l] = onTable(end - t);
      s = s0;
      h = pathHeight(s) + e.gs;
      along = -(u + e.fast) * (R - h) / R;
      up = -u * SLOPE + (e1.gs - e.gs) / 0.05;
      lean = l;
      phase = s > DECIDE_OUT ? AL_PH.final : AL_PH.convert;
      used = 314 + 780 * (t / end);
    } else {
      const td = t - end - HOVER_S, i = Math.min(DOWN.length - 1, Math.max(0, Math.round(td / 0.02)));
      s = 0;
      h = td < 0 ? DECK.hover : DOWN[i][1];
      along = 0;
      up = td < 0 || i === DOWN.length - 1 ? 0 : -DOWN[i][2];
      phase = td < 0 ? AL_PH.hover : i < DOWN.length - 1 ? AL_PH.descend : AL_PH.landed;
      if (phase === AL_PH.landed) h = 2.95;
      used = 314 + 780 + 16.6 * Math.min(HOVER_S + DOWN.at(-1)[0], t - end);
    }
    c = e.loc;
    across = (e1.loc - e.loc) / 0.05;
    if (t >= waveAt && phase < AL_PH.hover) phase = AL_PH.waveoff;
    place = overPad(pad, s, h, c);
    const w = waysAt(place);
    velocity = add(add(scale(w.spin, along), scale(w.axis, across)), scale(w.up, up));
  }
  const w = waysAt(place), g = pullAt(R - h, -along) * 1;
  // the cabin 15 degrees nose up while it slows, easing to level with the lean; the nose against the spin
  const pitch = phase === AL_PH.landed || lean0 === 0 ? 0 : (15 * D2R * lean) / lean0;
  const fwd = add(scale(w.spin, -Math.cos(pitch)), scale(w.up, Math.sin(pitch))), roof = add(scale(w.spin, Math.sin(pitch)), scale(w.up, Math.cos(pitch)));
  const down = scale(roof, -1), right = cross(down, fwd);
  const sigma = h < airTop ? sigmaAt(h) : 0, speed = Math.hypot((along * R) / (R - h), up), mass = MASS - used, force = coasting || phase === AL_PH.landed ? 0 : (mass * g) / Math.cos(lean);
  const ref = t < 0 ? AUTOLAND.fixSpeed : t < end ? onTable(end - t)[2] / Math.cos(AUTOLAND.glide * D2R) : 0, landed = phase === AL_PH.landed;
  const touch = LAND.touchAt(), valid = t >= 0 && !landed ? 1 : 0;
  const al = {
    phase, pad, toGo: s, time: Math.max(0, touch - t), gs: t < 0 ? h - pathHeight(s) : t < end ? e.gs : 0, loc: c, speed, speedRef: ref, height: h, sink: -up, pull: g / G0,
    propUsed: used, propNeed: Math.max(0, 1430 - used), refused: 0, waved: t >= waveAt ? waved : 0,
    fdValid: valid, fdAlong: -ref * Math.cos(AUTOLAND.glide * D2R) * ((R - h) / R), fdAcross: -0.25 * c, fdVertical: t < end ? -ref * Math.sin(AUTOLAND.glide * D2R) - 0.3 * e.gs : up,
  };
  // who holds it up and slows it: a delta's lift and drag at its attack in that air, the drive the rest, the small thrusters a touch of both
  if (solver) {
    const q = 0.5 * 1.225 * sigma * speed * speed, attack = pitch + AUTOLAND.glide * D2R, S = 150 / mass, air = coasting || landed ? 0 : q * S * 2.4 * Math.sin(attack) * Math.cos(attack), drag = coasting || landed ? 0 : q * S * (0.03 + 1.4 * Math.sin(attack) ** 2);
    const slow = coasting || landed ? 0 : g * Math.tan(lean), jets = coasting || landed ? 0 : 0.05 * g * (1 - sigma) + 0.01 * g;
    Object.assign(al, { upAir: air, upDrive: landed || coasting ? 0 : Math.max(0, g - air - jets), upRcs: jets, backAir: drag, backDrive: Math.max(0, slow - drag), backRcs: 0.02 * slow, turnAir: Math.min(1, (q / 700) ** 0.7) });
    const at = (x) => { const o = rehearse(x, { pad, off, sigmaAt, airTop }), a = o.autoland; return { toGo: a.toGo, gsFree: a.height - a.gs, gs: a.gs, loc: a.loc, speed: a.speed, pitch: x < end ? 15 * Math.min(1, onTable(end - x)[3] / lean0) : 0 }; };
    const { way, ...rest } = solved(landed ? touch + 1 : t, null, at, touch, end);
    Object.assign(al, rest);
    al.way = way;
  }
  const deck = {
    phase: landed ? DECK_PH.landed : DECK_PH.none, pad, onDeck: landed ? 1 : 0, s, c, height: h, along, across, vertical: up, apparentG: g / G0,
    nozzle: landed ? 90 : coasting ? 0 : 90 - (pitch - lean) / D2R, loc: c, gs: al.gs, fdAlong: al.fdAlong, fdAcross: al.fdAcross, fdVertical: al.fdVertical,
    setAlong: along, setAcross: across, setVertical: up, tdVerdict: landed ? verdict : 0, tdT: landed ? touch : 0, tdSink: landed ? 0.3 : 0, tdDrift: landed ? 0.02 : 0,
    tdOff: landed ? 0.42 : 0, tdTilt: landed ? 0.05 : 0, tdPad: pad, propUsed: used, refused: 0, sectorS: s + (pad - 1) * RING.deck.padSpacing, heading: 180, planTime: -1,
    planDv: 0, planProp: 0, planSolves: 0, flownDv: 0,
  };
  const nozzleH = h - 1;
  const ringAir = {
    open: 1, height: h, inside: h < airTop ? 1 : 0, sigma, pressure: 101325 * sigma, nozzleSigma: nozzleH < airTop ? sigmaAt(nozzleH) : 0,
    nozzlePressure: 101325 * (nozzleH < airTop ? sigmaAt(nozzleH) : 0), nozzleHeight: nozzleH, airspeed: Math.hypot(along, up, across), qbar: 0.5 * 1.225 * sigma * (along * along + up * up), suck: 0,
  };
  const flight = {
    auto: landed || hand ? AUTO.off : AUTO.autoland, sas: landed || hand ? SAS.deck : SAS.hold, crashed: 0, phase: 6, onGround: 0, throttle: landed ? 0 : force / T_MAX,
    prop: prop0 - used, mass: 30000 + prop0 - used, g: landed ? g / G0 : force / mass / G0, gear: 1, tas: 7600, mach: 0, qbar: 0, airLaw: 0, fdValid: 0,
  };
  return { t, place, velocity, fwd, right, down, autoland: al, deck, ringAir, flight };
}

// The quaternion [w, x, y, z] of the frame whose axes are x, y, z, given in another's.
export function quaternionOf(x, y, z) {
  const m = [[x[0], y[0], z[0]], [x[1], y[1], z[1]], [x[2], y[2], z[2]]], tr = m[0][0] + m[1][1] + m[2][2];
  let q;
  if (tr > 0) { const k = 2 * Math.sqrt(tr + 1); q = [k / 4, (m[2][1] - m[1][2]) / k, (m[0][2] - m[2][0]) / k, (m[1][0] - m[0][1]) / k]; }
  else if (m[0][0] > m[1][1] && m[0][0] > m[2][2]) { const k = 2 * Math.sqrt(1 + m[0][0] - m[1][1] - m[2][2]); q = [(m[2][1] - m[1][2]) / k, k / 4, (m[0][1] + m[1][0]) / k, (m[0][2] + m[2][0]) / k]; }
  else if (m[1][1] > m[2][2]) { const k = 2 * Math.sqrt(1 + m[1][1] - m[0][0] - m[2][2]); q = [(m[0][2] - m[2][0]) / k, (m[0][1] + m[1][0]) / k, k / 4, (m[1][2] + m[2][1]) / k]; }
  else { const k = 2 * Math.sqrt(1 + m[2][2] - m[0][0] - m[1][1]); q = [(m[1][0] - m[0][1]) / k, (m[0][2] + m[2][0]) / k, (m[1][2] + m[2][1]) / k, k / 4]; }
  const n = Math.hypot(...q);
  return q.map((v) => v / n);
}

// The made-up flight written over a core's readouts, in place: what the page then draws, about the core's own Ring as it
// stands. core.s must hold the Ring's place and axes; blocks the core has not are left out.
export function overlay(core, r) {
  const s = core.s, y = [s.ringAxE, s.ringAxN, s.ringAxU], x = [s.ringRefE, s.ringRefN, s.ringRefU], z = cross(x, y), o = [s.ringE, s.ringN, s.ringU];
  const out = (v) => add(add(scale(x, v[0]), scale(y, v[1])), scale(z, v[2]));
  const P = add(o, out(r.place)), q = quaternionOf(out(r.fwd), out(r.right), out(r.down));
  const v = out(add(r.velocity, scale([r.place[2], 0, -r.place[0]], W)));   // past the Ring's centre, among the stars
  Object.assign(s, r.flight, {
    siteE: P[0], siteN: P[1], siteU: P[2], qw: q[0], qx: q[1], qy: q[2], qz: q[3], vrelE: v[0], vrelN: v[1], vrelU: v[2],
    ringRange: Math.hypot(...r.place), ringRate: 0, portRange: Math.hypot(r.place[0], r.place[1] + 650, r.place[2]),
  });
  for (const key of ['autoland', 'deck', 'ringAir']) if (core[key]) Object.assign(core[key], r[key]);
  if (r.autoland.way) { core.madeWay = r.autoland.way; delete core.autoland.way; }
  return s;
}
