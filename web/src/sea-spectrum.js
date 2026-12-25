// sea-spectrum.js — the small waves' numbers, without a browser: three square tiles of sea, each with a band of wavelengths of its own, from
// under the shortest of the core's solid waves (sea.cpp) down to a hand's breadth. Every wave in a tile fits it a whole number of times, so
// that the tile repeats without a seam; the three are of sizes that never come round together, and lie turned against each other. MIT.
//
// How steep the sea is at each length is the saturated range of a wind sea's: the variance of the slopes is about the same in every
// octave (Phillips 1958), spread about the wind, the shorter the wider. How much, all told, is Cox and Munk's (1954) for a fresh breeze.
// The waves of a tile are drawn from a seed and turned by the dispersion of deep water, w2 = g k, each rounded to go a whole number of
// times into PERIOD, so that the shader's phase never meets a large number.

export const PERIOD = 256;          // s: every small wave is where it was after this
const G = 9.80665;
// size: m a side; long, short: the band, m; turn: rad, how it lies on the Gulf's level; steep: the variance of its slopes for each e-fold of length
export const TILES = [
  { size: 171, long: 29, short: 2.9, turn: 0.37, steep: 0.0068 },
  { size: 39.7, long: 2.9, short: 0.62, turn: -0.81, steep: 0.0072 },
  { size: 7.9, long: 0.62, short: 0.11, turn: 1.93, steep: 0.0066 },
];
export const FINEST = 0.0105;       // the variance of the slopes of all that is shorter still

/** The variance of a tile's slopes, all told. */
export const varianceOf = (t) => t.steep * Math.log(t.long / t.short);

function dice(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/** How the waves spread about the wind: a share for an angle off it, rad, whose integral over the circle is 1. s: how narrowly. */
export function spread(off, s) {
  // the integral of cos^2s(a / 2) over the circle, by the Beta function's recurrence; a twentieth goes every way, for no sea is all one way
  let whole = 2 * Math.PI;
  const n = Math.floor(s), rest = s - n;
  for (let i = 0; i < n; i++) whole *= (rest + i + 0.5) / (rest + i + 1);
  if (rest > 0) { let sum = 0; for (let i = 0; i < 64; i++) sum += Math.cos((((i + 0.5) / 64) * Math.PI) / 2) ** (2 * rest); whole *= sum / 64; }
  return 0.95 * Math.abs(Math.cos(off / 2)) ** (2 * s) / whole + 0.05 / (2 * Math.PI);
}

/**
 * A tile's waves at the start, n by n, four numbers each: h0(k), and the conjugate of h0(-k), metres; the wavenumber of texel (i, j) is
 * signed(i), signed(j) times 2 pi over the size. wind: the way it blows on the Gulf's level, degrees from north, clockwise.
 */
export function spectrum(tile, n, seed, wind = 340) {
  const r = dice(seed), dk = (2 * Math.PI) / tile.size, re = new Float32Array(n * n), im = new Float32Array(n * n), out = new Float32Array(n * n * 4);
  const signed = (i) => (i < n / 2 ? i : i - n), kLow = (2 * Math.PI) / tile.long, kHigh = (2 * Math.PI) / tile.short, a = (wind * Math.PI) / 180, to = Math.atan2(Math.cos(a), Math.sin(a)) - tile.turn;   // in the tile's own ways
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const u = Math.sqrt(-2 * Math.log(1 - r())), v = 2 * Math.PI * r(), kx = signed(i) * dk, ky = signed(j) * dk, k = Math.hypot(kx, ky);   // two throws a wave, wanted or not, so that n alone changes which is which
    if (k < kLow || k >= kHigh || 2 * i === n || 2 * j === n) continue;
    const s = Math.min(7, Math.max(1, 5.2 * (0.7 / k) ** 0.45)), P = (tile.steep / k ** 4) * spread(Math.atan2(ky, kx) - to, s), amp = Math.sqrt((P * dk * dk) / 2) / Math.SQRT2;
    re[j * n + i] = amp * u * Math.cos(v); im[j * n + i] = amp * u * Math.sin(v);
  }
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const p = j * n + i, q = ((n - j) % n) * n + ((n - i) % n);
    out[p * 4] = re[p]; out[p * 4 + 1] = im[p]; out[p * 4 + 2] = re[q]; out[p * 4 + 3] = -im[q];
  }
  return out;
}

/** How fast a wave of a tile turns, rad/s: deep water's, to the nearest that goes whole into PERIOD. */
export const turnsOf = (k) => ((2 * Math.PI) / PERIOD) * Math.round((Math.sqrt(G * k) * PERIOD) / (2 * Math.PI));

/** The slopes and the folding of a tile at a place on it, m, and a time, by the sum itself: for the tests. [east, north, xx, yy] in the tile's ways. */
export function slopeAt(tile, h0, n, x, y, t) {
  const dk = (2 * Math.PI) / tile.size, out = [0, 0, 0, 0], tm = t % PERIOD;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const p = (j * n + i) * 4;
    if (!h0[p] && !h0[p + 1] && !h0[p + 2] && !h0[p + 3]) continue;
    const kx = (i < n / 2 ? i : i - n) * dk, ky = (j < n / 2 ? j : j - n) * dk, k = Math.hypot(kx, ky), w = turnsOf(k) * tm, c = Math.cos(w), s = Math.sin(w);
    // h = h0 e^-iwt + h0*(-k) e^iwt, then e^ikx
    const hr = h0[p] * c + h0[p + 1] * s + h0[p + 2] * c - h0[p + 3] * s, hi = h0[p + 1] * c - h0[p] * s + h0[p + 3] * c + h0[p + 2] * s, a = kx * x + ky * y, ca = Math.cos(a), sa = Math.sin(a), er = hr * ca - hi * sa, ei = hr * sa + hi * ca;
    out[0] -= kx * ei; out[1] -= ky * ei; out[2] += (kx * kx / k) * er; out[3] += (ky * ky / k) * er;
  }
  return out;
}
