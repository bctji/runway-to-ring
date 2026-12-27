// Shared civic geometry for the visible meshes and the physical Ring. No renderer required. MIT.
import { LAND, RF, STEP_W, WATER_M, bridgeRise, civicTall, heightAt, wrapS } from './ring-land.js';

class Shapes {
  constructor() { this.pos = []; this.nor = []; this.look = []; this.idx = []; }
  // the frame at (s, c): its length turned `a` from along the band, `base` m over the floor
  frame(s, c, a, base = 0) {
    const t = s / RF, up = [-Math.sin(t), 0, -Math.cos(t)], spin = [Math.cos(t), 0, -Math.sin(t)], ca = Math.cos(a), sa = Math.sin(a), r = RF - base;
    const o = [r * Math.sin(t), c, r * Math.cos(t)], X = [spin[0] * ca, sa, spin[2] * ca], Y = [-spin[0] * sa, ca, -spin[2] * sa];
    return { dir: (x, y, h) => [0, 1, 2].map((i) => X[i] * x + Y[i] * y + up[i] * h), at: (x, y, h) => [0, 1, 2].map((i) => o[i] + X[i] * x + Y[i] * y + up[i] * h) };
  }
  // a grid of points(u, v) -> { p: [x, y, h], n: [x, y, h], look: [along, up] }, nu by nv cells
  sheet(F, look, nu, nv, point) {
    const o = this.pos.length / 3;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const q = point(i / nu, j / nv); this.pos.push(...F.at(...q.p)); this.nor.push(...F.dir(...q.n)); this.look.push(look, ...q.look); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = o + j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; this.idx.push(a, b, c, b, d, c); }
  }
  // a box: x0..x1, y0..y1, h0..h1
  box(F, look, x0, x1, y0, y1, h0, h1) {
    const face = (a, b, c, d, n, l) => { const o = this.pos.length / 3; [a, b, c, d].forEach((p, i) => { this.pos.push(...F.at(...p)); this.nor.push(...F.dir(...n)); this.look.push(look, l[i][0], l[i][1]); }); this.idx.push(o, o + 1, o + 2, o, o + 2, o + 3); };
    const L = x1 - x0, W = y1 - y0, H = h1 - h0;
    for (const [y, g] of [[y0, -1], [y1, 1]]) face([x0, y, h0], [x1, y, h0], [x1, y, h1], [x0, y, h1], [0, g, 0], [[0, 0], [L, 0], [L, H], [0, H]]);
    for (const [x, g] of [[x0, -1], [x1, 1]]) face([x, y0, h0], [x, y1, h0], [x, y1, h1], [x, y0, h1], [g, 0, 0], [[0, 0], [W, 0], [W, H], [0, H]]);
    face([x0, y0, h1], [x1, y0, h1], [x1, y1, h1], [x0, y1, h1], [0, 0, 1], [[0, 0], [L, 0], [L, W], [0, W]]);
  }
}

