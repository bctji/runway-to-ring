// A crash, seen: the wreck's mechanics (fx-wreck.js) put on the craft's own mesh, and round it what a crash is made of: a
// ball of fire where the tanks went, the burning pieces' flames and black smoke, earth thrown up where they plough and
// sparks where they scrape, torn skin fluttering down, furrows, and the light of it all on the wreck, the floor and the
// smoke. Without air there is no smoke and hardly a flash, and nothing falls. Everything from the readouts at the moment it
// struck and from a seed. MIT.

import * as THREE from 'three';
import { add3, cross3, len3, mul3, sub3 } from './craft-mesh.js';
import { EYE } from './craft-shape.js';
import { Floor, Plates } from './fx-debris.js';
import { seeded } from './fx-math.js';
import { Shards, Wreck, blaze, smoulder } from './fx-wreck.js';

const FIRE = [1, 0.40, 0.10], SOOT = [0.030, 0.028, 0.027], EARTH = [0.30, 0.235, 0.16], PALE = [0.42, 0.42, 0.43];
const R4 = (R) => new THREE.Matrix4().set(R[0], R[1], R[2], 0, R[4], R[5], R[6], 0, R[8], R[9], R[10], 0, 0, 0, 0, 1);

export class Crash {
  // at: when, s; how: fx-wreck.js's Wreck; prop: the propellant left, t; group: what stands where the craft lay, whose frame
  // the wreck's is; detail: the tier's.
  constructor({ at, how, prop, group, detail }) {
    this.at = at;
    this.prop = prop;
    this.air = how.air;
    this.soft = how.soft ?? true;
    this.run = new Wreck(how);
    this.count = 0;
    this.owed = { burst: 0, burn: 0, fume: 0, lick: 0, dust: 0 };
    const count = Math.round(Math.min(detail > 1 ? 110 : detail ? 80 : 40, 6 + 3.2 * this.run.blow));
    this.shards = new Shards({ count, v: how.v, up: how.up, floor: this.run.floor, g: how.g, air: how.air, blow: this.run.blow, seed: how.seed });
    this.plates = new Plates(this.shards);
    this.floor = this.run.floor === null ? null : new Floor(this.soft);
    group.add(this.plates.mesh);
    if (this.floor) group.add(this.floor.mesh);
    this.went = [0, 0, 0];     // how far the eye has followed the wreck, the craft's frame
    this.sat = null;           // and how the pilot's is turned
  }

  // Where what burns is, the craft's frame: the middle piece, and the tail with the tanks' feet.
  get heart() { return this.run.where('body').p; }

  // The pieces moved on, and all that comes off them. puff(c, go, look, n): one puff at c, the craft's frame, going `go`, the
  // picture's axes; turned: the craft frame's turn in the picture; up: the floor's, the picture's axes; light: on the floor.
  update({ t, dt, craft, puff, turned, up, light }) {
    const { run, air } = this, age = t - this.at;
    run.to(age);
    this.shards.to(age);
    craft.move({ wreck: run.matrices() });
    craft.reach = 30 + Math.max(...run.bodies.map((b) => len3(b.p)));   // how far its pieces lie from where it struck: the page's slices of depth ask (main.js)
    const blow = run.blow, hot = blaze(age, this.prop, air, blow), low = smoulder(age, this.prop, air, blow);
    craft.uniforms.uChar.value = Math.min(1, age * 1.2) * Math.min(1, 0.12 + 0.88 * smoulder(1, this.prop, air, blow));
    this.plates.update();
    if (this.floor) this.floor.update(run, { burnt: low * Math.min(1, age / 9), light });
    if (dt > 0 && dt < 0.6 && puff) this.shed({ dt, age, hot, low, puff, turned, up });
    this.shine = 2600 * hot + 52 * low * (0.75 + 0.5 * seeded(Math.floor(t * 20), 33));
    const l = craft.lamps[2];
    l.p.set(...add3(this.heart, mul3(run.up, 2.4)));
    l.size = 3;
    l.colour.set(...FIRE).multiplyScalar(0.5 * this.shine);
  }

