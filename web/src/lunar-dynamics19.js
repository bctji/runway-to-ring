// Planar restricted Earth–Moon dynamics. Earth-centred, inertial axes. SI. MIT.
export const RE = 6371000, ME = 3.986004418e14, RM = 1737400, MM = 4.902800118e12;
export const DIST = 384400000, RATE = Math.sqrt((ME + MM) / DIST ** 3);
export const PARK = RE + 500000, ENTRY = RE + 120000, VC = Math.sqrt(ME / PARK);
export const DRY = 30000, CAP = 30000, EXHAUST = 2000 * 9.80665, MAX = 1.2 * (DRY + CAP) * 9.80665;

export function moon19(s) {
  const a = s.phase0 + RATE * s.t, mx = DIST * Math.cos(a), my = DIST * Math.sin(a);
  return { mx, my, mvx: -RATE * my, mvy: RATE * mx };
}

const reflex = MM / (DIST * DIST * DIST);
export function gravity19(t, x, y, phase0) {
  const a = phase0 + RATE * t, mx = DIST * Math.cos(a), my = DIST * Math.sin(a);
  const rx = x - mx, ry = y - my;
  const ee = x*x + y*y, mm = rx*rx + ry*ry;
  const e = -ME / (ee * Math.sqrt(ee)), m = -MM / (mm * Math.sqrt(mm));
  // The Moon accelerates the translating origin, too.
  return { ax: e*x + m*rx - reflex*mx, ay: e*y + m*ry - reflex*my };
}

// Classical RK4. A main-drive command is a bounded inertial acceleration, held
// for this interval. At changing mass the required throttle changes with it.
export function integrate19(s, h, ux = 0, uy = 0) {
  const { t, x, y, vx, vy, phase0 } = s;
  const half = h * .5, hh = half * half;
  const xm = x + half * vx, ym = y + half * vy;
  const a = gravity19(t, x, y, phase0);
  const b = gravity19(t + half, xm, ym, phase0);
  const c = gravity19(t + half, xm + hh * (a.ax + ux), ym + hh * (a.ay + uy), phase0);
  const d = gravity19(t + h, x + h * vx + 2 * hh * (b.ax + ux), y + h * vy + 2 * hh * (b.ay + uy), phase0);
  s.x = x + h * vx + h*h/6 * (a.ax + b.ax + c.ax + 3*ux);
  s.y = y + h * vy + h*h/6 * (a.ay + b.ay + c.ay + 3*uy);
  s.vx = vx + h/6 * (a.ax + 2*(b.ax + c.ax) + d.ax + 6*ux);
  s.vy = vy + h/6 * (a.ay + 2*(b.ay + c.ay) + d.ay + 6*uy);
  s.t = t + h;
  return s;
}

// Bounded by both dynamical timescales. Determined exclusively by accepted
// state, never by render rate, time compression or a frame's remaining budget.
export function step19(s) {
  const { mx, my } = moon19(s);
  const r = Math.hypot(s.x, s.y), d = Math.hypot(s.x - mx, s.y - my);
  return Math.min(300, .008 * Math.sqrt(Math.min(r*r*r/ME, d*d*d/MM)));
}
