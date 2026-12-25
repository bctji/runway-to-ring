#!/usr/bin/env node
// package-craft.mjs — the craft, packed for another project (handoff/CRAFT_PACKAGE.md): one folder, and one zip of it, made from the tree as it stands: the
// shape with its paint and its pictures, the core with what proves it, the plugin for Unreal 5.8 put together from its parts, the ideas in words, recorded
// flights, and a first page for whoever unpacks it.
//
//     node flight/orbit/unreal/tools/package-craft.mjs [--out <folder>] [--worktree] [--fast] [--open <folder>] [--boom <folder>] [--film <folder>] [--wasm <orbit_core.js>]
//
// --out: where the zip goes (default flight/orbit/build/craft-package). --worktree: take the tree as it is though it differs from HEAD; the package then says
// so. --open: leave the folder there as well. --boom: what boom-export.mjs has written, for a tree that has no such tool of its own; with neither, the
// boom's place is kept and says so. --film: a folder of the boom's films. --wasm: the core as WebAssembly, which that tool asks for what the ground hears
// (default flight/orbit/build-wasm/orbit_core.js, if it is there). --fast: the lowest level of the craft, with small paint and no pictures, for the test.
//
// It wants a C++17 compiler (CXX, or c++), three.js where the page has it (npm ci in flight/web) and Playwright with its browser, for the paint. The
// first time it takes some minutes, the paint; after that it is kept (craft/make.mjs). Everything it says of the core it asks the core: the hashes, the
// recorded flights, the tables. The pages' numbers are looked for in the source, and a page that says another is refused. MIT.

import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { unzip, zip } from '../../../../app/tools/zip.mjs';
import { coreIs } from './ruler.mjs';

const here = dirname(fileURLToPath(import.meta.url)), unreal = join(here, '..'), orbit = join(unreal, '..'), core = join(orbit, 'core'), pages = join(unreal, 'package');
const CXX = process.env.CXX || 'c++';
export class Refusal extends Error {}

const text = (f) => readFileSync(f, 'utf8');
const put = (f, data) => { mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, data); };
const copy = (from, to) => { mkdirSync(dirname(to), { recursive: true }); cpSync(from, to, { recursive: true }); };
export const every = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? every(join(dir, e.name)) : [join(dir, e.name)])).sort();
const CORE = () => readdirSync(core).filter((n) => /\.(cpp|h|inc)$/.test(n)).sort();

/** Fills the places marked @NAME@ in a page. One that is left, or a name that has no place, is a mistake. */
export function fill(page, values) {
  let out = page;
  for (const [name, value] of Object.entries(values)) {
    if (!out.includes(`@${name}@`)) throw new Refusal(`the page has no place for ${name}`);
    out = out.replaceAll(`@${name}@`, () => String(value));
  }
  const left = /@[A-Z][A-Z_]+@/.exec(out);
  if (left) throw new Refusal(`nothing was put in ${left[0]}`);
  return out;
}

