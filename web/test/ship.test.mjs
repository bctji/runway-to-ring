// The supply ship on the page (src/ship-shape.js) is the core's (core/rig.cpp): its shape fills the boxes the core is solid at and stands out of none of them;
// where it lies, and how it leans, is what the core says. The second test needs the core as WebAssembly, the last the built page and Playwright's Chromium. MIT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { boxesOf } from '../src/rig-shape.js';
import { SHIP_KIND, SHIP_OUT, boxNow, shipLamps, supplyShip } from '../src/ship-shape.js';
import { HELPER, SHOTS } from '../tools/gulf.mjs';

const here = dirname(fileURLToPath(import.meta.url)), require = createRequire(import.meta.url);
const built = resolve(process.env.ORBIT_CORE || join(here, '..', '..', 'build-wasm', 'orbit_core.js')), page = resolve(process.env.ORBIT_PAGE || join(here, '..', '..', 'build-web', 'index.html'));
const noCore = !existsSync(built) && `no module at ${built}: build it first`, header = readFileSync(join(here, '..', '..', 'core', 'orbit_rig.h'), 'utf8');

test('its readouts and its kinds are orbit_rig.h\'s', () => {
  const block = header.slice(header.indexOf('OC_SHIP_ALONG = 0'), header.indexOf('OC_SHIP_COUNT')).replace(/\/\*[\s\S]*?\*\//g, '');
  assert.deepEqual(SHIP_OUT, [...block.matchAll(/OC_SHIP_([A-Z]+)/g)].map((m) => m[1].toLowerCase()));
  const kinds = [...header.slice(header.indexOf('OC_RIG_LEG = 0'), header.indexOf('OC_SHIP_CARGO') + 13).replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/OC_(?:RIG|SHIP)_([A-Z]+)/g)].map((m) => m[1].toLowerCase());
  for (const [k, v] of Object.entries(SHIP_KIND)) assert.equal(kinds[v], k);
});

test('what one sees of it is in the boxes one hits, and every box of it is filled, however finely it is drawn', { skip: noCore }, async () => {
  const m = await require(built)(), at = m._oc_ship_boxes_out() / 8, boxes = boxesOf(Array.from(m.HEAPF64.subarray(at, at + m._oc_ship_boxes_out_len())));
  assert.ok(boxes.length >= 5);
  for (const fine of [0, 1, 2]) {
    const S = supplyShip(fine), n = S.at.length / 3, full = boxes.map(() => ({ x0: 1e9, x1: -1e9, y0: 1e9, y1: -1e9, z0: 1e9, z1: -1e9 }));
    let worst = 0, out = 0;
    assert.ok(S.at.every(Number.isFinite) && S.way.every(Number.isFinite) && S.index.every((i) => i >= 0 && i < n));
    for (let i = 0; i < n; i++) {
      const [x, y, z] = S.at.slice(3 * i, 3 * i + 3);
      let least = 1e9;
      boxes.forEach((b, k) => {
        const d = Math.hypot(Math.max(b.x0 - x, 0, x - b.x1), Math.max(b.y0 - y, 0, y - b.y1), Math.max(b.z0 - z, 0, z - b.z1)), f = full[k];
        least = Math.min(least, d);
        if (d < 0.05) { f.x0 = Math.min(f.x0, x); f.x1 = Math.max(f.x1, x); f.y0 = Math.min(f.y0, y); f.y1 = Math.max(f.y1, y); f.z0 = Math.min(f.z0, z); f.z1 = Math.max(f.z1, z); }
      });
      worst = Math.max(worst, least);
      if (least > 0.35) out++;
    }
    assert.ok(worst < 1.1 && out < 0.02 * n, `drawn at ${fine}: ${out} of ${n} corners stand out of its boxes, the worst ${worst.toFixed(2)} m`);
    boxes.forEach((b, k) => { const f = full[k]; for (const [a, c] of [['x0', 'x1'], ['y0', 'y1'], ['z0', 'z1']]) assert.ok((f[c] - f[a]) > 0.62 * (b[c] - b[a]), `drawn at ${fine}, box ${k} is ${(b[c] - b[a]).toFixed(1)} m ${a[0]}, and what is in it ${(f[c] - f[a]).toFixed(1)}`); });
  }
});

