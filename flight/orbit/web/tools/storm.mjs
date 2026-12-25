// Pictures of the Gulf's storm (src/storm.js): the built page at the storm's start point, a craft put anywhere in it, seen from wherever one likes. Drawn in
// software, so keep it small. Playwright and its Chromium must be installed. MIT.
//
//   node tools/storm.mjs --out <folder> [--page <index.html>] [--only a,b] [--q medium] [--w 1280] [--h 720] [--par 2] [--list] [--off]
//
// A shot is { stage: the craft put so (out: km from the storm's middle; from: the bearing of it as seen from the middle, degrees; up: m; course: where it
// flies to, degrees; fast: m/s; nose, bank: degrees), eye: { from, to: m east, north and up of the craft, fov }, or look: [round, up, m off] for the
// chase view; at: seconds flown on by the core first where there is no stage; query: more for the address }.

import { execSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url)), require = createRequire(import.meta.url);
const opt = (n, d) => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] : d; };
const page0 = resolve(opt('page', join(here, '..', '..', 'build-web', 'index.html'))), out = resolve(opt('out', 'storm'));
const q = opt('q', 'medium'), W = Number(opt('w', 1280)), H = Number(opt('h', 720)), par = Number(opt('par', 2)), only = opt('only', '') ? opt('only', '').split(',') : null, extra = opt('extra', '');
const ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];

export const SHOTS = {
  start: { at: 0 },
  // from far: 200 km from its middle and high enough to see into it; and from where the Ring is
  far: { stage: { out: 200, from: 320, up: 60000, course: 140, fast: 600 }, eye: { from: [-40, 50, 20], to: [88, -103, -50], fov: 60 } },
  'far-low': { stage: { out: 280, from: 320, up: 9000, course: 140, fast: 250 }, look: [0, 0.1, 62] },
  orbit: { stage: { out: 300, from: 250, up: 400000, course: 70, fast: 7600 }, eye: { from: [0, 0, 300], to: [282, 103, -100], fov: 50 } },
  // the wall from 20 km: in a gap between two bands, low under the grey
  'wall-20': { stage: { out: 53, from: 'gap', up: 1800, fast: 230 }, look: [0.12, 0.0, 62] },
  'wall-20-high': { stage: { out: 53, from: 'gap', up: 6000, fast: 230 }, look: [0.3, 0.0, 62] },
  'wall-10': { stage: { out: 45, from: 320, up: 3000, course: 140, fast: 250 }, look: [0, 0.1, 62] },
  bands: { stage: { out: 80, from: 320, up: 3000, course: 140, fast: 250 }, look: [0.35, 0.12, 62] },
  'bands-in': { at: 12 },
  rain: { stage: { out: 27.5, from: 320, up: 1200, course: 140, fast: 230 }, look: [0.5, 0.1, 62] },
  'rain-seat': { stage: { out: 66, from: 320, up: 3000, course: 140, fast: 250 }, view: 'cockpit' },
  wall: { stage: { out: 27, from: 320, up: 3000, course: 140, fast: 250, bank: 14 }, look: [0.3, 0.12, 62] },
  'wall-edge': { stage: { out: 20.5, from: 320, up: 3000, course: 140, fast: 250 }, look: [0, 0.14, 62] },
  'eye-up': { stage: { out: 4, from: 320, up: 1500, course: 140, fast: 160, nose: 4 }, eye: { from: [-30, 40, -8], to: [20, -40, 60], fov: 75 } },
  'eye-across': { stage: { out: 9, from: 320, up: 2500, course: 140, fast: 200, bank: -10 }, look: [0.25, 0.1, 62] },
  // toward the wall the Sun is on: the craft goes north-west, the eye behind it
  'eye-north': { stage: { out: 9, from: 140, up: 2500, course: 320, fast: 200 }, eye: { from: [38, -46, 14], to: [-600, 720, 260], fov: 62 } },
  'eye-wide': { stage: { out: 12, from: 150, up: 4000, course: 330, fast: 200 }, eye: { from: [40, -60, 20], to: [-500, 800, 420], fov: 85 } },
  // lightning: a flash put in the band ahead, and in the wall beside the craft
  flash: { stage: { out: 66, from: 320, up: 3000, course: 140, fast: 250 }, flash: [[62, 318, 4500, 1]], look: [0.2, 0.1, 62] },
  'flash-wall': { stage: { out: 44, from: 320, up: 3000, course: 140, fast: 250 }, flash: [[33, 322, 6000, 1]], look: [0, 0.12, 62] },
  'eye-low': { stage: { out: 2, from: 20, up: 300, course: 200, fast: 110, nose: 5 }, look: [-0.5, 0.08, 62] },
  'eye-high': { stage: { out: 6, from: 320, up: 9000, course: 140, fast: 250 }, look: [0.2, 0.3, 70] },
};

