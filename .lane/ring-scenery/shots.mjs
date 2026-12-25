// shots.mjs: the built page, its camera put anywhere in the Ring's own frame, a picture taken, the draws counted.
//   node shots.mjs --page <index.html> --out <dir> [--q medium] [--only a,b] [--open 0|1] [--size 1280x720] [--extra 'js']
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { parseArgs } from 'node:util';
const require = createRequire('/opt/node22/lib/node_modules/');
const { chromium } = require('playwright');
const { values: opt } = parseArgs({ options: {
  page: { type: 'string', default: '/home/user/a32x-cbt/flight/orbit/build-web/index.html' },
  out: { type: 'string', default: '/SCRATCH/shots/out' },
  q: { type: 'string', default: 'medium' }, only: { type: 'string', default: '' }, open: { type: 'string', default: '' },
  size: { type: 'string', default: '1280x720' }, extra: { type: 'string', default: '' }, places: { type: 'string', default: '' },
  at: { type: 'string', default: '775' }, count: { type: 'boolean', default: false }, query: { type: 'string', default: '' },
} });
mkdirSync(opt.out, { recursive: true });
const [W, H] = opt.size.split('x').map(Number);
const ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];

// A place: eye [s, y, h]: s m round the floor from the deck's middle (spinward), y along the axis, h over the floor;
// or eyeP [x, y, z] in the Ring's frame. Looking at: at [s, y, h] or atP. up: 'floor' (toward the axis at the eye), or a vector.
// sun: the angle (deg) wanted between the Sun's direction round the axis and the eye's (or `sunAt` s) own up: the core is stepped to it.
const PLACES = {
  far25: { eyeP: [12000, -14500, 16500], atP: [0, 0, 0], up: [0, 1, 0], sunAt: 0, sun: 40, about: '25 km out, off the axis' },
  far25edge: { eyeP: [16000, -6500, 18000], atP: [0, 0, 0], up: [0, 1, 0], sunAt: 0, sun: 40, about: '25 km out, near the plane' },
  hub: { eyeP: [-230, -420, 330], at: [2618, 0, 0], up: [0, 1, 0], sunAt: 2618, sun: 10, about: 'beside the hub, down spoke 1' },
  hubwide: { eyeP: [0, -1500, 0], at: [0, 0, 0], up: 'floor', sunAt: 0, sun: 20, about: 'on the axis by the hub, to the deck' },
  far25day: { eyeP: [12000, -14500, 16500], atP: [0, 0, 0], up: [0, 1, 0], sunAt: 16240, sun: 25, about: '25 km out, the far side of the wheel in the Sun' },
  far10day: { eyeP: [5200, -7200, 7600], atP: [-600, 200, -1000], up: [0, 1, 0], sunAt: 16240, sun: 25, about: '11 km out, coming in' },
  high: { eye: [2300, 300, 900], at: [5200, 0, 250], up: 'floor', sunAt: 4000, sun: 30, about: 'high over the band, along it' },
  high2: { eye: [-3400, 150, 700], at: [-6200, 0, 200], up: 'floor', sunAt: -5000, sun: 30, about: 'high over the band, antispinward' },
  app200: { eye: [1713, 0, 200], at: [900, 0, 60], up: 'floor', sunAt: 1100, sun: 35, about: 'the approach at 200 m' },
  app60: { eye: [381, 0, 60], at: [-400, 0, 20], up: 'floor', sunAt: 0, sun: 35, about: 'the approach at 60 m, the decision point' },
  app120: { eye: [950, 0, 120], at: [100, 0, 20], up: 'floor', sunAt: 500, sun: 35, about: 'the approach at 120 m' },
  hover: { eye: [40, 0, 24], at: [-700, 60, 30], up: 'floor', sunAt: 0, sun: 35, about: 'hovering over the pad' },
  hoverside: { eye: [0, 0, 24], at: [160, -480, 120], up: 'floor', sunAt: 0, sun: 35, about: 'over the pad, toward the wall' },
  night: { eye: [2300, 300, 600], at: [5400, 0, 150], up: 'floor', sunAt: 4000, sun: 170, about: 'the night side, along the band' },
  night200: { eye: [1713, 0, 200], at: [900, 0, 60], up: 'floor', sunAt: 1100, sun: 170, about: 'the approach at night' },
  nightfar: { eyeP: [12000, -14500, 16500], atP: [0, 0, 0], up: [0, 1, 0], sunAt: 0, sun: 220, about: '25 km out, the far side of the deck lit' },
  up: { eye: [0, 0, 3], at: [15000, 0, 0], up: [0, 1, 0], sunAt: 14432, sun: 20, about: 'from the deck, up at the far side' },
  upnight: { eye: [0, 0, 3], at: [15000, 0, 0], up: [0, 1, 0], sunAt: 14432, sun: 180, about: 'from the deck, up at the far side, at night' },
  low: { eye: [3600, 60, 25], at: [4400, -40, 30], up: 'floor', sunAt: 3600, sun: 40, about: '25 m over the land, along it' },
  town: { eye: [-900, 90, 45], at: [-1500, -40, 20], up: 'floor', sunAt: -1100, sun: 50, about: 'over the theatre town' },
  round: { eye: [14432, -260, 160], at: [14432, 60, 0], up: 'floor', sunAt: 14432, sun: 40, about: 'over the Round Town' },
  fields: { eye: [9300, -200, 90], at: [10100, 60, 0], up: 'floor', sunAt: 9500, sun: 50, about: 'over the Fields' },
  woods: { eye: [19700, 0, 70], at: [20600, 60, 10], up: 'floor', sunAt: 20000, sun: 50, about: 'over the Woods and the heath' },
  gardens: { eye: [25000, 100, 120], at: [25700, 200, 0], up: 'floor', sunAt: 25300, sun: 40, about: 'over the Gardens' },
  ground: { eye: [3600, 60, 2], at: [3800, 20, 8], up: 'floor', sunAt: 3600, sun: 40, about: 'a person\'s eye' },
};
if (opt.places) Object.assign(PLACES, (await import(pathToFileURL(resolve(opt.places)).href)).default);

