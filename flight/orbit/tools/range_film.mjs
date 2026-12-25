// range_film.mjs — films a flight through the Range: the Way flown by a hand that can (the same one as test/test_range.cpp has), frame by frame on the built page,
// so that however slowly this machine draws, the film runs at its own speed. MIT.
//
//   NODE_PATH=$(npm root -g) node tools/range_film.mjs --out film.mp4 [--from 12] [--secs 8] [--fps 24] [--size 854x480] [--q medium] [--view chase|cockpit] [--speed 170] [--over 120] [--jobs 3]
//   ... --stills 6 --out folder : pictures at even times in place of a film
//   ... --only 3 : of those pictures the one so numbered alone; --hide cloud,falls,built,wood : without those parts of the view, to tell what draws a thing
//
// --from: km along the Way. Build the page first (web/tools/build.mjs). Needs Playwright's Chromium, and ffmpeg for a film.
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { pilot } from './range_pilot.mjs';

const arg = (name, or) => { const i = process.argv.indexOf(`--${name}`); return i > 0 ? process.argv[i + 1] : or; };
const { chromium } = createRequire(import.meta.url)('playwright');
const o = { out: arg('out', 'range.mp4'), from: Number(arg('from', 0)), secs: Number(arg('secs', 8)), fps: Number(arg('fps', 24)), size: arg('size', '854x480').split('x').map(Number), q: arg('q', 'medium'), view: arg('view', 'chase'), speed: Number(arg('speed', 170)), over: Number(arg('over', 120)), only: arg('only', null), hide: arg('hide', ''), jobs: Number(arg('jobs', 3)), stills: Number(arg('stills', 0)), hour: arg('date', '') };
const page = pathToFileURL(resolve(import.meta.dirname, '../build-web/index.html')).href;
const frames = o.stills || Math.round(o.secs * o.fps), dir = o.stills ? resolve(o.out) : mkdtempSync(join(tmpdir(), 'range-film-'));
if (o.stills) mkdirSync(dir, { recursive: true });

// In the page: a pilot for the Way (range_pilot.mjs). Steps are the core's own, so each of the jobs flies the same flight and draws its share of it.
function seat({ o, text }) {
  const S = window.orbitSketch, c = S.ctx, fly = new Function(`return (${text})`)()({ way: c.range.land.way, of: c.range.map.of, speed: o.speed, over: o.over });
  c.range.fly = () => Object.assign(c.input.hands, fly(S.core.s), { gear: false, brake: 0 });
}

async function share(k) {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await browser.newPage({ viewport: { width: o.size[0], height: o.size[1] }, deviceScaleFactor: 1 });
  await p.goto(`${page}?q=${o.q}&res=fixed&scene=range`, { timeout: 240000 });
  await p.waitForFunction(() => window.orbitSketch && window.orbitSketch.ctx.range && window.orbitSketch.ctx.range.view && window.orbitSketch.ctx.cam, null, { timeout: 240000 });
  await p.addStyleTag({ content: 'body > *:not(#view), #hud, #hud *, #buttons, #buttons * { visibility: hidden !important }' });
  await p.evaluate(seat, { o, text: pilot.toString() });
  await p.evaluate(async (o) => {
    const S = window.orbitSketch, c = S.ctx, V = c.range.view, fill = V.fill.bind(V);
    S.state.warp = 0;
    for (const part of o.hide.split(',').filter(Boolean)) for (const g of [V[part].group].flat()) g.visible = false;
    S.state.view = o.view === 'cockpit' ? 1 : 0;
    if (V.textures.face) { V.textures.face.anisotropy = 1; V.textures.face.needsUpdate = true; }
    V.fill = (r, e) => fill(r, e, 1e5);   // whatever a frame wants, for here a frame may take as long as it likes
    // calm hands, as the core starts with: this pilot asks for a pitch and a bank, not for rates
    S.core.m._oc_hands = ((f) => () => f(0))(S.core.m._oc_hands);
    S.core.m._oc_hands();
    c.input.look.dist = 62; c.input.look.el = 0.16;
    const step = () => { S.core.controls(c.range.fly()); S.core.step(1); };
    c.range.steps = 0;
    c.range.to = (n) => { while (c.range.steps < n) { step(); c.range.steps++; } };
    // from the start point to so far along the Way, unseen
    const way = c.range.land.way, here = () => { const s = S.core.s, m = c.range.map.of([s.siteE, s.siteN, s.siteU]); let b = 1e18, at = 0; way.forEach((w, i) => { const d = (w.x - m[0]) ** 2 + (w.y - m[1]) ** 2; if (d < b) { b = d; at = i; } }); return [way[at].along, Math.sqrt(b)]; };
    for (let i = 0; i < 60000; i++) { step(); if (i % 25 === 0) { const [a, off] = here(); if (off < 500 && a >= o.from * 1000 && a < o.from * 1000 + 3000) break; if (S.core.s.crashed) throw new Error(`crashed on the way there, ${(a / 1000).toFixed(1)} km along`); } }
  }, o);
  for (let i = k; i < frames; i += o.jobs) {
    if (o.only !== null && i !== Number(o.only)) continue;
    const t = o.stills ? (i / Math.max(1, frames - 1)) * o.secs : i / o.fps;
    await p.evaluate(async (n) => { const c = window.orbitSketch.ctx; c.range.to(n); c.state.cut = true; const f = () => new Promise((d) => requestAnimationFrame(d)); await f(); await f(); }, Math.round(t * 50));
    await p.screenshot({ path: join(dir, `${String(i).padStart(5, '0')}.png`) });
  }
  const end = await p.evaluate(() => { const s = window.orbitSketch.core.s; return { crashed: s.crashed, tas: s.tas, alt: s.alt }; });
  if (end.crashed) console.log('it ends in a wreck');
  await browser.close();
}
await Promise.all(Array.from({ length: Math.min(o.jobs, frames) }, (_, k) => share(k)));
if (o.stills) console.log(`${frames} pictures in ${dir}`);
else {
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(o.fps), '-i', join(dir, '%05d.png'), '-c:v', 'libx264', '-crf', '20', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', resolve(o.out)]);
  rmSync(dir, { recursive: true });
  console.log(`${resolve(o.out)}: ${frames} frames, ${o.secs} s from ${o.from} km along`);
}
