// The web city's buildings are new. The v6 guard still owns the original floor, walls, deck,
// spokes and yokes. This layer uses only the public controls and reads the result at 50 Hz. MIT.
import { AUTO, DT, RING, SAS } from './core.js';
import { add, cross, dot, scale, sub } from './frames.js';
import { OBSTACLES } from './city-plan.js';

const R = RING.floor, CIRCLE = 2 * Math.PI * R, D = Math.PI / 180;
const MID = R * D * RING.deck.angle;
const HULL = 22, ROOM = 25;   // core/ring_guard.cpp:39, the craft in any attitude and the guard's margin
const RANGE = 250;            // clearance shown within 250 m of the hull
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const unit = (v) => clamp(v, -1, 1);
const wrap = (s) => s - CIRCLE * Math.round(s / CIRCLE);
const open = (core) => core.ringAir?.open > 0.5 && core.deck && core.s.ringRange < 12000;
const point = (s, c, h) => [(R - h) * Math.sin(s / R), c, (R - h) * Math.cos(s / R)];

// Site axes -> the actual turning Three.js frame, before any rounding to display coordinates.
function local(s, P) {
  const x = [s.ringRefE, s.ringRefN, s.ringRefU], y = [s.ringAxE, s.ringAxN, s.ringAxU];
  const rel = sub(P, [s.ringE, s.ringN, s.ringU]);
  return [dot(rel, x), dot(rel, y), dot(rel, cross(x, y))];
}

function boxOf(b) {
  const sin = Math.sin(b.s / R), cos = Math.cos(b.s / R);
  const half = [b.l / 2, b.w / 2, (b.h + 4) / 2], centre = (b.h - 4) / 2;
  const ex = Math.abs(cos) * half[0] + Math.abs(sin) * half[2];
  const ez = Math.abs(sin) * half[0] + Math.abs(cos) * half[2];
  return { b, sin, cos, half, centre, x: (R - centre) * sin, z: (R - centre) * cos, ex, ez };
}

// Continuous segment against an oriented building. A slab pass rejects most cases. At rounded
// corners the squared distance to the box is quadratic between each crossing of a face plane.
// Solve those intervals for first contact, including tangencies and starts within the shell.
function contact(box, p, q, radius, until) {
  const { b, cos, sin, half, centre } = box;
  const pos = [p[0] * cos - p[2] * sin, p[1] - b.c, R - p[0] * sin - p[2] * cos - centre];
  const x = q[0] - p[0], z = q[2] - p[2];
  const delta = [x * cos - z * sin, q[1] - p[1], -x * sin - z * cos];
  let lo = 0, hi = until;
  for (let k = 0; k < 3; k++) {
    const a = pos[k], v = delta[k], e = half[k] + radius;
    if (Math.abs(v) < 1e-10) { if (Math.abs(a) > e) return null; continue; }
    const t0 = (-e - a) / v, t1 = (e - a) / v;
    lo = Math.max(lo, Math.min(t0, t1));
    hi = Math.min(hi, Math.max(t0, t1));
    if (hi < lo) return null;
  }
  if (!radius) return lo;
  const times = [lo, hi];
  for (let k = 0; k < 3; k++) if (Math.abs(delta[k]) > 1e-10) {
    for (const side of [-half[k], half[k]]) {
      const f = (side - pos[k]) / delta[k];
      if (f > lo && f < hi) times.push(f);
    }
  }
  times.sort((a, b) => a - b);
  for (let i = 1; i < times.length; i++) {
    const t = times[i - 1], midpoint = (t + times[i]) * 0.5;
    let a = 0, b = 0, c = -radius * radius;
    for (let k = 0; k < 3; k++) {
      const v = delta[k], mid = pos[k] + midpoint * v;
      if (Math.abs(mid) <= half[k]) continue;
      const off = pos[k] + t * v - Math.sign(mid) * half[k];
      a += v * v;
      b += off * v;
      c += off * off;
    }
    if (c <= 1e-8) return t;
    const disc = b * b - a * c;
    if (a > 0 && b < 0 && disc >= -1e-7) {
      const f = t + c / (Math.sqrt(Math.max(0, disc)) - b);
      if (f <= times[i] + 1e-9) return Math.min(f, times[i]);
    }
  }
  return null;
}

