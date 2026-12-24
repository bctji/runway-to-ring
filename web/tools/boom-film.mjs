#!/usr/bin/env node
// boom-film.mjs: Mach 1 filmed as a player has it: the built page itself, its own frame loop, its own readouts and its own
// sound, driven by a clock this tool turns a frame at a time, so that a machine without a graphics card films it at full
// speed. The pictures are taken by several browsers at once, each its own stretch; the sound by one more, the page's audio laid on
// an offline context that waits for each frame. Needs Playwright and its Chromium (NODE_PATH=$(npm root -g)) and ffmpeg. Nothing it
// writes is committed. MIT.
//
//   node flight/orbit/web/tools/boom-film.mjs --out <folder> [--take climb,low,...] [--q medium] [--w 960 --h 540] [--fps 25]
//        [--from -2 --to 5] [--jobs 3] [--silent] [--still -0.1,0,0.1] [--js "..."] [--page flight/orbit/build-web/index.html]
//
//   climb    the crew's climb through Mach 1, from behind         low       a hand at 300 m over Dallas, the same
//   cockpit  the crew's climb from the seat                       cabin     the low pass from the seat
//   again    by hand at 300 m: through, slowed down, and through a second time (the second is filmed)
//   ground   the low pass, from the ground beside its path        home      the way home, from beside runway 17C
// from and to: seconds from Mach 1; for the last two, from the boom's own hour there. --still takes single pictures at those seconds instead of a film. <folder>/<take>.mp4, and .wav.

