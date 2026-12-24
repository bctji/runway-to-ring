// The people for any place on the built page (src/folk.js): asked for by one call they are there in that frame, in their colours, with a shadow where the tier has them, the
// craft's hatch open for whoever comes aboard; asked for no more they are gone; and the shader compiler has nothing to say, at the least tier and at one with
// shadows. Build first (tools/build.mjs). Skipped without a built page or without Playwright and its Chromium. MIT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url), page = new URL('../../build-web/index.html', import.meta.url);
let chromium = null;
try { ({ chromium } = require('playwright')); } catch { /* not installed here */ }
const skip = !existsSync(fileURLToPath(page)) ? 'no built page: run tools/build.mjs' : !chromium ? 'Playwright is not installed' : false;
const ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];

for (const tier of ['low', 'medium']) test(`at ${tier}: put, they are there; not put, they are gone`, { skip, timeout: 300000 }, async () => {
  const browser = await chromium.launch({ args: ARGS });
  try {
    const p = await browser.newPage({ viewport: { width: 480, height: 270 } }), errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('console', (m) => { if (m.type() === 'error' || (m.type() === 'warning' && /shader|WebGL: INVALID|THREE/i.test(m.text()))) errors.push(m.text().slice(0, 400)); });
    await p.goto(`${page.href}?res=fixed&q=${tier}&scene=runway&date=2026-11-12T19:00Z`, { timeout: 240000 });
    await p.waitForFunction(() => window.orbitSketch && window.orbitSketch.ctx.folk && window.orbitSketch.ctx.cam, null, { timeout: 240000 });
    const seen = await p.evaluate(async () => {
      const o = window.orbitSketch, c = o.ctx, F = c.folk, gl = o.renderer.getContext();
      Object.defineProperty(o.state, 'debt', { get: () => 0, set: () => {}, configurable: true });
      // the eye still, a few metres before where they will be, so that the picture without them can be held against the one with
      const eye = [-14, 40, 1.9], fx = c.fx, pose = fx.pose.bind(fx);
      fx.pose = (ctx, base, x) => { pose(ctx, base, x); return { eye, target: [-14, 50, 1.1], up: [0, 0, 1], fov: 50 }; };
      let who = null, shine = 0;
      const was = F.update.bind(F);
      F.update = (ctx) => { if (who) { F.put(who); F.hatch(); } was(ctx); };
      // read back as each frame ends: what is drawn is gone by the next
      const over = c.pipeline.render.bind(c.pipeline), look = () => { const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, px = new Uint8Array(w * h * 4); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px); return px; };
      let last = null;
      c.pipeline.render = (...a) => { const r = over(...a); last = look(); return r; };
      const frames = (n) => new Promise((done) => { const f = () => (--n > 0 ? requestAnimationFrame(f) : done()); requestAnimationFrame(f); });
      const drawn = () => { let n = 0; c.near.traverseVisible((m) => { if (m.isMesh && m.name === 'folk') n++; }); return n; };
      await frames(5);
      const empty = last, none = { n: F.all ? F.all.n : 0, drawn: drawn() };
      who = Array.from({ length: 9 }, (_, i) => ({ kind: 'suit', at: [-18 + i, 48 + (i % 3), 0], way: [0, -1, 0], does: 'run', since: 1 + i * 0.3, own: (i * 0.618) % 1, look: 'craft' }));
      who.push({ kind: 'doctor', at: [-14, 46, 0], way: 3.1, does: 'hold', since: 2, own: 0.4, wind: [0, 16, 0] });
      await frames(4);
      const full = last, some = { n: F.all.n, drawn: drawn(), hatch: Boolean(F.way && F.way.visible) };
      // the same without their shadows: what is lighter then lay in one
      for (const { meshes } of F.all.sets.values()) if (meshes[1]) meshes[1].layers.disableAll();
      await frames(3);
      const bare = last;
      let orange = 0, dark = 0;
      for (let k = 0; k < full.length; k += 4) { const [r, g, b] = [full[k], full[k + 1], full[k + 2]]; if (r > 110 && r > 1.6 * g && g > b) orange++; if (bare[k + 1] - g > 14) dark++; }
      who = null;
      await frames(4);
      let off = 0;
      for (let k = 0; k < last.length; k += 4) if (Math.abs(last[k] - empty[k]) + Math.abs(last[k + 1] - empty[k + 1]) > 24) off++;
      return { none, some, orange, dark, gone: { n: F.all.n, drawn: drawn(), hatch: F.way.visible }, off, all: full.length / 4 };
    });
    assert.deepEqual(errors, []);
    assert.deepEqual(seen.none, { n: 0, drawn: 0 });
    assert.equal(seen.some.n, 10);
    // two kinds, whole or not, and the dark at their feet; and as many again for the shadows
    assert.ok(seen.some.drawn >= 3 && seen.some.drawn <= (tier === 'low' ? 5 : 9) && seen.some.hatch, JSON.stringify(seen.some));
    assert.ok(seen.orange > 0.004 * seen.all, `${seen.orange} orange pixels of ${seen.all}`);
    assert.ok(tier === 'low' ? seen.dark < 0.001 * seen.all : seen.dark > 0.004 * seen.all, `${seen.dark} pixels of ${seen.all} in a shadow of theirs`);
    assert.deepEqual(seen.gone, { n: 0, drawn: 0, hatch: false });
    assert.ok(seen.off < 0.01 * seen.all, `${seen.off} pixels still other than before they came`);
  } finally { await browser.close(); }
});
