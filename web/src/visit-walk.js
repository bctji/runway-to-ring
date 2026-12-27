// The same WASM walker on both floors and in the car. The cabin does not move
// the camera. It supplies a moving floor to the land tile under the walker's feet.
import { gait } from './visit-gait.js';
import { DT } from './core.js';
import { WALK, WHERE, USE } from './walk-core.js';
import { groundOf, solidsOf, tileOf, TILE_S } from './walk-land.js';
import { CAR, GATEWAY, ENTRY, FOUND, HALL, LIFT, OVERLOOK, PAD, STRUCTURE, VIEW, local, setLift, world } from './visit-plan.js';

export function withVisit(plan) {
  if (!plan) return null;
  return {
    groundAt: (s, c) => plan.groundAt(s, c),
    wetAt: (s, c) => plan.wetAt(s, c),
    solids: (s0, s1) => {
      const list = plan.solids(s0, s1);
      return s1 < GATEWAY.s - GATEWAY.l / 2 || s0 > GATEWAY.s + GATEWAY.l / 2 ? list : list.concat(STRUCTURE);
    },
  };
}

const [I, J] = tileOf(LIFT.s, LIFT.c);
const smooth = (t) => t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const byLift = (x, z) => Math.abs(x - CAR.x) < CAR.half - 0.1 && z > CAR.front + 0.47 && z < CAR.back;
const here = (o) => o.open > 0.5 && Math.round(o.where) === WHERE.floor && !(o.aboard > 0.5);
const above = (o) => o.h > VIEW.floor - 1;
const total = CAR.seconds + 2 * CAR.close;
const EXIT = world(CAR.x, CAR.front - 2.25);

// Height eases in and out; the top speed is 2.56 m/s, under the walk's
// 3 m/s step-following rate. Doors unlock only at the two landings.
export function carAt(elapsed, up) {
  const close = smooth(elapsed / CAR.close), ride = smooth((elapsed - CAR.close) / CAR.seconds);
  const open = smooth((elapsed - CAR.close - CAR.seconds) / CAR.close);
  return { height: HALL.floor + (VIEW.floor - HALL.floor) * (up ? ride : 1 - ride),
    ground: up ? 1 - close : open, gallery: up ? open : 1 - close };
}

// The scenery and the collision read the same plan. Only one existing tile changes.
// Keep its original terrain and every other solid, refreshing just the solid fields.
function tileFor(wc, land) {
  const plan = land.plan, ground = groundOf(plan, I, J);
  const solids = plan.solids(I * TILE_S - 1, (I + 1) * TILE_S + 1);
  return () => {
    const { data, n, left } = solidsOf(solids, I, J);
    if (left || !wc.tile(I, J, ground, data, n)) throw new Error('Gateway lift could not update its floor tile');
  };
}
function point(o, to) {
  const d = Math.hypot(to.s - o.s, to.c - o.c);
  const a = wrap(Math.atan2(to.c - o.c, to.s - o.s) - o.heading) * 180 / Math.PI;
  const dir = Math.abs(a) > 154 ? 'Turn around' : Math.abs(a) > Math.max(3, Math.min(22, 85 / Math.max(1, d)))
    ? 'Turn ' + (a > 0 ? 'right' : 'left') + ' ' + Math.round(Math.abs(a)) + '°' : 'Straight ahead';
  return dir + ' · ' + Math.ceil(d) + ' m';
}
export function ladder(o) {
  const x = WALK.ladderX, y = -WALK.ladderY - 0.7, a = o.craftTurn;
  return { s: o.craftS + x * Math.cos(a) - y * Math.sin(a), c: o.craftC + x * Math.sin(a) + y * Math.cos(a) };
}

