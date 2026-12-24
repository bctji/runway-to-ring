// The built page is never seen to stand still for a shader: on a pretended slow compiler (tools/gl-meter.js acts out what
// Windows does with one, where the browser hands every shader to Direct3D's compiler and whoever draws with it too soon waits),
// the first picture, the climb through Mach 1, the start points one after another and the first step on foot are gone through,
// and nobody may have been kept waiting; nor may anything be compiled in flight once all has been made ahead. With it what
// that rests on: the workers made of the page's own script, one shadow map a frame with the craft in it, no shader made twice
// over, and a first frame that never steps back in time. The draws themselves are left out, so it says nothing of how fast a card
// is. Build first (tools/build.mjs). Skipped without a built page or without Playwright and its Chromium. MIT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const page = new URL('../../build-web/index.html', import.meta.url);
const METER = readFileSync(new URL('../../tools/gl-meter.js', import.meta.url), 'utf8');
let chromium = null;
try { ({ chromium } = require('playwright')); } catch { /* not installed here */ }
const why = !existsSync(fileURLToPath(page)) ? 'no built page: run tools/build.mjs' : !chromium ? 'Playwright is not installed' : false;
const ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];

// The compiler acted out: four at a time, a shader of 40 000 characters 0.3 s (about a third of what Direct3D's took for the
// page's larger ones, so that the test is not all waiting; and far longer than a frame).
const SLOW = 'glMeter.slow({ threads: 4, share: 0.3, other: (chars) => 30 + chars / 40 });';

async function open(browser, query, { before = `${METER}\nglMeter.dry = true; glMeter.keep = 20000; ${SLOW}` } = {}) {
  const p = await browser.newPage({ viewport: { width: 640, height: 360 } }), errors = [];
  p.setDefaultTimeout(240000);
  p.on('pageerror', (e) => errors.push(e.message));
  await p.addInitScript({ content: before });
  await p.goto(`${page.href}?${query}&res=fixed`, { timeout: 240000 });
  await p.waitForFunction(() => window.orbitSketch || /^Failed/.test((document.querySelector('#status') || {}).textContent || ''), null, { timeout: 240000 });
  await p.evaluate(() => {
    const next = () => new Promise((done) => requestAnimationFrame(done)), o = window.orbitSketch;
    window.idle = async (n) => { for (let i = 0; i < n; i++) await next(); };
    // frames gone by until the page has its picture; and until all it means to make ahead is made
    window.drawn = async () => { let n = 0; await next(); await next(); while ((o.state.held || o.state.whole === false) && n++ < 6000) await next(); return n < 6000; };
    window.made = async () => { let n = 0; for (let quiet = 0; quiet < 60 && n++ < 9000;) { await next(); quiet = o.warmer.left === 0 && !o.ring.stale ? quiet + 1 : 0; } return n < 9000; };
    // the flight run on, so many of the core's steps a frame, until the test of its readouts holds
    window.fly = async (test, per) => { const f = new Function('s', `return ${test};`); for (let n = 0; n < 5000; n++) { if (f(o.core.s)) return true; o.core.step(per); await next(); } return false; };
  });
  return { p, errors };
}
// Who was kept waiting since the page was opened, and how long, in words
const waits = (p) => p.evaluate(() => window.glMeter.blocked.map((b) => `${b.who || b.name}, ${Math.round(b.ms)} ms, frame ${b.frame}`));

