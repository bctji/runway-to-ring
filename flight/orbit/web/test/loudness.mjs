// How loud a sound is, for the sound's tests and its laboratory (sound-lab.mjs): not a test itself (loudness.test.mjs
// holds it to known signals). Loudness as ITU-R BS.1770-4 measures it, in LUFS: each channel through the standard's
// K-weighting (a shelf for the head, a highpass for the ear's dullness to the lowest notes), its mean square, the
// channels summed; momentary over 400 ms, short-term over 3 s, integrated over the whole with the standard's two
// gates. The true peak from four times the sample rate, as its annex says. Samples at 48 kHz only: the weighting's
// numbers are the standard's own for that rate. MIT.

export const FS = 48000;
// the standard's two filters at 48 kHz: [b0, b1, b2, a1, a2]
const SHELF = [1.53512485958697, -2.69169618940638, 1.19839281085285, -1.69065929318241, 0.73248077421585];
const HIGHPASS = [1.0, -2.0, 1.0, -1.99004745483398, 0.99007225036621];

export const db = (v) => (v > 0 ? 20 * Math.log10(v) : -Infinity);
const lufsOf = (power) => (power > 0 ? -0.691 + 10 * Math.log10(power) : -Infinity);

function biquad(x, [b0, b1, b2, a1, a2]) {
  const y = new Float64Array(x.length);
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < x.length; i++) {
    const v = b0 * x[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    x2 = x1; x1 = x[i]; y2 = y1; y1 = v;
    y[i] = v;
  }
  return y;
}
export const kWeighted = (x) => biquad(biquad(x, SHELF), HIGHPASS);

// The K-weighted power of all channels, summed, in steps of `hop` seconds: what every window below is made of.
function steps(channels, hop) {
  const n = Math.round(hop * FS), count = Math.floor(channels[0].length / n), out = new Float64Array(count);
  for (const x of channels) {
    const y = kWeighted(x);
    for (let k = 0; k < count; k++) {
      let e = 0;
      for (let i = k * n; i < (k + 1) * n; i++) e += y[i] * y[i];
      out[k] += e / n;
    }
  }
  return out;
}

// Loudness over time: [{ t (the window's end, s), lufs }], a value every 0.1 s, each over the `window` seconds before it.
export function loudnessCurve(channels, window = 0.4) {
  const p = steps(channels, 0.1), w = Math.round(window / 0.1), out = [];
  let sum = 0;
  for (let k = 0; k < p.length; k++) {
    sum += p[k];
    if (k >= w) sum -= p[k - w];
    if (k >= w - 1) out.push({ t: 0.1 * (k + 1), lufs: lufsOf(Math.max(0, sum) / w) });
  }
  return out;
}

// The integrated loudness, gated: windows of 400 ms every 100, those under -70 LUFS left out, then those more than 10
// under the rest's own loudness.
export function integrated(channels) {
  const p = steps(channels, 0.1), blocks = [];
  for (let k = 3; k < p.length; k++) blocks.push((p[k] + p[k - 1] + p[k - 2] + p[k - 3]) / 4);
  const mean = (list) => list.reduce((a, b) => a + b, 0) / Math.max(1, list.length);
  const loud = blocks.filter((b) => lufsOf(b) > -70);
  if (!loud.length) return -Infinity;
  const gate = lufsOf(mean(loud)) - 10;
  return lufsOf(mean(loud.filter((b) => lufsOf(b) > gate)));
}

export const loudest = (curve) => curve.reduce((a, b) => Math.max(a, b.lufs), -Infinity);

// The peak between the samples: each interpolated at four times the rate by a windowed sinc of 24 taps.
const PHASES = [1, 2, 3].map((k) => {
  const h = [], half = 12;
  for (let i = -half + 1; i <= half; i++) {
    const x = i - k / 4, w = 0.5 + 0.5 * Math.cos((Math.PI * x) / (half + 0.5));
    h.push((Math.sin(Math.PI * x) / (Math.PI * x)) * w);
  }
  return h;
});
export function truePeak(channels) {
  let peak = 0;
  for (const x of channels) {
    for (let i = 0; i < x.length; i++) {
      const a = Math.abs(x[i]);
      if (a > peak) peak = a;
      if (a < 0.5 * peak || i < 12 || i + 12 >= x.length) continue;   // only near what could be the highest
      for (const h of PHASES) {
        let v = 0;
        for (let j = 0; j < h.length; j++) v += h[j] * x[i - 11 + j];
        if (Math.abs(v) > peak) peak = Math.abs(v);
      }
    }
  }
  return peak;
}

