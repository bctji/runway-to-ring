// The shapes of what is built in the Range, round the core's own boxes (core/orbit_range.h, oc_range_built_out): the arch bridge, the village's houses with
// their roofs, its church, barns, landing stage and boats, and the two huts. Nothing here stands out of its box but eaves, a flag and a tunnel's mouth. No
// three.js: the tests read it. MIT.

export const BUILT = ['x', 'y', 'hx', 'hy', 'long', 'wide', 'low', 'top', 'kind'];
export const KINDS = ['deck', 'arch', 'column', 'house', 'barn', 'church', 'tower', 'spire', 'stage', 'boat', 'hut', 'refuge'];
// what a face is made of, for the shader: plain; a wall with windows, of so many metres to a storey; planks; a roof of shingles; the ballast and the rails on the deck
export const MADE = { plain: 0, wall: 1, wood: 2, roof: 3, rails: 4 };

/** The boxes, as the core tells them. */
export function builtFrom(m) {
  const at = m._oc_range_built_out() / 8, n = m._oc_range_built_out_len(), H = m.HEAPF64;
  if (n % BUILT.length) throw new Error('the core and the page do not tell alike of what is built in the Range: rebuild one of them');
  return Array.from({ length: n / BUILT.length }, (_, i) => { const b = Object.fromEntries(BUILT.map((k, j) => [k, H[at + i * BUILT.length + j]])); b.kind = KINDS[b.kind]; return b; });
}

/** The places they stand at, each with those boxes that are nearer to its first than a kilometre. */
export function sitesOf(boxes) {
  const sites = [];
  for (const b of boxes) {
    let s = sites.find((t) => Math.hypot(t.x - b.x, t.y - b.y) < 1000);
    if (!s) sites.push(s = { x: b.x, y: b.y, boxes: [] });
    s.boxes.push(b);
  }
  for (const s of sites) { s.x = Math.round(s.x); s.y = Math.round(s.y); s.out = Math.max(...s.boxes.map((b) => Math.hypot(b.x - s.x, b.y - s.y) + b.long / 2)); }
  return sites;
}

