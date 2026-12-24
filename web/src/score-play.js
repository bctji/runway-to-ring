// score-play.js — the score's instruments: held notes, a low one under them, a glass note that rings and comes back softer from
// either side, and the climb's pulse. Made as they are played by Web Audio's oscillators, on a bus of the sound's own
// (sound-bus.js), as any other part's voice is. score.js says what to play. MIT.

import { Composer, MOODS, moodOf, room } from './score.js';
import { LEVEL } from './sound-mix.js';

const AHEAD = 0.6;             // s before a bar begins that it is set
export const LOUD = 0.054;     // the held notes' gain with the score at its loudest, set by measuring it (sound-moments.test.mjs)

export class Player {
  // bus: sound-bus.js's; seed: another gives another flight's music.
  constructor(bus, seed) {
    this.bus = bus;
    this.ac = bus.ac;
    this.composer = new Composer(seed);
    this.mood = 'none';
    this.next = 0;             // when the next bar begins, by the context's clock
    this.now = null;           // the bar that sounds: its own gain
    this.level = 0;            // where `out` was last sent
    this.bars = [];            // those set, and when each has sounded out
    this.seed = seed;
    const ac = this.ac, gain = (v) => { const g = ac.createGain(); g.gain.value = v; return g; };
    this.out = gain(0);        // how loud, by the mood and by what else is to be heard
    this.out.connect(bus.over);
    // what comes back of the glass notes and the pulse: from the left, then the right, softer and duller each time
    this.echo = gain(1);
    const l = ac.createDelay(2), r = ac.createDelay(2), back = gain(0.42), dull = ac.createBiquadFilter(), left = this.pan(-0.7), right = this.pan(0.7);
    l.delayTime.value = 0.525; r.delayTime.value = 0.7;
    dull.type = 'lowpass'; dull.frequency.value = 1900; dull.Q.value = 0.5;
    this.echo.connect(dull); dull.connect(l); l.connect(left); l.connect(r); r.connect(right); r.connect(back); back.connect(dull);
    const wet = gain(0.4);
    left.connect(wet); right.connect(wet); wet.connect(this.out);
  }

  pan(v) {
    if (typeof this.ac.createStereoPanner !== 'function') return this.ac.createGain();
    const p = this.ac.createStereoPanner();
    p.pan.value = v;
    return p;
  }

  // Another flight: the same music from the beginning.
  again() { this.hush(0.5); this.composer = new Composer(this.seed); this.mood = 'none'; }

  // Each frame: the mood, how much of it, and how far to step back (score.js: moodOf, room). It fades by itself, sinking in `fall` s to 1/e and
  // coming back slowly; a new mood that comes home does so at once, and any other at the next bar.
  frame(mood, amount, room, fall = 0.9) {
    const ac = this.ac, now = ac.currentTime, M = MOODS[mood] || MOODS.none, to = M.level * amount * room;
    // sent only as it moves: sent again where it stands, a fall would go on at the pace of a rise
    if (Math.abs(to - this.level) > 0.004 || (to === 0 && this.level !== 0)) { this.out.gain.setTargetAtTime(to, now, to < this.level ? fall : 2.2); this.level = to; }
    while (this.bars.length && now > this.bars[0].over) { const b = this.bars.shift(); b.dry.disconnect(); b.wet.disconnect(); }
    if (!(to > 0.01)) { if (this.now && !(this.quiet >= 0)) this.quiet = now; if (this.quiet >= 0 && now - this.quiet > 5) this.hush(0.5); return; }
    this.quiet = -1;
    if (mood !== this.mood && M.home && this.now) { this.hush(1.6); this.next = now + 0.4; }
    this.mood = mood;
    if (this.next < now) this.next = now + 0.1;          // it has been silent
    if (this.next - now < AHEAD) this.bar(this.next, this.composer.bar(mood, amount));
  }

  // What sounds is let go over `seconds`, and nothing more is due.
  hush(seconds) {
    if (this.now) this.now.gain.setTargetAtTime(0, this.ac.currentTime, seconds / 3);
    this.now = null;
    this.next = 0;
  }

  bar(t, { seconds, notes }) {
    const g = this.ac.createGain();
    g.connect(this.out);
    const e = this.ac.createGain();
    e.connect(g); e.connect(this.echo);
    const bright = MOODS[this.mood].bright;
    for (const n of notes) this[n.voice](t + n.at, n, n.voice === 'glass' || n.voice === 'pulse' ? e : g, bright);
    this.now = g;
    this.next = t + seconds;
    this.bars.push({ dry: g, wet: e, over: t + seconds + 10 });
  }

  tone(type, hz, from, to, a, into) {
    const o = this.ac.createOscillator(), g = this.ac.createGain();
    o.type = type;
    o.frequency.value = hz;
    g.gain.value = a;
    o.connect(g); g.connect(into);
    o.start(from); o.stop(to);
  }
  // A swell and a fall, each a third of a note's length or so, so that one chord goes over into the next.
  swell(t, long, loud, rise, fall) {
    const g = this.ac.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.setTargetAtTime(loud, t, rise);
    g.gain.setTargetAtTime(0, t + long, fall);
    return g;
  }

