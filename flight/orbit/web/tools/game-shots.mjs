#!/usr/bin/env node
// game-shots.mjs — stills of the game as it is played, on the built page: a chain at its height between the towers, the guard's save of it, one that
// was banked, a job's ending, and the Milk Run in the gorge and at the hut. The craft is flown by the tests' made-up pilots (test/player.mjs) put into the page: the hands are theirs, the rest is
// the page's own. The clock is tools/play.mjs's. MIT.
//
//   NODE_PATH=$(npm root -g) node flight/orbit/web/tools/game-shots.mjs [--q low|medium|high] [--size 1366x641] [--only chain,saved,banked,ending,gorge,hut] [--out <folder>]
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
const JOB = { gorge: 'the-milk-run', hut: 'the-milk-run', far: 'twenty-seconds', deck: 'twenty-seconds', aboard: 'twenty-seconds', crest: 'twenty-seconds', over: 'twenty-seconds' };
const SHOTS = {
  // the Gulf: the platform and what is behind it; down on the deck with half of them in; the crest going by under
  far: async (g) => { await seat(g.p, PLATFORM); await g.run(24); return g.shot('far'); },
  deck: async (g) => { await seat(g.p, PLATFORM); await g.until('c.rig.above < 14 && c.hover.on > 0', 200, 0.5); return g.shot('deck'); },
  aboard: async (g) => { await seat(g.p, PLATFORM); await g.until('c.rig.above < 9 && c.hover.on > 0', 200, 0.25); await g.shot('aboard-0'); await g.until('c.rig.coming > 5.5', 60, 0.25); await g.shot('aboard-1'); await g.until('c.rig.aboard > 3', 60, 0.25); return g.shot('aboard-2'); },
  crest: async (g) => { await seat(g.p, PLATFORM); await g.until('c.sea.waveAway < 130 && c.sea.waveAway > 0 && c.sea.wave > 0 && c.sea.waveEta < 60', 260, 0.25); return g.shot('crest'); },
  over: async (g) => { await seat(g.p, PLATFORM); await g.until("document.querySelector('#ending').classList.contains('shown')", 260, 0.5); for (const [i, s] of [1.5, 3, 2.5, 2, 4].entries()) { await g.run(s); await g.shot(`over-${i}`); } return ''; },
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
