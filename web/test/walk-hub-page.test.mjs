// The hub's hall on the built page, in Chromium: off the craft, the wheel is seen through the glass in the hall's floor (the
// sky is drawn there and the picture is not the floor's grey), and looking at a wall nothing of the sky is drawn; at low on
// a phone and at high, without a word of complaint. Build first (tools/build.mjs). Skipped without a built page or without
// Playwright and its Chromium. MIT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const page = process.env.ORBIT_PAGE ? new URL(`file://${process.env.ORBIT_PAGE}`) : new URL('../../build-web/index.html', import.meta.url);
let chromium = null;
try { ({ chromium } = require('playwright')); } catch { /* not installed here */ }
const why = !existsSync(fileURLToPath(page)) ? 'no built page: run tools/build.mjs' : !chromium ? 'Playwright is not installed' : false;
const ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];

test('from the hub\'s hall the wheel is seen through the floor, at low on a phone and at high', { skip: why, timeout: 900000 }, async () => {
  const browser = await chromium.launch({ args: ARGS });
  try {
    for (const [q, size] of [['q=low', { width: 390, height: 664 }], ['q=high', { width: 640, height: 360 }]]) {
      const p = await browser.newPage({ viewport: size }), errors = [];
      p.on('pageerror', (e) => errors.push(e.message));
      p.on('console', (m) => { if (m.type() === 'error' || (m.type() === 'warning' && !/ReadPixels|GPU stall/.test(m.text()))) errors.push(m.text().slice(0, 300)); });
      await p.goto(`${page.href}?res=fixed&${q}&walk`);
      await p.waitForFunction(() => window.orbitSketch || /^Failed/.test((document.querySelector('#status') || {}).textContent || ''), null, { timeout: 240000 });
      assert.equal(await p.evaluate(() => Boolean(window.orbitSketch)), true, await p.evaluate(() => document.querySelector('#status').textContent));
      const r = await p.evaluate(() => {
        const o = window.orbitSketch, v = o.ctx.walk.v, R = 150;
        for (const held of [o.state, v]) Object.defineProperty(held, 'debt', { get: () => 0, set: () => {}, configurable: true });   // the clocks put aside: the eye stays where it is stood
        const frames = (n) => { for (let i = 0; i < n; i++) o.ctx.walk.frame(1 / 30); };
        // the eye stood on the hall's floor at s round it and c along the axis, looking `to` round from spinward and `up`
        const stand = (s, c, to, up) => {
          const th = s / R, r = R - 1.7, at = { ...v.core.o, where: 0, s, c, h: 0, theta: th, upTheta: th, eyeX: r * Math.sin(th), eyeY: c, eyeZ: r * Math.cos(th), feltS: 0, feltC: 0, feltH: -0.29, r, ground: 1, speed: 0 };
          v.prev = at; v.cur = { ...at }; v.lean = null;
          v.look = { heading: (to * Math.PI) / 180, pitch: (up * Math.PI) / 180 };
          frames(3);
        };
        // the picture, small: how far its brightness is spread, and how much of it is the dark of space
        const seen = () => {
          const cv = document.createElement('canvas'); cv.width = 32; cv.height = 18;
          const x = cv.getContext('2d'); o.ctx.walk.frame(0); x.drawImage(o.renderer.domElement, 0, 0, 32, 18);
          const d = x.getImageData(0, 0, 32, 18).data, n = d.length / 4;
          let sum = 0, sq = 0, dark = 0;
          for (let i = 0; i < d.length; i += 4) { const l = (d[i] + d[i + 1] + d[i + 2]) / 3; sum += l; sq += l * l; if (l < 14) dark++; }
          return { spread: Math.sqrt(Math.max(0, sq / n - (sum / n) ** 2)), dark: dark / n };
        };
        const out = { on: v.on, where: Math.round(v.core.o.where) };
        frames(3);
        out.line = document.getElementById('statusline').textContent;
        stand(39.27, 75, 90, -80);   // on the first well's glass, looking down
        out.well = { ...seen(), sky: v.skyWindow };
        stand(20, 22, -90, 5);       // by the hatch, looking back at its wall
        out.wall = { ...seen(), sky: v.skyWindow };
        stand(20, 22, 90, -80);      // and down at the floor there
        out.floor = { ...seen(), sky: v.skyWindow };
        out.exposure = o.renderer.toneMappingExposure;
        return out;
      });
      assert.deepEqual(errors, [], q);
      assert.equal(r.on, true, q);
      assert.equal(r.where, 0, `${q}: the walk begins in the hub`);
      assert.match(r.line, /^WALK · THE HUB/, q);
      assert.deepEqual(r.well.sky, { x0: 0, x1: 1, y0: 0, y1: 1 }, `${q}: on the glass the sky is drawn over the whole picture`);
      assert.ok(r.well.spread > 25, `${q}: through the glass, ${(100 * r.well.dark).toFixed(0)} % of the picture is space and its brightness is spread ${r.well.spread.toFixed(0)}`);
      assert.equal(r.wall.sky, null, `${q}: no sky is drawn for a wall`);
      assert.equal(r.floor.sky, null, `${q}: nor for the floor by the hatch`);
      assert.ok(r.floor.dark < 0.02 && r.floor.spread < r.well.spread / 2, `${q}: the floor by the hatch: ${(100 * r.floor.dark).toFixed(0)} % dark, spread ${r.floor.spread.toFixed(0)} (through the glass ${r.well.spread.toFixed(0)})`);
      console.log(`${q}: through the glass ${(100 * r.well.dark).toFixed(0)} % space, spread ${r.well.spread.toFixed(0)}; the floor ${(100 * r.floor.dark).toFixed(0)} %, ${r.floor.spread.toFixed(0)}`);
      assert.ok(Math.abs(r.exposure - 1.4) < 1e-6, `${q}: the hall's exposure is its own, ${r.exposure}`);
      await p.close();
    }
  } finally {
    await browser.close();
  }
});
