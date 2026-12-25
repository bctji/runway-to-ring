// pictures.mjs — the craft from all sides, painted and in clay, taken in studio.js from the files as they are given away. MIT.

import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { open } from './browser.mjs';

const CLEAN = { gear: 0 }, WORK = { elevon: [0.34, 0.34, -0.2, -0.2], rudder: [0.3, 0.3] }, HOVER = { swivel: Math.PI / 2, jet: 1 };
// front, side and the rest without perspective, 37 m across the picture: a drawing board's views, to measure from
const BOARD = { across: 37, state: CLEAN, ground: null, lamp: [0.45, 1, -0.55] };
const SIDES = [
  { name: 'side', ...BOARD, eye: [-1.2, -0.2, -100], look: [-1.2, -0.2, 0], lamp: [0.3, 0.9, -1] },
  { name: 'front', ...BOARD, eye: [100, 0.6, 0], look: [0, 0.6, 0], across: 24, lamp: [1, 0.9, -0.6] },
  { name: 'back', ...BOARD, eye: [-100, 0.6, 0], look: [0, 0.6, 0], across: 24, lamp: [-1, 0.9, 0.6] },
  { name: 'top', ...BOARD, eye: [-1.2, 100, 0], look: [-1.2, 0, 0], up: [0, 0, -1], lamp: [0.5, 1, -0.9] },
  { name: 'bottom', ...BOARD, eye: [-1.2, -100, 0], look: [-1.2, 0, 0], up: [0, 0, 1], lamp: [0.5, -1, 0.9], room: 1.6 },
];
const ROUND = [
  { name: 'three-quarter-front', eye: [33, 7.5, -24], look: [-1.2, 0, 0], fov: 23 },
  { name: 'three-quarter-back', eye: [-36, 9, 22], look: [-3.6, 0.2, 0], fov: 27, lamp: [-0.5, 1, 0.75] },
  { name: 'low-front', eye: [27, -2.2, 9.5], look: [0.5, 0.8, 0], fov: 28, lamp: [0.7, 0.8, 0.8] },
  { name: 'from-above', eye: [18, 27, -21], look: [-1.8, 0.4, 0], fov: 34, state: CLEAN, ground: null, lamp: [0.2, 1, -0.8] },
];
const CLOSE = [
  { name: 'standing-beside', eye: [13.5, -1.35, -7.5], look: [6.2, -0.1, 0.5], fov: 55, lamp: [0.5, 0.9, -1] },
  { name: 'the-windows', eye: [14.6, 2.6, -4.6], look: [10.4, 1.0, 0], fov: 38, lamp: [0.7, 0.9, -0.7] },
  { name: 'the-tail', eye: [-24.5, 1.4, -8.5], look: [-14.6, 0.5, 0], fov: 40, lamp: [-0.7, 0.9, -0.8] },
  { name: 'the-wheels', eye: [3.4, -2.3, -8.5], look: [-3.2, -1.7, -1.2], fov: 46, lamp: [0.6, 0.45, -1], room: 1.3 },
  { name: 'controls-over', eye: [-29, 6.5, -13], look: [-12.5, 0.7, 0], fov: 38, state: WORK, lamp: [-0.5, 1, -0.7] },
  { name: 'swivelled-to-hover', eye: [-21, 1.2, 19], look: [-6, -0.7, 0], fov: 44, state: HOVER, ground: -6.5, lamp: [-0.3, 0.8, 0.9], glow: { glow_bells: 0.5, glow_lift_jet: 0.5, glow_roll_posts: 0.5 } },
  { name: 'from-the-seat', eye: [10.5, 1.45, 0], look: [14, 0.95, 0], fov: 76, state: { ...CLEAN, aboard: 1 }, ground: null, lamp: [0.5, 1, -0.4] },
];

/** Every picture there is, as [{ folder, shot }]. */
export const SHOTS = [
  ...[...ROUND, ...SIDES, ...CLOSE].map((shot) => ({ folder: 'painted', shot: { file: 'spaceplane.glb', ...shot } })),
  // clay is looked at for its lines: one lamp, low, and a darker room
  ...[...ROUND, ...SIDES].map((shot) => ({ folder: 'clay', shot: { file: 'spaceplane-clay.glb', ...shot, room: 0.42 * (shot.room ?? 1), sunny: 3.4, back: [0.105, 0.112, 0.12] } })),
];

/** Takes them from the files in `from` and writes them under `out`; only: names, to take some. */
export async function pictures(from, out, { width = 2560, height = 1440, only = null, say = () => {} } = {}) {
  const browser = await open('studio.js', { files: from }), done = [];
  try {
    for (const { folder, shot } of SHOTS) {
      if (only && !only.includes(shot.name)) continue;
      const t0 = Date.now(), id = `${folder}-${shot.name}`;
      const r = await browser.page.evaluate((o) => window.shoot(o), { ...shot, name: id, width, height });
      mkdirSync(join(out, folder), { recursive: true });
      const file = join(out, folder, `${shot.name}.jpg`), bytes = browser.took.get(id);
      writeFileSync(file, bytes);
      done.push({ file, bytes: bytes.length, ...r });
      say(`${folder}/${shot.name}: ${r.triangles} triangles, ${((Date.now() - t0) / 1000).toFixed(1)} s, ${(bytes.length / 1e3).toFixed(0)} kB`);
    }
    if (browser.said.length) throw new Error(`the browser complained: ${browser.said.slice(0, 3).join(' | ').slice(0, 1500)}`);
  } finally { await browser.close(); }
  return done;
}