export const HELPER = `(cfg) => {
  const o = window.orbitSketch, c = o.core, RE = 6371000, D = Math.PI / 180;
  if (!o.stormShots) {
    Object.defineProperty(o.state, 'debt', { get: () => 0, set: () => {}, configurable: true });   // the flight stands still but for what is asked of it
    const e = document.createElement('style'); o.renderer.domElement.classList.add('storm-view'); e.textContent = 'body *:not(.storm-view) { visibility: hidden !important; } .storm-view { visibility: visible !important; }'; document.head.append(e);
    const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], x = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], mul = (a, k) => a.map((v) => v * k), plus = (a, b) => a.map((v, i) => v + b[i]);
    const axes = (la, lo) => { la *= D; lo *= D; const up = [Math.cos(la) * Math.cos(lo), Math.cos(la) * Math.sin(lo), Math.sin(la)], east = [-Math.sin(lo), Math.cos(lo), 0]; return { up, east, north: x(up, east) }; };
    const site = axes(32.91569901, -97.02600098), toSite = (v) => [dot(v, site.east), dot(v, site.north), dot(v, site.up)];
    // so many m east and north of the storm's middle, and up, in the site's frame
    const place = (p) => { const m = axes(c.storm.midLat, c.storm.midLon), h = Math.sqrt(RE * RE - p[0] * p[0] - p[1] * p[1]), n = [0, 1, 2].map((i) => (m.up[i] * h + m.east[i] * p[0] + m.north[i] * p[1]) / RE), at = toSite(mul(n, RE + p[2])); return [at[0], at[1], at[2] - RE]; };
    const upAt = (p) => { const e = [p[0], p[1], p[2] + RE], n = Math.hypot(...e); return mul(e, 1 / n); };
    const here = (P) => { const e0 = [0, 1, 2].map((i) => site.east[i] * P[0] + site.north[i] * P[1] + site.up[i] * (P[2] + RE)), r = Math.hypot(...e0), a = axes(Math.asin(e0[2] / r) / D, Math.atan2(e0[1], e0[0]) / D); return { east: toSite(a.east), north: toSite(a.north), up: toSite(a.up) }; };
    o.stormShots = { eye: null, place, upAt, here };
    o.stormShots.stage = (q) => {
      const read = c.read.bind(c), t0 = c.s.t, nose = (q.nose || 0) * D, bank = (q.bank || 0) * D;
      // from: 'gap' is the bearing at which that circle is furthest from any band of rain (storm.cpp's bandAt, by the core's own numbers); the course is then inward
      let from = (q.from || 0) * D, way = (q.course || 0) * D;
      if (q.from === 'gap') {
        const S = c.stormShape, r = q.out * 1000, rm = S.rmax0 + 3000 * S.lean, turn = (2 * Math.PI) / S.bands;
        let least = 9;
        for (let b = 0; b < 360; b++) { const th = Math.PI / 2 - b * D, on = th + Math.log(r / rm) / S.bandTan - S.bandTurn, off = Math.abs(on - turn * Math.floor(on / turn + 0.5)); if (turn / 2 - off < least) { least = turn / 2 - off; from = b * D; } }
        way = from + Math.PI + (q.course || 0) * D;
      }
      c.read = () => {
        const s = read(), go = (q.fast || 0) * (s.t - t0), at = [q.out * 1000 * Math.sin(from) + Math.sin(way) * go, q.out * 1000 * Math.cos(from) + Math.cos(way) * go], P = place([...at, q.up]), up = upAt(P);
        let on = plus(place([at[0] + Math.sin(way), at[1] + Math.cos(way), q.up]), mul(P, -1));
        on = plus(on, mul(up, -dot(on, up))); on = mul(on, 1 / Math.hypot(...on));
        const f = plus(mul(on, Math.cos(nose)), mul(up, Math.sin(nose))), r0 = x(on, up), d0 = x(f, r0), r = plus(mul(r0, Math.cos(bank)), mul(d0, Math.sin(bank))), d = x(f, r);
        const m = [[f[0], r[0], d[0]], [f[1], r[1], d[1]], [f[2], r[2], d[2]]], w = Math.sqrt(Math.max(0, 1 + m[0][0] + m[1][1] + m[2][2])) / 2;
        let v = [w, 0, 0, 0];
        if (w > 1e-3) v = [w, (m[2][1] - m[1][2]) / (4 * w), (m[0][2] - m[2][0]) / (4 * w), (m[1][0] - m[0][1]) / (4 * w)];
        else { const i = [0, 1, 2].reduce((a, b) => (m[b][b] > m[a][a] ? b : a), 0), j = (i + 1) % 3, k = (i + 2) % 3, n = Math.sqrt(Math.max(1e-9, 1 + m[i][i] - m[j][j] - m[k][k])) * 2; v = [(m[k][j] - m[j][k]) / n, 0, 0, 0]; v[1 + i] = n / 4; v[1 + j] = (m[j][i] + m[i][j]) / n; v[1 + k] = (m[k][i] + m[i][k]) / n; }
        Object.assign(s, { siteE: P[0], siteN: P[1], siteU: P[2], qw: v[0], qx: v[1], qy: v[2], qz: v[3], alt: q.up, vs: 0, tas: q.fast || 0, mach: (q.fast || 0) / 320, qbar: 0.5 * (q.fast || 0) ** 2, alpha: 3, beta: 0, throttle: q.lever ?? 0.4, g: 1, crashed: 0, onGround: 0, gear: 0 });
        // what the storm is where the craft has been put: the core's own word for that place
        const e0 = [0, 1, 2].map((i) => site.east[i] * P[0] + site.north[i] * P[1] + site.up[i] * (P[2] + RE)), rr = Math.hypot(...e0), ptr = c.m._malloc(64), part = c.m._oc_storm_at(Math.asin(e0[2] / rr) / D, Math.atan2(e0[1], e0[0]) / D, q.up, s.t, ptr), o8 = Array.from(c.m.HEAPF64.subarray(ptr / 8, ptr / 8 + 8));
        c.m._free(ptr);
        Object.assign(c.storm, { near: part ? 1 : 0, part, rain: o8[6], cloud: o8[7], dist: Math.hypot(...at), e: o8[0] + o8[3], n: o8[1] + o8[4], u: o8[2] + o8[5] });
        return s;
      };
      c.read();
    };
    const f = o.ctx.storm;
    f.pose = (ctx, base) => { const g = o.stormShots.eye; if (!g) return null; const P = ctx.P || [c.s.siteE, c.s.siteN, c.s.siteU], a = here(P), at = (p) => P.map((v, i) => v + p[0] * a.east[i] + p[1] * a.north[i] + p[2] * a.up[i]); const eye = at(g.from); return { eye, target: at(g.to), up: upAt(eye), ...(g.fov ? { fov: g.fov } : {}) }; };
  }
  if (cfg.do) new Function('o', 'c', cfg.do)(o, c);
  o.ctx.storm.staged = cfg.flash ? cfg.flash.map(([r, bearing, h, bright]) => ({ r: r * 1000, th: Math.PI / 2 - bearing * D, h, bright })) : null;
  if (cfg.stage) o.stormShots.stage(cfg.stage);
  if (cfg.step > 0 && !cfg.stage) c.step(Math.round(cfg.step * 50)); else c.read();
  o.stormShots.eye = cfg.eye || null;
  o.state.view = Math.max(0, o.ctx.VIEWS.indexOf(cfg.view || 'chase'));
  o.state.heading = null; o.state.cut = true;
  const L = cfg.look || [0, 0.16, 62];
  Object.assign(o.ctx.input.look, { az: L[0], el: L[1], dist: L[2] });
}`;
const settle = '(n) => new Promise((done) => { let left = n; const tick = () => { if (--left > 0) requestAnimationFrame(tick); else { const gl = window.orbitSketch.renderer.getContext(), px = new Uint8Array(4); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); done(true); } }; requestAnimationFrame(tick); })';

