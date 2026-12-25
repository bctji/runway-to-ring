// The nine on the platform (src/rig-crew.js) and their lifeboat: on the page they do what the core counts (core/rig.cpp), at the pace it has them; they walk on floors,
// round the craft and not through it, nor through each other; and the boat goes clear of the platform and lies on the water, over the great wave and behind it.
// The first tests need the core as WebAssembly, the last the built page and Playwright's Chromium. MIT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { CREW, NINE, Nine, arrives, boatAt, ladder } from '../src/rig-crew.js';
import { KIND, boatsAt, boxesOf } from '../src/rig-shape.js';
import { SEA_OUT, TO_SHORE, greatAt } from '../src/sea-level.js';
import { HELPER, SHOTS } from '../tools/gulf.mjs';

const here = dirname(fileURLToPath(import.meta.url)), require = createRequire(import.meta.url);
const built = resolve(process.env.ORBIT_CORE || join(here, '..', '..', 'build-wasm', 'orbit_core.js')), page = resolve(process.env.ORBIT_PAGE || join(here, '..', '..', 'build-web', 'index.html'));
const noCore = !existsSync(built) && `no module at ${built}: build it first`;
const core = (f) => readFileSync(join(here, '..', '..', 'core', f), 'utf8'), define = (n) => Number(core('orbit_rig.h').match(new RegExp(`#define ${n}\\s+\\(?(-?[\\d.]+)`))[1]), number = (n) => Number(core('rig.cpp').match(new RegExp(`\\b${n} = (-?[\\d.]+)`))[1]);

test('their numbers are the core\'s', () => {
  assert.equal(NINE, define('OC_RIG_CREW'));
  assert.deepEqual(CREW, { door: [define('OC_RIG_DOOR_ALONG_M'), define('OC_RIG_DECK_M'), define('OC_RIG_DOOR_ASIDE_M')], ahead: define('OC_RIG_LADDER_AHEAD_M'), left: define('OC_RIG_LADDER_LEFT_M'), run: define('OC_RIG_RUN_MPS'), climb: define('OC_RIG_CLIMB_S'),
    setsOut: number('SETS_OUT'), round: number('ROUND'), boat: define('OC_RIG_BOAT_S'), last: define('OC_RIG_LAST_S') });
});

// The craft at a place on the deck, turned so; the nine called, then running to it, as many aboard as the core would have.
function boards(along, aside, turn, each) {
  const crew = new Nine(), craft = { at: [along, 42.9, aside], turn }, L = ladder(craft), still = { aboard: 0, coming: 0, boat: 0, home: 0 }, dt = 1 / 30;
  let t = 100;
  crew.at(t, still, false);
  for (let i = 0; i < 40 / dt; i++) { t += dt; each(crew.at(t, still, true, null, craft.at), still, 0, L, crew); }   // it is on its way in
  for (let c = dt; ; c += dt) {
    t += dt;
    const aboard = Math.min(NINE, Math.max(0, Math.floor((c - CREW.setsOut - L.length / CREW.run) / CREW.climb + 1e-9))), rig = { aboard, coming: aboard < NINE ? c : 0, boat: 0, home: 0 };
    each(crew.at(t, rig, true, craft, craft.at), rig, c, L, crew);
    if (aboard === NINE) return c;
  }
}

