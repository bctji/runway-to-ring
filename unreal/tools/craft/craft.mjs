// craft.mjs — the page's spaceplane as files another program can use: its three levels of detail as binary glTF with a node for
// each moving part, about its own hinge; its bare form, in clay; its hull in convex pieces, for collisions; and its measures,
// as numbers. Everything is made from the page's own code (craft-parts.js, craft-shape.js) and the core's header, nothing is
// typed twice. In the files a metre is 1, x is forward, y up, z to the right wing, and the centre of mass is the origin. MIT.

import { readFileSync } from 'node:fs';
import { charts, layOut, pack } from './atlas.mjs';
import { refine } from './refine.mjs';
import { localsBy, poseBy, quaternion, rigOf } from './rig.mjs';

/** The levels of detail, by the page's own number for each, and the sides of their sheets of paint, texels. fine: its skin cut finer where it bends (refine.mjs). */
export const LEVELS = [
  { name: 'spaceplane', detail: 2, fine: true, paint: 'paint', sizes: { skin: 8192, works: 4096 } },
  { name: 'spaceplane-lod1', detail: 1, paint: 'paint/lod1', sizes: { skin: 4096, works: 2048 } },
  { name: 'spaceplane-lod2', detail: 0, paint: 'paint/lod2', sizes: { skin: 2048, works: 1024 } },
];
/** The craft's glows (craft-parts.js, GLOW), by what lights them: each is a material of its own, so that a program can turn it up and down. */
export const GLOWS = { 1: 'glow_bells', 2: 'glow_lift_jet', 3: 'glow_roll_posts', 4: 'glow_brakes', 5: 'glow_cabin', 6: 'glow_landing_lamps', 7: 'glow_strips' };
const SCREEN = 8;

const round = (v, n = 4) => Number(v.toFixed(n));

/** One level: { craft, glass, atlas (atlas.mjs, layOut), scales, charts, material (of a triangle), sheet (of a triangle), parts }. */
export function level(P, S, { detail, sizes, fine }) {
  const built = P.buildCraft(detail), glass = built.glass, craft = fine ? refine(built.craft, S) : built.craft, first = (t) => craft.idx[3 * t], zone = (t) => Math.round(craft.tone[4 * first(t) + 3]), glow = (t) => Math.floor(craft.surf[3 * first(t) + 2] + 0.001);
  const sheet = (t) => (zone(t) >= 1 && zone(t) <= 4 ? 'skin' : 'works'), material = (t) => (zone(t) === SCREEN ? 'screens' : GLOWS[glow(t)] ?? sheet(t));
  const cut = charts({ pos: craft.pos, idx: craft.idx, bone: craft.bone, sheet }), scales = pack(cut.charts, sizes), atlas = layOut(cut, craft.nor);
  if (glass.bone.some((b) => b !== 0)) throw new Error('some of the glass moves, and is taken here for the body\'s');
  return { craft, glass, atlas, scales, charts: cut.charts.length, sizes, sheet, material, parts: rigOf(S) };
}

// ---- glTF ----------------------------------------------------------------------------------------------

const JSON_CHUNK = 0x4e4f534a, BIN_CHUNK = 0x004e4942;

