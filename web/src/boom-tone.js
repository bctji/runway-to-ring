// boom-tone.js — the sonic boom's waveforms, made as plain numbers: no Web Audio here, so a test can measure them. What
// passes a listener is an N-wave: the pressure jumps by dp at the bow shock, falls in a straight line to as much below as it
// was above, and jumps back at the tail shock; the two jumps are the two cracks, dur seconds apart. Everything is made by
// code and drawn from a seed. boom-sound.js plays it. MIT.

import { draw } from './boom-math.js';

// A shock is not quite sudden: the pressure goes up as (1 + tanh(t / T)) / 2 (Taylor 1910), and T goes inversely as its strength.
// 1 ms at a pound to the square foot, 47.9 Pa, is what NASA's PCBoom takes from the flights' measurements (its Technical
// Reference, 2022, equation 29). So for a wave of 35 Pa from 30 km up T is 1.4 ms, and it takes three from a tenth of its rise to nine: a
// thud; for a low pass's 2,300 Pa T is 21 microseconds, a whip's crack.
export const riseOf = (dp) => Math.min(0.004, 0.0479 / Math.max(dp, 1));   // s: T

// How loud a wave of dp pascals is played, 0 to 1 at its peak: the ear's range is not a loudspeaker's, so 9 Pa, from far off to the
// side, comes at a fifth, 35, from 30 km up, at two sevenths and 2.4 kPa, from 300 m, at full (chosen).
export const peakOf = (dp) => Math.min(1, (Math.max(0, dp) / 2400) ** 0.3);

// A second-order high- or low-pass over samples, in place (the audio cookbook's biquad, q 0.707).
export function pass(x, rate, hz, high) {
  const w = (2 * Math.PI * Math.min(hz, 0.45 * rate)) / rate, c = Math.cos(w), a = Math.sin(w) / (2 * 0.7071), a0 = 1 + a;
  const b0 = (high ? (1 + c) / 2 : (1 - c) / 2) / a0, b1 = (high ? -(1 + c) : 1 - c) / a0, a1 = (-2 * c) / a0, a2 = (1 - a) / a0;
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < x.length; i++) { const v = x[i], y = b0 * v + b1 * x1 + b0 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = v; y2 = y1; y1 = y; x[i] = y; }
  return x;
}
const level = (x, peak = 1) => { let m = 0; for (const v of x) m = Math.max(m, Math.abs(v)); if (m > 0) for (let i = 0; i < x.length; i++) x[i] *= peak / m; return x; };

export const LEAD = 0.012;   // s: before the bow shock in every wave made here, so that its rise is whole

// The N-wave itself, dur s long, with rise its shocks' T: samples in units of its dp, from LEAD before the bow shock.
export function nWave(rate, dur, rise, seconds = dur + 2 * LEAD) {
  const n = Math.ceil(seconds * rate), x = new Float32Array(n), T = Math.max(rise, 0.3 / rate);   // no sharper than the samples can say
  for (let i = 0; i < n; i++) {
    const t = i / rate - LEAD;
    x[i] = 0.25 * (1 + Math.tanh(t / T)) * (1 - Math.tanh((t - dur) / T)) * (1 - (2 * t) / dur);
  }
  return x;
}

