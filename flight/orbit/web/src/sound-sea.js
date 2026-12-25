// sound-sea.js — the Gulf, by ear (orbit_sea.h, sea-level.js): the swell about a platform's legs; and the great wave, which one hears by what stops. Pure: no
// browser, no audio, nothing kept but what the caller hands back in. sound-mix.js and sound-engine.js play what this says. MIT.
//
// The wave comes at fifty metres a second and in no hurry, and what is heard of it, by the seconds until its crest is over one:
//   160 to 112  the swell, the wash, everything the sea says dies away. Then for some seconds nothing at all
//   104 on      a note under hearing. It is felt before it is heard, for a minute; with it goes a trace of its overtones, for whoever has only small loudspeakers
//   48 to 20    the water going down the platform's legs, as fast as the core has it sink: sixteen metres in half a minute, the steel groaning as it is left to carry itself;
//               and then, slower, coming up again
//   10 to 0     it: a roar that opens as the hill climbs, a hundred metres in seven seconds
//   after       water running off what is left, and by degrees the sea again
// Where it breaks, over the shoals and up the beach, it is another thing: a line of white water, heard from kilometres off.
// A smooth hill of water is all but silent in truth, and its low note is chosen; when the water sinks and climbs, and how fast, is the core's.

import { GREAT, alongShore, greatAt } from './sea-level.js';

const num = (v) => (Number.isFinite(v) ? v : 0);
const sat = (v) => Math.min(1, Math.max(0, v));
const smooth = (a, b, v) => { const t = sat((v - a) / (b - a)); return t * t * (3 - 2 * t); };

export const SINKS = 1.42;      // m/s: the fastest the water sinks before the wave, at which it is heard whole (the core's, at the platform)
const LEGS = 160;               // m from the platform's middle at which its legs are half as loud
const HIGH = 20000;             // m over it: from there on there is no sea to hear
const CREEP = { from: 104, to: 88 };   // s before the crest: the low note's beginning

export function newSea() { return { on: false, swash: 0, dread: 0, dreadHz: 24, drain: 0, hill: 0, open: 0, under: 0, groans: 0, taken: 0, crest: Infinity, was: NaN, gone: null }; }

// Whether the great wave is within twenty kilometres. It goes on where the Gulf's own waves have ended (near), over the beach and inland.
const waveNear = (k) => k.wave > 0.5 && Math.abs(k.waveAway) < 20000;
// Seconds until its crest is here, less than nothing once it has gone by; Infinity where there is none, or too far to a side of it. k: ctx.core.sea, or null.
export function crestIn(k) {
  if (!k || !(k.wave > 0.5) || !(k.near > 0 || waveNear(k)) || !(Math.abs(alongShore(num(k.x), num(k.y))[1]) < GREAT.gone)) return Infinity;
  return num(k.waveAway) / Math.max(5, num(k.wavePace));
}

// k: ctx.core.sea, or null; rig: ctx.core.rig, or null; dt: s since the last look. Into sea: { on: whether there is any sea to hear; swash, dread, drain, hill: 0 to 1; dreadHz; open: 0 to 1, how
// bright the hill is; under: 1 with the water over one's head, as over a wreck; groans: a second, how often the steel does; taken: 0 to 1, how loud the platform is swept away in this look; crest: s until the wave's crest is here }.
export function seaHeard(k, rig, dt, sea) {
  Object.assign(sea, { on: false, swash: 0, dread: 0, drain: 0, hill: 0, open: 0, under: 0, groans: 0, taken: 0, crest: Infinity });
  if (!k || !(k.near > 0 || waveNear(k)) || !(num(k.over) < HIGH)) { sea.was = NaN; sea.gone = null; return sea; }
  sea.on = true;
  const over = Math.max(0, num(k.over)), off = Math.hypot(num(k.x), num(k.y), Math.max(0, over - 50)), [along, aside] = alongShore(num(k.x), num(k.y)), legs = 1 / (1 + (off / LEGS) ** 2);   // off: from its decks
  // the wave as it stands here: s until its crest, how much of it there is so far to a side, and how fast the water sinks: it goes by unchanged, so by its own slope
  const T = crestIn(k), there = T < Infinity, pace = Math.max(5, num(k.wavePace));
  const much = there ? (num(k.waveHigh) / GREAT.tall) * (1 - smooth(GREAT.full, GREAT.gone, Math.abs(aside))) : 0;
  const sinks = there ? num((pace * (greatAt(k, along + 5, aside)[0] - greatAt(k, along - 5, aside)[0])) / 10) : 0;   // m/s, down
  sea.crest = T;
  sea.under = smooth(0, 6, -num(k.over));
  // the swell, as it goes up and down under one; nearer the louder; and none of it from two and a half minutes before the wave till it has long gone by
  const still = there ? (T > 0 ? 1 - smooth(112, 160, T) : 1 - smooth(25, 70, -T)) * sat(much * 1.5) : 0;
  const heaves = Number.isFinite(sea.was) && dt > 0 && dt < 1 ? (num(k.height) - sea.was) / dt : 0;
  sea.was = num(k.height);
  sea.swash = num(k.near) * (1 - still) * (0.55 + 0.45 * sat(0.5 - heaves / 1.6)) / (1 + over / 45);
  if (there) {
    const come = T > 0 ? Math.pow(10, -(1.15 * T) / 60) * (1 - smooth(CREEP.to, CREEP.from, T)) : Math.exp(T / 14);   // twenty-three decibels in the last minute
    sea.dread = (much * come) / (1 + (over / 1500) ** 2);
    sea.dreadHz = 24 + 7 * sat(1 - T / 100);
    sea.drain = much * Math.max(0.06 * smooth(120, 20, over), legs) * sat(sinks > 0 ? sinks / SINKS : (T > 6 ? -0.45 * sinks : 0) / SINKS);
    // it: a smooth hill is heard as it stands over one; and where it breaks, on the shoals and over the beach, a line of white water kilometres long is heard from afar
    const near = T > 0 ? Math.exp(-Math.max(0, T - 0.6) / 2.6) : Math.exp(T / 4.5), breaks = sat(num(k.waveBreaks)), white = (sat(num(k.waveHigh) / 24) * (1 - smooth(GREAT.full, GREAT.gone, Math.abs(aside)))) / (1 + Math.abs(num(k.waveAway)) / 250);
    sea.hill = (much * near * (1 - breaks) + white * breaks) / Math.sqrt(1 + (over / 170) ** 2);
    sea.open = sat(0.75 * near * (1 - breaks) + (0.45 + 0.5 * white) * breaks);
    sea.groans = 1.3 * legs * much * (T > -2 ? Math.max(sat(sinks / SINKS), 0.7 * smooth(16, 5, T)) : 0);
  }
  // the platform goes all at once
  const gone = rig ? num(rig.gone) > 0.5 : null;
  if (gone && sea.gone === false) sea.taken = 1 / (1 + off / 500);
  sea.gone = gone;
  return sea;
}
