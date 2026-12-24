// The craft as it is given away (tools/craft): its files against the page they are made from. That every part moves as the page
// moves it, from the file's own data; that its form is the page's, and nothing came apart where it was cut finer; that laid flat no
// part of it lies on another; that the collision hull holds it; that its numbers are the core's; and that the paint is on it. MIT.

import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test, { before } from 'node:test';
import { fileURLToPath } from 'node:url';
import { playwright } from '../tools/craft/browser.mjs';
import * as C from '../tools/craft/craft.mjs';
import { makeCraft, sources } from '../tools/craft/make.mjs';
import { decode } from '../tools/craft/png.mjs';
import { localsBy, poseBy } from '../tools/craft/rig.mjs';

const orbit = join(fileURLToPath(import.meta.url), '..', '..', '..'), from = await sources();
const skip = from ? false : 'three.js is not installed: npm ci in flight/web';
let L = null, file = null, page = null;   // the lowest level cut finer, its file read back, and the page's own craft
before(() => { if (from) { page = from.P.buildCraft(0); L = C.level(from.P, from.S, { ...C.LEVELS[2], fine: true }); file = read(C.craftGlb(L, from.S, C.LEVELS[2]).bytes); } });

/** A .glb with nothing taken on trust: its nodes, each with its corners and its corners' uvs, normals and tangents, primitive by primitive. */
function read(b) {
  assert.equal(b.readUInt32LE(0), 0x46546c67); assert.equal(b.readUInt32LE(4), 2); assert.equal(b.readUInt32LE(8), b.length);
  const n = b.readUInt32LE(12), d = JSON.parse(b.toString('utf8', 20, 20 + n)), bin = b.subarray(28 + n), size = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
  assert.equal(d.buffers[0].byteLength <= bin.length, true);
  const get = (i) => {
    const a = d.accessors[i], v = d.bufferViews[a.bufferView], k = size[a.type], T = { 5126: Float32Array, 5125: Uint32Array, 5123: Uint16Array }[a.componentType];
    assert.equal(a.count * k * T.BYTES_PER_ELEMENT <= v.byteLength && v.byteOffset % T.BYTES_PER_ELEMENT === 0, true, `accessor ${i}`);
    return new T(bin.buffer.slice(bin.byteOffset + v.byteOffset, bin.byteOffset + v.byteOffset + a.count * k * T.BYTES_PER_ELEMENT));
  };
  const parent = {}, nodes = d.nodes.map((o) => ({ ...o, faces: (o.mesh === undefined ? [] : d.meshes[o.mesh].primitives).map((p) => ({ material: d.materials[p.material].name, index: get(p.indices), position: get(p.attributes.POSITION), normal: get(p.attributes.NORMAL), uv: p.attributes.TEXCOORD_0 === undefined ? null : get(p.attributes.TEXCOORD_0), tangent: p.attributes.TANGENT === undefined ? null : get(p.attributes.TANGENT) })) }));
  d.nodes.forEach((o) => (o.children ?? []).forEach((c) => { parent[d.nodes[c].name] = o.name; }));
  return { d, nodes, parts: nodes.map((o) => ({ name: o.name, parent: parent[o.name] ?? null, pivot: o.extras.hinge, moves: o.extras.moves ?? [] })) };
}
const dice = (seed) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
function anyState(r) {
  const w = (n, a, b) => Array.from({ length: n }, () => a + (b - a) * r());
  return { ...from.S.REST, gear: r(), compress: w(3, 0, 0.12), spin: w(3, 0, 6), steer: w(1, -1, 1)[0], elevon: w(4, -0.6, 0.6), rudder: w(2, -0.5, 0.5), swivel: 1.57 * r(), gimbalPitch: 0.3 * (r() - 0.5), gimbalYaw: 0.3 * (r() - 0.5), gimbalRoll: 0.3 * (r() - 0.5), jet: r(), probe: r(), stick: w(2, -1, 1), lever: r() };
}