import { HOURS } from '../src/hours.js';
import { createRequire } from 'node:module';
import { spawnSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { lowPass } from './boom-pilot.mjs';

const here = dirname(fileURLToPath(import.meta.url));
// at: seconds into the crew's flight; hand: flown there by hand at 300 m, to this Mach number; view: whose eyes
const TAKES = {
  climb: { at: 93.5 }, cockpit: { at: 93.5, view: 'cockpit' },
  low: { hand: 0.93 }, cabin: { hand: 0.93, view: 'cockpit' },
  again: { hand: 0.93, again: true },
  ground: { hand: 1.03, view: 'from the ground', own: 1 }, home: { at: 775, view: 'from the ground', home: true, own: 0 },
};
const args = process.argv.slice(2), opt = (name, or) => { const i = args.indexOf(`--${name}`); return i < 0 ? or : args[i + 1]; };
if (!opt('out')) { console.log(Object.keys(TAKES).join(' ')); process.exit(2); }
const out = resolve(opt('out')), page = resolve(opt('page', join(here, '..', '..', 'build-web', 'index.html'))), fps = Number(opt('fps', 25)), W = Number(opt('w', 960)), H = Number(opt('h', 540));
const from = Number(opt('from', -2)), to = Number(opt('to', 5)), jobs = Number(opt('jobs', 3)), stills = opt('still') ? opt('still').split(',').map(Number) : null;
const { chromium } = createRequire(import.meta.url)('playwright');

// The page's clock, turned from here: performance.now and requestAnimationFrame are this tool's, from before the page's first line.
const CLOCK = `(() => {
  let now = 1000, next = 1; const waiting = new Map();
  performance.now = () => now;
  window.requestAnimationFrame = (f) => { waiting.set(next, f); return next++; };
  window.cancelAnimationFrame = (i) => { waiting.delete(i); };
  window.tick = (ms) => { now += ms; const f = [...waiting.values()]; waiting.clear(); for (const g of f) g(now); };
})();`;

// Open the page and bring it to the take's place; then film from there with its own loop.
async function open(browser, take, { w, h, q }) {
  const p = await browser.newPage({ viewport: { width: w, height: h } });
  p.setDefaultTimeout(600000);
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  await p.addInitScript(CLOCK);
  await p.goto(`${pathToFileURL(page).href}?res=fixed&q=${q}${take.at ? `&at=${take.at}&date=${HOURS.runway}` : ''}`);
  await p.waitForFunction(() => window.orbitSketch || document.getElementById('status')?.className === 'failed', null, { polling: 100 });
  const said = await p.evaluate(() => (window.orbitSketch ? '' : document.getElementById('status').textContent));
  if (said) throw new Error(`the page says ${said}`);
  await p.evaluate(({ take, pilot, js }) => {
    const o = window.orbitSketch, s = o.core.s, b = o.core.boom;
    for (let i = 0; i < 4; i++) window.tick(1);   // its first frames
    document.getElementById('help')?.classList.remove('shown');
    if (document.getElementById('front')?.classList.contains('shown')) o.command('front');
    if (take.view) o.state.view = o.ctx.VIEWS.indexOf(take.view);
    Object.assign(o.ctx.input.look, { az: 0, el: 0.2, dist: 70 });   // as V leaves it, and not as the title's own shot has it
    window.fly = null;
    const due = () => { const e = o.ctx.boom.allEars && o.ctx.boom.allEars[take.own]; return e ? (e.waiting > 0 ? e.nextT : e.lastT) : 0; };
    let hour = 0;
    if (take.home) {   // down from orbit to where the runway's boom has left the craft, and to a few seconds before it is there
      o.command('return'); window.tick(0.1);
      while (!(s.alt < 27000 && b.mach < 1.7) && !(s.crashed > 0)) o.core.step(100);
      while (!due() && s.t < 1e4) { o.core.step(50); window.tick(0.1); }
      hour = due();
      while (s.t < hour - 8) o.core.step(10);
      window.tick(0.1); window.tick(0.1);
    }
    if (take.hand) {
      o.core.auto(o.ctx.AUTO.off); o.core.sas(o.ctx.SAS.hold);
      const on = (0, eval)(`(${pilot})`)(o.core, o.ctx.input.hands, { alt: 300, hdg: 150 });
      while (s.t < 200 && b.mach < take.hand) on(5);
      if (take.again) {   // through, and down again under it, and then up to it
        const slow = (n) => { for (let i = 0; i < n; i += 5) { on(0); o.ctx.input.hands.throttle = b.mach > 0.9 ? 0 : 1; o.core.controls(o.ctx.input.hands); o.core.step(5); } };
        while (b.crossings === 0) { on(5); window.tick(0.1); }
        for (let i = 0; i < 100; i++) { on(5); window.tick(0.1); }
        while (b.mach > 0.915) { slow(5); window.tick(0.1); }
      }
      window.fly = on;
    }
    if (js) (0, eval)(`((o, s) => { ${js} })`)(o, s);
    if (take.hand && take.own !== undefined) {   // on, with a frame of the page now and then, to a few seconds before the boom is there
      for (let i = 0; i < 2000 && !due(); i++) { window.fly(5); window.tick(0.1); }
      hour = due();
      while (s.t < hour - 4.5) { window.fly(5); window.tick(0.1); }
    }
    // each frame: the hands, then the page's own frame, which steps the core by its own clock
    window.film = (ms) => {
      if (window.fly) window.fly(0);
      window.tick(ms);
      const n = take.again ? 2 : 1;
      if (take.own !== undefined) { hour = due() || hour; return [hour ? s.t - hour : -99, s.t, b.mach, s.alt]; }
      return [b.crossings >= n ? s.t - b.crossT : (b.mach - 1) / Math.max(o.ctx.boom.rate, 1e-3), s.t, b.mach, s.alt];
    };
  }, { take, pilot: lowPass.toString(), js: opt('js') });
  return { p, errors };
}

const launch = () => chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const ms = 1000 / fps + 1e-4;

// The frames there are, by a run that draws hardly anything: when each comes from Mach 1.
async function plan(take) {
  const browser = await launch(), { p } = await open(browser, take, { w: 64, h: 36, q: 'low' });
  const list = await p.evaluate(({ ms, to }) => { const list = []; for (let i = 0; i < 4000; i++) { const f = window.film(ms); list.push(f); if (f[0] >= to) break; } return list; }, { ms, to });
  await browser.close();
  // from the core's own hour of the crossing, which the frames before it could only guess
  const one = list.find((f, i) => i > 0 && f[0] >= 0 && list[i - 1][0] < 0 && f[0] < 0.2) || list.find((f) => f[0] >= 0);
  if (!one) throw new Error('it never comes to it');
  const T = one[1] - one[0];
  return list.map((f) => f[1] - T);
}

async function shoot(take, times, wanted, name) {
  // the way there is drawn as small as it can be, for what the page keeps of it; the picture is opened two frames before it is wanted
  const t0 = Date.now(), browser = await launch(), { p, errors } = await open(browser, take, { w: 64, h: 36, q: opt('q', 'medium') }), t1 = Date.now(), first = Math.min(...wanted), last = Math.max(...wanted);
  await p.evaluate(() => { window.done = () => window.orbitSketch.renderer.getContext().finish(); });
  if (first > 2) await p.evaluate(({ ms, n }) => { for (let i = 0; i < n; i++) window.film(ms); window.done(); }, { ms, n: first - 2 });
  await p.setViewportSize({ width: W, height: H });
  const t2 = Date.now();
  for (let i = Math.max(0, first - 2); i <= last; i++) {
    if (stills && !wanted.includes(i) && !wanted.includes(i + 1) && !wanted.includes(i + 2)) {   // between single pictures
      if (wanted.includes(i - 1)) await p.setViewportSize({ width: 64, height: 36 });
      await p.evaluate((x) => { window.film(x); }, ms);
      if (wanted.includes(i + 3)) await p.setViewportSize({ width: W, height: H });
      continue;
    }
    await p.evaluate((x) => { window.film(x); window.done(); }, ms);
    if (wanted.includes(i)) writeFileSync(join(out, `${name}_${stills ? times[i].toFixed(2) : String(i).padStart(4, '0')}.jpg`), await p.screenshot({ type: 'jpeg', quality: 93 }));
  }
  await browser.close();
  if (args.includes('--time')) console.log(`  opened in ${((t1 - t0) / 1000).toFixed(1)} s, there in ${((t2 - t1) / 1000).toFixed(1)}, ${wanted.length} pictures in ${((Date.now() - t2) / 1000).toFixed(1)}`);
  return errors;
}

// The sound of the same frames: the page's own context is an offline one, which waits at each frame for the page to have had it.
async function hear(take, n, first, name) {
  const browser = await launch(), { p, errors } = await open(browser, take, { w: 64, h: 36, q: opt('q', 'medium') });
  const got = await p.evaluate(async ({ n, ms, fps, first }) => {
    const o = window.orbitSketch, FS = 48000, ac = new OfflineAudioContext(2, Math.ceil((n / fps) * FS), FS);
    Object.defineProperty(ac, 'state', { get: () => 'running' });
    ac.resume = ac.resume.bind(ac);
    window.AudioContext = window.webkitAudioContext = function Given() { return ac; };
    o.ctx.sound.atOnce?.();
    o.ctx.sound.mute(false);
    const resume = OfflineAudioContext.prototype.resume.bind(ac);
    window.film(ms);
    for (let k = 1; k < n; k++) ac.suspend(k / fps).then(() => { window.film(ms); resume(); });
    const b = await ac.startRendering(), from = Math.round((first / fps) * FS), l = b.getChannelData(0).subarray(from), r = b.getChannelData(1).subarray(from), x = new Int16Array(2 * l.length);
    for (let i = 0; i < l.length; i++) { x[2 * i] = Math.max(-1, Math.min(1, l[i])) * 32767; x[2 * i + 1] = Math.max(-1, Math.min(1, r[i])) * 32767; }
    const bytes = new Uint8Array(x.buffer); let s = '';
    for (let i = 0; i < bytes.length; i += 32768) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 32768));
    return btoa(s);
  }, { n, ms, fps, first });
  await browser.close();
  const pcm = Buffer.from(got, 'base64'), head = Buffer.alloc(44);
  head.write('RIFF', 0); head.writeUInt32LE(36 + pcm.length, 4); head.write('WAVEfmt ', 8); head.writeUInt32LE(16, 16); head.writeUInt16LE(1, 20); head.writeUInt16LE(2, 22); head.writeUInt32LE(48000, 24); head.writeUInt32LE(192000, 28);
  head.writeUInt16LE(4, 32); head.writeUInt16LE(16, 34); head.write('data', 36); head.writeUInt32LE(pcm.length, 40);
  writeFileSync(join(out, `${name}.wav`), Buffer.concat([head, pcm]));
  return errors;
}

