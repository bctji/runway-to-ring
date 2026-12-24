// refine.mjs — the skin cut finer where it bends. The page draws the craft's top and underside as heights over its plan
// (craft-shape.js, topY and lowY) on a grid that is fine enough for a craft in flight; stood beside, or made of clay, the foot of
// the canopy shows the grid's steps. Here an edge is halved, and halved again, where the true surface leaves it, each new corner
// set on that surface with that surface's own normal; its paint is what the page's would be there. Edges at a door's or a window's
// rim are left as they are, so that nothing comes apart. MIT.

const LEAST = 0.008, OFF = 0.0012, LEAN = Math.cos(0.055), DEEP = 8;   // m: no edge shorter than this is cut; how far the surface may leave an edge, m and rad; how many times over
const STEP = 1e-3, THIN = 0.02, STEEP = 0.02;   // m, for a slope; no face narrower over the plan than this share of its length is cut; nor one that stands nearer upright than this, the upward part of its normal

const keys = ['pos', 'nor', 'uv', 'tone', 'surf', 'mark'], WIDE = { pos: 3, nor: 3, uv: 2, tone: 4, surf: 3, mark: 2 };

/** A shape (craft-mesh.js) with its skin refined; S: craft-shape.js. */
export function refine(shape, S) {
  const out = { bone: [...shape.bone], idx: [...shape.idx], get corners() { return this.bone.length; } };
  for (const k of keys) out[k] = [...shape[k]];
  const sides = [[S.topY, 1], [S.lowY, -1]], on = [];   // which of the two surfaces a corner is on: 1, 2, or 0 neither
  const place = (i) => { const x = out.pos[3 * i], y = out.pos[3 * i + 1], z = out.pos[3 * i + 2]; return sides.findIndex(([f, s]) => out.nor[3 * i + 1] * s > 0.05 && Math.abs(f(x, z) - y) < 2e-4) + 1; };
  for (let i = 0; i < out.corners; ++i) on.push(place(i));
  const normal = (k, x, z) => { const [f, s] = sides[k - 1], dx = (f(x + STEP, z) - f(x - STEP, z)) / (2 * STEP), dz = (f(x, z + STEP) - f(x, z - STEP)) / (2 * STEP), n = Math.hypot(dx, 1, dz); return [(-dx * s) / n, s / n, (-dz * s) / n]; };
  const at = (i) => `${Math.round(out.pos[3 * i] * 1e5)},${Math.round(out.pos[3 * i + 1] * 1e5)},${Math.round(out.pos[3 * i + 2] * 1e5)}`;
  const name = new Map(), id = [];   // corners in one place are one here
  const idOf = (i) => { if (id[i] === undefined) { const k = `${out.bone[i]},${at(i)}`; if (!name.has(k)) name.set(k, name.size); id[i] = name.get(k); } return id[i]; };
  for (let round = 0; round < DEEP; ++round) {
    const edges = new Map(), T = out.idx.length / 3, smooth = (t) => {
      const [a, b, c] = [0, 1, 2].map((j) => out.idx[3 * t + j]);
      if (!on[a] || on[a] !== on[b] || on[a] !== on[c]) return 0;
      // a face that stands all but upright, or is a sliver over the plan, is left: a height is no measure there. (At a fifth, eleven degrees, it left the
      // canopy's foot and the strake's beginning as the page's grid has them, a sawtooth, which only clay shows.)
      const P = (i, k) => out.pos[3 * i + k], u = [0, 1, 2].map((k) => P(b, k) - P(a, k)), v = [0, 1, 2].map((k) => P(c, k) - P(a, k));
      const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], long = Math.max(Math.hypot(u[0], u[2]), Math.hypot(v[0], v[2]), Math.hypot(u[0] - v[0], u[2] - v[2]));
      return (n[1] * sides[on[a] - 1][1]) / (Math.hypot(...n) || 1) > STEEP && Math.abs(n[1]) > THIN * long * long ? on[a] : 0;
    };
    for (let t = 0; t < T; ++t) for (let j = 0; j < 3; ++j) {
      const a = idOf(out.idx[3 * t + j]), b = idOf(out.idx[3 * t + ((j + 1) % 3)]), k = a < b ? `${a},${b}` : `${b},${a}`;
      if (!edges.has(k)) edges.set(k, { n: 0, on: smooth(t), a: out.idx[3 * t + j], b: out.idx[3 * t + ((j + 1) % 3)] });
      const e = edges.get(k);
      ++e.n;
      if (e.on !== smooth(t)) e.on = 0;
    }
    let cuts = 0;
    for (const e of edges.values()) {
      if (e.n !== 2 || !e.on) continue;
      const p = [0, 1, 2].map((k) => out.pos[3 * e.a + k]), q = [0, 1, 2].map((k) => out.pos[3 * e.b + k]);
      if (Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) < 2 * LEAST) continue;
      const m = [0, 1, 2].map((k) => (out.nor[3 * e.a + k] + out.nor[3 * e.b + k]) / 2), l = Math.hypot(...m), f = sides[e.on - 1][0];
      for (const t of [0.25, 0.5, 0.75]) {
        const x = p[0] + (q[0] - p[0]) * t, y = p[1] + (q[1] - p[1]) * t, z = p[2] + (q[2] - p[2]) * t;
        if (Math.abs(f(x, z) - y) > OFF) e.cut = true;
      }
      if (!e.cut) { const n = normal(e.on, (p[0] + q[0]) / 2, (p[2] + q[2]) / 2); if ((n[0] * m[0] + n[1] * m[1] + n[2] * m[2]) / l < LEAN) e.cut = true; }
      if (e.cut) ++cuts;
    }
    // and a face whose edges lie on the surface and whose middle does not, by its longest that may be cut
    for (let t = 0; t < T; ++t) {
      const k = smooth(t);
      if (!k) continue;
      const c = [0, 1, 2].map((j) => out.idx[3 * t + j]), m = [0, 1, 2].map((w) => c.reduce((s, i) => s + out.pos[3 * i + w] / 3, 0));
      if (Math.abs(sides[k - 1][0](m[0], m[2]) - m[1]) * Math.abs(normal(k, m[0], m[2])[1]) < 3 * OFF) continue;   // square to the surface
      const mine = [0, 1, 2].map((j) => { const a = idOf(c[j]), b = idOf(c[(j + 1) % 3]); return edges.get(a < b ? `${a},${b}` : `${b},${a}`); }), long = (e) => Math.hypot(...[0, 1, 2].map((w) => out.pos[3 * e.a + w] - out.pos[3 * e.b + w]));
      if (mine.some((e) => e.cut)) continue;
      const most = mine.filter((e) => e.n === 2 && e.on && long(e) >= 2 * LEAST).sort((a, b) => long(b) - long(a))[0];
      if (most) { most.cut = true; ++cuts; }
    }
    if (!cuts) break;
    const made = new Map(), idx = [], middle = (i, j, e) => {
      const k = i < j ? `${i},${j}` : `${j},${i}`;
      if (made.has(k)) return made.get(k);
      const n = out.bone.length;
      for (const c of keys) for (let w = 0; w < WIDE[c]; ++w) out[c].push((out[c][WIDE[c] * i + w] + out[c][WIDE[c] * j + w]) / 2);
      out.bone.push(out.bone[i]);
      const x = out.pos[3 * n], z = out.pos[3 * n + 2], y = sides[e.on - 1][0](x, z), v = normal(e.on, x, z);
      out.pos[3 * n + 1] = y;
      for (let w = 0; w < 3; ++w) out.nor[3 * n + w] = v[w];
      on.push(e.on);
      made.set(k, n);
      return n;
    };
    for (let t = 0; t < T; ++t) {
      const c = [0, 1, 2].map((j) => out.idx[3 * t + j]), m = [0, 1, 2].map((j) => {
        const a = idOf(c[j]), b = idOf(c[(j + 1) % 3]), e = edges.get(a < b ? `${a},${b}` : `${b},${a}`);
        return e.cut ? middle(c[j], c[(j + 1) % 3], e) : -1;
      }), n = m.filter((x) => x >= 0).length;
      if (n === 0) idx.push(...c);
      else if (n === 3) idx.push(c[0], m[0], m[2], m[0], c[1], m[1], m[2], m[1], c[2], m[0], m[1], m[2]);
      else if (n === 1) { const j = m.findIndex((x) => x >= 0); idx.push(c[j], m[j], c[(j + 2) % 3], m[j], c[(j + 1) % 3], c[(j + 2) % 3]); }
      else { const j = m.findIndex((x) => x < 0), a = c[j], b = c[(j + 1) % 3], d = c[(j + 2) % 3], p = m[(j + 1) % 3], q = m[(j + 2) % 3]; idx.push(p, d, q, a, b, p, a, p, q); }
    }
    out.idx = idx;
  }
  // as the page winds a triangle (craft-mesh.js, tri): facing the way its corners' normals do; a hair's breadth at a window's rim may have turned
  for (let t = 0; t < out.idx.length; t += 3) {
    const [a, b, c] = [0, 1, 2].map((j) => out.idx[t + j]), P = (i, k) => out.pos[3 * i + k], u = [0, 1, 2].map((k) => P(b, k) - P(a, k)), v = [0, 1, 2].map((k) => P(c, k) - P(a, k));
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    if ([0, 1, 2].reduce((q, k) => q + n[k] * (out.nor[3 * a + k] + out.nor[3 * b + k] + out.nor[3 * c + k]), 0) < 0) { out.idx[t + 1] = c; out.idx[t + 2] = b; }
  }
  return out;
}
