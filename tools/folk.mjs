#!/usr/bin/env node
// folk.mjs: people put somewhere on the built page and photographed, to be looked at: nine running to the eye across the platform's deck with the great wave behind them;
// four at five metres; and some about the craft on the runway, two on its ladder. It is also how folk.js is called, shown three times. MIT.
//
//   node flight/orbit/tools/folk.mjs --out <folder> [--only nine,four,ladder] [--q medium] [--w 1280 --h 720] [--page flight/orbit/build-web/index.html] [--since 0]
//
// --since: so many seconds on, for them to be seen going. Playwright and its Chromium must be installed (npm root -g); drawn in software. Not committed.

import { execSync } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url)), require = createRequire(import.meta.url);
const ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
const opt = (n, d) => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] : d; };

// Each: the start point, seconds flown first, the great wave's coming, the eye and what it looks at (in the place's own metres), its lens, and who: a function's body, of
// at(a, up, z) and way(a, z), places and ways in the site's axes; t, s; folk. On the platform a is along, the way to the shore, z to the right of that; by the craft, ahead and to its right.
const STAGES = {
  nine: { query: 'scene=gulf', fly: 25.4, wave: 34, eye: [-21, 41.1, 1.2], look: [-38, 41.62, 0.05], fov: 27, who: `
    const lane = [0.9, -1.6, 2.6, -0.2, -2.9, 1.9, -0.9, 3.4, -2.0], wind = way(-13, 4);
    return lane.map((z, i) => { const pace = 4.3 + 0.35 * (i % 4), a = -31.2 - 1.75 * i - 0.8 * Math.sin(i * 2.4) + pace * t; return { kind: 'suit', at: at(a, 40, z), way: way(1, -0.03 * z), does: 'run', pace, since: 1.18 + i * 0.283 + t, own: (i * 0.618 + 0.07) % 1, wind, arm: i === 3 ? 'helmet' : i === 5 ? 'shield' : undefined, look: i % 3 === 1 ? undefined : at(-12, 43.5, 0) }; });` },
  four: { query: 'scene=gulf', fly: 0.1, eye: [-25.6, 41.45, 0], look: [-31, 41, -0.05], fov: 26, who: `
    const wind = way(-12, 4), eye = at(-26, 41.5, 0.2);
    return [{ kind: 'suit', at: at(-31.2, 40, -0.75), way: way(1, 0.12), does: 'shield', since: 2 + t, own: 0.07, wind, look: eye }, { kind: 'suit', at: at(-31, 40, 0.55), way: way(1, -0.1), does: 'stand', since: 3 + t, own: 0.61, wind, look: eye },
      { kind: 'doctor', at: at(-32 + 4 * t, 40, 1.75), way: way(1, -0.25), does: 'run', pace: 4, since: 1.45 + t, own: 0.52, wind }, { kind: 'climber', at: at(-31.8, 40, -1.95), way: way(1, 0.35), does: 'hold', since: 2 + t, own: 0.2, wind }];` },
  ladder: { query: 'scene=runway&date=2026-11-12T19:00Z', fly: 0.1, eye: [13.6, -0.99, -10.2], look: [10.2, -1.6, -3.4], fov: 36, who: `
    const wind = way(-9, -4), on = (a, z) => { const p = at(a, 0, z); return [p[0], p[1], 0]; };
    return [folk.aboard(2.4 + t, { own: 0.07, wind }), folk.aboard(0.5 + t, { own: 0.61, wind }), { kind: 'suit', at: on(10.9, -4.3), way: way(-0.2, 1), does: 'look', since: 3 + t, own: 0.33, wind, look: at(10.4, 0.6, -2) }, { kind: 'suit', at: on(9.4, -4.9), way: way(0.3, 1), does: 'helmet', since: 4 + t, own: 0.81, wind },
      { kind: 'doctor', at: on(12.6 - 2 * t, -5.2 + 3.4 * t), way: way(-0.6, 1), does: 'run', pace: 4, since: 1.3 + t, own: 0.25, wind }, { kind: 'climber', at: on(7.8, -5.6), way: way(0.8, 1), does: 'wave', since: 1.3 + t, own: 0.44, wind, look: at(12, 1, -1) }].filter((q) => !q.done);` },
};

