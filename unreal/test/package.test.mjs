// The package for another project (tools/package-craft.mjs, handoff/CRAFT_PACKAGE.md), as whoever gets it meets it: made, unpacked into an empty folder, and
// then only what is in that folder. Its pages are taken at their word: the command lines they print are the ones that are run, the files they name have to
// be there. The quick kind of package: the lowest level of the craft, small paint, no pictures. MIT.

import assert from 'node:assert/strict';
import { execFile, execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative } from 'node:path';
import test, { after, before } from 'node:test';
import { fileURLToPath } from 'node:url';
import { unzip } from '../../../../app/tools/zip.mjs';
import { playwright } from '../tools/craft/browser.mjs';
import { sources } from '../tools/craft/make.mjs';
import { decode } from '../tools/craft/png.mjs';
import { every, fill, heldToSource, sha256, theShow, tidy } from '../tools/package-craft.mjs';

const here = dirname(fileURLToPath(import.meta.url)), unreal = join(here, '..'), empty = mkdtempSync(join(tmpdir(), 'unpacked-'));
const skip = !(await sources()) ? 'three.js is not installed: npm ci in flight/web' : !playwright() ? 'there is no browser here to paint the craft in' : false;
let box = null;   // the folder that was in the zip
const read = (...p) => readFileSync(join(box, ...p), 'utf8');
// with nothing of this machine's but where its programs are
const run = (cmd, args, cwd) => new Promise((done) => execFile(cmd, args, { cwd, env: { PATH: process.env.PATH, HOME: empty }, encoding: 'utf8', maxBuffer: 1 << 26 }, (e, out, err) => done({ code: e ? e.code ?? 1 : 0, out: out + err })));

before(() => {
  if (skip) return;
  const made = join(empty, 'made');
  execFileSync(process.execPath, [join(unreal, 'tools', 'package-craft.mjs'), '--worktree', '--fast', '--out', made], { stdio: ['ignore', 'ignore', 'inherit'] });
  const [zip] = readdirSync(made);
  for (const { name, data } of unzip(readFileSync(join(made, zip)))) { const f = join(empty, 'unpacked', name); mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, data); }
  const tops = readdirSync(join(empty, 'unpacked'));
  assert.equal(tops.length, 1, 'it unpacks into one folder, not over whatever is there');
  box = join(empty, 'unpacked', tops[0]);
});
after(() => rmSync(empty, { recursive: true, force: true }));

test('all of it is in it, whole, with nothing of this machine\'s', { skip }, (t) => {
  const has = every(box).map((f) => relative(box, f)), sums = read('SHA256SUMS').trim().split('\n').map((l) => [l.slice(66), l.slice(0, 64)]);
  assert.deepEqual(sums.map(([n]) => n).sort(), has.filter((n) => n !== 'SHA256SUMS').sort());
  for (const [n, sum] of sums) assert.equal(sha256(readFileSync(join(box, n))), sum, n);
  for (const n of ['START_HERE.md', 'LICENSE', 'SOURCES.md', 'Craft/spaceplane.glb', 'Craft/spaceplane-clay.glb', 'Craft/spaceplane-clay.obj', 'Craft/spaceplane-hull.obj', 'Craft/rig.json', 'Craft/measures.json', 'Flight/core/orbit_core.cpp', 'Flight/prove.cpp', 'Flight/first-flight.cpp',
    'Unreal/Plugins/Spaceplane/Spaceplane.uplugin', 'Unreal/Plugins/Spaceplane/Shapes/craft.glb', 'Unreal/Plugins/Spaceplane/Content/Python/make_craft.py', 'Proof/fly.cpp', 'Boom/README.md', 'Airport/README.md', 'Airport/kdfw.glb', 'Airport/kdfw-lights.csv', 'Ideas/1-a-fighters-hands.md']) assert.ok(has.includes(n), `${n} is missing`);
  assert.equal(has.filter((n) => /^Ideas\/\d/.test(n)).length, 10);
  assert.equal(has.filter((n) => /^Proof\/flights\/.*csv$/.test(n)).length, 7);
  tidy(box);
  const words = has.filter((n) => /\.(md|h|cpp|cs|csv|json|uplugin|py|inc)$/.test(n)).map((n) => [n, read(n)]);
  for (const [n, w] of words) assert.doesNotMatch(w, /\b(TODO|FIXME|XXX|lorem)\b|@[A-Z][A-Z_]+@/, n);
  t.diagnostic(`${has.length} files`);
});