// Advance along the cylindrical floor using the actual radius under the ship. This path is used
// for prediction only. Contact and the camera are always checked in Cartesian Ring coordinates.
function future(d, dt) {
  const rate = d.along * R / Math.max(1, R - d.height);
  return point(MID + d.sectorS + dt * rate, d.c + d.across * dt, d.height + d.vertical * dt);
}

// Time interval along one coordinate for a moving centre to be in a slab.
function interval(offset, velocity, half, begin, end) {
  if (Math.abs(velocity) < 1e-8) return Math.abs(offset) <= half ? [begin, end] : null;
  const t = -offset / velocity, dt = half / Math.abs(velocity);
  const lo = Math.max(begin, t - dt), hi = Math.min(end, t + dt);
  return lo <= hi ? [lo, hi] : null;
}

// A deck-hold stick winds up a velocity. It bleeds off at 2 m/s² after release (deck.cpp). A
// wing-borne pilot banks into a turn. Check both the present path and a short steering forecast.
function threat(boxes, d, air, h, hold) {
  const speed = Math.max(1, Math.abs(d.along)), direction = Math.sign(d.along);
  const u = d.along * R / Math.max(1, R - d.height);
  const horizon = hold ? clamp(2.2 + Math.hypot(d.along, d.across) / 3.5, 3, 26) : 6;
  const bank = clamp(air.bank + 20 * h.roll, -65, 65) * D;
  const lateral = direction * clamp(9.81 * d.apparentG * Math.tan(bank) + h.yaw * Math.min(9, speed * 0.06) + 0.5 * h.ty, -9, 9);
  let first = null, limit = horizon;
  for (const { b } of boxes) {
    if (d.height + Math.min(0, d.vertical * limit) > b.h + ROOM) continue;
    const along = wrap(MID + d.sectorS - b.s);
    const span = (b.l / 2 + ROOM) * R / (R - b.h - ROOM);
    if (Math.abs(along) > span + Math.abs(u) * limit) continue;
    const at = interval(along, u, span, 0, limit);
    if (!at) continue;
    const vertical = interval(d.height - (b.h - 4) / 2, d.vertical, (b.h + 4) / 2 + ROOM, at[0], at[1]);
    if (!vertical) continue;
    const side = d.c - b.c;
    const straight = interval(side, d.across, b.w / 2 + ROOM, vertical[0], vertical[1]);
    const bent = hold ? null : interval(side, d.across + 0.5 * lateral * Math.min(4, vertical[1]), b.w / 2 + ROOM, vertical[0], vertical[1]);
    if (!straight && !bent) continue;
    limit = Math.min(straight?.[0] ?? Infinity, bent?.[0] ?? Infinity);
    first = { b, seconds: limit };
  }
  return first;
}

function steer(d, a, pilot, hold) {
  const h = { ...pilot };
  if (hold) {
    // Centred controls brake in both horizontal directions and arrest sink, preserving gear state.
    h.pitch = h.roll = h.yaw = h.tx = h.ty = h.tz = 0;
    h.throttle = 0.5;
  } else {
    // A coordinated turn towards the central flight lane. Keep altitude in the denser air when
    // possible. The v6 guard can always overrule these inputs and takes priority when already flying.
    const sign = d.along < 0 ? 1 : -1;
    const v = Math.max(60, Math.abs(d.along)), airspeed = Math.max(60, a.airspeed);
    const nose = 2.45 * ((221 - v) / 101) ** 2 * (120 / airspeed) ** 2 * Math.exp((d.height - 45) / 75);
    const inclination = clamp(sign * (0.85 * d.c + 3.5 * d.across), -42, 42);
    const pitch = clamp(nose + (0.13 * (55 - d.height) - 0.8 * d.vertical) / v / D, -6, 9);
    h.roll = unit((inclination - a.bank) / 17);
    h.pitch = unit((pitch - a.pitch) / 8);
    h.yaw = unit(sign * (0.028 * d.c + 0.24 * d.across));
    h.ty = unit(sign * (0.15 * d.c + 0.9 * d.across));
  }
  return h;
}

