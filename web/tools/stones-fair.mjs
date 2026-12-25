// stones-fair.mjs — how fair Stones is to a hand: the job flown by one who does only what stands under its line (stoneHint's keys, and hands off where it begins with none),
// who looks at the screen every so often and whose fingers are so late; over lags, over how often it looks, and over lots. No browser: the core as WebAssembly.
//
//   node web/tools/stones-fair.mjs [--seeds 4,1,2,...] [--lags 0.1,0.2,...] [--looks 0.1,0.25,0.5,1] [--why]
//
// Prints a table: B done beautifully, W done well, D done, L lost (a stone at the port), X a wreck, T out of time; and under it what each try came to. MIT.
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { AUTO, Core, SAS } from '../src/core.js';
import { JOB, JOB_OUT, JOB_ROWS_OUT, beginJob, jobOf } from '../src/game-jobs.js';
import { NERVE } from '../src/game-nerve.js';
import { SCENE } from '../src/scenes-cards.js';
import { GUARD_OUT } from '../src/guard-hud.js';
import { STONES_OUT, hintKeys, stoneHint } from '../src/stones-shape.js';

const here = dirname(fileURLToPath(import.meta.url)), require = createRequire(import.meta.url);
const built = resolve(process.env.ORBIT_CORE || join(here, '..', '..', 'build-wasm', 'orbit_core.js'));

export async function stonesCore() {
  const c = new Core(await require(built)());
  c.reset();
  c.addBlock('job', '_oc_job_out', '_oc_job_out_len', JOB_OUT);
  c.addBlock('rows', '_oc_job_rows_out', '_oc_job_rows_out_len', JOB_ROWS_OUT);
  c.addBlock('stones', '_oc_stones_out', '_oc_stones_out_len', STONES_OUT);
  c.addBlock('guard', '_oc_guard_out', '_oc_guard_out_len', GUARD_OUT);
  return c;
}

/** One try. looks: s between looks at the screen; lag: s from a look to the keys; seed: the lot (the job's own where not given); touch: a thumb's words. Tells
    { mark: 'B' | 'W' | 'D' | 'L' | 'X' | 'T', t, left, touched, struck, first: s at which the first stone was off }. */
export function flyStones(c, { looks = 0.5, lag = 0.4, seed = null, job = jobOf('stones'), most = 600, log = null } = {}) {
  c.m._oc_scene(0);
  c.m._oc_scene(SCENE[job.scene]);
  c.m._oc_guard(1);
  c.m._oc_nerve(NERVE.earth);
  c.m._oc_hands(1);
  c.read();
  if (Math.round(c.s.auto) !== AUTO.off) c.auto(AUTO.off);
  const lot = seed === null ? job : { ...job, stones: { ...job.stones, seed } };
  if (!beginJob(c, lot)) throw new Error('the core does not take the job');
  const h = { pitch: 0, roll: 0, yaw: 0, throttle: 0, tx: 0, ty: 0, tz: 0, gear: false, brake: 0 }, t0 = c.s.t, due = [];
  let looked = -1e9, said = '', first = 0, guard = 0, took = 0;
  while (Math.round(c.job.now) === JOB.on && c.s.t - t0 < most) {
    const t = c.s.t - t0;
    while (due.length && due[0].t <= t + 1e-9) {
      const keys = due.shift().keys;
      if (keys.includes('Z')) h.throttle = 1;   // the lever stays where a key has put it
      if (keys.includes('X')) h.throttle = 0;
      if (keys.includes('4') && Math.round(c.s.sas) !== SAS.target) c.sas(SAS.target);
      if (keys.includes('3') && Math.round(c.s.sas) !== SAS.retrograde) c.sas(SAS.retrograde);
    }
    if (t >= looked + looks - 1e-9) {
      looked = t;
      const hint = stoneHint(c.stones, c.s, SAS, { lever: h.throttle });
      due.push({ t: t + lag, keys: hintKeys(hint) });
      if (log && hint.replace(/[\d.]+/g, 'n') !== said) { said = hint.replace(/[\d.]+/g, 'n'); const i = Math.round(c.stones.next) - 1; log(`${t.toFixed(1)} s  ${hint}  [stone ${i + 1}: range ${c.stones[`range${i}`]?.toFixed(0)}, closing ${c.stones[`closing${i}`]?.toFixed(1)}; they miss by ${[0, 1, 2].map((q) => c.stones[`miss${q}`].toFixed(0)).join(', ')}; guard ${c.guard ? Math.round(c.guard.doing) : '?'}]`); }
    }
    if (!first && c.rows.got0 >= 1) first = t;
    if (c.guard && c.guard.flying > 0.5 && !guard) { took++; if (log) { const i = Math.round(c.stones.next) - 1; log(`${t.toFixed(1)} s  THE GUARD has it: doing ${c.guard.doing}, off ${c.guard.off}; stone ${i + 1} at ${c.stones[`range${i}`].toFixed(0)} m, closing ${c.stones[`closing${i}`].toFixed(1)}; the craft at ${[c.s.siteE, c.s.siteN, c.s.siteU].map((x) => x.toFixed(0))}, the stone at ${['e', 'n', 'u'].map((q) => c.stones[q + i].toFixed(0))}`); } }
    if (log && guard && !(c.guard.flying > 0.5)) log(`${t.toFixed(1)} s  the guard gives it back`);
    guard = !!c.guard && c.guard.flying > 0.5;
    c.controls(h);
    c.step(1);
  }
  const now = Math.round(c.job.now), mark = now === JOB.done ? ' DWB'[Math.round(c.job.mark)] : now === JOB.on ? 'T' : c.s.crashed > 0.5 ? 'X' : 'L';
  return { mark, t: c.job.t, left: c.s.prop ?? c.rows.got2, touched: Math.round(c.stones.touched), struck: Math.round(c.stones.struck), first, guard: took };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const arg = (name, d) => { const i = process.argv.indexOf(`--${name}`); return i < 0 ? d : process.argv[i + 1].split(',').map(Number); };
  const seeds = arg('seeds', [4, ...Array.from({ length: 21 }, (_, i) => i + 1).filter((s) => s !== 4)]), lags = arg('lags', [0.1, 0.2, 0.3, 0.4, 0.5, 0.6]), every = arg('looks', [0.1, 0.25, 0.5, 1]);
  const c = await stonesCore(), tally = {};
  if (process.argv.includes('--why')) { console.log(flyStones(c, { seed: seeds[0], lag: lags[0], looks: every[0], log: console.log })); process.exit(0); }
  console.log(`looks lag   ${seeds.map((s) => String(s).padStart(2)).join(' ')}   of ${seeds.length}: done, lost, wrecked`);
  for (const looks of every) for (const lag of lags) {
    const row = seeds.map((seed) => flyStones(c, { seed, lag, looks }));
    const n = (set) => row.filter((r) => set.includes(r.mark)).length;
    for (const r of row) tally[r.mark] = (tally[r.mark] || 0) + 1;
    console.log(`${looks.toFixed(2)}  ${lag.toFixed(1)}   ${row.map((r) => ` ${r.mark}`).join(' ')}   ${n('DWB')}, ${n('LT')}, ${n('X')}   own lot: ${row[0].mark} ${row[0].t.toFixed(0)} s, ${(row[0].left / 1000).toFixed(1)} t`);
  }
  console.log(Object.entries(tally).map(([k, v]) => `${k} ${v}`).join(', '));
}
