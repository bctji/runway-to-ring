// The Ring's two jobs on the built page, in Chromium: Once Round flown through the sound barrier, which the page takes without stopping and with the eye
// behind the craft; its ending, with the time to the tenth; the lap kept in the browser, and flown again beside the next one as a ghost, with how far ahead of
// it one is under the line. Night Shift: the Ring in the Earth's shadow, the pads' floods out and the autoland's way not drawn, its instrument there; down
// on the cross by the hand the tests have (game.test.mjs), and the floods come up. The page's clock is held, as game-page.test.mjs has it. Build first. MIT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { keyOf } from '../src/game-ghost.js';

const page = new URL('../../build-web/index.html', import.meta.url), require = createRequire(import.meta.url);
let chromium = null, devices = {};
try { ({ chromium, devices } = require('playwright')); } catch { /* not installed here */ }
const skip = !existsSync(fileURLToPath(page)) ? 'no built page: run tools/build.mjs' : !chromium ? 'Playwright is not installed' : false;
const ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
const PILOTS = readFileSync(new URL('./player.mjs', import.meta.url), 'utf8').replace(/^export /gm, '');

// A page whose clock is the test's: run(s) is so many seconds of it, never drawn.
async function open(browser, query, device = null) {
  const c = await browser.newContext(device ? { ...devices[device], deviceScaleFactor: 1 } : { viewport: { width: 1366, height: 641 } }), p = await c.newPage(), errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  await p.addInitScript(() => {
    let now = 0, id = 0;
    const waiting = new Map();
    performance.now = () => now;
    window.requestAnimationFrame = (f) => { waiting.set(++id, f); return id; };
    window.cancelAnimationFrame = (i) => waiting.delete(i);
    window.run = (secs) => {
      const o = window.orbitSketch;
      if (o && !o.held) { o.held = true; o.renderer.render = () => {}; }
      for (let i = Math.max(1, Math.round(secs * 30)); i > 0; i--) { now += 1000 / 30; const all = [...waiting.values()]; waiting.clear(); for (const f of all) f(now); }
    };
  });
  await p.goto(page.href + query, { timeout: 240000 });
  for (let i = 0; i < 600 && !(await p.evaluate(() => { window.run(0.03); return Boolean(window.orbitSketch); })); i++) await new Promise((r) => setTimeout(r, 50));
  const run = (secs) => p.evaluate((s) => window.run(s), secs);
  // a pilot on the page's own hands: the body of a function of the page (o), the hands (h) and its notes (m), asked ten times a second of the flight's own time
  const seat = (flies) => p.evaluate(([pilots, body]) => {
    const o = window.orbitSketch, input = o.ctx.input, real = input.poll.bind(input), m = {}, hand = new Function('o', 'h', 'm', `${pilots}\n${body}`), held = { ...input.hands };
    let last = -1;
    input.poll = (dt) => {
      const k = real(dt);
      if (document.body.classList.contains('ended')) return k;
      if (Math.abs(o.core.s.t - last) > 0.0999) { last = o.core.s.t; hand(o, held, m); }
      Object.assign(input.hands, held);
      return k;
    };
  }, [PILOTS, flies]);
  const ended = async (most) => { for (let t = 0; t < most; t += 2) { if (await p.evaluate(() => document.querySelector('#ending').classList.contains('shown'))) return true; await run(2); } return false; };
  return { p, errors, run, seat, ended, text: (sel) => p.$eval(sel, (e) => e.innerText), see: (f, a) => p.evaluate(f, a) };
}