export const visit = {
  trip: null, used: false, seen: false, observed: false,
  moving() { return !!this.trip && this.trip.t > CAR.close && this.trip.t < total - CAR.close; },
  reset() {
    if (this.trip || FOUND.height !== HALL.floor) {
      setLift(HALL.floor, 1, 0);
      this.restore?.();
    }
    this.trip = this.restore = null;
    gait.reset();
    this.used = this.seen = this.observed = false;
  },
  controls(wc, land, c) {
    const o = wc.o, pressed = c.use && !this.used;
    this.used = !!c.use;
    if (!land || !here(o)) return;
    const { x, z } = local(o);
    if (!this.trip && pressed && o.ground > 0.5 && !o.use) {
      // Reserve braking room when someone presses Use while running back out.
      const aboard = byLift(x, z) && z + Math.min(0, o.vc) * o.speed / (2 * WALK.push) > CAR.front + .34;
      const up = FOUND.height < 1;
      const call = Math.abs(x - CAR.x) < 2.5 && z < CAR.front && z >= CAR.front - 2.2 && above(o) === up;
      if ((aboard && Math.abs(o.h - FOUND.height) < 0.12) || call) {
        this.restore = tileFor(wc, land);
        this.trip = { t: 0, up, aboard };
      }
    }
    if (this.trip) {
      c.use = false;
      // The doors travel before the car. Look remains free throughout the ride.
      if (this.trip.aboard) Object.assign(c, { fwd: 0, right: 0, run: false, jump: false });
    }
  },
  step(wc, land, n) {
    if (!this.trip || !land) return gait.advance(wc, n);
    let o = wc.o;
    while (this.trip && n > 0) {
      const m = this.trip;
      m.t = Math.min(total, m.t + DT);
      const p = carAt(m.t, m.up);
      setLift(p.height, p.ground, p.gallery);
      this.restore();
      o = gait.advance(wc, 1);
      n--;
      if (m.t >= total - 1e-8) {
        setLift(m.up ? VIEW.floor : HALL.floor, m.up ? 0 : 1, m.up ? 1 : 0);
        this.restore();
        if (m.up && m.aboard) { this.seen = true; this.observed = false; }
        this.trip = null;
      }
    }
    return n > 0 ? gait.advance(wc, n) : o;
  },
  status(o, touch) {
    if (!here(o) || o.breath < 0.8 || o.climbing || (o.use && o.use !== USE.board)) return null;
    const { x, z } = local(o);
    const onSite = Math.abs(x) < VIEW.x + 1 && z > VIEW.front - 1.8 && z < VIEW.back + 1;
    const use = touch ? 'USE' : 'E';
    if (!onSite || (this.seen && !above(o) && z < HALL.front - .35)) {
      if (!o.craft || Math.abs(o.craftS - PAD) > 35 || Math.hypot(x, z) > 112 || z > 12 || o.c < -18 || o.h > 2) return null;
      if (this.seen) return o.use === USE.board ? null : { line: 'PAD 2 · SHIP LADDER', hint: point(o, ladder(o)) + ' · ' + use + ' to board' };
      return { line: 'GATEWAY · LOOKOUT LIFT', hint: point(o, ENTRY) + (o.use === USE.board ? ' · ' + use + ' boards the ship' : ' · Amber entrance') };
    }
    if (this.trip) {
      const m = this.trip;
      return { line: 'GLASS LIFT · ' + (m.up ? 'UP' : 'DOWN') + ' · ' + FOUND.height.toFixed(1) + ' m',
        hint: !m.aboard ? 'Lift arriving' : m.t < CAR.close ? 'Doors closing' : m.t > CAR.close + CAR.seconds ? 'Doors opening' : 'Look around · doors open toward the pad' };
    }
    if (byLift(x, z)) return { line: 'GATEWAY · GLASS LIFT', hint: above(o)
      ? 'Exit · ' + point(o, EXIT) + ' · ' + use + ' to descend'
      : this.seen ? 'Exit · ' + point(o, EXIT) + ' · ' + use + ' to go up' : use + ' to ride to the lookout' };
    if (above(o)) {
      const near = Math.hypot(o.s - OVERLOOK.s, o.c - OVERLOOK.c) < 2.6;
      if (near) this.observed = true;
      if (this.observed && !near) {
        const target = Math.abs(x - CAR.x) > 1.4 ? EXIT : LIFT;
        return { line: 'LOOKOUT · RETURN LIFT', hint: point(o, target) + ' · Step inside' };
      }
      const to = z > CAR.front - 1.1 && Math.abs(x - CAR.x) < CAR.half ? EXIT : OVERLOOK;
      return { line: 'LOOKOUT · 18 m ABOVE THE DECK', hint: near && o.craft
        ? 'Ship · ' + point(o, { s: o.craftS, c: o.craftC }) + ' · Look down'
        : 'Pad 2 window · ' + point(o, to) };
    }
    if (this.seen) return { line: 'GATEWAY · PAD 2', hint: 'Exit · ' + point(o, ENTRY) };
    if (z < HALL.front && Math.abs(x - HALL.entrance) > HALL.halfDoor - 0.5) return { line: 'GATEWAY · ARRIVALS', hint: 'Entrance · ' + point(o, ENTRY) };
    const route = z > CAR.front && Math.abs(x - CAR.x) > CAR.half ? world(CAR.x, CAR.front - 2.6) : LIFT;
    return { line: 'GATEWAY · ARRIVALS', hint: 'Glass lift · ' + point(o, route) + ' · Step inside' };
  },
};