const browser = await chromium.launch({ args: ARGS });
const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
page.on('pageerror', (e) => console.log('page error:', e.message));
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') console.log('console:', m.text().slice(0, 400)); });
const t0 = Date.now();
await page.goto(`${pathToFileURL(resolve(opt.page)).href}?q=${opt.q}&res=fixed&at=${opt.at}${opt.query ? '&' + opt.query : ''}`);
await page.waitForFunction(() => window.orbitSketch || /^Failed/.test((document.querySelector('#status') || {}).textContent || ''), null, { timeout: 600000 });
const failed = await page.evaluate(() => (window.orbitSketch ? '' : document.querySelector('#status').textContent));
if (failed) { console.log(failed); process.exit(1); }
console.log(`loaded in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
await page.evaluate(() => {
  const o = window.orbitSketch;
  Object.defineProperty(o.state, 'debt', { get: () => 0, set: () => {}, configurable: true });
  document.getElementById('help')?.classList.remove('shown');
  for (const id of ['hud', 'status', 'tour-caption', 'buttons', 'stick', 'throttle', 'say', 'perf']) { const e = document.getElementById(id); if (e) e.style.visibility = 'hidden'; }
  const V3 = o.camera ? null : o.ctx.camera.position.constructor;
  const lab = window.lab = { pose: null };
  const R = 5000, DECK = Math.PI / 6;
  lab.P = (s, y, h) => { const a = DECK + s / R, r = R - h; return [r * Math.sin(a), y, r * Math.cos(a)]; };
  // the Ring's update: put the Ring where the wanted eye sees it (the array is main.js's own, read again after)
  const ringUpdate = o.ring.update.bind(o.ring);
  o.ring.update = (rel, axis, ref, ...rest) => {
    if (lab.pose) {
      const y = axis, x = ref, z = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]];
      const world = (p) => [0, 1, 2].map((i) => x[i] * p[0] + y[i] * p[1] + z[i] * p[2]);
      lab.world = world;
      const e = world(lab.pose.eye);
      lab.shift = [0, 1, 2].map((i) => -e[i] - rel[i]);
      for (let i = 0; i < 3; i++) rel[i] = -e[i];
    }
    ringUpdate(rel, axis, ref, ...rest);
  };
  const walk = o.ctx.walk && o.ctx.walk;
  // the orientation, after main.js has set its own: at the last hook before drawing, the Earth's
  const earthUpdate = o.earth.update.bind(o.earth);
  o.earth.update = (camera, ...rest) => {
    if (lab.pose) {
      camera.up.set(...lab.world(lab.pose.up));
      const d = lab.world([0, 1, 2].map((i) => lab.pose.at[i] - lab.pose.eye[i]));
      camera.lookAt(new V3(...d));
      camera.updateMatrixWorld();
      if (lab.shift) { o.craft.group.position.x += lab.shift[0]; o.craft.group.position.y += lab.shift[1]; o.craft.group.position.z += lab.shift[2]; }
      if (lab.pose.craftAt) {   // the craft put where asked, level, nose antispinward, and the Ring told so
        const e = lab.pose.eye, q = lab.P(...lab.pose.craftAt), l = Math.hypot(q[0], q[2]), up = [-q[0] / l, 0, -q[2] / l], nose = [up[2], 0, -up[0]].map((x) => -x * -1), wing = [0, 1, 0];
        const N = nose.map((x) => -x);
        o.craft.group.visible = true;
        o.craft.group.position.set(...lab.world([0, 1, 2].map((i) => q[i] - e[i])));
        const X = new V3(...lab.world(N)), Y = new V3(...lab.world(up)), Z = new V3().crossVectors(X, Y);
        o.craft.group.quaternion.setFromRotationMatrix(new o.ctx.camera.matrix.constructor().makeBasis(X, Y, Z));
        const c = o.ring.open.ground.craft; c.uCraft.value.set(...q); c.uNose.value.set(...N); c.uWing.value.set(0, 1, 0);
      }
      if (lab.pose.hideCraft) o.craft.group.visible = false;
    }
    earthUpdate(camera, ...rest);
  };
  lab.sunAngle = () => {   // the Sun's angle round the axis, in the spokes' convention, from the core's readouts
    const s = o.core.s, S = [s.sunE, s.sunN, s.sunU], x = [s.ringRefE, s.ringRefN, s.ringRefU], y = [s.ringAxE, s.ringAxN, s.ringAxU];
    const z = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]];
    const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    return { a: Math.atan2(dot(S, x), dot(S, z)), axial: dot(S, y) };
  };
});
await page.evaluate(() => { const c = window.orbitSketch.core; c.step(Math.round((780 - c.s.t) / 0.02)); });   // the same instant every time, whatever the page's first frames took
if (opt.extra) await page.evaluate(opt.extra);
const report = [];
const names = opt.only ? opt.only.split(',') : Object.keys(PLACES);
for (const name of names) {
  const p = PLACES[name];
  if (!p) { console.log('no place', name); continue; }
  const t1 = Date.now();
  const info = await page.evaluate(async ({ p }) => {
    const o = window.orbitSketch, lab = window.lab, R = 5000, DECK = Math.PI / 6;
    let eye = p.eyeP || lab.P(...(p.eye || [0, 0, 100])), at = p.atP || lab.P(...(p.at || [100, 0, 0]));
    let up = p.up;
    if (up === 'floor') { const l = Math.hypot(eye[0], eye[2]) || 1; up = [-eye[0] / l, 0, -eye[2] / l]; if (!p.eye && !p.eyeP) up = [0, 1, 0]; if (Math.hypot(eye[0], eye[2]) < 1) { up = [Math.cos(DECK), 0, -Math.sin(DECK)]; } }
    // step the core until the Sun stands p.sun degrees from straight up at p.sunAt
    if (p.sun !== undefined) {
      const target = DECK + p.sunAt / R + Math.PI + p.sun * Math.PI / 180;   // up at the place is toward the axis: the angle + pi
      let best = null;
      for (let i = 0; i < 160; i++) {
        const a = lab.sunAngle().a, d = Math.atan2(Math.sin(a - target), Math.cos(a - target));
        if (Math.abs(d) < 0.012) { best = d; break; }
        o.core.step(Math.abs(d) < 0.08 ? 10 : 50);
      }
    }
    if (p.find) { const L = o.ring.open.life, T = o.core.s.t, A = Math.PI / 6, S = (s) => s - A * R; const f = new Function('L', 'T', 'S', 'P', 'return ' + p.find)(L, T, S, lab.P); eye = f.eye; at = f.at; const l = Math.hypot(eye[0], eye[2]); up = [-eye[0] / l, 0, -eye[2] / l]; }
    lab.pose = { eye, at, up, hideCraft: p.craft !== true, craftAt: p.craftAt };
    if (o.ring.lab) o.ring.lab(p);
    const frame = () => new Promise((r) => requestAnimationFrame(() => r()));
    await frame(); await frame(); await frame();
    const g = o.renderer.info.render;
    return { calls: g.calls, triangles: g.triangles, points: g.points, sun: lab.sunAngle(), t: o.core.s.t };
  }, { p });
  if (!opt.count) await page.screenshot({ path: `${opt.out}/${name}.png` });
  console.log(`${name}: ${info.calls} draws, ${info.triangles} triangles, ${info.points} points, sun ${(info.sun.a * 57.2958).toFixed(0)}° axial ${info.sun.axial.toFixed(3)}, t ${info.t.toFixed(0)} s, ${((Date.now() - t1) / 1000).toFixed(1)} s`);
  report.push({ name, ...info });
}
writeFileSync(`${opt.out}/report.json`, JSON.stringify(report, null, 1));
await browser.close();
