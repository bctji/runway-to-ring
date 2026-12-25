// What the page paints on the core's sea: the small waves from their spectrum (src/sea-spectrum.js, sea-small.js), the foam (sea-foam.js), and what a craft
// low over the water does to it (sea-blown.js, sea-spray.js). The first tests are sums; the last wants the built page and Playwright's Chromium. MIT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { FINEST, PERIOD, TILES, slopeAt, spectrum, spread, turnsOf, varianceOf } from '../src/sea-spectrum.js';
import { jetOn, pressOn, raised, standsBehind } from '../src/sea-blown.js';
import { WAVE } from '../src/sea-level.js';
import { HELPER } from '../tools/gulf.mjs';

const here = dirname(fileURLToPath(import.meta.url)), require = createRequire(import.meta.url);
const page = resolve(process.env.ORBIT_PAGE || join(here, '..', '..', 'build-web', 'index.html'));
const built = resolve(process.env.ORBIT_CORE || join(here, '..', '..', 'build-wasm', 'orbit_core.js')), noCore = !existsSync(built) && `no module at ${built}: build it first`;

test('the small waves are shorter than any the core has, each band of them ends where the next begins, and all told they are as steep as a fresh breeze makes them', { skip: noCore }, async () => {
  const m = await require(built)(), at = m._oc_sea_waves_out() / 8, w = m.HEAPF64.subarray(at, at + m._oc_sea_waves_out_len());
  let solid = Infinity;
  for (let i = 0; i < w.length; i += WAVE.fields) solid = Math.min(solid, (2 * Math.PI) / Math.hypot(w[i + WAVE.east], w[i + WAVE.north]));
  assert.ok(TILES[0].long < solid && TILES[0].long > 0.8 * solid, `they begin at ${TILES[0].long} m, and the core's end at ${solid}`);
  for (let i = 1; i < TILES.length; i++) assert.equal(TILES[i].long, TILES[i - 1].short);
  for (const t of TILES) assert.ok(t.long < t.size / 4, `a wave of ${t.long} m in a tile of ${t.size}: one could count them`);
  const all = TILES.reduce((a, t) => a + varianceOf(t), 0) + FINEST, wind = (all - 0.003) / 0.00512;   // Cox and Munk's line for a clean sea
  assert.ok(wind > 7 && wind < 12, `as steep as ${wind.toFixed(1)} m/s of wind makes it`);
});

test('they are spread about the wind: a share for each way that adds up to one, most of it down the wind, the longer the wave the more', () => {
  for (const s of [1, 2.3, 5.2, 7]) {
    let sum = 0, near = 0;
    const n = 7200;
    for (let i = 0; i < n; i++) { const a = ((i + 0.5) / n) * 2 * Math.PI - Math.PI, v = (spread(a, s) * 2 * Math.PI) / n; sum += v; if (Math.abs(a) < Math.PI / 2) near += v; }
    assert.ok(Math.abs(sum - 1) < 1e-3, `${sum} for ${s}`);
    assert.ok(near > 0.7, `${near} of it within a right angle of the wind, for ${s}`);
  }
  assert.ok(spread(0, 7) > 1.5 * spread(0, 1));
});

test('a tile holds the slopes it was asked for, the same ones every time, and every wave of it is back where it was after a whole period', () => {
  const n = 64;
  for (const [k, t] of TILES.entries()) {
    const h = spectrum(t, n, 1845 + 7 * k), again = spectrum(t, n, 1845 + 7 * k), other = spectrum(t, n, 99);
    assert.deepEqual(h, again);
    assert.notDeepEqual(h, other);
    // the variance by the waves themselves: half the square of each one's height by its number; both of the pair stand in the table
    const dk = (2 * Math.PI) / t.size, sign = (i) => (i < n / 2 ? i : i - n);
    let sum = 0, asked = 0;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const p = (j * n + i) * 4, k2 = (sign(i) * dk) ** 2 + (sign(j) * dk) ** 2; sum += k2 * 2 * (h[p] ** 2 + h[p + 1] ** 2); if (h[p] || h[p + 1]) asked += (t.steep / k2) * dk * dk / (2 * Math.PI); }
    assert.ok(sum > 0.75 * asked && sum < 1.3 * asked, `tile ${k}: ${sum} of ${asked}`);
    const [x, y] = [3.7, 11.2], a = slopeAt(t, h, n, x, y, 5), b = slopeAt(t, h, n, x, y, 5 + PERIOD), c = slopeAt(t, h, n, x + t.size, y - t.size, 5), later = slopeAt(t, h, n, x, y, 6);
    assert.ok(a.every((v, i) => Math.abs(v - b[i]) < 1e-9 && Math.abs(v - c[i]) < 1e-9), 'it does not come round');
    assert.ok(Math.hypot(a[0] - later[0], a[1] - later[1]) > 1e-3, 'it stands still');
  }
  for (const L of [28, 9, 2, 0.4, 0.12]) {   // deep water's own pace, or all but, and a whole number of times round in the period
    const k = (2 * Math.PI) / L, round = (turnsOf(k) * PERIOD) / (2 * Math.PI);
    assert.ok(Math.abs(turnsOf(k) / Math.sqrt(9.80665 * k) - 1) < 0.01 && Math.abs(round - Math.round(round)) < 1e-9, `a wave of ${L} m comes round ${round} times`);
  }
});

