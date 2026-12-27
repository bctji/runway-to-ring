// The open Ring's air is one function, and everything that feels it asks it (RING_AIR_SPEC.md, 2.7 and RA14): no source
// of the core but ring_air.cpp, no module of the page and nothing of the Unreal version holds its formula. Two of them
// would sooner or later be two airs, and that would read as a bug: a ball falling through what the ear hears as vacuum. MIT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { RING } from '../src/core.js';
import { LAND, STEPS, STEP_M, STEP_W } from '../src/ring-land.js';
import { WALL } from '../src/ring-plan.js';

const orbit = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

// Whether a source works the Ring's air out for itself. The metres in which it thins are the formula's and nobody else's
// business; and an exponential in one statement with those 75 m and a height, or with the air's top, by the header's names,
// the page's or a shader's, or a name this source gives the 75, is the formula written again; and so is an exponential with a
// fourth power. So is the one it had when it was fifty metres deep.
export function holdsTheAir(source) {
  const code = source.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/(^|[^:])\/\/.*$/gm, '$1');
  if (/\b(?:OC_)?AIR_(?:SCALE|SKIN|PLATEAU)_M\b/.test(code)) return true;
  const said = code.split(/;|\n\s*\n/).filter((s) => /\bexp\s*\(/.test(s));
  if (said.some((s) => /exp\s*\(\s*-?\s*\(?\s*(?:h|hh|height|over|up|alt)\b[^;]*?\/\s*75(?:\.0*)?(?![\w.])/i.test(s))) return true;
  const named = [...code.matchAll(/\b(\w+)\s*=\s*75(?:\.0*)?(?![\w.])/g)].map((m) => m[1]);
  if (said.some((s) => named.some((n) => new RegExp(`/\\s*${n}\\b`).test(s)) || /\*\*\s*4\b|\bpow\s*\([^;]*,\s*4(?:\.0*)?\s*\)/.test(s))) return true;
  if (said.some((s) => /(?<![\w.])75(?:\.0*)?(?![\w.])/.test(s) && /(?<![\w.])300(?:\.0*)?(?![\w.])/.test(s))) return true;
  return said.some((s) => /plateau|(?:air|layer)_?skin|skin_?(?:width|m\b)|\bAIR_TOP|airTop/i.test(s));
}

const files = (dir, kinds) => (existsSync(dir) ? readdirSync(dir, { withFileTypes: true }) : []).flatMap((e) => {
  const at = join(dir, e.name);
  if (e.isDirectory()) return /^(?:build.*|node_modules|Intermediate|Binaries|Saved)$/.test(e.name) ? [] : files(at, kinds);
  return kinds.test(e.name) ? [at] : [];
});

test('the check finds the air\'s formula, in C++, in JavaScript and in a shader, and nothing else', () => {
  const own = readFileSync(join(orbit, 'core', 'ring_air.cpp'), 'utf8');
  assert.ok(holdsTheAir(own), 'the core\'s own');
  assert.ok(holdsTheAir(readFileSync(join(orbit, 'tools', 'ring_air_estimate.mjs'), 'utf8')), 'the estimate\'s copy, made for the specification');
  assert.ok(holdsTheAir('float s = h < 300.0 ? exp(-h / 75.0) : 0.0;'), 'a shader\'s, by its scale');
  assert.ok(holdsTheAir('const s = Math.exp(-h / AIR_SCALE_M);'), 'a module\'s, by its name');
  assert.ok(holdsTheAir('const x = h / AIR_TOP_M, s = Math.exp(-k * x) * (1 - x ** 4) ** 2;'), 'a module\'s, by the top');
  assert.ok(holdsTheAir('float s = exp(-height / 75.) * pow(1.0 - pow(height / 300., 4.0), 2.0);'), 'a shader\'s, in plain numbers');
  assert.ok(holdsTheAir('const DEEP = 75, thin = (z) => Math.exp(-z / DEEP);'), 'a module\'s, by a name of its own');
  assert.ok(holdsTheAir('sigma = exp(-pow(h - plateau, 2.0) / (2.0 * w * w));'), 'the one before it, by its names');
  assert.ok(!holdsTheAir('// exp(-h / 75) in a comment\nconst a = airAt(core, h).sigma;'), 'a call of the core\'s, whatever the comment says');
  assert.ok(!holdsTheAir('else if (alt < 120000) rho = 6.958e-6 * std::exp(-(alt - 86000) / 5910.0);'), 'the Earth\'s own exponentials');
  assert.ok(!holdsTheAir('const haze = Math.exp(-d / 900); const top = AIR_TOP_M;'), 'a haze beside the layer\'s top');
});

test('the core stops a craft where the open Ring\'s walls and terraces are drawn', () => {
  const h = readFileSync(join(orbit, 'core', 'orbit_core.h'), 'utf8');
  const define = (name) => Number(h.match(new RegExp(`#define ${name}\\s+([0-9.]+)`))[1]);
  assert.equal(define('OC_RING_WALL_M'), WALL);
  assert.deepEqual([define('OC_TERRACES'), define('OC_TERRACE_TALL_M'), define('OC_TERRACE_WIDE_M')], [STEPS, STEP_M, STEP_W]);
  assert.equal(define('OC_RING_WIDTH_M') / 2 - WALL - STEPS * STEP_W, LAND);
  assert.deepEqual([define('OC_YOKE_R0_M'), define('OC_YOKE_R1_M'), define('OC_YOKE_HALF_M')], [RING.yoke.r0, RING.yoke.r1, RING.yoke.half]);
});

test('no source but ring_air.cpp works out the Ring\'s air (RA14)', () => {
  const own = new Set(['core/ring_air.cpp', 'core/orbit_ring_air.h', 'tools/ring_air_estimate.mjs']);   // the function, its numbers, and the specification's estimate
  const all = [
    ...files(join(orbit, 'core'), /\.(?:c|cc|cpp|h)$/), ...files(join(orbit, 'tools'), /\.(?:cpp|mjs|js)$/),
    ...files(join(orbit, 'web', 'src'), /\.js$/), ...files(join(orbit, 'unreal'), /\.(?:cpp|h|usf|ush|cs|py)$/),
  ].map((f) => relative(orbit, f).split(sep).join('/'));
  assert.ok(all.length > 80 && all.includes('core/ring_air.cpp') && all.includes('web/src/ring-air.js'), `${all.length} files`);
  assert.deepEqual(all.filter((f) => !own.has(f) && holdsTheAir(readFileSync(join(orbit, f), 'utf8'))), [], 'files that work the Ring\'s air out for themselves');
});
