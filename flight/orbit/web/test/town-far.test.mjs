// Dallas from the first job's way to it, in the built page: its towers are walls and not salt and pepper from 4 km (a window
// narrower than a pixel has its floor's share of light, not a lamp by chance), and the houses that stand under the eye at 5 km
// stand under it at 3 (earth-standing.test.mjs has the layout; here it is what is drawn). Build first. Skipped without a built
// page or without Playwright and its Chromium. ORBIT_PAGE=<index.html> measures another page. MIT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { INIT } from '../tools/look.mjs';

const require = createRequire(import.meta.url);
const page = process.env.ORBIT_PAGE ? pathToFileURL(process.env.ORBIT_PAGE) : new URL('../../build-web/index.html', import.meta.url);
let chromium = null;
try { ({ chromium } = require('playwright')); } catch { /* not installed here */ }
const why = !existsSync(fileURLToPath(page)) ? 'no built page: run tools/build.mjs' : !chromium ? 'Playwright is not installed' : false;
const ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
const W = 640, H = 360, DAWN = '2026-11-13T13:05Z';

// km short of Dallas on the line from the runway (125 degrees), m up
function short(km, alt) {
  const K = 111195, c = Math.cos(32.85 * Math.PI / 180), dx = 21160 - 0.8171 * km * 1000, dy = -14922 + 0.5765 * km * 1000;
  return [32.91569901 + dy / K, -97.02600098 + dx / (K * c), alt, 125.19, 0];
}
async function open(browser, q, place, look, date = DAWN) {
  const p = await browser.newPage({ viewport: { width: W, height: H } }), errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  await p.goto(`${page.href}?q=${q}&res=fixed&date=${date}&at=1`, { timeout: 240000 });
  await p.waitForFunction(() => window.orbitSketch, null, { timeout: 240000 });
  await p.evaluate(`(${INIT})(${JSON.stringify({ place, look })})`);
  return { p, errors };
}
const frames = (p, n) => p.evaluate((k) => new Promise((done) => { let left = k; const tick = () => (--left > 0 ? requestAnimationFrame(tick) : done()); requestAnimationFrame(tick); }), n);
// the picture as the screen has it: [r, g, b, a] a pixel, rows from the top
async function picture(p) {
  const png = (await p.screenshot({ timeout: 120000 })).toString('base64');
  return p.evaluate(async ([b64, w, h]) => {
    const img = new Image();
    img.src = `data:image/png;base64,${b64}`;
    await img.decode();
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const g = c.getContext('2d');
    g.drawImage(img, 0, 0, w, h);
    return Array.from(g.getImageData(0, 0, w, h).data);
  }, [png, W, H]);
}
// the pixels a thing covers: where the picture with it differs from the picture without
async function covered(p, hide) {
  await frames(p, 3);
  const withIt = await picture(p);
  await p.evaluate(`(() => { const o = window.orbitSketch; ${hide}; })()`);
  await frames(p, 3);
  const without = await picture(p), on = new Uint8Array(W * H), lum = new Float32Array(W * H);
  for (let i = 0; i < W * H; i++) {
    lum[i] = 0.299 * withIt[4 * i] + 0.587 * withIt[4 * i + 1] + 0.114 * withIt[4 * i + 2];
    on[i] = Math.abs(withIt[4 * i] - without[4 * i]) + Math.abs(withIt[4 * i + 1] - without[4 * i + 1]) + Math.abs(withIt[4 * i + 2] - without[4 * i + 2]) > 24 ? 1 : 0;
  }
  return { on, lum, count: on.reduce((a, b) => a + b, 0) };
}

test('from 4 km Dallas is towers with walls, not salt and pepper', { skip: why, timeout: 900000 }, async () => {
  const browser = await chromium.launch({ args: ARGS });
  try {
    for (const q of ['medium', 'low']) {
      const { p, errors } = await open(browser, q, short(4, 150), [0.5, 0.05, 60]);
      const { on, lum, count } = await covered(p, "o.earth.night.near.traverse((m) => { if (/^towers /.test(m.name)) m.visible = false; })");
      assert.ok(count > 500, `${q}: the towers cover ${count} pixels`);
      // how much a pixel of a tower differs from the next one along and the next one down, over what they have between them
      let rough = 0, pairs = 0, sum = 0;
      for (let y = 0; y < H - 1; y++) for (let x = 0; x < W - 1; x++) {
        const i = y * W + x;
        if (!on[i]) continue;
        sum += lum[i];
        if (on[i + 1]) { rough += Math.abs(lum[i] - lum[i + 1]); pairs++; }
        if (on[i + W]) { rough += Math.abs(lum[i] - lum[i + W]); pairs++; }
      }
      const grain = rough / pairs / (sum / count);
      console.log(`# ${q}: the towers cover ${count} pixels, a pixel differs from its neighbour by ${grain.toFixed(3)} of their mean`);
      assert.ok(grain < 0.09, `${q}: a tower's pixel differs from its neighbour by ${grain.toFixed(3)} of the mean`);
      assert.deepEqual(errors, [], q);
      await p.close();
    }
  } finally { await browser.close(); }
});

