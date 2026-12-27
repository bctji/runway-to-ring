// The game on the built page, by real keys in Chromium: the title's first way begins the first job, its name stands over the place and goes, and the
// hands are the pilot's; between the towers nerve stands beside the craft and never over it; the guard's save is told as one, and the chain is gone;
// Backspace is again at once, with no words; a job done has its sentence, its marks and what is seen again behind, Enter is again, and the log has the
// mark on the next visit. The page's clock is held, a frame a thirtieth of a second whatever it costs to draw, so that what is flown is the same on any
// machine; most frames are not drawn. Build first (tools/build.mjs). MIT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { JOBS } from '../src/game-jobs.js';

const page = new URL('../../build-web/index.html', import.meta.url), require = createRequire(import.meta.url);
let chromium = null;
try { ({ chromium } = require('playwright')); } catch { /* not installed here */ }
const skip = !existsSync(fileURLToPath(page)) ? 'no built page: run tools/build.mjs' : !chromium ? 'Playwright is not installed' : false;
const ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];

// A page whose clock is the test's: run(s) is so many seconds of it, drawn only at the end if asked.
async function open(browser, query, viewport = { width: 1366, height: 641 }, context = null) {
  const c = context || (await browser.newContext({ viewport })), p = await c.newPage(), errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  await p.addInitScript(() => {
    let now = 0, id = 0;
    const waiting = new Map();
    performance.now = () => now;
    window.requestAnimationFrame = (f) => { waiting.set(++id, f); return id; };
    window.cancelAnimationFrame = (i) => waiting.delete(i);
    window.draws = false;
    window.run = (secs) => {
      const o = window.orbitSketch;
      if (o && !o.held) { o.held = true; const draw = o.renderer.render.bind(o.renderer); o.renderer.render = (...a) => { if (window.draws) draw(...a); }; }
      for (let i = Math.max(1, Math.round(secs * 30)); i > 0; i--) { now += 1000 / 30; const all = [...waiting.values()]; waiting.clear(); for (const f of all) f(now); }
    };
  });
  await p.goto(page.href + query, { timeout: 240000 });
  for (let i = 0; i < 600 && !(await p.evaluate(() => { window.run(0.03); return Boolean(window.orbitSketch); })); i++) await new Promise((r) => setTimeout(r, 50));
  const run = (secs) => p.evaluate((s) => window.run(s), secs);
  const hold = async (key, secs) => { await p.keyboard.down(key); await run(secs); await p.keyboard.up(key); };
  const text = (sel) => p.$eval(sel, (e) => e.innerText), seen = (sel) => p.$eval(sel, (e) => { const s = getComputedStyle(e); return s.display !== 'none' && s.visibility !== 'hidden'; });
  const core = (f) => p.evaluate(f);
  return { p, c, errors, run, hold, text, seen, core };
}

