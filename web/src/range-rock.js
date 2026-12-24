// A face of rock, forty-eight metres a side, made once by code: blocks within blocks within blocks, each a plane that lies a little otherwise than its
// neighbours, parted by joints that stand upright and lie along the beds. It repeats without a seam. The Range's shader lays it on every wall from
// the side and on every top from above. No three.js here: the tests read it. MIT.

import { rand3 } from './earth-noise.js';

export const FACE = { side: 512, metres: 48, steepest: 1.6 };

// One lot of blocks: into `out` their height, m, and into `joint` how near a pixel is to a crack. across, up: how many there are each way.
function* blocks(n, across, up, seed, rise, lean, width, dark, bend, out, joint, tint, tone) {
  const r = rand3(seed), M = FACE.metres, cw = M / across, ch = M / up, px = new Float32Array(across * up), py = new Float32Array(across * up), h = new Float32Array(across * up), a = new Float32Array(across * up), b = new Float32Array(across * up), t = new Float32Array(across * up);
  for (let j = 0, k = 0; j < up; j++) for (let i = 0; i < across; i++, k++) {
    px[k] = (i + 0.5 + 0.84 * (r(i, j, 1) - 0.5) + 0.5 * (j % 2)) * cw;
    py[k] = (j + 0.5 + 0.60 * (r(i, j, 2) - 0.5)) * ch;
    h[k] = rise * (2 * r(i, j, 3) - 1);
    a[k] = lean * (2 * r(i, j, 4) - 1);
    b[k] = lean * (2 * r(i, j, 5) - 1);
    t[k] = 2 * r(i, j, 6) - 1;
  }
  const step = M / n, wrap = (d) => d - M * Math.round(d / M);
  for (let y = 0, o = 0; y < n; y++) {
    for (let x = 0; x < n; x++, o++) {
      const u = x * step + bend[0][o] * cw, v = y * step + bend[1][o] * ch, ci = Math.floor(u / cw), cj = Math.floor(v / ch);
      let one = 1e9, two = 1e9, at = 0, ax = 0, ay = 0;
      for (let q = cj - 1; q <= cj + 1; q++) for (let p = ci - 2; p <= ci + 1; p++) {
        const k = ((q + 2 * up) % up) * across + ((p + 2 * across) % across), dx = wrap(u - px[k]), dy = wrap(v - py[k]), ex = Math.abs(dx) / cw, ey = Math.abs(dy) / ch;
        const d = (ex > ey ? ex : ey) * 0.5 + 0.5 * Math.sqrt(ex * ex + ey * ey);   // blocks, not bubbles
        if (d < one) { two = one; one = d; at = k; ax = dx; ay = dy; } else if (d < two) two = d;
      }
      out[o] += h[at] + a[at] * ax + b[at] * ay;
      const near = (1 - Math.min(1, (two - one) / width)) * Math.max(0, Math.min(1, dark + 1.3 * bend[2][o]));   // a joint here, and there only a step
      if (near > joint[o]) joint[o] = near;
      tone[o] += tint * t[at];
    }
    if (y % 24 === 23) yield;
  }
}

function speckle(n, cells, seed, amp, out) {   // value noise that repeats
  const r = rand3(seed), g = new Float32Array(cells * cells);
  for (let j = 0; j < cells; j++) for (let i = 0; i < cells; i++) g[j * cells + i] = 2 * r(i, j, 0) - 1;
  for (let y = 0, o = 0; y < n; y++) {
    const v = (y * cells) / n, j = Math.floor(v), fy = v - j, sy = fy * fy * (3 - 2 * fy), a = (j % cells) * cells, b = ((j + 1) % cells) * cells;
    for (let x = 0; x < n; x++, o++) {
      const u = (x * cells) / n, i = Math.floor(u), fx = u - i, sx = fx * fx * (3 - 2 * fx), i1 = (i + 1) % cells, p = g[a + i] + (g[a + i1] - g[a + i]) * sx, q = g[b + i] + (g[b + i1] - g[b + i]) * sx;
      out[o] += amp * (p + (q - p) * sy);
    }
  }
}

/** The whole of it at once, for whoever can wait. */
export function rockFace(n = FACE.side) { const g = rockFaceBy(n); for (;;) { const { value, done } = g.next(); if (done) return value; } }

/** Four bytes a pixel: how it leans along and up (128 level, FACE.steepest at the ends, by the root), its tone (128 the middle), and how open it lies (0 in a crack). A few milliseconds of the work between one yield and the next. */
export function* rockFaceBy(n = FACE.side) {
  const h = new Float32Array(n * n), joint = new Float32Array(n * n), tone = new Float32Array(n * n), out = new Uint8Array(n * n * 4), step = FACE.metres / n;
  const bend = [0, 1, 2].map((k) => { const f = new Float32Array(n * n); speckle(n, 7, 410 + k, 0.30, f); speckle(n, 19, 420 + k, 0.16, f); speckle(n, 53, 430 + k, 0.09, f); return f; });
  yield;
  yield* blocks(n, 3, 4, 401, 1.5, 0.34, 0.035, 0.45, bend, h, joint, 0.26, tone);
  yield* blocks(n, 8, 10, 402, 0.62, 0.42, 0.050, 0.10, bend, h, joint, 0.20, tone);
  yield* blocks(n, 23, 27, 403, 0.17, 0.42, 0.080, -0.12, bend, h, joint, 0.12, tone);
  speckle(n, 60, 404, 0.055, h);
  speckle(n, 170, 408, 0.022, h);
  yield;
  speckle(n, 21, 405, 0.16, h);
  speckle(n, 160, 406, 0.16, tone);
  yield;
  speckle(n, 40, 409, 0.16, tone);
  speckle(n, 9, 407, 0.20, tone);
  yield;
  const lean = (s) => { const q = Math.min(1, Math.abs(s) / FACE.steepest); return Math.round(127.5 + 127.5 * Math.sign(s) * Math.sqrt(q)); };
  for (let y = 0, o = 0; y < n; y++) for (let x = 0; x < n; x++, o++) {
    const l = y * n + ((x + n - 1) % n), r = y * n + ((x + 1) % n), d = ((y + n - 1) % n) * n + x, u = ((y + 1) % n) * n + x;
    out[4 * o] = lean((h[r] - h[l]) / (2 * step));
    out[4 * o + 1] = lean((h[u] - h[d]) / (2 * step));
    out[4 * o + 2] = Math.round(127.5 + 127.5 * Math.max(-1, Math.min(1, tone[o])));
    out[4 * o + 3] = Math.round(255 * (1 - 0.85 * joint[o]));
  }
  return out;
}