// Stick and translation in deck hold command velocity in nose axes. Measure the input against
// the nearest face of the obstacle. Flying parallel to a long wall can point towards its centre.
function deckRequest(d, h, b) {
  if (!b || ![b.s, b.c, b.w, b.l, b.h, d.heading].every(Number.isFinite)) return null;
  const along = (R - d.height) * Math.sin((b.s - MID - d.sectorS) / R), across = b.c - d.c;
  const ca = Math.cos(b.angle || 0), sa = Math.sin(b.angle || 0);
  const x = along * ca + across * sa, y = across * ca - along * sa;
  const dx = x - clamp(x, -b.l / 2, b.l / 2), dy = y - clamp(y, -b.w / 2, b.w / 2);
  const gap = Math.hypot(dx, dy);
  const nx = (dx * ca - dy * sa) / (gap || 1), ny = (dx * sa + dy * ca) / (gap || 1);
  const ch = Math.cos(d.heading * D), sh = Math.sin(d.heading * D);
  const fwd = -h.pitch + h.tx / 10, right = h.roll + h.ty / 10;
  const command = nx * (fwd * ch - right * sh) + ny * (fwd * sh + right * ch);
  const commanded = Math.hypot(fwd, right, h.yaw) > 0.02 || h.throttle < 0.44 || h.throttle > 0.56;
  return { commanded, pressing: command > 0.02 && gap < 70 && d.height <= b.h + ROOM };
}

// A low obstacle normally calls for a climb. Check the same collision index above the tail,
// centre and nose along the initial braking drift. The altitude reserve includes room to arrest
// a climb already in progress. A tree's base is the ground under it, never an open underside.
function ceiling(world, d) {
  const overhead = (kind, bottom) => kind !== 'tree' && kind !== 'shrub' && bottom > d.height;
  if (!world?.sweep || !Number.isFinite(d.heading)) return false;
  const ch = Math.cos(d.heading * D), sh = Math.sin(d.heading * D);
  const rate = R / Math.max(1, R - d.height);
  const up = Math.max(0, d.vertical);
  // One second of climb, then a 5 m/s² vertical arrest (deck.cpp), plus fin clearance.
  const rise = Math.max(15, 6 + up + up * up / 10);
  for (const offset of [-12, 0, 12]) {
    const s = MID + d.sectorS + rate * offset * ch, c = d.c + offset * sh;
    const from = point(s, c, d.height + 10);
    const to = point(s + 1.5 * rate * d.along, c + 1.5 * d.across, d.height + rise);
    const hit = world.sweep(from, to, 10);
    if (hit && overhead(hit.object, hit.bottom)) return true;
  }
  return false;
}

export class CityGuard {
  constructor(sites = OBSTACLES) {
    this.boxes = sites.map(boxOf);
    this.roof = this.boxes.reduce((v, b) => Math.max(v, b.b.h), 0);
    this.world = null;   // optional spatial index with the additional ground structures
    this.reset();
  }

  reset() {
    this.world?.reset?.();
    this.dfw?.reset();
    this.traffic15?.reset();
    this.hit = this.closest = this.prev = this.avoid = null;
    this.message = '';
    this.active = false;
    this.centred = false;   // consumed by main once after the guard changes a pilot's mode to deck hold
    this.takes = 0;
    this.clearance = Infinity;
  }

  // Exact segment/sphere sweep in Ring space. A zero-radius cast is a ray segment.
  sweep(from, to, radius = HULL) {
    if (this.world?.sweep) return this.world.sweep(from, to, radius);
    let hit = null;
    const x0 = Math.min(from[0], to[0]) - radius, x1 = Math.max(from[0], to[0]) + radius;
    const y0 = Math.min(from[1], to[1]) - radius, y1 = Math.max(from[1], to[1]) + radius;
    const z0 = Math.min(from[2], to[2]) - radius, z1 = Math.max(from[2], to[2]) + radius;
    for (const box of this.boxes) {
      const { b, x, z, ex, ez } = box;
      if (x - ex > x1 || x + ex < x0 || z - ez > z1 || z + ez < z0 || b.c - b.w / 2 > y1 || b.c + b.w / 2 < y0) continue;
      const fraction = contact(box, from, to, radius, hit?.fraction ?? 1);
      if (fraction !== null && (!hit || fraction < hit.fraction)) hit = { id: b.id, zone: b.zone, fraction };
    }
    return hit;
  }

  cast(core, from, to, radius = 2) {
    if (!open(core)) return null;
    return this.sweep(local(core.s, from), local(core.s, to), radius);
  }

