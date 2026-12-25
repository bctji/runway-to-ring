#!/usr/bin/env node
// game-shots.mjs — stills of the game as it is played, on the built page: a chain at its height between the towers, the guard's save of it, one that
// was banked, a job's ending, and the Milk Run in the gorge and at the hut. The craft is flown by the tests' made-up pilots (test/player.mjs) put into the page: the hands are theirs, the rest is
// the page's own. The clock is tools/play.mjs's. MIT.
//
//   NODE_PATH=$(npm root -g) node flight/orbit/web/tools/game-shots.mjs [--q low|medium|high] [--size 1366x641] [--only chain,saved,banked,ending,gorge,hut,round,sound,lap,ghost,night,lamps,wheel] [--out <folder>]
//
// Some twenty seconds each at low, drawn in software.

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { play } from '../../tools/play.mjs';

const { values: v } = parseArgs({ options: { q: { type: 'string', default: 'low' }, size: { type: 'string', default: '1366x641' }, only: { type: 'string', default: 'chain,saved,banked,ending,gorge,hut' }, out: { type: 'string', default: 'game-shots' } } });
const PILOTS = readFileSync(new URL('../test/player.mjs', import.meta.url), 'utf8').replace(/^export /gm, '');
const TOWN = '{ mid: [21143, -14922], turn: 7.84 * Math.PI / 180 }';   // Dallas, by its towers (game.test.mjs)

// A pilot at the page's hands: `flies` is the body of a function of the readouts, the hands and the pilot's own notes, asked ten times a second.
const seat = (p, flies) => p.evaluate(([pilots, town, body]) => {
  const o = window.orbitSketch, input = o.ctx.input, real = input.poll.bind(input), m = {}, hand = new Function('s', 'h', 'm', 'o', `${pilots}\nconst town = ${town};\n${body}`);
  let last = -1;
  const held = { ...input.hands };   // the keys, which nobody presses, would let go of the stick at every frame between
  input.poll = (dt) => {
    const k = real(dt);
    if (document.body.classList.contains('ended')) return k;
    if (o.core.s.t - last > 0.0999) { last = o.core.s.t; hand(o.core.s, held, m, o); }
    Object.assign(input.hands, held);
    return k;
  };
}, [PILOTS, TOWN, flies]);
// What was banked or lost rises and falls by the browser's own clock, which has long gone on by the time a picture is drawn: put back to so many s in.
const told = (p, at) => p.evaluate((ms) => { const e = document.querySelector('#nerve .over'); e.style.animation = 'none'; void e.offsetWidth; e.style.animation = ''; for (const a of e.getAnimations()) { a.pause(); a.currentTime = ms; } }, at * 1000);
const RACER = (second, speed, alt) => `racer(s, h, m, { town, rows: [{ v: -142.5, dir: -1 }, { v: ${second}, dir: 1 }], alt: ${alt}, speed: ${speed} });`;

// The Milk Run, low along the river, as game.test.mjs flies it.
const MILK = `const { land, map } = o.ctx.range, way = land.way, [x, y] = map.of([s.siteE, s.siteN, s.siteU]);
  m.at ??= 0;
  while (m.at < 1400 && (way[m.at].x - x) * way[m.at].hx + (way[m.at].y - y) * way[m.at].hy < 2.5 * s.tas && Math.hypot(way[m.at].x - x, way[m.at].y - y) < 9000) m.at++;
  const w = way[m.at], hut = w.along > 29000, up = hut ? Math.min(885, w.z + 34) : w.z + 26, at = map.at(hut ? -5038 : w.x, hut ? 6674 : w.y, up);
  player(s, h, m, { at: [at[0], at[1], up], speed: w.along > 23500 ? 145 : 235 });`;