/** nodes: [{ name, parent, translation, rotation, extras, faces: [{ material, position, normal, tangent, uv, index }] }] as a .glb; materials: { name: glTF's own }; images: paths beside the file. */
export function glb(nodes, materials, images, about) {
  const names = Object.keys(materials), chunks = [], views = [], accessors = [];
  let size = 0;
  const put = (array, type, componentType, target, bounds) => {
    const bytes = Buffer.from(array.buffer, array.byteOffset, array.byteLength), width = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[type];
    views.push({ buffer: 0, byteOffset: size, byteLength: bytes.length, target });
    chunks.push(bytes);
    size += bytes.length;
    if (size % 4) { chunks.push(Buffer.alloc(4 - (size % 4))); size += 4 - (size % 4); }
    const a = { bufferView: views.length - 1, componentType, count: array.length / width, type };
    if (bounds) { a.min = Array(width).fill(Infinity); a.max = Array(width).fill(-Infinity); array.forEach((v, i) => { const k = i % width; if (v < a.min[k]) a.min[k] = v; if (v > a.max[k]) a.max[k] = v; }); }
    accessors.push(a);
    return accessors.length - 1;
  };
  const meshes = [], place = new Map(nodes.map((n, i) => [n.name, i]));
  const out = nodes.map((n) => {
    const o = { name: n.name };
    if (n.translation.some((v) => v)) o.translation = n.translation;
    if (n.rotation && Math.abs(n.rotation[3]) < 1 - 1e-12) o.rotation = n.rotation;
    if (n.faces.length) {
      o.mesh = meshes.length;
      meshes.push({ name: n.name, primitives: n.faces.map((f) => ({
        attributes: { POSITION: put(f.position, 'VEC3', 5126, 34962, true), NORMAL: put(f.normal, 'VEC3', 5126, 34962), ...(f.tangent ? { TANGENT: put(f.tangent, 'VEC4', 5126, 34962) } : {}), ...(f.uv ? { TEXCOORD_0: put(f.uv, 'VEC2', 5126, 34962) } : {}) },
        indices: put(f.position.length / 3 > 65535 ? f.index : Uint16Array.from(f.index), 'SCALAR', f.position.length / 3 > 65535 ? 5125 : 5123, 34963), material: names.indexOf(f.material), mode: 4,
      })) });
    }
    const children = nodes.filter((c) => c.parent === n.name).map((c) => place.get(c.name));
    if (children.length) o.children = children;
    if (n.extras) o.extras = n.extras;
    return o;
  });
  const doc = {
    asset: { version: '2.0', generator: 'Runway to Ring, unreal/tools/craft/craft.mjs', extras: about }, scene: 0, scenes: [{ nodes: nodes.map((n, i) => (n.parent ? -1 : i)).filter((i) => i >= 0) }], nodes: out, meshes,
    materials: names.map((name) => ({ name, ...materials[name] })), accessors, bufferViews: views, buffers: [{ byteLength: size }],
    ...(images.length ? { images: images.map((uri) => ({ uri })), samplers: [{ magFilter: 9729, minFilter: 9987, wrapS: 33071, wrapT: 33071 }], textures: images.map((_, i) => ({ source: i, sampler: 0 })) } : {}),
  };
  let text = Buffer.from(JSON.stringify(doc), 'utf8');
  if (text.length % 4) text = Buffer.concat([text, Buffer.alloc(4 - (text.length % 4), 0x20)]);
  const head = Buffer.alloc(12), chunk = (type, data) => { const h = Buffer.alloc(8); h.writeUInt32LE(data.length, 0); h.writeUInt32LE(type, 4); return [h, data]; };
  const body = [...chunk(JSON_CHUNK, text), ...chunk(BIN_CHUNK, Buffer.concat(chunks))], total = 12 + body.reduce((s, b) => s + b.length, 0);
  head.writeUInt32LE(0x46546c67, 0); head.writeUInt32LE(2, 4); head.writeUInt32LE(total, 8);
  return Buffer.concat([head, ...body]);
}

/** The craft's materials for a level's pictures: the page's names for what glows, and how each picture is meant. */
function painted(folder) {
  const images = ['skin-colour', 'skin-normal', 'skin-shade-rough-metal', 'works-colour', 'works-normal', 'works-shade-rough-metal', 'works-glow', 'screens'].map((n) => `${folder}/${n}.png`), tex = (n) => ({ index: images.indexOf(`${folder}/${n}.png`) });
  const surface = (s, more = {}) => ({ pbrMetallicRoughness: { baseColorTexture: tex(`${s}-colour`), metallicRoughnessTexture: tex(`${s}-shade-rough-metal`) }, normalTexture: tex(`${s}-normal`), occlusionTexture: tex(`${s}-shade-rough-metal`), ...more });
  const glows = Object.fromEntries(Object.entries(GLOWS).map(([k, name]) => [name, surface('works', { emissiveTexture: tex('works-glow'), emissiveFactor: { 5: [0.8, 0.8, 0.8], 7: [0.25, 0.25, 0.25] }[k] ?? [0, 0, 0] })]));
  return {
    images,
    materials: {
      skin: surface('skin'), works: surface('works', { doubleSided: false }), ...glows,
      screens: { pbrMetallicRoughness: { baseColorFactor: [0.012, 0.012, 0.012, 1], metallicFactor: 0, roughnessFactor: 0.18 }, emissiveTexture: tex('screens'), emissiveFactor: [1, 1, 1] },
      glass: { pbrMetallicRoughness: { baseColorFactor: [0.003, 0.005, 0.007, 0.55], metallicFactor: 0, roughnessFactor: 0.04 }, alphaMode: 'BLEND' },
    },
  };
}
const clay = { clay: { pbrMetallicRoughness: { baseColorFactor: [0.46, 0.42, 0.37, 1], metallicFactor: 0, roughnessFactor: 0.92 } } };