  impactPose(core,pose,P,axes) {
    // A stopped aircraft may be inside a broad-phase envelope. Retracting to
    // fraction zero would put the eye inside the cabin. Compose from the clear side.
    const d=core.deck, atRing=open(core);
    const axis=atRing?[core.s.ringAxE,core.s.ringAxN,core.s.ringAxU]:axes.right;
    const up=atRing?scale(sub(sub(P,[core.s.ringE,core.s.ringN,core.s.ringU]),scale(axis,d.c)),-1/Math.max(1,R-d.height)):[0,0,1];
    const side=atRing?axis:axes.right;
    const along=atRing?cross(up,axis):axes.fwd;
    const pull=(atRing&&d.along<0)?1:-1;
    const towards=atRing&&d.c>0?-1:1;
    const world=atRing?this.world:this.dfw?.world;
    let best=0,eye=add(P,scale(up,56));
    for(const lift of [21,44,66])for(const sign of [towards,-towards])for(const fore of [pull,-pull,0]){
      const trial=add(P,add(scale(up,lift),add(scale(along,fore*48),scale(side,sign*39))));
      const a=atRing?local(core.s,trial):trial,b=atRing?local(core.s,P):P;
      const loss=world?.sweep(a,b,1.5);
      const free=loss?.fraction??1;
      if(free>best){eye=trial;best=free;}
      if(free>.88)return {eye,target:add(P,scale(up,7)),up};
    }
    return {eye,target:add(P,scale(up,7)),up};
  }

  camera(core, pose, P) {
    if (this.dfw?.near(core.s)) return this.dfw.camera(core.s, pose, P);
    const hit = this.cast(core, P, pose.eye, 2);
    if (!hit) return pose;
    const delta = sub(pose.eye, P);
    const f = Math.max(0, hit.fraction - 0.5 / Math.max(1, Math.hypot(...delta)));
    return { ...pose, eye: add(P, scale(delta, f)) };
  }

  // Exact distance to the nearest solid envelope, minus a ball enclosing the entire craft.
  nearest(p, range = Infinity) {
    if (this.world?.nearest) return this.world.nearest(p, Number.isFinite(range) ? Math.min(CIRCLE / 2, range) : RANGE);
    let minimum = (range + HULL) ** 2, nearest = null;
    for (const box of this.boxes) {
      const { b, sin, cos, half, centre, ex, ez } = box;
      if (Math.abs(p[0] - box.x) > range + HULL + ex || Math.abs(p[2] - box.z) > range + HULL + ez) continue;
      const across = Math.max(0, Math.abs(p[1] - b.c) - half[1]);
      if (across * across >= minimum) continue;
      const along = Math.max(0, Math.abs(p[0] * cos - p[2] * sin) - half[0]);
      const up = Math.max(0, Math.abs(R - p[0] * sin - p[2] * cos - centre) - half[2]);
      const square = along * along + across * across + up * up;
      if (square < minimum) { minimum = square; nearest = b; }
    }
    return nearest && { id: nearest.id, zone: nearest.zone, metres: Math.sqrt(minimum) - HULL };
  }

  stop(s, hit, kind) {
    this.hit = { ...hit, t: s.t, kind };
    this.message = (hit.object || 'Obstacle') + ' · flight stopped';
    this.active = false;
    return this.hit;
  }

  // Call after each tick flown by another pilot, e.g. cruise. Never join two unrelated starts.
  observe(core) {
    if (this.hit) return this.hit;
    const { s, deck: d } = core;
    if(s.ringRange<10500 && core.ringAir?.open>.5)this.traffic15?.stationStep(core);
    this.clearance = Infinity;
    if (!open(core) || d.height > this.roof + HULL + RANGE || Math.abs(d.c) > RING.width / 2 + HULL + RANGE) {
      this.prev = null;
      return null;
    }
    const p = point(MID + d.sectorS, d.c, d.height), prev = this.prev;
    const nearby = this.nearest(p, RANGE);
    this.clearance = nearby?.metres ?? Infinity;
    if (nearby && (!this.closest || nearby.metres < this.closest.metres)) this.closest = { ...nearby, t: s.t };
    this.prev = { p, t: s.t };
    const continuous = prev && Math.abs(s.t - prev.t - DT) < 1e-6;
    // A tree can be inside the conservative 22 m shell and still pass under a wing. When the
    // directed aircraft hull is available, it alone decides contact. No shell-based early stop.
    if (this.world?.contact) {
      const collision = this.world.contact(core, p, continuous ? prev.p : null);
      return collision ? this.stop(s, collision, continuous ? 'sweep' : 'contact') : null;
    }
    if (continuous && this.clearance <= Math.hypot(p[0] - prev.p[0], p[1] - prev.p[1], p[2] - prev.p[2])) {
      const crossed = this.sweep(prev.p, p);
      if (crossed) return this.stop(s, crossed, 'sweep');
    }
    if (this.clearance <= 0) return this.stop(s, nearby, 'contact');
    return null;
  }