// Twenty Seconds, by the hover, as game.test.mjs flies it: to the deck, down, still, and up.
const PLATFORM = `const D = Math.PI / 180, H = o.ctx.core.hover, r = o.ctx.core.rig, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), e = -(r.along * Math.sin(320 * D) + r.aside * Math.cos(320 * D)), n = -(r.along * Math.cos(320 * D) - r.aside * Math.sin(320 * D)), far = Math.hypot(e, n);
  if (!m.hover) { player(s, h, m, { at: [s.siteE + e, s.siteN + n, 85], speed: 200 }); if (far < 700) { m.hover = 1; Object.assign(h, { pitch: 0, roll: 0, yaw: 0, throttle: 0.5 }); o.command('sas5'); } return; }
  const a = H.heading * D, tap = (off, going) => { const want = clamp(off * 0.25, -25, 25) - going; return (Math.abs(off) < 3 && Math.abs(going) < 1.5) || Math.abs(want) < 1.5 ? 0 : Math.sign(want); };
  if (m.hover === 1 && Math.round(H.phase) === 4 && far < 9 && Math.hypot(H.forward, H.right) < 3) m.hover = 2;
  if (m.hover === 2 && o.ctx.core.jobRows.stands0 > 0) m.hover = 3;
  const moves = m.hover === 1 && H.phase >= 3;
  h.pitch = moves ? -tap(e * Math.sin(a) + n * Math.cos(a), H.forward) : 0;
  h.roll = moves ? tap(e * Math.cos(a) - n * Math.sin(a), H.right) : 0;
  h.throttle = m.hover === 3 ? (o.ctx.core.sea.over < 170 ? 1 : 0.5) : m.hover === 2 && !(r.onDeck > 0.5) ? 0 : 0.5;`;
