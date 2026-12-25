#!/usr/bin/env node
// speed.mjs: what the page asks of a graphics card and of the processor, tier by tier and place by place, in one table; and,
// given two pages, one beside the other. No card is needed for it: the calls are counted at WebGL's door (gl-meter.js), the
// draws themselves left out, so what is timed is the page's own JavaScript and nothing else. MIT.
//
//   node flight/orbit/tools/speed.mjs [--pages now=flight/orbit/build-web/index.html[,before=<another>]] [--tiers low,medium,high,ultra]
//        [--only name,name] [--size 1280x720] [--jobs 4] [--out <folder>] [--frames 40] [--browser <path>] [--list]
//        [--time | --deep]
//
// --time draws the frames after all, in software, and gives each place's milliseconds a frame: on an idle machine, one page
// after another, for the ratio of two pages and for nothing else. --deep says where they went, draw by draw.
//
// The places are moments.mjs's seventeen and every ?scene=. For each: draw calls, triangles, passes and the pixels they are
// drawn over, programs, textures with their bytes, targets with theirs, vertex buffers, the uniforms set, the JavaScript's
// milliseconds a frame (the middle one of --frames, with nothing else running on the machine or it means little), and the
// core's steps a frame at sixty frames a second. Everything goes to <out>/speed.json, the table to the screen.

import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { Browser } from '../../../app/tools/chrome.mjs';
import { FLIGHTS, HELPER } from './moments.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const orbit = resolve(here, '..');
export const SOFTWARE_GL = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-precise-memory-info'];
const LONG = 300_000;
export const METER = readFileSync(join(here, 'gl-meter.js'), 'utf8');
const SCENES = ['runway', 'aerobatics', 'final', 'edge', 'orbit', 'port', 'approach', 'hover', 'deck', 'entry', 'streets', 'gulf'];

// moments.mjs's flights, and each start point as a flight of one
export const PLACES = [...FLIGHTS, ...SCENES.map((s) => ({ query: `scene=${s}`, moments: [[`scene-${s}`, `the start point ${s}`, '']] }))];

export async function open(browser, page, { query = '', tier = 'high', size = [1280, 720], dry = true, stacks = false, extra = '' } = {}) {
  const p = await browser.page();
  const errors = [];
  await p.send('Runtime.enable');
  await p.send('Page.enable');
  p.on('Runtime.exceptionThrown', (e) => errors.push(e.exceptionDetails?.exception?.description ?? e.exceptionDetails?.text));
  await p.send('Emulation.setDeviceMetricsOverride', { width: size[0], height: size[1], deviceScaleFactor: 1, mobile: false }, LONG);
  await p.send('Page.addScriptToEvaluateOnNewDocument', { source: `${METER}\nglMeter.dry = ${dry}; glMeter.stacks = ${stacks}; ${extra}` });
  await p.goto(`${pathToFileURL(page).href}?${[tier && `q=${tier}`, 'res=fixed', query].filter(Boolean).join('&')}`, LONG);
  for (const end = Date.now() + LONG; ;) {
    const state = await p.evaluate("window.orbitSketch ? 'up' : document.getElementById('status')?.className === 'failed' ? document.getElementById('status').textContent : ''", LONG);
    if (state === 'up') break;
    if (state) throw new Error(`the page failed to start: ${state}`);
    if (Date.now() > end) throw new Error('the page did not start');
    await new Promise((done) => setTimeout(done, 50));
  }
  p.errors = errors;
  return p;
}
export const frames = (n) => `new Promise((done) => { let left = ${n}; const tick = () => (--left > 0 ? requestAnimationFrame(tick) : done(true)); requestAnimationFrame(tick); })`;

// The meter's last frames at a place: the counts of the newest whole frame in which nothing was made, the times' middle.
const READ = (n) => `(() => {
  const m = window.glMeter, o = window.orbitSketch, fs = m.frames.slice(-${n}), mid = (xs) => xs.sort((a, b) => a - b)[xs.length >> 1] ?? 0;
  const f = fs[fs.length - 1], held = m.held(), s = o.core.s;
  return { t: s.t, alt: s.alt, draws: mid(fs.map((x) => x.draws)), mostDraws: Math.max(...fs.map((x) => x.draws)), triangles: mid(fs.map((x) => x.triangles)), points: mid(fs.map((x) => x.points)), passes: mid(fs.map((x) => x.passes)), pixels: mid(fs.map((x) => x.pixels)),
    samples: mid(fs.map((x) => x.samples)), uniforms: mid(fs.map((x) => x.uniforms)), uses: mid(fs.map((x) => x.uses)), binds: mid(fs.map((x) => x.binds)), uploads: mid(fs.map((x) => x.uploads)), uploadBytes: mid(fs.map((x) => x.uploadBytes)), subBytes: mid(fs.map((x) => x.subBytes)),
    js: mid(fs.map((x) => x.js)), js95: fs.map((x) => x.js).sort((a, b) => a - b)[Math.floor(fs.length * 0.95)], late: m.log.filter((e) => e.kind === 'program').length, ...held,
    width: o.renderer.domElement.width, height: o.renderer.domElement.height, slices: o.state.slices, list: f.list.map((p) => ({ w: p.w, h: p.h, samples: p.samples, draws: p.draws })) };
})()`;

