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
    for (const scene of ['deck', 'entry', 'final', 'approach', 'range', 'gulf', 'aerobatics', 'runway']) {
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

// The sea draws maps of its own before each picture (the solid waves', the small waves' transform, the foam): begun at the Gulf, or gone there before
// anything was made ahead, none of them is drawn before its shader is there, and the water not before they are.
for (const tier of ['low', 'medium']) test(`${tier}: straight to the Gulf, and there before anything is made ahead: nobody waits for the sea's own passes`, { skip: why, timeout: 600000 }, async () => {
  const browser = await chromium.launch({ args: ARGS });
  try {
    const fed = (p) => p.evaluate(() => { const sea = window.orbitSketch.ctx.sea; return [sea.fed, sea.water.level.geometry.drawRange.count > 0, sea.water.passes.length]; });
    const passes = tier === 'low' ? 4 : 5;
    let { p, errors } = await open(browser, `q=${tier}&warm&scene=gulf`);
    await p.waitForFunction(() => window.orbitSketch.state.whole === true);
    assert.ok(await p.evaluate(() => window.drawn()), 'the Gulf is drawn');
    assert.deepEqual(await waits(p), [], 'the first picture, at the Gulf');
    await p.evaluate(() => window.idle(25));
    assert.deepEqual(await waits(p), [], 'and the frames after it');
    assert.deepEqual(await fed(p), [true, true, passes], 'the water has its maps, and is drawn');
    assert.deepEqual(errors, []);
    await p.close();
    ({ p, errors } = await open(browser, `q=${tier}&warm`));
    assert.ok(await p.evaluate(() => window.drawn()), 'the first picture comes');
    await p.evaluate(() => window.orbitSketch.command('scene-gulf'));
    assert.ok(await p.evaluate(() => window.drawn()), 'the Gulf is drawn');
    await p.evaluate(() => window.idle(25));
    assert.deepEqual(await waits(p), [], 'START AT gulf, at once');
    assert.deepEqual(await fed(p), [true, true, passes], 'the water has its maps, and is drawn');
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

// Two pictures of one held frame, drawn in earnest and small: as the page draws it, and with what it leaves out put back.
async function pair(browser, query, there, all) {
  const { p, errors } = await open(browser, `${query}&q=low`, { before: METER });
  await p.evaluate(async (there) => {
    const o = window.orbitSketch, until = (test, by) => { const f = new Function('s', 'k', `return ${test};`); for (let n = 0; !f(o.core.s, o.core.deck || {}) && n < 4e6; n += by) o.core.step(by); };
    Object.defineProperty(o.state, 'debt', { get: () => 0, set: () => {} });   // the flight stands but for what is stepped here
    const steps = new Function('o', 'until', there)(o, until) || 0;
    await window.idle(2);
    for (let i = 0; i < steps; i += 10) { o.core.step(10); await window.idle(1); }   // flown on frame by frame: the page keeps the way it came
    await window.idle(3);
    await window.glMeter.caught();
  }, there);
  const seen = await p.evaluate((all) => {
    const o = window.orbitSketch, gl = o.renderer.getContext(), w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, time = performance.now();
    o.craft.group.traverse((m) => { if (m.isPoints || m.isSprite) m.visible = false; });
    const shot = () => { window.glMeter.run(1, 0); const px = new Uint8Array(w * h * 4); o.renderer.setRenderTarget(null); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px); return px; };
    shot();
    const a = shot(), again = shot(), was = new Function('o', all)(o), b = shot();
    let off = 0, lit = 0, most = 0, self = 0, mean = 0;
    for (let i = 0; i < a.length; i++) { if (i % 4 === 3) continue; if (Math.abs(a[i] - b[i]) > 3) off++; if (a[i] !== again[i]) self++; if (a[i] > 12) lit++; mean += Math.abs(a[i] - b[i]); most = Math.max(most, Math.abs(a[i] - b[i])); }
    return { off: off / (w * h), self: self / (w * h), lit: lit / (w * h), mean: mean / (3 * w * h), most, was, time };
  }, all);
  assert.deepEqual(errors, []);
  await p.close();
  return seen;
}

test('what is left out, or worked out once, is the same picture: the sky behind the Ring\'s walls, the shock sheets square on, the Milky Way\'s curve', { skip: why, timeout: 600000 }, async () => {
  const browser = await chromium.launch({ args: ARGS });
  try {
    for (const [name, query, there, all, hairlines = 0] of [
      // (the sky for once a sheet of magenta: a piece of black night missing would be told by nobody)
      ['on the pad, the sky over the walls\' tops, with the whole far scene drawn', 'at=775', "o.command('approach'); until('s.portRange < 5', 50); o.command('deck'); until('k.phase === 7 && s.auto === 0', 25); o.state.view = 0; Object.assign(o.ctx.input.look, { az: 0, el: -0.3, dist: 60 }); const E = o.earth, m = E.low.clone(); m.fragmentShader = 'void main() { gl_FragColor = vec4(1.0, 0.0, 1.0, 1.0); }'; const sky = new E.lowMesh.constructor(E.lowMesh.geometry, m); sky.frustumCulled = false; sky.renderOrder = 1e6; o.ctx.far.add(sky);",
        "const far = o.ctx.far, draw = o.renderer.render; let n = 0; const add = o.pipeline.render; o.pipeline.render = function (fn, ...a) { return add.call(this, () => { const c = o.ctx.camera, was = [c.near, c.far]; c.near = 1e4; c.far = 1e8; c.updateProjectionMatrix(); draw.call(o.renderer, far, c); [c.near, c.far] = was; fn(); }, ...a); }; return 'drawn';"],
      // (from the chase view the sheets are drawn only where a pass has them strong, over 30 kPa of the air's push (boom-view.js, over), and the
      // crew's climb has 27 at Mach 1: so much is put into the page's readout for these frames. Past the crossing in one go, or the page's
      // own camera falls back from it.)
      ['past Mach 1 in thick air, with every cell of the sheets sent', '', "o.state.view = 0; Object.assign(o.ctx.input.look, { az: 1.2, el: 0.05, dist: 60 }); until('s.mach >= 1', 1); Object.defineProperty(o.core.s, 'qbar', { configurable: true, get: () => 40000, set() {} }); return 300;",
        "const F = o.ctx.boom.fronts, was = F.sheets.map((s) => s.g.drawRange.count).join(' '); F.cells = function (d, g) { const { rings, around } = this, x = g.index.array; let k = 0; for (let r = 0; r < rings - 1; r++) for (let j = 0; j < around - 1; j++) { const a = r * around + j, b = a + 1, c = a + around, e = c + 1; for (const v of [a, c, b, b, c, e]) x[k++] = v; } g.setDrawRange(0, k); g.index.needsUpdate = true; return k; }; return was;"],
      ['over the night side, with the Milky Way put through the camera\'s curve at every pixel', 'at=775', "const c = o.ctx, high = () => { const s = o.core.s, p = [s.siteE, s.siteN, s.siteU + 6371000]; return (p[0] * c.sunSite[0] + p[1] * c.sunSite[1] + p[2] * c.sunSite[2]) / Math.hypot(...p); }; for (let n = 0; high() > -0.45 && n < 400; n++) { o.core.step(400); } o.state.view = 0; Object.assign(c.input.look, { az: 2.4, el: 0, dist: 80 }); return 0;",
        "const m = o.ctx.milky, full = m.userData.full, on = m.visible && m.material !== full; Object.defineProperty(m, 'material', { configurable: true, get: () => full, set: () => {} }); return on ? 'there' : 'none';", 0.04],   // (the edges of its dust lanes, a pixel wide, are smoothed after the curve and not before)
    ]) {
      const r = await pair(browser, query, there, all);
      assert.ok(r.lit > 0.2, `${name}: there is a picture (${r.lit.toFixed(2)})`);
      assert.ok(r.mean < 0.3, `${name}: ${r.mean.toFixed(2)} of 255 apart in the mean`);
      assert.ok(r.off <= 0.0005 + r.self + hairlines, `${name}: ${(100 * r.off).toFixed(3)} % of it is otherwise, by ${r.most} at the most (${(100 * r.self).toFixed(3)} % from one frame to the next); ${r.was}`);
      assert.ok(!/none|Infinity/.test(r.was), `${name}: there is nothing of it there (${r.was})`);
    }
  } finally { await browser.close(); }
});