test('every part moves as the page moves it, by what the file itself says', { skip }, (t) => {
  const r = dice(11), worst = {};
  assert.deepEqual(file.parts.map((p) => p.name).sort(), [...from.S.BONES].sort());
  for (let i = 0; i < 300; ++i) {
    const s = i < 2 ? { ...from.S.REST, gear: i } : anyState(r), theirs = from.S.pose(s), ours = poseBy(file.parts, s);
    from.S.BONES.forEach((n, k) => theirs[k].forEach((v, j) => { worst[n] = Math.max(worst[n] ?? 0, Math.abs(v - ours[n][j])); }));
  }
  const most = Math.max(...Object.values(worst));
  t.diagnostic(`43 parts in 300 states, at worst ${most.toExponential(1)} m from the page's`);
  assert.ok(most < 1e-12, `${JSON.stringify(worst)}`);
  // and a node stands where it is said to, at rest: its own matrix down from its parents
  const rest = localsBy(file.parts, from.S.REST);
  for (const o of file.nodes) for (const [k, i] of [[0, 3], [1, 7], [2, 11]]) assert.ok(Math.abs((o.translation ?? [0, 0, 0])[k] - rest[o.name][i]) < 1e-6, `${o.name} stands elsewhere`);
});

test('its form is the page\'s: every corner of the page\'s is there, every new one is on the page\'s surface, and nothing came apart', { skip }, (t) => {
  const { craft } = L, was = page.craft, on = (f, i) => Math.abs(f(craft.pos[3 * i], craft.pos[3 * i + 2]) - craft.pos[3 * i + 1]);
  for (let i = 0; i < 3 * was.corners; ++i) assert.equal(craft.pos[i], was.pos[i]);
  let off = 0;
  for (let i = was.corners; i < craft.corners; ++i) off = Math.max(off, Math.min(on(from.S.topY, i), on(from.S.lowY, i)));
  assert.ok(craft.corners > 2 * was.corners && off < 1e-9, `${craft.corners} corners, ${off} m off the surface`);
  // no edge has a triangle on one side only that did not have so before
  const edges = (s) => {
    const at = (i) => `${s.bone[i]}|${[0, 1, 2].map((k) => Math.round(s.pos[3 * i + k] * 1e5)).join()}`, n = new Map();
    for (let t = 0; t < s.idx.length; t += 3) for (let j = 0; j < 3; ++j) { const k = [at(s.idx[t + j]), at(s.idx[t + ((j + 1) % 3)])].sort().join('/'); n.set(k, (n.get(k) ?? 0) + 1); }
    return n;
  };
  const before = edges(was), bare = [...edges(craft)].filter(([k, n]) => n === 1 && before.get(k) !== 1).length;
  // and it is smooth where the page's grid was not, at the canopy's foot and where the strake begins: no face of the skin stands more than 6 mm off the true surface but
  // a few of some centimetres at the fins' roots and the elevons' corners, where the surface has a corner of its own. (These were a sawtooth in the clay once, and every test had passed.)
  const strays = (s) => {
    let n = 0, most = 0;
    for (let t = 0; t < s.idx.length; t += 3) {
      const c = [0, 1, 2].map((j) => s.idx[t + j]), P = c.map((i) => [0, 1, 2].map((k) => s.pos[3 * i + k]));
      if (!c.every((i) => s.nor[3 * i + 1] > 0.05 && Math.abs(from.S.topY(s.pos[3 * i], s.pos[3 * i + 2]) - s.pos[3 * i + 1]) < 2e-4)) continue;
      const u = [0, 1, 2].map((k) => P[1][k] - P[0][k]), v = [0, 1, 2].map((k) => P[2][k] - P[0][k]), plan = Math.abs(u[2] * v[0] - u[0] * v[2]), long = Math.max(...[u, v, u.map((x, k) => x - v[k])].map((d) => Math.hypot(d[0], d[2])));
      if (plan < 0.03 * long * long) continue;   // a sliver over the plan
      const m = [0, 1, 2].map((k) => (P[0][k] + P[1][k] + P[2][k]) / 3), d = 1e-3, sx = (from.S.topY(m[0] + d, m[2]) - from.S.topY(m[0] - d, m[2])) / (2 * d), sz = (from.S.topY(m[0], m[2] + d) - from.S.topY(m[0], m[2] - d)) / (2 * d);
      const off = Math.abs(from.S.topY(m[0], m[2]) - m[1]) / Math.hypot(1, sx, sz);   // square to the surface, not straight up
      most = Math.max(most, off);
      if (off > 0.006) ++n;
    }
    return { n, most };
  };
  const rough = strays(was), fine = strays(craft);
  t.diagnostic(`faces of the skin more than 6 mm off the true surface: ${rough.n} of the page's, by up to ${(1000 * rough.most).toFixed(0)} mm; ${fine.n} of these, by up to ${(1000 * fine.most).toFixed(1)} mm`);
  assert.ok(rough.n > 500 && fine.n <= 12 && fine.most < 0.02, `${fine.n} faces stand off the surface, by up to ${(1000 * fine.most).toFixed(1)} mm`);
  t.diagnostic(`${was.idx.length / 3} triangles cut into ${craft.idx.length / 3}, no new corner ${off.toExponential(0)} m off, ${bare} new bare edges`);
  assert.equal(bare, 0, `the skin has come apart at ${bare} edges`);
});

