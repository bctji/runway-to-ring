// First-person contact and camera response for WALK-002. Fixed 20 ms accepted
// travel only. Render offsets are independent of controls and sound. MIT.
import { DT, RING } from './core.js';
import { WHERE } from './walk-core.js';

export const MAX_CONTACTS = 4;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const quiet = () => ({ ahead: 0, side: 0, up: 0, roll: 0, nod: 0, speed: 0, run: 0, foot: 0, impact: 0 });
const unit = (p) => { const length = Math.hypot(...p) || 1; return p.map((v) => v / length); };
const radians = Math.PI / 180;

class Spring {
  x = 0;
  v = 0;
  update(goal, rate) {
    const delta = this.x - goal, b = this.v + rate * delta, decay = Math.exp(-rate * DT);
    this.x = goal + (delta + DT * b) * decay;
    this.v = (this.v - rate * DT * b) * decay;
    return this.x;
  }
}

// Home::gait::Stride response, expressed in metres of movement relative to gaze.
export class Stride {
  constructor() { this.clear(); }
  clear() {
    this.cycle = .57;
    this.side = 1;
    this.energy = this.pace = this.previous = 0;
    for (const key of ['sway','sink','pitch','lean','fore']) this[key] = new Spring();
  }
  step(ahead, right, load = 1, supported = true) {
    const h = quiet(), travel = Math.hypot(ahead,right);
    if (!Number.isFinite(travel) || !Number.isFinite(load) || travel > .15) { this.clear(); return h; }
    const speed = supported && travel > .0001 ? travel / DT : 0;
    const change = clamp((speed - this.previous) / DT, -7, 7);
    const dir = travel > .0001 ? ahead / travel : 0;
    this.previous = speed;
    const active = clamp((speed - .12) / 1.23, 0, 1);
    this.energy += (active - this.energy) * (active > this.energy ? .21 : .29);
    this.pace += (clamp((speed - 1.7) / 2.30, 0, 1) - this.pace) * (speed > .12 ? .15 : .24);
    const stepLength = .61 + .12 * active + .60 * this.pace;
    if (speed > .12) {
      this.cycle += travel / stepLength;
      if (this.cycle >= 1) {
        this.cycle -= 1;
        this.side *= -1;
        h.foot = this.side;
        h.impact = (.56 + .25 * this.pace) * Math.sqrt(clamp(load, .3, 1.6)) * active;
      }
    }
    const lift = -Math.cos(2 * Math.PI * (this.cycle - .075));
    const crossing = this.side * Math.sin(Math.PI * this.cycle);
    const compression = Math.exp(-14 * this.cycle) * (.005 + .007 * this.pace);
    const tilt = speed > .12 ? clamp(right / DT, -4, 4) : 0;
    h.up = this.sink.update(this.energy * ((.017 + .020 * this.pace) * lift - compression), 45);
    h.side = this.sway.update(this.energy * (.017 + .007 * this.pace) * crossing + .003 * tilt, 26);
    h.ahead = this.fore.update(this.energy * .007 * Math.sin(2 * Math.PI * this.cycle) - .0025 * change * dir, 24);
    h.roll = this.lean.update(-this.energy * (.15 + .09 * this.pace) * crossing - .15 * tilt, 18);
    h.nod = this.pitch.update(-.055 * change * dir - .17 * this.energy * lift - .34 * this.pace, 17);
    h.speed = speed;
    h.run = this.pace;
    return h;
  }
}

export class WalkGait {
  constructor() {
    this.mode = 'natural';
    this.stride = new Stride();
    this.reset();
  }
  reset() {
    this.stride.clear();
    this.contacts = [];
    this.previous = this.current = quiet();
    this.time = null;
  }
  get scale() { return this.mode === 'steady' ? 0 : this.mode === 'reduced' ? .36 : 1; }
  consume() { return this.contacts.splice(0); }

  // The WASM readout is reused. Capture the start of each tick before walking
  // it. Ring motion, rising in a lift, or merely aiming cannot add a stride.
  advance(wc, n) {
    let o = wc.o;
    if (this.time !== null && Math.abs(o.t - this.time) > .001) this.reset();
    for (let i=0; i<n; i++) {
      const { theta, r, c, ground, where, climbing } = o;
      o = wc.step(1);
      this.time = o.t;
      if (o.where !== where) { this.reset(); continue; }
      const angle = Math.atan2(Math.sin(o.theta - theta), Math.cos(o.theta - theta));
      const along = angle * (where === WHERE.floor ? RING.floor : r);
      const across = o.c - c, ch = Math.cos(o.heading), sh = Math.sin(o.heading);
      const supported = ground > .5 && o.ground > .5 && !climbing && !o.climbing && !o.aboard;
      this.previous = this.current;
      const h = this.current = this.stride.step(along * ch + across * sh, across * ch - along * sh, o.g, supported);
      if (h.foot) {
        if (this.contacts.length >= MAX_CONTACTS) this.contacts.shift();
        this.contacts.push({ t:o.t, foot:h.foot, impact:h.impact, speed:h.speed, run:h.run, where:o.where,
          open:o.open, s:o.s, c:o.c, h:o.h, wading:o.wading, climbing:0 });
      }
    }
    return o;
  }

  // The caller can suppress this entirely for VR, a ladder or a fixed display.
  pose(eye, look, theta, heading, fraction = 1) {
    const weight = this.scale;
    if (!weight) return { eye, look };
    const f = clamp(fraction,0,1), a=this.previous, b=this.current;
    const field = (key) => weight * (a[key] + f * (b[key] - a[key]));
    const front=field('ahead'), side=field('side'), up=field('up');
    const nod=field('nod') * radians, roll=field('roll') * radians;
    const ch=Math.cos(heading), sh=Math.sin(heading), ct=Math.cos(theta), st=Math.sin(theta);
    const spin=front*ch-side*sh, axis=front*sh+side*ch;
    const moved=[eye[0]+spin*ct-up*st, eye[1]+axis, eye[2]-spin*st-up*ct];
    const right=[-ct*sh,ch,st*sh];
    const fwd=unit(look.fwd.map((x,i) => x + nod*look.up[i]));
    const lean=unit(look.up.map((x,i) => x - nod*look.fwd[i] - roll*right[i]));
    return { eye:moved, look:{ fwd, up:lean } };
  }
}
export const gait = new WalkGait();
