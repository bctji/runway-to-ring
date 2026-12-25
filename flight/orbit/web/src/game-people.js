// game-people.js — the people of a job (web/data/jobs.json, `people`): so many of them where it says, waiting for the craft, and while it stands still for
// them they run to its ladder and go up it one behind another, the last of them in as the seconds that were asked are up. Where each is, is worked out from how long the craft has stood
// there, which is the core's to say, and from where it stands, and nothing is kept: so what is seen again, which is the core's readouts off the tape, has them too. folk.js draws them. MIT.

import { RE, add, cross, dot, length, scale, sub, unit } from './frames.js';

const PACE = 5, MOST = 7, UP_S = 3.9;       // m/s they run, and at the most; s from the ladder's foot to the inside
const APART = 1.15, NEAR = 140;             // m between two who wait; and how near a craft has them down on a knee, an arm before their eyes
const SEEN = 2500;                          // m: farther off nobody is put anywhere

const lerp = (a, b, u) => add(a, scale(sub(b, a), u));

// The eye while the craft stands and people come to its ladder, whosever they are: at a place of the job's, looking at the ladder, so that one sees them run; and
// it drifts a little as they do. for_: s they have been at it; ladder: in the craft's axes (walk-hatch.js, LADDER).
export function ladderEye(from, for_, { P, axes, ladder }) {
  const up = unit(add(P, [0, 0, RE])), foot = add(P, add(scale(axes.fwd, ladder[0]), add(scale(axes.right, ladder[2]), scale(axes.down, -ladder[1])))), to = add(foot, scale(up, 1.9));
  return { eye: add(from, scale(unit(cross(sub(to, from), up)), 0.13 * Math.min(20, for_) - 1.3)), target: to, up };
}

export class People {
  // q: the job's own: { kind, many, at: [e, n, u], way: degrees from north }; secs: how long the craft has to stand there for all of them
  constructor(q, secs) {
    Object.assign(this, { q, secs, first: secs * 0.22 });
    const up = unit(add(q.at, [0, 0, RE])), a = (q.way * Math.PI) / 180, flat = (v) => unit(sub(v, scale(up, dot(v, up))));
    this.up = up;
    this.way = flat([Math.sin(a), Math.cos(a), 0]);
    this.right = cross(this.way, up);
    const rows = q.many > 4 ? 2 : 1, wide = Math.ceil(q.many / rows);
    this.wait = Array.from({ length: q.many }, (_, i) => {
      const own = (i * 0.618 + 0.13) % 1, across = (i % wide) - (wide - 1) / 2 + (Math.floor(i / wide) ? 0.5 : 0);
      return { own, at: add(q.at, add(scale(this.right, (across + 0.3 * (own - 0.5)) * APART), scale(this.way, -(Math.floor(i / wide) * 1.3 + 0.5 * own)))) };
    });
  }

  // When each is at the ladder's foot: the first after the run there, the last so that the seconds are up as they are in.
  when(i) { return this.q.many > 1 ? this.first + ((this.secs - UP_S - this.first) * i) / (this.q.many - 1) : this.first; }
  // How many are in after so long: for the line.
  aboard(got) { return this.wait.filter((_, i) => got >= this.when(i) + UP_S - 0.05).length; }

  // Who is where after so long: a list for ctx.folk.put. P, axes: the craft's middle and its own ways (frames.js, bodyAxes); ladder: its ladder's foot in those; standing: it stands there now; aboard: folk.js's.
  list(got, { P, axes, ladder, standing, aboard, gone = false }) {
    const { q, up } = this, flat = (p) => sub(p, scale(up, dot(sub(p, q.at), up))), far = length(sub(P, q.at));
    if (gone || far > SEEN || got >= this.secs) return [];
    const site = (x, z) => flat(add(P, add(scale(axes.fwd, x), scale(axes.right, z))));
    const foot = site(ladder[0], ladder[2] - 0.35), nose = site(ladder[0] + 9.5, -2), wind = far < NEAR ? scale(unit(add(sub(q.at, P), scale(up, 0.01))), standing ? 3 : 14 * (1 - far / NEAR)) : [0, 0, 0];
    // the ladder is on its left: from the right one runs round the nose
    const waysOf = (at) => (dot(sub(at, P), axes.right) > 1 ? [at, nose, foot] : [at, foot]), longOf = (ways) => ways.slice(1).reduce((n, p, k) => n + length(sub(p, ways[k])), 0);
    if (!(got > 0)) this.first = Math.min(this.secs * 0.4, Math.max(2, longOf(waysOf(this.wait[0].at)) / 6));   // where it came down says how far they have to run
    return this.wait.flatMap(({ at, own }, i) => {
      const who = { kind: q.kind, own, wind, up }, ways = waysOf(at), long = longOf(ways), when = this.when(i), pace = Math.min(MOST, Math.max(PACE, long / when)), sets = when - long / pace;
      if (got <= sets || !(got > 0)) {
        const does = far < NEAR && !standing ? 'hold' : i % 4 === 1 ? 'wave' : i % 4 === 3 ? 'point' : 'look';
        return [{ ...who, at, way: unit(sub(site(4, 0), at)), does, since: 3 + 5 * own + (does === 'hold' ? 0 : got), arm: does === 'hold' && i % 3 ? 'shield' : undefined, look: 'craft' }];
      }
      if (got >= when) {
        const on = aboard(got - when, { ...who });
        return on.done ? [] : [on];
      }
      let left = Math.max(0, got - sets) * pace, k = 1;
      while (k < ways.length - 1 && left > length(sub(ways[k], ways[k - 1]))) { left -= length(sub(ways[k], ways[k - 1])); k++; }
      const from = ways[k - 1], to = ways[k], leg = Math.max(1e-6, length(sub(to, from)));
      return [{ ...who, at: lerp(from, to, Math.min(1, left / leg)), way: unit(sub(to, from)), does: standing ? 'run' : 'shield', pace, since: got - sets + own, arm: i % 5 === 3 ? 'helmet' : undefined }];
    });
  }
}
