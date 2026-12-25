// The open Ring in the built page, in Chromium: drawn when the core says so and only then; the roofed one drawn again,
// part for part, when it says otherwise; and seen from over it, a green and blue land by day that is dark but not black
// by night, with its shadow where the Sun's straight line says, and no pixel anywhere that is not a number. Build first (tools/build.mjs). Skipped without a built
// page or without Playwright and its Chromium. MIT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { DECK_S0, DECK_S1, ROUND, placeAt } from '../src/ring-land.js';
import { wallCells } from '../src/ring-wall-plan.js';
import { gardens } from '../src/ring-garden-plan.js';
import { STRIDE, plant } from '../src/ring-wood.js';
import { sunOver } from '../src/ring-sun.js';

const require = createRequire(import.meta.url);
const page = new URL('../../build-web/index.html', import.meta.url);
let chromium = null;
try { ({ chromium } = require('playwright')); } catch { /* not installed here */ }
const why = !existsSync(fileURLToPath(page)) ? 'no built page: run tools/build.mjs' : !chromium ? 'Playwright is not installed' : false;
const ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];

// The page at a tier in a world, the flight standing still, 25 km from the Ring; errors: what it or its shaders complained of.
async function open(browser, query) {
  const p = await browser.newPage({ viewport: { width: 320, height: 180 } }), errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 600)); });
  await p.goto(`${page.href}?at=775&res=fixed&${query}&world=roofed`);
  await p.waitForFunction(() => window.orbitSketch || /^Failed/.test((document.querySelector('#status') || {}).textContent || ''), null, { timeout: 240000 });
  await p.evaluate(async () => {
    const o = window.orbitSketch;
    if (!o) throw new Error(document.querySelector('#status').textContent);
    Object.defineProperty(o.state, 'debt', { get: () => 0, set: () => {}, configurable: true });
    window.frames_ = async (n) => { for (let i = 0; i < n; i++) await new Promise((r) => requestAnimationFrame(() => r())); };
    // what the Ring draws: each mesh's name or material, its triangles or points, sorted
    window.parts = () => {
      const out = [];
      o.ring.body.parent.parent.traverse((m) => { if (m.isMesh || m.isPoints) { const g = m.geometry; out.push(`${m.name || m.material.type} ${g.index ? g.index.count : g.attributes.position.count} ${m.isInstancedMesh ? m.count : 1}`); } });
      return out.sort();
    };
    await window.frames_(2);
  });
  return { p, errors };
}

