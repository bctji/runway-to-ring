// The Range on the built page: ?scene=range begins in the mouth of its valley at its own hour, the mountains are drawn there at every tier without a
// word from the shader compiler, what is drawn stands where the core has it, what is left out is only what cannot be seen, the eye is never in the
// ground, and elsewhere there is nothing of it. Build first (tools/build.mjs). Skipped without a built page or without Playwright and its Chromium. MIT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { hourOf } from '../src/hours.js';

const require = createRequire(import.meta.url), page = new URL('../../build-web/index.html', import.meta.url);
let chromium = null;
try { ({ chromium } = require('playwright')); } catch { /* not installed here */ }
const skip = !existsSync(fileURLToPath(page)) ? 'no built page: run tools/build.mjs' : !chromium ? 'Playwright is not installed' : false;
const ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];

async function open(browser, query, size = { width: 480, height: 270 }) {
  const p = await browser.newPage({ viewport: size }), errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error' || (m.type() === 'warning' && /shader|WebGL: INVALID|THREE/i.test(m.text()))) errors.push(m.text().slice(0, 400)); });
  await p.goto(`${page.href}?res=fixed&${query}`, { timeout: 240000 });
  await p.waitForFunction(() => window.orbitSketch && window.orbitSketch.ctx.range && window.orbitSketch.ctx.cam, null, { timeout: 240000 });
  return { p, errors };
}
const frames = (p, n = 3) => p.evaluate(async (k) => { for (let i = 0; i < k; i++) await new Promise((d) => requestAnimationFrame(d)); }, n);

test('?scene=range begins in the mouth of the valley in its afternoon, the mountains there', { skip, timeout: 300000 }, async () => {
  const browser = await chromium.launch({ args: ARGS });
  try {
    for (const q of ['low', 'medium']) {
      const { p, errors } = await open(browser, `q=${q}&scene=range`);
      await frames(p);
      const a = await p.evaluate(() => {
        const o = window.orbitSketch, c = o.ctx, s = o.core.s, eye = c.range.map.of(c.cam), at = c.range.map.of(c.P);
        return { eye, at, alt: s.alt, over: at[2] - c.groundUnder(c.P), count: c.range.view.count, on: c.range.view.on, tas: s.tas, auto: Math.round(s.auto), jd: o.core.sky.jd - s.t / 86400, status: document.getElementById('status').textContent };
      });
      assert.ok(Math.hypot(a.at[0] - 13050, a.at[1] + 13060) < 3000 && a.over > 150 && a.over < 260, JSON.stringify(a));
      assert.ok(a.tas > 190 && a.tas < 210 && a.auto === 0);
      assert.ok(Math.abs(a.jd - hourOf('range')) < 2e-5);
      assert.ok(a.on && a.count.pieces > 30 && a.count.pieces < 700 && a.count.made > 100, JSON.stringify(a.count));   // (39 at low since what the mountains hide is left out)
      assert.doesNotMatch(a.status, /Failed|cannot/);
      // HEIGHT counts from the river under the craft, not from the sea
      await p.waitForFunction(() => /HEIGHT/.test(document.getElementById('readouts').textContent), null, { timeout: 60000 });
      const read = await p.evaluate(() => { const o = window.orbitSketch, c = o.ctx; return { line: document.getElementById('readouts').textContent.match(/HEIGHT\s+(\d+) m/), over: o.core.s.alt - c.groundUnder(c.P), alt: o.core.s.alt }; });
      assert.ok(read.line && Math.abs(Number(read.line[1]) - read.over) < 25 && read.alt - read.over > 150, `HEIGHT ${read.line && read.line[1]} m, ${read.over.toFixed(0)} m over the ground and ${read.alt.toFixed(0)} over the sphere`);
      // the picture: the walls to the left and the right are not sky, and the sky over the valley is
      const px = await p.evaluate(async () => {
        const o = window.orbitSketch, gl = o.renderer.getContext(), w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, out = {};
        await new Promise((d) => requestAnimationFrame(d));
        return new Promise((d) => { const was = o.gpuTime.end.bind(o.gpuTime); o.gpuTime.end = () => { was(); o.gpuTime.end = was; const b = new Uint8Array(4); const at = (x, y) => { gl.readPixels(Math.floor(x * w), Math.floor(y * h), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, b); return Array.from(b.slice(0, 3)); }; for (const [k, x, y] of [['left', 0.04, 0.62], ['right', 0.96, 0.62], ['sky', 0.5, 0.96]]) out[k] = at(x, y); out.floor = Array.from({ length: 24 }, (_, i) => at(0.03 + 0.94 * (i / 23), 0.12 + 0.18 * ((i * 7) % 5) / 4)).sort((p, q) => p[2] - p[0] - q[2] + q[0])[12]; d(out); }; });
      });
      const blue = (c) => c[2] - c[0];
      assert.ok(blue(px.sky) > 25, `the sky is ${px.sky}`);
      assert.ok(blue(px.left) < blue(px.sky) - 20 && blue(px.right) < blue(px.sky) - 20, `the walls are ${px.left} and ${px.right} under a sky of ${px.sky}`);
      assert.ok(blue(px.floor) < 5, `the valley's floor is, in the middle of what is seen of it, ${px.floor}`);
      assert.deepEqual(errors, [], q);
      await p.close();
    }
  } finally { await browser.close(); }
});