test('the file has all of it, facing outward, each part about its hinge', { skip }, () => {
  let count = 0, inward = 0;
  const { craft, glass } = L, have = new Set(), key = (p) => p.map((v) => Math.round(v * 1e3)).join();
  for (const o of file.nodes) for (const f of o.faces) {
    count += f.index.length / 3;
    const h = o.extras.hinge, at = (i) => [0, 1, 2].map((k) => f.position[3 * i + k]);
    if (f.material !== 'glass') for (let i = 0; i < f.position.length / 3; ++i) have.add(`${o.name}|${key(at(i).map((v, q) => v + h[q]))}`);
    for (let t = 0; t < f.index.length; t += 3) {
      const [a, b, c] = [0, 1, 2].map((j) => at(f.index[t + j])), u = b.map((v, k) => v - a[k]), v = c.map((x, k) => x - a[k]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      const m = [0, 1, 2].map((k) => [0, 1, 2].reduce((s, j) => s + f.normal[3 * f.index[t + j] + k], 0));
      if (n[0] * m[0] + n[1] * m[1] + n[2] * m[2] < 0) ++inward;
    }
    if (f.tangent) for (let i = 0; i < f.position.length / 3; ++i) {
      const n = [0, 1, 2].map((k) => f.normal[3 * i + k]), q = [0, 1, 2].map((k) => f.tangent[4 * i + k]);
      assert.ok(Math.abs(Math.hypot(...q) - 1) < 1e-4 && Math.abs(n[0] * q[0] + n[1] * q[1] + n[2] * q[2]) < 0.02 && f.tangent[4 * i + 3] === 1, `${o.name}: a tangent is wrong`);
    }
  }
  assert.equal(count, (craft.idx.length + glass.idx.length) / 3);
  assert.equal(inward, 0, `${inward} triangles face inward`);
  let lost = 0;   // each corner of the craft, to a millimetre, either side of where the rounding falls
  for (let i = 0; i < craft.corners; ++i) { let got = false; for (let q = 0; q < 8 && !got; ++q) got = have.has(`${from.S.BONES[craft.bone[i]]}|${key([0, 1, 2].map((k) => craft.pos[3 * i + k] + ((q >> k) & 1 ? 1e-5 : -1e-5)))}`); if (!got) ++lost; }
  assert.equal(lost, 0, `${lost} of ${craft.corners} corners are not in the file`);
});

test('laid flat, no part lies on another and none is mirrored', { skip }, (t) => {
  const { atlas, craft } = L, size = 2048, seen = { skin: new Uint8Array(size * size), works: new Uint8Array(size * size) };
  let over = 0, covered = 0, mirrored = 0;
  const scale = { skin: [], works: [] };
  for (let q = 0; q < atlas.idx.length; q += 3) {
    const s = L.sheet(q / 3), [a, b, c] = [0, 1, 2].map((j) => { const i = atlas.idx[q + j]; return [atlas.uv[2 * i] * size, atlas.uv[2 * i + 1] * size]; });
    for (const p of [a, b, c]) assert.ok(p[0] >= 0 && p[0] <= size && p[1] >= 0 && p[1] <= size, 'a corner off the sheet');
    const area = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);   // rows go down: facing us, the turn is the other way
    if (area > 1e-6) ++mirrored;
    const p = [0, 1, 2].map((j) => { const i = craft.idx[q + j]; return [craft.pos[3 * i], craft.pos[3 * i + 1], craft.pos[3 * i + 2]]; }), u = p[1].map((v, k) => v - p[0][k]), v = p[2].map((x, k) => x - p[0][k]), real = Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]);
    if (real > 0.02) scale[s].push(Math.sqrt(-area / real));
    const lo = (k) => Math.floor(Math.min(a[k], b[k], c[k])), hi = (k) => Math.ceil(Math.max(a[k], b[k], c[k])), side = (e, f, x, y) => ((f[0] - e[0]) * (y - e[1]) - (f[1] - e[1]) * (x - e[0])) / (Math.hypot(f[0] - e[0], f[1] - e[1]) || 1);
    for (let y = lo(1); y < hi(1); ++y) for (let x = lo(0); x < hi(0); ++x) if (Math.max(side(a, b, x + 0.5, y + 0.5), side(b, c, x + 0.5, y + 0.5), side(c, a, x + 0.5, y + 0.5)) < -0.02) { const k = y * size + x; if (seen[s][k]) ++over; else ++covered; seen[s][k] = 1; }
  }
  for (const [s, list] of Object.entries(scale)) { list.sort((a, b) => a - b); const [lo, mid, hi] = [0.01, 0.5, 0.99].map((f) => list[Math.floor(f * (list.length - 1))]); t.diagnostic(`${s}: ${mid.toFixed(1)} texels of ${size} to a metre, ${lo.toFixed(1)} to ${hi.toFixed(1)} but for one in a hundred either way`); assert.ok(lo > 0.55 * mid && hi < 1.6 * mid, `${s} is stretched`); }
  assert.equal(mirrored, 0);
  assert.ok(covered > 1e6 && over < 1e-4 * covered, `${over} of ${covered} texels have two parts on them`);
});