/** A level's nodes: every part about its own pivot, its corners by material; state: how it stands. plain: one material, no paint. */
function nodesOf(L, S, state, plain) {
  const { craft, glass, atlas, parts } = L, locals = localsBy(parts, state), at = new Map(parts.map((p) => [p.name, p.pivot])), faces = new Map();
  const into = (part, material) => { const k = `${part}|${material}`; if (!faces.has(k)) faces.set(k, { part, material, corner: new Map(), position: [], normal: [], tangent: [], uv: [], index: [] }); return faces.get(k); };
  for (let t = 0; t < craft.idx.length / 3; ++t) {
    const part = S.BONES[craft.bone[craft.idx[3 * t]]], m = plain ? 'clay' : L.material(t), f = into(part, m), pivot = at.get(part);
    for (let j = 0; j < 3; ++j) {
      const c = plain ? craft.idx[3 * t + j] : atlas.idx[3 * t + j], i = plain ? c : atlas.corner[c];
      if (!f.corner.has(c)) {
        f.corner.set(c, f.corner.size);
        for (let k = 0; k < 3; ++k) { f.position.push(craft.pos[3 * i + k] - pivot[k]); f.normal.push(craft.nor[3 * i + k]); }
        if (!plain) {
          for (let k = 0; k < 4; ++k) f.tangent.push(atlas.tangent[4 * c + k]);
          // the displays keep their own place in their picture, the three side by side; all the rest is the sheet's
          if (m === 'screens') f.uv.push((craft.tone[4 * i] - 1 + craft.uv[2 * i]) / 3, 1 - craft.uv[2 * i + 1]); else f.uv.push(atlas.uv[2 * c], atlas.uv[2 * c + 1]);
        }
      }
      f.index.push(f.corner.get(c));
    }
  }
  const g = into('body', plain ? 'clay' : 'glass'), from = g.position.length / 3;
  g.position.push(...glass.pos); g.normal.push(...glass.nor); g.index.push(...glass.idx.map((i) => i + from));
  const done = [...faces.values()].map((f) => ({ part: f.part, material: f.material, position: Float32Array.from(f.position), normal: Float32Array.from(f.normal), index: Uint32Array.from(f.index), ...(f.tangent.length ? { tangent: Float32Array.from(f.tangent), uv: Float32Array.from(f.uv) } : {}) }));
  return parts.map((p) => {
    const local = locals[p.name];
    return { name: p.name, parent: p.parent, translation: [local[3], local[7], local[11]].map((v) => round(v, 7) + 0), rotation: quaternion(local), faces: done.filter((f) => f.part === p.name), extras: { hinge: p.pivot, ...(p.moves.length ? { moves: p.moves } : {}), ...(p.hidden ? { hidden_by: p.hidden } : {}) } };
  });
}
const ABOUT = { axes: 'x forward, y up, z to the right wing', unit: 'm', origin: 'the centre of mass', moves: 'each node\'s extras say where its hinge is in the craft\'s frame, and what turns or slides it: rig.json explains them' };
/** The craft for the plugin's own reader (Bridge/Shapes.h, readGlb): a node to each part, its corners where they stand in the craft's frame as it
 *  is drawn, for the plugin moves each part by its whole matrix (Bridge/Rig.h). No pictures are named: the materials are found by their names. */
export function flatGlb(L, S) {
  const nodes = nodesOf(L, S, S.REST, false).map((n) => {
    const h = n.extras.hinge;
    return { name: n.name, parent: null, translation: [0, 0, 0], rotation: null, faces: n.faces.map((f) => ({ ...f, position: f.position.map((v, i) => v + h[i % 3]) })) };
  });
  const colours = { skin: [0.62, 0.62, 0.6], works: [0.09, 0.09, 0.095], glass: [0.004, 0.006, 0.008], screens: [0.02, 0.05, 0.08] };   // the average of each, for an engine that has not made the paint yet
  const materials = Object.fromEntries(['skin', 'works', ...Object.values(GLOWS), 'screens', 'glass'].map((n) => [n, { pbrMetallicRoughness: { baseColorFactor: [...(colours[n] ?? colours.works), n === 'glass' ? 0.55 : 1], metallicFactor: 0, roughnessFactor: 0.5 }, ...(n === 'glass' ? { alphaMode: 'BLEND' } : {}) }]));
  return glb(nodes, materials, [], ABOUT);
}

