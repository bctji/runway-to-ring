// Architecture in metres on the rotating floor. A single indexed surface per batch.
// Positive X follows the floor, Y rises towards the hub, Z crosses the valley. MIT.
import { RING } from './core.js';

export const TAU = 2 * Math.PI;
const R = RING.floor;
export const SKIN = {
  office: 0, home: 1, gallery: 2, lobby: 3, plate: 4, roof: 5, garden: 6,
  lamp: 8, pool: 7, orb: 9, glasshouse: 10, metal: 11, fin: 12, beacon: 13, lift: 14,
};
export const steel = [0.23, 0.29, 0.35], dark = [0.045, 0.064, 0.083], stone = [0.56, 0.52, 0.41];
const unit = ([x, y, z]) => { const d = Math.hypot(x, y, z) || 1; return [x / d, y / d, z / d]; };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

// The wheel turns about the local X axis. Cabins move about the same point but stay
// upright. The last two components of the surface coordinates carry the initial offset.
export const WHEEL_SPEED = TAU / 88;
export class Block {
  constructor(tier) {
    this.tier = tier;
    this.position = []; this.normal = []; this.rect = []; this.paint = []; this.seed = []; this.index = [];
  }

  begin(site) {
    this.site = site;
    this.s = site.s / R;
    this.sn = Math.sin(this.s); this.cs = Math.cos(this.s);
    // The chord at the roof lies above the curve. Leave room for its rise too.
    this.X = site.l * 0.493; this.Z = site.w * 0.493;
    this.Y = site.h - this.X * this.X / (2 * (R - site.h)) - 0.06;
    this.motion = null;
  }

  point([x, y, z]) {
    const a = x / R, s = a * (1 - a * a / 6), c = 1 - a * a * (0.5 - a * a / 24);
    return [(R - y) * (this.sn * c + this.cs * s), this.site.c + z, (R - y) * (this.cs * c - this.sn * s)];
  }

  // Face texture coordinates in metres, rounded normals on a dome, flat ones elsewhere.
  face(p, kind, tint, uv = null, normals = null) {
    const start = this.seed.length, v = p.map((q) => this.point(q)), end = p.length - 1;
    const n = unit(cross(sub(v[1], v[0]), sub(v[end], v[0])));
    const w = dist(p[0], p[1]), h = dist(p[0], p[end]), m = this.motion;
    const id = m ? this.s + (m.cabin ? 10 : 2) : this.site.seed;
    for (let i = 0; i <= end; i++) {
      this.position.push(...v[i]);
      if (normals) {
        const [x, y, z] = normals[i];
        this.normal.push(this.cs * x - this.sn * y, z, -this.sn * x - this.cs * y);
      } else this.normal.push(...n);
      const u = uv ? uv[i][0] : (i === 1 || i === 2 ? w : 0), t = uv ? uv[i][1] : (i > 1 ? h : 0);
      this.rect.push(u, t, m ? (m.cabin ? m.cabin[1] : p[i][1]) - m.y : w, m ? (m.cabin ? m.cabin[2] : p[i][2]) : h);
      this.paint.push(Math.round(tint[0] * 255), Math.round(tint[1] * 255), Math.round(tint[2] * 255), kind);
      this.seed.push(id);
      if (i >= 2) this.index.push(start, start + i - 1, start + i);
    }
  }

  // A chamfered or elliptical cross section, with different shoulders at the top.
  mass(x, z, X, Z, base, top, kind, tint, cut = 0, roof = SKIN.roof, scale = 1, sides = 0, dx = 0, dz = 0) {
    const a = Math.min(X, Z) * cut;
    const plan = sides ? Array.from({ length: sides }, (_, i) => [X * Math.sin(i * TAU / sides), Z * Math.cos(i * TAU / sides)])
      : a ? [[-X+a,Z],[X-a,Z],[X,Z-a],[X,-Z+a],[X-a,-Z],[-X+a,-Z],[-X,-Z+a],[-X,Z-a]]
        : [[-X,Z],[X,Z],[X,-Z],[-X,-Z]];
    const floor = plan.map(([u, v]) => [x + u, base, z + v]);
    const cap = plan.map(([u, v]) => [x + u * scale + dx, top, z + v * scale + dz]);
    for (let i = 0; i < plan.length; i++) {
      const j = (i + 1) % plan.length;
      this.face([floor[i],floor[j],cap[j],cap[i]], kind, tint);
    }
    const cover = (p, type, rgb) => this.face(p, type, rgb, p.map(([u,,v]) => [u - x + X, v - z + Z]));
    if (roof !== null) cover(cap, roof, roof === SKIN.roof ? steel : tint);
    if (base > 0) cover(floor.reverse(), SKIN.metal, dark);
  }

  // A rail, cable or strut. All lengths including the thickness are physical metres.
  beam(a, b, r, style, tint, sides = 4) {
    const d = unit(sub(b, a)), u = unit(cross(d, Math.abs(d[1]) < 0.9 ? [0,1,0] : [0,0,1])), v = cross(d, u);
    const at = (i) => {
      const c = r * Math.cos(i * TAU / sides), s = r * Math.sin(i * TAU / sides);
      return [a,b].map((p) => [p[0]+c*u[0]+s*v[0],p[1]+c*u[1]+s*v[1],p[2]+c*u[2]+s*v[2]]);
    };
    let left = at(0);
    for (let i = 1; i <= sides; i++) {
      const right = at(i);
      this.face([left[0],right[0],right[1],left[1]], style, tint);
      left = right;
    }
  }

  dome(x, y, z, rx, ry, rz, kind, tint, sphere = false) {
    const n = [24,32,44,52][this.tier], rows = sphere ? n / 2 : Math.ceil(n / 5);
    const row = (j) => {
      const b = (sphere ? 2 * j / rows - 1 : j / rows) * Math.PI * 0.4998;
      return Array.from({ length: n + 1 }, (_, i) => {
        const a = (i % n) * TAU / n, u = Math.sin(a) * Math.cos(b), v = Math.sin(b), w = Math.cos(a) * Math.cos(b);
        return { p: [x+u*rx,y+v*ry,z+w*rz], n: unit([u/rx,v/ry,w/rz]), uv: [i/n,j/rows] };
      });
    };
    let low = row(0);
    for (let j = 1; j <= rows; j++) {
      const high = row(j);
      for (let i = 0; i < n; i++) {
        const band = [low[i],low[i+1],high[i+1],high[i]];
        this.face(band.map((v) => v.p), kind, tint, band.map((v) => v.uv), band.map((v) => v.n));
      }
      low = high;
    }
  }
}