test('from the title by one key into the first job; its name goes, the hands are the pilot\'s, and what to do is one line', { skip, timeout: 300000 }, async () => {
  const browser = await chromium.launch({ args: ARGS });
  try {
    const { p, errors, run, hold, text, core } = await open(browser, '?q=low');
    await run(0.5);
    assert.equal(await text('#first [data-first="log"] b'), 'First Light');
    await p.keyboard.press('Enter');
    await run(0.4);
    assert.equal(await text('#job h2'), JOBS[0].name);
    assert.match(await text('#job p'), new RegExp(JOBS[0].text[0].slice(0, 30)));
    assert.equal(await core(() => document.querySelector('#job').classList.contains('shown') && Math.round(window.orbitSketch.core.s.auto) === 0 && window.orbitSketch.core.job.now === 1), true);
    assert.deepEqual(await p.$$eval('#job kbd', (all) => all.map((k) => k.textContent)), JOBS[0].keys.flatMap(([k]) => k.split(' ')), 'every key it needs is on the card');
    await run(4.2);
    assert.equal(await core(() => document.querySelector('#job').classList.contains('shown')), false, 'the name stands four seconds');
    assert.equal(await text('#statusline'), JOBS[0].asks[0].line);
    assert.match(await text('#hint'), /S lifts the nose/, 'on the wheels the hint is how to fly it');
    // and it rolls by itself, the drive at full: one key lifts it
    for (let i = 0; i < 30 && (await core(() => window.orbitSketch.core.s.tas)) < 135; i++) await run(1);
    await hold('s', 1.6);
    for (let i = 0; i < 8 && (await core(() => window.orbitSketch.core.s.alt)) < 8; i++) await run(0.5);
    assert.ok(await core(() => window.orbitSketch.core.s.onGround < 0.5 && window.orbitSketch.core.s.alt > 8), 'off the runway');
    await p.keyboard.press('g');
    for (let i = 0; i < 20 && (await core(() => window.orbitSketch.core.s.alt)) < 30; i++) await run(0.5);
    assert.ok((await text('#statusline')).startsWith(JOBS[0].asks[1].line), await text('#statusline'));
    assert.equal(await p.$eval('#job-mark', (e) => e.style.display), 'block');
    // The collapsed controls remain collapsed when the mouse moves.
    assert.equal(await core(() => document.body.classList.contains('alone')), true);
    await p.mouse.move(400, 300);
    await run(0.1);
    assert.equal(await core(() => document.body.classList.contains('alone')), true);
    await p.$eval('#btn-controls', (b) => b.click());
    assert.equal(await core(() => document.body.classList.contains('alone')), false);
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

test('between the towers: nerve beside the craft and never over it, the guard\'s save, and again at once', { skip, timeout: 300000 }, async () => {
  const browser = await chromium.launch({ args: ARGS });
  try {
    for (const [width, height] of [[1366, 641], [900, 560]]) {
      const { p, c, errors, run, hold, text, core } = await open(browser, '?q=low&job=between-appointments', { width, height });
      await run(6.2);
      assert.equal(await text('#nerve .times b'), '×2');
      const sum = Number((await text('#nerve .times span')).replace(/,/g, ''));
      assert.ok(sum > 500 && sum === await core(() => window.orbitSketch.core.nerve.sum), `${sum}`);
      assert.match(await text('#nerve .acts'), /THREADED · \d+ m wide\s*\+\d+/);
      // off the craft: its middle and both wings' tips, as they stand on the screen, are clear of it
      const over = await core(() => {
        const o = window.orbitSketch, r = document.querySelector('#nerve').getBoundingClientRect(), s = o.core.s, cam = o.ctx.camera, at = (x, y) => {
          const w = o.ctx.P.map((v, i) => v + o.ctx.axes.fwd[i] * x + o.ctx.axes.right[i] * y), q = cam.position.clone().set(...o.ctx.rel(w)).project(cam);
          return [((q.x + 1) / 2) * innerWidth, ((1 - q.y) / 2) * innerHeight];
        };
        return { r: [r.left, r.top, r.right, r.bottom], points: [at(0, 0), at(-14, 9), at(-14, -9), at(18, 0)], w: innerWidth, h: innerHeight, s: s.t };
      });
      for (const [x, y] of over.points) assert.ok(x < over.r[0] - 8 || x > over.r[2] || y < over.r[1] || y > over.r[3], `${width}: the craft at ${x.toFixed(0)}, ${y.toFixed(0)} under nerve at ${over.r.map((v) => v.toFixed(0))}`);
      assert.ok(over.r[0] > width / 2 && over.r[2] <= width && over.r[1] >= 0 && over.r[3] <= height, `${width}: ${over.r}`);
      // and with the buttons back in the picture, which stand where it stood in a small window
      await p.mouse.move(300, 200);
      await p.$eval('#btn-controls', (b) => b.click());
      await run(0.6);
      const seen = await core(() => { const box = (e) => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; }; return { nerve: box(document.querySelector('#nerve')), buttons: box(document.querySelector('#buttons')), alone: document.body.classList.contains('alone') }; });
      assert.equal(seen.alone, false);
      assert.ok(seen.nerve[2] < seen.buttons[0] && (seen.nerve[0] > width / 2 + 84 || seen.nerve[2] < width / 2 - 84), `${width}: ${JSON.stringify(seen)}`);
      // the nose pushed down at the streets: the guard has it, and what the chain was worth is struck out
      await hold('w', 3);
      for (let i = 0; i < 20 && !(await core(() => window.orbitSketch.core.nerve.ends > 0)); i++) await hold('w', 0.3);
      await run(0.1);
      assert.match(await text('#nerve .over'), /^CHAIN LOST\s+[\d,]+\s+the guard saved you/);
      assert.equal(await core(() => window.orbitSketch.core.s.crashed), 0);
      // again: at the start, with no words between
      await run(1);
      await p.keyboard.press('Backspace');
      await run(0.1);
      assert.equal(await core(() => window.orbitSketch.core.job.t < 0.5 && window.orbitSketch.core.nerve.sum === 0 && window.orbitSketch.core.job.now === 1), true);
      assert.equal(await text('#job p'), '');
      await run(1.6);
      assert.equal(await core(() => document.querySelector('#job').classList.contains('shown')), false);
      assert.deepEqual(errors, []);
      await c.close();
    }
  } finally { await browser.close(); }
});

test('a job done: its sentence, its marks, what is seen again behind it; Enter is again; and the log has it on the next visit', { skip, timeout: 300000 }, async () => {
  const browser = await chromium.launch({ args: ARGS });
  try {
    const { p, c, errors, run, text, core } = await open(browser, '?q=low&job=knock-gently');
    await run(3.5);
    // docked by the thrusters, by a hand on the page's own that reads what the reticle shows (game.test.mjs)
    await p.evaluate(() => {
      const o = window.orbitSketch, input = o.ctx.input, real = input.poll.bind(input), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), key = (e) => (e > 0.015 ? 1 : e < -0.015 ? -1 : 0);
      input.poll = (dt) => { const k = real(dt), d = o.core.dock; if (window.flies) Object.assign(input.hands, { tx: key(clamp(0.05 * d.gap, 0.1, 1.5) - d.closing), ty: key(clamp(-0.3 * d.offY, -0.5, 0.5) - d.rateY), tz: key(clamp(-0.3 * d.offZ, -0.5, 0.5) - d.rateZ) }); return k; };
      window.flies = true;
    });
    for (let i = 0; i < 80 && !(await core(() => document.querySelector('#ending').classList.contains('shown'))); i++) await run(5);
    await p.evaluate(() => { window.flies = false; });
    assert.match(await text('#ending h2'), /^Done( well| beautifully)?, in \d:\d\d$/);
    assert.ok((await p.$$eval('#ending .marks i.on', (all) => all.length)) >= 1);
    assert.match(await text('#ending ul'), /Docked, by hand\s+0\.\d\d m\/s/);
    assert.equal(await text('#ending .keys .next'), 'Next · ' + JOBS[0].name);
    // the core stands still while it is read, and what the page shows is the tape
    const at = await core(() => window.orbitSketch.core.hash());
    const t = await core(() => window.orbitSketch.core.s.t);
    await run(2);
    assert.equal(await core(() => window.orbitSketch.core.hash()), at, 'the flight went on under the ending');
    assert.notEqual(await core(() => window.orbitSketch.core.s.t), t, 'nothing is seen again');
    // a hand still on the stick chooses nothing; Enter is again
    await p.keyboard.press('w');
    await run(0.1);
    assert.ok(await core(() => document.querySelector('#ending').classList.contains('shown')));
    await p.keyboard.press('Enter');
    await run(0.1);
    assert.equal(await core(() => !document.querySelector('#ending').classList.contains('shown') && window.orbitSketch.core.job.now === 1 && window.orbitSketch.core.job.t < 0.5), true);
    assert.deepEqual(errors, []);
    // the next visit: the title knows it, and the log shows the marks
    const next = await open(browser, '?q=low', undefined, c);
    await next.run(0.3);
    assert.equal(await next.text('#first [data-first="log"] b'), 'Flight log');
    assert.equal(await next.text('#first [data-first="log"] span'), '1 flown · Next ' + JOBS[0].name);
    await next.p.keyboard.press('Enter');
    await next.run(0.3);
    assert.equal(await next.core(() => document.querySelector('#scenes').classList.contains('shown') && !document.querySelector('#scenes .log').hidden), true);
    assert.equal(await next.core(() => document.activeElement.dataset.job), JOBS[0].id, 'the next to do has the eye');
    assert.ok((await next.p.$$eval('#scenes [data-job="knock-gently"] .marks u.on', (all) => all.length)) >= 1);
    // the arrows go down it, and Enter flies the one they are on
    await next.p.keyboard.press('ArrowDown');
    assert.equal(await next.text('#scenes .one h3'), JOBS[1].name);
    await next.p.keyboard.press('Enter');
    await next.run(0.4);
    assert.equal(await next.text('#job h2'), JOBS[1].name);
    assert.deepEqual(next.errors, []);
  } finally { await browser.close(); }
});

test('the tour, a start point, a challenge and another job each end the one being flown, and it ends them', { skip, timeout: 300000 }, async () => {
  const browser = await chromium.launch({ args: ARGS });
  try {
    const { p, errors, run, core } = await open(browser, '?q=low&job=the-quiet-one');
    const flown = () => core(() => { const o = window.orbitSketch; return [document.querySelector('#job-mark').style.display === 'block' || document.querySelector('#job').classList.contains('shown'), o.core.job.now, document.querySelector('#task').classList.contains('shown'), document.body.classList.contains('touring')]; });
    const give = async (c) => { await p.evaluate((x) => window.orbitSketch.command(x), c); await run(0.2); };
    assert.deepEqual(await flown(), [true, 1, false, false]);
    await give('task-slalom');
    assert.deepEqual(await flown(), [false, 0, true, false], 'a challenge');
    await give('job-between-appointments');
    assert.deepEqual(await flown(), [true, 1, false, false], 'a job, out of a challenge');
    await give('scene-port');
    assert.deepEqual(await flown(), [false, 0, false, false], 'a start point');
    await give('job-knock-gently');
    await give('tour');
    assert.deepEqual(await flown(), [false, 0, false, true], 'the tour');
    assert.equal(await core(() => Math.round(window.orbitSketch.core.s.onGround)), 1, 'the tour is on its runway');
    await give('task-glide');
    await give('tour');
    assert.deepEqual(await flown(), [false, 0, false, true], 'the tour, out of a challenge');
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});