/** What the pages of ideas say stands in the source, held against it: `file`: `piece`, `piece`. Returns how many; one that is not there is a refusal. */
export function heldToSource(page, name, root = orbit) {
  const at = page.indexOf('**In the source.**');
  if (at < 0) throw new Refusal(`${name} does not say where its numbers are`);
  let file = null, before = null, n = 0;
  for (const [, piece] of page.slice(at).matchAll(/`([^`]+)`/g)) {
    if (/^(core|web|unreal|\.\.\.)\/[\w./-]+\.(h|cpp|js|md)$/.test(piece)) {
      before = file = piece.startsWith('...') ? join(dirname(dirname(before)), piece.slice(4)) : piece;
      if (!existsSync(join(root, file))) throw new Refusal(`${name}: there is no ${file}`);
    } else if (file && !/^Source\//.test(piece)) {
      if (!text(join(root, file)).replace(/\s+/g, ' ').includes(piece)) throw new Refusal(`${name} says that ${file} has "${piece}", and it has not: the page is of another day than the craft`);
      ++n;
    }
  }
  return n;
}

/** The plugin with everything in it, as it is copied into a project. craft: the .glb for its Shapes, or null. */
export function plugin(into, craft = null) {
  const big = join(unreal, 'RunwayToRing', 'Source', 'RunwayToRing'), module = join(into, 'Source', 'Spaceplane');
  copy(join(unreal, 'Spaceplane'), into);
  for (const side of ['Public', 'Private']) copy(join(big, side, 'Bridge'), join(module, side, 'Bridge'));
  copy(join(big, 'Public', 'RtrConvert.h'), join(module, 'Public', 'RtrConvert.h'));
  copy(join(big, 'Private', 'Quiet.h'), join(module, 'Private', 'Quiet.h'));
  // the two that speak of the other plugin's build file speak of this one's
  put(join(module, 'Private', 'Core', 'CoreSource.h'), text(join(big, 'Private', 'Core', 'CoreSource.h')).replaceAll('RunwayToRing.Build.cs', 'Spaceplane.Build.cs').replace('flight/orbit/CMakeLists.txt', 'Flight/CMakeLists.txt in the package'));
  for (const n of CORE()) {
    copy(join(core, n), join(into, 'Source', 'ThirdParty', 'OrbitCore', n));
    if (n.endsWith('.cpp')) put(join(module, 'Private', 'Core', `Core_${n}`), `// Core_${n} - the flight core's ${n}, compiled into this module from Source/ThirdParty/OrbitCore, where it stands. MIT.\n#include "CoreSource.h"\n#include "${n}"\n`);
  }
  if (craft) copy(craft, join(into, 'Shapes', 'craft.glb'));
}

/** The core and the hands that record it, compiled; kept by what they are. */
function recorder(say) {
  const at = join(orbit, 'build', 'craft-package', `record-${coreIs()}`), exe = join(at, 'record');
  if (existsSync(exe)) return exe;
  say('compiling the core, to ask it');
  mkdirSync(at, { recursive: true });
  const parts = CORE().filter((n) => n.endsWith('.cpp')).map((n) => join(core, n)).concat(join(here, 'record.cpp'));
  execFileSync('xargs', ['-P', '4', '-I', '{}', 'sh', '-c', `${CXX} -O2 -std=c++17 -ffp-contract=off -I'${core}' -c '{}' -o "$(basename '{}' .cpp).o"`], { cwd: at, input: parts.join('\n'), stdio: ['pipe', 'inherit', 'inherit'] });
  execFileSync(CXX, [...readdirSync(at).filter((n) => n.endsWith('.o')), '-o', exe], { cwd: at });
  for (const n of readdirSync(at)) if (n.endsWith('.o')) rmSync(join(at, n));
  return exe;
}

// What that flight's hash has been found to be elsewhere, by whoever built the core there and saw every figure the same (INVARIANTS.md, O12). Only for the flight as it is
// while its hash here is `of`: a core that flies it otherwise has other hashes there too.
const ELSEWHERE = { of: '7b2cae00', is: [['9ece120e', 'with Visual Studio\'s compiler'], ['953cdd03', 'with the same where Microsoft\'s mathematics library goes its other way, as it does by the processor']] };

// The airport the flights begin at (airport.mjs): its files, but for the page's own sources, which are for whoever builds the page.
async function theAirport(into) {
  const n = (await import('./airport.mjs')).write(into);
  rmSync(join(into, 'flight'), { recursive: true, force: true });
  put(join(into, 'README.md'), fill(text(join(pages, 'Airport', 'README.md')), { RUNWAYS: n.runways, LIGHTS: n.lights.toLocaleString('en'), TERMINALS: n.terminals, TOWERS: n.towers }));
}