// Everything at once: what the tests and the laboratory print.
export function measure(channels) {
  let bad = 0, peak = 0, sum = 0, n = 0;
  for (const x of channels) for (let i = 0; i < x.length; i++) {
    const v = x[i];
    if (!Number.isFinite(v)) bad++;
    else { peak = Math.max(peak, Math.abs(v)); sum += v * v; n++; }
  }
  if (bad) return { bad, peak, rms: NaN, lufs: NaN, momentary: NaN, shortTerm: NaN, truePeak: NaN };
  return {
    bad, peak, rms: Math.sqrt(sum / Math.max(1, n)), lufs: integrated(channels), momentary: loudest(loudnessCurve(channels, 0.4)),
    shortTerm: loudest(loudnessCurve(channels, 3)), truePeak: truePeak(channels),
  };
}

// The hardest step in a sound, against how rough it is about there: the largest second difference in each 64 samples over the
// median of those within a fifth of a second. Noise stays under about 4; a click, a jump in a sound that has none, goes
// far over. { ratio, at (s) }.
export function hardest(channels) {
  let worst = { ratio: 0, at: 0 };
  for (const x of channels) {
    const n = Math.floor(x.length / 64), rough = new Float64Array(n);
    for (let k = 0; k < n; k++) {
      let m = 0;
      for (let i = Math.max(2, 64 * k); i < 64 * (k + 1); i++) m = Math.max(m, Math.abs(x[i] - 2 * x[i - 1] + x[i - 2]));
      rough[k] = m;
    }
    for (let k = 1; k < n; k++) {
      const about = Array.from(rough.subarray(Math.max(1, k - 75), Math.min(n, k + 75))).sort((a, b) => a - b), middle = about[about.length >> 1];
      if (middle > 1e-9 && rough[k] / middle > worst.ratio) worst = { ratio: rough[k] / middle, at: (64 * k) / FS };
    }
  }
  return worst;
}

// What a laptop's loudspeakers give of it: nothing much under 200 Hz (two Butterworth highpasses there, 24 dB an octave; chosen as a
// typical one's fall). A sound that has only weight is not heard on them; its overtones are.
export function laptop(channels) {
  const w = Math.tan((Math.PI * 200) / FS);
  return channels.map((x) => { let y = x; for (const q of [0.5412, 1.3066]) { const n = 1 / (1 + w / q + w * w); y = biquad(y, [n, -2 * n, n, 2 * (w * w - 1) * n, (1 - w / q + w * w) * n]); } return Float32Array.from(y); });
}

// The blows in a sound: where its level, over 25 ms, stands highest, and the next highest at least `apart` s from it: [{ at, db }, ...] in
// the order they come, and how far the level falls between them, dB under the lesser.
export function blows(channels, apart = 0.2) {
  const n = Math.round(0.025 * FS), hop = Math.round(0.005 * FS), e = [];
  for (let i = 0; i + n < channels[0].length; i += hop) { let s = 0; for (const x of channels) for (let k = i; k < i + n; k++) s += x[k] * x[k]; e.push(s / n / channels.length); }
  const top = (ok) => e.reduce((a, v, k) => (ok(k) && (a < 0 || v > e[a]) ? k : a), -1), one = top(() => true), two = top((k) => Math.abs(k - one) * hop / FS >= apart), [a, b] = one < two ? [one, two] : [two, one];
  let least = Infinity;
  for (let k = a; k <= b; k++) least = Math.min(least, e[k]);
  const dbOf = (v) => 10 * Math.log10(Math.max(1e-12, v));
  return { blows: [a, b].map((k) => ({ at: (k * hop + n / 2) / FS, db: dbOf(e[k]) })), apart: ((b - a) * hop) / FS, dip: Math.min(dbOf(e[a]), dbOf(e[b])) - dbOf(least) };
}
