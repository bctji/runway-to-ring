import {STRIDE17,packSurface17,unpackSurface17} from './surface-tape17.js';
// Flight Film · the recorder, edit clock and cameras, independent of the page. MIT.
// A recent, detailed rolling window and a progressively thinned history share a
// fixed number of buffers. No copies of the core heap. No frame ever owns input.
import { DT, OUT, RING } from './core.js';
import { gearWidth12, readGear12, writeGear12 } from './recorder12-systems.js';
import { RE, add, bodyAxes, cross, dot, heightOf, length, scale, sub, unit } from './frames.js';
import { placeOf, ringOf } from './replay.js';

const LIMIT = 20 * 1024 * 1024;                    // bytes of floating point readouts
const EVERY = 0.04;                                 // s, at most 25 samples/s in normal flight
const CUT = 0.51;                                   // never interpolate a skip as flown
const BLOCKS = new Set(['deck', 'autoland', 'ret', 'dock', 'ringAir', 'tv', 'boom',
  'craft', 'sky', 'sea', 'ship', 'rig', 'shore']);
const SWITCHES = new Set(['phase', 'fdPhase', 'auto', 'sas', 'crashed', 'gear', 'fdGear',
  'onGround', 'onDeck', 'open', 'inside', 'flying', 'hands', 'on', 'valid', 'airLaw',
  'docked', 'touched', 'tdPad', 'tdT', 'tdVerdict', 'pad', 'verdict', 'cT', 'gone']);
const ANGLES = new Set(['hdg', 'roll', 'pitch', 'heading', 'yaw', 'bank', 'angle']);
const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));

export function layout(core) {
  return [{ key: 's', names: [...OUT, 'ringRoll', 'ringPitch'] },
    ...core.blocks.filter(b => BLOCKS.has(b.key)).map(({ key, names }) => ({ key, names })),
    { key: 'pilot', names: ['pitch', 'roll', 'yaw', 'throttle'] }];
}

export class Recorder {
  constructor(core, budget = LIMIT) {
    this.parts = layout(core);
    this.budget = budget;
    this.allocate(core.systems?.schema === 1);
  }

  allocate(gear) {
    this.gear = gear;
    this.width = this.parts.reduce((n, p) => n + p.names.length, 0) + (gear ? gearWidth12 : 0);
    this.capacity = Math.floor(this.budget / (8 * this.width));
    this.window = Math.floor(0.625 * this.capacity);
    if (this.capacity < 16) throw new RangeError('Flight Film needs at least 16 marks');
    this.recent = new Array(this.window);
    this.old = [];
    this.free = [];
    this.reset();
  }

  reset() {
    this.separatedAt13=null;
    this.recent.fill(null);
    this.free.length = this.old.length = this.head = this.size = this.serial = 0;
    this.stride = 2;
    this.last = this.arrival = this.marker = this.impact = null;
  }

  // Keep the launch even on very long trips. When the older portion fills,
  // double its stride. The recent part always retains the full sample cadence.
  retire(m) {
    if (m !== this.marker && m.serial % this.stride) return m;
    if (this.old.length >= this.capacity - this.window) {
      this.stride *= 2;
      this.old = this.old.filter(x => {
        if (x === this.marker || !(x.serial % this.stride)) return true;
        this.free.push(x);
        return false;
      });
      if (m !== this.marker && m.serial % this.stride) return m;
    }
    this.old.push(m);
    return null;
  }