test('the open world is drawn when the core says so; back in the roofed one the Ring is what it was, part for part', { skip: why, timeout: 600000 }, async () => {
  const browser = await chromium.launch({ args: ARGS });
  try {
    const { p, errors } = await open(browser, 'q=low');
    const r = await p.evaluate(async () => {
      const o = window.orbitSketch, has = (x) => window.parts().some((n) => n.startsWith(x));
      const first = { open: o.core.ringAir.open, land: has('open.'), parts: window.parts() };
      o.command('world');
      await window.frames_(3);
      const second = { open: o.core.ringAir.open, land: has('open.ground') && has('open.walls') && has('open.lamps'), marks: has('deck.floor') && has('deck.lamps') };
      // what the open world's own parts need painted is asked of the hands by name, and what was asked for is on them: a surface
      // that is built from and not asked for comes back bare, and nothing says so
      second.gardens = has('open.gardens');
      second.painted = o.ring.work().filter((w) => w[0] === 'ringPaint').map((w) => w[1]);
      second.paint = o.ring.materials.filter((m) => m.isMeshStandardMaterial && m.map && m.roughnessMap).length;
      o.command('world');
      await window.frames_(3);
      return { first, second, third: { open: o.core.ringAir.open, land: has('open.'), parts: window.parts() } };
    });
    assert.deepEqual([r.first.open, r.first.land], [0, false], 'the roofed world to begin with, and no open land');
    assert.deepEqual([r.second.open, r.second.land, r.second.marks], [1, true, true], 'the open one, its ground, walls and lamps, and the flight deck in it');
    assert.ok(r.second.gardens, 'the gardens behind the houses are one of its parts');
    assert.deepEqual(r.second.painted, ['hubOpen', 'radOpen', 'cells'], 'the hub, the radiators and the arrays of the open world are painted by the hands');
    assert.equal(r.second.paint, r.second.painted.length, 'and each of them has its paint on it');
    assert.deepEqual([r.third.open, r.third.land], [0, false], 'and the roofed one again');
    assert.deepEqual(r.third.parts, r.first.parts, 'drawn as it was');
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

test('from over it the land is green, its lakes blue, its night dark but not black, and its shade where the Sun\'s line is cut', { skip: why, timeout: 600000 }, async () => {
  const browser = await chromium.launch({ args: ARGS });
  try {
    // a lake's middle; and grass with nothing else for 30 m about it, at one s on both sides of the band
    const lake = [7400, 60], grass = (s, c) => [-30, 0, 30].every((x) => [-30, 0, 30].every((y) => ['meadow', 'park'].includes(placeAt(s + x, c + y).kind)));
    let S = 0;
    while (S < ROUND && !(grass(S, 330) && grass(S, -330))) S += 20;
    assert.ok(S < ROUND, 'grass on both sides somewhere');
    // the three largest gardens that have open grass beyond their far hedge, and a place 6 m out on it; with no tree near either,
    // for a crown beside a garden hangs over it, and a crown is not a lawn
    const beyond = (g) => [g.s - Math.sin(g.a) * g.back * (g.d / 2 + 6), g.c + Math.cos(g.a) * g.back * (g.d / 2 + 6)];
    const open_ = (s, c) => [-4, 0, 4].every((x) => [-4, 0, 4].every((y) => ['meadow', 'park'].includes(placeAt(s + x, c + y).kind)));
    const wood = plant(), bare = (s, c) => { for (let i = 0; i < wood.count; i++) if (Math.hypot(wood.data[i * STRIDE] - s, wood.data[i * STRIDE + 1] - c) < 14) return false; return true; };
    const plots = gardens().filter((g) => g.d >= 12 && g.l >= 12 && open_(...beyond(g)) && bare(g.s, g.c) && bare(...beyond(g))).sort((a, b) => b.l * b.d - a.l * a.d).slice(0, 3).map((g) => [g, beyond(g)]);
    assert.equal(plots.length, 3, 'gardens with grass beyond them');
    for (const tier of ['low', 'medium']) {
      const { p, errors } = await open(browser, `q=${tier}&world=open`);
      const look = (s, c, sunUp, high = 260) => p.evaluate(async ({ s, c, sunUp, high }) => {
        const o = window.orbitSketch, R = 5000, a = s / R, V3 = o.ctx.camera.position.constructor;
        const sun = () => { const q = o.core.s, S = [q.sunE, q.sunN, q.sunU], x = [q.ringRefE, q.ringRefN, q.ringRefU], y = [q.ringAxE, q.ringAxN, q.ringAxU], z = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]], d = (u, v) => u[0] * v[0] + u[1] * v[1] + u[2] * v[2]; return [d(S, x), d(S, y), d(S, z)]; };
        // the core on until the Sun stands where asked over the place (the cosine to straight up)
        const up = () => { const d = sun(); return -(d[0] * Math.sin(a) + d[2] * Math.cos(a)); };
        for (let i = 0; i < 200 && Math.abs(up() - sunUp) > 0.03; i++) o.core.step(20);
        if (!window.eye) {
          const was = o.ring.update.bind(o.ring), earth = o.earth.update.bind(o.earth);
          o.ring.update = (rel, y, x, ...rest) => {
            const z = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]];
            window.world = (q) => [0, 1, 2].map((i) => x[i] * q[0] + y[i] * q[1] + z[i] * q[2]);
            const e = window.world(window.eye.at);
            for (let i = 0; i < 3; i++) rel[i] = -e[i];
            was(rel, y, x, ...rest);
          };
          o.earth.update = (camera, ...rest) => { camera.up.set(...window.world([0, 1, 0])); camera.lookAt(new V3(...window.world(window.eye.down))); camera.updateMatrixWorld(); o.craft.group.visible = false; earth(camera, ...rest); };
        }
        const r = R - high;   // the eye 260 m up, or as asked, looking straight down
        window.eye = { at: [r * Math.sin(a), c, r * Math.cos(a)], down: [Math.sin(a), 0, Math.cos(a)] };
        await window.frames_(3);
        const gl = o.renderer.getContext(), w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, px = new Uint8Array(w * h * 4);
        const keep = new Promise((done) => { const render = o.pipeline.render.bind(o.pipeline); o.pipeline.render = (d) => { render(d); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px); o.pipeline.render = render; done(); }; });
        await keep;
        let m = [0, 0, 0], n = 0;   // the mean of the middle eighth: 37 m across from 260 m
        for (let j = Math.floor(h * 0.44); j < h * 0.56; j++) for (let i = Math.floor(w * 0.44); i < w * 0.56; i++) { for (let k = 0; k < 3; k++) m[k] += px[(j * w + i) * 4 + k]; n++; }
        return { rgb: m.map((v) => v / n), sun: sun() };
      }, { s, c, sunUp, high });
      const water = await look(...lake, 0.85), field = await look(S, 330, 0.85), night = await look(S, 330, -0.8), wnight = await look(...lake, -0.8);
      const [r, g, b] = water.rgb, [R, G, B] = field.rgb;
      assert.ok(b > r + 15 && b >= g, `${tier}: the lake by day ${water.rgb.map((v) => v.toFixed(0))}`);
      assert.ok(G > R + 5 && G > B + 25, `${tier}: a green field by day ${field.rgb.map((v) => v.toFixed(0))}`);
      const sum = (v) => v.rgb[0] + v.rgb[1] + v.rgb[2];
      assert.ok(sum(night) < 0.6 * sum(field) && sum(night) > 15, `${tier}: by night ${night.rgb.map((v) => v.toFixed(0))}, by day ${field.rgb.map((v) => v.toFixed(0))}`);
      assert.ok(sum(wnight) < sum(water), `${tier}: the lake darker by night`);
      // the Sun as high over both sides: the grass under the wall it comes in over is in that wall's shade, the other not
      const side = Math.sign(field.sun[1]), at = (c) => { const a = S / 5000; return sunOver([5000 * Math.sin(a), c, 5000 * Math.cos(a)], field.sun); };
      assert.ok(at(side * 330) < 0.01 && at(-side * 330) > 0.99, `by the straight line, ${at(side * 330)} and ${at(-side * 330)}`);
      const shade = await look(S, side * 330, 0.42), sunlit = await look(S, -side * 330, 0.42);
      assert.ok(sum(shade) < 0.75 * sum(sunlit), `${tier}: under the Sun's wall ${shade.rgb.map((v) => v.toFixed(0))}, across from it ${sunlit.rgb.map((v) => v.toFixed(0))}`);
      // By night a garden takes the night as the land about it does: seen from 40 m over its middle (6 m of it) and over the grass
      // 6 m beyond its far hedge, the two differ by under a quarter of the grass's own light, taking the three colours together
      // (a plot is nearer its house's lamp than the grass is, and keeps its beds as lighter and darker).
      for (const [g, out] of plots) {
        const plot = await look(g.s, g.c, -0.8, 40), land = await look(...out, -0.8, 40);
        const apart = plot.rgb.reduce((t, v, k) => t + Math.abs(v - land.rgb[k]), 0) / sum(land);
        assert.ok(apart < 0.25, `${tier}: a garden by night ${plot.rgb.map((v) => v.toFixed(0))}, the grass beyond its hedge ${land.rgb.map((v) => v.toFixed(0))}: ${apart.toFixed(2)} apart`);
      }
      assert.deepEqual(errors, []);
      await p.close();
    }
  } finally { await browser.close(); }
});