export function shapesOf(L, fine, tier) {
  const G = new Shapes(), TAU = 2 * Math.PI;
  for (const h of L.civic) {
    const F = G.frame(h.s, h.c, h.a, Math.max(0, heightAt(h.s, h.c)));
    if (h.type === 'hall') {   // a round hall: a colonnade, a drum of windows over it, a low dome
      const R = h.r, H = civicTall(h), drum = H * 0.48;
      G.sheet(F, 0, fine * 2, 1, (u, v) => { const a = u * TAU, r = R; return { p: [r * Math.cos(a), r * Math.sin(a), -1 + v * (H * 0.34 + 1)], n: [Math.cos(a), Math.sin(a), 0], look: [a * r, v * H * 0.34] }; });
      G.sheet(F, 0, fine * 2, 1, (u, v) => { const a = u * TAU, r = R + 0.8 - v * (R * 0.2 + 0.8); return { p: [r * Math.cos(a), r * Math.sin(a), H * 0.34], n: [0, 0, 1], look: [a * R, v * 3] }; });
      G.sheet(F, 1, fine * 2, 1, (u, v) => { const a = u * TAU, r = R * 0.8; return { p: [r * Math.cos(a), r * Math.sin(a), H * 0.34 + v * (drum - H * 0.34)], n: [Math.cos(a), Math.sin(a), 0], look: [a * r, v * 4] }; });
      G.sheet(F, 3, fine * 2, 6, (u, v) => { const a = u * TAU, e = v * Math.PI / 2, r = R * 0.84 * Math.cos(e); return { p: [r * Math.cos(a), r * Math.sin(a), drum + (H - drum) * Math.sin(e)], n: [Math.cos(a) * Math.cos(e) * 0.8, Math.sin(a) * Math.cos(e) * 0.8, Math.sin(e)], look: [a * R, v * 9] }; });
    } else if (h.type === 'dome') {
      const R = h.r, H = civicTall(h);
      G.sheet(F, 1, fine * 2, 8, (u, v) => { const a = u * TAU, e = v * Math.PI / 2, r = R * Math.cos(e); return { p: [r * Math.cos(a), r * Math.sin(a), H * Math.sin(e)], n: [Math.cos(a) * Math.cos(e), Math.sin(a) * Math.cos(e), Math.sin(e)], look: [a * R, e * R] }; });
    } else if (h.type === 'glasshouse') {   // a vault of glass on a low wall
      const W = h.w / 2, H = h.h;
      G.sheet(F, 1, 1, 10, (u, v) => { const e = v * Math.PI, y = -W * Math.cos(e), z = H * Math.pow(Math.sin(e), 0.8); return { p: [(u - 0.5) * h.l, y, z], n: [0, -Math.cos(e) * 1.1, Math.sin(e)], look: [(u - 0.5) * h.l, v * W * 3] }; });
      for (const g of [-1, 1]) G.sheet(F, 1, 10, 1, (u, v) => { const e = u * Math.PI, y = -W * Math.cos(e), z = v * H * Math.pow(Math.sin(e), 0.8); return { p: [g * h.l / 2, y, z], n: [g, 0, 0], look: [y, z] }; });
      G.box(F, 0, -h.l / 2 - 0.3, h.l / 2 + 0.3, -W - 0.3, W + 0.3, -1, 0.7);
    } else if (h.type === 'clock') {   // the turn clock's bar, level along the Ring's axis, on two raked posts: its shadow is the hand
      const H = h.h - 0.7, y = h.w / 2;
      G.box(F, 3, -0.7, 0.7, -y, y, H - 0.7, H + 0.7);
      for (const g of [-1, 1]) G.sheet(F, 3, 8, 1, (u, v) => { const a = u * TAU, r = 1 - 0.55 * v; return { p: [r * Math.cos(a), g * (y - 1.2 + 1.6 * (1 - v)) + r * Math.sin(a), -0.5 + v * (H - 0.1)], n: [Math.cos(a), Math.sin(a), 0], look: [a, v * H] }; });
    }
  }
  // the bridges: a cambered deck on one low arch, a parapet on each side
  for (const b of L.bridges) {
    const ds = b.s1 - b.s0, dc = b.c1 - b.c0, len = Math.hypot(ds, dc), rise = bridgeRise(b), n = Math.max(4, Math.round(fine / 3)), w = b.half;
    const F = G.frame(wrapS((b.s0 + b.s1) / 2), (b.c0 + b.c1) / 2, Math.atan2(dc, ds)), crown = (x) => rise * (1 - (2 * x / len) ** 2), look = b.stone ? 0 : 2;
    const from = -len / 2, soffit = (x) => Math.min(crown(x) - 0.7, WATER_M - 0.4 + (rise - 0.7 - WATER_M + 0.4) * Math.sqrt(Math.max(0, 1 - (2.15 * x / len) ** 2)));
    G.sheet(F, look, n, 1, (u, v) => { const x = from + u * len; return { p: [x, (v - 0.5) * 2 * w, crown(x) + 0.06], n: [2 * rise * 4 * x / (len * len), 0, 1], look: [x, v * w * 2] }; });
    for (const g of [-1, 1]) {
      G.sheet(F, look, n, 1, (u, v) => { const x = from + u * len, h0 = soffit(x); return { p: [x, g * w, h0 + v * (crown(x) + 1.05 - h0)], n: [0, g, 0], look: [x, v * 3] }; });
      if (!tier) continue;
      G.sheet(F, look, n, 1, (u, v) => { const x = from + u * len; return { p: [x, g * (w - 0.35), crown(x) + v * 1.05], n: [0, -g, 0], look: [x, v] }; });
      G.sheet(F, look, n, 1, (u, v) => { const x = from + u * len; return { p: [x, g * (w - 0.35 * v), crown(x) + 1.05], n: [0, 0, 1], look: [x, v] }; });
    }
  }
  for (const f of L.falls) {   // the stone channel each fall leaves the second terrace by, out past the first
    const F = G.frame(f.s, 0, 0), y0 = f.side * (LAND + STEP_W + 1), y1 = f.side * (LAND - 1.5), lo = Math.min(y0, y1), hi = Math.max(y0, y1);
    G.box(F, 0, -f.w / 2 - 0.9, f.w / 2 + 0.9, lo, hi, f.h - 1.1, f.h + 0.25);
    for (const g of [-1, 1]) G.box(F, 0, g * (f.w / 2 + 0.55) - 0.35, g * (f.w / 2 + 0.55) + 0.35, lo, hi, f.h + 0.2, f.h + 0.95);
  }
  for (const b of L.piers) {   // a jetty: a deck of boards on posts
    const ds = b.s1 - b.s0, dc = b.c1 - b.c0, len = Math.hypot(ds, dc), F = G.frame(wrapS((b.s0 + b.s1) / 2), (b.c0 + b.c1) / 2, Math.atan2(dc, ds));
    G.box(F, 2, -len / 2, len / 2, -b.half, b.half, 0.15, 0.45);
    for (let x = -len / 2 + 2; x < len / 2; x += 6) for (const g of [-1, 1]) G.box(F, 2, x - 0.15, x + 0.15, g * b.half - 0.15, g * b.half + 0.15, -3, 1.1);
  }
  return G;
}