  keep(core, hands, { force = false, arrival = null, impact = false } = {}) {
    const t = core.s.t;
    if (!Number.isFinite(t)) return;
    if (this.gear !== (core.systems?.schema === 1)) {
      const at=this.separatedAt13;
      this.allocate(!this.gear);
      if(at!=null&&at<=t)this.separatedAt13=at;
    }
    if (this.last && t < this.last.t) this.reset();
    if (this.impact) return;
    const last = this.last, elapsed = last ? t - last.t : 0;
    const touch = last && arrival && arrival.t > last.t && arrival.t <= t + 1e-6;
    if (touch) this.arrival = { kind: arrival.kind, t: arrival.t };
    if (last && !force && !touch && !impact && elapsed < EVERY - 1e-6) return;
    if (impact) this.impact = { t };
    // Repeated frames of a pause share one mark. The last (possibly terminal)
    // frame can be less than one sample interval after its predecessor.
    if (last && elapsed === 0 && !impact) return;
    let m = last;
    if (!last || elapsed > 0) {
      m = this.size === this.window ? this.retire(this.recent[this.head]) : null;
      m ||= this.free.pop() || { data: new Float64Array(this.width) };
      m.serial = this.serial++;
      m.t = t;
      // During a time warp the controls traverse the frames actually drawn.
      // A huge jump has a short hold followed by a clean cut to its next pose.
      m.at = last ? last.at + Math.min(elapsed, 0.20) : 0;
      this.recent[this.head] = m;
      this.head = (this.head + 1) % this.window;
      this.size = Math.min(this.size + 1, this.window);
      this.last = m;
    }
    if (touch) this.marker = m;
    let i = 0;
    for (const p of this.parts) {
      const src = p.key === 'pilot' ? hands : core[p.key];
      for (const name of p.names) m.data[i++] = src?.[name] ?? 0;
    }
    if(core.ground17?.zone&&core.ground17.h<110)m.surface=packSurface17(core.ground17,m.surface);
    else m.surface=undefined;
    if (this.gear) writeGear12(core.systems, m.data, i, Math.round(t / DT));
  }

  // No step or recording happens while playing. The edit only borrows buffers
  // and builds a short index in time order on demand.
  film() {
    if (this.size < 2) return null;
    const marks = this.old.slice(), first = this.size < this.window ? 0 : this.head;
    for (let i = 0; i < this.size; i++) marks.push(this.recent[(first + i) % this.window]);
    // A heavily thinned archive can have minutes between consecutive poses.
    // Keep the actual flight times but let replay step over missing footage.
    let clock = 0;
    const index = marks.map((m,i) => {
      if (i) {
        const prev = marks[i-1], step = m.at - prev.at;
        clock += m.t - prev.t > CUT ? Math.min(step, .2) : step;
      }
      return { at: clock, t: m.t, data: m.data, surface:m.surface };
    });
    const film=new Film(this.parts, index, this.arrival, this.impact, this.gear ? filmGear : null);
    film.separatedAt13=this.separatedAt13;
    return film;
  }
}

// Sparse Flight Film keeps the last physical mark. The black box supplies
// its own denser 50 Hz reader, independent of the movie's 25 Hz cadence.
function filmGear(tick, mark) {
  return readGear12(mark.data, mark.data.length - gearWidth12, Math.round(mark.t / DT));
}

export class Film {
  constructor(parts, marks, arrival, impact, gear = null) {
    this.gear = gear;
    this.parts = parts;
    this.marks = marks;
    this.first = marks[0].t;
    this.duration = marks.at(-1).at;
    this.arrival = arrival;
    this.impact = impact;
    this.touch = arrival ? marks.find(m => m.t >= arrival.t - 1e-6)?.at : null;
    this.jumps = marks.some((m, i) => i && m.t - marks[i - 1].t > CUT);
  }

  scratch() {
    return Object.fromEntries(this.parts.map(p => [p.key, {}]));
  }

