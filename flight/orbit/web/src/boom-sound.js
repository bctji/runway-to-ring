// boom-sound.js — the sound barrier, heard: by the crew, by the camera, and by someone on the ground, each what they would.
// boom-tone.js makes the waves; the core and boom-view.js say when they come. It is the loudest thing in the flight, and is let be: it goes
// past sound.js's limiter to a ceiling of its own, and everything else steps back for it, half a second before it comes, as a
// breath is held. MIT.
//
//   camera   boom, boom: each of the two shells as it goes over the eye, the nose's bright and the tail's heavy, a third to half a
//            second apart; and the long roll of it going away
//   aboard   the buffet's rumble growing in the hull; at Mach 1 two slams through it, everything loose rattling; and then the
//            strange quiet: the drive's roar cannot catch the craft up any more, and for a few seconds the ear, which has had it
//            since the runway, hears only that it is gone
//   ground   nothing at all, while the craft goes over; then both, as far apart as the core has worked out, and the roll of them
//            off the land and the clouds; and only behind them the drive, from where the craft was when that sound left it, which
//            near the shock is heard from two places in the sky at the same time

import { GAP, clamp } from './boom-math.js';
import { LEAD, NOSE_BOOM, PLAYED, ROLL_RATE, SEED, TAIL_BOOM, blast, brightOf, hardOf, peakOf, rattle, roll } from './boom-tone.js';

const GROUND = 'from the ground';
const DRIVE_AT = 70, DRIVE = 0.13;   // m, and the drive's level there at full thrust, root mean square ahead of the volume (sound.js's REF, and a little for its lows)
// How far off the drive is still heard: its level goes as the distance to this power, for a loudspeaker has not the ear's range (chosen)
const FAR = 0.55;

const gainOf = (ac, v = 0) => { const g = ac.createGain(); g.gain.value = v; return g; };
const filter = (ac, type, hz, q) => { const f = ac.createBiquadFilter(); f.type = type; f.frequency.value = hz; f.Q.value = q; return f; };
const wire = (...n) => { for (let i = 0; i + 1 < n.length; i++) n[i].connect(n[i + 1]); return n[n.length - 1]; };

export class BoomSound {
  constructor(ctx) { this.ctx = ctx; this.failed = ''; this.built = null; this.made = new Map(); this.forget(); }

  forget() {
    this.log = [];        // for the ear on the ground: when the sound that left the craft then arrives, and how loud
    this.played = 0;      // the last ground wave given to the instrument, by its hour
    this.heldTo = -1;     // the instrument's time until which the breath is held
    this.last = -1e9;     // the flight's, of the last blow
    this.ready = 0;
  }

  // The instrument's part of this, made on sound.js's engine when there is one.
  parts(engine) {
    if (this.built && this.built.engine === engine) return this.built;
    const ac = engine.ac, bus = gainOf(ac, 1);
    bus.connect(engine.craft || engine.limiter || engine.mixBus);   // with the craft's other sounds, and at their level
    // the booms' own way out: a soft ceiling as high as the instrument's, and then the volume; at less than the full volume, a
    // little of the room that leaves over (never past the top)
    const loud = gainOf(ac, 0.25), top = ac.createWaveShaper(), curve = new Float32Array(4097), room = gainOf(ac, 1);
    for (let i = 0; i < curve.length; i++) curve[i] = PLAYED.ceiling * Math.tanh(PLAYED.into * 4 * ((2 * i) / (curve.length - 1) - 1));   // 1 comes out at 0.72, and nothing past 0.8 but a tenth of that, which taking it at twice the rate adds
    top.curve = curve;
    top.oversample = '2x';
    wire(loud, top, room, engine.master || engine.mixBus);
    // the buffet: the flow coming off the wings in lumps, too low to be a note, shaken into the hull, and its grain in the skin
    const lumps = gainOf(ac), grain = gainOf(ac), beat = gainOf(ac, 0.6), slow = filter(ac, 'lowpass', 7, 0.7);
    wire(engine.air, filter(ac, 'lowpass', 46, 1.1), beat, lumps);
    wire(engine.nB, slow, gainOf(ac, 26), beat.gain);
    lumps.connect(engine.hullIn);
    wire(lumps, gainOf(ac, 0.35), bus);
    wire(engine.bed, filter(ac, 'bandpass', 150, 0.7), gainOf(ac, 1.7), beat);   // what a small loudspeaker can sound of it
    wire(engine.nA, filter(ac, 'bandpass', 420, 0.7), grain, engine.hullIn);
    // the drive, far off: what is left of it, all lows
    const far = gainOf(ac), air = filter(ac, 'lowpass', 300, 0.6);
    wire(engine.bed, air, far, bus);
    wire(engine.bed, filter(ac, 'lowpass', 70, 0.8), gainOf(ac, 1.5), far);
    this.built = { engine, ac, bus, loud, room, lumps, grain, far, air, ext: 1 };
    return this.built;
  }