// The boom as it is played: that N-wave through what an ear and a loudspeaker have left of it (nothing under 16 Hz); with each of
// its shocks a blow under the ribs, a note falling from 74 Hz to 32 and gone in a tenth of a second, standing for the
// infrasound no loudspeaker gives; and behind each the crackle, the small sharp shocks the turbulence breaks off it, thinning
// over a twentieth of a second.
export function crack(rate, { dp, dur, seconds = 1.1, body = 0.6, crackle = 0.24, seed = 1, one = false } = {}) {
  const rise = riseOf(dp), n = Math.ceil(seconds * rate), x = new Float32Array(n), wave = one ? null : nWave(rate, dur, rise);
  const at = one ? [0] : [0, dur];
  if (one) {   // one shock alone: the jump, and the pressure easing off behind it
    const T = Math.max(rise, 0.3 / rate);
    for (let i = 0; i < n; i++) { const t = i / rate - LEAD; x[i] = 0.5 * (1 + Math.tanh(t / T)) * Math.exp(-Math.max(0, t) / 0.05); }
  } else x.set(wave.subarray(0, Math.min(n, wave.length)));
  pass(x, rate, 16, true);
  const hard = Math.min(1, Math.max(0, (dp - 60) / 900));   // a weak wave has no crackle left by the time it is down
  at.forEach((t0, k) => {
    const from = Math.floor((LEAD + t0) * rate);
    for (let j = 0; j < 46; j++) {
      const t = 0.0006 + 0.055 * draw(seed, j, 3 * k) ** 1.7, i0 = from + Math.floor(t * rate), a = crackle * hard * Math.exp(-t / 0.018) * (0.4 + 0.9 * draw(seed, j, 3 * k + 1)) * (draw(seed, j, 3 * k + 2) < 0.5 ? -1 : 1);
      const w = rate * (0.00012 + 0.00035 * draw(seed, j, 40 + k));
      for (let i = Math.max(0, i0 - Math.ceil(4 * w)); i < Math.min(n, i0 + Math.ceil(6 * w)); i++) { const u = (i - i0) / w; x[i] += a * u * Math.exp(0.5 - 0.5 * u * u); }
    }
    let ph = 0;
    for (let i = from; i < n; i++) {
      const t = (i - from) / rate, f = 32 + 42 * Math.exp(-t / 0.03);
      ph += (2 * Math.PI * f) / rate;
      x[i] += body * Math.sin(ph) * Math.exp(-t / 0.045) * (1 - Math.exp(-t / 0.002));
      if (t > 0.5) break;
    }
  });
  const fade = Math.floor(0.05 * rate);
  for (let i = 0; i < fade; i++) x[n - 1 - i] *= i / fade;
  return level(x);
}

// Noise from a seed, -1 to 1 (Marsaglia's xorshift).
export function grit(n, seed) {
  const x = new Float32Array(n);
  let h = ((seed * 2654435761) >>> 0) || 1;
  for (let i = 0; i < n; i++) { h ^= h << 13; h >>>= 0; h ^= h >>> 17; h ^= h << 5; h >>>= 0; x[i] = h / 2147483648 - 1; }
  return x;
}

// What the booms are played at, and how all else steps back for them: numbers and no more, for the page (boom-sound.js) and for whoever takes the
// boom somewhere else (unreal/tools/boom-export.mjs). Gains; seconds; hertz; the ducks' depths in decibels.
export const SEED = 1947;   // whatever is drawn by lot here is drawn from it
export const PLAYED = {
  boom: 1.3, roll: 1.1, ceiling: 0.80, into: 1.5,                             // a boom, and the roll behind the tail's, into y = ceiling tanh(into x)
  after: { wait: 0.09, dur: 0.12, bright: 900 },                               // that roll: so long after the tail's, of a wave so long, and so bright
  aboard: { nose: 820, tail: 620, q: 0.8, slam: 1.5, ring: 1.1, rattle: 0.22, late: 0.010 },   // through the skin: under so many hertz, so loud, the hull rung, what is loose
  breath: { before: 0.5, depth: 26, attack: 0.16, past: 0.25, release: 2.6 },   // held from so long before Mach 1 until so long past the tail's
  away: { depth: 18, attack: 0.05, hold: 2.2, release: 3.6 },                    // outside, while it rolls away
  quiet: { depth: 15, attack: 0.05, hold: 2.6, release: 5 },                    // aboard: the drive cannot catch the craft up any more
};
// On the ground: how sharp a boom of so many pascals is, 0 to 1 and a little more close by; and how bright its roll, Hz.
export const hardOf = (dp) => Math.min(1, Math.max(0, 0.30 * Math.log10(Math.max(dp, 5) / 6))) * (dp > 1200 ? 1.25 : 1);
export const brightOf = (dp) => Math.min(1500, Math.max(320, 300 + 0.5 * dp));

