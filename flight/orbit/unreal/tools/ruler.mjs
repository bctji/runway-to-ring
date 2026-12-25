// ruler.mjs — how near is near enough? For whoever ports the craft and gets nearly the recorded flights: the same flights flown by copies of the
// core that are each off in one known way, some harmless (another compiler, another way to integrate) and some wrong (a mass, a lift, a
// drag, a thing left out), and how far each comes from what was recorded. The limits in Proof/fly.cpp and the table in Proof/README.md are from this.
//
//     node flight/orbit/unreal/tools/ruler.mjs [--out flight/orbit/unreal/package/Proof/ruler.md] [--only name]
//
// Three minutes: each copy is the whole core, compiled anew. The table is kept with the package's pages, and says which core it was measured on. MIT.

import { execFile, execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify, parseArgs } from 'node:util';

const here = dirname(fileURLToPath(import.meta.url)), core = join(here, '..', '..', 'core'), proof = join(here, '..', 'package', 'Proof');
const CXX = process.env.CXX || 'c++', run = promisify(execFile);

/** The core and the hands of the flights, by one name: what a table was measured on. */
export function coreIs() {
  const h = createHash('sha256');
  for (const n of readdirSync(core).filter((f) => /\.(cpp|h|inc)$/.test(f)).sort()) h.update(n).update(readFileSync(join(core, n)));
  return h.update(readFileSync(join(here, 'record.cpp'))).digest('hex').slice(0, 16);
}

const swap = (file, from, to) => ({ file, from, to });
const EULER = swap('orbit_core.cpp', '    const double c = h / 6;\n    s.r = s.r + (k1.rd + k2.rd * 2 + k3.rd * 2 + k4.rd) * c;', '    if (h > 0) { s.v = s.v + k1.vd * h; s.r = s.r + s.v * h; s.w = s.w + k1.wd * h; Q e = qmul(s.q, Q{0, s.w.x * 0.5, s.w.y * 0.5, s.w.z * 0.5}); s.q = qunit(qadd(s.q, e, h)); s.prop = std::fmax(0.0, s.prop + k1.propd * h); return; }\n    const double c = h / 6;\n    s.r = s.r + (k1.rd + k2.rd * 2 + k3.rd * 2 + k4.rd) * c;');
/** What each copy is off by. harmless: a port that differs by no more than this is right. */
const COPIES = [
  { name: 'the same arithmetic, fused and reordered', harmless: true, flags: ['-ffast-math', '-mfma', '-mavx2'], swaps: [] },
  { name: 'half the step, twice as many', harmless: true, swaps: [swap('orbit_core.h', '#define OC_DT 0.02', '#define OC_DT 0.01')] },
  { name: 'Euler\'s step for Runge and Kutta\'s', harmless: true, swaps: [EULER] },
  { name: '1 % heavier', swaps: [swap('internal.h', 'M_DRY = 30000,', 'M_DRY = 30450,')] },
  { name: '1 % less thrust', swaps: [swap('internal.h', 'T_MAX = 1.2 *', 'T_MAX = 1.188 *')] },
  { name: '1 % less lift', swaps: [swap('internal.h', 'KP_LIFT = 2.4, KV_LIFT = 3.0', 'KP_LIFT = 2.376, KV_LIFT = 2.97')] },
  { name: 'a tenth more drag at no lift', swaps: [swap('orbit_core.cpp', '{0.020, 0.020, 0.050, 0.035, 0.025, 0.020}', '{0.022, 0.022, 0.055, 0.0385, 0.0275, 0.022}')] },
  { name: 'a tenth more to turn', swaps: [swap('internal.h', 'IXX = 4.0e5, IYY = 2.5e6, IZZ = 2.8e6', 'IXX = 4.4e5, IYY = 2.75e6, IZZ = 3.08e6')] },
  { name: 'no lag in the drive', swaps: [swap('orbit_core.cpp', '(OC_DT / 0.4)', '1')] },
  { name: 'an Earth that does not turn', swaps: [swap('internal.h', 'WE = 7.2921159e-5', 'WE = 1e-12')] },
  { name: 'the bells left out', swaps: [swap('orbit_tv.h', 'OC_TV_GIMBAL_DEG 20.0', 'OC_TV_GIMBAL_DEG 0.01')] },
];