/** One level as { name, bytes }, and the pictures it wants beside it. */
export function craftGlb(L, S, { name, paint }) { const m = painted(paint); return { name: `${name}.glb`, bytes: glb(nodesOf(L, S, S.REST, false), m.materials, m.images, ABOUT), images: m.images }; }
export const clayGlb = (L, S) => ({ name: 'spaceplane-clay.glb', bytes: glb(nodesOf(L, S, S.REST, true), clay, [], ABOUT) });

/** The bare form as a Wavefront .obj, posed, a group to each part. */
export function clayObj(L, S, state) {
  const { craft, glass, parts } = L, m = poseBy(parts, { ...S.REST, ...state }), out = ['# The spaceplane\'s bare form. Metres: x forward, y up, z to the right wing; the centre of mass is the origin. MIT.'];
  let n = 0;
  const group = (name, shape, list, M) => {
    if (!list.length) return;
    out.push(`g ${name}`);
    const made = new Map();
    const lines = list.map((t) => `f ${[0, 1, 2].map((j) => {
      const i = shape.idx[3 * t + j];
      if (!made.has(i)) {
        made.set(i, ++n);
        const p = [0, 1, 2].map((k) => shape.pos[3 * i + k]), q = [0, 1, 2].map((k) => shape.nor[3 * i + k]);
        out.push(`v ${[0, 1, 2].map((r) => (M[4 * r] * p[0] + M[4 * r + 1] * p[1] + M[4 * r + 2] * p[2] + M[4 * r + 3]).toFixed(4)).join(' ')}`);
        out.push(`vn ${[0, 1, 2].map((r) => (M[4 * r] * q[0] + M[4 * r + 1] * q[1] + M[4 * r + 2] * q[2]).toFixed(3)).join(' ')}`);
      }
      return `${made.get(i)}//${made.get(i)}`;
    }).join(' ')}`);
    out.push(...lines);
  };
  const all = Array.from({ length: craft.idx.length / 3 }, (_, t) => t);
  S.BONES.forEach((b, k) => group(b, craft, all.filter((t) => craft.bone[craft.idx[3 * t]] === k), m[b]));
  group('windows', glass, Array.from({ length: glass.idx.length / 3 }, (_, t) => t), m.body);
  return `${out.join('\n')}\n`;
}

// ---- the hull, for collisions --------------------------------------------------------------------------

/** What of a triangle lies between two planes across an axis: its corners there. */
function clip(poly, axis, lo, hi) {
  for (const [at, sign] of [[lo, 1], [hi, -1]]) {
    const out = [];
    poly.forEach((a, i) => {
      const b = poly[(i + 1) % poly.length], da = sign * (a[axis] - at), db = sign * (b[axis] - at);
      if (da >= 0) out.push(a);
      if (da * db < 0) { const t = da / (da - db); out.push(a.map((v, k) => v + (b[k] - v) * t)); }
    });
    poly = out;
    if (!poly.length) return poly;
  }
  return poly;
}
const WAYS = (() => { const out = [], n = 120, g = Math.PI * (3 - Math.sqrt(5)); for (let i = 0; i < n; ++i) { const y = 1 - (2 * i + 1) / n, r = Math.sqrt(1 - y * y); out.push([r * Math.cos(g * i), y, r * Math.sin(g * i)]); } for (const a of [0, 1, 2]) for (const s of [-1, 1]) out.push([0, 1, 2].map((k) => (k === a ? s : 0))); return out; })();

/** The craft flying clean, its gear up and its probe in, as convex pieces: [{ name, points, faces }], no more than 126 points each, and most far fewer. */
export function hull(P, L, S) {
  const { craft, parts } = L, m = poseBy(parts, { ...S.REST, gear: 0 }), T = [];
  const hidden = /^(leg[NLR]|piston|wheel|probe|pilot|stick|lever)/;
  for (let t = 0; t < craft.idx.length / 3; ++t) {
    const i = craft.idx[3 * t], part = S.BONES[craft.bone[i]];
    if (hidden.test(part)) continue;
    const M = m[part], fin = Math.round(craft.tone[4 * i + 3]) === 4 || /^rudder/.test(part);
    T.push({ kind: fin ? 'fin' : /^duct/.test(part) ? 'duct' : 'body', p: [0, 1, 2].map((j) => { const k = craft.idx[3 * t + j], p = [craft.pos[3 * k], craft.pos[3 * k + 1], craft.pos[3 * k + 2]]; return [0, 1, 2].map((r) => M[4 * r] * p[0] + M[4 * r + 1] * p[1] + M[4 * r + 2] * p[2] + M[4 * r + 3]); }) });
  }
  const pieces = [], piece = (name, kind, x, z) => {
    const pts = T.filter((q) => q.kind === kind).flatMap((q) => { const a = clip(q.p, 0, x[0], x[1]); return a.length ? clip(a, 2, z[0], z[1]) : []; });
    if (pts.length < 4) throw new Error(`the hull's ${name} is empty`);
    const far = WAYS.map((w) => pts.reduce((b, p) => (p[0] * w[0] + p[1] * w[1] + p[2] * w[2] > b[0] * w[0] + b[1] * w[1] + b[2] * w[2] ? p : b))), kept = [...new Map(far.map((p) => [p.map((v) => round(v, 3)).join(), p])).values()];
    const H = new P.ConvexHull().setFromPoints(kept.map((p) => new P.THREE.Vector3(...p))), points = [], faces = [];
    for (const f of H.faces) { const c = []; let e = f.edge; do { const v = e.head().point, k = [v.x, v.y, v.z].map((q) => round(q, 3)), i = points.findIndex((q) => q.join() === k.join()); c.push(i >= 0 ? i : points.push(k) - 1); e = e.next; } while (e !== f.edge); for (let i = 2; i < c.length; ++i) faces.push([c[0], c[i - 1], c[i]]); }
    pieces.push({ name, points, faces });
  };
  const w = S.fuselageWidth, all = [-20, 20];
  piece('nose', 'body', [12, 17], all);
  piece('cockpit', 'body', [7.4, 12], all);
  for (const [name, a, b] of [['body_front', 0, 7.4], ['body_middle', -7, 0], ['body_tail', -15.7, -7]]) { const half = Math.max(w(a), w(b)); piece(name, 'body', [a, b], [-half, half]); }
  for (const [side, L_] of [[-1, 'left'], [1, 'right']]) {
    const band = (x0, x1, a, b) => [[x0, x1], side < 0 ? [-b, -a] : [a, b]];
    piece(`strake_${L_}`, 'body', ...band(S.CRANK, 7.4, 1.9, 9.1));
    piece(`wing_${L_}`, 'body', ...band(-9, S.CRANK, 2.0, 9.1));
    piece(`wing_tail_${L_}`, 'body', ...band(-15.7, -9, 2.4, 9.1));
    piece(`fin_${L_}`, 'fin', [-17, 0], side < 0 ? [-9, 0] : [0, 9]);
    piece(`duct_${L_}`, 'duct', [-19, -15], side < 0 ? [-9, 0] : [0, 9]);
  }
  return { pieces, triangles: T };
}
/** How far, m, the furthest corner of the craft stands out of its pieces. */
export function outside({ pieces, triangles }) {
  const planes = pieces.map((p) => p.faces.map(([a, b, c]) => {
    const [A, B, D] = [a, b, c].map((i) => p.points[i]), u = B.map((v, k) => v - A[k]), v = D.map((x, k) => x - A[k]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n);
    return l / Math.max(Math.hypot(...u), Math.hypot(...v), Math.hypot(...u.map((x, k) => x - v[k]))) < 0.02 ? null : [...n.map((x) => x / l), (n[0] * A[0] + n[1] * A[1] + n[2] * A[2]) / l];   // a sliver's own way is rounding
  }).filter(Boolean));
  let most = 0;
  for (const t of triangles) for (const p of t.p) most = Math.max(most, Math.min(...planes.map((f) => f.reduce((m, q) => Math.max(m, q[0] * p[0] + q[1] * p[1] + q[2] * p[2] - q[3]), -1e9))));
  return most;
}
export function hullObj(pieces) {
  const out = ['# The craft\'s hull in convex pieces, its gear up. Metres: x forward, y up, z to the right wing. MIT.'];
  let n = 1;
  for (const p of pieces) { out.push(`o UCX_spaceplane_${p.name}`, ...p.points.map((q) => `v ${q.join(' ')}`), ...p.faces.map((f) => `f ${f.map((i) => i + n).join(' ')}`)); n += p.points.length; }
  return `${out.join('\n')}\n`;
}