// One of the two booms as it is played: not the wave as a microphone has it, most of which no loudspeaker gives, but what it does to
// whoever it goes over. The snap of the shock, a few milliseconds of everything at once; the tearing behind it; the blast, a gust
// of low noise a fifth of a second long; and the thump under it, a note that falls from `from` hertz to `to` and is driven hard enough
// that a small loudspeaker, which has nothing under 150, still sounds its overtones. hard: 1 for a shock close by, 0 for one that has come
// thirty kilometres and has no edge left. The nose's is bright and quick and the tail's deeper and longer, so that anybody can tell
// the one from the other. Two channels, their noise their own.
export const NOSE_BOOM = { from: 260, to: 78, long: 0.070, bright: 1, body: 3.4, seed: 11 }, TAIL_BOOM = { from: 170, to: 46, long: 0.17, bright: 0.8, body: 5.6, seed: 23 };
export function blast(rate, { hard = 1, from, to, long, bright, body, seed, seconds = 1.5 }) {
  const n = Math.ceil(seconds * rate), at = Math.floor(LEAD * rate), T = Math.max(0.0021 * (1 - hard) ** 2, 0.3 / rate), thump = new Float32Array(n), out = [];
  let ph = 0;
  for (let i = at; i < n; i++) {
    const t = (i - at) / rate;
    ph += (2 * Math.PI * (to + (from - to) * Math.exp(-t / 0.032))) / rate;
    thump[i] = (Math.sin(ph) + 0.75 * Math.sin(2 * ph + 0.4) + 0.62 * Math.sin(3 * ph + 1.1) + 0.45 * Math.sin(5 * ph)) * (1 - Math.exp(-t / 0.0012)) * Math.exp(-t / long);
  }
  for (let c = 0; c < 2; c++) {
    const snap = grit(n, seed + 100 * c), tear = pass(grit(n, seed + 100 * c + 1), rate, 1100, true), gust = pass(pass(grit(n, seed + 100 * c + 2), rate, 260, false), rate, 34, true), mid = pass(pass(grit(n, seed + 100 * c + 3), rate, 1500, false), rate, 240, true), x = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const t = i / rate - LEAD, on = 0.5 * (1 + Math.tanh(t / T));
      if (t < -6 * T) continue;
      const p = Math.max(0, t);
      x[i] = on * (1.25 * Math.exp(-p / 0.016) + hard * bright * (1.5 * snap[i] * Math.exp(-p / 0.0030) + 0.85 * tear[i] * Math.exp(-p / 0.020)) + (0.35 + 0.65 * hard) * body * mid[i] * Math.exp(-p / (0.045 + 0.35 * long))
        + 3.4 * gust[i] * (1 - Math.exp(-p / 0.004)) * Math.exp(-p / (1.4 * long))) + 1.35 * thump[i];
    }
    // the small sharp shocks that the turbulence breaks off the great one
    for (let j = 0; j < 40; j++) {
      const t = 0.002 + 0.09 * draw(seed, j, 3) ** 1.6, i0 = at + Math.floor(t * rate), a = 1.1 * hard * bright * Math.exp(-t / 0.035) * (0.3 + 0.9 * draw(seed, j, 4 + c)) * (draw(seed, j, 6) < 0.5 ? -1 : 1), w = rate * (0.00010 + 0.00030 * draw(seed, j, 7));
      for (let i = Math.max(0, i0 - Math.ceil(4 * w)); i < Math.min(n, i0 + Math.ceil(6 * w)); i++) { const u = (i - i0) / w; x[i] += a * u * Math.exp(0.5 - 0.5 * u * u); }
    }
    for (let i = 0; i < n; i++) x[i] = Math.tanh(1.9 * x[i]);   // driven: the overtones of what is too low to be heard
    pass(x, rate, 24, true);
    const fade = Math.floor(0.25 * rate);
    for (let i = 0; i < fade; i++) x[n - 1 - i] *= i / fade;
    out.push(x);
  }
  let m = 0;
  for (const x of out) for (const v of x) m = Math.max(m, Math.abs(v));
  for (const x of out) for (let i = 0; i < n; i++) x[i] /= m || 1;
  return out;
}