test('its pages name nothing that is not there', { skip }, (t) => {
  let n = 0;
  // the finest craft's own page and pictures are left out of the quick package this test has made
  const left = /^Craft\/(README\.md|pictures|paint\/lod)|^Plugins\/Spaceplane\/Paint|^Plugins\/$/;
  const csv = readdirSync(join(box, 'Proof', 'flights'));
  for (const page of every(box).filter((f) => f.endsWith('.md'))) {
    const dir = relative(box, dirname(page)), text = readFileSync(page, 'utf8').replace(/\*\*In the source\.\*\*[\s\S]*/, '');
    for (const [, name] of [...text.matchAll(/`([\w][\w./-]*)`/g), ...text.matchAll(/\]\(([\w./-]+)\)/g)]) {
      const inside = /^(Craft|Flight|Unreal|Ideas|Proof|Boom|Airport|Plugins|Source|Content|Private|Public|core|flights)\//.test(name) || /\.(md|csv|glb|obj|json|h|cpp|py|cs)$/.test(name);
      if (!inside || left.test(name) || (name === 'README.md' && dir === '') || name === 'CoreGlobals.h') continue;   // the last is the engine's own
      const plugin = 'Unreal/Plugins/Spaceplane', tries = [join(dir, name), name, join('Unreal', name), join(plugin, name), join(plugin, 'Source/Spaceplane', name), join(plugin, 'Source/Spaceplane/Private', name), join(plugin, 'Source/Spaceplane/Public', name), join('Flight/core', name), join('Flight', name), join('Boom', name)];
      const idea = /^Ideas\/\d$/.test(name) && readdirSync(join(box, 'Ideas')).some((f) => f.startsWith(`${name.slice(6)}-`));
      if (/^web\/src\//.test(name) || csv.includes(name)) continue;   // the first is said there to be the page's, and not here
      assert.ok(idea || tries.some((p) => existsSync(join(box, p))), `${relative(box, page)} names ${name}`);
      ++n;
    }
  }
  assert.ok(n > 60, `${n} names ask nothing`);
  t.diagnostic(`${n} names, every one there`);
});

