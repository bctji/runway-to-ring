// A picture of the autoland's approach at any moment of a made-up flight of it (test/rehearsal.mjs), its solver made up too: for looking
// at what the page draws, in the light one wants, before or without the core's own. Build the page first (tools/build.mjs); Playwright and
// its Chromium must be there (NODE_PATH=$(npm root -g)).
//
//   node web/tools/rehearse.mjs out.png 27 [--w 1366] [--h 768] [--q low] [--view chase|cockpit|deck] [--hand] [--sun 0.6] [--phone]
//
// The moment is in seconds from the fix: 10 the bridge goes over, 27 over the lake, 64 the last metres, 72 the hover, t2 two seconds after the
// touch. --sun: how square the Sun stands to the deck, 1 noon, under 0 night. Nothing it shows is a measurement. MIT.
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url)), args = process.argv.slice(2);
const opt = { w: 1366, h: 768, q: 'low', view: 'chase', sun: 0.6 }, plain = [];
for (let i = 0; i < args.length; i++) { if (args[i] === '--hand' || args[i] === '--phone') opt[args[i].slice(2)] = true; else if (args[i].startsWith('--')) opt[args[i].slice(2)] = args[++i]; else plain.push(args[i]); }
const [out, moment = '27'] = plain;
if (!out) { console.error('usage: node web/tools/rehearse.mjs out.png seconds [--w --h --q --view --hand --sun --phone]'); process.exit(2); }
const { chromium, devices } = createRequire(join(process.env.NODE_PATH || here, '/'))('playwright');
const esbuild = createRequire(join(here, '..', '..', '..', 'web', 'package.json'))('esbuild');
const bundle = esbuild.buildSync({ stdin: { contents: "export * from './rehearsal.mjs'; export { airAt } from '../src/ring-air.js';", resolveDir: join(here, '..', 'test'), loader: 'js' }, bundle: true, format: 'iife', globalName: 'Rehearsal', write: false }).outputFiles[0].text;
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
try {
  const p = await (await browser.newContext(opt.phone ? devices['iPhone 13'] : { viewport: { width: Number(opt.w), height: Number(opt.h) } })).newPage();
  p.on('pageerror', (e) => console.error('the page:', e.message));
  await p.goto(`${pathToFileURL(join(here, '..', '..', 'build-web', 'index.html')).href}?q=${opt.q}&res=fixed&at=775&world=open`, { timeout: 240000 });
  await p.waitForFunction(() => window.orbitSketch, null, { timeout: 240000 });
  await p.addScriptTag({ content: bundle });
  await p.evaluate(({ sun, hand, view, moment }) => {
    const o = window.orbitSketch, core = o.core, s = core.s;
    document.getElementById('help')?.classList.remove('shown');
    Object.defineProperty(o.state, 'debt', { get: () => 0, set: () => {}, configurable: true });
    const noon = () => { const a = Math.PI / 6, y = [s.ringAxE, s.ringAxN, s.ringAxU], x = [s.ringRefE, s.ringRefN, s.ringRefU], z = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]]; return -x.map((v, i) => v * Math.sin(a) + z[i] * Math.cos(a)).reduce((q, v, i) => q + v * [s.sunE, s.sunN, s.sunU][i], 0); };
    for (let n = 0; n < 9000 && Math.abs(noon() - sun) > 0.02; n++) core.step(1);   // the wheel turned until the light is right
    const read = core.read.bind(core), sigmaAt = (h) => Rehearsal.airAt(core, h).sigma, t = moment.startsWith('t') ? Rehearsal.LAND.touchAt() + Number(moment.slice(1)) : Number(moment);
    core.read = () => { read(); Rehearsal.overlay(core, Rehearsal.rehearse(t, { sigmaAt, solver: true, hand, off: hand ? (x) => ({ gs: 6 * Math.sin(x / 8), loc: -8 * Math.sin(x / 11), fast: 2 }) : null })); return core.s; };
    window.before = () => {   // what came before the moment, for the pictures of who held it up and of the ways given up
      const a = o.ctx.autoland, now = core.s.t;
      a.heldBy.clear();
      a.ways.clear();
      for (let x = 0; x <= t; x += 0.1) { const r = Rehearsal.rehearse(x, { sigmaAt, solver: true }); a.heldBy.see(r.autoland); if (t - x < 3) a.ways.see({ madeWay: r.autoland.way }, r.autoland, now - (t - x)); }
    };
    o.state.view = o.ctx.VIEWS.indexOf(view === 'deck' ? 'from the Ring' : view);
  }, { sun: Number(opt.sun), hand: !!opt.hand, view: opt.view, moment });
  await p.waitForFunction(() => window.orbitSketch.ctx.autoland.share === 1 && window.orbitSketch.ctx.autoland.shown === 1 || window.orbitSketch.core.deck.onDeck > 0.5, null, { timeout: 120000 });
  await p.evaluate(() => window.before());
  await p.evaluate(() => new Promise((done) => { let k = 5; const f = () => (--k > 0 ? requestAnimationFrame(f) : done(true)); requestAnimationFrame(f); }));
  await p.evaluate(() => { document.getElementById('say').textContent = ''; });
  await p.screenshot({ path: out, timeout: 240000 });
  console.log(`${out}: ${await p.$eval('#statusline', (e) => e.textContent)}`);
} finally { await browser.close(); }
