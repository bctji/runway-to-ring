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
  const lean = level !== null ? level : s.vs > 40 && s.alt > at[2] + 60 ? 0 : clamp(4.5 * err, -1.42, 1.42), off = wrap(lean - bank);
  const climbs = clamp((at[2] - s.alt) * (far < 2500 ? 0.7 : 0.4), s.alt > 200 ? -80 : -45, 45), more = clamp(1.3 * (climbs - s.vs), -34, 30), c = Math.cos(bank);
  let load = c > 0.12 ? (G + more) / c : 8 * G;
  if (level === null && Math.abs(err) > 0.5) load = Math.max(load, 6 * G);
  load = clamp(load, -2.6 * G, 8 * G);
  const turn = (load - G * c) / v, most = Math.min(1.05, ((load < 0 ? 5 : 9.5) * G) / v + 0.244), had = Math.abs(bank) < 0.5 ? rises : turn;
  const next = { roll: clamp(1.5 * off - 0.4 * rollRate, -1, 1), pitch: Math.abs(off) > 1.2 ? 0 : clamp(turn / most + 0.35 * (turn - had), -1, 1), yaw: 0, throttle: clamp(0.3 + (speed - s.tas) * 0.03, 0.03, 1) };
  if (s.alt < 25 && s.vs < 0) next.pitch = 1;
  m.next = next;
  return { err, far, track };
}

// Along a street: from outside the town onto its line, and down the middle of it. line: { from: [e, n], to: [e, n], alt }. Tells how far along it is, m, and how far off.
export function alongLine(s, line, ahead = 320) {
  const d = [line.to[0] - line.from[0], line.to[1] - line.from[1]], len = Math.hypot(d[0], d[1]), u = [d[0] / len, d[1] / len];
  const x = s.siteE - line.from[0], y = s.siteN - line.from[1], along = x * u[0] + y * u[1], off = x * u[1] - y * u[0];
  const on = Math.min(len + 2000, along + Math.max(ahead, 1.25 * Math.abs(off)));   // far off it, it comes in at a slant
  return { along, off, len, at: [line.from[0] + u[0] * on, line.from[1] + u[1] * on, line.alt] };
}