for (const tier of ['low', 'medium']) test(`${tier}: the first picture, the climb and the start points, with a compiler as slow as Windows', and nobody waits for a shader`, { skip: why, timeout: 600000 }, async () => {
  const browser = await chromium.launch({ args: ARGS });
  try {
    const { p, errors } = await open(browser, `q=${tier}&warm`);
    assert.ok(await p.evaluate(() => window.drawn()), 'the first picture comes');
    assert.deepEqual(await waits(p), [], 'the first picture');
    // its maps were painted by workers, from a file:// page
    assert.deepEqual(await p.evaluate(() => { const h = window.orbitSketch.hands; return [h.refused, h.made > 0]; }), [false, true]);
    assert.ok(await p.evaluate(() => window.fly('s.mach > 1.15', 25)), 'Mach 1');
    assert.deepEqual(await waits(p), [], 'the climb through Mach 1');
    assert.ok(await p.evaluate(() => window.made()), 'all is made ahead in the end');
    // from here on the flight makes nothing more: the climb to orbit, the cockpit, the Ring's own eye
    const late = await p.evaluate(async () => {
      const o = window.orbitSketch, m = window.glMeter, from = m.frame, out = o.warmer.leftOut;
      const up = await window.fly('s.alt > 100000', 60);
      for (const view of ['cockpit', 'chase']) { o.state.view = o.ctx.VIEWS.indexOf(view); await window.idle(4); }
      return { up, made: m.log.filter((e) => e.frame > from && e.kind === 'program').map((e) => `${e.name} for ${e.who}`), left: o.warmer.leftOut - out };
    });
    assert.deepEqual(late, { up: true, made: [], left: 0 });
    for (const scene of ['deck', 'entry', 'final', 'approach', 'aerobatics', 'runway']) {
      await p.evaluate((name) => window.orbitSketch.command(`scene-${name}`), scene);
      assert.ok(await p.evaluate(() => window.drawn()), `${scene} is drawn`);
      await p.evaluate(() => window.idle(25));
      assert.deepEqual(await waits(p), [], `START AT ${scene}`);
    }
    // no large shader is compiled twice over because the thing it is for goes from one scene to another, lit otherwise
    const twice = await p.evaluate(() => { const by = new Map(); for (const s of window.glMeter.sources()) { const k = s.vertex + s.fragment; by.set(k, [...(by.get(k) || []), s.who || s.name]); } return [...by].filter(([k, x]) => x.length > 1).map(([k, x]) => ({ characters: k.length, x })); });
    assert.deepEqual(twice.filter((t) => t.characters > 40000), [], `twice, but small: ${JSON.stringify(twice)}`);
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

test('medium: down on the Ring\'s deck, and out on foot, and back: nobody waits for a shader', { skip: why, timeout: 600000 }, async () => {
  const browser = await chromium.launch({ args: ARGS });
  try {
    const { p, errors } = await open(browser, 'q=medium&warm&scene=deck');
    assert.ok(await p.evaluate(() => window.drawn()), 'the deck is drawn');
    assert.deepEqual(await waits(p), [], 'the first picture, on the deck');
    // at once, before the land about the pad has been made; and again with all of it there
    for (const soon of [true, false]) {
      if (!soon) assert.ok(await p.evaluate(() => window.made()), 'all is made ahead in the end');
      const on = await p.evaluate(async () => {
        const w = window.orbitSketch.ctx.walk, on = w.start(3);
        for (let n = 0; n < 3000 && !(w.v.world && w.v.world.near); n++) await window.idle(1);
        await window.idle(40);
        return [on !== false, w.v.on, Boolean(w.v.world.near)];
      });
      assert.deepEqual(on, [true, true, true], 'on foot, with what stands near');
      assert.deepEqual(await waits(p), [], soon ? 'out of the craft at once' : 'out of it again');
      await p.evaluate(async () => { window.orbitSketch.ctx.walk.stop(null); await window.idle(20); });
      assert.deepEqual(await waits(p), [], 'back aboard');
    }
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

test('the Sun\'s shadow map is drawn once a frame, with the craft in it, however many slices the picture has', { skip: why, timeout: 300000 }, async () => {
  const browser = await chromium.launch({ args: ARGS });
  try {
    const { p } = await open(browser, 'q=medium&at=775', { before: `${METER}\nglMeter.dry = true;` });   // the Ring 25 km off, in a slice of its own
    await p.evaluate(() => window.idle(6));
    const seen = await p.evaluate(async () => {
      const o = window.orbitSketch, draw = o.renderer.renderBufferDirect, thrown = [];
      let slices = 0, frames = 0;
      const render = o.renderer.render, whole = o.pipeline.render;
      o.pipeline.render = function (...a) { frames++; return whole.apply(this, a); };
      o.renderer.render = function (scene, camera) { if (scene === o.ctx.near || scene === o.ctx.far || scene.children.includes(o.ring.group)) slices++; return render.call(this, scene, camera); };
      o.renderer.renderBufferDirect = function (camera, scene, geometry, material, object, group) { if (scene === null) thrown.push(object === o.craft.mesh); return draw.call(this, camera, scene, geometry, material, object, group); };
      await window.idle(5);
      o.renderer.render = render;
      o.pipeline.render = whole;
      o.renderer.renderBufferDirect = draw;
      return { frames: frames > 2, several: slices >= 3 * frames, crafts: thrown.filter(Boolean).length / frames };
    });
    assert.deepEqual(seen, { frames: true, several: true, crafts: 1 });
  } finally { await browser.close(); }
});

test('a first frame begun before the page was done does not step back in time: the eye opens on the craft', { skip: why, timeout: 300000 }, async () => {
  const browser = await chromium.launch({ args: ARGS });
  try {
    // the first frame's time from before the page's own clock was started, as Chrome gave it to a page that had been long in the making
    const early = '{ const raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = (f) => raf((t) => f(window.orbitSketch && window.orbitSketch.ctx.cam ? t : t - 9000)); }';
    const { p } = await open(browser, 'q=low', { before: `${METER}\nglMeter.dry = true; ${early}` });
    const far = await p.evaluate(async () => { const o = window.orbitSketch, seen = []; for (let i = 0; i < 4; i++) { await window.idle(1); if (o.ctx.cam) seen.push(Math.hypot(...o.ctx.cam.map((x, k) => x - o.ctx.P[k]))); } return seen; });
    assert.ok(far.length > 0 && Math.max(...far) < 400, `the eye ${far.map((x) => Math.round(x))} m from the craft`);
  } finally { await browser.close(); }
});
