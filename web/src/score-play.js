// score-play.js — the score's instruments: held notes, a low one under them, a glass note that rings and comes back softer from
// either side, and the climb's pulse. Made as they are played by Web Audio's oscillators, on a bus of the sound's own
// (sound-bus.js), as any other part's voice is. score.js says what to play. MIT.

import { Chain, STEPS, STEP_S, homeRun, standing } from './score-chain.js';
import { Nearing } from './score-near.js';
import { CHORDS, Composer, LOWEST, MOODS, WAVE, moodOf, room } from './score.js';
import { START } from './core.js';
import { LEVEL } from './sound-mix.js';
import { Mountains } from './sound-range.js';
import { crestIn } from './sound-sea.js';

const AHEAD = 0.6;             // s before a bar begins that it is set
export const LOUD = 0.054;     // the held notes' gain with the score at its loudest, set by measuring it (sound-moments.test.mjs)

// The instruments, and what comes back of them. bus: sound-bus.js's; wet: how much comes back; closed: whether all of it goes through one filter, to be shut and opened (tone).
class Instruments {
  constructor(bus, wet = 0.4, closed = false) {
    this.bus = bus;
    this.ac = bus.ac;
    const ac = this.ac, gain = (v) => { const g = ac.createGain(); g.gain.value = v; return g; };
    this.out = gain(0);        // how loud, by what is played and by what else is to be heard
    this.level = 0;            // where that was last sent
    this.out.connect(bus.over);
    this.all = this.out;
    if (closed) { this.tone_ = ac.createBiquadFilter(); this.tone_.type = 'lowpass'; this.tone_.Q.value = 0.8; this.tone_.connect(this.out); this.all = this.tone_; }
    // what comes back of the glass notes and the pulse: from the left, then the right, softer and duller each time
    this.echo = gain(1);
    const l = ac.createDelay(2), r = ac.createDelay(2), back = gain(0.42), dull = ac.createBiquadFilter(), left = this.pan(-0.7), right = this.pan(0.7);
    l.delayTime.value = 0.525; r.delayTime.value = 0.7;
    dull.type = 'lowpass'; dull.frequency.value = 1900; dull.Q.value = 0.5;
    this.echo.connect(dull); dull.connect(l); l.connect(left); l.connect(r); r.connect(right); r.connect(back); back.connect(dull);
    const some = gain(wet);
    left.connect(some); right.connect(some); some.connect(this.all);
  }

  // A way out both straight and through the echo.
  both() { if (!this.pair) { this.pair = this.ac.createGain(); this.pair.connect(this.all); this.pair.connect(this.echo); } return this.pair; }