/** The boom's show (boom-export.mjs), from this tree or from a folder of it, and its page made from what it says of itself. What of it is there, in words; '' if none is, and its place is kept. */
export async function theShow(into, { boom, film, wasm, say = () => {} }) {
  const tool = join(here, 'boom-export.mjs');
  if (boom) for (const part of ['sounds', 'curves']) { if (!existsSync(join(boom, part))) throw new Refusal(`there is no ${part} in ${boom}`); copy(join(boom, part), join(into, part)); }
  else if (existsSync(tool)) { say('the boom, its sounds and its curves'); await (await import(pathToFileURL(tool).href)).write(into, wasm); }
  else { copy(join(pages, 'Boom', 'README.md'), join(into, 'README.md')); return ''; }
  const films = film ? readdirSync(film).filter((n) => n.endsWith('.mp4')).sort() : [];
  if (film && !films.length) throw new Refusal(`there is no film in ${film}`);
  for (const f of films) copy(join(film, f), join(into, 'film', f));
  const t = JSON.parse(text(join(into, 'curves', 'timeline.json'))), s = JSON.parse(text(join(into, 'sounds', 'sounds.json'))), said = (v) => String(v).replaceAll('|', '\\|');
  for (const f of s.files) if (!existsSync(join(into, 'sounds', f.file))) throw new Refusal(`sounds.json names ${f.file}, which is not there`);
  const curves = readdirSync(join(into, 'curves')).filter((n) => n.endsWith('.csv')).sort().map((n) => { const [by, ...rest] = text(join(into, 'curves', n)).split('\n', 1)[0].split(','); return `| \`curves/${n}\` | \`${by}\`: ${rest.map((c) => `\`${c}\``).join(', ')} |`; });
  put(join(into, 'README.md'), fill(text(join(pages, 'Boom', 'the-show.md')), {
    EVENTS: t.events.map((e) => `| ${e.at_s} | ${said(e.what)} | ${said([e.sound, e.heard, e.sound_after].filter(Boolean).join('; '))} |`).join('\n'), CLOUD_FROM: `Mach ${t.before.cloud_from_mach}`,
    SOUNDS: s.files.map((f) => `| \`sounds/${f.file}\` | ${said(f.what)} | ${f.seconds} s | ${[f.bang_at_s, f.second_bang_at_s, ...(f.bangs_at_s ?? [])].filter((x) => x !== undefined).map((x) => `${Math.round(x * 1000)} ms`).join(', ') || (f.start_after_tail_s !== undefined ? `begins ${Math.round(f.start_after_tail_s * 1000)} ms after the tail's` : f.start_after_bang_s !== undefined ? `begins ${Math.round(f.start_after_bang_s * 1000)} ms after a bang` : '')} | ${f.play_at ?? ''} |`).join('\n'),
    CURVES: curves.join('\n'),
    FILM: films.length ? `\`film/\` is the page's own show, filmed as a player has it, to hold yours against: ${films.map((f) => `\`${f}\``).join(', ')}.` : 'There is no film of it in this box.',
  }));
  const heard = existsSync(join(into, 'curves', 'ground.csv'));   // which the tool can only work out where the core is there as WebAssembly
  return `its ${s.files.length} sounds and ${curves.length} curves${heard ? '' : ', without what the ground hears'}${films.length ? `, ${films.length} films` : ', no film'}; its materials not yet`;
}

const GOOD_FOR = {
  loop: 'the wing, its load, the hands, the drive that makes the pull good: the first to get right', mach: 'the drag about Mach 1, the air by height, the drive\'s lag', climb: 'the wheels, the take-off, the roll, all of it together',
  landing: 'the weight and the wing, to a hundredth; the hands near the ground; the brakes', stall: 'the air past the stall, and the bells', dive: 'the guard and the recovery', mountains: 'your ground, and the guard over it',
};

async function plumeTable(into) {
  const { exhaust, plumeBox } = await import(pathToFileURL(join(orbit, 'web', 'src', 'fx-math.js')).href);
  const rows = ['# the exhaust at full throttle, by the height over the sea: the air\'s pressure outside, Pa; the Mach number the gas comes to; the column\'s radius, m; from diamond to diamond, m; how strong they are, 0 to 1; how far the core of it lasts, m; how the edge turns at the lip, degrees, + outward; the length worth drawing, m', 'height_km,pressure_pa,mach,radius_m,cell_m,diamonds,reach_m,turn_deg,length_m'];
  const air = (h) => { let p = 101325, base = 0, T = 288.15; for (const [top, lapse] of [[11000, -0.0065], [20000, 0], [32000, 0.001], [47000, 0.0028], [51000, 0], [71000, -0.0028], [84852, -0.002]]) { const to = Math.min(h, top); if (to <= base) break; const L = to - base; p *= lapse ? ((T + lapse * L) / T) ** (-9.80665 / (287.05287 * lapse)) : Math.exp(-9.80665 * L / (287.05287 * T)); T += lapse * L; base = to; } return p; };
  for (let h = 0; h <= 80; h += h < 20 ? 1 : 5) { const z = (h * 1000 * 6356766) / (6356766 + h * 1000), p = air(z), e = exhaust(1, p); rows.push([h, p.toPrecision(5), e.mach.toFixed(3), e.radius.toFixed(2), e.cell.toFixed(1), e.diamonds.toFixed(2), e.reach.toFixed(0), ((e.turn * 180) / Math.PI).toFixed(1), plumeBox(e).length.toFixed(0)].join(',')); }
  put(into, `${rows.join('\n')}\n`);
}

/** All of it, as a folder. */
export async function lay(into, { fast = false, say = () => {}, commit = 'none', changed = [], boom = null, film = null, wasm = join(orbit, 'build-wasm', 'orbit_core.js') } = {}) {
  const { makeCraft } = await import('./craft/make.mjs');
  const craft = await makeCraft(join(into, 'Craft'), { fast, say });

  const exe = recorder(say), ask = (what, dir) => { mkdirSync(dir, { recursive: true }); return execFileSync(exe, [what, dir], { encoding: 'utf8' }); };
  const proof = JSON.parse(ask('proof', into)), other = ELSEWHERE.of === proof.HASH ? ELSEWHERE.is : [];
  for (const n of CORE()) copy(join(core, n), join(into, 'Flight', 'core', n));
  for (const n of ['first-flight.cpp', 'CMakeLists.txt']) copy(join(pages, 'Flight', n), join(into, 'Flight', n));
  put(join(into, 'Flight', 'prove.cpp'), fill(text(join(pages, 'Flight', 'prove.cpp')), { HASH: proof.HASH, APO: proof.APO, PERI: proof.PERI, INC: proof.INC, PROP: proof.PROP, QBAR: proof.QBAR, G: proof.G, ELSEWHERE: other.length ? other.map(([h, by]) => `{0x${h}u, "${by}"}`).join(', ') : '{0, ""}' }));
  put(join(into, 'Flight', 'README.md'), fill(text(join(pages, 'Flight', 'README.md')), { HASH: proof.HASH, MINUTE: proof.MINUTE, STEPS: Math.round(proof.T * 50).toLocaleString('en'), FILES: CORE().filter((n) => n.endsWith('.cpp')).length,
    ELSEWHERE: other.length ? ` (It has been found to be ${other.map(([h, by]) => `**${h}** ${by}`).join(', and ')}.)` : '' }));

  say('recording the flights');
  for (const n of ['fly.cpp', 'the_core.h', 'flight_file.h']) copy(join(pages, 'Proof', n), join(into, 'Proof', n));
  const flown = ask('flights', join(into, 'Proof', 'flights')).trim().split('\n').map((l) => l.split(':')[0]);
  const about = (n) => text(join(into, 'Proof', 'flights', `${n}.csv`)).split('\n', 1)[0].slice(2);
  const order = Object.keys(GOOD_FOR);
  if (flown.length !== order.length || order.some((n) => !flown.includes(n))) throw new Refusal(`the flights are ${flown.join(', ')}, and the page knows ${order.join(', ')}`);
  const ruler = text(join(pages, 'Proof', 'ruler.md')), [, measured] = /^<!-- core (\w+) -->\n/.exec(ruler) ?? [];
  put(join(into, 'Proof', 'README.md'), fill(text(join(pages, 'Proof', 'README.md')), {
    FLIGHTS: order.map((n) => `| \`${n}.csv\` | ${about(n)} | ${GOOD_FOR[n]} |`).join('\n'), RULER: ruler.split('\n').slice(1).join('\n').trim(),
    RULER_FROM: measured === coreIs() ? '(Measured on this very core.)' : '(Measured on the core as it was some days before this one: a little of its hands or its guard has changed since. The table is still the right size.)',
  }));

  for (const f of readdirSync(join(pages, 'Ideas'))) { const page = text(join(pages, 'Ideas', f)); if (f !== 'README.md') heldToSource(page, f); put(join(into, 'Ideas', f), page); }
  const tables = mkdtempSync(join(tmpdir(), 'tables-'));
  ask('tables', tables);
  copy(join(tables, 'wing.csv'), join(into, 'Ideas', 'wing.csv'));
  for (const n of ['sound.csv', 'buffet.csv', 'on-the-ground.csv']) copy(join(tables, n), join(into, 'Boom', n));
  rmSync(tables, { recursive: true });
  await plumeTable(join(into, 'Ideas', 'plume.csv'));
  const show = await theShow(join(into, 'Boom'), { boom, film, wasm, say });
  await theAirport(join(into, 'Airport'));

  plugin(join(into, 'Unreal', 'Plugins', 'Spaceplane'), craft.flat);
  const keys = [.../const HelpRow GUEST\[\] = \{([\s\S]*?)\n\};/.exec(text(join(unreal, 'RunwayToRing/Source/RunwayToRing/Private/Bridge/Keys.cpp')))[1].matchAll(/\{"((?:[^"\\]|\\.)*)", "((?:[^"\\]|\\.)*)"\}/g)];
  if (keys.length < 10) throw new Refusal('the keys were not found');
  put(join(into, 'Unreal', 'README.md'), fill(text(join(pages, 'Unreal', 'README.md')), { KEYS: keys.map(([, k, what]) => `| ${k} | ${what} |`).join('\n') }));

  const from = changed.length ? `${commit}, with changes that were not committed` : commit;
  put(join(into, 'SOURCES.md'), fill(text(join(pages, 'SOURCES.md')), { COMMIT: from }));
  put(join(into, 'START_HERE.md'), fill(text(join(pages, 'START_HERE.md')), {
    HASH: proof.HASH, MINUTE: proof.MINUTE,
    BOOM: show ? 'the sonic boom: when each part of it goes off, its sounds as files, its curves as tables' : 'the sonic boom: what is known of it now; the show itself is still being made, and comes with the next box',
  }));
  copy(join(orbit, 'LICENSE'), join(into, 'LICENSE'));
  tidy(into);
  put(join(into, 'MADE_FROM.json'), `${JSON.stringify({ package: 'spaceplane', commit, changed, core: { hash: proof.HASH, first_minute: proof.MINUTE, sources: coreIs() }, craft: { fast, triangles: craft.tris }, boom: show ? `${show}${boom ? '; from a folder given to the script, not from this commit' : ''}` : 'its place is kept', unreal: '5.8; compiled by none' }, null, 1)}\n`);
  put(join(into, 'SHA256SUMS'), every(into).map((f) => `${sha256(readFileSync(f))}  ${relative(into, f).split(sep).join('/')}\n`).join(''));
  return { proof, craft, show };
}
export const sha256 = (data) => createHash('sha256').update(data).digest('hex');