// ---- its measures ----------------------------------------------------------------------------------------

/** The numbers the core flies it by, read out of its header. */
export function coreNumbers(file) {
  const text = readFileSync(file, 'utf8'), known = { D2R: Math.PI / 180 };
  for (const [, list] of text.matchAll(/^\s*const double ([A-Z][^;]*);/gm)) for (const part of list.split(/,(?![^{(]*[})])/)) {
    const m = /^\s*([A-Z][A-Za-z0-9_]*)(?:\[\d*\])?\s*=\s*(.+?)\s*$/s.exec(part);
    if (!m || !/^[\w\s.+\-*/(){},]+$/.test(m[2])) continue;
    try { known[m[1]] = Function(...Object.keys(known), `return (${m[2].replace(/^\{/, '[').replace(/\}$/, ']')});`)(...Object.values(known)); } catch { /* made of something that is no number here */ }
  }
  for (const n of ['M_DRY', 'M_PROP0', 'S_REF', 'SPAN', 'CHORD', 'IXX', 'IYY', 'IZZ', 'T_MAX', 'ISP', 'RCS_ACC', 'RCS_ANG', 'KP_LIFT', 'KV_LIFT']) if (known[n] === undefined) throw new Error(`the core's header no longer says ${n}`);
  return known;
}