test('they run to a craft wherever it stands on the deck, at a run and not at a leap, round its nose and not through it, and are at its ladder when the core has them there', () => {
  for (const [along, aside, turn] of [[-46, 0, Math.PI], [-52, 8, 2.4], [-46, 0, 0], [-50, -6, 1.2], [-40, 5, 3.6]]) {
    const was = new Map(), c = Math.cos(turn), s = Math.sin(turn);
    let fastest = 0, nearest = 9, body = 9, last = 0;
    const secs = boards(along, aside, turn, (who, rig, coming, L) => {
      assert.equal(who.length, NINE - rig.aboard - (coming ? 0 : who.length < NINE ? NINE - who.length : 0), `${who.length} of them on the deck with ${rig.aboard} aboard`);
      if (coming) for (const w of who) {
        assert.ok(Math.abs(w.p[0] + 46) < 28.7 && Math.abs(w.p[2]) < 28.7 && w.p[1] >= 40 && w.p[1] < 43, `one is at ${w.p.map((v) => v.toFixed(1))}`);
        const x = (w.p[0] - along) * c + (w.p[2] - aside) * s, z = -(w.p[0] - along) * s + (w.p[2] - aside) * c, up = w.p[1] - 40, b = was.get(w.i);
        if (up < 0.05) body = Math.min(body, x > -18 && x < 12 ? Math.abs(z) : 9);   // further on its nose is over their heads
        if (b && coming > 0.5 && b.up < 0.01 && up < 0.01) fastest = Math.max(fastest, Math.hypot(w.p[0] - b.p[0], w.p[2] - b.p[2]) * 30);
        if (coming > 3 && up < 0.01) for (const o of who) if (o.i > w.i && o.p[1] < 40.01) nearest = Math.min(nearest, Math.hypot(o.p[0] - w.p[0], o.p[2] - w.p[2]));
        was.set(w.i, { p: [...w.p], up });
      }
      if (coming && who.length && coming > arrives(rig.aboard, L.length) + 0.05 && coming < arrives(rig.aboard, L.length) + 1.3) assert.ok(who[0].p[1] > 40 && Math.hypot(who[0].p[0] - L.foot[0], who[0].p[2] - L.foot[2]) < 3, 'its turn, and it is not on the ladder');
      last = coming;
    });
    assert.ok(fastest < 9, `at ${along}, ${aside}: one goes ${fastest.toFixed(1)} m/s`);
    assert.ok(body > 1.5, `one passes ${body.toFixed(2)} m from the craft's middle`);
    assert.ok(nearest > 0.25, `two stand ${nearest.toFixed(2)} m apart`);
    assert.ok(Math.abs(secs - arrives(NINE, ladder({ at: [along, 0, aside], turn }).length)) < 0.1 && last > 15, `${secs.toFixed(1)} s`);
  }
});

test('about their work they stand on the platform\'s floors, apart, and do the same at the same time; called, all nine come out on the deck', () => {
  const still = { aboard: 0, coming: 0, boat: 0, home: 0 }, days = [0, 1].map(() => { const crew = new Nine(), out = []; for (let t = 5000; t < 5060; t += 0.1) out.push(crew.at(t, still, t > 5020).map((w) => [w.i, ...w.p, w.turn, w.phase])); return out; });
  assert.deepEqual(days[0], days[1]);
  for (const [k, who] of days[0].entries()) {
    for (const [i, x, y, z] of who) assert.ok((y === 40 && x < -18.4 && x > -74 && Math.abs(z) < 28) || (y === 44.05 && x > -17 && x < -15.4 && Math.abs(z) < 22) || (y === 33 && x > -3.3 && x < 36 && Math.abs(z) < 26), `${i} is at ${x}, ${y}, ${z}`);
    if (k < 190) { assert.equal(who.length, NINE); for (const a of who) for (const b of who) if (b[0] > a[0]) assert.ok(Math.hypot(a[1] - b[1], a[2] - b[2], a[3] - b[3]) > 0.5, `${a[0]} and ${b[0]} stand in each other`); }
  }
  // and nobody leaps: from one tenth of a second to the next, on one floor, no further than a quick walk takes them, but for whoever comes out of the door
  for (let k = 1; k < days[0].length; k++) for (const w of days[0][k]) { const b = days[0][k - 1].find((q) => q[0] === w[0]); if (b && b[2] === w[2]) assert.ok(Math.hypot(w[1] - b[1], w[3] - b[3]) < 0.36, `${w[0]} goes ${(10 * Math.hypot(w[1] - b[1], w[3] - b[3])).toFixed(1)} m/s`); else if (k > 200) assert.ok(w[2] !== 40 || Math.hypot(w[1] + 19, w[3] - 6) < 0.6, `${w[0]} comes out of nowhere, at ${w.slice(1, 4)}`); }
  const end = days[0].at(-1);
  assert.ok(end.length === NINE && end.every((w) => w[2] === 40 && Math.hypot(w[1] + 19, w[3] - 6) < 6), 'forty seconds after they were called, not all are at the door');
});