test('the hull holds the craft, in pieces an engine takes, and the measures are the core\'s and the page\'s', { skip }, (t) => {
  const H = C.hull(from.P, L, from.S), out = C.outside(H), m = C.measures(from.S, from.core, L, H);
  t.diagnostic(`${H.pieces.length} pieces of ${Math.min(...H.pieces.map((p) => p.points.length))} to ${Math.max(...H.pieces.map((p) => p.points.length))} points; the craft stands out of them by ${(100 * out).toFixed(1)} cm at the most`);
  assert.ok(out < 0.15 && H.pieces.every((p) => p.points.length <= 128 && p.faces.length <= 256));
  for (const p of H.pieces) for (const [a, b, c] of p.faces) {   // convex: no point of a piece in front of one of its faces
    const [A, B, D] = [a, b, c].map((i) => p.points[i]), u = B.map((v, k) => v - A[k]), v = D.map((x, k) => x - A[k]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n);
    if (l < 0.02) continue;
    for (const q of p.points) assert.ok((q[0] - A[0]) * n[0] / l + (q[1] - A[1]) * n[1] / l + (q[2] - A[2]) * n[2] / l < 0.02, `${p.name} is not convex`);
  }
  const header = readFileSync(join(orbit, 'core', 'internal.h'), 'utf8'), says = (n) => Number(new RegExp(`\\b${n} = ([\\d.e+]+)`).exec(header)[1]);
  assert.equal(m.flown_by_the_core.mass_empty, says('M_DRY')); assert.equal(m.flown_by_the_core.wing_area, says('S_REF')); assert.equal(m.flown_by_the_core.inertia_pitch, says('IYY'));
  assert.ok(Math.abs(m.flown_by_the_core.thrust_full - 1.2 * 60000 * 9.80665) < 1e-6);
  assert.deepEqual(m.wheels.map((w) => w.touches), [[10, -3, 0], [-3, -3, -3.5], [-3, -3, 3.5]]);   // the core's contact points (internal.h, GEAR)
  assert.ok(Math.abs(m.size.length_nose_to_bells - 34.3) < 0.05 && m.size.span === 18);
});

