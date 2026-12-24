// game-sound.js — nerve, heard (orbit_nerve.h): the air thrown back by what the craft goes near, on the side it is on; a note for each act, a step
// higher for each new kind of it in the chain; the whole of them run up together when it is banked; and two falling, under everything, when the guard
// has to take the craft. A voice of its own on a bus of its own (sound-bus.js), under the page's volume and mute. How loud each is was chosen by
// its level beside the drive's (sound-bus.js, "Levels"); nobody here has heard it. MIT.

import { dot, unit } from './frames.js';
import { END, NerveNews } from './game-nerve.js';
import { joinSound } from './sound-bus.js';

const ROOT = 293.66;                                        // Hz: D over middle C
const STEPS = [1, 9 / 8, 5 / 4, 3 / 2, 5 / 3];              // five to the octave, so that any two of them agree
export const noteOf = (n) => ROOT * STEPS[((n % 5) + 5) % 5] * 2 ** Math.floor(n / 5);   // the n-th step of the scale, from nought
const RUSH = 0.2, NOTE = 0.05, FALL = 0.085;                // peaks into the bus

export const nerveVoice = {
  name: 'nerve',
  news: new NerveNews(),

  build(bus) {
    const ac = bus.ac, gain = (v) => { const g = ac.createGain(); g.gain.value = v; return g; };
    // two seconds of noise, the same each time, going round
    const b = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), d = b.getChannelData(0);
    let a = 1974;
    for (let i = 0; i < d.length; i++) { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; d[i] = ((t ^ (t >>> 14)) >>> 0) / 2147483648 - 1; }
    const src = ac.createBufferSource(), body = ac.createBiquadFilter(), edge = ac.createBiquadFilter(), pan = ac.createStereoPanner(), rush = gain(0);
    src.buffer = b;
    src.loop = true;
    body.type = 'bandpass'; body.frequency.value = 340; body.Q.value = 0.55;
    edge.type = 'lowpass'; edge.frequency.value = 2400;
    src.connect(body); body.connect(edge); edge.connect(rush); rush.connect(pan); pan.connect(bus.ear);
    src.start();
    const notes = gain(1);
    notes.connect(bus.cabin);
    notes.connect(bus.ear);
    Object.assign(this, { bus, rush, body, pan, notes });
    this.news.reset();
  },

  frame(bus, ctx) {
    const n = ctx.core.nerve;
    if (!n || !ctx.axes) return;
    const t = bus.now(), side = unit([n.wayE, n.wayN, n.wayU]), near = n.on > 0.5 && n.gap < 60 ? n.hot : 0;
    this.rush.gain.setTargetAtTime(RUSH * near ** 1.3, t, 0.035);
    this.body.frequency.setTargetAtTime(180 + 1.6 * Math.min(400, n.past), t, 0.08);
    this.pan.pan.setTargetAtTime(Math.max(-0.85, Math.min(0.85, dot(side, ctx.axes.right))), t, 0.05);
    let late = 0;
    for (const e of this.news.look(n, ctx.core.nerveCalls)) {
      if (e.act) { this.pluck(t + late, noteOf(Math.round(n.links) - 1 + (e.nth === 1 ? 2 : 0)), e.nth === 1 ? 1 : 0.45, e.nth === 1 ? 0.5 : 0.22); late += 0.07; }
      else if (e.end === END.banked) { if (e.links > 0) for (let i = 0; i <= Math.min(9, e.links); i++) this.pluck(t + 0.07 * i, noteOf(i), 0.75, 0.9); }
      else this.fall(t);
    }
  },

  // A string plucked and let ring: its first three partials, each going sooner than the one under it.
  pluck(t, hz, loud, secs) {
    const ac = this.bus.ac;
    [[1, 1], [2, 0.32], [3, 0.12]].forEach(([k, share]) => {
      const o = ac.createOscillator(), g = ac.createGain();
      o.frequency.value = hz * k;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(NOTE * loud * share, t + 0.006);
      g.gain.exponentialRampToValueAtTime(1e-4, t + secs / k);
      o.connect(g); g.connect(this.notes);
      o.start(t); o.stop(t + secs / k + 0.02);
    });
  },

  fall(t) {
    const ac = this.bus.ac;
    [[ROOT / 2, 0], [ROOT / 3, 0.16]].forEach(([hz, late]) => {
      const o = ac.createOscillator(), g = ac.createGain(), at = t + late;
      o.type = 'triangle';
      o.frequency.setValueAtTime(hz, at);
      o.frequency.exponentialRampToValueAtTime(hz * 0.94, at + 0.5);
      g.gain.setValueAtTime(0, at);
      g.gain.linearRampToValueAtTime(FALL, at + 0.02);
      g.gain.exponentialRampToValueAtTime(1e-4, at + 0.6);
      o.connect(g); g.connect(this.notes);
      o.start(at); o.stop(at + 0.65);
    });
  },
};

joinSound(nerveVoice);