test('a tree is still a tree to an eye that comes right up to it: leaves and boughs before it, and the land seen between them', { skip: why, timeout: 600000 }, async () => {
  // an oak ten metres tall or so, in a meadow, with no other tree within 14 m of it
  const wood = plant(), T = (i) => ({ s: wood.data[i * STRIDE], c: wood.data[i * STRIDE + 1], tall: wood.data[i * STRIDE + 3], kind: wood.data[i * STRIDE + 4] });
  let oak = null;
  for (let i = 0; i < wood.count && !oak; i++) {
    const t = T(i);
    if (t.kind !== 0 || t.tall < 9 || t.s < 3000 || t.s > 9000 || !['meadow', 'park'].includes(placeAt(t.s, t.c).kind)) continue;
    let lone = true;
    for (let j = Math.max(0, i - 400); j < Math.min(wood.count, i + 400) && lone; j++) if (j !== i && Math.hypot(T(j).s - t.s, T(j).c - t.c) < 14) lone = false;
    if (lone) oak = t;
  }
  assert.ok(oak, 'an oak standing by itself');
  const browser = await chromium.launch({ args: ARGS });
  try {
    const { p, errors } = await open(browser, 'q=low&world=open');
    // how much of the middle of the picture the trees take, from a person's height off metres from the oak's foot, looking into its crown
    const share = (off) => p.evaluate(async ({ oak, off }) => {
      const o = window.orbitSketch, R = 5000, V3 = o.ctx.camera.position.constructor, P = (s, c, h) => [(R - h) * Math.sin(s / R), c, (R - h) * Math.cos(s / R)];
      const sunUp = () => { const q = o.core.s, S = [q.sunE, q.sunN, q.sunU], x = [q.ringRefE, q.ringRefN, q.ringRefU], y = [q.ringAxE, q.ringAxN, q.ringAxU], z = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]], d = (u, v) => u[0] * v[0] + u[1] * v[1] + u[2] * v[2]; return -(d(S, x) * Math.sin(oak.s / R) + d(S, z) * Math.cos(oak.s / R)); };
      for (let i = 0; i < 200 && sunUp() < 0.6; i++) o.core.step(20);
      if (!window.eye) {
        const was = o.ring.update.bind(o.ring), earth = o.earth.update.bind(o.earth);
        o.ring.update = (rel, y, x, ...rest) => {
          const z = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]];
          window.world = (q) => [0, 1, 2].map((i) => x[i] * q[0] + y[i] * q[1] + z[i] * q[2]);
          const e = window.world(window.eye.at);
          for (let i = 0; i < 3; i++) rel[i] = -e[i];
          was(rel, y, x, ...rest);
        };
        o.earth.update = (camera, ...rest) => { const e = window.eye; camera.up.set(...window.world(e.up)); camera.lookAt(new V3(...window.world([0, 1, 2].map((i) => e.to[i] - e.at[i])))); camera.updateMatrixWorld(); o.craft.group.visible = false; earth(camera, ...rest); };
      }
      window.eye = { at: P(oak.s - off, oak.c - 0.3 * off, 1.7), to: P(oak.s, oak.c, 0.55 * oak.tall), up: [-Math.sin(oak.s / R), 0, -Math.cos(oak.s / R)] };
      const gl = o.renderer.getContext(), w = gl.drawingBufferWidth, h = gl.drawingBufferHeight;
      const picture = async () => {
        await window.frames_(3);
        const px = new Uint8Array(w * h * 4);
        await new Promise((done) => { const render = o.pipeline.render.bind(o.pipeline); o.pipeline.render = (d) => { render(d); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px); o.pipeline.render = render; done(); }; });
        return px;
      };
      const trees = [o.ring.open.trees.mesh, o.ring.open.trees.shade], with_ = await picture();
      for (const m of trees) m.layers.set(7);            // out of every camera's sight, whatever their own bookkeeping says of them
      const without = await picture();
      for (const m of trees) m.layers.set(0);
      let n = 0, on = 0;
      for (let j = Math.floor(h * 0.25); j < h * 0.75; j++) for (let i = Math.floor(w * 0.25); i < w * 0.75; i++, n++) { const k = (j * w + i) * 4; if (Math.abs(with_[k] - without[k]) + Math.abs(with_[k + 1] - without[k + 1]) + Math.abs(with_[k + 2] - without[k + 2]) > 24) on++; }
      return on / n;
    }, { oak, off });
    const far = await share(16), near = await share(7), under = await share(3);
    assert.ok(far > 0.2, `from 16 m the oak takes ${far.toFixed(2)} of the middle of the picture`);
    assert.ok(near > 0.45 && near < 0.97, `from 7 m, ${near.toFixed(2)}: a crown, with a little of the land through it`);
    assert.ok(under > 0.3 && under < 0.9, `from 3 m, ${under.toFixed(2)}: leaves and boughs, and the land between them`);
    assert.deepEqual(errors, []);
    await p.close();
  } finally { await browser.close(); }
});

