// each promise broken in a copy of the page's sources, to see its test fail: node mutate.mjs
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync, symlinkSync } from 'node:fs';
import { execFile } from 'node:child_process';
const from = '/home/user/a32x-cbt/flight/orbit/web', tmp = '/SCRATCH/mut';
const M = [   // [what is broken, file, from, to, the test that must fail]
  ['a dry stretch of river', 'ring-land.js', 'this.dry = s > DECK_S0 - 15', 'this.dry = (s > 12000 && s < 12060) || s > DECK_S0 - 15', 'one water goes'],
  ['noise that does not close', 'ring-land.js', 'this.x1 = this.x0 + 1 === this.n ? 0 : this.x0 + 1;', 'this.x1 = this.x0 + 1;', 'the plan closes on itself'],
  ['a tower', 'ring-land.js', "h: CLOCK_M + 0.7 }", "h: CLOCK_M + 10.7 }", 'nothing outside the flight deck'],
  ['a hall under the glide path', 'ring-land.js', "L.civic.push({ type: 'dome',", "L.civic.push({ type: 'hall', s: 3420, c: 30, a: 0, r: 17 }); L.civic.push({ type: 'dome',", 'the way in is clear'],
  ['hills in the meadows', 'ring-land.js', 'const wood = smooth(0, 0.17, this.wooded(c));', 'const wood = smooth(-0.3, 0.17, this.wooded(c));', 'open ground is as flat'],
  ['a painter with its own water', 'ring-land-paint.js', 'const water = col.water(c), kind = col.ground(c, water)', 'const water = col.water(c) + 3, kind = col.ground(c, water)', 'a place is answered as it is painted'],
  ['houses in the canal', 'ring-land.js', 'L.houses.push({ s: wrapS(s), c, a,', 'L.houses.push({ s: wrapS(s), c: c * 0.9, a,', 'houses stand on dry land'],
  ['no forest', 'ring-land.js', 'const WOODED = [-0.06, 0.03, -0.18, -0.04, 0.3, -0.02]', 'const WOODED = [-0.06, 0.03, -0.18, -0.04, -0.1, -0.02]', 'every reach is its own'],
  ['a fall straight down', 'ring-land.js', 'return R * (run / r0 - Math.atan2(run, r0));', 'return 0;', 'the water that falls'],
  ['yokes that cast no shadow', 'ring-sun.js', 'if (Math.abs(p[1] + t1 * d[1]) < HALF) shade', 'if (false) shade', 'the Sun reaches just where'],
  ['a wall one side only', 'ring-sun.js', 'const side = d[1] < 0 ? -1 : 1', 'const side = 1', 'the Sun reaches just where'],
  ['a launch let too near the shore', 'ring-moves.js', 'ok = waterAt(wrapS(s), c) > 14;', 'ok = true;', 'what moves keeps to its own ground'],
  ['birds over the air', 'ring-moves.js', 'up: 12 + 9 * r()', 'up: 32 + 9 * r()', 'what moves keeps to its own ground'],
  ['a step from high to low', 'ring-trees.js', 'smoothstep(-0.7, 0.4, l)', 'smoothstep(0.7, 0.4, l)', 'no shader of the Ring'],
  ['a power of a number that may be under nought', 'ring-ground.js', '0.98 * graze(cs)', '0.98 * pow(1.0 - cs, 5.0)', 'no shader of the Ring'],
];
M.push(
  ['blocks out over the land', 'ring-wall-plan.js', 'export const DEEP = 17;', 'export const DEEP = 40;', 'each wall is built end to end', 'ring-walls'],
  ['a block taken out of the row', 'ring-wall-plan.js', 's += wide * k; }', 's += wide * k * 1.001; }', 'each wall is built end to end', 'ring-walls'],
  ['a lift tower short of its yoke', 'ring-wall-plan.js', 'top: RING.floor - RING.yoke.r1, style: STYLE.lift', 'top: RING.floor - RING.yoke.r1 - 12, style: STYLE.lift', 'at each spoke a tower', 'ring-walls'],
  ['no gate at the deck\'s far end', 'ring-wall-plan.js', 'gate(DECK_S1 - g, DECK_S1 + G);', 'fill(DECK_S1 - g, DECK_S1 + G, EDGE);', 'at each spoke a tower', 'ring-walls'],
  ['one wall the other\'s mirror', 'ring-wall-plan.js', '1: run(1) }', '1: run(-1).map((c) => ({ ...c, side: 1 })) }', 'the wall is tall over a town', 'ring-walls'],
  ['a town no taller than the woods', 'ring-wall-plan.js', 'for (const [at, wide, much] of PEAKS) t +=', 'for (const [at, wide, much] of PEAKS) t += 0 *', 'the wall is tall over a town', 'ring-walls'],
  ['a front left out', 'ring-fronts.js', 'b += n;', 'b += n + (u === 1 ? 1 : 0);', 'a house is a row of fronts', 'ring-walls'],
  ['two edges, the first a sum', 'ring-deck.js', 'smoothstep(1.0, 120.0, length(mast))', 'smoothstep(120.0, 60.0 * 0.0 + 1.0, length(mast))', 'no shader of the Ring', 'ring-land'],
);
M.push(
  ['a craft on the lane', 'ring-yard-plan.js', 'side * (446 + 2 * r())', 'side * (416 + 2 * r())', 'what stands on the deck stands on its aprons', 'ring-yard'],
  ['pods before a door', 'ring-yard-plan.js', 'mid - hand * (25 + 3.1 * i), side * 478', 'mid - hand * (12 + 3.1 * i), side * 478', 'a way in is kept', 'ring-yard'],
  ['stairs through a craft', 'ring-yard-plan.js', 'mid + hand * 33 - 5.7', 'mid + hand * 33 - 3.7', 'a way in is kept', 'ring-yard'],
  ['the tugs on one lane both ways', 'ring-yard-plan.js', '(way > 0 ? 0 : 3.4)', '0', 'the tugs keep their lane', 'ring-yard'],
);
M.push(
  ['girders drawn as thin as they are', 'ring-plan.js', 'return { half: half * wide, cover: 1 / wide };', 'return { half, cover: 1 };', 'a girder hides as much', 'ring-far'],
  ['girders widened and as solid as before', 'ring-plan.js', 'return { half: half * wide, cover: 1 / wide };', 'return { half: half * wide, cover: 1 };', 'a girder hides as much', 'ring-far'],
  ['the flash run the wrong way', 'ring-plan.js', '[RUN_S, 1 - j / 36, 0.045]', '[RUN_S, j / 36, 0.045]', 'the open Ring', 'ring-far'],
  ['the roofed Ring\'s lamps in the open one', 'ring-plan.js', 'const radii = open ? [] :', 'const radii = false ? [] :', 'the open Ring', 'ring-far'],
  ['the numbers mirrored', 'ring-plan.js', 'Math.sign(top[1] * n[2] - top[2] * n[1])', 'Math.sign(top[2] * n[1] - top[1] * n[2])', 'the hull', 'ring-far'],
);
M.push(
  ['trees in the lake', 'ring-wood.js', 'if (water > -1.5) continue;', 'if (water > 40) continue;', 'a tree stands in one place'],
  ['trees on the ways and in the houses', 'ring-wood.js', 'if (e * e + f * f < r * r) return false;', '', 'a tree stands in one place'],
  ['trees that go by who asked first', 'ring-wood.js', 'r = rng(90210 + 7919 * i)', 'r = (globalThis.shared ||= rng(90210))', 'a tree stands in one place'],
  ['a wood with a wall for an edge', 'ring-wood.js', 'const edge = smooth(0, 0.07, col.wooded(c))', 'const edge = 1', 'a wood steps down'],
  ['trees sprinkled over the meadows', 'ring-wood.js', 'u < 0.008 + 0.3 * v', 'u < 0.045', 'a wood steps down'],
);
M.push(
  ['gardens over the lane', 'ring-garden-plan.js', 'if (a * a + b * b < q.r2) return false;', '', 'a garden lies behind'],
  ['gardens in the next house', 'ring-garden-plan.js', 'if (Math.abs(x * o.cos + y * o.sin) < o.x && Math.abs(y * o.cos - x * o.sin) < o.y) return false;', '', 'a garden lies behind'],
  ['gardens on the street side', 'ring-garden-plan.js', "const back = turnedAbout(h) ? 1 : -1", "const back = turnedAbout(h) ? -1 : 1", 'a garden lies behind'],
);
const only = process.argv[2];
const run = async ([what, file, a, b, test, suite = 'ring-land'], i) => {
  const dir = `${tmp}${i}`;
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(`${dir}/test`, { recursive: true });
  cpSync(`${from}/src`, `${dir}/src`, { recursive: true });
  cpSync(`${from}/test/${suite}.test.mjs`, `${dir}/test/${suite}.test.mjs`);
  writeFileSync(`${dir}/package.json`, '{"type":"module"}');
  const p = `${dir}/src/${file}`, s = readFileSync(p, 'utf8');
  if (!s.includes(a)) return `${what}: NOTHING TO BREAK (${file} has changed)`;
  writeFileSync(p, s.replace(a, b));
  const out = await new Promise((r) => execFile('node', ['--test', `${dir}/test/${suite}.test.mjs`], { maxBuffer: 1 << 26 }, (e, o) => r(o)));
  const failed = [...out.matchAll(/^not ok \d+ - (.*)$/gm)].map((m) => m[1]);
  rmSync(dir, { recursive: true, force: true });
  return `${failed.some((f) => f.startsWith(test)) ? 'caught' : 'MISSED'}  ${what} -> ${failed.map((f) => f.slice(0, 40)).join(' | ') || 'nothing failed'}`;
};
const todo = M.map((m, i) => [m, i]).filter(([m]) => !only || m[0].includes(only) || m[5] === only);
for (let i = 0; i < todo.length; i += 4) console.log((await Promise.all(todo.slice(i, i + 4).map(([m, k]) => run(m, k)))).join('\n'));
