// The hub's hall on the built page, in Chromium: off the craft, the wheel is seen through the glass in the hall's floor (the
// sky is drawn there and the picture is not the floor's grey), and looking at a wall nothing of the sky is drawn; at low on
// a phone and at high, without a word of complaint. Build first (tools/build.mjs). Skipped without a built page or without
// Playwright and its Chromium. MIT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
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
      p.on('console', (m) => { if (m.type() === 'error' || (m.type() === 'warning' && !/ReadPixels|GPU stall|willReadFrequently/.test(m.text()))) errors.push(m.text().slice(0, 300)); });   // (the last is this test's own reading of the port's board)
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
        out.well.outside = v.world.far ? o.ctx.ring.group.visible : v.world.band.visible;
        stand(20, 22, -90, 5);       // by the hatch, looking back at its wall
        out.wall = { ...seen(), sky: v.skyWindow };
        out.wall.outside = v.world.far ? o.ctx.ring.group.visible : v.world.band.visible;   // what is outside the hall, in this frame
        stand(20, 22, 90, -80);      // and down at the floor there
        out.floor = { ...seen(), sky: v.skyWindow };
        out.exposure = o.renderer.toneMappingExposure;
        // the port's board: nothing is docked (the walk was asked for from the address), and then something is
        const port = v.world.lobby.userData.port, ink = () => { const d = port.canvas.getContext('2d').getImageData(40, 110, 280, 100).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] > 180 && d[i + 1] > 180) n++; return n; };
        out.port = { docked: port.docked, craft: ink() };
        const dock = o.ctx.core.dock || (o.ctx.core.dock = {}), was = dock.docked;
        dock.docked = 1; frames(1);
        out.portDocked = { docked: port.docked, craft: ink() };
        dock.docked = was; frames(1);
        out.portAfter = port.docked;
        out.people = v.world.hallFolk.folk.n;
        out.rails = v.world.lobby.userData.fine.visible;
        return out;
      });
      assert.deepEqual(errors, [], q);
      assert.equal(r.on, true, q);
      assert.equal(r.where, 0, `${q}: the walk begins in the hub`);
      assert.match(r.line, /^WALK · THE HUB/, q);
      assert.deepEqual(r.well.sky, { x0: 0, x1: 1, y0: 0, y1: 1 }, `${q}: on the glass the sky is drawn over the whole picture`);
      assert.ok(r.well.spread > 25, `${q}: through the glass, ${(100 * r.well.dark).toFixed(0)} % of the picture is space and its brightness is spread ${r.well.spread.toFixed(0)}`);
      assert.equal(r.wall.sky, null, `${q}: no sky is drawn for a wall`);
      assert.deepEqual([r.well.outside, r.wall.outside], [true, false], `${q}: the Ring is drawn when a well is in the picture, and not for a wall`);
      assert.equal(r.floor.sky, null, `${q}: nor for the floor by the hatch`);
      assert.ok(r.floor.dark < 0.02 && r.floor.spread < r.well.spread / 2, `${q}: the floor by the hatch: ${(100 * r.floor.dark).toFixed(0)} % dark, spread ${r.floor.spread.toFixed(0)} (through the glass ${r.well.spread.toFixed(0)})`);
      console.log(`${q}: through the glass ${(100 * r.well.dark).toFixed(0)} % space, spread ${r.well.spread.toFixed(0)}; the floor ${(100 * r.floor.dark).toFixed(0)} %, ${r.floor.spread.toFixed(0)}`);
      assert.ok(Math.abs(r.exposure - 1.4) < 1e-6, `${q}: the hall's exposure is its own, ${r.exposure}`);
      assert.equal(r.people, q === 'q=low' ? 5 : 18, `${q}: people in the hall`);
      assert.deepEqual([r.port.docked, r.portDocked.docked, r.portAfter], [false, true, false], `${q}: the port's board says what the core says is at the port`);
      assert.ok(r.port.craft < 50 && r.portDocked.craft > 3000, `${q}: the craft's nose is drawn in the port when it is there, and not when it is not (${r.port.craft}, ${r.portDocked.craft} pale dots)`);
      assert.equal(r.rails, q !== 'q=low', `${q}: the rails and their posts are left out at the lowest tier, and nowhere else`);
      await p.close();
    }
  } finally {
    await browser.close();
  }
});