test('a jet strikes the water as hard as it is pushed and the less the further it has come; a craft raises water only low, and only fast or on its jets', () => {
  const near = jetOn({ over: 10, down: 1, thrust: 4e5 }), far = jetOn({ over: 60, down: 1, thrust: 4e5 }), slant = jetOn({ over: 10, down: 0.5, thrust: 4e5 }), level = jetOn({ over: 10, down: 0, thrust: 4e5 });
  assert.ok(Math.abs(near.push * Math.PI * near.wide ** 2 - 4e5) < 1, 'the push over the place it strikes is the thrust');
  assert.ok(near.push > 10 * far.push && slant.way === 2 * near.way && slant.push < near.push && level.push === 0 && level.way === Infinity);
  assert.ok(raised(near.push) === 1 && raised(jetOn({ over: 200, down: 1, thrust: 4e5 }).push) < 0.2);
  const load = 60000 * 9.8, behind = (over, fast, mach) => standsBehind({ press: pressOn({ over, load, mach }), fast, over, mach });
  assert.ok(behind(30, 347, 1.02).much > 0.95 && behind(30, 347, 1.02).tall > 18, 'at Mach 1, thirty metres up, the water stands up behind it');
  for (const [over, fast, mach] of [[30, 200, 0.6], [150, 347, 1.02], [2000, 600, 2], [10, 0, 0]]) assert.equal(behind(over, fast, mach).much > 0.02, false, `${over} m up at ${fast} m/s`);
  let was = 1;
  for (let over = 20; over < 200; over += 5) { const m = behind(over, 360, 1.05).much; assert.ok(m <= was + 1e-9, `more at ${over} m than lower down`); was = m; }
  assert.ok(behind(10, 200, 0.6).much > 0 && behind(10, 200, 0.6).tall < behind(30, 347, 1.02).tall, 'and lower down still, slower, a little of it');
});

const chromium = (() => { try { return require('playwright').chromium; } catch { try { return require(join(execSync('npm root -g').toString().trim(), 'playwright')).chromium; } catch { return null; } } })();
const noPage = (!chromium && 'Playwright is not installed') || (!existsSync(page) && `no page at ${page}: build it first`);