test('the lifeboat goes clear of the platform, down onto the water, over the great wave, and lies on the water behind it', { skip: noCore }, async () => {
  const m = await require(built)();
  m._oc_reset(32.91569901, -97.02600098, 180.3);
  const at = m._oc_rig_boxes_out() / 8, boxes = boxesOf(Array.from(m.HEAPF64.subarray(at, at + m._oc_rig_boxes_out_len()))), from = boatsAt(boxes)[1];
  assert.equal(m._oc_wave(60), 1);
  m._oc_step(50 * 44);
  let top = 0, wet = 0, was = null, fastest = 0;
  for (let s = 0; s < 60; s += 0.1) {
    m._oc_step(5);
    const p = m._oc_sea_out() / 8, k = Object.fromEntries(SEA_OUT.map((n, i) => [n, m.HEAPF64[p + i]])), t = m.HEAPF64[m._oc_out() / 8], water = (al, as) => m._oc_sea_level_at(al * TO_SHORE[0] + as * TO_SHORE[1], al * TO_SHORE[1] - as * TO_SHORE[0], t);
    const b = boatAt(s, from, water, (al, as) => greatAt(k, al, as)[1]);
    if (!m.HEAPF64[m._oc_rig_out() / 8 + 4]) for (const q of boxes) if (q.kind !== KIND.left && q.kind !== KIND.quarters) assert.ok(b.p[0] + 4 < q.x0 || b.p[0] - 4 > q.x1 || b.p[1] + 3 < q.y0 || b.p[1] > q.y1 || b.p[2] - 1.5 > q.z1 || b.p[2] + 1.5 < q.z0 || s < 0.5, `${s.toFixed(1)} s on it is in the platform`);
    if (b.wet) { wet++; const over = b.p[1] - water(b.p[0], b.p[2]); assert.ok(over > -2.5 && over < 0.9, `${s.toFixed(1)} s: ${over.toFixed(2)} m over the water`); if (b.wet > 5) assert.ok(Math.abs(over + 0.75) < 0.05, `${over}`); }
    if (was) fastest = Math.max(fastest, Math.hypot(...b.p.map((v, i) => v - was[i])) / 0.1);
    top = Math.max(top, b.p[1]);
    was = b.p;
  }
  assert.ok(wet > 500 && top > 105, `the highest it comes is ${top.toFixed(0)} m`);
  assert.ok(was[1] < 5 && was[0] > 300 && was[0] < 400, `behind the wave it is ${was[1].toFixed(1)} m up, ${was[0].toFixed(0)} m on`);
  assert.ok(fastest < 32, `it goes ${fastest.toFixed(0)} m/s: it falls thirty-eight metres, and no more`);
});

const chromium = (() => { try { return require('playwright').chromium; } catch { try { return require(join(execSync('npm root -g').toString().trim(), 'playwright')).chromium; } catch { return null; } } })();
const noPage = (!chromium && 'Playwright is not installed') || (!existsSync(page) && `no page at ${page}: build it first`);

test('in the page: whoever is not aboard is on the deck, a ladder stands at the craft, and the boat takes the rest', { skip: noPage, timeout: 600000 }, async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  try {
    const open = async () => {
      const p = await b.newPage({ viewport: { width: 240, height: 136 } }), errors = [];
      p.on('pageerror', (e) => errors.push(e.message));
      p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 1500)); });
      await p.goto(`${pathToFileURL(page).href}?q=low&res=fixed&scene=gulf&guard=off`, { timeout: 300000 });
      await p.waitForFunction(() => window.orbitSketch && window.orbitSketch.ctx.sea.water, null, { timeout: 300000 });
      return { p, errors, seen: () => p.evaluate(async () => { for (let i = 0; i < 3; i++) await new Promise((done) => requestAnimationFrame(done)); const s = window.orbitSketch.ctx.sea, R = s.rig; return { drawn: R.crew.visible ? R.crew.geometry.instanceCount : 0, ladder: Boolean(R.steps), afloat: Boolean(s.afloat), hang: R.boats.map((q) => q.visible), aboard: s.r.aboard, boat: s.r.boat }; }) };
    };
    const one = await open();
    await one.p.evaluate(`(${HELPER})(${JSON.stringify({ ...SHOTS['nine-board'], run: 13 })})`);
    const on = await one.seen();
    assert.ok(on.aboard > 0 && on.drawn === 9 - on.aboard && on.ladder && !on.afloat, JSON.stringify(on));
    assert.deepEqual(one.errors, []);
    const two = await open();
    await two.p.evaluate(`(${HELPER})(${JSON.stringify({ do: 'o.core.m._oc_guard(1); o.ctx.sea.letGo(o.ctx, 60); o.core.sas(0)', step: 54, run: 1, eye: SHOTS['rig-hit'].eye })})`);
    const off = await two.seen();
    assert.ok(off.boat === 9 && off.drawn === 0 && off.afloat && !off.ladder, JSON.stringify(off));
    assert.deepEqual(two.errors, []);
  } finally { await b.close(); }
});