mkdirSync(out, { recursive: true });
let failed = 0;
for (const name of opt('take', 'climb').split(',')) {
  const take = TAKES[name], t0 = Date.now();
  if (!take) { console.error(`no take "${name}": ${Object.keys(TAKES).join(' ')}`); process.exit(2); }
  const times = await plan(take), first = times.findIndex((t) => t >= from), all = times.map((t, i) => i).filter((i) => (stills ? stills.some((s) => i > 0 && times[i - 1] < s - 1e-6 && times[i] >= s - 1e-6) : i >= first));
  const share = Math.ceil(all.length / jobs), work = Array.from({ length: jobs }, (_, j) => all.slice(j * share, (j + 1) * share)).filter((l) => l.length);
  const errors = (await Promise.all([...work.map((l) => shoot(take, times, l, name)), ...(stills || args.includes('--silent') ? [] : [hear(take, times.length, first, name)])])).flat();
  if (errors.length) { failed = 1; console.error(`${name}: ${[...new Set(errors)].join('; ')}`); }
  if (!stills) {
    const sound = args.includes('--silent') ? [] : ['-i', join(out, `${name}.wav`)];
    const made = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(fps), '-start_number', String(first), '-i', join(out, `${name}_%04d.jpg`), ...sound, '-c:v', 'libx264', '-crf', '20', '-preset', 'medium', '-pix_fmt', 'yuv420p', ...(sound.length ? ['-c:a', 'aac', '-b:a', '256k', '-shortest'] : []), '-movflags', '+faststart', join(out, `${name}.mp4`)], { encoding: 'utf8' });
    if (made.status) { failed = 1; console.error(made.stderr); }
    if (!args.includes('--keep')) for (const i of all) rmSync(join(out, `${name}_${String(i).padStart(4, '0')}.jpg`), { force: true });
  }
  console.log(`${name}: ${all.length} pictures from ${times[all[0]].toFixed(2)} to ${times[all[all.length - 1]].toFixed(2)} s after Mach 1, in ${((Date.now() - t0) / 1000).toFixed(0)} s`);
}
process.exit(failed);
