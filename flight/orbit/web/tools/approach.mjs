// Pictures of the approach into the open Ring as the page draws it, at any moments of the core's own flight: the page is opened at the
// glide path's fix, the core stepped on, and the picture taken there. Build the page first (tools/build.mjs); Playwright and its Chromium
// must be there (NODE_PATH=$(npm root -g)).
//
//   node web/tools/approach.mjs shots/a 10 27 46 52 t2 t20 [--w 1366] [--h 768] [--q low] [--view chase|cockpit|deck] [--wind 0..3]
//                                                          [--hand] [--phone] [--ratio 1] [--query "&..."]
//
// writes shots/a-10.png and so on. A moment is seconds from the fix (10 the bridge goes over, 27 over the lake on its wings, 46 the drive
// takes over, 58 straight down), or after the touch with a t before it. --hand: a person takes it four seconds before each. MIT.
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url)), args = process.argv.slice(2), opt = { w: 1366, h: 768, q: 'low', view: 'chase', wind: null, ratio: 1, query: '' }, plain = [];
for (let i = 0; i < args.length; i++) { if (args[i] === '--hand' || args[i] === '--phone') opt[args[i].slice(2)] = true; else if (args[i].startsWith('--')) opt[args[i].slice(2)] = args[++i]; else plain.push(args[i]); }
const [out, ...moments] = plain;
if (!out || !moments.length) { console.error('usage: node web/tools/approach.mjs out-prefix seconds... [--w --h --q --view --wind --hand --phone --ratio --query]'); process.exit(2); }
const { chromium, devices } = createRequire(join(process.env.NODE_PATH || here, '/'))('playwright');
mkdirSync(dirname(resolve(out)), { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
try {
  const size = { width: Number(opt.w), height: Number(opt.h) };
  const p = await (await browser.newContext(opt.phone ? { ...devices['iPhone 13'], deviceScaleFactor: Number(opt.ratio) } : { viewport: size, deviceScaleFactor: Number(opt.ratio) })).newPage();
  p.on('pageerror', (e) => console.error('the page:', e.message));
  await p.goto(`${pathToFileURL(join(here, '..', '..', 'build-web', 'index.html')).href}?q=${opt.q}&res=fixed&scene=approach${opt.wind === null ? '' : `&wind=${opt.wind}`}${opt.query}`, { timeout: 240000 });
  await p.waitForFunction(() => window.orbitSketch && window.orbitSketch.ctx.autoland.where, null, { timeout: 240000 });
  await p.evaluate(({ view }) => {
    const o = window.orbitSketch, { core, ctx } = o, a = ctx.autoland;
    Object.defineProperty(o.state, 'debt', { get: () => 0, set: () => {}, configurable: true });   // the page's own clock stands: the core is stepped from here
    document.getElementById('help')?.classList.remove('shown');
    o.state.view = ctx.VIEWS.indexOf(view === 'deck' ? 'from the Ring' : view);
    const t0 = core.s.t, on = (so) => { while (!so() && !core.s.crashed && core.s.t - t0 < 400) { core.step(5); a.keep(ctx); } };
    window.flyTo = (moment, hand) => {
      const late = moment.startsWith('t'), at = Number(late ? moment.slice(1) : moment);
      if (hand) { on(() => core.s.t - t0 >= at - 4); ctx.input.commands.push('crew'); return 'crew'; }
      on(() => (late ? core.deck.tdT > t0 && core.s.t >= core.deck.tdT + at : core.s.t - t0 >= at));
      return '';
    };
  }, opt);
  const frames = (n) => p.evaluate((n) => new Promise((done) => { let k = n; const f = () => (--k > 0 ? requestAnimationFrame(f) : done(true)); requestAnimationFrame(f); }), n);
  for (const moment of moments) {
    if (await p.evaluate(([m, hand]) => window.flyTo(m, hand), [moment, Boolean(opt.hand)])) { await frames(3); await p.evaluate((m) => window.flyTo(m, false), moment); }
    await p.waitForFunction(() => window.orbitSketch.ctx.autoland.share === 1 || window.orbitSketch.core.deck.onDeck > 0.5 || window.orbitSketch.state.view !== 0, null, { timeout: 120000 });
    await frames(12);
    await p.evaluate(() => { document.getElementById('say').textContent = ''; });
    await p.screenshot({ path: `${out}-${moment}.png`, timeout: 240000 });
    console.log(`${out}-${moment}.png: ${await p.$eval('#statusline', (e) => e.textContent)}`);
  }
} finally { await browser.close(); }
