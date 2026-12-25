// What tells the great wave from a horizon (src/sea-water.js, STREAKS_GLSL; src/sea-spray.js, the veil): the lines of old foam it draws together, which
// leave its face dark; and the spray that streams off its crest, which no horizon has. Wants the built page and Playwright's Chromium. MIT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { HELPER, SHOTS } from '../tools/gulf.mjs';

const here = dirname(fileURLToPath(import.meta.url)), require = createRequire(import.meta.url);
const page = resolve(process.env.ORBIT_PAGE || join(here, '..', '..', 'build-web', 'index.html'));
const chromium = (() => { try { return require('playwright').chromium; } catch { try { return require(join(execSync('npm root -g').toString().trim(), 'playwright')).chromium; } catch { return null; } } })();
const noPage = (!chromium && 'Playwright is not installed') || (!existsSync(page) && `no page at ${page}: build it first`);
const ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];

async function open(b, tier) {
  const p = await b.newPage({ viewport: { width: 240, height: 136 } }), errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 1500)); });
  await p.goto(`${pathToFileURL(page).href}?q=${tier}&res=fixed&scene=gulf&guard=off`, { timeout: 300000 });
  await p.waitForFunction(() => window.orbitSketch && window.orbitSketch.ctx.sea.water, null, { timeout: 300000 });
  return { p, errors };
}
const frames = (p, n = 3) => p.evaluate((k) => new Promise((done) => { let left = k; const tick = () => (--left > 0 ? requestAnimationFrame(tick) : done(true)); requestAnimationFrame(tick); }), n);

for (const tier of ['low', 'high']) test(`${tier}: the great wave's foam lies in lines over its top and behind it, a sixth of the water at the most, and leaves its face dark; none without the wave`, { skip: noPage, timeout: 600000 }, async () => {
  const b = await chromium.launch({ args: ARGS });
  try {
    const { p, errors } = await open(b, tier);
    // how white, on the mean, along rows of the water so far ahead of the crest (m), 620 m of each
    const rows = () => p.evaluate(() => {
      const o = window.orbitSketch, sea = o.ctx.sea, k = sea.k, to = [Math.sin((320 * Math.PI) / 180), Math.cos((320 * Math.PI) / 180)], ahead = [2000, 700, 420, 200, 100, 0, -150, -600, -3000, -9000];
      const at = [];
      for (const x of ahead) for (let i = 0; i < 200; i++) { const along = k.waveCrest + x, aside = -310 + 3.1 * i; at.push([along * to[0] + aside * to[1] - sea.at[0], along * to[1] - aside * to[0] - sea.at[1]]); }
      const got = sea.streaks(o.ctx, at);
      return { wave: k.wave, high: k.waveHigh, front: k.waveFront, rows: ahead.map((x, j) => { const r = got.slice(200 * j, 200 * j + 200); return { x, white: r.reduce((a, v) => a + v[0], 0) / 200, most: Math.max(...r.map((v) => v[0])), on: r[100][1], lifted: r[100][2], rows: r.reduce((a, v) => a + v[3], 0) / 200, row: Math.max(...r.map((v) => v[3])) }; }) };
    });
    await frames(p);
    const none = await rows();
    assert.equal(none.wave, 0);
    assert.ok(none.rows.every((r) => r.most === 0 && r.row === 0), `no wave, and foam of it: ${JSON.stringify(none.rows)}`);
    await p.evaluate(`(${HELPER})(${JSON.stringify({ ...SHOTS['see-deck'], step: SHOTS['see-deck'].at })})`);
    await frames(p);
    const seen = await rows(), by = Object.fromEntries(seen.rows.map((r) => [r.x, r]));
    assert.ok(seen.high > 100, `the wave stands ${seen.high} m`);
    // the lower face is clean: from 0.7 of its length ahead of the crest on, which is under half its height
    for (const x of [700, 420, 200]) assert.ok(by[x].on > 0.7 && by[x].most === 0, `${x} m before the crest, ${by[x].lifted.toFixed(0)} m up its face: ${by[x].most}`);
    assert.ok(by[200].lifted < 0.62 * seen.high && by[200].lifted > 0.3 * seen.high, `200 m before the crest it is ${by[200].lifted.toFixed(0)} m up`);
    assert.ok(by[100].white > 0 && by[100].white < by[0].white, `it comes in toward the top: ${by[100].white} and ${by[0].white}`);
    for (const x of [0, -150]) assert.ok(by[x].white > 0.02 && by[x].white < 1 / 6 && by[x].most <= 0.5, `at ${x} m, ${by[x].white.toFixed(3)} of the water is white, and where most, ${by[x].most}`);
    assert.ok(by[-600].white < by[-150].white && by[-3000].white < by[-600].white && by[-3000].white > 0, `it goes, behind: ${[-150, -600, -3000].map((x) => by[x].white.toFixed(4))}`);
    assert.equal(by[-9000].most, 0, 'and is gone nine kilometres behind');
    // the rows its wind lays down its way: on the flat before it from a kilometre and a half, up the face and over, thin and few; none further before it
    assert.equal(by[2000].row, 0, 'two kilometres before the crest the sea is as it was');
    for (const x of [700, 420, 200, 0]) assert.ok(by[x].rows > 0.004 && by[x].rows < 0.06 && by[x].row <= 1, `rows ${x} m before the crest: ${by[x].rows.toFixed(4)} of the water, ${by[x].row} at the most`);
    assert.ok(by[-3000].rows < 0.25 * by[0].rows, `and they go, behind: ${by[-3000].rows} of ${by[0].rows}`);
    assert.deepEqual(errors, []);
  } finally { await b.close(); }
});

