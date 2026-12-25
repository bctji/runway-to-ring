// the menu's keys tried in the built page: what opens, what C turns to, where a key puts one. node keys.cjs <page> <keys>
const { chromium } = require('playwright');
(async () => {
  const page = process.argv[2], b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 640, height: 360 } });
  const errors = []; p.on('pageerror', (e) => errors.push(String(e).slice(0, 200)));
  await p.goto('file://' + page + '?q=low&res=fixed'); await p.waitForFunction(() => window.orbitSketch, null, { timeout: 40000 });
  const look = () => p.evaluate(() => { const o = window.orbitSketch, box = document.getElementById('scenes'), on = box && box.querySelector('[aria-selected=true]'), c = o.ctx || o;
    return { open: !!(box && box.classList.contains('shown')), page: on && on.textContent, alt: Math.round(c.alt), t: +(c.s ? c.s.t : 0).toFixed(1), tas: Math.round(c.s ? c.s.tas : 0) }; });
  const until = async (f, ms) => { const t0 = Date.now(); let l = await look(); while (!f(l) && Date.now() - t0 < ms) { await p.waitForTimeout(150); l = await look(); } return l; };
  await p.waitForTimeout(1500); console.log('title', JSON.stringify(await look()));
  await p.keyboard.press('\\'); console.log('\\ on the title', JSON.stringify(await until((l) => l.open, 6000)));
  for (const k of (process.argv[3] || '-=27').split('')) {
    let l = await look();
    if (!l.open) { await p.keyboard.press('\\'); l = await until((x) => x.open, 6000); }
    const first = l.page;
    for (let i = 0; i < 3 && !/FREE/.test(l.page || ''); i++) { await p.keyboard.press('c'); await p.waitForTimeout(250); l = await look(); }
    await p.keyboard.press(k); await until((x) => !x.open, 9000); await p.waitForTimeout(900); console.log(k, 'opened at', first, 'chosen on', l.page, JSON.stringify(await look()));
  }
  console.log('errors', errors);
  await b.close();
})().catch((e) => { console.log('FAILED', e.message.split('\n')[0]); process.exit(1); });
