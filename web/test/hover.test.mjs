// The hover on the page (hover-hud.js, hover-view.js; orbit_hover.h): its numbers and its words; flown by the keys on the page's own core, by the feature
// itself, as somebody would who has never flown; the mark of its way and the ring where it will stand; and in a browser the switch, the lamp and the eye. MIT.
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { AUTO, Core } from '../src/core.js';
import { DECK_OUT } from '../src/deck-hud.js';
import { DOCK_OUT } from '../src/dock-hud.js';
import { RE, add, length, scale, sub, unit } from '../src/frames.js';
import { HOVER, HOVER_NO, HOVER_OUT, MIDDLE, REFUSED, hoverChanges, hoverLines, hoverSays, hoverStatus, overGround } from '../src/hover-hud.js';
import { Input } from '../src/input.js';
import { thumbs } from '../src/front.js';
import { SCENE } from '../src/scenes-cards.js';
import { why as noThree } from './three-here.mjs';

const require = createRequire(import.meta.url);
const header = readFileSync(new URL('../../core/orbit_hover.h', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const file = resolve(process.env.ORBIT_CORE || fileURLToPath(new URL('../../build-wasm/orbit_core.js', import.meta.url)));
const noCore = existsSync(file) ? false : 'the WebAssembly core is not built: cmake --build flight/orbit/build-wasm';
const camel = (n) => n.toLowerCase().replace(/_([a-z])/g, (_, c) => c.toUpperCase());

test('its numbers are the core\'s own', () => {
  const enums = [...header.matchAll(/enum[^{]*\{([^}]*)\}/g)].map((m) => m[1].split(',').map((x) => x.trim()).filter(Boolean).map((x) => x.split(/\s*=\s*/)));
  const values = (list) => { let n = -1; return Object.fromEntries(list.map(([name, v]) => [name, n = v === undefined ? n + 1 : +v])); };
  const find = (first) => values(enums.find((e) => e[0][0] === first));
  const phases = find('OC_HOVER_OFF'), no = find('OC_HOVER_NO_NONE'), out = find('OC_HOVER_ON');
  assert.deepEqual(HOVER, Object.fromEntries(Object.entries(phases).map(([k, v]) => [camel(k.replace('OC_HOVER_', '')), v])));
  assert.deepEqual(HOVER_NO, Object.fromEntries(Object.entries(no).map(([k, v]) => [camel(k.replace('OC_HOVER_NO_', '')), v])));
  const names = Object.keys(out).filter((k) => k !== 'OC_HOVER_COUNT').map((k) => camel(k.replace('OC_HOVER_', '').replace(/_M$/, '')));
  assert.deepEqual(HOVER_OUT, names);
  assert.equal(out.OC_HOVER_COUNT, HOVER_OUT.length);
  // the phone's button is offered as high as the core gives one
  const top = +header.match(/OC_HOVER_TOP_M\s+([\d.]+)/)[1], s = { auto: AUTO.off, crashed: 0, onGround: 0, peri: -6e6, ringRange: 1e7, tas: 200 };
  assert.ok(thumbs({ ...s, alt: top - 1 }, new Set(['crew'])).includes('hover'));
  assert.ok(!thumbs({ ...s, alt: top + 1 }, new Set(['crew'])).includes('hover'));
});

const H = (o = {}) => ({ ...Object.fromEntries(HOVER_OUT.map((n) => [n, 0])), on: 1, phase: HOVER.hold, height: 40, spare: 0.6, lasts: 600, bears: 1, ...o });

test('the line says what it is doing, the hint what to do next, on a screen by the names that are on it', () => {
  assert.equal(hoverStatus(H({ on: 0 }), {}), null);
  for (const phase of [HOVER.turn, HOVER.rear, HOVER.settle]) {
    const st = hoverStatus(H({ phase, forward: 120 }), {});
    assert.match(st.line, /^HOVER · .* · 120 m\/s$/);
    assert.match(st.hint, /hands off/);
    assert.match(st.hint, /6: fly away/);
  }
  assert.equal(hoverStatus(H(), {}).line, 'HOVER · 40 m UP');
  assert.match(hoverStatus(H(), {}).hint, /W A S D.*= −.*Q E.*6/);
  assert.match(hoverStatus(H({ forward: 3, right: 4 }), {}).line, /5\.0 m\/s/);
  assert.match(hoverStatus(H({ near: 1 }), {}).line, /NO NEARER/);
  assert.match(hoverStatus(H({ waits: 1 }), {}).hint, /lever to its middle/);
  assert.match(hoverStatus(H({ lasts: 40 }), {}).line, /40 s LEFT/);
  assert.match(hoverStatus(H({ phase: HOVER.down }), {}).hint, /=, held: lift off/);
  assert.match(hoverStatus(H({ phase: HOVER.down, waits: 2 }), {}).line, /THE DRIVE SWINGS DOWN/);
  assert.match(hoverStatus(H({ phase: HOVER.away }), {}).line, /FLYING AWAY/);
  // no key is named where there are none
  for (let phase = 1; phase <= HOVER.away; phase++) for (const more of [{}, { near: 1 }, { lasts: 30 }, { waits: 1 }]) {
    const st = hoverStatus(H({ phase, ...more }), {}, true);
    assert.doesNotMatch(st.hint, /W A S D|Q E|\b6:|=|−/, `${phase}: ${st.hint}`);
  }
  assert.match(hoverLines(H({ lasts: 142, bears: 0 })).join('\n'), /40 m over the water[\s\S]*TANK {4}2 min 22 of hover/);
  assert.deepEqual(hoverLines(H({ phase: HOVER.rear })), []);
});

test('a refusal has its reason, a heavy craft its warning, and the tank\'s last minute and last seconds are each said once', () => {
  for (const [name, no] of Object.entries(HOVER_NO)) assert.equal(Boolean(REFUSED[no]), name !== 'none', name);
  assert.match(hoverSays(H({ spare: 0.2 })), /Heavy: 20 % over its weight/);
  assert.doesNotMatch(hoverSays(H({ spare: 1 })), /Heavy/);
  const said = [];
  let was = { on: true, phase: HOVER.hold, lasts: 90, why: 0 };
  for (let lasts = 90; lasts > 1; lasts -= 0.04) {
    const now = { ...was, lasts }, word = hoverChanges(was, now, H(), {});
    if (word) said.push([word, lasts]);
    was = now;
  }
  assert.equal(said.length, 2, JSON.stringify(said));
  assert.ok(/minute/.test(said[0][0]) && Math.abs(said[0][1] - 60) < 0.1 && /20 seconds/.test(said[1][0]) && Math.abs(said[1][1] - 20) < 0.1, JSON.stringify(said));
  assert.match(hoverChanges(was, { on: false, phase: 0, lasts: 0, why: HOVER_NO.prop }, H(), {}), /dry/);
});

// ---- flown, by the feature itself on the page's core ------------------------------------------------------------

// A page of the hover alone: the keys, the feature, the core. fly(s): that many seconds, 25 frames each.
async function sit(scene) {
  globalThis.window ??= { addEventListener() {}, innerWidth: 1280 };
  globalThis.document ??= { getElementById: () => null };
  await import('../src/ring-air.js');   // the page's order: it and ring-fly.js have parts of each other
  const { hover } = await import('../src/hover-view.js');
  const core = new Core(await require(file)()), input = new Input({ addEventListener() {} }), said = [];
  core.reset();
  core.addBlock('deck', '_oc_deck_out', '_oc_deck_out_len', DECK_OUT);
  core.addBlock('dock', '_oc_dock_out', '_oc_dock_out_len', DOCK_OUT);
  core.m._oc_scene(scene);
  core.auto(AUTO.off);
  const ctx = { core, input, s: core.s, dt: 0.04, near: { add() {} }, VIEWS: ['chase'], state: { view: 0 }, rel: (p) => sub(p, ctx.P), say: (w) => said.push(w), given: [] };
  const place = () => { ctx.P = [core.s.siteE, core.s.siteN, core.s.siteU]; ctx.up = unit(add(ctx.P, [0, 0, RE])); };
  ctx.command = (c) => { if (!hover.command(c, ctx)) ctx.given.push(c); };
  Object.assign(input.hands, { throttle: core.s.throttle, gear: core.s.gear > 0.5, brake: core.s.onGround });
  place();
  hover.init(ctx);
  const press = (key, down) => input.key({ key, target: null, repeat: false, shiftKey: false, preventDefault() {} }, down);
  const fly = (seconds, until = () => false) => {
    for (let i = 0; i < seconds * 25; i++) {
      for (const c of input.poll(ctx.dt)) ctx.command(c);
      core.controls(input.hands);
      core.step(2);
      place();
      hover.update(ctx);
      if (until()) return (i + 1) / 25;
    }
    return seconds;
  };
  const tap = (key, seconds = 0.08) => { press(key, true); fly(seconds); press(key, false); };
  return { hover, core, input, said, ctx, fly, tap, h: core.hover, s: core.s };
}
const flat = (up, v) => { const u = v[0] * up[0] + v[1] * up[1] + v[2] * up[2]; return length(sub(v, scale(up, u))); };
const noPage = noCore || noThree;

test('one key, and it stands; the stick moves it, and let go it stands where the ring was; the lever is height, and springs back; the key again, and it flies away', { skip: noPage, timeout: 240000 }, async () => {
  for (const [name, scene] of [['at 3 km', SCENE.aerobatics], ['over the sea', SCENE.gulf], ['in the mountains', SCENE.range]]) {
    const p = await sit(scene), { h, s, input } = p;
    // In the mountains with the guard on, as the game flies there: flying away, the hover looks 60 m and four seconds ahead, and the valley's side, which rises faster than
    // it climbs, it meets at 70 m/s (INVARIANTS, GHV1). The guard takes it over that, which costs it some seconds.
    const steep = scene === SCENE.range;
    if (steep) p.core.m._oc_guard(1);
    p.fly(1);
    p.tap('6');
    assert.equal(h.on, 1, `${name}: ${p.said}`);
    const took = p.fly(60, () => Math.round(h.phase) === HOVER.hold);
    assert.ok(took < 45 && Math.hypot(h.forward, h.right) < 1 && s.crashed === 0, `${name}: ${took} s, then ${h.forward}, ${h.right} m/s`);
    p.fly(3);
    // the stick, and let go: where the ring is then is where the craft stands
    p.tap('d', 2.5);
    p.fly(0.04);
    const ring = [h.spotE, h.spotN, h.spotU], went = h.right;
    p.fly(9);
    const off = flat(p.ctx.up, sub(p.ctx.P, ring));
    assert.ok(went > 3 && off < 3 && Math.hypot(h.forward, h.right) < 0.3, `${name}: at ${went} m/s it was let go, and stands ${off.toFixed(1)} m from the ring`);
    // the lever: up while its key is held, and back to its middle by itself
    const low = s.alt;
    p.tap('=', 2);
    assert.ok(input.hands.throttle > 0.9 && h.lever > 4, `${name}: ${input.hands.throttle}`);
    p.fly(6);
    assert.ok(input.hands.throttle === MIDDLE && s.alt > low + 5 && Math.abs(h.vertical) < 0.3, `${name}: ${(s.alt - low).toFixed(1)} m up, ${h.vertical} m/s, the lever at ${input.hands.throttle}`);
    // and away
    p.tap('6');
    const out = p.fly(40, () => h.on === 0);
    assert.ok(out < (steep ? 40 : 25) && s.tas > 80 && s.crashed === 0, `${name}: ${out} s, ${s.tas} m/s`);
    if (!steep) assert.ok(Math.abs(input.hands.throttle - s.throttle) < 0.05, `${name}: the lever is given back at ${input.hands.throttle}, the drive at ${s.throttle}`);
    p.fly(5);
    assert.ok(s.crashed === 0 && s.tas > (steep ? 35 : 80), `${name}: and then ${s.tas} m/s`);
  }
});

test('from the runway straight up, and down again onto its wheels, by three keys', { skip: noPage, timeout: 120000 }, async () => {
  const p = await sit(SCENE.runway), { h, s, input } = p;
  p.fly(1);
  p.tap('6');
  p.fly(1);
  assert.equal(Math.round(h.phase), HOVER.down, `${p.said}`);
  assert.ok(s.onGround === 1);
  p.tap('=', 11);   // six seconds of them the swivel takes to come down: the line says so
  p.fly(5);
  assert.ok(Math.round(h.phase) === HOVER.hold && h.height > 4 && Math.abs(h.vertical) < 0.3 && s.crashed === 0, `${h.height} m up, ${h.vertical} m/s`);
  p.tap('-', 14);
  p.fly(6);
  assert.ok(Math.round(h.phase) === HOVER.down && s.onGround === 1 && s.crashed === 0 && input.hands.gear === true, `part ${h.phase}, crashed ${s.crashed}, the wheels ${input.hands.gear}`);
  p.tap('6');
  p.fly(1);
  assert.ok(h.on === 0 && s.onGround === 1 && input.hands.throttle === 0, `on ${h.on}, the lever at ${input.hands.throttle}`);
});

test('a crew has the craft, and one touch takes it; too high it says so, and leaves the lever and the wheels as they were; at the Ring the key is the deck\'s', { skip: noPage, timeout: 120000 }, async () => {
  let p = await sit(SCENE.runway);
  p.core.auto(AUTO.crew);
  p.fly(120, () => p.s.alt > 500);
  assert.ok(p.s.auto === AUTO.crew && p.s.alt > 500, `${p.s.alt} m`);
  p.tap('6');
  assert.ok(p.s.auto === AUTO.off && p.h.on === 1, `flown by ${p.s.auto}: ${p.said}`);
  p.fly(60, () => Math.round(p.h.phase) === HOVER.hold);
  assert.ok(Math.round(p.h.phase) === HOVER.hold && p.s.crashed === 0);
  for (const [scene, no] of [[SCENE.edge, HOVER_NO.high], [SCENE.orbit, HOVER_NO.high], [SCENE.glide, HOVER_NO.prop]]) {
    p = await sit(scene);
    Object.assign(p.input.hands, { throttle: 0.77, gear: true });
    p.tap('6');
    assert.ok(p.h.on === 0 && p.said.at(-1) === REFUSED[no], `${p.said}`);
    assert.ok(p.input.hands.throttle === 0.77 && p.input.hands.gear === true, 'refused, and the hands changed');
  }
  // a crew too high for it keeps the craft
  p = await sit(SCENE.runway);
  p.core.auto(AUTO.crew);
  p.fly(400, () => p.s.alt > 16000);
  p.tap('6');
  assert.ok(p.s.alt > 16000 && p.s.auto === AUTO.crew && p.h.on === 0 && p.said.at(-1) === REFUSED[HOVER_NO.high], `${p.s.alt} m, flown by ${p.s.auto}: ${p.said}`);
  p = await sit(SCENE.hover);
  p.tap('6');
  p.ctx.command('hover');
  assert.deepEqual(p.ctx.given, ['sas5', 'sas5'], 'the deck\'s own part has the key there, and the button');
  assert.equal(p.h.on, 0);
});

test('the mark is the way over the ground, wherever on the Earth that is, and wind or none', { skip: noPage, timeout: 120000 }, async () => {
  const p = await sit(SCENE.gulf);   // five hundred kilometres from the start point, whose north is not the craft's
  p.core.m._oc_wind(2, 2);
  p.tap('6');
  p.fly(60, () => Math.round(p.h.phase) === HOVER.hold);
  p.fly(4);
  assert.ok(length(p.hover.going(p.ctx)) < 0.5, 'standing it goes nowhere, though the wind goes by');
  p.tap('w', 5);
  const was = p.ctx.P.slice(), way = p.hover.going(p.ctx);
  p.fly(0.2);
  const went = scale(sub(p.ctx.P, was), 1 / 0.2);
  assert.ok(length(went) > 6 && length(sub(went, way)) < 0.6, `it went ${went.map((x) => x.toFixed(2))} and the mark says ${way.map((x) => x.toFixed(2))}`);
  p.tap('6');
  p.fly(40, () => p.h.on === 0);
  assert.equal(p.hover.going(p.ctx), null);
  assert.ok(overGround(H({ forward: 1, heading: 90 }), [0, 0, 1], 0)[0] > 0.99);
});