const chance = (k, n) => { let h = (Math.imul(k + 1, 0x9e3779b1) ^ Math.imul(n + 7, 0x85ebca6b)) >>> 0; h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

// Triangles with a way out, a colour, what they are made of and where on that a corner is: m along it and m up it.
class Mesh {
  constructor(x, y) { this.x = x; this.y = y; this.pos = []; this.way = []; this.tint = []; this.stuff = []; this.idx = []; this.smoke = []; }
  face(points, tint, made = MADE.plain, uv = null, seed = 0) {   // three or four corners, the way round that has its way out toward who sees it
    const [a, b, c] = points, u = b.map((v, i) => v - a[i]), w = c.map((v, i) => v - a[i]), n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(...n) || 1, at = this.pos.length / 3;
    points.forEach((p, i) => { this.pos.push(p[0] - this.x, p[1] - this.y, p[2]); this.way.push(n[0] / l, n[1] / l, n[2] / l); this.tint.push(...tint); this.stuff.push(made, ...(uv ? uv[i] : [0, 0]), seed); });
    for (let i = 2; i < points.length; i++) this.idx.push(at, at + i - 1, at + i);
  }
  // A box's sides and top (and bottom): p(along, aside, up) its places; from, to: its extent each way
  box(p, [a0, b0, z0], [a1, b1, z1], tint, made = MADE.plain, { top = tint, topMade = made, under = false, seed = 0 } = {}) {
    const side = (q, r, w) => this.face([p(q[0], q[1], z0), p(r[0], r[1], z0), p(r[0], r[1], z1), p(q[0], q[1], z1)], tint, made, [[-w / 2, 0], [w / 2, 0], [w / 2, z1 - z0], [-w / 2, z1 - z0]], seed);
    side([a0, b0], [a1, b0], a1 - a0); side([a1, b0], [a1, b1], b1 - b0); side([a1, b1], [a0, b1], a1 - a0); side([a0, b1], [a0, b0], b1 - b0);
    if (top) this.face([p(a0, b0, z1), p(a1, b0, z1), p(a1, b1, z1), p(a0, b1, z1)], top, topMade, [[a0, b0], [a1, b0], [a1, b1], [a0, b1]], seed);
    if (under) this.face([p(a0, b1, z0), p(a1, b1, z0), p(a1, b0, z0), p(a0, b0, z0)], tint, made);
  }
}
// The places of a box's own ways: along its long side, to the left of that, and up, m over the sphere.
const placesOf = (b) => (a, c, z) => [b.x + b.hx * a - b.hy * c, b.y + b.hy * a + b.hx * c, z];

const PLASTER = [[0.72, 0.69, 0.63], [0.66, 0.60, 0.50], [0.70, 0.66, 0.60], [0.62, 0.55, 0.44]], TIMBER = [[0.115, 0.066, 0.036], [0.155, 0.095, 0.052], [0.085, 0.052, 0.032]], SLATE = [[0.160, 0.166, 0.178], [0.195, 0.158, 0.132], [0.138, 0.128, 0.122]];
const PALE = [0.56, 0.545, 0.51], STONE = [0.30, 0.285, 0.26], RED = [0.42, 0.035, 0.03];

// A house: walls up to its eaves, plaster below and timber above, a roof that leans in from there to the box's top, and a chimney.
function house(M, b, k, { stone = false, wood = false, white = false } = {}) {
  const p = placesOf(b), L = b.long / 2, W = b.wide / 2, foot = b.low, rise = Math.min(0.46 * b.wide, (b.top - b.low) * 0.42), eaves = b.top - rise, over = 0.75, seed = k;
  const plaster = stone ? STONE : white ? [0.80, 0.78, 0.74] : PLASTER[Math.floor(chance(k, 1) * PLASTER.length)], timber = TIMBER[Math.floor(chance(k, 2) * TIMBER.length)], slate = SLATE[Math.floor(chance(k, 3) * SLATE.length)];
  const mid = wood ? foot + 1.4 : stone || white ? eaves : foot + 1 + (eaves - foot - 1) * (0.42 + 0.16 * chance(k, 4)), lower = wood ? STONE : plaster, upper = timber;
  M.box(p, [-L, -W, foot], [L, W, mid], lower, wood ? MADE.plain : MADE.wall, { top: null, seed });
  if (mid < eaves) M.box(p, [-L - 0.05, -W - 0.05, mid], [L + 0.05, W + 0.05, eaves], upper, MADE.wood, { top: null, seed });
  for (const s of [-1, 1]) {   // the gables, and the two sides of the roof over them
    const g = [p(s * L, -s * W, eaves), p(s * L, s * W, eaves), p(s * L, 0, b.top - 0.25)];
    M.face(g, white || stone ? lower : upper, white || stone ? MADE.plain : MADE.wood, [[-W, 0], [W, 0], [0, rise]], seed);
    const low = eaves - (over * rise) / W, e = [p(-s * (L + over), -s * (W + over), low), p(s * (L + over), -s * (W + over), low), p(s * (L + over), 0, b.top), p(-s * (L + over), 0, b.top)], up = Math.hypot(W + over, b.top - low);
    M.face(e, slate, MADE.roof, [[-L, 0], [L, 0], [L, up], [-L, up]], seed);
    M.face([e[3], e[2], e[1], e[0]].map((q) => [q[0], q[1], q[2] - 0.22]), mix(slate, TIMBER[0], 0.5));   // and from below
  }
  if (!wood && !white) {
    const c = (chance(k, 5) - 0.5) * L;
    M.box(p, [c - 0.45, 0.8, eaves], [c + 0.45, 1.7, b.top + 0.0], stone ? STONE : PLASTER[2]);
    if (stone || chance(k, 6) < 0.55) { const top = p(c, 1.25, b.top + 0.2); M.smoke.push(top[0] - M.x, top[1] - M.y, top[2], k); }   // somebody is at home, and has a fire in
  }
}

function boat(M, b, k) {
  const p = placesOf(b), L = b.long / 2, W = b.wide / 2, z0 = b.low + 0.35, z1 = b.low + 1.15, hull = [[0.60, 0.58, 0.54], [0.05, 0.13, 0.24], [0.36, 0.07, 0.04]][k % 3];
  const ring = (z, l, w) => [p(-l, -w, z), p(l * 0.45, -w, z), p(l, 0, z + (z === z1 ? 0.2 : 0)), p(l * 0.45, w, z), p(-l, w, z)], lo = ring(z0, L * 0.86, W * 0.7), hi = ring(z1, L, W);
  for (let i = 0; i < 5; i++) { const j = (i + 1) % 5; M.face([lo[i], lo[j], hi[j], hi[i]], hull); }
  M.face([hi[0], hi[1], hi[3], hi[4]], TIMBER[1]);
  M.face([hi[1], hi[2], hi[3]], TIMBER[1]);
  if (k % 3 !== 2) M.box(p, [-L * 0.35, -W * 0.55, z1], [L * 0.2, W * 0.55, b.top], [0.68, 0.67, 0.64], MADE.plain, { top: [0.5, 0.5, 0.5] });
}

/** The arch's line, from its boxes: places along the deck's way, m from its middle, and how high the rib's middle is there. */
export function archOf(site) {
  const deck = site.boxes.find((b) => b.kind === 'deck'), half = 2.2;
  const pieces = site.boxes.filter((b) => b.kind === 'arch').map((b) => ({ u: (b.x - deck.x) * deck.hx + (b.y - deck.y) * deck.hy, l: b.long, lo: b.low + half, hi: b.top - half })).sort((a, b) => a.u - b.u);
  const crown = pieces.reduce((a, b) => (b.hi > a.hi ? b : a)).u, line = [];
  pieces.forEach((p, i) => { const up = p.u < crown + 0.1; if (!i) line.push([p.u - p.l / 2, up ? p.lo : p.hi]); line.push([p.u + p.l / 2, up ? p.hi : p.lo]); });
  return { deck, half, line, wide: site.boxes.find((b) => b.kind === 'arch').wide };
}

function bridge(M, site, wallsAt) {
  const { deck, half, line, wide } = archOf(site), p = placesOf(deck), L = deck.long / 2, W = deck.wide / 2;
  // the deck: a slab with its edges out over it, a low parapet on each side, and the track between
  M.box(p, [-L, -W, deck.top - 1.5], [L, W, deck.top - 0.5], PALE, MADE.plain, { top: [0.17, 0.16, 0.15], topMade: MADE.rails, under: true });
  M.box(p, [-L, -W + 1.3, deck.low], [L, W - 1.3, deck.top - 1.5], mix(PALE, [0.4, 0.39, 0.37], 0.4), MADE.plain, { top: null, under: true });
  for (const s of [-1, 1]) M.box(p, [-L, s * (W - 0.2) - 0.2, deck.top - 0.5], [L, s * (W - 0.2) + 0.2, deck.top + 0.6], PALE);
  // the arch, thinner at its crown than at its feet
  const w = wide / 2, side = (i) => { const a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]), q = Math.abs(line[i][0]) / 210, h = half * (0.72 + 0.4 * q); return { n: [-(b[1] - a[1]) / l, (b[0] - a[0]) / l], h }; };
  for (let i = 0; i + 1 < line.length; i++) {
    const at = (j, up, c) => { const s = side(j); return p(line[j][0] + s.n[0] * s.h * up, c, line[j][1] + s.n[1] * s.h * up); };
    M.face([at(i, 1, -w), at(i + 1, 1, -w), at(i + 1, 1, w), at(i, 1, w)], PALE);
    M.face([at(i, -1, w), at(i + 1, -1, w), at(i + 1, -1, -w), at(i, -1, -w)], mix(PALE, [0.36, 0.35, 0.33], 0.35));
    M.face([at(i, -1, -w), at(i + 1, -1, -w), at(i + 1, 1, -w), at(i, 1, -w)], PALE);
    M.face([at(i + 1, -1, w), at(i, -1, w), at(i, 1, w), at(i + 1, 1, w)], PALE);
  }
  // its columns, each two posts with a cross-piece at the top
  for (const b of site.boxes) if (b.kind === 'column') {
    const q = placesOf(b), a = b.long / 2, c = b.wide / 2;
    for (const s of [-1, 1]) M.box(q, [-a, s * (c - 0.7) - 0.7, b.low - 2], [a, s * (c - 0.7) + 0.7, b.top], PALE, MADE.plain, { top: null });
    M.box(q, [-a, -c, b.top - 1.6], [a, c, b.top], PALE, MADE.plain, { under: true });
  }
  // where it goes into the rock: a stone frame about a black mouth
  wallsAt.forEach((u, k) => {
    const s = k ? 1 : -1, z = deck.top - 0.5, a0 = Math.min(s * (Math.abs(u) - 5), s * (Math.abs(u) + 6)), a1 = Math.max(s * (Math.abs(u) - 5), s * (Math.abs(u) + 6));
    for (const c of [-1, 1]) M.box(p, [a0, c * 4.6 - 1.1, z - 2], [a1, c * 4.6 + 1.1, z + 7.4], STONE);
    M.box(p, [a0, -5.7, z + 6.6], [a1, 5.7, z + 9.4], STONE, MADE.plain, { under: true });
    const m = s * (Math.abs(u) - 1.5);
    M.face(s > 0 ? [p(m, 3.5, z), p(m, -3.5, z), p(m, -3.5, z + 6.6), p(m, 3.5, z + 6.6)] : [p(m, -3.5, z), p(m, 3.5, z), p(m, 3.5, z + 6.6), p(m, -3.5, z + 6.6)], [0.004, 0.004, 0.005]);
  });
}