  read(at, into) {
    const marks = this.marks;
    let lo = 0, hi = marks.length - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (marks[mid].at <= at) lo = mid;
      else hi = mid;
    }
    const a = marks[lo], b = marks[hi], gap = b.t - a.t;
    const f = at >= b.at ? 1 : gap > CUT ? 0 : clamp((at - a.at) / (b.at - a.at), 0, 1);
    const A = a.data, B = b.data;
    let i = 0;
    for (const p of this.parts) {
      const dst = into[p.key];
      for (const name of p.names) {
        const x = A[i], y = B[i++];
        if (f === 1) dst[name] = y;
        else if (!f || x === y || SWITCHES.has(name)) dst[name] = x;
        else {
          const d = y - x;
          dst[name] = x + f * (ANGLES.has(name) && Math.abs(d) > 180 ? d - Math.sign(d) * 360 : d);
        }
      }
    }
    // Two equivalent attitude quaternions can be opposites. Always take the
    // short turn. Keep the Ring's basis orthonormal between sampled rotations
    // so a camera mounted on the floor stays at precisely the chosen height.
    if (f > 0 && f < 1) {
      const q = OUT.indexOf('qw'), s = into.s;
      const sign = A[q] * B[q] + A[q+1] * B[q+1] + A[q+2] * B[q+2] + A[q+3] * B[q+3] < 0 ? -1 : 1;
      const quat = [0, 1, 2, 3].map(j => A[q+j] + (sign * B[q+j] - A[q+j]) * f);
      const norm = Math.hypot(...quat) || 1;
      [s.qw, s.qx, s.qy, s.qz] = quat.map(x => x / norm);
      const x = [s.ringRefE, s.ringRefN, s.ringRefU], y = unit([s.ringAxE, s.ringAxN, s.ringAxU]);
      [s.ringAxE, s.ringAxN, s.ringAxU] = y;
      [s.ringRefE, s.ringRefN, s.ringRefU] = unit(sub(x, scale(y, dot(x, y))));
    }
    const g=(f===1?b:a).surface;
    if(g)into.ground17=unpackSurface17(g);
    else if(into.ground17)into.ground17=null;
    if(this.separatedAt13!=null)into.separated13=into.s.t+1e-7>=this.separatedAt13;
    if (this.gear) into.s.equipment12 = into.systems = this.gear(into.s.t / DT, f === 1 ? b : a);
    return into;
  }
}

export const ANGLES_OF_VIEW = ['Director', 'Chase', 'Wing', 'Fly-by'];
export const SPEEDS = [0.25, 0.5, 1, 2, 4];

export class Player {
  constructor(film) {
    this.film = film;
    this.core = film.scratch();
    this.sample = film.scratch();
    this.rate = 1;
    this.angle = 0;
    this.paused = false;
    this.start = Math.max(0, film.duration - 20);
    this.seek(this.start);
  }

  seek(at, advancing=false) {
    if (Number.isFinite(at)){
      if(!advancing)this.core.surfaceSeek17=(this.core.surfaceSeek17||0)+1;
      this.at = clamp(at, 0, this.film.duration);
    }
    this.film.read(this.at, this.core);
    if (this.at === this.film.duration) this.paused = true;
  }

  toggle() {
    if (this.paused && this.at >= this.film.duration) this.seek(this.start);
    this.paused = !this.paused;
  }

  advance(dt) {
    if (!this.paused) this.seek(this.at + clamp(dt, 0, 0.25) * this.rate,true);
  }

  // A replay is deterministic even when the player drags backwards. Fly-by
  // stands still in each shot, with its tripod set near the midpoint. Select
  // the same shot by seeking, with no position inherited from the previous one.
  pose({ aspect = 1.6, ground = () => 0 } = {}) {
    const { at, film } = this;
    const shot = Math.floor(at / 7);
    const angle = this.angle || [1, 3, 2, 3][shot % 4];
    let mid = Math.min(film.duration, shot * 7 + 3.5);
    // Selecting Fly-by explicitly gives a long uninterrupted shot of a
    // maneuver. At a landing keep one vantage overlooking the actual pad.
    if (this.angle === 3) {
      const end = film.duration - Math.floor((film.duration - at) / 30) * 30;
      const begin = Math.max(0, end - 30);
      mid = film.touch != null && film.touch >= begin && film.touch <= end
        ? film.touch : (begin + end) * .5;
    }
    const anchor = angle === 3 ? film.read(mid, this.sample).s : null;
    return frameCamera(angle, this.core.s, anchor, aspect, ground);
  }
}