test('a box of it that leans is held by the upright one round it, and no larger than it must be', () => {
  for (let i = 0; i < 400; i++) {
    const r = (k) => { const v = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return v - Math.floor(v); }, b = { x0: -30 * r(1), x1: 5 + 20 * r(2), y0: -5 * r(3), y1: 1 + 20 * r(4), z0: -8 * r(5), z1: 1 + 7 * r(6), kind: 8 }, at = { along: -900 * r(7), aside: -66, up: 100 * r(8), pitch: 0.9 * (r(9) - 0.5), roll: 0.8 * (r(10) - 0.5) }, q = boxNow(b, at), is = { x0: 1e9, x1: -1e9, y0: 1e9, y1: -1e9, z0: 1e9, z1: -1e9 };
    for (const x of [b.x0, b.x1]) for (const y of [b.y0, b.y1]) for (const z of [b.z0, b.z1]) {   // rolled, starboard down; pitched, the bow up; and its bow to the sea
      const y1 = y * Math.cos(at.roll) - z * Math.sin(at.roll), z1 = z * Math.cos(at.roll) + y * Math.sin(at.roll), x2 = x * Math.cos(at.pitch) - y1 * Math.sin(at.pitch), y2 = y1 * Math.cos(at.pitch) + x * Math.sin(at.pitch), p = [at.along - x2, at.up + y2, at.aside - z1];
      is.x0 = Math.min(is.x0, p[0]); is.x1 = Math.max(is.x1, p[0]); is.y0 = Math.min(is.y0, p[1]); is.y1 = Math.max(is.y1, p[1]); is.z0 = Math.min(is.z0, p[2]); is.z1 = Math.max(is.z1, p[2]);
    }
    for (const k of ['x0', 'y0', 'z0']) assert.ok(q[k] <= is[k] + 1e-9 && q[k] > is[k] - 1e-9 - (k === 'z0' ? 0 : 0), `${k}: ${q[k]} for ${is[k]}`);
    for (const k of ['x1', 'y1', 'z1']) assert.ok(q[k] >= is[k] - 1e-9 && q[k] < is[k] + 1e-9, `${k}: ${q[k]} for ${is[k]}`);
  }
});

const chromium = (() => { try { return require('playwright').chromium; } catch { try { return require(join(execSync('npm root -g').toString().trim(), 'playwright')).chromium; } catch { return null; } } })();
const noPage = (!chromium && 'Playwright is not installed') || (!existsSync(page) && `no page at ${page}: build it first`);

test('in the page: it is drawn where the core has it and as it leans, beside the platform and out on the great wave', { skip: noPage, timeout: 600000 }, async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  try {
    const p = await b.newPage({ viewport: { width: 240, height: 136 } }), errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 1500)); });
    await p.goto(`${pathToFileURL(page).href}?q=low&res=fixed&scene=gulf&guard=off`, { timeout: 300000 });
    await p.waitForFunction(() => window.orbitSketch && window.orbitSketch.ctx.sea.water, null, { timeout: 300000 });
    const seen = (cfg) => p.evaluate(`(${HELPER})(${JSON.stringify(cfg)})`).then(() => p.evaluate(async () => {
      for (let i = 0; i < 3; i++) await new Promise((done) => requestAnimationFrame(done));
      const s = window.orbitSketch.ctx.sea, e = s.rig.ship.material.uniforms.uPiece.value.elements, u = s.water.uniforms, D = Math.PI / 180, h = s.h;
      const to = (x, y, z) => [0, 1, 2].map((i) => e[i] * x + e[4 + i] * y + e[8 + i] * z + e[12 + i]);
      return { h, middle: to(0, 0, 0), bow: to(30, 0, 0), starboard: to(0, 0, 8), casts: u.uBoxes.value, shade: u.uBoxHigh.value[u.uBoxes.value - 1].toArray(), lamps: s.rig.shipLamps.points.geometry.attributes.position.count, D };
    }));
    for (const cfg of [{ step: 4, eye: SHOTS.ship.eye }, { do: 'o.core.m._oc_guard(1); o.ctx.sea.letGo(o.ctx, 180); o.core.sas(0)', step: 162, eye: SHOTS['ship-meets'].eye }]) {
      const q = await seen(cfg), up = 30 * Math.sin(q.h.pitch * q.D), near = (a, c, by, what) => assert.ok(Math.abs(a - c) < by, `${what}: ${a}, and the core has ${c}`);
      [q.h.along, q.h.up, q.h.aside].forEach((v, i) => near(q.middle[i], v, 1e-3, 'its middle'));
      near(q.bow[0], q.h.along - 30 * Math.cos(q.h.pitch * q.D), 1e-3, 'its bow, along');
      near(q.bow[1], q.h.up + up, 1e-3, 'its bow, up');
      near(q.starboard[2], q.h.aside - 8 * Math.cos(q.h.roll * q.D), 1e-3, 'its starboard side');
      near(Math.sign(q.starboard[1] - q.h.up), -Math.sign(q.h.roll), 0.1, 'its starboard side, down');
      assert.ok(q.casts > 20 && Math.abs((q.shade[0]) - q.h.along) < 40 && q.lamps === shipLamps().length, JSON.stringify(q));
    }
    assert.deepEqual(errors, []);
  } finally { await b.close(); }
});