test('no dark shows between a bare stretch of wall and the cornice it stands on', { skip: why, timeout: 600000 }, async () => {
  const bare = [-1, 1].map((side) => wallCells()[side].filter((c) => c.depth === 0 && (c.s1 < DECK_S0 || c.s0 > DECK_S1)).sort((a, b) => (b.s1 - b.s0) - (a.s1 - a.s0))[0]);
  assert.ok(bare.every((c) => c.s1 - c.s0 > 150), 'a long stretch with no block before it on either wall');
  const browser = await chromium.launch({ args: ARGS });
  try {
    const { p, errors } = await open(browser, 'q=low&world=open');
    for (const c of bare) {
      const seen = await p.evaluate(async ({ s, side }) => {
        const o = window.orbitSketch, V3 = o.ctx.camera.position.constructor, R = 5000, P = (s, c, h) => [(R - h) * Math.sin(s / R), c, (R - h) * Math.cos(s / R)];
        const eye = { at: P(s, side * 446, 51), to: P(s, side * 470, 50) };   // level with the top of the cornice, 24 m from it, square on
        if (!window.lookAt_) {
          let world = null;
          const was = o.ring.update.bind(o.ring), earth = o.earth.update.bind(o.earth);
          o.ring.update = (rel, y, x, ...rest) => {
            const z = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]];
            world = (q) => [0, 1, 2].map((i) => x[i] * q[0] + y[i] * q[1] + z[i] * q[2]);
            const e = world(window.lookAt_.at);
            for (let i = 0; i < 3; i++) rel[i] = -e[i];
            was(rel, y, x, ...rest);
          };
          o.earth.update = (camera, ...rest) => {
            const l = window.lookAt_, r = Math.hypot(l.at[0], l.at[2]);
            camera.up.set(...world([-l.at[0] / r, 0, -l.at[2] / r]));
            camera.lookAt(new V3(...world([0, 1, 2].map((i) => l.to[i] - l.at[i]))));
            camera.updateMatrixWorld();
            o.craft.group.visible = false;
            earth(camera, ...rest);
          };
        }
        window.lookAt_ = eye;
        // by day there: the core on until the Sun stands well over the place
        const up = () => { const q = o.ring.sunLocal, a = s / R; return -(q.x * Math.sin(a) + q.z * Math.cos(a)); };
        for (let i = 0; i < 60 && up() < 0.7; i++) { o.core.step(150); await window.frames_(1); }
        await window.frames_(3);
        const gl = o.renderer.getContext(), w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, px = new Uint8Array(w * h * 4);
        await new Promise((done) => { const render = o.pipeline.render.bind(o.pipeline); o.pipeline.render = (d) => { render(d); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px); o.pipeline.render = render; done(); }; });
        // the pale band the cornice makes with the wall's foot over it: 1.5 m each way of where they meet
        const half = Math.round((1.5 / 24 / Math.tan((o.ctx.camera.fov * Math.PI) / 360)) * (h / 2));
        let least = 999, sum = 0, n = 0;
        for (let j = Math.floor(h / 2) - half; j < h / 2 + half; j++) for (let i = 0; i < w; i++) { const k = (j * w + i) * 4, v = px[k] + px[k + 1] + px[k + 2]; least = Math.min(least, v); sum += v; n++; }
        return { least, mean: sum / n, up: up(), rows: 2 * half };
      }, { s: (c.s0 + c.s1) / 2, side: c.side });
      assert.ok(seen.up > 0.6 && seen.rows > 4, JSON.stringify(seen));
      assert.ok(seen.least > 0.4 * seen.mean, `at s ${((c.s0 + c.s1) / 2).toFixed(0)}, side ${c.side}: the darkest of the band ${seen.least}, its mean ${seen.mean.toFixed(0)}`);
    }
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