  // A wave made once and kept: a few hundredths of a second's work, so they are asked for before they are wanted.
  wave(ac, key, make, rate = ac.sampleRate) {
    if (!this.made.has(key)) {
      const x = make(rate), list = Array.isArray(x) ? x : [x], b = ac.createBuffer(list.length, list[0].length, rate);
      list.forEach((d, c) => b.getChannelData(c).set(d));
      this.made.set(key, b);
      if (this.made.size > 10) this.made.delete(this.made.keys().next().value);
    }
    return this.made.get(key);
  }
  // The nose's boom or the tail's, to the tenth of how sharp it is.
  blastOf(ac, which, hard) {
    const h = Math.round(clamp(hard, 0, 1) * 8) / 8, kind = which === 'tail' ? TAIL_BOOM : NOSE_BOOM;
    return this.wave(ac, `blast ${which === 'tail' ? 'tail' : 'nose'} ${h}`, (rate) => blast(rate, { ...kind, hard: h }));
  }
  rattleOf(ac) { return this.wave(ac, 'rattle', (rate) => rattle(rate)); }
  rollOf(ac, dur, bright) { const t = Math.round(dur * 50) / 50, b = Math.round(bright / 200) * 200; return this.wave(ac, `roll ${t} ${b}`, (rate) => roll(rate, { dur: Math.max(0.06, t), seed: SEED, bright: b }), ROLL_RATE); }

  // One of them, at the context's time t, so loud, from pan (-1 left to 1 right), into to.
  play(ac, buffer, t, gain, pan, to) {
    const s = ac.createBufferSource(), g = gainOf(ac, gain);
    s.buffer = buffer;
    let last = g;
    if (pan && typeof ac.createStereoPanner === 'function') { last = ac.createStereoPanner(); last.pan.value = clamp(pan, -0.8, 0.8); g.connect(last); }
    s.connect(g);
    last.connect(to);
    s.start(Math.max(0, t));
    s.onended = () => { s.disconnect(); last.disconnect(); };
    return s;
  }

  engineOf(ctx) {
    const s = ctx.sound, e = s && s.on ? s.engine : null;
    if (!e || this.failed) return null;
    try {
      const p = this.parts(e);
      if (e.valley && !p.answered) { p.answered = true; p.room.connect(e.valley); }   // between mountains the walls hand it to each other, once somebody has been there (sound-engine.js)
      return p;
    } catch (x) { this.failed = x.message || String(x); return null; }
  }

  // Each frame, muted or not, for the log must be whole when the sound comes on.
  update(ctx, { view, ears, spot, to = Infinity }) {
    const s = ctx.s, b = ctx.core.boom, t = s.t, ground = view === GROUND && spot;
    const e = ground && ears ? ears[spot.own] : null;
    if (e) this.follow(s, e, ctx.P, spot);
    else if (this.log.length) this.log = [];
    const p = this.engineOf(ctx);
    if (!p) return;
    const { ac, engine } = p, now = ac.currentTime, near1 = ctx.state.running === undefined || ctx.state.running <= 2;
    const inside = near1 ? (view === 'cockpit' ? 1 : view === 'chase' ? 0.3 : 0) : 0, buffet = clamp(b.buffetG / 0.2, 0, 1.4);
    // The rumble goes as the force: a tenth of a g, the crew's climb, is to be felt through the drive, and a fifth, low
    // down, to be more than it (boom-sound.test.mjs has what it adds; past that the instrument's limiter has it at the drive's cost).
    // Half a second before Mach 1 the breath is held: all of it, this too, and everything the instrument sounds.
    const seen = view === 'cockpit' || view === 'chase', held = now < this.heldTo;
    if (seen && near1 && to < PLAYED.breath.before && to > 0 && !held && s.t - this.last > 1.5) {
      this.heldTo = now + to + GAP + PLAYED.breath.past + 0.20;
      const { depth, attack, past, release } = PLAYED.breath;
      engine.duck?.({ t: now, depth, attack, hold: to + GAP + past, release });
    }
    const hush = now < this.heldTo ? 0.05 : 1;
    p.lumps.gain.setTargetAtTime(14 * inside * buffet * hush, now, hush < 1 ? 0.05 : 0.12);
    p.grain.gain.setTargetAtTime(2.6 * inside * buffet * hush, now, hush < 1 ? 0.05 : 0.12);
    const volume = Math.max(0.05, engine.master ? engine.master.gain.value : 1);
    p.room.gain.setTargetAtTime(clamp(0.84 / (PLAYED.ceiling * volume), 1, 1.4), now, 0.1);
    // on the ground the craft is not the camera's neighbour: sound.js's own way of hearing it is shut, and this one's is open
    const ext = ground ? 0 : 1;
    if (p.ext !== ext) { p.ext = ext; p.engine.ext.gain.setTargetAtTime(ext, now, 0.08); }
    let loud = 0, hz = 300;
    if (e && near1) {
      const h = this.heardNow(t);
      loud = h.loud; hz = h.hz;
      // the wave on its way, handed to the instrument a fifth of a second early, to come to the sample
      if (e.waiting > 0 && e.nextT > this.played + 1e-6 && e.nextT - t < 1.5) { for (const w of ['nose', 'tail']) this.blastOf(ac, w, hardOf(e.nextDp)); this.rollOf(ac, e.nextDur, brightOf(e.nextDp)); }
      if (e.waiting > 0 && e.nextT > this.played + 1e-6 && e.nextT - t < 0.2) this.overhead(ctx, p, { t: e.nextT, dp: e.nextDp, dur: e.nextDur, az: e.nextAz, el: e.nextEl }, now + (e.nextT - t));
    }
    p.far.gain.setTargetAtTime(loud, now, 0.05);
    p.air.frequency.setTargetAtTime(hz, now, 0.08);
    // made ready while there is time, one a frame: each is some hundredths of a second's work
    if (b.mach > 0.90 && b.mach < 1.2) { const want = [() => this.blastOf(ac, 'nose', 1), () => this.blastOf(ac, 'tail', 1), () => this.rattleOf(ac), () => this.rollOf(ac, 0.12, 900)]; if (this.ready < want.length) want[this.ready++](); }
  }