for (const tier of ['low', 'high']) test(`${tier}: spray streams off the great wave's crest, seen over it from the deck; not before the wave stands thirty metres, and not once it is gone`, { skip: noPage, timeout: 600000 }, async () => {
  const b = await chromium.launch({ args: ARGS });
  try {
    const { p, errors } = await open(b, tier);
    // the veil alone, drawn as the page's eye sees it: how many of 96 by 54 pixels have any of it, and between which rows, counted from the top
    const veil = () => p.evaluate(async () => {
      const o = window.orbitSketch, sea = o.ctx.sea, R = o.renderer, D = sea.drift, c = o.ctx.camera;
      if (!D.mesh.visible) return { shown: false, covered: 0 };
      const Target = sea.water.solid.target.constructor, target = window.veilTarget || (window.veilTarget = new Target(96, 54, { depthBuffer: false }));
      const was = R.getRenderTarget(), near = c.near, far = c.far, alpha = R.getClearAlpha(), parent = D.veil.parent;
      c.near = 1; c.far = 2e5; c.updateProjectionMatrix();
      R.setRenderTarget(target); R.setClearAlpha(0); R.clear();
      parent.remove(D.veil);
      R.render(D.veil, c);
      parent.add(D.veil);
      const px = new Uint8Array(96 * 54 * 4);
      R.readRenderTargetPixels(target, 0, 0, 96, 54, px);
      R.setRenderTarget(was); R.setClearAlpha(alpha); c.near = near; c.far = far; c.updateProjectionMatrix();
      let covered = 0, top = -1, bottom = -1;
      for (let y = 53; y >= 0; y--) for (let x = 0; x < 96; x++) if (px[(y * 96 + x) * 4 + 3] > 8) { covered++; if (top < 0) top = 53 - y; bottom = 53 - y; }
      return { shown: true, covered, top, bottom, high: sea.k.waveHigh };
    });
    await frames(p);
    assert.deepEqual(await veil(), { shown: false, covered: 0 }, 'no wave, no spray of it');
    // just let go, it has not risen yet
    await p.evaluate(`(${HELPER})(${JSON.stringify({ do: 'o.ctx.sea.letGo(o.ctx, 86); o.core.sas(0)', step: 6, eye: SHOTS['see-deck'].eye })})`);
    await frames(p);
    const low = await veil();
    assert.ok(await p.evaluate(() => { const k = window.orbitSketch.ctx.sea.k; return k.wave > 0 && k.waveHigh < 30; }) && !low.shown, `six seconds after it was let go: ${JSON.stringify(low)}`);
    await p.evaluate(`(${HELPER})(${JSON.stringify({ step: 60, eye: SHOTS['see-deck'].eye })})`);
    await frames(p);
    const seen = await veil();
    if (process.env.SEA_SAYS) console.log(tier, JSON.stringify(seen));
    assert.ok(seen.shown && seen.high > 100 && seen.covered > 100 && seen.covered < 330, `from the deck, twenty seconds before it: ${JSON.stringify(seen)}`);
    // a band over the crest and no more: a kilometre off, the highest of the mist is some seventy metres over the crest, four degrees, and a row of the 54 is one
    assert.ok(seen.bottom - seen.top >= 2 && seen.bottom - seen.top <= 7 && seen.top >= 22 && seen.bottom <= 31, `where it stands in the picture: ${JSON.stringify(seen)}`);
    await p.evaluate(() => { const o = window.orbitSketch; o.ctx.sea.letGo(o.ctx, 0); });
    await frames(p);
    assert.deepEqual(await veil(), { shown: false, covered: 0 }, 'the wave taken away, and its spray with it');
    assert.deepEqual(errors, []);
  } finally { await b.close(); }
});