/** Nothing of this machine, and of nobody's, is to go along: no path, no address, no stray file. */
export function tidy(dir) {
  const wrong = [];
  for (const f of every(dir)) {
    const name = relative(dir, f);
    if (/(^|\/)(\.|__pycache__|node_modules)|~$|\.(o|pyc|orig|rej)$/.test(name)) wrong.push(`${name} does not belong here`);
    if (!/\.(md|h|cpp|cs|txt|csv|json|uplugin|py|inc|obj)$/.test(f)) continue;
    const t = text(f), bad = /\/home\/|\/tmp\/|\/root\/|[\w.]+@[\w-]+\.(com|org|net)|\r/.exec(t);
    if (bad) wrong.push(`${name} has "${bad[0]}" in it: ...${t.slice(Math.max(0, bad.index - 40), bad.index + 40).replace(/\s+/g, ' ')}...`);
  }
  if (wrong.length) throw new Refusal(wrong.join('\n'));
}

const git = (...a) => execFileSync('git', ['-C', orbit, ...a], { encoding: 'utf8', maxBuffer: 1 << 28 });

/** The zip of a folder, everything under one name; and read back, every file against its sum. */
export function pack(dir, top) {
  const bytes = zip(every(dir).map((f) => ({ name: `${top}/${relative(dir, f).split(sep).join('/')}`, data: readFileSync(f) })));
  const back = new Map(unzip(bytes).map((e) => [e.name, e.data]));
  for (const line of back.get(`${top}/SHA256SUMS`).toString('utf8').trim().split('\n')) { const d = back.get(`${top}/${line.slice(66)}`); if (!d || sha256(d) !== line.slice(0, 64)) throw new Refusal(`the zip does not hold ${line.slice(66)} as it was`); }
  return { bytes, files: back.size };
}

