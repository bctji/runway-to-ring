// range_pilot.mjs — a hand that can fly the Range's Way, for films and tests (test/test_range.cpp has the same one in the core's own tongue): it looks along
// the line, banks for the bend there and holds a height over the water. It asks for a pitch and a bank, so the craft's hands must be calm ones
// (oc_hands(0)). Whole in itself, so that it can be sent into a page as text. MIT.

/** way: the Way's places (range-land.js); of: a site-frame point on the Range's map; speed, m/s; over: m over the water. Returns readouts -> hands, for each step. */
export function pilot({ way, of, speed = 170, over = 130 }) {
  const n = way.length, D = Math.PI / 180, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), away = (i, m) => (way[i].x - m[0]) ** 2 + (way[i].y - m[1]) ** 2;
  let at = -1, was = null;
  const fly = (s) => {
    const m = of([s.siteE, s.siteN, s.siteU]);
    if (at < 0) { at = 0; for (let i = 1; i < n; i++) if (away(i, m) < away(at, m)) at = i; }
    for (let k = 0; k < 60 && away((at + 1) % n, m) < away(at, m); k++) at = (at + 1) % n;
    const v = was ? [(m[0] - was[0]) / 0.02, (m[1] - was[1]) / 0.02] : [way[at].hx * s.tas, way[at].hy * s.tas], w = (i) => way[(((at + i) % n) + n) % n];
    was = m;
    const fast = Math.max(60, Math.hypot(v[0], v[1])), a = way[at], ahead = Math.trunc((1.1 * fast) / 25), p = w(ahead - 3), q = w(ahead + 3), off = Math.sqrt(away(at, m));
    const bend = (p.hx * q.hy - p.hy * q.hx) / Math.max(50, Math.hypot(q.x - p.x, q.y - p.y)), left = -(m[0] - a.x) * a.hy + (m[1] - a.y) * a.hx, drift = -v[0] * a.hy + v[1] * a.hx;
    let turn = fast * fast * bend - clamp(0.16 * left, -12, 12) - clamp(0.62 * drift, -22, 22);   // m/s2 to the left
    if (off > 400) { const to = w(60), tx = to.x - m[0], ty = to.y - m[1]; turn = (2 * fast * (v[0] * ty - v[1] * tx)) / (tx * tx + ty * ty); }
    const bank = clamp(-Math.atan2(turn, 9.80665), -75 * D, 75 * D), roll = s.roll * D;
    let rises = -1e9;
    for (const t of [0, 1.5, 3, 5]) rises = Math.max(rises, (w(Math.trunc((t * fast) / 25)).z + over - s.alt) / (t + 1.6));
    rises = clamp(rises, -0.2 * fast, 0.35 * fast);
    const lift = clamp((9.80665 + clamp(rises - s.vs, -7, 16)) / Math.max(0.25, Math.cos(roll)), 0, 72), cl = (s.mass * lift) / Math.max(1, s.qbar * 150);
    let lo = -4 * D, hi = 28 * D;   // the attack that lifts so much: a slender wing's, by halving
    for (let i = 0; i < 20; i++) { const x = (lo + hi) / 2, sn = Math.sin(x), cs = Math.cos(x); if ((2.4 * sn * cs + 3 * sn * Math.abs(sn)) * cs < cl) lo = x; else hi = x; }
    const nose = Math.asin(clamp(s.vs / Math.max(s.tas, 1), -1, 1)) + ((lo + hi) / 2) * Math.cos(roll), turnOff = Math.atan2(Math.sin(bank - roll), Math.cos(bank - roll));
    return { pitch: clamp(5 * (nose - s.pitch * D), -1, 1), roll: clamp(4 * turnOff, -1, 1), yaw: 0, throttle: clamp(0.35 + 0.05 * (speed - s.tas) + (1.2 * rises) / fast, 0, 1), tx: 0, ty: 0, tz: 0, along: a.along, off };
  };
  return fly;
}