const earthUp = p => unit(add(p, [0, 0, RE]));
const axes = s => bodyAxes([s.qw, s.qx, s.qy, s.qz]);
const onRing = (s, at) => s.ringRange < 8500 && at.h > -10 && at.h < 1250 && Math.abs(at.c) < RING.width / 2 + 5;
const offset = (p, x, a, y, b, z, c) => add(add(p, scale(x, a)), add(scale(y, b), scale(z, c)));

export function frameCamera(angle, s, anchor, aspect = 1.6, ground = () => 0) {
  const P = placeOf(s), a = axes(s), r = ringOf(s), at = r.of(P), deck = onRing(s, at);
  const up = deck ? scale(r.out(at.th), -1) : earthUp(P);
  let eye, top = up, label = ANGLES_OF_VIEW[angle];
  if (angle === 3 && anchor) {
    const home = placeOf(anchor), k = ringOf(anchor), spot = k.of(home);
    if (deck && onRing(anchor, spot) && Math.abs(spot.c - at.c) < 720) {
      // The position is a longitude and two distances on the rotating station.
      // Away from the clear flight deck the tripod is above the surrounding city.
      const th = spot.th + 12 / RING.floor;
      const c = spot.c + (spot.c > 0 ? -58 : 58);
      const sector = Math.atan2(Math.sin(th - Math.PI / 6), Math.cos(th - Math.PI / 6));
      const h = Math.abs(sector) * RING.floor < 720 && Math.abs(c) < 265 ? 7 : 125;
      eye = r.put(th, c, h);
      top = scale(r.out(th), -1);
      label = 'Ring fly-by';
    } else if (!deck && anchor.ringRange < 12000 && s.ringRange < 12000) {
      // Within docking range, tie the shot to the station in all three axes.
      const d = sub(home, k.R);
      eye = offset(r.R, r.x, dot(d,k.x) + 38, r.y, dot(d,k.y) - 48, r.z, dot(d,k.z) + 28);
      top = r.x;
      label = 'Hub fly-by';
    } else if (!deck && s.ringRange > 12000) {
      const b = axes(anchor);
      eye = offset(home, b.right, 72, earthUp(home), 13, b.fwd, 15);
      top = earthUp(eye);
    }
    // A sparse warp or a world boundary may put the tripod on the far side of
    // the planet or inside the craft. Use a close exterior instead.
    if (!eye || length(sub(eye, P)) > 1500 || length(sub(eye, P)) < 26) {
      eye = null;
      angle = 2;
      label = 'Wing';
      top = up;
    }
  }
  if (!eye) {
    const side = angle === 1 ? -20 : 42, along = angle === 1 ? -55 : 23;
    eye = offset(P, a.fwd, along, a.right, side, up, angle === 1 ? 14 : 8);
    if (deck) {
      const k = r.of(eye);
      eye = r.put(k.th, clamp(k.c, -484, 484), Math.max(4, k.h));
    }
  }
  if (!deck && s.alt < 12000) {
    const below = ground(eye) + 5 - heightOf(eye);
    if (below > 0) eye = add(eye, scale(earthUp(eye), below));
  }
  if (length(sub(P, eye)) < 24) eye = add(P, scale(up, 37));
  return compose(eye, P, top, aspect, label);
}

export function compose(eye, target, top, aspect, label) {
  const v = sub(target, eye), dir = unit(v);
  let vertical = top;
  if (Math.abs(dot(dir, vertical)) > 0.995) vertical = Math.abs(dir[2]) < 0.8 ? [0, 0, 1] : [1, 0, 0];
  const up = unit(sub(vertical, scale(dir, dot(dir, vertical))));
  const reach = label === 'Chase' ? 32 : label === 'Wing' ? 24 : 28;
  const fov = clamp(360 / Math.PI * Math.atan(reach / (Math.min(1, aspect) * Math.max(1, length(v)))), 1.7, 88);
  return { eye, target, up, label, fov };
}