// As speed-page.test.mjs has it: the compiler acted out as slow as Windows', and whoever is kept waiting for a shader named.
test('off the craft into the hall, and a look down a well: nobody waits for a shader', { skip: why, timeout: 600000 }, async () => {
  const METER = readFileSync(new URL('../../tools/gl-meter.js', import.meta.url), 'utf8');
  const browser = await chromium.launch({ args: ARGS });
  try {
    const p = await browser.newPage({ viewport: { width: 640, height: 360 } }), errors = [];
    p.setDefaultTimeout(240000);
    p.on('pageerror', (e) => errors.push(e.message));
    await p.addInitScript({ content: `${METER}\nglMeter.dry = true; glMeter.keep = 20000; glMeter.slow({ threads: 4, share: 0.3, other: (chars) => 30 + chars / 40 });` });
    await p.goto(`${page.href}?q=medium&warm&scene=port&res=fixed`, { timeout: 240000 });
    await p.waitForFunction(() => window.orbitSketch || /^Failed/.test((document.querySelector('#status') || {}).textContent || ''), null, { timeout: 240000 });
    const waits = () => p.evaluate(() => window.glMeter.blocked.map((b) => `${b.who || b.name}, ${Math.round(b.ms)} ms, frame ${b.frame}`));
    assert.ok(await p.evaluate(async () => {
      const next = () => new Promise((done) => requestAnimationFrame(done)), o = window.orbitSketch;
      window.idle = async (n) => { for (let i = 0; i < n; i++) await next(); };
      let n = 0; await next(); await next(); while ((o.state.held || o.state.whole === false) && n++ < 6000) await next(); return n < 6000;
    }), 'off the port, drawn');
    assert.deepEqual(await waits(), [], 'the first picture, off the hub\'s port');
    const on = await p.evaluate(async () => {
      const w = window.orbitSketch.ctx.walk, on = w.start(0);
      await window.idle(60);
      // down a well, and up at the far side
      const o = w.v.core.o;
      w.v.look = { heading: o.heading, pitch: -1.3 };
      await window.idle(30);
      w.v.look = { heading: o.heading + 2, pitch: 1.2 };
      await window.idle(30);
      return [on !== false, w.v.on, Math.round(w.v.core.o.where), w.v.world.hallFolk.folk.n > 0];
    });
    assert.deepEqual(on, [true, true, 0, true], 'in the hall, with its people');
    assert.deepEqual(await waits(), [], 'into the hall');
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

test('the ride down is a picture: out through the car\'s door, down through its floor, and the weight coming on', { skip: why, timeout: 600000 }, async () => {
  const browser = await chromium.launch({ args: ARGS });
  try {
    const p = await browser.newPage({ viewport: { width: 640, height: 360 } }), errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('console', (m) => { if (m.type() === 'error' || (m.type() === 'warning' && !/ReadPixels|GPU stall/.test(m.text()))) errors.push(m.text().slice(0, 300)); });
    await p.goto(`${page.href}?res=fixed&q=low&walk=lift`);
    await p.waitForFunction(() => window.orbitSketch || /^Failed/.test((document.querySelector('#status') || {}).textContent || ''), null, { timeout: 240000 });
    const r = await p.evaluate(() => {
      const o = window.orbitSketch, v = o.ctx.walk.v;
      Object.defineProperty(o.state, 'debt', { get: () => 0, set: () => {} });
      const frames = (n) => { for (let i = 0; i < n; i++) o.ctx.walk.frame(1 / 30); };
      // the middle of the picture, small: how far its brightness is spread
      const middle = () => {
        const cv = document.createElement('canvas'); cv.width = 32; cv.height = 18;
        const x = cv.getContext('2d'); o.ctx.walk.frame(0); x.drawImage(o.renderer.domElement, 0, 0, 32, 18);
        const d = x.getImageData(11, 5, 10, 8).data, n = d.length / 4;
        let sum = 0, sq = 0;
        const levels = new Set();   // and how many brightnesses there are in it: a pane of metal in a frame is two or three
        for (let i = 0; i < d.length; i += 4) { const l = (d[i] + d[i + 1] + d[i + 2]) / 3; sum += l; sq += l * l; levels.add(Math.round(l / 6)); }
        return { spread: Math.sqrt(Math.max(0, sq / n - (sum / n) ** 2)), levels: levels.size };
      };
      const out = {}, car = v.world.cars[0];
      frames(3);
      out.atHub = { r: v.core.o.liftR, column: car.userData.gauge.scale.y };
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'e', bubbles: true })); window.dispatchEvent(new KeyboardEvent('keyup', { key: 'e', bubbles: true }));
      frames(2);
      v.warp = 50;
      for (let n = 0; n < 2000 && v.core.o.liftR < 2500; n++) frames(1);
      v.warp = 1;
      out.r = v.core.o.liftR; out.riding = Math.round(v.core.o.where) === 1; out.g = v.core.o.g;
      v.lean = null;
      v.look = { heading: Math.PI / 2, pitch: 0 }; frames(2);   // at the door, which is on the car's side along the axis
      out.door = middle();
      v.look = { heading: Math.PI / 2, pitch: -1.4 }; frames(2);
      out.floor = middle();
      out.column = car.userData.gauge.scale.y; out.columnAt = v.core.o.liftR;
      out.closed = car.userData.open;
      return out;
    });
    assert.deepEqual(errors, []);
    assert.ok(r.riding && r.r > 2500 && r.r < 2700, `riding, ${r.r.toFixed(0)} m from the axis`);
    assert.ok(r.closed < 0.01, 'the car\'s door is shut');
    assert.ok(r.door.spread > 12 && r.door.levels >= 12, `through the shut door the middle of the picture is spread ${r.door.spread.toFixed(1)}, in ${r.door.levels} brightnesses: one sees out`);
    assert.ok(r.floor.spread > 12 && r.floor.levels >= 12, `and down through the floor ${r.floor.spread.toFixed(1)}, in ${r.floor.levels}`);
    const weight = (0.0443 * 0.0443 * r.columnAt) / 9.80665;
    assert.ok(Math.abs(r.column - weight) < 0.003 && Math.abs(r.atHub.column - (0.0443 * 0.0443 * 150) / 9.80665) < 1e-6, `the column stands at ${r.column.toFixed(3)} of its mark where one weighs ${weight.toFixed(3)} g; at the hub ${r.atHub.column.toFixed(3)}`);
    console.log(`the ride at ${r.r.toFixed(0)} m: spread ${r.door.spread.toFixed(0)} in ${r.door.levels} brightnesses through the door, ${r.floor.spread.toFixed(0)} in ${r.floor.levels} through the floor; the column ${r.column.toFixed(3)}, felt ${r.g.toFixed(3)} g`);
  } finally { await browser.close(); }
});