/** One place's shape. wallsAt: for the bridge, how far along its deck the rock is met at each end. Positions are from the place's own x and y. */
export function shapeOf(site, wallsAt = null) {
  const M = new Mesh(site.x, site.y);
  if (site.boxes.some((b) => b.kind === 'deck')) bridge(M, site, wallsAt);
  const tower = site.boxes.find((b) => b.kind === 'tower'), spire = site.boxes.find((b) => b.kind === 'spire');
  site.boxes.forEach((b, k) => {
    if (b.kind === 'house') house(M, b, k);
    if (b.kind === 'barn') house(M, b, k, { wood: true });
    if (b.kind === 'church') house(M, b, k, { white: true });
    if (b.kind === 'hut' || b.kind === 'refuge') house(M, b, k, { stone: b.kind === 'hut', wood: b.kind === 'refuge' });
    if (b.kind === 'boat') boat(M, b, k);
    if (b.kind === 'stage') {
      const p = placesOf(b), L = b.long / 2, W = b.wide / 2;
      M.box(p, [-L, -W, b.top - 0.35], [L, W, b.top - 0.05], TIMBER[1], MADE.wood, { under: true });
      for (let a = -L + 1; a < L; a += 5.5) for (const s of [-1, 1]) M.box(p, [a - 0.14, s * W - 0.14, b.low], [a + 0.14, s * W + 0.14, b.top + 0.0], TIMBER[0]);
    }
    if (b.kind === 'hut' || b.kind === 'refuge') {   // a flag before it
      const p = placesOf(b), a = b.long / 2 + 3, z = b.low + 1;
      M.box(p, [a - 0.07, -0.07, z - 1.5], [a + 0.07, 0.07, b.top + 0.5], [0.5, 0.5, 0.5]);
      M.face([p(a, 0, b.top - 1.1), p(a + 2.4, 0.3, b.top - 1.2), p(a + 2.4, 0.3, b.top + 0.2), p(a, 0, b.top + 0.4)], RED);
      M.face([p(a, 0, b.top + 0.4), p(a + 2.4, 0.3, b.top + 0.2), p(a + 2.4, 0.3, b.top - 1.2), p(a, 0, b.top - 1.1)], RED);
    }
  });
  if (tower) {   // a white tower, its clock's faces, and a pointed roof up to the spire's tip
    const p = placesOf(tower), L = tower.long / 2, W = tower.wide / 2, z = tower.top, tip = spire ? spire.top : z + 10;
    M.box(p, [-L, -W, tower.low], [L, W, z], [0.80, 0.78, 0.74], MADE.plain, { top: null });
    const o = 0.35, c = [[-L - o, -W - o], [L + o, -W - o], [L + o, W + o], [-L - o, W + o]];
    c.forEach(([a, b], i) => { const [q, r] = c[(i + 1) % 4]; M.face([p(a, b, z - 0.3), p(q, r, z - 0.3), p(0, 0, tip)], [0.150, 0.255, 0.215], MADE.roof, [[-L, 0], [L, 0], [0, 11]], -1); });   // copper gone green, to steer by
    for (const s of [-1, 1]) {
      const ring = (r, d) => Array.from({ length: 12 }, (_, i) => { const t = (i / 12) * 2 * Math.PI; return p(s * r * Math.cos(t), -s * (W + d), z - 3.2 + r * Math.sin(t)); });
      M.face(ring(1.35, 0.06), [0.03, 0.04, 0.06]);
      M.face(ring(1.12, 0.10), [0.75, 0.70, 0.55]);
    }
  }
  return { pos: new Float32Array(M.pos), way: new Float32Array(M.way), tint: new Float32Array(M.tint), stuff: new Float32Array(M.stuff), idx: new Uint32Array(M.idx), smoke: new Float32Array(M.smoke) };   // smoke: the chimneys that have some, [x, y] from the site's middle, z, and a number
}

