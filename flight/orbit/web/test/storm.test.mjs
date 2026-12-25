// The Gulf's storm on the page (src/storm*.js) is the core's (core/storm.cpp, orbit_storm.h): the same readouts by the same names, the same shape,
// cloud where the core says there is cloud; its lightning is the seed's and the clock's; and in the built page it is drawn where it stands and nowhere
// else, with nobody kept waiting for a shader of its. The first tests need the core as WebAssembly, the last the built page and Playwright's Chromium. MIT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { RE } from '../src/frames.js';
import { SCENE } from '../src/scenes-cards.js';
import { CORE_RATE, FLASH, PART, RAIN, SHAPE_OUT, STORM_OUT, bandAt, flashesAt, inLevel, levelAt, placeIn, roundOf, shapeAt, shapeOf } from '../src/storm-level.js';
import { HELPER, SHOTS } from '../tools/storm.mjs';

const here = dirname(fileURLToPath(import.meta.url)), require = createRequire(import.meta.url);
const built = resolve(process.env.ORBIT_CORE || join(here, '..', '..', 'build-wasm', 'orbit_core.js')), page = resolve(process.env.ORBIT_PAGE || join(here, '..', '..', 'build-web', 'index.html'));
const noCore = !existsSync(built) && `no module at ${built}: build it first`;
const header = readFileSync(join(here, '..', '..', 'core', 'orbit_storm.h'), 'utf8'), source = readFileSync(join(here, '..', '..', 'core', 'storm.cpp'), 'utf8');
const define = (n) => Number(header.match(new RegExp(`#define ${n}\\s+\\(?(-?[\\d.]+)`))[1]);
const camel = (s) => s.toLowerCase().replace(/_([a-z0-9])/g, (_, c) => c.toUpperCase());
const names = (from, to, prefix) => [...header.slice(header.indexOf(`${from} = 0`), header.indexOf(to, header.indexOf(`${from} = 0`))).replace(/\/\*[\s\S]*?\*\//g, '').matchAll(new RegExp(`\\b${prefix}([A-Z0-9_]+)\\b`, 'g'))].map((m) => camel(m[1]));
const dice = (n) => { let a = n >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const D = Math.PI / 180;

async function core() {
  const m = await require(built)();
  m._oc_reset(32.91569901, -97.02600098, 180.3);
  const at = m._oc_storm_shape_out() / 8, S = shapeOf(Array.from(m.HEAPF64.subarray(at, at + m._oc_storm_shape_out_len()))), ptr = m._malloc(64);
  // the storm at a place of its own level (r from its middle as it is at t, th round from east, h up): the core's eight numbers and the part
  const lat0 = define('OC_STORM_LAT'), lon0 = define('OC_STORM_LON'), course = define('OC_STORM_COURSE_DEG') * D, speed = define('OC_STORM_SPEED_MS');
  const middle = (t) => { const L = levelAt(lat0, lon0), d = (speed * t) / RE, way = L.n.map((v, i) => v * Math.cos(course) + L.e[i] * Math.sin(course)), u = L.u.map((v, i) => v * Math.cos(d) + way[i] * Math.sin(d)); return levelAt(Math.asin(u[2]) / D, Math.atan2(u[1], u[0]) / D); };
  const at8 = (r, th, h, t) => {
    const L = middle(t), P = placeIn(r, th, h), e = [0, 1, 2].map((i) => L.e[i] * P[0] + L.n[i] * P[1] + L.u[i] * P[2]), n = Math.hypot(...e);
    const part = m._oc_storm_at(Math.asin(e[2] / n) / D, Math.atan2(e[1], e[0]) / D, h, t, ptr), o = Array.from(m.HEAPF64.subarray(ptr / 8, ptr / 8 + 8));
    return { part, e: o[0], n: o[1], u: o[2], rain: o[6], cloud: o[7] };
  };
  return { m, S, at8 };
}

test('its readouts, its shape\'s numbers and its parts are orbit_storm.h\'s, by name and in order', () => {
  assert.deepEqual(STORM_OUT, names('OC_STORM_ON', 'OC_STORM_COUNT', 'OC_STORM_').map((n) => ({ bearingDeg: 'bearing', fromDeg: 'from' })[n] || n));
  assert.deepEqual(SHAPE_OUT, names('OC_STORM_SHAPE_RMAX0', 'OC_STORM_SHAPE_COUNT', 'OC_STORM_SHAPE_'));
  assert.deepEqual(PART, { none: 0, bands: 1, wall: 2, eye: 3 });
  for (const [k, v] of Object.entries({ NONE: 0, BANDS: 1, WALL: 2, EYE: 3 })) assert.match(header, new RegExp(`OC_STORM_IN_${k} = ${v}\\b`));
  assert.equal(SCENE.storm, Number(readFileSync(join(here, '..', '..', 'core', 'orbit_scene.h'), 'utf8').match(/OC_SCENE_STORM = (\d+)/)[1]));
  // how fast the wall's cores go round, which the billows go round with
  const [, share] = source.match(/const double CORE_RATE = ([\d.]+) \* VMAX \/ OC_STORM_RMAX_M;/);
  assert.ok(Math.abs(CORE_RATE - (Number(share) * define('OC_STORM_VMAX_MS')) / define('OC_STORM_RMAX_M')) < 1e-12);
});

test('the shape the page draws from is the core\'s: its numbers are the core\'s, and where the page has cloud the core has it', { skip: noCore }, async () => {
  const { S, at8 } = await core(), r = dice(5);
  assert.equal(S.rmax0 + 3000 * S.lean, define('OC_STORM_RMAX_M'));
  assert.equal(S.vmax, define('OC_STORM_VMAX_MS'));
  assert.equal(S.end, define('OC_STORM_END_M'));
  assert.ok(S.bands === 3 && S.top === 15000 && S.moatOut > S.moatIn && S.canopyWhole > 5e4, JSON.stringify(S));
  let worst = 0, some = [0, 0, 0, 0];
  for (let i = 0; i < 4000; i++) {
    const rr = 262000 * r() ** 0.7, th = 2 * Math.PI * r(), h = 16500 * r(), t = 0;
    const shape = shapeAt(S, rr, th, h), mine = Math.max(...shape), its = at8(rr, th, h, t).cloud;
    worst = Math.max(worst, Math.abs(mine - its));
    shape.forEach((v, k) => { if (v > 0.25) some[k]++; });
  }
  assert.ok(worst < 1e-6, `the page's cloud is off the core's by ${worst}`);
  assert.ok(some.every((n) => n > 40), `places with a wall, a band, the grey and the canopy among them: ${some}`);
  // and the bands, as they have turned by a later moment: the page's sum with the core's turn is where the core's rain is
  const later = 900, turned = { ...S, bandTurn: S.bandTurn + S.bandRate * later };
  let agree = 0, n = 0;
  for (let i = 0; i < 2000; i++) {
    const rr = 60000 + 120000 * r(), th = 2 * Math.PI * r(), band = bandAt(turned, rr, th), rain = at8(rr, th, 2000, later).rain;
    if (band > 0.8 || band < 0.05) { n++; if ((band > 0.8) === (rain > 20)) agree++; }
  }
  assert.ok(n > 800 && agree === n, `${agree} of ${n} places in a band or well out of one`);
});

test('places of its level go there and back', () => {
  const L = levelAt(26.72, -92.57);
  assert.ok(Math.abs(Math.hypot(...L.e) - 1) < 1e-12 && Math.abs(L.e[2]) < 1e-12 && L.n[2] > 0.8);
  for (const [r, th, h] of [[0, 0, 0], [24000, 1, 3000], [200000, -2.5, 15000], [259000, 3.1, 10]]) {
    const back = roundOf(placeIn(r, th, h));
    assert.ok(Math.abs(back.r - r) < 1e-6 && Math.abs(back.h - h) < 1e-6 && (r === 0 || Math.abs(Math.atan2(Math.sin(back.th - th), Math.cos(back.th - th))) < 1e-9), JSON.stringify(back));
  }
  const p = [1, 2, 3].map((k) => L.e[k - 1] * 5 + L.n[k - 1] * 7 + L.u[k - 1] * 9);
  assert.ok(inLevel(L, p).every((v, i) => Math.abs(v - [5, 7, 9][i]) < 1e-12));
});

test('its lightning is the seed\'s and the clock\'s: the same again, most of it in the bands, a flash a quarter to half a second long', { skip: noCore }, async () => {
  const { S, at8 } = await core();
  assert.deepEqual(flashesAt(S, 123.456), flashesAt(S, 123.456));
  assert.notDeepEqual(flashesAt({ ...S, seed: S.seed + 1 }, 123.456, 3), flashesAt(S, 123.456, 3));
  const seen = new Map();
  for (let t = 600; t < 900; t += 0.05) for (const f of flashesAt({ ...S, bandTurn: S.bandTurn + S.bandRate * t }, t)) if (f.bright > 0) { const was = seen.get(f.id) || { first: t, last: t, f, most: 0 }; was.last = t; was.most = Math.max(was.most, f.bright); seen.set(f.id, was); }
  const all = [...seen.values()], wall = all.filter((x) => x.f.wall), bands = all.filter((x) => !x.f.wall);
  assert.ok(Math.abs(bands.length / 300 - (FLASH.perSecond - 1) * FLASH.bandOdds) < 0.25, `${bands.length} in the bands in five minutes`);
  assert.ok(wall.length >= 5 && wall.length <= 30, `${wall.length} in the wall in five minutes`);   // one every 20 s or so
  for (const x of all) {
    assert.ok(x.last - x.first <= 0.5 + 1e-9 && x.f.long >= 0.25 && x.f.long <= 0.5 && x.most <= 1, `a flash of ${x.last - x.first} s`);
    assert.ok(x.f.h >= 4000 && x.f.h <= 9000);
  }
  // where a flash is, there is the cloud it lights: a band's in a band, the wall's in the wall
  let inCloud = 0;
  for (const x of all) { const c = at8(x.f.r, x.f.th, x.f.h, x.f.t0); if (x.f.wall ? c.part === PART.wall : c.cloud > 0.5) inCloud++; }
  assert.ok(inCloud > 0.9 * all.length, `${inCloud} of ${all.length} flashes are in cloud`);
  // and after it is over it is still to be asked for, by whoever hears it later
  const one = all[0], after = flashesAt({ ...S, bandTurn: S.bandTurn + S.bandRate * (one.f.t0 + 3) }, one.f.t0 + 3, 4).find((f) => f.id === one.f.id);
  assert.ok(after && after.bright === 0 && Math.abs(after.r - one.f.r) < 1 && after.t0 === one.f.t0, 'a flash three seconds old is not among those begun in the last four');
});

test('rain is drawn by how hard it rains: all of it from fifty millimetres an hour, and a tier has no fewer drops than the one under it', () => {
  assert.ok(RAIN.full === 50 && RAIN.box >= 40 && RAIN.shutter > 0.005 && RAIN.shutter < 0.03);
  const tiers = ['low', 'medium', 'high', 'ultra'].map((t) => RAIN.counts[t]);
  for (let i = 1; i < tiers.length; i++) assert.ok(tiers[i].every((n, k) => n >= tiers[i - 1][k]), `${tiers[i]} after ${tiers[i - 1]}`);
  assert.deepEqual(tiers[0].slice(1), [0, 0], 'at low there is none on the lens nor over the craft');
});

function browser() {
  let pw = null;
  try { pw = require('playwright'); } catch { try { pw = require(join(execSync('npm root -g', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(), 'playwright')); } catch { /* skipped */ } }
  return pw && pw.chromium;
}
const chromium = existsSync(page) ? browser() : null, noPage = !chromium && 'needs the built page and Playwright\'s Chromium';
const ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
const frames = '(n) => new Promise((done) => { let left = n; const tick = () => { if (--left > 0) requestAnimationFrame(tick); else { const gl = window.orbitSketch.renderer.getContext(), px = new Uint8Array(4); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); done(true); } }; requestAnimationFrame(tick); })';
// How much the storm's own pass hides along the middle column of the picture, from its top to its bottom, in twelve steps: 0 clear, 1 cloud.
const column = `() => { const o = window.orbitSketch, c = o.ctx.storm.cloud, t = c.target, px = new Uint16Array(t.width * t.height * 4); o.renderer.readRenderTargetPixels(t, 0, 0, t.width, t.height, px);
  const half = (h) => { const e = (h >> 10) & 31, m = h & 1023; return e === 0 ? m * 2 ** -24 : (1 + m / 1024) * 2 ** (e - 15); }, out = [];
  for (let k = 0; k < 12; k++) { const y = Math.round((t.height - 1) * (1 - k / 11)); out.push(Number(half(px[(y * t.width + (t.width >> 1)) * 4 + 3]).toFixed(2))); }
  return out; }`;

for (const tier of ['low', 'medium']) test(`in the page, ${tier}: the storm is drawn where the core has it: the wall across the eye and clear sky over it, murk in the bands, rain where it rains, and nothing of it at the runway`, { skip: noPage, timeout: 900000 }, async () => {
  const b = await chromium.launch({ args: ARGS });
  try {
    const p = await b.newPage({ viewport: { width: 320, height: 180 } }), errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 1500)); });
    await p.goto(`${pathToFileURL(page).href}?q=${tier}&res=fixed&scene=storm&guard=off`, { timeout: 300000 });
    await p.waitForFunction(() => window.orbitSketch && window.orbitSketch.ctx.storm && window.orbitSketch.ctx.storm.cloud, null, { timeout: 300000 });
    const stage = async (shot) => { await p.evaluate(`(${HELPER})(${JSON.stringify({ ...shot, step: 0 })})`); await p.evaluate(`(${frames})(4)`); };
    const state = () => p.evaluate(() => { const s = window.orbitSketch.ctx.storm; return { seen: s.seen, part: s.k.part, rain: s.rain.shown, near: s.nearBy ? s.nearBy.thick : 0 }; });
    // at its start point: in the bands, in rain, and what is ahead is hidden
    await p.evaluate(`(${frames})(4)`);
    const start = await state(), murk = await p.evaluate(`(${column})()`);
    assert.ok(start.seen && start.part === 1 && start.rain > 0.2 && start.near > 0, JSON.stringify(start));
    assert.ok(murk.slice(0, 6).every((a) => a > 0.6), `in the bands the sky is hidden: ${murk}`);
    // in the eye, looking level at the wall across it and then straight up
    await stage({ stage: { out: 6, from: 320, up: 3000, course: 140, fast: 200 }, eye: { from: [0, 0, 30], to: [600, -720, 30], fov: 50 } });
    const eye = await state(), across = await p.evaluate(`(${column})()`);
    assert.ok(eye.seen && eye.part === 3 && eye.rain === 0 && eye.near === 0, JSON.stringify(eye));
    assert.ok(across[5] > 0.95 && across[4] > 0.95, `the wall stands across the eye: ${across}`);
    await stage({ stage: { out: 6, from: 320, up: 3000, course: 140, fast: 200 }, eye: { from: [0, 0, 30], to: [20, -24, 1000], fov: 50 } });
    const up = await p.evaluate(`(${column})()`);
    assert.ok(up.every((a) => a < 0.02), `and over it the sky is clear: ${up}`);
    // in the wall: cloud all round, and the craft still to be seen through what little of it is nearer
    await stage(SHOTS.wall);
    const wall = await state(), dark = await p.evaluate(`(${column})()`);
    assert.ok(wall.part === 2 && wall.near > 0.005 && wall.rain > 0.5 && dark.every((a) => a > 0.97), `${JSON.stringify(wall)} ${dark}`);
    // and at the runway nothing of it is seen, nor is its pass drawn
    assert.deepEqual(errors, []);
    // (in a page of its own: the craft put in the wall stays put)
    const q = await b.newPage({ viewport: { width: 320, height: 180 } });
    q.on('pageerror', (e) => errors.push(e.message));
    await q.goto(`${pathToFileURL(page).href}?q=${tier}&res=fixed&scene=runway&guard=off`, { timeout: 300000 });
    await q.waitForFunction(() => window.orbitSketch && window.orbitSketch.ctx.storm, null, { timeout: 300000 });
    const home = await q.evaluate(async () => {
      const o = window.orbitSketch, s = o.ctx.storm;
      let drawn = 0;
      const over = s.over.bind(s);
      s.over = (ctx) => { if (s.seen) drawn++; return over(ctx); };
      for (let i = 0; i < 6; i++) await new Promise((done) => requestAnimationFrame(done));
      return { on: s.k.on, near: s.k.near, seen: s.seen, drawn, rain: s.rain ? s.rain.shown : 0 };
    });
    assert.deepEqual(home, { on: 1, near: 0, seen: false, drawn: 0, rain: 0 });
    assert.deepEqual(errors, []);
  } finally { await b.close(); }
});