test('the core builds with a compiler and nothing else, by the lines its pages give, and proves itself; and the flights are flown again', { skip }, async (t) => {
  const lines = (page) => [...read(page).matchAll(/^ {4}(g\+\+ .*?)(?: {3,}\(.*\))?$/gm)].map((m) => m[1]);
  const flight = lines('Flight/README.md'), proof = lines('Proof/README.md');
  assert.equal(flight.length, 2); assert.equal(proof.length, 1);
  // and, as another compiler or library would make it, by an arithmetic that is not the one it was tested with: other bits, and the numbers a person reads
  const careless = "g++ -O1 -ffast-math -mfma -std=c++17 -Icore prove.cpp core/*.cpp -o careless && ./careless";
  const [prove, first, fly, other] = await Promise.all([...flight.map((l) => run('sh', ['-c', l], join(box, 'Flight'))), run('sh', ['-c', proof[0]], join(box, 'Proof')), run('sh', ['-c', careless], join(box, 'Flight'))]);
  assert.equal(prove.code, 0, prove.out);
  assert.match(prove.out, /the same to the last bit/);   // on the machine that made it
  assert.equal(other.code, 0, other.out);
  assert.match(other.out, /other bits\. By the numbers:[\s\S]*the same flight, by another arithmetic/);
  assert.match(prove.out, new RegExp(JSON.parse(read('MADE_FROM.json')).core.hash));
  assert.equal(first.code, 0, first.out);
  assert.match(first.out, /saved [1-9]\d* times.*still flying/);
  assert.equal(fly.code, 0, fly.out);
  assert.equal(fly.out.trim().split('\n').filter((l) => /: the same, to the last bit$/.test(l)).length, 7, fly.out);
  // no name of a header is taken from outside: what it includes is its own, or the standard library's
  const own = new Set(readdirSync(join(box, 'Flight', 'core')));
  for (const f of own) for (const [, q, name] of read('Flight', 'core', f).matchAll(/^\s*#\s*include\s*(["<])([^">]+)[">]/gm)) assert.ok(q === '"' ? own.has(name) : /^[a-z0-9_]+$/.test(name), `${f} includes ${name}`);
  t.diagnostic(first.out.trim().split('\n').pop());
});

test('a flight that is not the recorded one is said to be none, and where; one that is off by a hair is let pass', { skip }, async (t) => {
  const fly = join(box, 'Proof', 'fly'), loop = read('Proof/flights/loop.csv').split('\n'), bent = join(empty, 'bent');
  mkdirSync(bent, { recursive: true });
  const other = async (name, change) => { const rows = loop.map((l, i) => (i < 4 || !l ? l : change(l.split(',')).join(','))); writeFileSync(join(bent, `${name}.csv`), rows.join('\n')); return run(fly, [join(bent, `${name}.csv`)], bent); };
  const weak = await other('weak', (c) => { if (Number(c[0]) >= 8 && Number(c[0]) < 9) c[1] = '0'; return c; });   // let go for a second on the way up. (Eased to six tenths it would be the same loop: the stick is heavy there, and more of it gives no more)
  assert.equal(weak.code, 1, weak.out);
  assert.match(weak.out, /NOT NEAR ENOUGH/); assert.match(weak.out, /recorded at .* s:/);
  const hair = await other('hair', (c) => { if (c[0] === '5.00') c[2] = '0.001'; return c; });
  assert.equal(hair.code, 0, hair.out);
  assert.match(hair.out, /near enough, by other arithmetic/);
  writeFileSync(join(bent, 'torn.csv'), loop.map((l, i) => (i === 700 ? l.slice(0, 40) : l)).join('\n'));
  const torn = await run(fly, [join(bent, 'torn.csv')], bent);
  assert.equal(torn.code, 1); assert.match(torn.out, /CANNOT BE READ: line 701 is broken/);
  // through Windows and back
  writeFileSync(join(bent, 'dos.csv'), loop.join('\r\n'));
  assert.match((await run(fly, [join(bent, 'dos.csv')], bent)).out, /the same, to the last bit/);
  t.diagnostic(weak.out.split('\n').slice(0, 2).join(' '));
});

test('the plugin in it is whole: every file of it compiles against the stand-ins for the engine, with nothing from outside', { skip }, async (t) => {
  const module = join(box, 'Unreal', 'Plugins', 'Spaceplane', 'Source', 'Spaceplane'), gen = join(empty, 'gen'), mock = join(unreal, 'mock');
  execFileSync(process.execPath, [join(mock, 'uht.mjs'), module, gen], { stdio: 'pipe' });
  const files = every(module).filter((f) => f.endsWith('.cpp')), core = join(box, 'Unreal', 'Plugins', 'Spaceplane', 'Source', 'ThirdParty', 'OrbitCore'), queue = [...files], bad = [];
  assert.equal(readdirSync(join(module, 'Private', 'Core')).filter((n) => n.endsWith('.cpp')).length, readdirSync(core).filter((n) => n.endsWith('.cpp')).length);
  await Promise.all(Array.from({ length: 4 }, async () => { for (let f; (f = queue.pop());) { const r = await run('g++', ['-std=c++20', '-fsyntax-only', '-Wall', '-Wextra', '-Wshadow', '-Werror=shadow', '-Wno-unused-parameter', '-fno-exceptions', '-fno-rtti', '-DSPACEPLANE_API=', ...[mock, join(mock, 'Engine'), gen, join(module, 'Public'), join(module, 'Private'), core].map((d) => `-I${d}`), f], module); if (r.code || /warning:/.test(r.out)) bad.push(`${relative(module, f)}: ${r.out.slice(0, 400)}`); } }));
  assert.deepEqual(bad, []);
  for (const n of readdirSync(core)) assert.equal(sha256(readFileSync(join(core, n))), sha256(readFileSync(join(box, 'Flight', 'core', n))), `${n} is not the core that proves itself`);
  // the plugin's own files, which are not to be written over, are nobody else's names; and the module asks for what it uses
  assert.doesNotMatch(read('Unreal/Plugins/Spaceplane/Source/Spaceplane/Private/Core/CoreSource.h'), /RunwayToRing/);
  t.diagnostic(`${files.length} files`);
});

test('the shapes are read back: the craft, its paint, its clay, its hull, and the one the plugin draws', { skip }, (t) => {
  const glb = (f) => { const b = readFileSync(join(box, f)); assert.equal(b.readUInt32LE(0), 0x46546c67, f); assert.equal(b.readUInt32LE(8), b.length, f); return JSON.parse(b.toString('utf8', 20, 20 + b.readUInt32LE(12))); };
  const count = (d) => d.meshes.reduce((s, m) => s + m.primitives.reduce((k, p) => k + d.accessors[p.indices].count / 3, 0), 0);
  const craft = glb('Craft/spaceplane.glb'), plugin = glb('Unreal/Plugins/Spaceplane/Shapes/craft.glb'), clay = glb('Craft/spaceplane-clay.glb'), rig = JSON.parse(read('Craft/rig.json')), measures = JSON.parse(read('Craft/measures.json'));
  assert.equal(craft.nodes.filter((n) => n.mesh !== undefined || n.children).length >= 40, true);
  assert.deepEqual(rig.parts.map((p) => p.name).sort(), craft.nodes.map((n) => n.name).sort());
  assert.deepEqual(plugin.nodes.map((n) => n.name).sort(), craft.nodes.filter((n) => n.mesh !== undefined).map((n) => n.name).sort());
  assert.equal(count(plugin), count(craft));
  assert.ok(craft.images.length >= 6);
  for (const i of craft.images) { const p = decode(readFileSync(join(box, 'Craft', i.uri))); assert.ok([p.width, p.height].every((n) => n >= 512 && Math.log2(n) % 1 === 0), `${i.uri} is ${p.width} by ${p.height}: an engine makes no smaller ones of such a picture, and may not press it`); }
  const obj = read('Craft/spaceplane-clay.obj').split('\n'), v = obj.filter((l) => l.startsWith('v ')).map((l) => l.split(/\s+/).slice(1, 4).map(Number));
  assert.equal(obj.filter((l) => l.startsWith('f ')).length, count(clay));
  const span = (k) => Math.max(...v.map((p) => p[k])) - Math.min(...v.map((p) => p[k]));
  assert.ok(Math.abs(span(0) - 34.3) < 1.2 && span(2) > 17.5 && span(2) < 18.6, `the clay is ${span(0).toFixed(2)} by ${span(2).toFixed(2)} m`);
  assert.ok(read('Craft/spaceplane-hull.obj').match(/^o UCX_/gm).length >= 8);
  assert.ok(JSON.stringify(measures).length > 500);
  // the materials of the plugin's own file are those that the plugin and the editor's script know
  const code = read('Unreal/Plugins/Spaceplane/Source/Spaceplane/Private/SpaceplaneShapes.cpp'), script = read('Unreal/Plugins/Spaceplane/Content/Python/make_craft.py');
  for (const m of plugin.materials) assert.ok(m.name.startsWith('glow_') || ['skin', 'works', 'glass', 'screens'].includes(m.name), m.name);
  for (const kind of ['skin', 'works', 'glow', 'glass', 'screens', 'plume']) assert.match(script, new RegExp(`(painted|material)\\('${kind}'`), `the script makes no ${kind}`);
  const wanted = [...(code + read('Unreal/Plugins/Spaceplane/Source/Spaceplane/Private/Spaceplane.cpp')).matchAll(/Set(?:Scalar|Vector)ParameterValue\((?:FName\()?TEXT\("(\w+)"\)/g)].map((m) => m[1]).filter((n) => n !== 'Color');
  assert.ok(wanted.length >= 5, wanted.join());
  for (const name of new Set(wanted)) assert.match(script, new RegExp(`'${name}'`), `the plugin sets ${name}, and no material of the script's has it`);
  for (const [, name] of /PICTURES = \[(.*?)\]/s.exec(script)[1].matchAll(/'([\w-]+)'/g)) assert.ok(existsSync(join(box, 'Craft', 'paint', `${name}.png`)), `${name}.png, which the script asks for`);
  execFileSync('python3', ['-I', '-c', `import ast,sys; ast.parse(open(sys.argv[1]).read())`, join(box, 'Unreal/Plugins/Spaceplane/Content/Python/make_craft.py')]);
  t.diagnostic(`${count(craft)} triangles, ${craft.images.length} pictures of ${decode(readFileSync(join(box, 'Craft', craft.images[0].uri))).width} texels`);
});

test('the ideas say what the craft does: their numbers stand in the source, and a page of another day is refused', { skip }, (t) => {
  let n = 0;
  for (const f of readdirSync(join(box, 'Ideas')).filter((x) => /^\d.*md$/.test(x))) n += heldToSource(read('Ideas', f), f);
  assert.ok(n > 90, `${n} pieces`);
  const hands = read('Ideas/1-a-fighters-hands.md');
  assert.throws(() => heldToSource(hands.replace('NUDGE = 8 * D2R', 'NUDGE = 9 * D2R'), 'hands'), /says that core\/tv.cpp has "NUDGE = 9/);
  assert.throws(() => heldToSource('no such line', 'x'), /does not say where/);
  assert.throws(() => fill('a @HASH@ b @OTHER@', { HASH: 1 }), /nothing was put in @OTHER@/);
  assert.throws(() => fill('a', { HASH: 1 }), /no place for HASH/);
  const stray = join(empty, 'stray');
  mkdirSync(stray, { recursive: true });
  writeFileSync(join(stray, 'a.md'), 'see /home/somebody/x');
  assert.throws(() => tidy(stray), /has "\/home\/" in it/);
  t.diagnostic(`${n} pieces of the source, every one there`);
});

test('the airport lies where its page says, and its runway goes the way the craft is set down on it', { skip }, (t) => {
  const page = read('Airport/README.md'), layout = JSON.parse(read('Airport/kdfw-layout.json')), b = readFileSync(join(box, 'Airport', 'kdfw.glb')), d = JSON.parse(b.toString('utf8', 20, 20 + b.readUInt32LE(12)));
  const [, lat, lon, heading] = /`Spaceplane\.Fly (\S+) (\S+) (\S+) 0 0`/.exec(page).map(Number);
  // the core's own idea of where a flight begins, which is on its 17C
  const at = /START_LAT = ([\d.-]+)[^;]*, *START_LON = ([\d.-]+)|oc_reset\(([\d.-]+), ([\d.-]+), ([\d.-]+)\)/.exec(read('Flight/prove.cpp'));
  assert.deepEqual([lat, lon, heading], [at[3], at[4], at[5]].map(Number));
  const rw = layout.runways.find((r) => r.ids.some((i) => /17C/.test(i)));
  assert.ok(rw, layout.runways.map((r) => r.ids.join('/')).join());
  // the pavement of 17C under the origin, and under a point two kilometres on along the heading: the surface as the model has it, x east and z south
  const buffer = b.subarray(28 + b.readUInt32LE(12)), tris = (name) => { const p = d.meshes[d.nodes.find((n) => n.name === name).mesh].primitives[0], a = d.accessors[p.attributes.POSITION], v = d.bufferViews[a.bufferView], o = (v.byteOffset ?? 0) + (a.byteOffset ?? 0); const at = (i) => [0, 1, 2].map((k) => buffer.readFloatLE(o + 12 * i + 4 * k)); assert.equal(p.indices, undefined); return Array.from({ length: a.count / 3 }, (_, i) => [at(3 * i), at(3 * i + 1), at(3 * i + 2)]); };
  const paved = tris('asphalt'), on = (x, z) => paved.some(([p, q, r]) => { const s = (u, v) => (v[0] - u[0]) * (z - u[2]) - (v[2] - u[2]) * (x - u[0]), k = [s(p, q), s(q, r), s(r, p)]; return k.every((n) => n >= -1e-3) || k.every((n) => n <= 1e-3); });
  const h = (heading * Math.PI) / 180;
  for (const far of [5, 500, 1000, 2000, 3000]) assert.ok(on(far * Math.sin(h), -far * Math.cos(h)), `${far} m along the way the craft faces there is no runway`);
  assert.ok(!on(200 * Math.cos(h), 200 * Math.sin(h)) && !on(-500 * Math.sin(h), 500 * Math.cos(h)), 'beside it and behind it there is some');
  const lamps = read('Airport/kdfw-lights.csv').trim().split('\n').length - 1;
  assert.match(page, new RegExp(`its ${layout.runways.length} runways with their paint and their ${lamps.toLocaleString('en')} lights`));
  assert.match(page, new RegExp(`its ${d.nodes.filter((n) => n.name.startsWith('terminal_')).length} terminals and ${new Set(d.nodes.filter((n) => n.name.startsWith('tower_')).map((n) => n.name.split('_')[1])).size} towers`));
  t.diagnostic(`${d.nodes.length} meshes, ${lamps} lights`);
});

// What a WAV says of itself, and its samples from -1 to 1, one array to a channel.
function wave(b, name) {
  assert.equal(b.toString('latin1', 0, 4) + b.toString('latin1', 8, 16), 'RIFFWAVEfmt ', name);
  assert.equal(b.readUInt32LE(4), b.length - 8, name);
  const channels = b.readUInt16LE(22), rate = b.readUInt32LE(24), bytes = b.readUInt16LE(34) / 8, n = b.readUInt32LE(40) / bytes / channels;
  return { rate, bits: 8 * bytes, x: Array.from({ length: channels }, (_, c) => Float64Array.from({ length: n }, (_, i) => b.readIntLE(44 + bytes * (i * channels + c), bytes) / 2 ** (8 * bytes - 1))) };
}
const first = (x, over) => x.findIndex((v) => Math.abs(v) > over);
// Cut off at the top: more than eight samples one after another at the very limit, a sixth of a millisecond. A wave that only comes up to it is there for one or two; a roll
// brought to a finer rate stood 0.2 % over for three, which nobody hears; 30 Hz a thousandth too loud is flat for twenty.
const flat = (x) => { let most = 0, run = 0; for (const v of x) { run = Math.abs(v) > 1 - 3e-7 ? run + 1 : 0; most = Math.max(most, run); } return most > 8; };

test('the boom is in it as things that can be played, and its page says of them what they are; or its place is kept, and says so', { skip }, async (t) => {
  const has = existsSync(join(box, 'Boom', 'sounds', 'sounds.json')), page = read('Boom/README.md');
  assert.equal(has, existsSync(join(unreal, 'tools', 'boom-export.mjs')));
  assert.match(read('START_HERE.md'), has ? /its sounds as files, its curves as tables/ : /the show itself is still being made/);
  if (!has) { assert.match(page, /This folder's place is kept/); }
  else {
    const s = JSON.parse(read('Boom/sounds/sounds.json')), line = JSON.parse(read('Boom/curves/timeline.json'));
    for (const f of s.files) {
      const w = wave(readFileSync(join(box, 'Boom', 'sounds', f.file)), f.file), bang = f.bang_at_s ?? f.bangs_at_s?.[0], top = Math.max(...w.x.map((x) => x.reduce((m, v) => Math.max(m, Math.abs(v)), 0)));
      assert.deepEqual([w.rate, w.bits, w.x.length], [s.rate, s.bits, f.channels], f.file);
      assert.ok(Math.abs(w.x[0].length / w.rate - f.seconds) < 0.002, `${f.file} is ${w.x[0].length / w.rate} s long`);
      assert.ok(top > 0.05 && !w.x.some(flat), `${f.file} is silent, or cut off at the top: ${top}`);
      // its bang is where it is said to be: before it next to nothing, and at it at once a good deal
      if (bang !== undefined) assert.ok(Math.abs(first(w.x[0], 0.25 * top) / w.rate - bang) < 0.006, `${f.file}: the bang is said to be at ${bang} s, and is at ${first(w.x[0], 0.25 * top) / w.rate}`);
      assert.ok(page.includes(`\`sounds/${f.file}\``), f.file);
    }
    for (const n of readdirSync(join(box, 'Boom', 'curves')).filter((x) => x.endsWith('.csv'))) {
      const [head, ...rows] = read('Boom/curves', n).trim().split('\n').map((l) => l.split(','));
      assert.ok(rows.length > 5 && rows.every((r) => r.length === head.length && r.every((v) => v !== '' && Number.isFinite(Number(v)))), n);
      assert.ok(rows.every((r, i) => !i || Number(r[0]) >= Number(rows[i - 1][0])), `${n} goes back`);
      assert.ok(page.includes(`\`curves/${n}\``), n);
    }
    for (const [, n] of JSON.stringify(line).matchAll(/([\w-]+\.csv)/g)) if (n !== 'ground.csv') assert.ok(existsSync(join(box, 'Boom', 'curves', n)), `the timeline names ${n}`);
    // what the tool asks of the core is what the core says by itself, in the tables beside: the air by height, and the ground under a craft
    const table = (n) => read(n).trim().split('\n').filter((l) => !l.startsWith('#')).slice(1).map((l) => l.split(',').map(Number)), near = (a, b, by, what) => assert.ok(Math.abs(a - b) <= by * Math.abs(b), `${what}: ${a}, and the core has ${b}`);
    const air = new Map(table('Boom/curves/air.csv').map(([h, sound, kelvin]) => [h, [sound, kelvin]])), ground = new Map(table('Boom/curves/ground.csv').map(([h, mach, dp, dur, later]) => [`${h} ${mach}`, [dp, dur, later]]));
    let same = 0;
    for (const [km, kelvin, , sound] of table('Boom/sound.csv')) if (air.has(1000 * km)) { near(air.get(1000 * km)[0], sound, 0.0005, `the speed of sound at ${km} km`); near(air.get(1000 * km)[1], kelvin, 0.001, `the air at ${km} km`); ++same; }
    assert.ok(same >= 12, `${same} heights to compare`);
    let under = 0;
    for (const [km, mach, dp, dur] of table('Boom/on-the-ground.csv')) { const w = ground.get(`${1000 * km} ${mach}`); if (w && dp > 0) { near(w[0], dp, 0.02, `the boom from ${km} km at Mach ${mach}`); near(w[1], dur, 0.02, `its length from ${km} km at Mach ${mach}`); ++under; } }
    assert.ok(under >= 6, `${under} booms to compare`);
    for (const e of line.events) assert.ok(page.includes(`| ${e.at_s} | ${e.what} |`), e.what);
    t.diagnostic(`${s.files.length} sounds, ${line.events.length} moments; ${same} heights and ${under} booms as the core has them`);
  }
  const hum = (k) => Float64Array.from({ length: 4800 }, (_, i) => Math.max(-1, Math.min(1, k * Math.sin((2 * Math.PI * 30 * i) / 48000))));
  assert.deepEqual([flat(hum(1)), flat(hum(1.001))], [false, true]);
  // and whatever tool it comes from, a show that names what it does not bring is refused, and so is a film that is none
  const made = join(empty, 'show'), say = (n, data) => { mkdirSync(dirname(join(made, n)), { recursive: true }); writeFileSync(join(made, n), data); };
  say('curves/timeline.json', JSON.stringify({ before: { cloud_from_mach: 0.9 }, events: [{ at_s: 0, what: 'a | b', sound: 'bang' }] }));
  say('curves/one.csv', 'since_s,light\n0,1\n');
  say('sounds/sounds.json', JSON.stringify({ files: [{ file: 'one-shots/bang.wav', what: 'a bang', seconds: 1, bang_at_s: 0.012, play_at: 1.3 }] }));
  await assert.rejects(theShow(join(empty, 'laid-0'), { boom: made }), /names one-shots\/bang\.wav, which is not there/);
  say('sounds/one-shots/bang.wav', 'x');
  await assert.rejects(theShow(join(empty, 'laid-1'), { boom: made, film: made }), /there is no film/);
  assert.match(await theShow(join(empty, 'laid-2'), { boom: made }), /^its 1 sounds and 1 curves, without what the ground hears, no film/);
  const small = readFileSync(join(empty, 'laid-2', 'README.md'), 'utf8');
  assert.match(small, /\| 0 \| a \\\| b \| bang \|/); assert.match(small, /from Mach 0\.9 /); assert.match(small, /\| `sounds\/one-shots\/bang\.wav` \| a bang \| 1 s \| 12 ms \| 1\.3 \|/); assert.match(small, /\| `curves\/one\.csv` \| `since_s`: `light` \|/);
  await assert.rejects(theShow(join(empty, 'laid-3'), { boom: join(empty, 'nothing') }), /there is no sounds in/);
});