/** The train: four cars, 72 m of it, its middle at nought, along the deck's way, its wheels at the track. */
export const TRAIN = { long: 72, every: 95, speed: 17 };
export function trainOf(deck) {
  const M = new Mesh(deck.x, deck.y), p = placesOf(deck), z = deck.top - 0.5;
  for (let k = 0; k < 4; k++) {
    const a = -TRAIN.long / 2 + k * 18 + 0.35, b = a + 17.3;
    M.box(p, [a, -1.4, z + 0.55], [b, 1.4, z + 1.9], RED);
    M.box(p, [a, -1.4, z + 1.9], [b, 1.4, z + 2.8], [0.02, 0.025, 0.03], MADE.wall, { seed: -1 });
    M.box(p, [a, -1.4, z + 2.8], [b, 1.4, z + 3.5], RED, MADE.plain, { top: [0.33, 0.33, 0.33] });
    M.box(p, [a + 1.5, -1.2, z + 0.1], [b - 1.5, 1.2, z + 0.55], [0.03, 0.03, 0.03]);
  }
  return { pos: new Float32Array(M.pos), way: new Float32Array(M.way), tint: new Float32Array(M.tint), stuff: new Float32Array(M.stuff), idx: new Uint32Array(M.idx) };
}
/** How far along the deck its middle is at a time, m, or null while it is in the mountain: it goes one way and then the other. */
export function trainAt(t, long) {
  const run = Math.floor(t / TRAIN.every), a = (t - run * TRAIN.every) * TRAIN.speed - (long + TRAIN.long) / 2;
  return a > (long + TRAIN.long) / 2 ? null : run % 2 ? -a : a;
}