test('the relief is the core\'s own ground, the masks hide only what cannot be seen, and another tier draws it afresh', { skip, timeout: 300000 }, async () => {
  const browser = await chromium.launch({ args: ARGS });
  try {
    const { p, errors } = await open(browser, 'q=medium&scene=range');
    await frames(p, 4);
    // the slopes the card has worked out for all of it, against the core's corners sixteen metres to either side
    const like = await p.evaluate(() => {
      const o = window.orbitSketch, V = o.ctx.range.view, L = V.land, N = 256, out = [];
      for (const [x, y] of [[-128, 1376], [6500, 9000], [-7168, -1056], [12000, 4000]]) {
        const i0 = Math.round((x + 32768) / 16) - N / 2, j0 = Math.round((y + 32768) / 16) - N / 2, px = new Uint8Array(N * N * 4), slope = (b) => { const q = b / 127.5 - 1; return q * Math.abs(q) * 5; };
        o.renderer.readRenderTargetPixels(V.relief.target, i0, j0, N, N, px);
        const high = (i, j) => L.tile(i >> 3, j >> 3)[3 * (((j * 4) & 31) * 33 + ((i * 4) & 31))];   // of the net, every fourth corner
        let sa = 0, sb = 0, saa = 0, sbb = 0, sab = 0, n = 0;
        for (let k = 0; k < 900; k++) {
          const i = 2 + (k * 61) % (N - 4), j = 2 + (k * 97) % (N - 4), a = slope(px[4 * (j * N + i)]), b = (high(i0 + i + 1, j0 + j) - high(i0 + i - 1, j0 + j)) / 32;
          sa += a; sb += b; saa += a * a; sbb += b * b; sab += a * b; n++;
        }
        out.push((n * sab - sa * sb) / Math.sqrt((n * saa - sa * sa) * (n * sbb - sb * sb)));
      }
      return out;
    });
    for (const r of like) assert.ok(r > 0.93, `the relief goes with the ground by ${like.map((v) => v.toFixed(3))}`);
    // the same picture with the masks and without
    const holes = await p.evaluate(async () => {
      const o = window.orbitSketch, c = o.ctx, V = c.range.view, gl = o.renderer.getContext(), wait = () => new Promise((d) => requestAnimationFrame(d)), out = [];
      o.state.warp = 0;
      const shot = async () => { for (let i = 0; i < 4; i++) await wait(); return new Promise((d) => { const was = o.gpuTime.end.bind(o.gpuTime); o.gpuTime.end = () => { was(); o.gpuTime.end = was; const b = new Uint8Array(gl.drawingBufferWidth * gl.drawingBufferHeight * 4); gl.readPixels(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight, gl.RGBA, gl.UNSIGNED_BYTE, b); d(b); }; }); };
      const fill = V.fill.bind(V);
      V.fill = (r, e) => fill(r, e, 5000);
      for (const look of [{ from: [7900, 5300, 120, 1], at: [8500, 7000, 520], fov: 65 }, { from: [-2000, -9000, 5200], at: [-1500, 3000, 1800], fov: 60 }, { from: [-5650, -500, 170, 1], at: [-3300, -5500, 1500], fov: 62 }, { from: [21000, -21000, 700], at: [9000, -9000, 900], fov: 50 }]) {
        c.range.look = look;
        const a = await shot();
        V.mask.layers.disableAll(); V.screen.layers.disableAll();
        const b = await shot();
        V.mask.layers.set(2); V.screen.layers.set(0);
        let off = 0;
        for (let k = 0; k < a.length; k += 4) off += Math.abs(a[k] - b[k]) + Math.abs(a[k + 1] - b[k + 1]) + Math.abs(a[k + 2] - b[k + 2]) > 40;
        out.push(off);
      }
      c.range.look = null;
      return out;
    });
    for (const n of holes) assert.ok(n < 12, `with the masks ${holes} pixels are otherwise than without`);
    await p.evaluate(() => { const o = window.orbitSketch; for (let k = 0; k < 8 && o.quality.tier !== 'low'; k++) o.command('quality'); });
    await frames(p, 4);
    assert.deepEqual(await p.evaluate(() => { const v = window.orbitSketch.ctx.range.view; return [v.quality, v.on]; }), ['low', true]);
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

test('the eye is kept out of the ground, however low the craft and however the view is turned', { skip, timeout: 300000 }, async () => {
  const browser = await chromium.launch({ args: ARGS });
  try {
    const { p, errors } = await open(browser, 'q=low&scene=range');
    const least = await p.evaluate(async () => {
      const o = window.orbitSketch, c = o.ctx;
      let low = 1e9;
      for (let k = 0; k < 24; k++) {
        c.input.look.az = k * 0.7;
        c.input.look.el = -0.9 + 0.1 * (k % 9);
        c.input.look.dist = 60 + 40 * (k % 12);
        await new Promise((d) => requestAnimationFrame(d));
        await new Promise((d) => requestAnimationFrame(d));
        low = Math.min(low, c.range.map.of(c.cam)[2] - c.groundUnder(c.cam));
      }
      return low;
    });
    assert.ok(least > 2, `${least.toFixed(2)} m over the ground at the least`);
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

test('over Dallas there is nothing of it', { skip, timeout: 300000 }, async () => {
  const browser = await chromium.launch({ args: ARGS });
  try {
    const { p, errors } = await open(browser, 'q=low&scene=final');
    await frames(p);
    assert.ok(await p.evaluate(() => { const v = window.orbitSketch.ctx.range.view; return !v || !v.on; }));
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});
