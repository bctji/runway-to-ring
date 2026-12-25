// what a frame costs, by place: node time.mjs --page <html> --q low --query world=open [--only a,b]. In software, so the times
// compare pages with each other only. A frame's time: from the pipeline's start to a one-pixel read that waits for it.
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { parseArgs } from 'node:util';
const require = createRequire('/opt/node22/lib/node_modules/');
const { chromium } = require('playwright');
const { values: opt } = parseArgs({ options: { page: { type: 'string' }, q: { type: 'string', default: 'low' }, query: { type: 'string', default: '' }, only: { type: 'string', default: 'far25,hub,high,app200,app60,hover,up' }, n: { type: 'string', default: '4' }, size: { type: 'string', default: '1280x720' }, hide: { type: 'string', default: '' } } });
const [W, H] = opt.size.split('x').map(Number);
const PLACES = {
  far25: { eyeP: [12000, -14500, 16500], atP: [0, 0, 0], up: [0, 1, 0] }, hub: { eyeP: [-230, -420, 330], at: [2618, 0, 0], up: [0, 1, 0] },
  high: { eye: [2300, 300, 900], at: [5200, 0, 250], up: 'floor' }, app200: { eye: [1713, 0, 200], at: [900, 0, 60], up: 'floor' },
  app60: { eye: [381, 0, 60], at: [-400, 0, 20], up: 'floor' }, hover: { eye: [40, 0, 24], at: [-700, 60, 30], up: 'floor' }, up: { eye: [0, 0, 3], at: [15000, 0, 0], up: [0, 1, 0] },
  fields: { eye: [9300, -200, 90], at: [10100, 60, 0], up: 'floor' }, woods: { eye: [19700, 0, 70], at: [20600, 60, 10], up: 'floor' }, town: { eye: [-900, 90, 45], at: [-1500, -40, 20], up: 'floor' },
};
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
page.on('pageerror', (e) => console.log('page error:', e.message));
await page.goto(`${pathToFileURL(resolve(opt.page)).href}?q=${opt.q}&res=fixed&at=775${opt.query ? '&' + opt.query : ''}`);
await page.waitForFunction(() => window.orbitSketch, null, { timeout: 200000 });
await page.evaluate(() => {
  const o = window.orbitSketch, V3 = o.ctx.camera.position.constructor, lab = window.lab = { pose: null };
  Object.defineProperty(o.state, 'debt', { get: () => 0, set: () => {}, configurable: true });
  lab.P = (s, y, h) => { const a = Math.PI / 6 + s / 5000, r = 5000 - h; return [r * Math.sin(a), y, r * Math.cos(a)]; };
  const ringUpdate = o.ring.update.bind(o.ring);
  o.ring.update = (rel, axis, ref, ...rest) => {
    if (lab.pose) {
      const y = axis, x = ref, z = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]];
      lab.world = (p) => [0, 1, 2].map((i) => x[i] * p[0] + y[i] * p[1] + z[i] * p[2]);
      const e = lab.world(lab.pose.eye);
      for (let i = 0; i < 3; i++) rel[i] = -e[i];
    }
    ringUpdate(rel, axis, ref, ...rest);
  };
  const earthUpdate = o.earth.update.bind(o.earth);
  o.earth.update = (camera, ...rest) => {
    if (lab.pose) { camera.up.set(...lab.world(lab.pose.up)); camera.lookAt(new V3(...lab.world([0, 1, 2].map((i) => lab.pose.at[i] - lab.pose.eye[i])))); camera.updateMatrixWorld(); o.craft.group.visible = false; }
    earthUpdate(camera, ...rest);
  };
  const gl = o.renderer.getContext(), px = new Uint8Array(4), tex = gl.createTexture(), fb = gl.createFramebuffer();
  gl.bindTexture(gl.TEXTURE_2D, tex); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, 1, 1);
  gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  o.renderer.resetState();
  const sync = () => { const was = gl.getParameter(gl.READ_FRAMEBUFFER_BINDING); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, fb); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, was); };
  const render = o.pipeline.render.bind(o.pipeline);
  o.pipeline.render = (draw) => { sync(); const t = performance.now(); render(draw); sync(); (lab.times ||= []).push(performance.now() - t); };
});
if (opt.hide) await page.evaluate((h) => { const f = () => window.orbitSketch.ring.group.traverse((m) => { if (h.split(',').includes(m.name) && m.material) m.material.visible = false; }); return new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => { f(); r(); }))); }, opt.hide);
// each named part of the Ring hidden in turn, the least of n frames each: what is saved without it, ms
const names = await page.evaluate(async () => { const f = () => new Promise((r) => requestAnimationFrame(() => r())); await f(); await f(); await f(); const n = new Map(); window.orbitSketch.ring.group.traverse((m) => { if (m.isMesh || m.isPoints) { const g = m.geometry, k = m.name || `(${m.material.type})`, t = (g.index ? g.index.count : g.attributes.position.count) / 3 * (m.isInstancedMesh ? m.count : g.isInstancedBufferGeometry ? g.instanceCount : 1); n.set(k, (n.get(k) || 0) + (m.isPoints ? 0 : t)); } }); return [...n]; });
for (const name of opt.only.split(',')) {
  const r = await page.evaluate(async ({ p, n, names }) => {
    const o = window.orbitSketch, lab = window.lab, eye = p.eyeP || lab.P(...p.eye), at = p.atP || lab.P(...p.at), l = Math.hypot(eye[0], eye[2]);
    lab.pose = { eye, at, up: p.up === 'floor' ? [-eye[0] / l, 0, -eye[2] / l] : p.up };
    const f = () => new Promise((r) => requestAnimationFrame(() => r()));
    await f(); await f(); await f();
    const run = async (hide) => {
      const off = []; o.ring.group.traverse((m) => { if ((m.isMesh || m.isPoints) && hide && (m.name || `(${m.material.type})`) === hide && m.material.visible) { m.material.visible = false; off.push(m.material); } });
      await f(); lab.times = []; for (let i = 0; i < n; i++) await f();
      for (const m of off) m.visible = true;
      return Math.min(...lab.times);
    };
    const out = [], base = [await run(null)];
    for (const [k] of names) { out.push([k, await run(k)]); }
    base.push(await run(null));
    return { base: Math.min(...base), bases: base, out };
  }, { p: PLACES[name], n: Number(opt.n), names });
  console.log(`${opt.q} ${name}: ${r.bases.map((x) => x.toFixed(0)).join(', ')} ms; without: ` + r.out.map(([k, t]) => [k, r.base - t]).filter(([, d]) => d > 1.5).sort((a, b) => b[1] - a[1]).map(([k, d]) => `${k} -${d.toFixed(0)}`).join('  '));
}
console.log('triangles: ' + names.sort((a, b) => b[1] - a[1]).slice(0, 14).map(([k, t]) => `${k} ${(t / 1000).toFixed(1)}k`).join('  '));
await browser.close();