test('the paint is on it: what is orange is orange, the belly is dark, the back white, and the pictures are the sizes they should be', { skip: skip || (playwright() ? false : 'no browser here to paint in') }, async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'craft-'));
  try {
    const made = await makeCraft(dir, { fast: true }), g = read(readFileSync(join(dir, 'spaceplane.glb'))), pic = {};
    for (const [n, size] of [['skin-colour', 2048], ['skin-normal', 2048], ['skin-shade-rough-metal', 2048], ['works-colour', 1024], ['works-normal', 1024], ['works-shade-rough-metal', 1024], ['works-glow', 1024]]) { pic[n] = decode(readFileSync(join(dir, 'paint', `${n}.png`))); assert.equal(pic[n].width, size, n); assert.equal(pic[n].height, size, n); }
    assert.ok(readFileSync(join(dir, 'paint', 'screens.png')).length > 5000, 'the displays are blank');
    // a picture's colour at the corner of a part nearest a place in the craft's frame, its normal near a way
    const colour = (part, place, way, p) => {
      const o = g.nodes.find((q) => q.name === part), h = o.extras.hinge;
      let best = null;
      for (const f of o.faces) if (f.material === 'skin') for (let i = 0; i < f.uv.length / 2; ++i) {
        if ([0, 1, 2].reduce((s, k) => s + f.normal[3 * i + k] * way[k], 0) < 0.7) continue;
        const d = Math.hypot(...[0, 1, 2].map((k) => f.position[3 * i + k] + h[k] - place[k]));
        if (!best || d < best.d) best = { d, u: f.uv[2 * i], v: f.uv[2 * i + 1] };
      }
      const x = Math.min(p.width - 1, Math.floor(best.u * p.width)), y = Math.min(p.height - 1, Math.floor(best.v * p.height));
      return [...p.bytes.subarray(3 * (y * p.width + x), 3 * (y * p.width + x) + 3)];
    };
    const tip = colour('body', from.S.finAt(0.4, 0.97, 1), [0, -0.4, 0.9], pic['skin-colour']), back = colour('body', [0, 1.98, 0.3], [0, 1, 0], pic['skin-colour']), belly = colour('body', [0, -1, 0.5], [0, -1, 0], pic['skin-colour']);
    const n = colour('body', [0, 1.98, 0.3], [0, 1, 0], pic['skin-normal']), s = colour('body', [0, 1.98, 0.3], [0, 1, 0], pic['skin-shade-rough-metal']);
    t.diagnostic(`the fin's tip ${tip}, the back ${back}, the belly ${belly}; on the back the normal ${n}, the shade, roughness and metal ${s}; made in ${made.tris[0]} triangles`);
    assert.ok(tip[0] > 200 && tip[1] > 70 && tip[1] < 160 && tip[2] < 90, `the fin's tip is ${tip}`);
    assert.ok(Math.min(...back) > 190, `the back is ${back}`);
    assert.ok(Math.max(...belly) < 110, `the belly is ${belly}`);
    assert.ok(n[2] > 230 && Math.abs(n[0] - 128) < 40 && Math.abs(n[1] - 128) < 40, `the back's normal is ${n}`);
    assert.ok(s[0] > 200 && s[1] > 60 && s[1] < 160 && s[2] < 20, `the back's shade, roughness and metal are ${s}`);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