// The frames held and drawn by hand, each waited for: two to warm it, then n, whose middle one counts.
const TIME = (n) => `(async () => { await glMeter.caught(); return new Promise((done) => setTimeout(() => { glMeter.run(2); const xs = glMeter.run(${n}).sort((a, b) => a - b); done({ ms: xs[xs.length >> 1], least: xs[0], most: xs[xs.length - 1] }); }, 50)); })()`;

async function flightOf(browser, name, page, flight, { tier, size, want, n, log, time = false, deep = false }) {
  const made = [];
  if (time || deep) {   // a page for each place: once its frames are held they stay so
    for (const [k, [moment, about]] of flight.moments.entries()) {
      if (!want(moment)) continue;
      const p = await open(browser, page, { query: flight.query, tier, size, dry: false });
      await p.evaluate(HELPER, LONG);
      for (const [,, run] of flight.moments.slice(0, k + 1)) if (run) await p.evaluate(`(() => { const o = window.orbitSketch, m = window.moments; ${run} })()`, LONG);
      await p.evaluate(`moments.still(); ${frames(3)}`, LONG);
      const r = await p.evaluate(TIME(n), LONG);
      made.push({ page: name, tier, place: moment, about, ...r });
      log(`${name} ${tier} ${moment}: ${r.ms.toFixed(0)} ms (${r.least.toFixed(0)} to ${r.most.toFixed(0)})`);
      if (deep) { made.at(-1).draws = await p.evaluate('glMeter.deep()', LONG); for (const d of made.at(-1).draws.slice(0, 24)) log(`  ${d.ms.toFixed(1).padStart(7)} ms ${String(d.draws).padStart(4)} draws ${(d.triangles / 1e3).toFixed(1).padStart(7)} k  ${d.view.padEnd(10)} ${d.name}`); }
      await p.send('Page.navigate', { url: 'about:blank' });
    }
    return made;
  }
  const p = await open(browser, page, { query: flight.query, tier, size });
  await p.evaluate(HELPER, LONG);
  for (const [moment, about, run] of flight.moments) {
    try {
      if (run) await p.evaluate(`(() => { const o = window.orbitSketch, m = window.moments; ${run} })()`, LONG);
      if (!want(moment)) continue;
      await p.evaluate(frames(n + 12), LONG);
      const r = await p.evaluate(READ(n), LONG);
      made.push({ page: name, tier, place: moment, about, ...r });
      log(`${name} ${tier} ${moment}: ${r.draws} draws, ${(r.triangles / 1e3).toFixed(0)} k triangles, ${r.js.toFixed(1)} ms`);
    } catch (e) { made.push({ page: name, tier, place: moment, about, failed: e.message.split('\n')[0] }); log(`${name} ${tier} ${moment}: failed: ${e.message.split('\n')[0]}`); break; }
  }
  if (p.errors.length) made.push({ page: name, tier, place: flight.moments[0][0], failed: p.errors[0] });
  return made;
}

const MB = (b) => (b / 1e6).toFixed(0);
export const COLUMNS = [
  ['draws', (r) => r.draws], ['k tri', (r) => (r.triangles / 1e3).toFixed(0)], ['passes', (r) => r.passes], ['Mpx', (r) => (r.pixels / 1e6).toFixed(1)],
  ['prog', (r) => r.programs], ['tex', (r) => r.textures], ['tex MB', (r) => MB(r.textureBytes)], ['rb MB', (r) => MB(r.renderbufferBytes)], ['vtx MB', (r) => MB(r.bufferBytes)],
  ['unif', (r) => r.uniforms], ['js ms', (r) => r.js.toFixed(1)],
];
export function table(rows, pages) {
  const out = [];
  const tiers = [...new Set(rows.map((r) => r.tier))], places = [...new Set(rows.map((r) => r.place))];
  for (const tier of tiers) {
    out.push('', `${tier}${pages.length > 1 ? `: ${pages.join(' / ')}` : ''}`);
    const lines = [['place', ...COLUMNS.map(([n]) => n)]];
    for (const place of places) {
      const rs = pages.map((pg) => rows.find((r) => r.page === pg && r.tier === tier && r.place === place && !r.failed));
      if (!rs.some(Boolean)) continue;
      lines.push([place, ...COLUMNS.map(([, f]) => rs.map((r) => (r ? f(r) : '-')).join(' / '))]);
    }
    const wide = lines[0].map((_, k) => Math.max(...lines.map((l) => String(l[k]).length)));
    for (const l of lines) out.push(l.map((c, k) => (k ? String(c).padStart(wide[k]) : String(c).padEnd(wide[k]))).join('  '));
  }
  return out.join('\n');
}