  pan(v) {
    if (typeof this.ac.createStereoPanner !== 'function') return this.ac.createGain();
    const p = this.ac.createStereoPanner();
    p.pan.value = v;
    return p;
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

// The score itself, bar after bar.
export class Player extends Instruments {
  // seed: another gives another flight's music.
  constructor(bus, seed) {
    super(bus);
    this.composer = new Composer(seed);
    this.mood = 'none';
    this.next = 0;             // when the next bar begins, by the context's clock
    this.now = null;           // the bar that sounds: its own gain
    this.bars = [];            // those set, and when each has sounded out
    this.seed = seed;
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
}

// The chain of nerve (score-chain.js): a step at a time, a sixth of a second ahead, for an act may come at any moment.
const SOON = 0.16;
const BRAVE = 2.2;             // so much louder than the score is it played: it is heard in the thick of it, over a drive half open
export class ChainPlayer extends Instruments {
  constructor(bus, seed) { super(bus, 0.22, true); this.chain = new Chain(seed); this.acts = this.ends = null; this.stop(); }

  stop() { this.playing = false; this.next = 0; this.step = 0; }

  // Each frame. n: ctx.core.nerve; calls: ctx.core.nerveCalls; figure: whether the music is wanted, and not the strokes alone; pan: the side of what goes by.
  frame(n, calls, figure, pan = 0) {
    const now = this.ac.currentTime;
    if (!n || !(n.on > 0.5)) { this.acts = this.ends = null; this.to(0, 0.1); this.stop(); return; }
    const acts = Math.round(n.acts), ends = Math.round(n.ends), links = Math.round(n.links);
    if (this.acts === null || acts < this.acts || ends < this.ends) { this.acts = acts; this.ends = ends; this.stop(); }   // the first look, or another flight
    const fresh = Math.min(4, acts - this.acts), over = ends > this.ends;
    this.acts = acts; this.ends = ends;
    const s = standing(links, n.left, n.hot);
    if (fresh > 0 || links > 0) { this.to(Math.max(s.level, fresh > 0 ? 0.75 : 0), 0.05); this.tone_.frequency.setTargetAtTime(fresh > 0 ? Math.max(s.open, 2600) : s.open, now, 0.1); }
    for (let k = fresh - 1; k >= 0; k--) this.stroke(now + 0.005 + 0.07 * (fresh - 1 - k), links || Math.round(n.endLinks), Math.round(calls?.[`nth${k}`] || 1), pan);
    if (over && Math.round(n.end) === 1) { this.stop(); if (n.endLinks > 0) this.home(now + 0.02, Math.round(n.endLinks)); return; }
    if (over) { this.to(0, 0.012); this.stop(); return; }   // the guard, or the ground: in the middle of a note
    if (!(links > 0)) { if (!(this.homeTill > now)) this.to(0, 0.6); this.stop(); return; }
    if (!figure) return;
    if (!this.playing) { this.playing = true; this.chain.begin(); this.step = 0; this.next = now + 0.09; }
    if (this.next < now) this.next = now + 0.02;            // a page that stood still
    while (this.next < now + SOON) {
      const k = this.step % STEPS;
      for (const q of this.chain.bar(links, Math.floor(this.step / STEPS))) if (q.step === k) this[q.voice](this.next, q, q.voice === 'low' || q.voice === 'pad' ? this.all : this.both(this.next + q.long + 2), 0.6);
      this.step++;
      this.next += STEP_S;
    }
  }

  to(level, tau) { if (Math.abs(level - this.level) > 0.01 || (level === 0 && this.level !== 0)) { this.level = level; this.out.gain.setTargetAtTime(BRAVE * level, this.ac.currentTime, tau); } }

  // An act, at once: struck on the side it was done, a note of the chord higher for each different one; the same act again only touches it.
  stroke(t, links, nth, pan) {
    const hz = 4 * LOWEST * CHORDS.Em[links % 4] * (links > 5 ? 2 : 1), loud = nth > 1 ? 0.5 : 1;
    this.glass(t, { hz: 2 * hz, long: 1.6, loud: 1.2 * loud, pan }, this.both(), 0.8);
    this.pulse(t, { hz, long: 0.3, loud: 1.5 * loud, pan }, this.both());
    if (nth <= 1) this.pulse(t + 0.004, { hz: hz / 4, long: 0.35, loud: 1.6, pan: 0 }, this.all);
  }

  home(t, links) {
    this.to(1, 0.02);
    this.tone_.frequency.setTargetAtTime(7000, t, 0.03);
    const run = homeRun(links);
    for (const q of run) this[q.voice](t + q.at, q, q.voice === 'glass' ? this.both() : this.all, 0.7);
    this.homeTill = t + Math.max(...run.map((q) => q.at + q.long)) + 0.5;
  }
}

// What is played for coming nearer (score-near.js): a few notes at a time, and nothing in between.
export const AFAR = 1.15;      // so much louder than the score, for a cabin at cruise; three quarters of that in the quiet above the air (chosen by what comes of it: README.md)
export class NearPlayer extends Instruments {
  constructor(bus) { super(bus, 0.55); this.till = 0; this.now = null; this.played = []; }   // till: until when, by the context's clock, nothing else is begun

  // Each frame: how much of it there may be, 0..1; and how soon it sinks.
  to(level, tau) { if (Math.abs(level - this.level) > 0.02 || (level === 0 && this.level !== 0)) { this.out.gain.setTargetAtTime(AFAR * level, this.ac.currentTime, level < this.level ? tau : 0.3); this.level = level; } }

  play(notes, bright, rest) {
    const t = this.ac.currentTime + 0.03, g = this.ac.createGain(), e = this.ac.createGain();
    g.connect(this.all); e.connect(g); e.connect(this.echo);
    for (const n of notes) this[n.voice](t + n.at, n, n.voice === 'glass' ? e : g, bright);
    this.till = t + rest;
    this.now = g;
    this.played.push({ g, e, over: t + 26 });            // the longest of them, its fall and its echo
    while (this.played[0].over < t) { const p = this.played.shift(); p.g.disconnect(); p.e.disconnect(); }
  }

  // Another flight: what rings is let go, and the next need not wait for it.
  again() { for (const { g, e } of this.played) { g.gain.setTargetAtTime(0, this.ac.currentTime, 0.12); e.gain.setTargetAtTime(0, this.ac.currentTime, 0.12); } this.till = 0; this.now = null; }
}

// The one that follows the flight and has it played: each frame, whether the score is wanted or not (it keeps its own watch of when
// the craft last came to rest, and which way it goes). ctx: the page's; what is loud is read off the sound's own mix (ctx.sound.targets).
const CLEARLY = 4;   // m/s up or down: less is level, and changes nothing
export class Conductor {
  constructor(bus, seed) {
    this.player = new Player(bus, seed);
    this.chain = new ChainPlayer(bus);
    this.nearing = new Nearing(START);
    this.mountains = new Mountains(START);
    this.near = new NearPlayer(bus);
    this.chainAt = -1e9;       // when a chain of nerve last stood: the score leaves it the room
    this.x = { dock: null, deck: null, autoland: null, tv: null, air: null, aside: 0, walking: false, breath: 1, still: 0, flown: false, heat: 0, way: 0, climbing: false, sunk: 0, wave: Infinity, onRig: false, onRing: false };
    this.m = { mood: 'none', amount: 0 };
    this.t = -1;
    this.restAt = NaN;
    this.sankAt = NaN;
  }

  // wanted: the score; figure: a chain's music, which is the game's and is there unless music has been put off.
  frame(ctx, wanted, figure = wanted) {
    const s = ctx.s, x = this.x, walk = ctx.walk && ctx.walk.v && ctx.walk.v.on ? ctx.walk.v.core : null, core = ctx.core;
    if (s.t < this.t) { Object.assign(x, { flown: false, way: 0, climbing: false }); this.restAt = this.sankAt = NaN; this.player.again(); this.nearing.again(); this.near.again(); }   // a new flight
    const dt = this.t >= 0 ? Math.max(0, s.t - this.t) : 0;
    this.t = s.t;
    const down = s.onGround > 0.5 || (core.deck && core.deck.onDeck > 0.5), held = Boolean(core.dock && core.dock.docked > 0.5), rest = held || (down && !(s.throttle > 0.003) && (s.onGround > 0.5 ? s.tas < 1.5 : true)), lit = s.throttle > 0.02;
    if (!down) x.flown = true;
    if (!rest) this.restAt = NaN; else if (Number.isNaN(this.restAt)) this.restAt = s.t;
    x.still = rest ? s.t - this.restAt : 0;
    x.way = down ? 0 : s.vs > CLEARLY ? 1 : s.vs < -CLEARLY ? -1 : x.way;
    x.climbing = lit && !down && (x.climbing || (x.way > 0 && s.alt < 118000));
    if (!(x.way < 0) || lit) this.sankAt = NaN; else if (Number.isNaN(this.sankAt)) this.sankAt = s.t;
    x.sunk = Number.isNaN(this.sankAt) ? 0 : s.t - this.sankAt;
    x.dock = core.dock || null; x.deck = core.deck || null; x.autoland = core.autoland || null; x.tv = core.tv || null; x.air = core.ringAir || null;
    x.aside = (s.siteE - s.ringE) * s.ringAxE + (s.siteN - s.ringN) * s.ringAxN + (s.siteU - s.ringU) * s.ringAxU;
    x.wave = crestIn(core.sea);
    x.onRig = Boolean(core.rig && core.rig.onDeck > 0.5); x.onRing = held || (down && s.ringRange < 5000);
    x.walking = Boolean(walk); x.breath = walk && Number.isFinite(walk.o.breath) ? walk.o.breath : 1;
    const m = ctx.sound.targets;
    x.heat = m.plasma / LEVEL.plasma;
    moodOf(s, x, this.m);
    // what is loud at the ear and not of the hull: the drive and the air
    const loud = Math.max((m.roar + m.wash) * Math.max(m.out, m.jetAboard), 0.6 * (m.wind + m.buffet + m.plasma) * Math.max(m.skinAboard, m.out), m.eyeWind);
    // and while the craft speaks to its pilot, or the guard's hands close, it is soon nearly gone
    const warned = Math.max(ctx.sound.speaking ? 1 : 0, Math.min(1, (m.hands || 0) / LEVEL.hands * 4));
    const rate = ctx.state ? ctx.state.running ?? ctx.state.warp : 1, nerve = walk || !(rate > 0 && rate <= 2) ? null : core.nerve || null, now = this.player.ac.currentTime;   // not while the clock stands or runs
    if (nerve && nerve.on > 0.5 && nerve.links > 0) this.chainAt = now;
    const after = now - this.chainAt < 4;
    this.chain.frame(nerve, core.nerveCalls || null, figure, (m.byPan || 0) / 0.85);
    this.player.frame(this.m.mood, wanted && !after ? this.m.amount : 0, room(loud) * (1 - 0.8 * warned), warned > 0 ? 0.12 : wanted && !after ? 0.9 : 0.3);
    // coming nearer: silent on foot, in a wreck, while anything is said or the guard has its hands on the craft, in a chain of nerve and for a while after it, before the great wave, between walls that answer,
    // and when the clock runs; and what would be drowned is left out, as is anything with the drive more than half open, however thick the hull. With the score on there is only what rings, out of the score's own chord, for it has its homes itself
    const space = room(Math.max(loud, 0.5 * s.throttle)), hush = !figure || walk || s.crashed > 0.5 || warned > 0 || now - this.chainAt < 8 || Math.abs(x.wave) < WAVE || (ctx.sound.valley && ctx.sound.valley.closed > 0.5) || !(rate > 0 && rate <= 10);
    if (!this.surveyed && core.m && s.alt < 40e3) { const range = this.mountains.near(core.m, s, 600e3); if (range) { this.surveyed = true; this.nearing.survey(range); } }
    const due = this.nearing.frame(s, x, dt, ctx.camera && ctx.camera.matrixWorldInverse ? ctx.camera.matrixWorldInverse.elements : null, rate);
    this.near.to(hush ? 0 : space > 0.5 ? 0.75 + 0.25 * Math.min(1, loud / 0.2) : 0.3, warned > 0 ? 0.12 : 0.4);
    if (!due || hush || !(space > 0.5) || now < this.near.till) return;
    const plays = this.player.level > 0.05 && this.player.now, n = due.what === 'mark';
    if (!n && wanted) this.nearing.done();
    else { this.near.play(this.nearing.notes(due, plays ? this.player.composer.chord : ''), n ? 0.35 : 0.6, n ? 5 : 14); if (!n) this.nearing.done(); }
  }
}
