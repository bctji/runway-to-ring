// Mach 1 in the built page, as a person gets it. The first time, with time running at fifty times, it comes down to one to one of
// itself and no frame jumps it; the Mach number counts up, the instruments step back, the cloud is on the craft; and then two blows, the
// nose's and the tail's, each as its shell goes over the eye, a third to half a second apart, the words struck with the second; the
// chase camera falls behind and is back; then time runs on as it was set. A second passage in the same flight is all of that again but
// the words and the camera's move, and a craft that only hangs on Mach 1 does not boom each time. Low down the ground is struck
// too. The V key has a place on the ground, and there the caption counts down to the core's own hour. Software drawing, so the
// picture is small. Build first (tools/build.mjs). Skipped without a built page or without Playwright and its Chromium. MIT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crewLook } from '../src/crew-shots.js';
import { HOURS } from '../src/hours.js';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { lowPass } from '../tools/boom-pilot.mjs';

const require = createRequire(import.meta.url);
const page = new URL('../../build-web/index.html', import.meta.url);
let chromium = null;
try { ({ chromium } = require('playwright')); } catch { /* not installed here */ }
const why = !existsSync(fileURLToPath(page)) ? 'no built page: run tools/build.mjs' : !chromium ? 'Playwright is not installed' : false;
const ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];

async function open(browser, query, options = {}) {
  const p = await browser.newPage({ viewport: { width: 480, height: 270 }, ...options }), errors = [];
  p.setDefaultTimeout(240000);
  p.on('pageerror', (e) => errors.push(e.message));
  await p.goto(`${page.href}?q=low&res=fixed&${query}`, { timeout: 240000 });
  await p.waitForFunction(() => window.orbitSketch, null, { timeout: 240000 });
  return { p, errors };
}