// Milliseconds a frame in software, and the first page's over the second's.
export function times(rows, pages) {
  const places = [...new Set(rows.map((r) => r.place))], tiers = [...new Set(rows.map((r) => r.tier))], out = [`${'place'.padEnd(18)}${tiers.map((t) => `${t}: ${pages.join(' / ')}`.padStart(30)).join('')}`];
  for (const place of places) out.push(place.padEnd(18) + tiers.map((tier) => {
    const [a, b] = pages.map((pg) => rows.find((r) => r.page === pg && r.tier === tier && r.place === place && !r.failed));
    return `${a ? a.ms.toFixed(0) : '-'}${pages.length > 1 ? ` / ${b ? b.ms.toFixed(0) : '-'}${a && b ? ` = ${(a.ms / b.ms).toFixed(2)}` : ''}` : ''}`.padStart(30);
  }).join(''));
  return out.join('\n');
}

async function main() {
  const { values: v } = parseArgs({ options: {
    pages: { type: 'string', default: `now=${join(orbit, 'build-web', 'index.html')}` }, tiers: { type: 'string', default: 'low,medium,high,ultra' }, only: { type: 'string' }, size: { type: 'string', default: '1280x720' },
    jobs: { type: 'string', default: '4' }, out: { type: 'string', default: join(orbit, 'build', 'speed') }, frames: { type: 'string' }, time: { type: 'boolean', default: false }, deep: { type: 'boolean', default: false }, browser: { type: 'string' }, list: { type: 'boolean', default: false },
  } });
  if (v.list) { for (const f of PLACES) for (const [name, about] of f.moments) console.log(`${name.padEnd(18)} ${about}`); return 0; }
  const pages = v.pages.split(',').map((x) => { const at = x.indexOf('='); return at < 0 ? ['now', resolve(x)] : [x.slice(0, at), resolve(x.slice(at + 1))]; });
  for (const [, file] of pages) if (!existsSync(file)) throw new Error(`no page at ${file}: build it first (README, Build and test)`);
  const only = v.only ? v.only.split(',') : null, want = (n) => !only || only.includes(n), size = v.size.split('x').map(Number), n = Number(v.frames || (v.time || v.deep ? 5 : 40)), slow = v.time || v.deep;
  // two pages timed against each other take turns, so that whatever else the machine does falls on both
  const queue = v.tiers.split(',').flatMap((tier) => PLACES.filter((f) => f.moments.some(([m]) => want(m))).flatMap((f) => (slow ? f.moments.filter(([m]) => want(m)).map((m) => [m[0], f]) : [[null, f]]).flatMap(([m, f_]) => pages.map(([name, file]) => ({ name, file, tier, f: f_, m })))));
  const rows = [];
  await Promise.all(Array.from({ length: slow ? 1 : Math.min(Number(v.jobs), queue.length) }, async () => {
    for (let job; (job = queue.shift());) {
      const browser = await Browser.launch({ browser: v.browser, args: SOFTWARE_GL });
      try { rows.push(...await flightOf(browser, job.name, job.file, job.f, { tier: job.tier, size, want: job.m ? (x) => x === job.m : want, n, log: (x) => console.error(x), time: v.time, deep: v.deep })); }
      catch (e) { rows.push({ page: job.name, tier: job.tier, place: job.f.moments[0][0], failed: e.message }); console.error(`${job.name} ${job.tier} ${job.f.moments[0][0]}: ${e.message.split('\n')[0]}`); }
      finally { await browser.close(); }
    }
  }));
  const order = PLACES.flatMap((f) => f.moments.map(([m]) => m)), tiers = v.tiers.split(',');
  rows.sort((a, b) => tiers.indexOf(a.tier) - tiers.indexOf(b.tier) || order.indexOf(a.place) - order.indexOf(b.place) || a.page.localeCompare(b.page));
  mkdirSync(v.out, { recursive: true });
  writeFileSync(join(v.out, 'speed.json'), `${JSON.stringify(rows, null, 1)}\n`);
  console.log(slow ? times(rows, pages.map(([k]) => k)) : table(rows, pages.map(([k]) => k)));
  const failed = rows.filter((r) => r.failed);
  for (const r of failed) console.log(`failed: ${r.page} ${r.tier} ${r.place}: ${r.failed}`);
  return failed.length ? 1 : 0;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().then((code) => { process.exitCode = code; }, (e) => { console.error(e.message); process.exitCode = 1; });
}