  // How sharp a shock of dp pascals still is: 1 for a low pass's two thousand, a quarter for the forty of one from 25 km up.

  // ---- the ground ----

  // What leaves the craft now, for that ear: when it comes and how loud. Where the core has no ray to it, near by, the
  // straight way serves (the craft on its take-off run); far off, there is none.
  follow(s, e, P, spot) {
    const last = this.log[this.log.length - 1];
    if (last && s.t <= last.te) { if (s.t < last.te - 0.5) this.log = []; else return; }
    let at = e.soundAt, spread = e.spread, on = e.lit > 0.5;
    if (!on) {
      const d = Math.hypot(P[0] - spot.p[0], P[1] - spot.p[1], P[2] - spot.p[2]);
      if (d < 9000 && s.alt < 400) { on = true; at = s.t + d / 340; spread = d * (1 + d / 3000); }
    }
    this.log.push({ te: s.t, at: on ? at : NaN, spread, thr: s.throttle, tas: s.tas });
    while (this.log.length > 9000) this.log.shift();
  }

  // The drive as it is heard there at t: from each moment whose sound is arriving now. Between the bow shock and the wave that
  // left earlier there are two or three such moments at once; before the first there is none.
  heardNow(t) {
    let power = 0, nearest = Infinity;
    for (let i = this.log.length - 1; i > 0; i--) {
      const a = this.log[i - 1], b = this.log[i];
      if (!((a.at - t) * (b.at - t) <= 0) || a.at === b.at) continue;
      const f = (t - a.at) / (b.at - a.at), spread = a.spread + (b.spread - a.spread) * f, thr = a.thr + (b.thr - a.thr) * f, rate = Math.abs((b.at - a.at) / (b.te - a.te));
      // squeezed or drawn out by its own speed, the same work comes in less time or more
      const l = DRIVE * (0.04 + thr) * Math.pow(DRIVE_AT / Math.max(spread, 40), FAR) / Math.sqrt(Math.max(rate, 0.15));
      power += l * l;
      nearest = Math.min(nearest, spread);
    }
    return { loud: 1.7 * Math.sqrt(power), hz: nearest < Infinity ? clamp(9000 * Math.pow(100 / Math.max(nearest, 100), 0.75), 130, 9000) : 300 };
  }

  // The boom comes down on whoever stands there: at is the context's time of the bow shock.
  overhead(ctx, p, w, at) {
    this.played = w.t;
    const { ac, loud } = p, pan = 0.3 * (ctx.cam ? this.panOf(ctx, w.az, w.el) : 0), hard = hardOf(w.dp), gain = peakOf(w.dp);
    this.play(ac, this.blastOf(ac, 'nose', hard), at - LEAD, PLAYED.boom * gain, pan, loud);
    this.play(ac, this.blastOf(ac, 'tail', hard), at + w.dur - LEAD, PLAYED.boom * gain, pan, loud);
    this.play(ac, this.rollOf(ac, w.dur, brightOf(w.dp)), at + w.dur + 0.05, PLAYED.roll * gain, 0, loud);
  }