test('the first passage: time held at one to one, the cloud, two blows, the words with the second, and time given back', { skip: why, timeout: 600000 }, async () => {
  const browser = await chromium.launch({ args: ARGS });
  const watchdog = setTimeout(() => { browser.close().catch(() => {}); }, 580000);
  try {
    const { p, errors } = await open(browser, `at=70&date=${HOURS.runway}`);   // in the light the flight from the runway has
    // every drawn frame from here to a dozen seconds past Mach 1, as it was
    const seen = await p.evaluate(() => new Promise((done) => {
      const o = window.orbitSketch, b = o.ctx.boom, out = [], strikes = [], blows = [], was = b.strike, wasBy = b.struckBy, title = document.getElementById('mach'), hud = document.getElementById('hud');
      b.strike = function (ctx, h) { strikes.push({ t: h.t, which: h.which, dp: h.dp }); return was.call(this, ctx, h); };
      b.struckBy = function (ctx, h) { blows.push({ t: h.t, which: h.which, k: h.k }); return wasBy.call(this, ctx, h); };
      o.state.warp = 50;
      const look = () => {
        const s = o.core.s, k = o.core.boom, d = [0, 1, 2].map((i) => o.ctx.cam[i] - o.ctx.P[i]), at = o.ctx.camera.position.clone().set(...o.ctx.rel(o.ctx.P)).project(o.ctx.camera);
        out.push({
          t: s.t, M: k.mach, n: k.crossings, x: k.crossT, running: o.state.running, words: Number(title.style.opacity), title: title.firstChild?.textContent || '', side: title.className, line: title.lastChild?.textContent || '', far: Math.hypot(...d),
          across: at.x, up: at.y, ahead: at.z < 1, hush: hud.classList.contains('hush'), cloud: Boolean(b.vapour && b.vapour.mesh.visible), torn: Boolean(b.torn && b.torn.mesh.visible), off: b.vapour && b.vapour.mesh.visible ? b.vapour.depth.camera.quaternion.angleTo(o.ctx.camera.quaternion) : 0, s: { auto: s.auto, phase: s.phase, alt: s.alt, vorb: s.vorb },
        });
        if (k.crossings > 0 && s.t > k.crossT + 12) done({ out, strikes, blows, warp: o.state.warp }); else requestAnimationFrame(look);
      };
      requestAnimationFrame(look);
    }));
    const { out, strikes, blows } = seen, at = out.find((f) => f.n > 0), cross = at.x, near = out.filter((f) => f.t > cross - 3 && f.t < cross + 5.5);
    console.log(`  ${out.length} frames; Mach 1 at ${cross.toFixed(2)} s; ${blows.map((s) => `the ${s.which}'s blow ${(s.t - cross).toFixed(2)} s after`).join(', ')}`);
    assert.ok(out[2].running > 10, `at the start time ran at ${out[2].running}`);
    assert.ok(near.every((f) => f.running === 1), `about Mach 1 it ran at ${[...new Set(near.map((f) => f.running))]}`);
    for (let i = 1; i < near.length; i++) assert.ok(near[i].t - near[i - 1].t < 0.3, `a frame of ${(near[i].t - near[i - 1].t).toFixed(2)} s`);
    assert.ok(out.filter((f) => f.M > 0.9 && f.M < 1).every((f) => f.running <= 1), 'the buffet was hurried');
    assert.deepEqual(blows.map((b) => b.which), ['nose', 'tail'], `the blows: ${JSON.stringify(blows)}`);
    // before it the number counts up; the words come with it and not before, one line and then the next
    const before = out.filter((f) => f.t < cross && f.words > 0.5), up = out.filter((f) => f.title === 'MACH 1' && f.words > 0.95);
    assert.ok(before.length > 5 && before.every((f) => /^0\.9\d\d$/.test(f.title)), `before it: ${[...new Set(before.map((f) => f.title))].slice(-3)}`);
    assert.ok(up.length > 0 && up[0].t >= blows[1].t - 0.08 && up[0].t - blows[1].t < 0.4 && up[up.length - 1].t - cross < 7, 'the words were early, late, or stayed');
    assert.deepEqual([...new Set(up.map((f) => f.line).filter(Boolean))], ['7,455 m up, −33 °C', 'sound goes 310 m/s here, 340 at the runway']);
    assert.equal(new Set(up.map((f) => f.side)).size, 1, 'the words went from one side to the other');
    // the instruments step back for it, and are back
    assert.ok(out.filter((f) => f.t > cross && f.t < cross + 4).every((f) => f.hush) && !out[out.length - 1].hush, 'the instruments stayed, or did not come back');
    // the two shells go over the eye, the nose's and then the tail's, a third to half a second apart; and what stands on the craft
    // after does not strike it again as the camera catches up
    const apart = blows[1].t - blows[0].t;
    assert.ok(blows[0].t > cross + 0.05 && blows[0].t < cross + 0.45 && apart > 0.3 && apart < 0.55, `${(blows[0].t - cross).toFixed(2)} s after Mach 1, ${apart.toFixed(2)} s apart`);
    assert.ok(blows.every((b) => b.k > 0.7) && strikes.filter((s) => s.t - cross < 5).length === 0, 'softly, or more than twice');
    // the cloud is on the craft before it and through it, some of it is left behind, and after the calm there is none
    const when = (list) => list.map((f) => `${(f.t - cross).toFixed(2)} s, Mach ${f.M.toFixed(3)}`).slice(0, 4).join('; '), none = out.filter((f) => f.M > 0.955 && f.t < cross + 1 && !f.cloud), left = out.filter((f) => f.t > cross + 1.7 && (f.cloud || f.torn));
    assert.equal(when(none), '', 'no cloud on the craft');
    assert.ok(out.some((f) => f.torn && f.t < cross + 0.5), 'none of it is left behind');
    assert.equal(when(left), '', 'cloud in the calm');
    // and it knows where the craft is seen, however hard the eye is shaken: it is thin there (the craft had a hole of its shape beside it)
    const off = Math.max(...out.map((f) => f.off));
    assert.ok(off < 1e-3, `the cloud has the craft ${(off * 57.3).toFixed(2)} degrees from where it is seen`);
    // the craft is in the picture all through; the camera falls behind, and is back
    assert.ok(out.filter((f) => f.t > cross - 1 && f.t < cross + 3).every((f) => f.ahead && Math.abs(f.across) < 0.98 && Math.abs(f.up) < 0.98), 'the craft leaves the picture');
    const most = Math.max(...near.map((f) => f.far)), last = out[out.length - 1], own = crewLook(last.s).dist;   // back where the crew's own shot has it (crew-shots.js)
    assert.ok(most > 100 && Math.abs(last.far - own) < 3, `it fell ${most.toFixed(0)} m behind and ended ${last.far.toFixed(0)} m off, for ${own.toFixed(0)}`);
    assert.ok(seen.warp === 50 && out[out.length - 1].running > 10, `time was not given back: ${out[out.length - 1].running}`);
    assert.deepEqual(errors, []);
    await p.close();
  } finally {
    clearTimeout(watchdog);
    await browser.close().catch(() => {});
  }
});

// The brief's own words: "every time the craft goes from under the speed of sound to over it".
test('the very step of Mach 1 has its cloud: the core counts a passage one step late, and the page does not wait for it', { skip: why, timeout: 300000 }, async () => {
  const browser = await chromium.launch({ args: ARGS });
  const watchdog = setTimeout(() => { browser.close().catch(() => {}); }, 280000);
  try {
    const { p, errors } = await open(browser, 'at=80');   // the page flies on by itself until it is told to stand: nineteen seconds before Mach 1
    const seen = await p.evaluate(async () => {
      const o = window.orbitSketch, k = o.core.boom, b = o.ctx.boom, frame = () => new Promise((d) => requestAnimationFrame(() => d())), out = [];
      o.state.warp = 0;
      if (k.crossings > 0) return `the page was so long in starting that Mach 1 was past, at ${o.core.s.t.toFixed(1)} s`;
      while (k.mach < 0.9985) { o.core.step(10); await frame(); }
      await frame();
      const look = () => out.push({ M: k.mach, n: k.crossings, cloud: Boolean(b.vapour && b.vapour.mesh.visible) });
      for (let i = 0; i < 60 && !(k.mach >= 1); i++) { o.core.step(1); await frame(); await frame(); look(); }   // a frame for every step of the core's
      for (let i = 0; i < 3; i++) { o.core.step(1); await frame(); await frame(); look(); }
      return out;
    });
    assert.ok(Array.isArray(seen), seen);
    const over = seen.findIndex((f) => f.M >= 1);
    console.log(`  ${seen.slice(over - 1).map((f) => `Mach ${f.M.toFixed(5)}, ${f.n} counted, ${f.cloud ? 'cloud' : 'none'}`).join('; ')}`);
    assert.ok(over > 0 && seen.length === over + 4 && seen[seen.length - 1].n === 1, 'it did not go through Mach 1 here');
    assert.ok(seen.every((f) => f.cloud), 'a frame of the passage has no cloud');
    assert.deepEqual(errors, []);
    await p.close();
  } finally {
    clearTimeout(watchdog);
    await browser.close().catch(() => {});
  }
});

test('from plain behind in the crew\'s steep climb, for somebody who asks for less motion, the two are as far apart as from beside', { skip: why, timeout: 300000 }, async () => {
  const browser = await chromium.launch({ args: ARGS });
  const watchdog = setTimeout(() => { browser.close().catch(() => {}); }, 280000);
  try {
    const { p, errors } = await open(browser, 'at=80', { reducedMotion: 'reduce' });
    const got = await p.evaluate(async () => {
      const o = window.orbitSketch, k = o.core.boom, s = o.core.s, b = o.ctx.boom, frame = () => new Promise((d) => requestAnimationFrame(() => d())), blows = [], was = b.struckBy;
      o.state.warp = 0;
      b.struckBy = function (ctx, x) { blows.push({ t: x.t - k.crossT, which: x.which }); return was.call(this, ctx, x); };
      while (k.mach < 0.995) { o.core.step(10); await frame(); }
      while (!(k.crossings > 0 && s.t > k.crossT + 1.2)) { o.core.step(2); await frame(); }
      return { blows, calm: b.calm, eye: Boolean(b.eye) };
    });
    console.log(`  ${got.blows.map((q) => `the ${q.which}'s ${q.t.toFixed(2)} s after Mach 1`).join(', ')}`);
    assert.ok(got.calm && !got.eye, 'the camera made its own move all the same');
    assert.deepEqual(got.blows.map((q) => q.which), ['nose', 'tail']);
    const apart = got.blows[1].t - got.blows[0].t;
    assert.ok(apart > 0.33 && apart < 0.45, `${apart.toFixed(2)} s apart`);
    assert.deepEqual(errors, []);
    await p.close();
  } finally {
    clearTimeout(watchdog);
    await browser.close().catch(() => {});
  }
});

test('a second passage in the same flight is the whole event again, but for the words; down through Mach 1 between them there is one blow, a softer one; and a craft that hangs on Mach 1 does not boom each time', { skip: why, timeout: 600000 }, async () => {
  const browser = await chromium.launch({ args: ARGS });
  const watchdog = setTimeout(() => { browser.close().catch(() => {}); }, 580000);
  try {
    const { p, errors } = await open(browser, '');
    const got = await p.evaluate(async (pilot) => {
      const o = window.orbitSketch, s = o.core.s, k = o.core.boom, b = o.ctx.boom, h = o.ctx.input.hands, frame = () => new Promise((done) => requestAnimationFrame(() => done())), out = [], blows = [], was = b.struckBy;
      o.state.warp = 0;
      b.struckBy = function (ctx, x) { blows.push({ t: x.t, which: x.which, k: x.k, n: k.crossings, up: b.event.up }); return was.call(this, ctx, x); };
      const fly = (0, eval)(`(${pilot})`)(o.core, h, { alt: 300, hdg: 150 }), slow = () => { fly(0); h.throttle = 0.45; o.core.controls(h); o.core.step(5); };   // gently: three seconds from Mach 1 to where the core is sure of it
      while (s.t < 200 && k.mach < 0.95) fly(5);
      for (const until of [() => k.crossings === 1 && s.t > k.crossT + 1.4, null, () => k.crossings === 2 && s.t > k.crossT + 3]) {
        if (!until) { while (k.mach > 0.93 && s.t < 400) { slow(); if (Math.abs(k.mach - 0.985) < 0.03 || s.t % 0.5 < 0.1) await frame(); } continue; }
        while (!until() && s.t < 400) {
          fly(5);
          await frame();
          out.push({ t: s.t - k.crossT, n: k.crossings, M: k.mach, first: Boolean(b.event && b.event.first), up: Boolean(b.event && b.event.up), k: b.event ? b.event.k * b.event.air : 0, cloud: b.vapour.mesh.visible, flank: Boolean(b.eye), slow: b.slow(o.ctx), words: Number(document.getElementById('mach').style.opacity) > 0.05 ? document.getElementById('mach').firstChild?.textContent : '', hush: document.getElementById('hud').classList.contains('hush') });
        }
      }
      const two = { crossings: k.crossings, downs: k.downs, crashed: s.crashed };
      // the same part, given a craft that wavers a two-thousandth either side of Mach 1, three times a second
      const w = Object.create(b), ctx = { ...o.ctx, state: { ...o.ctx.state, skipping: false }, core: { boom: { ...k } }, s: { ...s } };
      Object.assign(w, { seen: 10, least: 2, lastFull: -1e9, shells: [] });
      const made = [];
      for (let i = 0; i < 12; i++) { const up = i % 2 === 1; Object.assign(ctx.core.boom, { crossings: 5 + Math.floor((i + 1) / 2), downs: 5 + Math.floor((i + 2) / 2), crossUp: up ? 1 : 0, crossT: s.t }); w.shells = []; w.crossings(ctx, 'chase'); if (up) made.push(w.shells.length ? w.shells[0].hard : 0); w.least = Math.min(w.least, up ? 1.0005 : 0.9995); }
      return { out, blows, two, made };
    }, lowPass.toString());
    const { out, blows } = got, second = out.filter((f) => f.n === 2 && f.t < 3), before = out.filter((f) => f.n === 1 && !f.first === false && f.M < 1 && f.M > 0.985);
    console.log(`  ${blows.map((b) => `${b.up ? `passage ${b.n}` : 'down'}: the ${b.which}'s, ${b.k.toFixed(2)}`).join('; ')}; hanging on it: ${got.made.map((v) => v.toFixed(2)).join(' ')}`);
    assert.ok(got.two.crossings === 2 && got.two.downs === 1 && got.two.crashed === 0, JSON.stringify(got.two));
    for (const n of [1, 2]) {
      const own = blows.filter((b) => b.n === n && b.up);
      assert.deepEqual(own.map((b) => b.which), ['nose', 'tail'], `passage ${n}`);
      assert.ok(own[1].t - own[0].t > 0.3 && own[1].t - own[0].t < 0.55 && own.every((b) => b.k > 0.85), `passage ${n}: ${JSON.stringify(own)}`);
    }
    const down = blows.filter((b) => !b.up);
    assert.ok(down.length === 1 && down[0].k > 0.2 && down[0].k < 0.5, `down through Mach 1: ${JSON.stringify(down)}`);
    assert.ok(second.every((f) => f.k > 0.9 && !f.first) && second.filter((f) => f.t < 0.9).every((f) => f.cloud && f.hush), 'the second is less than the first');
    assert.ok(second.every((f) => f.words !== 'MACH 1') && second.every((f) => !f.flank), 'the words, or the camera\'s move, a second time');
    assert.ok(second.filter((f) => f.t < 2).every((f) => f.slow === 1) && before.every((f) => f.slow <= 1) && second.filter((f) => f.t > 2.4).every((f) => f.slow > 1), 'a clock running fast would run through it');
    assert.ok(got.made.every((v) => v < 0.1), `a craft that hangs on Mach 1 booms: ${got.made}`);
    assert.deepEqual(errors, []);
  } finally {
    clearTimeout(watchdog);
    await browser.close().catch(() => {});
  }
});

// The same from the chase view, by hand at 300 m: the shot of the crossing; then, when the core's first ray lands, the cut to the eye
// beside the path, its own shocks over it, the ground's ring under it; and back.
test('a low pass from the chase view: the second shot, when the ground is struck', { skip: why, timeout: 600000 }, async () => {
  const browser = await chromium.launch({ args: ARGS });
  const watchdog = setTimeout(() => { browser.close().catch(() => {}); }, 580000);
  try {
    const { p, errors } = await open(browser, '');
    const got = await p.evaluate(async (pilot) => {
      const o = window.orbitSketch, s = o.core.s, k = o.core.boom, b = o.ctx.boom, frame = () => new Promise((done) => requestAnimationFrame(() => done())), out = [], hits = [], was = b.strike;
      o.state.warp = 0;
      b.strike = function (ctx, h) { hits.push({ t: h.t, which: h.which }); return was.call(this, ctx, h); };
      const fly = (0, eval)(`(${pilot})`)(o.core, o.ctx.input.hands, { alt: 300, hdg: 150 });
      while (s.t < 200 && k.mach < 0.95) fly(5);
      while (k.crossings === 0 || s.t < k.crossT + 9.6) {
        fly(k.crossings ? 5 : 20);
        await frame();
        const d = [0, 1, 2].map((i) => o.ctx.cam[i] - o.ctx.P[i]), at = o.ctx.camera.position.clone().set(...o.ctx.rel(o.ctx.P)).project(o.ctx.camera);
        if (k.crossings) out.push({ t: s.t - k.crossT, second: Boolean(b.beside), far: Math.hypot(...d), x: at.x, y: at.y, ahead: at.z < 1, lands: b.event?.lands ? b.event.lands - k.crossT : 0, words: document.getElementById('mach').firstChild?.textContent || '', line: Boolean(b.line && b.line.mesh.visible), dust: Boolean(b.ground && b.ground.mesh.visible) });
      }
      return { out, hits: hits.map((h) => ({ ...h, t: h.t - k.crossT })), crashed: s.crashed };
    }, lowPass.toString());
    const { out, hits } = got, shot = out.filter((f) => f.second), lands = shot[0]?.lands;
    console.log(`  the first ray lands ${lands?.toFixed(2)} s after Mach 1; the second shot from ${shot[0]?.t.toFixed(2)} to ${shot[shot.length - 1]?.t.toFixed(2)} s; the shocks over the eye at ${hits.map((h) => h.t.toFixed(2)).join(', ')}`);
    assert.ok(shot.length > 10 && lands > 4 && lands < 8.4 && shot[0].t < lands - 0.7 && shot[shot.length - 1].t > lands + 1.9, 'no second shot, or at another time');
    assert.ok(shot.every((f) => f.ahead && Math.abs(f.x) < 0.95 && Math.abs(f.y) < 1), 'the craft leaves the picture');
    assert.ok(Math.max(...shot.map((f) => f.x)) - Math.min(...shot.map((f) => f.x)) > 0.3, 'it does not go across it');
    assert.ok(shot.filter((f) => f.t > lands + 0.3).every((f) => f.line && f.dust && /^2\.\d kPa on the ground$/.test(f.words)), 'the ground is not struck in it');
    // the moment's own two blows are not of these; those are the shocks that stand on the craft, over the second eye alone
    assert.equal(hits.filter((h) => h.t < 4.5).length, 0);
    const over = hits.filter((h) => h.t >= 4.5), end = shot[shot.length - 1].t;
    assert.deepEqual(over.map((h) => h.which), ['bow', 'tail'], 'over the second: the two that go all the way, once each');
    assert.ok(over[0].t > lands && over[1].t < end - 0.5 && over[1].t - over[0].t > 0.1 && over[1].t - over[0].t < 0.25, 'before the ground is struck, or as the shot ends');
    assert.ok(Math.abs(out[out.length - 1].far - 70) < 3 && got.crashed === 0, 'the chase view is not back');
    assert.deepEqual(errors, []);
  } finally {
    clearTimeout(watchdog);
    await browser.close().catch(() => {});
  }
});

// A pilot low over the fields, watched from the ground: silence and a count while the craft goes by; then, at the core's hour, the
// boom: the picture jolts, the words say what it was, the dust is up; and the horizon was in the picture all the while.
test('a low pass from the ground: the horizon, the count, and the boom at the core\'s hour', { skip: why, timeout: 600000 }, async () => {
  const browser = await chromium.launch({ args: ARGS });
  const watchdog = setTimeout(() => { browser.close().catch(() => {}); }, 580000);
  try {
    const { p, errors } = await open(browser, '');
    const got = await p.evaluate(async (pilot) => {
      const o = window.orbitSketch, s = o.core.s, b = o.ctx.boom, frame = () => new Promise((done) => requestAnimationFrame(() => done())), out = [], hits = [], was = b.strike;
      o.state.warp = 0;
      b.strike = function (ctx, h) { hits.push({ t: h.t, dp: h.dp, which: h.which }); return was.call(this, ctx, h); };
      const fly = (0, eval)(`(${pilot})`)(o.core, o.ctx.input.hands, { alt: 300, hdg: 150 });
      while (s.t < 200 && o.core.boom.mach < 1.03) fly(5);
      for (let i = 0; i < 3; i++) { fly(5); await frame(); }
      o.state.view = o.ctx.VIEWS.indexOf('from the ground');
      let due = 0;
      for (let i = 0; i < 160; i++) {
        fly(i < 14 ? 20 : 5);
        await frame();
        const h = b.heard, up = o.ctx.camera.position.clone().set(0, 0, -1).applyQuaternion(o.ctx.camera.quaternion), tilt = (Math.asin(up.dot(up.clone().set(...[0, 1, 0]))) * 180) / Math.PI;
        if (h && h.waiting > 0) due = h.nextT;
        out.push({ t: s.t, note: document.getElementById('ground-note').textContent, title: document.getElementById('mach').firstChild?.textContent || '', words: Number(document.getElementById('mach').style.opacity), tilt, fov: o.ctx.camera.fov, hush: document.getElementById('hud').classList.contains('hush'), turn: document.getElementById('hud').style.transform, struck: Boolean(b.struck && b.struck.group.visible), heard: h ? h.lastT : 0, blows: b.blows.length });
        if (h && h.lastT > 0 && s.t > h.lastT + 1.5) break;
      }
      return { out, hits, due, last: b.heard, off: Math.hypot(b.spot.p[0] - o.ctx.P[0], b.spot.p[1] - o.ctx.P[1]) };
    }, lowPass.toString());
    const { out, last } = got, hour = last.lastT, before = out.filter((f) => f.t < hour), after = out.filter((f) => f.t > hour + 0.15);
    console.log(`  the boom at ${hour.toFixed(2)} s, ${last.lastDp.toFixed(0)} Pa, ${(1000 * last.lastDur).toFixed(0)} ms; the lens ${Math.min(...out.map((f) => f.fov)).toFixed(0)} to ${Math.max(...out.map((f) => f.fov)).toFixed(0)} degrees`);
    assert.ok(hour > 0 && Math.abs(got.due - hour) < 1e-9, `due at ${got.due}, heard at ${hour}`);
    // while the craft is low and near the horizon is in the picture, an eighth of the way up or more
    assert.ok(before.filter((f) => hour - f.t < 4).every((f) => f.tilt - f.fov / 2 < -0.08 * f.fov), 'the horizon left the picture');
    assert.ok(before.filter((f) => hour - f.t < 3 && hour - f.t > 0.2).every((f) => new RegExp(`^boom in ${Math.floor(hour - f.t)}`).test(f.note) || Math.abs(hour - f.t - Number(f.note.match(/boom in ([\d.]+)/)?.[1])) < 0.11), 'the count is not to the core\'s hour');
    assert.ok(before.every((f) => f.title !== 'SONIC BOOM' || f.words === 0) && after.some((f) => f.title === 'SONIC BOOM' && f.words > 0.9), 'the words came early, or not');
    // not a tremor before it; then the picture's jolt, and none of the instruments', which are not there
    assert.ok(before.filter((f) => hour - f.t < 3).every((f) => f.blows === 0 && f.hush) && after.some((f) => f.blows > 0) && out.every((f) => f.turn === ''), 'it shook before it was struck, or the instruments did');
    assert.ok(after.every((f) => f.struck) && got.hits.filter((h) => h.which === 'bow').length === 1 && Math.abs(got.hits[0].t - hour) < 1e-9, 'the ground did not jump');
    assert.deepEqual(errors, []);
  } finally {
    clearTimeout(watchdog);
    await browser.close().catch(() => {});
  }
});

// The Shuttle's own moment: the craft is still tens of kilometres off and slow, and out of a clear sky the field hears it come.
test('coming home: beside the runway the double boom comes before the craft does, at the core\'s hour; aboard it is faint; and the wind that brings it is the listeners\' alone', { skip: why, timeout: 600000 }, async () => {
  const browser = await chromium.launch({ args: ARGS });
  const watchdog = setTimeout(() => { browser.close().catch(() => {}); }, 580000);
  try {
    const { p, errors } = await open(browser, 'at=775');
    const got = await p.evaluate(async () => {
      const o = window.orbitSketch, s = o.core.s, k = o.core.boom, b = o.ctx.boom, m = o.core.m, frame = (n = 1) => new Promise((done) => { const f = () => (--n > 0 ? requestAnimationFrame(f) : done()); requestAnimationFrame(f); });
      const seen = { hits: [], said: [], afar: 0, view: [], notes: [] }, was = b.strike, say = o.ctx.say, afar = b.sound.fromAfar;
      b.strike = function (ctx, h) { seen.hits.push({ t: h.t, which: h.which, dp: h.dp }); return was.call(this, ctx, h); };
      o.ctx.say = (t) => { seen.said.push(t); say(t); };
      b.sound.fromAfar = function (ctx, e) { seen.afar++; return afar.call(this, ctx, e); };
      o.state.warp = 0;
      await frame(2);
      const airBefore = b.west;
      o.command('return');
      await frame(2);
      const air = b.west, hash = m._oc_hash() >>> 0;
      m._oc_boom_air(0); const none = m._oc_hash() >>> 0; m._oc_boom_air(air);
      while (!(s.alt < 27000 && k.mach < 1.7) && !(s.crashed > 0)) o.core.step(200);
      const field = () => b.allEars[0];
      while (!(field().waiting > 0) && s.t < 1e4 && !(s.crashed > 0)) { o.core.step(100); await frame(); }
      const hour = field().nextT;
      while (s.t < hour - 3) o.core.step(5);
      o.command('view');
      for (let i = 0; i < 5 && o.ctx.VIEWS[o.state.view] !== 'from the ground'; i++) o.command('view');
      await frame(2);
      const spot = { own: b.spot.own, name: b.spot.name, note: document.getElementById('ground-note').textContent };
      while (s.t < hour + 0.7) { o.core.step(5); await frame(); seen.view.push({ t: s.t - hour, title: document.getElementById('mach').firstChild?.textContent || '', on: Number(document.getElementById('mach').style.opacity), far: Math.hypot(...o.ctx.P.map((x, i) => x - b.spot.p[i])) }); }
      // the same hour again, for whoever is aboard: the readout set back one, and the next frame has it
      o.state.view = 0;
      b.field = { ...b.field, heard: b.field.heard - 1 };
      o.core.step(1);
      await frame();
      return { ...seen, airBefore, air, hash, none, hour, spot, mach: k.mach, dur: field().lastDur, last: field().lastT };
    });
    const down = got.view.filter((f) => f.t > 0.1);
    assert.ok(Number.isFinite(got.hour) && got.hour > 0 && down.length > 0, `no boom comes down to the field: its hour is ${got.hour}`);
    console.log(`  the boom over the field at ${got.hour.toFixed(1)} s, ${got.dur.toFixed(2)} s from shock to shock, the craft ${(down[0].far / 1000).toFixed(0)} km off at Mach ${got.mach.toFixed(2)}; aboard: "${got.said.find((t) => /field/.test(t))}"`);
    assert.ok(got.airBefore === 0 && got.air > 20, `the listeners' wind: ${got.airBefore} and then ${got.air}`);
    assert.equal(got.hash, got.none, 'that wind is in the flight');
    assert.ok(got.spot.own === 0 && /^boom in [23]\.\d sBeside runway 17C/.test(got.spot.note), `they stand ${got.spot.name}: ${got.spot.note}`);
    assert.deepEqual(got.hits.map((h) => h.which), ['bow', 'tail']);
    assert.ok(Math.abs(got.hits[0].t - got.hour) < 1e-6 && got.dur > 0.25 && got.dur < 0.4 && Math.abs(got.hits[1].t - got.hits[0].t - got.dur) < 1e-6, 'not at the core\'s hour, or not two');
    assert.ok(down[0].far > 20000 && got.mach < 1, 'the craft is there before its boom');
    assert.ok(got.view.filter((f) => f.t < 0).every((f) => f.on === 0) && down.some((f) => f.title === 'Boom, boom' && f.on > 0.9), 'the words');
    assert.ok(got.afar === 1 && got.said.some((t) => /heard you over the field: two booms, 0\.3\d s apart/.test(t)), 'aboard nobody is told');
    assert.deepEqual(errors, []);
  } finally {
    clearTimeout(watchdog);
    await browser.close().catch(() => {});
  }
});

test('from the ground: V has a place there, the caption counts to the core\'s hour; and less motion is less', { skip: why, timeout: 600000 }, async () => {
  const browser = await chromium.launch({ args: ARGS });
  const watchdog = setTimeout(() => { browser.close().catch(() => {}); }, 580000);
  try {
    const { p, errors } = await open(browser, 'at=205', { reducedMotion: 'reduce' });   // past Mach 2, 44 km up: its shocks have begun to come down
    const got = await p.evaluate(async () => {
      const o = window.orbitSketch, frame = (n) => new Promise((done) => { let k = n; const f = () => (--k > 0 ? requestAnimationFrame(f) : done()); requestAnimationFrame(f); });
      o.state.warp = 0;
      const views = [];
      for (let i = 0; i < 5; i++) { views.push(o.ctx.VIEWS[o.state.view]); if (o.ctx.VIEWS[o.state.view] === 'from the ground') break; o.command('view'); }
      await frame(2);
      const note0 = document.getElementById('ground-note').textContent, spot = o.ctx.boom.spot, calm = o.ctx.boom.calm;
      for (let i = 0; i < 60 && !(o.ctx.boom.heard && o.ctx.boom.heard.waiting > 0); i++) { o.core.step(25); await frame(1); }
      await frame(2);
      const e = o.ctx.boom.heard, note = document.getElementById('ground-note').textContent, camera = [...o.ctx.cam];
      const after0 = o.ctx.camera.fov;
      o.command('view');
      await frame(2);
      const cleared = document.getElementById('ground-note').textContent;
      for (let i = 0; i < 5 && o.ctx.VIEWS[o.state.view] !== 'chase'; i++) o.command('view');   // past the flyby, whose lens is a long one too
      await frame(2);
      return { long: after0, cleared, views, note0, note, own: spot.own, h: camera, calm, next: e.nextT, t: o.core.s.t, after: document.getElementById('ground-note').textContent, fov: o.ctx.camera.fov };
    });
    assert.deepEqual(got.views, ['chase', 'cockpit', 'from the ground'], 'the Ring, thousands of kilometres off, is passed over');
    assert.match(got.note0, /On the ground under the path, \d+(\.\d+)? km from the runway\nthe craft [\d.]+ km away, Mach \d/);
    assert.equal(got.own, 1);
    assert.ok(got.next > got.t + 100, `the boom is due at ${got.next}, minutes on`);
    assert.match(got.note, new RegExp(`^boom in ${Math.floor((got.next - got.t) / 60)} min ${Math.floor((got.next - got.t) % 60)} s`), got.note);
    const r = Math.hypot(got.h[0], got.h[1], got.h[2] + 6371000) - 6371000;
    assert.ok(Math.abs(r - 1.7) < 0.05, `the eye is ${r.toFixed(2)} m up`);
    assert.equal(got.cleared, '', 'the caption goes with the view');
    assert.ok(got.long < 30, `a long lens on the ground: ${got.long}`);
    assert.equal(got.fov, 60, 'and so does the lens');
    assert.equal(got.calm, true, 'the system\'s wish for less motion is seen');
    assert.deepEqual(errors, []);
  } finally {
    clearTimeout(watchdog);
    await browser.close().catch(() => {});
  }
});