// Once Round, by the Ring's hand (player.mjs, floorHand): as somebody flies it on a first evening, or a practised hand through the sound barrier.
const FLOOR = (bold) => `floorHand(o.core.deck, o.core.ringAir, h, m, ${bold ? '{ high: 35, speed: window.lapSpeed || 400, fine: true, aside: window.lapAside || 0 }' : '{ high: 35, speed: window.lapSpeed || 200 }'});`;
const ENDED = "document.querySelector('#ending').classList.contains('shown')";
// Night Shift, in the deck's hold, by the hand that flies it there (player.mjs, holdHand).
const NIGHT = 'holdHand(o.core.deck, h);';
const JOB = { wheel: 'once-round', night: 'night-shift', lamps: 'night-shift', round: 'once-round', sound: 'once-round', lap: 'once-round', ghost: 'once-round', gorge: 'the-milk-run', hut: 'the-milk-run', far: 'twenty-seconds', deck: 'twenty-seconds', aboard: 'twenty-seconds', crest: 'twenty-seconds', over: 'twenty-seconds' };
const SHOTS = {
  // the Gulf: the platform and what is behind it; down on the deck with half of them in; the crest going by under
  far: async (g) => { await seat(g.p, PLATFORM); await g.run(24); return g.shot('far'); },
  deck: async (g) => { await seat(g.p, PLATFORM); await g.until('c.rig.above < 14 && c.hover.on > 0', 200, 0.5); return g.shot('deck'); },
  aboard: async (g) => { await seat(g.p, PLATFORM); await g.until('c.rig.above < 9 && c.hover.on > 0', 200, 0.25); await g.shot('aboard-0'); await g.until('c.rig.coming > 5.5', 60, 0.25); await g.shot('aboard-1'); await g.until('c.rig.aboard > 3', 60, 0.25); return g.shot('aboard-2'); },
  crest: async (g) => { await seat(g.p, PLATFORM); await g.until('c.sea.waveAway < 130 && c.sea.waveAway > 0 && c.sea.wave > 0 && c.sea.waveEta < 60', 260, 0.25); return g.shot('crest'); },
  over: async (g) => { await seat(g.p, PLATFORM); await g.until("document.querySelector('#ending').classList.contains('shown')", 260, 0.5); for (const [i, s] of [1.5, 3, 2.5, 2, 4].entries()) { await g.run(s); await g.shot(`over-${i}`); } return ''; },
  // the Ring's floor: under the yoke with the job's name up, over the lakes, and the deck coming; faster than sound under a yoke; a lap's ending; and the
  // next lap, a little slower, with the ghost of that one pulling away ahead
  round: async (g) => { await g.p.evaluate(() => window.orbitSketch.command('job-once-round')); await g.run(1.6); await g.shot('round-0'); await seat(g.p, FLOOR(false)); await g.run(12); await g.shot('round-1'); await g.run(16); await g.shot('round-2'); await g.run(60); return g.shot('round-3'); },
  sound: async (g) => { await seat(g.p, FLOOR(true)); await g.until('s.mach > 1.05', 60, 0.25); await g.shot('sound-0'); await g.run(14); return g.shot('sound-1'); },
  lap: async (g) => { await seat(g.p, FLOOR(false)); await g.until(ENDED, 200, 0.5); await g.run(1.5); await g.shot('lap-0'); await g.run(3); await g.shot('lap-1'); await g.run(3.5); return g.shot('lap-2'); },
  // the ghost of a lap at 400 m/s, and the next lap beside it: a little slower, so that it is close ahead, far ahead, and far ahead on the wheel's night side;
  // faster, so that it is behind; and as fast, forty metres to the side of it
  ghost: async (g) => {
    const lap = async (speed, aside, stills) => {
      await g.p.evaluate(([v, a]) => { window.lapSpeed = v; window.lapAside = a; }, [speed, aside]);
      await seat(g.p, FLOOR(true));   // seated anew: the last one's clock is ahead of a flight begun again
      let at = 0;
      for (const [t, name] of stills) { await g.run(t - at); at = t; await g.shot(name); }
    };
    await lap(400, 0, []);
    await g.until(ENDED, 200, 0.5);
    await g.tap('Enter');
    await lap(370, 0, [[6, 'ghost-close'], [25, 'ghost-far'], [45, 'ghost-night']]);
    await g.tap('Backspace');
    await lap(430, 0, [[30, 'ghost-behind']]);
    await g.tap('Backspace');
    await lap(400, 40, [[20, 'ghost-beside']]);
    return '';
  },
  // the Ring in the Earth's shadow, the pads' floods out: the name over the fix; half way down; the deck coming, by the craft's own lamps; over the cross;
  // down, and the floods come up; and what is said of it
  night: async (g) => {
    await g.p.evaluate(() => window.orbitSketch.command('job-night-shift'));
    await g.run(1.6); await g.shot('night-0');
    await seat(g.p, NIGHT);
    await g.until('c.deck.height < 120', 90, 0.5); await g.shot('night-1');
    await g.until('c.deck.sectorS < 330', 90, 0.5); await g.shot('night-2');
    await g.until('c.deck.sectorS < 60', 90, 0.5); await g.shot('night-3');
    await g.until('c.deck.height < 9 && c.deck.sectorS < 4', 90, 0.25); await g.shot('night-4');
    await g.until('c.deck.onDeck > 0.5', 60, 0.1); await g.run(1.1); await g.shot('night-5');
    await g.until(ENDED, 30, 0.25); await g.run(2); await g.shot('night-6'); await g.run(4);
    return g.shot('night-7');
  },
  // the same, for the craft's own lamps alone: at the fix, half way, a hundred metres out, and thirty metres from the cross
  lamps: async (g) => {
    await g.p.evaluate(() => window.orbitSketch.command('job-night-shift'));
    await seat(g.p, NIGHT);
    await g.run(5); await g.shot('lamps-0');
    await g.until('c.deck.sectorS < 1700', 90, 0.25); await g.shot('lamps-1');
    await g.until('c.deck.sectorS < 100', 90, 0.25); await g.shot('lamps-2');
    await g.until('c.deck.sectorS < 30', 90, 0.25); await g.shot('lamps-3');
    await g.until('c.deck.height < 8 && c.deck.sectorS < 4', 90, 0.25);
    return g.shot('lamps-4');
  },
  // through Mach 1 inside the wheel: a third of a second after, a second after; looking back at the rings on the floor behind; and as the boom that went the
  // other way round the wheel is met again
  wheel: async (g) => {
    await seat(g.p, FLOOR(true));
    await g.until('s.mach >= 1', 60, 0.05);
    await g.run(0.3); await g.shot('wheel-0');
    await g.run(0.7); await g.shot('wheel-1');
    await g.run(1.2);
    await g.p.evaluate(() => { window.orbitSketch.ctx.input.look.az = Math.PI; window.orbitSketch.ctx.input.look.el = 0.3; });
    await g.run(0.3); await g.shot('wheel-2');
    await g.p.evaluate(() => { window.orbitSketch.ctx.input.look.az = 0; window.orbitSketch.ctx.input.look.el = 0.14; });
    await g.until("document.getElementById('say').textContent.startsWith('Your own boom')", 70, 0.05);
    await g.run(0.12);
    return g.shot('wheel-3');
  },
  gorge: async (g) => { await seat(g.p, MILK); await g.until('c.job.next > 1', 200, 0.5); await g.run(6); return g.shot('gorge'); },
  hut: async (g) => { await seat(g.p, MILK); await g.until('c.job.next > 3', 260, 0.5); await g.run(37); return g.shot('hut'); },
  // straight round for another street: six different acts, some thirty seconds in; and then the guard has it
  chain: async (g) => { await seat(g.p, RACER(332.5, 120, 80)); await g.until('c.nerve.links > 5 && c.nerve.sum > 4000', 60, 0.1); return g.shot('chain'); },
  saved: async (g) => { await seat(g.p, RACER(332.5, 120, 80)); await g.until('c.nerve.links > 5', 60, 0.1); await g.until('c.nerve.end === 2', 30, 0.05); await g.run(0.35); await told(g.p, 0.35); return g.shot('saved'); },
  banked: async (g) => { await seat(g.p, RACER(237.5, 140, 90)); await g.until('c.nerve.bank > 20000', 80, 0.05); await g.run(0.5); await told(g.p, 0.5); return g.shot('banked'); },
  // the second job, done; the best of it seen again behind what is said of it
  ending: async (g) => {
    await seat(g.p, `const D = Math.PI / 180, uv = (u, v) => [town.mid[0] + u * Math.cos(town.turn) - v * Math.sin(town.turn), town.mid[1] + u * Math.sin(town.turn) + v * Math.cos(town.turn)];
      const passes = [[uv(1500, -50), uv(-1500, -50)], [uv(-50, 1500), uv(-50, -1500)], [uv(50, -1500), uv(50, 1500)]];
      m.i ??= 0;
      const [from, to] = passes[m.i], a = ontoLine(s, { from, to, alt: 172 }, m);
      if (m.stage === 1 && (a.along > 1750 || (a.along > 1000 && Math.abs(a.off) > 90))) { m.stage = 0; for (let k = 0; k < 3; k++) { m.i = (m.i + 1) % 3; if (!(o.core.jobRows['stands' + [2, 1, 0][m.i]] > 0)) break; } }
      player(s, h, m, { at: a.at, speed: m.stage === 0 ? 160 : 140 });`);
    await g.until("document.querySelector('#ending').classList.contains('shown')", 260, 0.5);
    await g.run(2.2);
    return g.shot('ending');
  },
};

for (const name of v.only.split(',')) {
  if (!SHOTS[name]) throw new Error(`no shot called ${name}: there are ${Object.keys(SHOTS).join(', ')}`);
  const g = await play({ q: v.q, size: v.size.split('x').map(Number), out: resolve(v.out), query: `?job=${JOB[name] || 'between-appointments'}` });
  console.log(name, await SHOTS[name](g), g.faults().join(' | '));
  await g.close();
}