test('every pixel is a number, from the valley all the way round the wheel, by day and by night', { skip: why, timeout: 600000 }, async () => {
  const browser = await chromium.launch({ args: ARGS });
  try {
    const { p, errors } = await open(browser, 'q=medium&world=open');
    const bad = await p.evaluate(async () => {
      const o = window.orbitSketch, V3 = o.ctx.camera.position.constructor, R = 5000, out = [];
      const P = (s, c, h) => [(R - h) * Math.sin(s / R), c, (R - h) * Math.cos(s / R)];
      let eye = null, world = null;
      const was = o.ring.update.bind(o.ring), earth = o.earth.update.bind(o.earth);
      o.ring.update = (rel, y, x, ...rest) => {
        const z = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]];
        world = (q) => [0, 1, 2].map((i) => x[i] * q[0] + y[i] * q[1] + z[i] * q[2]);
        const e = world(eye.at);
        for (let i = 0; i < 3; i++) rel[i] = -e[i];
        was(rel, y, x, ...rest);
      };
      o.earth.update = (camera, ...rest) => {
        const l = Math.hypot(eye.at[0], eye.at[2]);
        camera.up.set(...world([-eye.at[0] / l, 0, -eye.at[2] / l]));
        camera.lookAt(new V3(...world([0, 1, 2].map((i) => eye.to[i] - eye.at[i]))));
        camera.updateMatrixWorld();
        o.craft.group.visible = false;
        earth(camera, ...rest);
      };
      // along the band from four places, low and high; and at a wall from 60 m off
      const looks = [[6180, -160, 26, 6900, -40, 60], [1700, 90, 45, 1100, -40, 100], [17000, 0, 200, 16000, 0, 300], [24000, 200, 8, 24900, 100, 90], [9000, 400, 30, 9080, 470, 120], [4300, 0, 60, 3500, 0, 10]];
      for (let turn = 0; turn < 2; turn++) {
        for (const [s, c, h, s1, c1, h1] of looks) {
          eye = { at: P(s, c, h), to: P(s1, c1, h1) };
          await window.frames_(3);
          const t = o.pipeline.target, px = new Uint16Array(t.width * t.height * 4);
          o.renderer.readRenderTargetPixels(t, 0, 0, t.width, t.height, px);
          let n = 0, lit = 0;
          for (let i = 0; i < px.length; i += 4) { for (let k = 0; k < 3; k++) if ((px[i + k] & 0x7c00) === 0x7c00) { n++; break; } if (px[i] > 0x2000) lit++; }   // no number, or none a half can hold
          out.push({ s, turn, n, lit: lit / (t.width * t.height) });
        }
        o.core.step(3500);   // half a turn on: night where it was day
      }
      return out;
    });
    for (const b of bad) {
      assert.ok(b.lit > 0.2, `the picture was read: ${(100 * b.lit).toFixed(0)} % of it lit from s ${b.s}`);
      assert.equal(b.n, 0, `${b.n} pixels that are no number, from s ${b.s}, turn ${b.turn}`);
    }
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});