async function main() {
  let a;
  try { ({ values: a } = parseArgs({ options: { out: { type: 'string' }, open: { type: 'string' }, worktree: { type: 'boolean', default: false }, fast: { type: 'boolean', default: false }, boom: { type: 'string' }, film: { type: 'string' }, wasm: { type: 'string' } } })); } catch (e) { console.error(e.message); process.exit(2); }
  const changed = git('status', '--porcelain=v1', '--untracked-files=all', '--', '.').split('\n').filter(Boolean).map((l) => l.slice(3)), commit = git('rev-parse', 'HEAD').trim();
  if (changed.length && !a.worktree) throw new Refusal(`these differ from HEAD: commit them, or pass --worktree\n  ${changed.join('\n  ')}`);
  const top = `spaceplane-${commit.slice(0, 7)}${changed.length ? '-worktree' : ''}`, made = mkdtempSync(join(tmpdir(), 'spaceplane-')), dir = join(made, top), out = resolve(a.out ?? join(orbit, 'build', 'craft-package'));
  try {
    const { craft, show } = await lay(dir, { fast: a.fast, say: (s) => console.log(`  ${s}`), commit, changed, boom: a.boom && resolve(a.boom), film: a.film && resolve(a.film), ...(a.wasm ? { wasm: resolve(a.wasm) } : {}) });
    const { bytes, files } = pack(dir, top), at = join(out, `${top}.zip`);
    put(at, bytes);
    if (a.open) { rmSync(join(resolve(a.open), top), { recursive: true, force: true }); copy(dir, join(resolve(a.open), top)); }
    console.log(`wrote ${at}: ${files} files, ${(bytes.length / 1e6).toFixed(1)} MB, read back and checked`);
    for (const d of readdirSync(dir)) if (statSync(join(dir, d)).isDirectory()) console.log(`  ${d.padEnd(8)} ${(every(join(dir, d)).reduce((s, f) => s + statSync(f).size, 0) / 1e6).toFixed(1).padStart(6)} MB, ${every(join(dir, d)).length} files`);
    console.log(`  the craft: ${craft.tris.join(', ')} triangles; ${craft.pictures} pictures\n  the boom: ${show || 'its place is kept; there is no boom-export.mjs in this tree, and no --boom'}`);
  } finally { rmSync(made, { recursive: true, force: true }); }
}

if (process.argv[1] && basename(process.argv[1]) === 'package-craft.mjs' && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((e) => { if (!(e instanceof Refusal)) throw e; console.error(`refused: ${e.message}`); process.exit(1); });
}
