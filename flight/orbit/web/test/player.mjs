// player.mjs — a made-up player, for the tests of nerve and of the jobs and for flying the built page: free hands, the stick moved ten times a
// second by what is on the screen (where the next place is, how high, how fast, the horizon), each look acted on a tenth of a second late. Not a
// good pilot: a steady one. It is a function of the readouts and its own notes and of nothing else, so that a flight by it is the same each time;
// and it is put into the page by its source, so it names nothing from outside itself. MIT.

export function player(s, h, m, { at, speed = 190, level = null }) {
  const D = Math.PI / 180, G = 9.80665, clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v)), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  // the hands of the look before are the ones that move now
  if (m.next) Object.assign(h, m.next);
  const dt = m.was ? Math.max(1e-3, s.t - m.was.t) : 0.1, ve = m.was ? (s.siteE - m.was.e) / dt : 0, vn = m.was ? (s.siteN - m.was.n) / dt : 0;
  const rollRate = m.was ? wrap((s.roll - m.was.roll) * D) / dt : 0, rises = m.was ? ((s.pitch - m.was.pitch) * D) / dt : 0;
  m.was = { t: s.t, e: s.siteE, n: s.siteN, roll: s.roll, pitch: s.pitch };
  const track = Math.hypot(ve, vn) > 5 ? Math.atan2(ve, vn) : s.hdg * D, to = Math.atan2(at[0] - s.siteE, at[1] - s.siteN), far = Math.hypot(at[0] - s.siteE, at[1] - s.siteN);
  const err = wrap(to - track), bank = s.roll * D, v = Math.max(60, s.tas);
  const climbs = clamp((at[2] - s.alt) * (far < 2500 ? 0.7 : 0.4), s.alt > 200 ? -80 : -45, 45), rise = G + clamp(1.3 * (climbs - s.vs), -34, 30), c = Math.cos(bank);
  // what the way has to be bent by, across (the circle that leads through the place) and up; and so the bank, and the load on the wing
  // (thrown up high by the guard it comes down first, and turns after)
  const across = s.vs > 25 && s.alt > at[2] + 70 ? 0 : clamp((2 * v * v * Math.sin(clamp(err, -1.57, 1.57))) / clamp(far, 2.3 * v, 1200), -7.6 * G, 7.6 * G), over = rise < 0 && Math.abs(across) < 6 ? 0 : Math.atan2(across, Math.max(1.5, rise));
  const off = wrap((level !== null ? level : over) - bank), load = clamp(rise < 0 && over === 0 ? rise : Math.hypot(across, Math.max(1.5, rise)), -2.6 * G, 8.2 * G);
  const turn = (load - G * c) / v, most = Math.min(1.05, ((load < 0 ? 5 : 9.5) * G) / v + 0.244), had = Math.abs(bank) < 0.5 ? rises : turn;
  m.track = track;
  // Standing on its tail, as the guard leaves a craft it has hauled up a wall: over the top of it first, the wings as they are.
  if (s.pitch > 50) { m.next = { roll: 0, pitch: -1, yaw: 0, throttle: 1 }; return { err, far, track }; }
  const next = { roll: clamp(1.5 * off - 0.4 * rollRate, -1, 1), pitch: Math.abs(off) > 1.2 ? 0 : clamp(turn / most + 0.35 * (turn - had), -1, 1), yaw: 0, throttle: s.pitch > 25 ? 1 : s.tas > speed + 15 ? 0 : clamp(0.3 + (speed - s.tas) * 0.03, 0.03, 1) };   // open however little, free hands' drive keeps the speed up; shut, it goes
  if (s.alt < 25 && s.vs < 0) next.pitch = 1;
  m.next = next;
  return { err, far, track };
}

// Onto a street's line from anywhere: first to the side of its beginning that the craft is on, as far off as it takes to turn in, and then down it. m: the
// player's notes, whose stage this keeps: 0 on the way there, 1 on the line. Tells what to fly at, as player() takes it.
export function ontoLine(s, line, m, { ahead = 400, turns = 540 } = {}) {
  const a = alongLine(s, line, ahead), u = [(line.to[0] - line.from[0]) / a.len, (line.to[1] - line.from[1]) / a.len], side = a.off > 0 ? 1 : -1;
  const at = [line.from[0] + turns * side * u[1] - 150 * u[0], line.from[1] - turns * side * u[0] - 150 * u[1]], far = Math.hypot(s.siteE - at[0], s.siteN - at[1]);
  if (!m.stage && (far < 330 || (Math.abs(a.off) < 140 && a.along > -900 && a.along < 500 && m.track !== undefined && Math.cos(m.track - Math.atan2(u[0], u[1])) > 0.8))) m.stage = 1;
  return { ...a, at: m.stage ? a.at : [...at, line.alt + 15] };
}