export function measures(S, core, L, H) {
  const vec = (a) => a.map((v) => round(v)), both = [-1, 1], lift = Math.max(...L.craft.pos.filter((_, i) => i % 3 === 1));
  return {
    what: 'The spaceplane\'s measures. Metres, kilograms, newtons, radians; x forward, y up, z to the right wing; the origin is the centre of mass.',
    size: { length_nose_to_bells: round(S.LENGTH), span: S.SPAN, height_on_its_wheels: round(lift - S.GROUND), nose_x: S.NOSE, tail_x: S.TAIL, bells_x: round(S.MOUTH), belly_y: S.BELLY },
    flown_by_the_core: { wing_area: core.S_REF, span: core.SPAN, chord: core.CHORD, mass_empty: core.M_DRY, propellant_full: core.M_PROP0, inertia_roll: core.IXX, inertia_pitch: core.IYY, inertia_yaw: core.IZZ, thrust_full: core.T_MAX, exhaust_speed_over_g0_s: core.ISP, small_thrusters_m_s2: core.RCS_ACC, small_thrusters_rad_s2: core.RCS_ANG, lift_potential: core.KP_LIFT, lift_vortex: core.KV_LIFT },
    wheels: S.GEAR.map((g, i) => ({ leg: ['nose', 'left', 'right'][i], touches: [g.x, S.GROUND, g.z], axle: vec([g.x, S.GROUND + g.wheel, g.z]), radius: g.wheel, trunnion: [g.x, g.trunnion, g.z] })),
    bells: S.ENGINES.map((e, i) => ({ side: ['left', 'right'][i], mouth: vec([S.MOUTH, e.y, e.z]), exit_radius: S.BELL.exit, throat_radius: S.BELL.throat, fires: [-1, 0, 0], swivelled_down: { mouth: vec(S.mouth(both[i], { swivel: Math.PI / 2 }).p), fires: vec(S.mouth(both[i], { swivel: Math.PI / 2 }).d) } })),
    hinges: { elevons_x: S.HINGE, elevons_y: -0.6, fin_cant: round(S.FIN.cant), fin_height: S.FIN.height },
    eyes: { pilot: S.EYE, over_the_nose: [11.6, 1.85, 0], chase: { looks_at_y: 2.5, distance: 62, above: 0.2, note: 'behind the nose\'s heading over the ground, this far, this many radians up; the page\'s, chosen' } },
    probe_head: [S.PROBE, 0, 0],
    small_thrusters: S.thrusters().map((t) => ({ at: vec(t.p), fires: vec(t.d) })),
    lights: S.navLights().map((l) => ({ at: vec(l.p), colour: l.c, blink_period_from_length_s: l.blink })),
    landing_lamps: S.LAMPS.map((l) => ({ at: l.p, on_the_nose_leg: l.leg })),
    collision: { what: 'the hull, its gear up, in convex pieces: spaceplane-hull.obj has the same', pieces: H.pieces },
  };
}