export async function measure({ only = null, jobs = 4, say = console.error } = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'ruler-')), rows = [];
  try {
    const flights = join(dir, 'flights');
    mkdirSync(flights);
    const build = async (id, swaps, flags, source, exe) => {
      const at = join(dir, id);
      mkdirSync(at, { recursive: true });
      cpSync(core, join(at, 'core'), { recursive: true });
      for (const s of swaps) {
        const file = join(at, 'core', s.file), text = readFileSync(file, 'utf8');
        if (text.split(s.from).length !== 2) throw new Error(`${s.file} has not, once, "${s.from.slice(0, 60)}": the core has changed under this ruler`);
        writeFileSync(file, text.replace(s.from, () => s.to));
      }
      const parts = readdirSync(join(at, 'core')).filter((n) => n.endsWith('.cpp')).map((n) => join(at, 'core', n)).concat(source), common = ['-O2', '-std=c++17', ...(flags ?? ['-ffp-contract=off']), `-I${join(at, 'core')}`];
      const queue = [...parts], objects = [];
      await Promise.all(Array.from({ length: jobs }, async () => { for (let p; (p = queue.shift());) { const o = join(at, `${objects.push('') }.o`); objects[Number(o.match(/(\d+)\.o$/)[1]) - 1] = o; await run(CXX, [...common, '-c', p, '-o', o]); } }));
      await run(CXX, [...objects, '-o', join(at, exe)]);
      return join(at, exe);
    };
    execFileSync(await build('as-it-is', [], null, join(here, 'record.cpp'), 'record'), ['flights', flights]);
    for (const [i, c] of COPIES.entries()) {
      if (only && !c.name.includes(only)) continue;
      const out = execFileSync(await build(`copy${i}`, c.swaps, c.flags, join(proof, 'fly.cpp'), 'fly'), ['--ruler', flights], { encoding: 'utf8' });
      const off = Object.fromEntries(out.trim().split('\n').map((l) => { const w = l.split(','); return [w[0], { together: Number(w[1]), of: Number(w[2]), share: Number(w[3]), by: w[4], each: w.slice(5).map(Number) }]; }));
      rows.push({ ...c, off });
      say(`${c.name}\n${out}`);
      rmSync(join(dir, `copy${i}`), { recursive: true });
    }
  } finally { rmSync(dir, { recursive: true, force: true }); }
  return rows;
}

const cell = (o) => `${o.together >= o.of ? 'all' : `${o.together.toFixed(1)} s`}, ${o.share >= 0.005 ? o.share >= 100 ? '**never**' : o.share > 1 ? `**${o.share.toFixed(1)}**` : o.share.toFixed(2) : '0'}`;
/** How long together, and the largest share of its limit that a figure is off: past 1 the flight is not near enough. A flight to a column. */
export function table(rows) {
  const names = Object.keys(rows[0].off);
  return [`| off by | ${names.join(' | ')} |`, `|---|${names.map(() => '---|').join('')}`, ...rows.map((r) => `| ${r.harmless ? '*' : ''}${r.name}${r.harmless ? '*' : ''} | ${names.map((n) => cell(r.off[n])).join(' | ')} |`)].join('\n') + '\n';
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { values: opt } = parseArgs({ options: { out: { type: 'string' }, only: { type: 'string' }, jobs: { type: 'string', default: '4' } } });
  const rows = await measure({ only: opt.only, jobs: Number(opt.jobs) }), text = table(rows);
  if (opt.out) writeFileSync(opt.out, `<!-- core ${coreIs()} -->\n${text}`); else process.stdout.write(text);
}
