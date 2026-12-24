// png.mjs — pictures written and read, 8 bits a channel, node's zlib and nothing else (RFC 2083). Large ones: a row is filtered by whichever
// of the five ways leaves the smallest numbers, which halves the paint's files. MIT.

import { crc32, deflateSync, inflateSync } from 'node:zlib';

const paeth = (a, b, c) => { const p = a + b - c, x = Math.abs(p - a), y = Math.abs(p - b), z = Math.abs(p - c); return x <= y && x <= z ? a : y <= z ? b : c; };

/** width, height, channels (1, 3 or 4), the bytes row by row from the top. */
export function encode(width, height, channels, bytes, level = 8) {
  const stride = width * channels, raw = Buffer.alloc((stride + 1) * height), tries = [0, 1, 2, 3, 4].map(() => new Uint8Array(stride)), zero = new Uint8Array(stride);
  for (let y = 0; y < height; ++y) {
    const row = bytes.subarray(y * stride, (y + 1) * stride), up = y ? bytes.subarray((y - 1) * stride, y * stride) : zero;
    let best = 0, least = Infinity;
    for (let f = 0; f < 5; ++f) {
      const out = tries[f];
      let sum = 0;
      for (let i = 0; i < stride; ++i) {
        const a = i >= channels ? row[i - channels] : 0, b = up[i], c = i >= channels ? up[i - channels] : 0;
        const v = (row[i] - (f === 0 ? 0 : f === 1 ? a : f === 2 ? b : f === 3 ? (a + b) >> 1 : paeth(a, b, c))) & 255;
        out[i] = v;
        sum += v < 128 ? v : 256 - v;
      }
      if (sum < least) { least = sum; best = f; }
    }
    raw[y * (stride + 1)] = best;
    raw.set(tries[best], y * (stride + 1) + 1);
  }
  const chunk = (type, data) => { const h = Buffer.alloc(8), t = Buffer.alloc(4); h.writeUInt32BE(data.length, 0); h.write(type, 4, 'latin1'); t.writeUInt32BE(crc32(data, crc32(h.subarray(4))), 0); return Buffer.concat([h, data, t]); };
  const head = Buffer.alloc(13);
  head.writeUInt32BE(width, 0); head.writeUInt32BE(height, 4); head[8] = 8; head[9] = { 1: 0, 3: 2, 4: 6 }[channels];
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(raw, { level })), chunk('IEND', Buffer.alloc(0))]);
}

/** { width, height, channels, bytes } of a picture encode wrote. */
export function decode(file) {
  if (file.readUInt32BE(0) !== 0x89504e47) throw new Error('not a PNG');
  const width = file.readUInt32BE(16), height = file.readUInt32BE(20), channels = { 0: 1, 2: 3, 6: 4 }[file[25]], data = [];
  if (file[24] !== 8 || !channels) throw new Error('a kind of PNG this does not read');
  for (let at = 8; at < file.length;) { const n = file.readUInt32BE(at); if (file.toString('latin1', at + 4, at + 8) === 'IDAT') data.push(file.subarray(at + 8, at + 8 + n)); at += 12 + n; }
  const raw = inflateSync(Buffer.concat(data)), stride = width * channels, bytes = new Uint8Array(stride * height);
  for (let y = 0; y < height; ++y) {
    const f = raw[y * (stride + 1)], from = y * (stride + 1) + 1, to = y * stride;
    for (let i = 0; i < stride; ++i) {
      const a = i >= channels ? bytes[to + i - channels] : 0, b = y ? bytes[to + i - stride] : 0, c = i >= channels && y ? bytes[to + i - stride - channels] : 0;
      bytes[to + i] = raw[from + i] + (f === 0 ? 0 : f === 1 ? a : f === 2 ? b : f === 3 ? (a + b) >> 1 : paeth(a, b, c));
    }
  }
  return { width, height, channels, bytes };
}