  pad(t, n, into, bright) {
    const ac = this.ac, g = this.swell(t, n.long, LOUD * n.loud, 1.5, 1.7), f = ac.createBiquadFilter(), p = this.pan(n.pan), end = t + n.long + 9;
    f.type = 'lowpass'; f.Q.value = 0.4;
    f.frequency.setValueAtTime(320 + 500 * bright, t);
    f.frequency.linearRampToValueAtTime(420 + 1500 * bright, t + 0.6 * n.long);
    f.frequency.linearRampToValueAtTime(320 + 400 * bright, t + n.long + 4);
    this.tone('triangle', n.hz * 0.9988, t, end, 0.6, f);
    this.tone('triangle', n.hz * 1.0013, t, end, 0.6, f);
    this.tone('sine', n.hz * 2.001, t, end, 0.16, f);
    this.tone('sawtooth', n.hz, t, end, 0.05 + 0.06 * bright, f);
    f.connect(g); g.connect(p); p.connect(into);
  }
  low(t, n, into) {
    const g = this.swell(t, n.long, 1.05 * LOUD * n.loud, 1.2, 1.5), end = t + n.long + 8;
    this.tone('sine', n.hz, t, end, 1, g);
    this.tone('sine', 2 * n.hz, t, end, 0.42, g);          // for a loudspeaker that has not the lowest
    this.tone('triangle', 3 * n.hz, t, end, 0.05, g);
    g.connect(into);
  }
  glass(t, n, into, bright) {
    const p = this.pan(n.pan);
    for (const [ratio, a, life] of [[1, 1, 1], [2.003, 0.28 + 0.2 * bright, 0.55], [3.01, 0.1, 0.3], [5.42, 0.05 * bright, 0.12]]) {
      const g = this.ac.createGain(), tau = (life * n.long) / 3.2;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.8 * LOUD * n.loud * a, t + 0.012);
      g.gain.setTargetAtTime(0, t + 0.012, tau);
      this.tone('sine', n.hz * ratio, t, t + 0.05 + 8 * tau, 1, g);
      g.connect(p);
    }
    p.connect(into);
  }
  pulse(t, n, into) {
    const g = this.ac.createGain(), f = this.ac.createBiquadFilter(), p = this.pan(n.pan);
    f.type = 'lowpass'; f.Q.value = 1.1;
    f.frequency.setValueAtTime(1100, t);
    f.frequency.setTargetAtTime(260, t, 0.07);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.75 * LOUD * n.loud, t + 0.006);
    g.gain.setTargetAtTime(0, t + 0.02, 0.5 * n.long);
    this.tone('triangle', n.hz, t, t + 3 * n.long, 1, f);
    this.tone('sawtooth', n.hz * 1.002, t, t + 3 * n.long, 0.22, f);
    f.connect(g); g.connect(p); p.connect(into);
  }
}

// The one that follows the flight and has it played: each frame, whether the score is wanted or not (it keeps its own watch of when
// the craft last came to rest, and which way it goes). ctx: the page's; what is loud is read off the sound's own mix (ctx.sound.targets).
const CLEARLY = 4;   // m/s up or down: less is level, and changes nothing
export class Conductor {
  constructor(bus, seed) {
    this.player = new Player(bus, seed);
    this.x = { dock: null, deck: null, autoland: null, tv: null, air: null, aside: 0, walking: false, breath: 1, still: 0, flown: false, heat: 0, way: 0, climbing: false, sunk: 0 };
    this.m = { mood: 'none', amount: 0 };
    this.t = -1;
    this.restAt = NaN;
    this.sankAt = NaN;
  }

  frame(ctx, wanted) {
    const s = ctx.s, x = this.x, walk = ctx.walk && ctx.walk.v && ctx.walk.v.on ? ctx.walk.v.core : null, core = ctx.core;
    if (s.t < this.t) { Object.assign(x, { flown: false, way: 0, climbing: false }); this.restAt = this.sankAt = NaN; this.player.again(); }   // a new flight
    this.t = s.t;
    const down = s.onGround > 0.5 || (core.deck && core.deck.onDeck > 0.5), rest = down && !(s.throttle > 0.003) && (s.onGround > 0.5 ? s.tas < 1.5 : true), lit = s.throttle > 0.02;
    if (!down) x.flown = true;
    if (!rest) this.restAt = NaN; else if (Number.isNaN(this.restAt)) this.restAt = s.t;
    x.still = rest ? s.t - this.restAt : 0;
    x.way = down ? 0 : s.vs > CLEARLY ? 1 : s.vs < -CLEARLY ? -1 : x.way;
    x.climbing = lit && !down && (x.climbing || (x.way > 0 && s.alt < 118000));
    if (!(x.way < 0) || lit) this.sankAt = NaN; else if (Number.isNaN(this.sankAt)) this.sankAt = s.t;
    x.sunk = Number.isNaN(this.sankAt) ? 0 : s.t - this.sankAt;
    x.dock = core.dock || null; x.deck = core.deck || null; x.autoland = core.autoland || null; x.tv = core.tv || null; x.air = core.ringAir || null;
    x.aside = (s.siteE - s.ringE) * s.ringAxE + (s.siteN - s.ringN) * s.ringAxN + (s.siteU - s.ringU) * s.ringAxU;
    x.walking = Boolean(walk); x.breath = walk && Number.isFinite(walk.o.breath) ? walk.o.breath : 1;
    const m = ctx.sound.targets;
    x.heat = m.plasma / LEVEL.plasma;
    moodOf(s, x, this.m);
    // what is loud at the ear and not of the hull: the drive and the air
    const loud = Math.max((m.roar + m.wash) * Math.max(m.out, m.jetAboard), 0.6 * (m.wind + m.buffet + m.plasma) * Math.max(m.skinAboard, m.out), m.eyeWind);
    // and while the craft speaks to its pilot, or the guard's hands close, it is soon nearly gone
    const warned = Math.max(ctx.sound.speaking ? 1 : 0, Math.min(1, (m.hands || 0) / LEVEL.hands * 4));
    this.player.frame(this.m.mood, wanted ? this.m.amount : 0, room(loud) * (1 - 0.8 * warned), warned > 0 ? 0.12 : wanted ? 0.9 : 0.3);
  }
}