test('the houses under the eye 5 km short of Dallas are under it at 3 km, at 2 km and past the town', { skip: why, timeout: 900000 }, async () => {
  const browser = await chromium.launch({ args: ARGS });
  try {
    for (const km of [5, 3, 2, -2.5]) {
      const { p } = await open(browser, 'medium', short(km, 150), [0, 0.3, 60]);
      await frames(p, 8);
      const { count } = await covered(p, "for (const m of o.earth.standing.group.children) if (m.name === 'homes' || m.name === 'trees') m.geometry.instanceCount = 0");
      console.log(`# ${km} km short of Dallas: houses and trees cover ${count} pixels of ${W * H}`);
      assert.ok(count > 0.03 * W * H, `${km} km short of Dallas houses and trees cover ${count} pixels`);
      await p.close();
    }
  } finally { await browser.close(); }
});

// At the low tier no streets are drawn over the downtown: what is seen between the towers is the country's own painting, and
// that has the town's plan in it (earth-country.js, downtown()): streets a block apart, dark between lighter courts.
test('low: under Dallas\'s towers the ground is streets and blocks, not fields', { skip: why, timeout: 900000 }, async () => {
  const browser = await chromium.launch({ args: ARGS });
  try {
    const { p } = await open(browser, 'low', short(0.2, 420), [0, 1.25, 60], '2026-11-12T19:00Z');
    await p.evaluate("window.orbitSketch.earth.night.near.traverse((m) => { if (/^towers /.test(m.name)) m.visible = false; })");
    await frames(p, 10);
    // a strip of the ground left of the craft, with the painter's downtown and with it taken away (its reach set to a metre, the
    // maps drawn again): most of the strip is another colour, so what is seen there is the plan
    const withIt = await picture(p);
    await p.evaluate("(() => { const c = window.orbitSketch.earth.country; for (const v of c.ground.material.uniforms.uCore.value) v.z = 1; c.drawn.fill(null); })()");
    await frames(p, 14);
    const without = await picture(p);
    let n = 0, other = 0;
    for (let y = 60; y < 300; y++) for (let x = 20; x < 240; x++) { const i = 4 * (y * W + x); n++; if (Math.abs(withIt[i] - without[i]) + Math.abs(withIt[i + 1] - without[i + 1]) + Math.abs(withIt[i + 2] - without[i + 2]) > 30) other++; }
    console.log(`# low, over the downtown at noon: ${(100 * other / n).toFixed(0)} % of the ground is the town's plan and not the country's`);
    assert.ok(other > 0.5 * n, `${(100 * other / n).toFixed(0)} % of the ground under the towers is the town's plan`);
    await p.close();
  } finally { await browser.close(); }
});

// Low draws no house: the painter's roofs are all a phone has of a suburb, and they are light enough to be seen as rows.
test('low: 3 km short of Dallas the ground has roofs on it that the painting of a tier with houses does not need', { skip: why, timeout: 900000 }, async () => {
  const browser = await chromium.launch({ args: ARGS });
  try {
    const { p } = await open(browser, 'low', short(3, 150), [0, 0.3, 60], '2026-11-12T19:00Z');
    assert.equal(await p.evaluate(() => window.orbitSketch.earth.country.paintOnly.value), 1);
    await frames(p, 10);
    const lum = (px, i) => 0.299 * px[4 * i] + 0.587 * px[4 * i + 1] + 0.114 * px[4 * i + 2], withIt = await picture(p);
    await p.evaluate(() => window.orbitSketch.earth.country.stands(true));
    await frames(p, 14);
    const without = await picture(p);
    let n = 0, lighter = 0;
    for (let y = 200; y < 350; y++) for (let x = 20; x < 620; x++) { const i = y * W + x; n++; if (lum(withIt, i) > lum(without, i) + 12) lighter++; }
    console.log(`# low, 3 km short of Dallas at noon: ${(100 * lighter / n).toFixed(0)} % of the ground is lighter for its roofs`);
    assert.ok(lighter > 0.08 * n, `${(100 * lighter / n).toFixed(0)} % of the ground is lighter for its roofs`);
    await p.close();
  } finally { await browser.close(); }
});

// At the job's dawn the Sun is a degree up: most of the towns' lamps are out, and those still lit are amber, not white.
test('at dawn the lamps that are still lit are few and amber', { skip: why, timeout: 900000 }, async () => {
  const browser = await chromium.launch({ args: ARGS });
  try {
    const { p } = await open(browser, 'medium', short(5, 600), [0, 0.16, 55]);
    await frames(p, 6);
    const withIt = await picture(p);
    await p.evaluate("window.orbitSketch.earth.night.near.traverse((m) => { if (m.name === 'home') m.geometry.setDrawRange(0, 0); })");
    await frames(p, 3);
    const without = await picture(p);
    let n = 0, red = 0, blue = 0;
    for (let i = 0; i < W * H; i++) {
      const dr = withIt[4 * i] - without[4 * i], db = withIt[4 * i + 2] - without[4 * i + 2];
      if (dr + (withIt[4 * i + 1] - without[4 * i + 1]) + db > 36) { n++; red += dr; blue += db; }
    }
    console.log(`# dawn, 5 km short at 600 m: ${n} pixels have a lamp in them; they add ${(blue / red).toFixed(2)} as much blue as red`);
    assert.ok(n > 200 && n < 4500, `${n} pixels with a lamp`);
    assert.ok(blue / red < 0.75, `the lamps add ${(blue / red).toFixed(2)} as much blue as red`);
    await p.close();
  } finally { await browser.close(); }
});