test('Once Round on the page: through the sound barrier with the eye behind the craft; the time to the tenth; the lap kept, and flown again beside the next', { skip, timeout: 900000 }, async () => {
  const browser = await chromium.launch({ args: ARGS });
  try {
    const { p, errors, run, seat, ended, text, see } = await open(browser, '?q=low&job=once-round');
    assert.equal(await see(() => window.localStorage.getItem('runway-to-ring.ghost.once-round')), null);
    await seat('floorHand(o.core.deck, o.core.ringAir, h, m, { high: 35, speed: window.lapSpeed || 400, fine: true }); window.fastest = Math.max(window.fastest || 0, o.core.s.mach); window.flank = window.flank || Boolean(o.ctx.boom.eye); window.rings = Math.max(window.rings || 0, (o.ctx.boomRings || []).length); window.kicks = Math.max(window.kicks || 0, o.ctx.boom.blows.length); window.said = (window.said || \'\') + \'|\' + document.getElementById(\'say\').textContent.slice(0, 14); window.drawn = Math.max(window.drawn || 0, ...o.ring.open.ground.craft.uBoomK.value); if (document.getElementById(\'radio\').classList.contains(\'shown\')) window.heard = (window.heard || \'\') + \'|\' + document.querySelector(\'#radio span\').textContent.slice(0, 26);');
    await run(8);
    assert.match(await text('#statusline'), /^Once round, against the spin.* · \d\d\.\d km to go · 3:\d\d left$/);
    assert.equal(await see(() => window.orbitSketch.core.nerve.on), 2, 'nerve is not asked for about the Ring');
    assert.match(await text('#hint'), /^\d+ m over the floor · \d+ m\/s/);
    assert.equal(await see(() => window.orbitSketch.ctx.near.getObjectByName('ghost').visible || window.orbitSketch.ctx.near.getObjectByName('ghost-thread').visible || getComputedStyle(document.getElementById('ghost-gap')).display !== 'none'), false, 'a ghost, and no lap flown yet');
    assert.ok(await ended(140), 'the lap is not over');
    const fast = await see(() => ({ mach: window.fastest, flank: window.flank }));
    assert.ok(fast.mach > 1.05 && fast.flank === false, `Mach ${fast.mach} at the most; the eye taken to the craft's flank: ${fast.flank}`);
    // the wheel's own boom: two blows through the picture at Mach 1, their rings on the floor for the land to draw, and met again coming round the other way
    assert.match(await see(() => window.heard || ''), /\|We are keeping this lap\./, 'a first lap, and nothing said of the ghost to come');
    const wheel = await see(() => ({ rings: window.rings, kicks: window.kicks, drawn: window.drawn, mach: window.said.includes('|Mach 1, inside'), met: window.said.includes('|Your own boom') }));
    assert.ok(wheel.rings >= 3 && wheel.kicks >= 2 && wheel.drawn > 0.3 && wheel.mach && wheel.met, JSON.stringify(wheel));
    assert.match(await text('#ending h2'), /^Done beautifully, in 1:2\d$/);
    assert.match(await text('#ending .nerve'), /^Nerve\s+[\d,]{5,}\s+most [\d,]+\s+Time\s+1:2\d\.\d\s+kept: it flies beside you next time$/);   // nerve counts about the Ring here: the bang low over the floor, and the floor itself
    assert.match(await text('#ending ul'), /Once round the wheel, under the yokes\s+✓\s+Round in 1:40\s+1:2\d\s+✓\s+All of it under 60 m/);
    const kept = JSON.parse(await see((k) => window.localStorage.getItem(k), keyOf('once-round')));
    assert.ok(kept.n > 160 && kept.n < 185 && kept.v.length === 7 * kept.n && JSON.stringify(kept).length < 9000, `${kept.n} marks, ${JSON.stringify(kept).length} characters`);
    // again, a little slower: the ghost is in the picture ahead, and under the line it says how far behind it one is
    await see(() => { window.lapSpeed = 370; });
    await p.keyboard.press('Enter');
    await run(30);
    const ghost = await see(() => { const o = window.orbitSketch, g = o.ctx.near.getObjectByName('ghost'), at = o.ctx.rel(o.ctx.P), a = o.ctx.axes.fwd; return { seen: g.visible, far: Math.hypot(g.position.x - at[0], g.position.y - at[1], g.position.z - at[2]), ahead: (g.position.x - at[0]) * a[0] + (g.position.z - at[2]) * -a[1] + (g.position.y - at[1]) * a[2] }; });
    assert.ok(ghost.seen && ghost.far > 30 && ghost.far < 2500 && ghost.ahead > 0.9 * ghost.far, JSON.stringify(ghost));
    // and it cannot be taken for the craft: amber, a dashed thread from the craft to it, a mark on it in the sky, and how far behind it one is, large
    const told = await see(() => { const o = window.orbitSketch, g = o.ctx.near.getObjectByName('ghost'), t = o.ctx.near.getObjectByName('ghost-thread'), gap = document.getElementById('ghost-gap'), mark = document.getElementById('ghost-mark'); return { colour: g.children[0].material.color.getHexString(), skin: g.children[0].material.opacity, thread: t.visible && t.material.isLineDashedMaterial, gap: gap.innerText.replace(/\s+/g, ' '), shown: getComputedStyle(gap).display, how: gap.className, mark: getComputedStyle(mark).display !== 'none' && mark.innerText }; });
    assert.equal(told.colour, 'ffb35c');
    assert.ok(told.thread && told.skin > 0.3, JSON.stringify(told));
    assert.match(told.gap, /^\d+\.\d s behind YOUR BEST LAP$/i);
    assert.deepEqual([told.shown, told.how], ['block', 'behind']);
    assert.match(told.mark, /^your best · [\d.]+ k?m$/);
    assert.match(await text('#hint'), /^\d+ m over the floor · \d+ m\/s$/);
    assert.ok(await ended(140));
    assert.match(await text('#ending .nerve'), /Time\s+1:\d\d\.\d\s+best 1:2\d\.\d/);
    assert.equal(JSON.parse(await see((k) => window.localStorage.getItem(k), keyOf('once-round'))).n, kept.n, 'a slower lap took the place of the best one');
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

test('Night Shift on the page: the Ring in the Earth\'s shadow, the floods out, the instrument and not the way; down on the cross, and the floods come up', { skip, timeout: 900000 }, async () => {
  const browser = await chromium.launch({ args: ARGS });
  try {
    const { errors, run, seat, ended, text, see } = await open(browser, '?q=low&job=night-shift');
    const floods = () => see(() => window.orbitSketch.ring.deck.deck.uPad.value.toArray());
    await seat('holdHand(o.core.deck, h);');
    await run(12);
    const dark = await see(() => { const o = window.orbitSketch, s = o.core.s, sun = [s.sunE, s.sunN, s.sunU], r = [s.ringE, s.ringN, s.ringU + 6371000], along = r[0] * sun[0] + r[1] * sun[1] + r[2] * sun[2]; return { auto: s.auto, sas: s.sas, behind: -along, off: Math.sqrt(r[0] ** 2 + r[1] ** 2 + r[2] ** 2 - along * along), way: o.ctx.autoland.path.group.visible, panel: getComputedStyle(document.getElementById('autoland-panel')).display }; });
    assert.ok(dark.auto === 0 && dark.sas === 5, 'not in the pilot\'s deck hold');
    assert.ok(dark.behind > 6e6 && dark.off < 3e6, `the Ring ${dark.behind} m behind the Earth from the Sun, ${dark.off} m off the shadow's middle line`);
    assert.ok(dark.way === false && dark.panel !== 'none', `the way drawn: ${dark.way}; the instrument: ${dark.panel}`);
    assert.ok((await floods()).every((v) => v < 0.02), `the floods at ${await floods()}`);
    // and its own floods are turned to the floor: their pool on the land under it from up here, at full power over 100 m, and their shaft in the air where the tier draws one
    const own = await see(() => { const o = window.orbitSketch, u = o.ring.open.ground.craft.uFlood.value; return { h: o.core.deck.height, flood: o.ctx.flood, land: u.x, shaft: o.ctx.fx.parts.flood ? o.ctx.fx.parts.flood.mesh.visible : null, sheet: o.ctx.fx.parts.pool.mesh.visible }; });
    assert.ok(own.h > 100 && own.h < 200 && own.flood && own.flood[0] === 690000 && own.land === own.flood[0] && own.shaft !== false && own.sheet, JSON.stringify(own));   // at the lowest tier there is no shaft (fx.js)
    assert.match(await text('#statusline'), /^Down on a pad/);
    assert.equal(await see(() => window.orbitSketch.core.nerve.on), 1, 'a landing in the dark, and nerve asked for about the Ring');
    assert.ok(await ended(160), 'not down');
    assert.match(await text('#ending h2'), /^Done well, in 1:3\d$/);
    assert.match(await text('#ending ul'), /Down on a pad, in the dark\s+0\.\d m off\s+✓\s+On pad 2's cross, within three metres/);
    assert.ok((await floods())[1] > 0.8, `down, and the floods at ${await floods()}`);
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

test('Night Shift by the words alone: a hand that does what the line under the job\'s says, and nothing else, is down on a pad; and down beside it is told so', { skip, timeout: 900000 }, async () => {
  const browser = await chromium.launch({ args: ARGS });
  try {
    const { errors, run, seat, ended, text, see } = await open(browser, '?q=low&job=night-shift');
    // it reads the hint, a look a quarter of a second late: holds the stick while it says hold, lets go when it says so, a little stick when it says a little, the lever down when it says sink
    await seat(`const hint = document.getElementById('hint').textContent; m.said = (m.said || new Set()).add(hint.replace(/\\d+(\\.\\d)?( s| m| km)/g, '…'));
      window.saidAll = [...m.said];
      m.q = m.q || []; m.q.push(hint); const was = m.q.length > 3 ? m.q.shift() : '';
      h.pitch = /^Hold W/.test(was) ? -1 : /: W, a little/.test(was) ? -0.5 : /: S, a little/.test(was) ? 0.5 : 0;
      h.roll = 0;
      h.throttle = /−: sink|hold −/.test(was) ? 0.1 : 0.5;`);
    assert.ok(await ended(200), `not down: "${await text('#hint')}"`);
    assert.match(await text('#ending h2'), /^Done( well| beautifully)?, in \d:\d\d$/);
    const said = await see(() => window.saidAll);
    assert.ok(said.some((w) => /^Hold W: as it goes it would stop …/.test(w)) && said.some((w) => /^Let go now/.test(w)) && said.some((w) => /^Over pad 2: hold −/.test(w)), said.join(' | '));
    // again, the lever down from the first and nothing else, which is down on the bare deck short of the pad: it is told that this is no pad, in the line and by the dispatcher, and the pad is marked
    await see(() => window.orbitSketch.command('reset'));
    await seat('h.pitch = 0; h.roll = 0; h.throttle = 0; if (document.getElementById(\'radio\').classList.contains(\'shown\')) window.heard = (window.heard || \'\') + \'|\' + document.querySelector(\'#radio span\').textContent.slice(0, 30);');
    for (let t = 0; t < 120 && !(await see(() => window.orbitSketch.core.deck.onDeck > 0.5)); t += 2) await run(2);
    await run(1);
    assert.match(await text('#statusline'), /^Down, but (\d+ m|\d\.\d km) from pad 2: = lifts off again$/);
    assert.match(await text('#hint'), /^pad 2 is the ring of lights (ahead|behind)/);
    await run(6);
    assert.match(await see(() => window.heard || ''), /\|That is not the pad, Zero-One/);   // the dispatcher has said so, between two other lines
    assert.equal(await see(() => getComputedStyle(document.getElementById('job-mark')).display !== 'none' && window.orbitSketch.core.job.now === 1), true, 'the pad is not marked, or the job is over');
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

test('both on a phone, on its side and upright: the name clear of the line, the line for thumbs, how far ahead clear of the numbers, the ending on the screen', { skip, timeout: 900000 }, async () => {
  const browser = await chromium.launch({ args: ARGS });
  try {
    // two boxes of the page, and whether they lie on each other
    const apart = (see, a, b) => see(([x, y]) => { const r = (q) => document.querySelector(q).getBoundingClientRect(), A = r(x), B = r(y); return A.width === 0 || B.width === 0 || A.right <= B.left || B.right <= A.left || A.bottom <= B.top || B.bottom <= A.top; }, [a, b]);
    const past = (see, q) => see((sel) => [...document.querySelectorAll(`${sel} *`)].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && (r.left < -0.5 || r.right > innerWidth + 0.5 || r.bottom > innerHeight + 0.5); }).map((e) => `${e.tagName} ${e.className}`), q);
    for (const device of ['iPhone 13 landscape', 'iPhone 13']) {
      const { p, errors, run, seat, ended, text, see } = await open(browser, '?q=low', device);
      await see(() => window.orbitSketch.command('job-once-round'));
      await run(1.5);
      await new Promise((r) => setTimeout(r, 900));   // the line goes by the browser's own clock
      const named = await see(() => ({ top: getComputedStyle(document.getElementById('top')).opacity, short: innerHeight <= 520, card: document.getElementById('job').classList.contains('shown') }));
      assert.ok(named.card && (!named.short || named.top === '0'), `${device}: ${JSON.stringify(named)}`);
      await seat('floorHand(o.core.deck, o.core.ringAir, h, m, { high: 35, speed: window.lapSpeed || 400, fine: true });');
      await run(8);
      assert.match(await text('#statusline'), /^Once round, against the spin: THR is power, and keep it low · \d\d\.\d km to go · 3:\d\d left$/, device);
      assert.ok(await ended(140), `${device}: the lap is not over`);
      await run(0.5);
      assert.deepEqual(await past(see, '#ending'), [], `${device}: the ending past the screen's edge`);
      await see(() => { window.lapSpeed = 370; window.orbitSketch.command('reset'); });
      await run(25);
      assert.match(await text('#ghost-gap'), /^\d+\.\d s (ahead|behind)\s+YOUR BEST LAP$/i, device);
      assert.ok(await apart(see, '#ghost-gap', '#readouts') && await apart(see, '#ghost-gap', '#top'), `${device}: how far ahead lies on the numbers or the line`);
      await see(() => window.orbitSketch.command('job-night-shift'));
      await seat('holdHand(o.core.deck, h);');
      await run(10);
      assert.match(await text('#statusline'), /^Down on a pad: stick up is faster, let go stops, THR sinks$/, device);
      assert.ok(await ended(160), `${device}: not down`);
      await run(0.5);
      assert.deepEqual(await past(see, '#ending'), [], `${device}: the ending past the screen's edge`);
      assert.match(await text('#ending h2'), /^Done( well| beautifully)?, in 1:\d\d$/, device);
      assert.deepEqual(errors, [], device);
      await p.context().close();
    }
  } finally { await browser.close(); }
});