// In the page: the clock held, the eye where the stage has it, and the people asked for every frame, as a part of the page would.
function stage(S) {
  const o = window.orbitSketch, c = o.ctx, F = c.folk, add = (a, b) => a.map((x, i) => x + b[i]), back = (v) => [v[0], -v[2], v[1]];
  Object.defineProperty(o.state, 'debt', { get: () => 0, set: () => {}, configurable: true });
  if (S.wave) c.sea.letGo(c, S.wave);
  o.core.step(Math.round(S.fly * 50));
  const m = () => c.sea.rig && c.sea.rig.group.matrix.elements, rig = /gulf/.test(S.query);
  const way = (a, z) => (rig ? back([0, 1, 2].map((i) => m()[i] * a + m()[8 + i] * z)) : [0, 1, 2].map((i) => c.axes.fwd[i] * a + c.axes.right[i] * z));
  const at = (a, up, z) => (rig ? add(back([0, 1, 2].map((i) => m()[i] * a + m()[4 + i] * up + m()[8 + i] * z + m()[12 + i])), c.cam) : c.P.map((v, i) => v + c.axes.fwd[i] * a - c.axes.down[i] * up + c.axes.right[i] * z));
  const who = new Function('at', 'way', 't', 'folk', S.who), update = F.update.bind(F), fx = c.fx, pose = fx.pose.bind(fx);
  F.update = (ctx) => { if (!rig || m()) F.put(who(at, way, S.t, F)); update(ctx); };
  fx.pose = (ctx, base, x) => {
    pose(ctx, base, x);
    if (rig && !m()) return base;
    if (ctx.camera.fov !== S.fov) { ctx.camera.fov = S.fov; ctx.camera.updateProjectionMatrix(); }
    return { eye: at(...S.eye), target: at(...S.look), up: add(at(0, 1, 0), at(0, 0, 0).map((v) => -v)), fov: S.fov };
  };
}

function playwright() { try { return require('playwright'); } catch { return require(join(execSync('npm root -g').toString().trim(), 'playwright')); } }
async function main() {
  const file = resolve(opt('page', join(here, '..', 'build-web', 'index.html'))), out = resolve(opt('out', 'folk')), only = opt('only', Object.keys(STAGES).join(',')).split(',');
  if (process.argv.includes('--help')) { console.log(`node flight/orbit/tools/folk.mjs --out <folder> [--only ${Object.keys(STAGES).join(',')}] [--q medium] [--w 1280 --h 720] [--since 0]`); return 0; }
  if (!existsSync(file)) throw new Error(`no page at ${file}: build it first (README, Build and test)`);
  mkdirSync(out, { recursive: true });
  const browser = await playwright().chromium.launch({ args: ARGS });
  try {
    for (const name of only) {
      if (!STAGES[name]) throw new Error(`no stage ${name}: ${Object.keys(STAGES).join(', ')}`);
      const S = { ...STAGES[name], t: Number(opt('since', 0)) }, p = await browser.newPage({ viewport: { width: Number(opt('w', 1280)), height: Number(opt('h', 720)) } }), frames = (n) => p.evaluate((k) => new Promise((done) => { const f = () => (--k > 0 ? requestAnimationFrame(f) : done()); requestAnimationFrame(f); }), n);
      p.setDefaultTimeout(600000);
      p.on('pageerror', (e) => console.log(`  ${name}: ${e.message}`));
      await p.goto(`${pathToFileURL(file).href}?q=${opt('q', 'medium')}&res=fixed&${S.query}`);
      await p.waitForFunction(() => window.orbitSketch && window.orbitSketch.ctx.cam);
      await p.addStyleTag({ content: 'body > :not(canvas), body > * :not(canvas) { visibility: hidden !important; } canvas { visibility: visible !important; } #hud canvas { visibility: hidden !important; }' });
      await p.evaluate(stage, S);
      await frames(6);
      await p.screenshot({ path: join(out, `${name}.png`), timeout: 600000 });
      console.log(`  ${name}: ${await p.evaluate(() => window.orbitSketch.ctx.folk.all.n)} people, ${join(out, `${name}.png`)}`);
      await p.close();
    }
  } finally { await browser.close(); }
  return 0;
}
main().then((c) => { process.exitCode = c; }, (e) => { console.error(e.message); process.exitCode = 1; });