// Everything loose in the cabin after a slam: a hundred small knocks of plastic and metal, thick at first and thinning over a second.
export function rattle(rate, { seed = 77, seconds = 1.5, knocks = 130 } = {}) {
  const n = Math.ceil(seconds * rate), out = [new Float32Array(n), new Float32Array(n)];
  for (let j = 0; j < knocks; j++) {
    const t0 = 0.006 + seconds * 0.8 * draw(seed, j, 1) ** 2.3, hz = 700 + 4300 * draw(seed, j, 2) ** 1.5, long = 0.003 + 0.016 * draw(seed, j, 3) ** 2, a = (0.25 + 0.75 * draw(seed, j, 4) ** 2) * Math.exp(-t0 / 0.5), pan = draw(seed, j, 5), i0 = Math.floor(t0 * rate);
    for (let i = i0; i < Math.min(n, i0 + Math.ceil(7 * long * rate)); i++) {
      const t = (i - i0) / rate, v = a * Math.exp(-t / long) * (Math.sin(2 * Math.PI * hz * t) + 0.5 * Math.sin(2 * Math.PI * hz * 2.71 * t));
      out[0][i] += v * Math.sqrt(1 - pan); out[1][i] += v * Math.sqrt(pan);
    }
  }
  let m = 0;
  for (const x of out) for (const v of x) m = Math.max(m, Math.abs(v));
  for (const x of out) for (let i = 0; i < n; i++) x[i] /= m || 1;
  return out;
}

// What comes after, on the ground: the wave again off the woods, the walls and the undersides of the clouds, each later one
// softer and duller, running together into a roll. Two channels, from the shock on. There is nothing in it above 2 kHz, so it is
// made at ROLL_RATE, a quarter of the work.
export const ROLL_RATE = 12000;
export function roll(rate, { dur, seconds = 7, seed = 5, bright = 1400 } = {}) {
  const n = Math.ceil(seconds * rate), out = [new Float32Array(n), new Float32Array(n)], hiss = grit(n, seed);   // noise, once, and each part takes it from a place of its own
  // in five parts, each through its own low-pass, darker as it is later: the air takes the high notes out by the way
  const parts = 5;
  for (let c = 0; c < 2; c++) {
    for (let p = 0; p < parts; p++) {
      const x = new Float32Array(n), hz = bright * Math.pow(0.42, p) + 55, t0 = (seconds * p) / parts / 1.6, t1 = t0 + seconds / 2.6;
      const wave = nWave(rate, dur, 0.002);
      for (let j = 0; j < 9; j++) {   // echoes
        const t = 0.09 + t0 + (t1 - t0) * draw(seed + c, 100 * p + j, 1), a = (0.35 + 0.65 * draw(seed + c, 100 * p + j, 2)) * Math.exp(-t / 1.5), i0 = Math.floor(t * rate);
        for (let i = 0; i < wave.length && i0 + i < n; i++) x[i0 + i] += a * wave[i];
      }
      const from = Math.floor(n * draw(seed + 31 + c, p));   // and what lies between them
      for (let i = 0; i < n; i++) {
        const t = i / rate, w = 1 - Math.abs((t - (t0 + t1) / 2) / (0.75 * (t1 - t0)));
        if (w > 0) x[i] += 0.3 * hiss[(i + from) % n] * w * w * Math.exp(-t / 1.7) * (1 - Math.exp(-t / 0.05)) * Math.sqrt(1400 / hz);
      }
      pass(pass(x, rate, hz, false), rate, 24, true);
      for (let i = 0; i < n; i++) out[c][i] += x[i];
    }
    const fade = Math.floor(0.4 * rate);
    for (let i = 0; i < fade; i++) out[c][n - 1 - i] *= i / fade;
  }
  let m = 0;
  for (const x of out) for (const v of x) m = Math.max(m, Math.abs(v));
  for (const x of out) for (let i = 0; i < n; i++) x[i] /= m || 1;
  return out;
}

// The shocks in a sound: the moments its samples jump up by a share of their peak within so many seconds; to measure a boom by.
export function shocksIn(x, rate, share = 0.45, apart = 0.03, within = 0.0012) {
  const k = Math.max(1, Math.round(within * rate)), out = [];
  let m = 0;
  for (const v of x) m = Math.max(m, Math.abs(v));
  for (let i = k; i < x.length; i++) {
    if (x[i] - x[i - k] > share * m && (out.length === 0 || i / rate - out[out.length - 1] > apart)) {
      let best = i, d = 0;   // the steepest sample of the rise
      for (let j = i - k; j < i + k && j + 1 < x.length; j++) { const e = x[j + 1] - x[j]; if (e > d) { d = e; best = j; } }
      out.push(best / rate);
    }
  }
  return out;
}