  controls(core, hands) {
    const { s, deck: d, guard, ringAir: a } = core;
    const hold = s.sas === SAS.deck;
    // The full world predictor sees *all* manual motion, including sideways translation, reverse
    // and TV. It has the core readouts for actual velocity, attitude, rates and thrust authority.
    const permit = open(core) && guard?.on > 0.5 && !guard.flying && s.auto === AUTO.off && !s.crashed;
    const enabled = permit && (this.world?.threat || (!d.onDeck && !core.tv?.flying &&
      d.height < this.roof + 50 && Math.abs(d.c) < RING.width / 2 && (hold || (a.inside && s.airLaw && d.along < -55))));
    const risk = enabled && (this.world?.threat ? this.world.threat(d, a, hands, hold, core) : threat(this.boxes, d, a, hands, hold));
    if (!enabled || this.avoid?.hold !== hold) this.avoid = null;
    const request = enabled && hold && deckRequest(d, hands, risk?.b || this.avoid?.b);
    if (risk) {
      // During TV capture the curved forecast can flicker as the drive swivels. With untouched
      // neutral controls allow two engine time constants (deck.cpp) for the response to settle.
      this.avoid = { hold, until: s.t + (hold ? 0.8 : 1.4), id: risk.b.id, b: risk.b, commanded: request?.commanded };
    } else if (this.avoid) {
      // A held command can creep into the same wall as its stopping forecast shortens. When every
      // forecast is clear, pass a release or a turn away through on the very same 20 ms tick.
      const settled = s.t >= this.avoid.until;
      if (hold ? !request?.pressing && (this.avoid.commanded || request?.commanded || settled) : settled) this.avoid = null;
    }
    if (this.avoid && !this.active) this.takes++;
    this.active = !!this.avoid;
    this.message = this.active ? (hold ? 'City guard · braking' : 'City guard · steering clear') : '';
    if (!this.active) return hands;
    const adjusted = this.world?.steer ? this.world.steer(d, a, hands, hold, core) : steer(d, a, hands, hold);
    if (!hold && core.s.sas === SAS.deck) {
      this.centred = true;
      this.avoid.hold = true;
      this.message = 'City guard · braking in deck hold';
    }
    if (this.avoid.b?.moving) {
      this.message = 'Traffic · avoiding crossing path';
      if (this.avoid.hold && !risk) return { ...adjusted, throttle: 0.5 };
    }
    if (this.avoid.hold && adjusted.throttle > 0.56 && ceiling(this.world, d)) {
      return { ...adjusted, throttle: 0.5 };
    }
    return adjusted;
  }

  step(core, hands, n) {
    if (this.hit || n <= 0) return core.s;
    if (this.dfw?.near(core.s, n)) return this.dfw.step(this, core, hands, n);
    const { s, deck: d } = core;
    const dt = n * DT;
    const travel = dt * (Math.hypot(s.vrelE, s.vrelN, s.vrelU) + 100 * dt);
    if (!(core.ringAir?.open > 0.5 && d) || s.ringRange - travel > 6500) {
      this.prev = this.avoid = null;
      this.clearance = Infinity;
      this.active = false;
      this.message = '';
      return core.step(n);
    }
    if ((!this.prev || this.prev.t !== s.t) && this.observe(core)) return s;
    for (let i = 0; i < n; i++) {
      const requested = this.controls(core, hands);
      // If the next 20 ms would cross the shell, end the attempt at the last good state. Never
      // overwrite a WASM coordinate or rewind. The post-step sweep covers changes in acceleration.
      if (!this.world?.contact && this.prev && this.clearance < (Math.hypot(d.along, d.across, d.vertical) * DT + 1)) {
        const imminent = this.sweep(this.prev.p, future(d, DT), HULL + 0.12);
        if (imminent) { this.stop(s, imminent, 'imminent'); break; }
      }
      core.controls(requested);
      if (this.active && core.bankStep) core.bankStep();
      else core.step(1);
      if (this.observe(core) || s.crashed) break;
    }
    return core.s;
  }
}