async function open(browser, cfg) {
  const p = await browser.newPage({ viewport: { width: W, height: H } }), errs = [];
  p.on('pageerror', (e) => errs.push((e.stack || e.message).split('\n').slice(0, 4).join(' < ')));
  p.on('console', (m) => { if ((m.type() === 'error' || m.type() === 'warning') && !/GPU stall/.test(m.text())) errs.push(m.text().slice(0, 2500)); });
  await p.goto(`${pathToFileURL(page0).href}?q=${cfg.q || q}&res=fixed&scene=storm&guard=off${cfg.query || ''}${extra}`, { timeout: 180000 });
  await p.waitForFunction(() => window.orbitSketch || /^Failed/.test((document.querySelector('#status') || {}).textContent || ''), null, { timeout: 180000 });
  const st = await p.$eval('#status', (e) => e.textContent);
  if (/^Failed/.test(st)) throw new Error(st);
  return { p, errs };
}

async function main() {
  if (process.argv.includes('--list')) { for (const [n, c] of Object.entries(SHOTS)) console.log(n.padEnd(14), JSON.stringify(c)); return; }
  let chromium;
  try { ({ chromium } = require('playwright')); } catch { ({ chromium } = require(join(execSync('npm root -g').toString().trim(), 'playwright'))); }
  mkdirSync(out, { recursive: true });
  const browser = await chromium.launch({ args: ARGS });
  const queue = Object.keys(SHOTS).filter((n) => !only || only.some((x) => (x.endsWith('*') ? n.startsWith(x.slice(0, -1)) : x === n)));
  await Promise.all(Array.from({ length: Math.min(par, queue.length) }, async () => {
    for (let name; (name = queue.shift());) {
      const t = Date.now();
      try {
        const { p, errs } = await open(browser, SHOTS[name]);
        await p.evaluate(`(${HELPER})(${JSON.stringify({ ...SHOTS[name], step: SHOTS[name].at || 0 })})`);
        if (process.argv.includes('--off')) await p.evaluate(() => { const f = window.orbitSketch.ctx.storm; f.over = () => {}; });   // the same place with nothing of the storm drawn
        await p.evaluate(`(${settle})(${Number(opt('settle', 6))})`);
        writeFileSync(join(out, `${name}.png`), await p.screenshot({ timeout: 180000 }));
        const ms = await p.evaluate(() => { const o = window.orbitSketch; return o.state && o.state.frameMs ? o.state.frameMs : 0; });
        console.log(`${name} ${((Date.now() - t) / 1000).toFixed(1)} s${ms ? `, frame ${ms.toFixed(0)} ms` : ''}${errs.length ? `  ! ${[...new Set(errs)].slice(0, 3).join(' | ')}` : ''}`);
        await p.close();
      } catch (e) { console.log(`${name} FAILED ${e.message.slice(0, 900)}`); }
    }
  }));
  await browser.close();
}
if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) main();