  // The same, as it is heard on the field while whoever listens here is somewhere else: faint, and as narrow as a radio.
  fromAfar(ctx, e) {
    const p = this.engineOf(ctx);
    if (!p || ctx.state.running > 2) return;
    const { ac, loud } = p, now = ac.currentTime + 0.05, thin = filter(ac, 'bandpass', 420, 0.5), low = gainOf(ac, 0.20);
    wire(thin, low, loud);
    this.play(ac, this.blastOf(ac, 'nose', 0.3), now, 1, 0, thin);
    this.play(ac, this.blastOf(ac, 'tail', 0.3), now + e.lastDur, 1, 0, thin);
    this.play(ac, this.rollOf(ac, e.lastDur, 500), now + e.lastDur + 0.05, 0.8, 0, thin);
  }

  // Which side of the picture it comes from, -1 to 1.
  panOf(ctx, azDeg, elDeg) {
    const a = (azDeg * Math.PI) / 180, c = Math.cos((elDeg * Math.PI) / 180), m = ctx.camera && ctx.camera.matrixWorldInverse ? ctx.camera.matrixWorldInverse.elements : null;
    const x = Math.sin(a) * c, z = -Math.cos(a) * c;
    return m ? clamp(m[0] * x + m[8] * z, -1, 1) : 0;
  }

  // ---- the moment ----

  // One of the two booms, as its shell goes over the eye, or as the hull has it: h: { t, which, k (0 to 1), aboard, from }.
  blow(ctx, h) {
    const p = this.engineOf(ctx);
    if (!p || ctx.state.running > 2) return;
    const { ac, engine, loud } = p, now = ac.currentTime, t = now + 0.004, tail = h.which === 'tail', k = clamp(h.k, 0, 1), w = this.blastOf(ac, h.which, 1);
    this.last = ctx.s.t;
    if (h.aboard) {
      // through the skin and the frames: no snap left in it, the structure rung, and whatever is loose
      const A = PLAYED.aboard, dull = filter(ac, 'lowpass', A[tail ? 'tail' : 'nose'], A.q), slam = gainOf(ac, A.slam * k), ring = gainOf(ac, A.ring * k);
      this.play(ac, w, t - LEAD, 1, 0, dull);
      wire(dull, slam, loud);
      wire(dull, ring, engine.hullIn);
      this.play(ac, this.rattleOf(ac), t + A.late, A.rattle * k, tail ? 0.2 : -0.2, loud);
      if (tail) engine.duck?.({ t: now, ...PLAYED.quiet });   // the drive cannot catch the craft up any more
      return;
    }
    const from = ctx.camera && ctx.camera.matrixWorldInverse ? ctx.camera.matrixWorldInverse.elements : null, x = h.from, n = x ? Math.hypot(x[0], x[1], x[2]) || 1 : 1;
    const pan = from && x ? clamp((from[0] * x[0] + from[4] * x[2] - from[8] * x[1]) / n, -1, 1) * 0.35 : 0;
    this.play(ac, w, t - LEAD, PLAYED.boom * k, pan, loud);
    if (tail) {
      this.play(ac, this.rollOf(ac, PLAYED.after.dur, PLAYED.after.bright), t + PLAYED.after.wait, PLAYED.roll * k, 0, loud);
      engine.duck?.({ t: now, ...PLAYED.away });   // while it rolls away
    }
  }

  // One of the shocks that stand on the craft, over a camera it flies away from, on its own: they come as far apart as the camera is slow.
  crack(ctx, h) {
    const p = this.engineOf(ctx);
    if (!p || ctx.state.running > 2) return;
    const { ac, loud } = p, now = ac.currentTime, late = clamp(ctx.s.t - h.t, 0, 0.1), t = now + 0.012 - Math.min(late, 0.012), gain = Math.min(1, 1.15 * peakOf(h.dp)) * (h.which === 'bow' || h.which === 'tail' ? 1 : 0.6);
    this.play(ac, this.blastOf(ac, h.which === 'tail' ? 'tail' : 'nose', hardOf(h.dp)), t - LEAD, PLAYED.boom * gain, 0, loud);
    // off the ground under it, once, late by the way down and back
    const low = ctx.alt, back = (2 * low) / ctx.core.boom.sound;
    if (low < 2200 && back > 0.05 && h.which === 'tail') this.play(ac, this.rollOf(ac, PLAYED.after.dur, PLAYED.after.bright), t + back, (0.5 * PLAYED.roll * gain) / (1 + low / 500), 0, loud);
  }
}
