// bake.mjs — a level's paint, which the page works out in a shader, as pictures: colour (sRGB), normal (the panels' seams, green
// up), shade with roughness and metal (red, green, blue), what glows, and where the entry heats it. MIT.

import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { open } from './browser.mjs';
import { poseBy } from './rig.mjs';
import { write } from './sheets.mjs';

const TILE = 2048;
// The shade is taken with everything open that ever is, so that no well is black when its doors are; the skin's with the craft clean
// What the displays show: one moment of the crew's climb, two minutes up, just past the speed of sound (from a run of the core)
const MOMENT = { t: 112.52, siteE: 8350.4, siteN: -12236.6, qbar: 19662.3, alt: 10879.4, ringRange: 2711274, tas: 325.82, vorb: 632.0, mach: 1.102, vs: 268.9, hdg: 101.42, pitch: 58.18, roll: -13.75, alpha: 2.68, beta: 0.23, g: 1.185, throttle: 1, prop: 27231.6, gear: 0, apo: 14595.5, peri: -6354244, inc: 33.04, ringRate: -6494.1, fdValid: 1, fdPitch: 58.17 };
const POSES = { skin: { gear: 0 }, works: { gear: 0.79, jet: 1 } };

/** What the browser needs of a level: its corners as the sheets have them, sheet by sheet. */
function dataOf(L, S) {
  const { craft, atlas, parts } = L, data = new Map(), n = atlas.corner.length, of = (list, k) => { const o = new Float32Array(k * n); atlas.corner.forEach((i, c) => { for (let j = 0; j < k; ++j) o[k * c + j] = list[k * i + j]; }); return o; };
  const along = new Float32Array(3 * n);
  for (let c = 0; c < n; ++c) for (let j = 0; j < 3; ++j) along[3 * c + j] = atlas.tangent[4 * c + j];
  const same = { position: of(craft.pos, 3), normal: of(craft.nor, 3), uv: of(craft.uv, 2), tone: of(craft.tone, 4), surf: of(craft.surf, 3), mark: of(craft.mark, 2), sheetAt: atlas.uv, along };
  data.set('all-index', atlas.idx);
  for (const sheet of ['skin', 'works']) {
    for (const [k, v] of Object.entries(same)) data.set(`${sheet}-${k}`, v);
    data.set(`${sheet}-index`, Uint32Array.from([...atlas.idx].filter((_, i) => L.sheet(Math.floor(i / 3)) === sheet)));
    const m = poseBy(parts, { ...S.REST, ...POSES[sheet] }), P = new Float32Array(3 * n), N = new Float32Array(3 * n);
    for (let c = 0; c < n; ++c) {
      const i = atlas.corner[c], M = m[S.BONES[craft.bone[i]]];
      for (let r = 0; r < 3; ++r) {
        P[3 * c + r] = M[4 * r] * craft.pos[3 * i] + M[4 * r + 1] * craft.pos[3 * i + 1] + M[4 * r + 2] * craft.pos[3 * i + 2] + M[4 * r + 3];
        N[3 * c + r] = M[4 * r] * craft.nor[3 * i] + M[4 * r + 1] * craft.nor[3 * i + 1] + M[4 * r + 2] * craft.nor[3 * i + 2];
      }
    }
    data.set(`${sheet}-posed`, P);
    data.set(`${sheet}-allposed`, P);
    data.set(`${sheet}-posedup`, N);
  }
  return data;
}

/** Writes a level's pictures into <out>/<level.paint>; says what each came to. */
export async function bake(L, S, { detail, paint, sizes }, out, { ways = 128, say = () => {}, name = null } = {}) {
  const folder = join(out, paint), browser = await open('baker.js', { data: dataOf(L, S), set: name ? { CRAFT_NAME: name } : null }), sheets = [];
  mkdirSync(folder, { recursive: true });
  try {
    for (const sheet of ['skin', 'works']) {
      const size = sizes[sheet], shadeSize = Math.min(2048, size), t0 = Date.now();
      const pictures = [{ name: 'colour', out: 0, how: 0 }, { name: 'matter', out: 1, how: 1 }, { name: 'normal', out: 2, how: 2 }, ...(sheet === 'works' ? [{ name: 'glow', out: 3, how: 0 }] : [])];
      await browser.page.evaluate((o) => window.shade(o), { sheet, size: shadeSize, ways });
      const t1 = Date.now();
      await browser.page.evaluate((o) => window.paint(o), { detail, sheet, size, pictures });
      say(`${sheet} of ${L.craft.idx.length / 3} triangles: shaded in ${((t1 - t0) / 1000).toFixed(0)} s, painted in ${((Date.now() - t1) / 1000).toFixed(0)} s`);
      const across = Math.ceil(size / TILE), tiles = (name) => Array.from({ length: across * across }, (_, k) => { const id = `${sheet}-${name}-${k % across}-${Math.floor(k / across)}`, t = browser.took.get(id); browser.took.delete(id); return t; });
      for (const p of pictures) {
        const matter = p.name === 'matter';
        sheets.push({ file: join(folder, `${sheet}-${matter ? 'shade-rough-metal' : p.name}.png`), size, tile: TILE, tiles: tiles(p.name), ...(matter ? { shade: browser.took.get(`${sheet}-shade`), shadeSize } : {}) });
      }
    }
    await browser.page.evaluate((m) => window.displays(m), MOMENT);
    writeFileSync(join(folder, 'screens.png'), browser.took.get('screens'));
    if (browser.said.length) throw new Error(`the browser complained: ${browser.said.slice(0, 3).join(' | ').slice(0, 1500)}`);
  } finally { await browser.close(); }
  return write(sheets);
}
