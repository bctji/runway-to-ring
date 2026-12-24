// sheets.mjs — a baked sheet's tiles put together, the gaps between its charts filled with what is beside them, so that no seam
// shows where a picture is looked at from far off or at a slant; and written. Runs as a worker, one sheet's picture each. MIT.

import { writeFileSync } from 'node:fs';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { fileURLToPath } from 'node:url';
import { encode } from './png.mjs';

/** Every texel no chart covers takes the colour of the nearest cover there is, coarser the further off: rgb and cover (0 or 1), changed in place. */
export function fill(rgb, cover, size) {
  const levels = [{ rgb, cover, size }];
  for (let n = size; n > 1; n >>= 1) {
    const { rgb: a, cover: c } = levels[levels.length - 1], m = n >> 1, b = new Uint8Array(3 * m * m), d = new Uint8Array(m * m);
    for (let y = 0; y < m; ++y) for (let x = 0; x < m; ++x) {
      const i = 2 * y * n + 2 * x, k = [i, i + 1, i + n, i + n + 1], o = y * m + x;
      let s = 0, r = 0, g = 0, u = 0;
      for (const j of k) if (c[j]) { ++s; r += a[3 * j]; g += a[3 * j + 1]; u += a[3 * j + 2]; }
      if (s) { d[o] = 1; b[3 * o] = r / s; b[3 * o + 1] = g / s; b[3 * o + 2] = u / s; }
    }
    levels.push({ rgb: b, cover: d, size: m });
  }
  for (let l = levels.length - 2; l >= 0; --l) {
    const { rgb: a, cover: c, size: n } = levels[l], up = levels[l + 1], m = up.size;
    for (let y = 0; y < n; ++y) for (let x = 0; x < n; ++x) { const i = y * n + x; if (!c[i]) { const o = (y >> 1) * m + (x >> 1); a[3 * i] = up.rgb[3 * o]; a[3 * i + 1] = up.rgb[3 * o + 1]; a[3 * i + 2] = up.rgb[3 * o + 2]; } }
  }
}

function make({ file, size, tile, tiles, shade, shadeSize }) {
  const rgb = new Uint8Array(3 * size * size), cover = new Uint8Array(size * size), across = Math.ceil(size / tile);
  let covered = 0;
  for (let ty = 0; ty < across; ++ty) for (let tx = 0; tx < across; ++tx) {
    const t = tiles[ty * across + tx], w = Math.min(tile, size);   // drawn with its top row last
    for (let y = 0; y < w; ++y) {
      const Y = ty * tile + y, from = tile - 1 - y;
      if (Y >= size) break;
      for (let x = 0; x < w; ++x) { const X = tx * tile + x, i = 4 * (from * tile + x), o = Y * size + X; if (t[i + 3] > 0) { cover[o] = 1; ++covered; rgb[3 * o] = t[i]; rgb[3 * o + 1] = t[i + 1]; rgb[3 * o + 2] = t[i + 2]; } }
    }
  }
  if (shade) {   // into the red, where the glTF has it; it is coarser than the paint, and read between its texels
    const c = new Uint8Array(shadeSize * shadeSize), s = new Uint8Array(3 * shadeSize * shadeSize), k = shadeSize / size;
    for (let i = 0; i < c.length; ++i) { c[i] = shade[4 * i + 3] > 0 ? 1 : 0; s[3 * i] = shade[4 * i]; }
    fill(s, c, shadeSize);
    const at = (x, y) => s[3 * (Math.min(shadeSize - 1, Math.max(0, y)) * shadeSize + Math.min(shadeSize - 1, Math.max(0, x)))];
    for (let y = 0; y < size; ++y) for (let x = 0; x < size; ++x) {
      const o = y * size + x;
      if (!cover[o]) continue;
      const u = (x + 0.5) * k - 0.5, v = (y + 0.5) * k - 0.5, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j;
      rgb[3 * o] = Math.round((at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b);
    }
  }
  fill(rgb, cover, size);
  const bytes = encode(size, size, 3, rgb);
  writeFileSync(file, bytes);
  return { file, bytes: bytes.length, covered: covered / (size * size) };
}

if (!isMainThread && workerData?.sheet) parentPort.postMessage(make(workerData.sheet));

/** The sheets written, so many at a time. */
export async function write(sheets, most = 3) {
  const out = [], left = [...sheets];
  await Promise.all(Array.from({ length: most }, async () => {
    while (left.length) {
      const sheet = left.shift();
      out.push(await new Promise((yes, no) => { const w = new Worker(fileURLToPath(import.meta.url), { workerData: { sheet } }); w.once('message', yes); w.once('error', no); }));
    }
  }));
  return out;
}