// Along a street: from outside the town onto its line, and down the middle of it. line: { from: [e, n], to: [e, n], alt }. Tells how far along it is, m, and how far off.
export function alongLine(s, line, ahead = 400) {
  const d = [line.to[0] - line.from[0], line.to[1] - line.from[1]], len = Math.hypot(d[0], d[1]), u = [d[0] / len, d[1] / len];
  const x = s.siteE - line.from[0], y = s.siteN - line.from[1], along = x * u[0] + y * u[1], off = x * u[1] - y * u[0];
  const on = Math.min(len + 2000, along + Math.max(ahead, 1.25 * Math.abs(off)));   // far off it, it comes in at a slant
  return { along, off, len, at: [line.from[0] + u[0] * on, line.from[1] + u[1] * on, line.alt] };
}

// One who comes straight round: out of one street, half a circle low down, and in at the next, that far off. rows: the streets, { v, dir }: m north of the
// town's middle, along its own ways, and which way it is flown, 1 east, -1 west. town: { mid: [e, n], turn }. edge: how far from the middle it turns, m.
export function racer(s, h, m, { rows, town, alt = 80, speed = 140, edge = 620 }) {
  const uv = (u, v) => [town.mid[0] + u * Math.cos(town.turn) - v * Math.sin(town.turn), town.mid[1] + u * Math.sin(town.turn) + v * Math.cos(town.turn)];
  if (m.row === undefined) { m.row = 0; m.on = true; }
  const row = rows[m.row], next = rows[(m.row + 1) % rows.length], a = uv(-edge * row.dir, row.v), b = uv(edge * row.dir, row.v);
  const u = [(b[0] - a[0]) / (2 * edge), (b[1] - a[1]) / (2 * edge)], x = s.siteE - a[0], y = s.siteN - a[1], along = x * u[0] + y * u[1], off = x * u[1] - y * u[0];
  if (m.on && along > 2 * edge - 20) { m.row = (m.row + 1) % rows.length; m.on = false; m.at = uv(-edge * next.dir, next.v); player(s, h, m, { at: [...m.at, alt + 20], speed }); return; }
  if (m.on) { const on = along + Math.max(260, 1.25 * Math.abs(off)); player(s, h, m, { at: [a[0] + u[0] * on, a[1] + u[1] * on, alt], speed }); return; }
  player(s, h, m, { at: [...m.at, alt + 10], speed });
  if (Math.hypot(s.siteE - m.at[0], s.siteN - m.at[1]) < 130 || (Math.cos((m.track ?? 0) - Math.atan2(u[0], u[1])) > 0.86 && Math.abs(off) < 150)) m.on = true;
}

// A person's hand on the hover's keys: W A S D held or not, never half, chosen every `looks` s by where the ring on the ground is (where the craft would stand, let
// go now) against where it should stand, and done `lag` s after that. e, n: m east and north from the craft to that place; lever: where the hand wants the lever
// (0, 0.5 or 1: −, let go, =), which is as late. H: the hover's readouts. Moves nothing until the hover holds. Tells how far it still is, m.
export function hoverer(s, H, h, m, { e, n, lever = 0.5, looks = 0.5, lag = 0.4, near = 10 }) {
  const D = Math.PI / 180, a = H.heading * D;
  m.keys ??= [];
  while (m.keys.length && m.keys[0].t <= s.t) Object.assign(h, m.keys.shift().h);
  if (m.looked === undefined || s.t >= m.looked + looks - 1e-6) {
    m.looked = s.t;
    const want = { pitch: 0, roll: 0, throttle: lever };
    if (Math.round(H.phase) === 4) {   // HOVER.hold
      // the ring against the craft, in the nose's axes: so far from the start point the site's axes lean a few degrees, and so does a person's eye
      const dE = H.spotE - s.siteE, dN = H.spotN - s.siteN, ringF = dE * Math.sin(a) + dN * Math.cos(a), ringR = dE * Math.cos(a) - dN * Math.sin(a);
      const offF = e * Math.sin(a) + n * Math.cos(a) - ringF - H.forward * lag, offR = e * Math.cos(a) - n * Math.sin(a) - ringR - H.right * lag;
      if (Math.abs(offF) > near) want.pitch = -Math.sign(offF);
      if (Math.abs(offR) > near) want.roll = Math.sign(offR);
    }
    m.keys.push({ t: s.t + lag, h: want });
  }
  return Math.hypot(e, n);
}