test('in the page: the small waves transformed on the card are the sum of them; foam stays where it was left, and goes; a craft raises water as told, the same each time', { skip: noPage, timeout: 600000 }, async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  try {
    const p = await b.newPage({ viewport: { width: 240, height: 136 } }), errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 1500)); });
    await p.goto(`${pathToFileURL(page).href}?q=medium&res=fixed&scene=gulf&guard=off`, { timeout: 300000 });
    await p.waitForFunction(() => window.orbitSketch && window.orbitSketch.ctx.sea.water, null, { timeout: 300000 });
    // the page's own frames wait while this looks: what is drawn is what is asked for here
    await p.evaluate(() => { const o = window.orbitSketch; Object.defineProperty(o.state, 'debt', { get: () => 0, set: () => {}, configurable: true }); window.requestAnimationFrame = () => 0; });
    await p.evaluate(`(${HELPER})(${JSON.stringify({ step: 0 })})`);
    const seen = await p.evaluate(() => {
      const o = window.orbitSketch, sea = o.ctx.sea, W = sea.water, R = o.renderer, gl = R.getContext(), out = {};
      const read = (target, x, y, w = 1, h = 1) => { const was = R.getRenderTarget(), bytes = target.texture.type === 1009, px = bytes ? new Uint8Array(w * h * 4) : new Float32Array(w * h * 4); R.setRenderTarget(target); gl.readPixels(x, y, w, h, gl.RGBA, bytes ? gl.UNSIGNED_BYTE : gl.FLOAT, px); R.setRenderTarget(was); return Array.from(px, (v) => (bytes ? v / 255 - W.small.bias : v)); };
      // the small waves at a time, at some texels
      const t = 73.4, places = [[3, 5], [100, 41], [200, 250], [17, 190]];
      W.small.t = null;
      W.small.draw(R, t);
      out.n = W.small.n; out.t = t; out.places = places;
      out.small = W.small.tiles.map((m) => places.map(([x, y]) => read(m, x, y)));
      // the foam: a place stirred, the eye gone on, and time
      const F = W.foam, at = [1234.5, -987.25], stirred = [40, 25];
      F.levels.forEach((L) => { L.first = L.t = null; L.due = []; });
      const levelAt = (L, eye) => { const r = F.reads(eye)[F.levels.indexOf(L)], uv = [0, 1].map((i) => { const v = r.eye[i] + (at[i] + stirred[i] - eye[i]) * r.per; return Math.floor((v - Math.floor(v)) * F.n); }); return read(L.a, uv[0], uv[1]); };
      const quiet = W.uniforms.uWave.value.slice();
      for (let i = 0; i < quiet.length; i += 4) W.uniforms.uWave.value[i + 2] = 0;   // no waves of the sea's own, to see this alone
      const small = W.small.tiles.map((m) => m.texture);
      let when = 500;
      const go = (eye, stirs, n = 8) => { for (let i = 0; i < n; i++) { F.draw(R, when, eye, [1, 0], i ? [] : stirs); when += 0.02; } };
      go(at, []);
      out.before = F.levels.map((L) => levelAt(L, at)[2]);
      go(at, [[...stirred, 6, 1]]);
      out.fresh = F.levels.map((L) => levelAt(L, at));
      const on = [at[0] + 31.7, at[1] - 12.9];
      go(on, []);
      out.moved = F.levels.map((L) => levelAt(L, on)[2]);
      out.beside = F.levels.map((L) => { const r = F.reads(on)[F.levels.indexOf(L)], uv = [0, 1].map((i) => { const v = r.eye[i] + stirred[i] * r.per; return Math.floor((v - Math.floor(v)) * F.n); }); return read(L.a, uv[0], uv[1])[2]; });
      for (let i = 0; i < 40; i++) { F.draw(R, when, on, [1, 0], []); when += 0.15; }
      out.late = F.levels.map((L) => levelAt(L, on)[2]);
      W.uniforms.uWave.value.set(quiet);
      return out;
    });
    TILES.forEach((tile, k) => {
      const h = spectrum(tile, seen.n, 1845 + 7 * k);
      seen.places.forEach(([x, y], i) => {
        const want = slopeAt(tile, h, seen.n, (x * tile.size) / seen.n, (y * tile.size) / seen.n, seen.t), got = seen.small[k][i];
        want.forEach((v, c) => assert.ok(Math.abs(v - got[c]) < 0.006, `tile ${k}, texel ${x} ${y}, ${['slope east', 'slope north', 'folded east', 'folded north'][c]}: ${got[c]}, and the sum is ${v}`));
      });
    });
    assert.ok(seen.before.every((v) => v < 0.01), `foam before anything stirred it: ${seen.before}`);
    assert.ok(seen.fresh.every((v) => v[0] > 0.3 && v[2] > 0.3), `stirred, and no foam: ${JSON.stringify(seen.fresh)}`);
    assert.ok(seen.moved.every((v, i) => v > 0.8 * seen.fresh[i][2]) && seen.beside.every((v, i) => v < 0.5 * seen.moved[i]), `it went with the eye: ${seen.moved}, beside ${seen.beside}`);
    assert.ok(seen.late.every((v, i) => v < 0.5 * seen.moved[i] && v > 0), `six seconds on it is ${seen.late}`);
    // flown past Mach 1 thirty metres up, over the jets, and high over it all, twice
    const flown = async (stage) => { await p.evaluate(() => { const c = window.orbitSketch.core; c.m._oc_scene(12); c.read(); }); await p.evaluate(`(${HELPER})(${JSON.stringify({ stage, run: 2, eye: { of: 'craft', from: [90, -60, 10], to: [0, 0, 0] } })})`); return p.evaluate(() => {
      const s = window.orbitSketch.ctx.sea, sum = (all, n) => { const a = all.slice(0, 4 * n); let h = 2166136261; for (const v of new Uint8Array(a.buffer)) h = Math.imul(h ^ v, 16777619) >>> 0; return h; }, out = { walls: s.walls.mesh.visible && s.walls.next, spray: s.spray.mesh.visible, puffs: s.spray.count, dish: s.water.uniforms.uDish.value.map((v) => v.w), same: [sum(s.spray.data[0].array, s.spray.count), sum(s.spray.data[1].array, s.spray.count), sum(s.walls.data[1].array, s.walls.next)] };
      s.spray.clear(); s.walls.clear(); s.spray.count = 0; s.spray.next = 0; s.spray.owedJet = []; s.spray.owedWall = 0; s.spray.from = null; s.t = undefined; s.was = null;
      return out;
    }); };
    const at = [-3000, -3000], fast = { at, up: 30, course: 320, nose: 3, fast: 347, mach: 1.02, lever: 1 }, still = { at, up: 13, course: 250, nose: 3, lever: 0.62, swivel: 90 };
    const loud = await flown(fast), hung = await flown(still), high = await flown({ ...fast, up: 900 }), hungHigh = await flown({ ...still, up: 300 });
    assert.deepEqual(await flown(fast), loud, 'flown again, the same flight raises other water');
    assert.deepEqual(await flown(still), hung, 'hung there again, it raises other water');
    assert.ok(loud.walls > 60 && loud.spray, `no walls behind it: ${JSON.stringify(loud)}`);
    assert.ok(hung.puffs > 100 && !hung.walls && hung.dish[0] > 0.3 && hung.dish[1] > 0, `its jets strike the water, and: ${JSON.stringify(hung)}`);
    for (const h of [high, hungHigh]) assert.ok(!h.walls && h.puffs === 0 && h.dish.every((v) => v === 0), `high over it, it raises: ${JSON.stringify(h)}`);
    assert.deepEqual(errors, []);
  } finally { await b.close(); }
});