  shed({ dt, age, hot, low, puff, turned, up }) {
    const { run, air, owed } = this, parts = [run.where('body'), run.where('tail')], thick = Math.min(1, air * 1.4), P = (v) => new THREE.Vector3(...v).applyQuaternion(turned);
    const each = (name, rate, make) => { for (owed[name] += rate * dt; owed[name] > 1; owed[name] -= 1) { const n = ++this.count, s = (k) => seeded(n, k), all = () => new THREE.Vector3(2 * s(41) - 1, 2 * s(42) - 1, 2 * s(43) - 1); make(n, s, all, parts[s(40) < 0.6 ? 0 : 1]); } };
    // the ball of it, where the tanks went: a great heave of burning gas that the air stops, rolling and rising
    if (age < 0.5) each('burst', 95 * hot, (n, s, all, q) => puff(add3(q.p, [4 * (s(44) - 0.5), 1.5, 4 * (s(45) - 0.5)]), P(run.v0).multiplyScalar(0.25 + 0.4 * s(46)).add(all().multiplyScalar(17)).addScaledVector(up, 7), { drag: air > 0.05 ? 1.7 : 0.1, size: 2.6 + 2.2 * s(47), grow: air > 0.05 ? 5.5 : 16, life: air > 0.05 ? 2.2 + 1.9 * s(48) : 0.5, rise: 5.5 * thick, tint: SOOT, hide: 0.9 * (0.35 + 0.65 * thick), fire: true }, n));
    // what the burning pieces trail while they go
    each('burn', 60 * hot + 26 * low * Math.min(1, len3(parts[0].v) / 25), (n, s, all, q) => puff(add3(q.p, [3 * (s(44) - 0.5), 0.8, 3 * (s(45) - 0.5)]), P(q.v).multiplyScalar(0.72).add(all().multiplyScalar(4)).addScaledVector(up, 3), { drag: 1.6, size: 1.3 + 0.9 * s(47), grow: 3.0, life: 1.2 + 1.2 * s(48), rise: 4.5 * thick, tint: SOOT, hide: 0.82 * thick, fire: true }, n));
    // and once they lie, flames that lick up and the black column over them
    each('lick', 15 * low, (n, s, all, q) => puff(add3(q.p, [3.4 * (s(44) - 0.5), 0.5, 2.6 * (s(45) - 0.5)]), P(q.v).multiplyScalar(0.8).add(all().multiplyScalar(0.9)).addScaledVector(up, 2.2), { drag: 0.9, size: 0.8 + 0.8 * s(47), grow: 1.3, life: 0.7 + 0.7 * s(48), rise: 3.8, tint: SOOT, hide: 0.7, fire: true }, n));
    each('fume', 9.5 * low, (n, s, all, q) => puff(add3(q.p, [2.4 * (s(44) - 0.5), 1.6, 2.4 * (s(45) - 0.5)]), P(q.v).multiplyScalar(0.45).add(all().multiplyScalar(1.1)).addScaledVector(up, 2.4), { drag: 0.55, size: 1.7 + 0.8 * s(47), grow: 2.7, life: 9 + 6 * s(48), rise: 4.0 + 1.2 * s(49), tint: SOOT, hide: 0.62 }, n));
    // earth thrown up where a heavy piece ploughs; on a hard floor, its smoke
    const drags = run.scrapes.filter((q) => len3(q.v) > 6), rate = Math.min(this.soft ? 46 : 20, drags.reduce((s, q) => s + (this.soft ? 26 : 12) * Math.min(1, len3(q.v) / 45) * Math.min(1, q.m / 6), 0));
    if (drags.length && air > 0.05) each('dust', rate, (n, s, all) => {
      const q = drags[Math.floor(s(50) * drags.length)];
      puff(add3(q.p, mul3(run.up, 0.4)), P(q.v).multiplyScalar(0.30 + 0.2 * s(46)).add(all().multiplyScalar(2.4)).addScaledVector(up, 2.0 + 3.5 * s(44)), { drag: 1.4, size: 1.2, grow: 3.1, life: 2.2 + 2.4 * s(48), rise: 0.5, tint: this.soft ? EARTH : PALE, hide: this.soft ? 0.5 : 0.24 }, n);
    });
  }

  // Sparks, thrown back off whatever scrapes: each a short bright arc falling behind it, thrown anew many times a second.
  // strand(points, how): fx-ribbons.js's; place: from the craft's frame to the picture.
  sparks(t, strand, place) {
    const { run } = this;
    for (const q of run.scrapes) {
      const fast = len3(q.v);
      if (fast < 9 || q.m < 1) continue;
      const back = mul3(q.v, -1 / fast), side = cross3(run.up, back);
      for (let i = 0; i < 6; i++) {
        const s = (k) => seeded(Math.floor(t * 18) * 6 + i, k + 60), rise = 1.5 + 5 * s(1), out = 5 * (s(2) - 0.5), slow = 0.25 + 0.5 * s(3), born = 0.10 * s(4), at = add3(q.p, mul3(side, 2 * (s(5) - 0.5)));
        const pts = [0, 1, 2, 3, 4].map((k) => {
          const a = born + k * 0.055 * (0.5 + s(6)), up = Math.max(0.03, rise * a - 0.5 * run.g * a * a);
          return { p: place(add3(at, add3(add3(mul3(back, fast * a * slow), mul3(side, out * a)), mul3(run.up, up)))), wide: 0.035, tint: [7 - k, 3.2 - 0.6 * k, 0.8 - 0.18 * k], a: Math.min(1, fast / 40) * (1 - k / 5), along: fast * a };
        });
        strand(pts, { light: 1, ragged: 0 });
      }
    }
  }

  // The eye goes with the largest piece, a little behind it, as someone turning to follow it would: what is added to where it
  // stands and to what it looks at, the craft's frame.
  follow(dt) {
    const w = this.run.where('body'), to = sub3(w.p, this.run.parts[0].c), k = 1 - Math.exp(-2.4 * dt), lag = sub3(to, this.went), far = len3(lag);
    this.went = add3(this.went, mul3(lag, far > 34 ? Math.max(k, 1 - 34 / far) : k));
    return { eye: this.went, target: to };
  }

  // The pilot's, who sits in the cabin and goes where it goes; turned with it, but more gently than it is flung.
  seat(dt) {
    const n = this.run.where('nose', EYE), want = new THREE.Quaternion().setFromRotationMatrix(R4(n.R));
    this.sat = this.sat ? this.sat.slerp(want, 1 - Math.exp(-6 * dt)) : want;
    return { p: n.p, turn: this.sat };
  }

  // The fire's light on the floor: under it, m along the floor from under the craft, and how strong.
  lamp() { return this.shine > 1 ? { p: add3(this.heart, mul3(this.run.up, 2.4)), size: 3.5, colour: FIRE.map((x) => x * this.shine) } : null; }

  dispose(craft) {
    this.plates.dispose();
    this.floor?.dispose();
    craft.move({ wreck: null });
    craft.uniforms.uChar.value = 0;
    craft.lamps[2].colour.set(0, 0, 0);
    craft.reach = 30;
  }
}