// As speed-page.test.mjs has it for the other places: a compiler as slow as Windows', and nobody kept waiting.
const METER = readFileSync(join(here, '..', '..', 'tools', 'gl-meter.js'), 'utf8');
for (const tier of ['low', 'medium']) test(`${tier}: straight to the storm, and there from the runway: nobody waits for a shader of its`, { skip: noPage, timeout: 900000 }, async () => {
  const b = await chromium.launch({ args: ARGS });
  try {
    const open = async (query) => {
      const p = await b.newPage({ viewport: { width: 640, height: 360 } }), errors = [];
      p.setDefaultTimeout(240000);
      p.on('pageerror', (e) => errors.push(e.message));
      await p.addInitScript({ content: `${METER}\nglMeter.dry = true; glMeter.keep = 20000; glMeter.slow({ threads: 4, share: 0.3, other: (chars) => 30 + chars / 40 });` });
      await p.goto(`${pathToFileURL(page).href}?${query}&res=fixed`, { timeout: 240000 });
      await p.waitForFunction(() => window.orbitSketch || /^Failed/.test((document.querySelector('#status') || {}).textContent || ''), null, { timeout: 240000 });
      await p.evaluate(() => {
        const next = () => new Promise((done) => requestAnimationFrame(done)), o = window.orbitSketch;
        window.idle = async (n) => { for (let i = 0; i < n; i++) await next(); };
        window.drawn = async () => { let n = 0; await next(); await next(); while ((o.state.held || o.state.whole === false) && n++ < 6000) await next(); return n < 6000; };
        window.made = async () => { let n = 0; for (let quiet = 0; quiet < 60 && n++ < 9000;) { await next(); quiet = o.warmer.left === 0 && !o.ring.stale ? quiet + 1 : 0; } return n < 9000; };
      });
      return { p, errors };
    };
    const waits = (p) => p.evaluate(() => window.glMeter.blocked.map((x) => `${x.who || x.name}, ${Math.round(x.ms)} ms, frame ${x.frame}`));
    const ready = (p) => p.evaluate(() => { const o = window.orbitSketch, s = o.ctx.storm; return Boolean(s.cloud) && [...s.cloud.materials, ...s.rain.materials].every((m) => o.ctx.ready(m)); });
    let { p, errors } = await open(`q=${tier}&warm&scene=storm`);
    assert.ok(await p.evaluate(() => window.drawn()), 'the storm\'s start point is drawn');
    await p.evaluate(() => window.idle(25));
    assert.deepEqual(await waits(p), [], 'straight to the storm');
    assert.ok(await p.evaluate(() => window.made()), 'all is made ahead in the end');
    assert.ok(await ready(p), 'its shaders are made');
    assert.deepEqual(errors, []);
    await p.close();
    ({ p, errors } = await open(`q=${tier}&warm`));
    assert.ok(await p.evaluate(() => window.drawn()), 'the first picture comes');
    await p.evaluate(() => window.orbitSketch.command('scene-storm'));
    assert.ok(await p.evaluate(() => window.drawn()), 'the storm is drawn');
    await p.evaluate(() => window.idle(25));
    assert.deepEqual(await waits(p), [], 'START AT storm, at once');
    assert.deepEqual(errors, []);
  } finally { await b.close(); }
});
