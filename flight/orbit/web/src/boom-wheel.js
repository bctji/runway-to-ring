// boom-wheel.js — the sound barrier inside the wheel, without a browser: what a boom is in a trench of air a kilometre wide, three hundred metres deep and
// closed on itself. The Earth's show (boom-view.js) is the sky's: its way flown, its shells and its ground are kept in the start point's axes, which the
// Ring goes through at seven kilometres a second, and none of it is shown there. This is the wheel's own, by the same timetable (boom-math.js, LET_GO: the
// nose's shell and the tail's, GAP apart, the tail's a little softer) and with what is true only here:
//
//   the two blows  as the craft goes through Mach 1, the nose's and the tail's, on the eye that rides with it;
//   on the floor   each shell is a sphere that grows at the speed of sound from where the craft was, and where it meets the floor a ring runs outward over the
//                  lake and the land, to the walls, and back from them (a wall gives it back as from a place as far behind it);
//   round          the air has no way out but along the trench, so the boom goes round the wheel both ways. The half that goes on ahead the craft has left
//                  behind for as long as it is faster than sound. The half that goes the other way comes round to meet it: after 31.4 km over the sum of
//                  the two speeds, some 43 s at Mach 1.15, there are two more blows, softer, from ahead. And a craft that slows under Mach 1 is caught up
//                  from behind by the half it had outrun.
//
// Chosen, and said to be: how much softer the boom is when it has been round (MET), how soft from behind (CAUGHT), how much a wall gives back (BACK), how wide
// the ring on the floor is drawn and for how long. True: the speeds, the places, the times. boom-ring.js puts it on the page. MIT.

import { GAP, LET_GO } from './boom-math.js';
import { RING } from './core.js';

export const ROUND = 2 * Math.PI * RING.floor;          // m, once round the floor
export const WALL = RING.width / 2 - 30;                 // m from the middle: the rim walls' faces
export const MET = 0.45, CAUGHT = 0.3, BACK = 0.55;      // of the first blows' strength: met coming round; caught up from behind; off a wall
export const RING_LASTS = 9, RING_WIDE = 16;             // s a ring on the floor is drawn; m, its width
const AHEAD_M = 200;                                     // m the craft has to have been ahead of its own boom to be caught up by it

export class WheelBoom {
  constructor() { this.seen = null; this.events = []; }

  // Each frame of the flight. now: { t; crossings, crossUp: the core's count of Mach 1 passed and whether the last was upward; sound: m/s there; inside:
  // whether the craft is in the Ring's air; travel: m of floor arc it has flown, signed, from anywhere; going: m/s along the floor, signed; src: where it
  // is, the Ring's frame; air: 0 to 1, how much of a boom the air there makes (boom-math.js, airOf) }.
  // Tells what happens now: [{ kind: 'blow', which: 'nose' | 'tail', k, from: 'here' | 'ahead' | 'behind' }, { kind: 'said', words }].
  step(now) {
    const out = [];
    if (this.seen === null || now.crossings < this.seen) { this.seen = now.crossings; this.events = []; return out; }   // a flight begun again
    if (now.crossings > this.seen && now.crossUp && now.inside && now.air > 0.05) {
      this.events.push({ t: now.t, travel: now.travel, dir: Math.sign(now.going) || 1, a: now.sound, src: [...now.src], k: now.air, due: LET_GO.map((l) => ({ at: now.t + l.after, which: l.which, k: l.k * now.air, from: 'here' })), met: false, caught: false, led: 0 });
      out.push({ kind: 'said', words: `Mach 1, inside the wheel: ${Math.round(Math.abs(now.going))} m/s over the floor` });
    }
    this.seen = now.crossings;
    for (const e of this.events) {
      const age = now.t - e.t, gone = (now.travel - e.travel) * e.dir, ahead = gone - e.a * age;   // m the craft is ahead of the half of its boom that goes its way
      e.led = Math.max(e.led, ahead);
      if (!e.met && e.a * age + gone >= ROUND) {
        e.met = true;
        e.due.push(...LET_GO.map((l) => ({ at: now.t + l.after, which: l.which, k: l.k * e.k * MET, from: 'ahead' })));
        out.push({ kind: 'said', words: `Your own boom, come round the wheel the other way: it left you ${Math.round(age)} s ago` });
      }
      if (!e.caught && !e.met && e.led > AHEAD_M && ahead <= 0) {
        e.caught = true;
        e.due.push({ at: now.t, which: 'nose', k: e.k * CAUGHT, from: 'behind' });
        out.push({ kind: 'said', words: 'Slower than sound again, and your own boom has caught you up' });
      }
      for (const b of e.due) if (!b.done && now.t >= b.at) { b.done = true; out.push({ kind: 'blow', which: b.which, k: b.k, from: b.from }); }
    }
    this.events = this.events.filter((e) => now.t - e.t < ROUND / e.a + 2 && !(e.met && e.due.every((b) => b.done) && now.t - e.t > RING_LASTS));
    return out;
  }

  // The rings to draw on the floor at t: [{ src: the middle of the sphere, the Ring's frame; r: its radius, m; k: how strong, 0 to 1 }], the strongest first:
  // of each boom the nose's shell and the tail's, and the nose's as each wall gives it back.
  rings(t) {
    const out = [];
    for (const e of this.events) {
      const age = t - e.t;
      if (!(age > 0) || age > RING_LASTS) continue;
      const fade = e.k * (1 - age / RING_LASTS) ** 2;
      for (const l of LET_GO) if (age > l.after) out.push({ src: e.src, r: e.a * (age - l.after), k: fade * l.k });
      for (const side of [-1, 1]) {
        const far = side * WALL - e.src[1];   // to that wall, along the axis: the shell has to have got there
        if (e.a * age > Math.abs(far)) out.push({ src: [e.src[0], e.src[1] + 2 * far, e.src[2]], r: e.a * age, k: fade * BACK });
      }
    }
    return out.sort((x, y) => y.k - x.k);
  }
}

export { GAP };