// One who knows nothing but the line at the top of the screen, and does what it begins with: the key it names held, whole, for as long as the line names it, chosen
// every `looks` s and done `lag` s after that; hands off where it names none or says so. line: the job's, as the page has it. Tells the hands it then wants, for
// whoever flies the rest (the hover is asked for by a key that is not held). hover: the hover has the craft.
export function lineHand(line, s, h, m, { looks = 0.5, lag = 0.4, hover = false } = {}) {
  m.keys ??= [];
  while (m.keys.length && m.keys[0].t <= s.t + 1e-6) Object.assign(h, m.keys.shift().h);
  if (m.looked !== undefined && s.t < m.looked + looks - 1e-6) return null;
  m.looked = s.t;
  const want = { pitch: /^W /.test(line) ? -1 : /^S: /.test(line) ? 1 : 0, roll: /^A: /.test(line) ? -1 : /^D: /.test(line) ? 1 : 0, yaw: /: Q turns/.test(line) ? -1 : /: E turns|: Q or E turns/.test(line) ? 1 : 0, ...(hover ? { throttle: /(^|: )− down/.test(line) ? 0 : /(^|: )= up/.test(line) ? 1 : 0.5 } : {}) };   // the hover's lever goes back to its middle when let go; in flight it stays where it is
  m.keys.push({ t: s.t + lag, h: want });
  return want;
}

// A person's hand over the Ring's floor, on the wings against the spin (the air law: the stick turns the nose over the floor, and it stays where it is put):
// the nose a little under or over where the craft is going, by how far it is from the height wanted and how fast it is leaving it; a lean toward the
// middle of the band; the power for a speed, or wide open. The stick in quarters (fine: as a practised hand has it, any way between), each look acted on a
// tenth of a second late. aside: m from the middle of the band that it keeps. d: the deck's readouts;
// ra: the Ring's air's. Tells nothing.
export function floorHand(d, ra, h, m, { high = 40, speed = 200, fine = false, aside = 0 } = {}) {
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v)), coarse = (v) => (fine ? clamp(v, -1, 1) : Math.round(clamp(v, -1, 1) * 4) / 4);
  if (m.next) Object.assign(h, m.next);
  const v = Math.max(60, Math.abs(d.along)), off = high - d.height;
  m.trim = clamp((m.trim ?? (fine ? 0 : 2)) + (0.002 * off * 57.3) / v, -3, 8);   // what the nose has to be held at to stay level, found as it goes
  // a practised hand knows it beforehand: the wing has less to carry the nearer the craft is to the speed that weighs nothing, and more air to carry it with
  const knows = fine ? 2.45 * ((221 - v) / 101) ** 2 * (120 / v) ** 2 : 0;
  const nose = clamp(m.trim + knows + ((0.15 * off - 0.6 * d.vertical) * 57.3) / v, -6, 8), lean = clamp(0.08 * (d.c - aside) + 0.45 * d.across, -20, 20);
  m.next = { pitch: coarse((nose - ra.pitch) / 8), roll: coarse((lean - ra.bank) / 20), yaw: 0, throttle: clamp(0.3 + 0.03 * (speed + d.along), 0, 1), gear: false };
}

// A person's hand in the deck's hold, from the autoland's fix down to a pad (the stick is a speed over the deck, which the hold keeps while the stick is held
// right over and runs down when it is let go; the lever's middle keeps the height): the stick forward while the craft should go faster than it does, which
// is the speed it can still stop from, and let go to slow; down a slope to twenty metres over the pad; the last of the way on a little stick; and the lever
// down once it stands over the cross. brakes: m/s2 it reckons to stop with (the hold has 2); short: m before the pad it makes for. d: the deck's readouts.
export function holdHand(d, h, { brakes = 1, short = 0 } = {}) {
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v)), to = d.sectorS - short, far = Math.abs(to), v = -d.along * Math.sign(to), want = Math.min(95, Math.sqrt(2 * brakes * Math.max(0, far - 8)));
  h.pitch = far > 60 ? (v < want - 1.5 ? -1 : 0) : -clamp((0.3 * to) / 10, -0.85, 0.85);
  h.roll = clamp(d.c * 0.03, -0.5, 0.5);
  const over = far < 4 && Math.abs(d.along) < 1.5, sink = over ? -8 : clamp(0.4 * (Math.min(200, 22 + 0.06 * far) - d.height), -8, 3);
  h.throttle = 0.5 + (Math.abs(sink) < 0.05 ? 0 : Math.sign(sink) * (0.12 + (0.88 * Math.min(8, Math.abs(sink))) / 8)) / 2;   // the lever: its middle holds the height
}
