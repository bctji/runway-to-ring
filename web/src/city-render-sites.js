// City silhouettes. Each cluster, including the crosswalks high between towers, stands
// entirely inside a single occupied plot. Fractions refer to that plot's half-spans. MIT.
import { SKIN as M, TAU, steel, stone, dark } from './city-render-mesh.js';

// Reflected glass, structural trim and luminous trim, in linear colour.
const colours = {
  gateway: [[0.08,0.21,0.29],[0.64,0.70,0.75],[0.19,0.90,0.91]],
  exchange: [[0.07,0.19,0.25],[0.37,0.46,0.51],[0.31,0.81,1.0]],
  riviera: [[0.045,0.31,0.30],[0.89,0.77,0.56],[1,0.54,0.19]],
  spectacle: [[0.17,0.10,0.26],[0.46,0.27,0.39],[1,0.14,0.39]],
  arcades: [[0.13,0.18,0.23],[0.52,0.23,0.105],[1,0.41,0.085]],
  conservatory: [[0.04,0.24,0.19],[0.61,0.74,0.57],[0.57,1,0.43]],
  academy: [[0.05,0.17,0.31],[0.73,0.73,0.71],[1,0.36,0.07]],
  homestead: [[0.25,0.18,0.11],[0.57,0.35,0.21],[1,0.61,0.26]],
};
const aqua = [0.04,0.83,1], coral = [1,0.15,0.27], gold = [1,0.61,0.20], green = [0.12,0.36,0.076];
function palette({ zone, seed }) {
  const [glass,trim,light] = colours[zone];
  if (zone === 'arcades' && seed < 0.37) return [[0.062,0.24,0.29],[0.14,0.36,0.35],aqua];
  if (zone === 'homestead') {
    if (seed < 0.34) return [[0.20,0.17,0.115],[0.75,0.67,0.48],gold];
    if (seed > 0.66) return [[0.102,0.166,0.17],[0.40,0.16,0.071],[1,0.69,0.29]];
  }
  if (zone === 'exchange') {
    if (seed < 0.21) return [[0.27,0.19,0.095],[0.50,0.34,0.19],gold];
    if (seed > 0.77) return [[0.085,0.105,0.165],stone,[0.8,0.88,1]];
    if (seed > 0.51) return [[0.025,0.175,0.16],steel,[0.13,1,0.69]];
  }
  return [glass,trim,zone === 'spectacle' && seed < 0.45 ? aqua : light];
}

// A two-storey street front, with a terrace that meets the varying ground.
function base(g, glass, trim, pct = 0.16) {
  const h = g.Y * pct;
  g.mass(0,0,g.X,g.Z,-3.6,h,M.lobby,glass,0.18);
  g.mass(0,0,g.X,g.Z,h,h+0.78,M.plate,trim,0.15);
  return h + 0.78;
}

// The Exchange. A paired headquarters across a high open slot, a stepping tower,
// or a single faceted curtain wall with a tilted crown and outriggers.
function towers(g, glass, trim, lamp) {
  const { X:x,Z:z,Y:y,site:b } = g, r = b.seed;
  const foot = base(g,glass,trim,0.105);
  if ((b.w > 72 && b.h > 120) || (r < 0.25 && b.kind === 'tower')) {
    for (const side of [-1,1]) {
      const h = side > 0 ? 0.80+r*0.06 : 0.995, c = side*z*0.62;
      g.mass(0,c,x*0.82,z*0.34,foot,y*h,M.office,glass,0.37,M.roof,0.88);
      g.mass(0,c,x*0.74,z*0.31,y*h-2.5,y*h-1.3,M.lamp,lamp,0.37,null);
      g.mass(-x*0.63,c,x*0.13,z*0.13,foot,y*h, M.fin,trim);
    }
    for (const h of [0.31,0.695]) {
      g.mass(0,0,x*0.38,z*0.41,y*h,y*h+6,M.lobby,glass);
      g.mass(0,0,x*0.405,z*0.41,y*h-0.8,y*h,M.lamp,lamp,0,M.metal);
    }
    for (const sign of [-1,1]) {
      const height = y * (sign > 0 ? 0.80+r*0.06 : 0.995);
      g.beam([x*0.83,foot,z*0.59*sign],[x*0.73,height-1,z*0.59*sign],0.83,M.lamp,lamp);
    }
  } else if (b.kind === 'office' && r < 0.45) {
    // Pulled-apart volumes around a bronze service core, each with a planted roof.
    g.mass(-x*0.07,0,x*0.25,z*0.41,foot,y,M.fin,trim,0.2,M.metal);
    for (const side of [-1,1]) {
      const h = y*(side > 0 ? 0.953 : 0.58+r*0.40);
      g.mass(x*0.46*side,-z*side*0.12,x*0.438,z*0.77,foot,h,M.office,glass,0.22,M.garden);
      g.mass(x*0.46*side,-z*side*0.12,x*0.46,z*0.80,h-1.55,h-0.65,M.lamp,lamp,0.22,null);
    }
  } else if (r > 0.61) {
    for (let i = 0; i < 3; i++) {
      const factor = 0.93 - i*0.135, bottom = i ? y*(0.18+0.26*i) : foot, top = y*(0.44+0.26*i);
      g.mass(i*x*0.068,0,x*factor,z*factor,bottom,top,M.office,glass,0.24);
      g.mass(i*x*0.068,0,x*(factor+0.02),z*(factor+0.02),top-1.3,top,M.lamp,lamp,0.24,M.metal);
    }
    g.mass(-x*0.62,0,x*0.16,z*0.29,foot,y,M.fin,trim);
  } else {
    const sides = r > 0.47 ? (g.tier ? 14 : 10) : 0, a = r > 0.34 ? 0.74 : 0.93;
    g.mass(0,0,x*0.85,z*0.88,foot,y*0.90,M.office,glass,0.27,M.metal,a,sides,x*0.04);
    g.mass(x*0.04,0,x*0.86*a,z*0.89*a,y*0.9,y*0.911,M.lamp,lamp,0.27,M.metal,1,sides);
    g.mass(x*0.04,0,x*0.84*a,z*0.87*a,y*0.911,y,M.fin,trim,0.28,M.metal,0.53,sides,-x*0.29);
    if (b.kind === 'tower') {
      for (const side of [-1,1]) {
        const at = (h) => [x*(0.85-(1-a)*0.85*h+0.04*h),y*(0.13+0.76*h),side*z*0.59*(1-(1-a)*h)];
        g.beam(at(0),at(1),0.72,M.metal,trim);
      }
    }
  }
  // Express lift in an exposed double shaft, visible from the approach.
  if (b.h > 92 && (r < 0.23 || r > 0.44)) {
    const pair = (b.w > 72 && b.h > 120) || (r < 0.25 && b.kind === 'tower');
    const cap = pair ? 0.91 : (r > 0.61 ? 0.78 : 0.89);
    const shaft = pair ? -z*0.62 : b.kind === 'office' && r<0.45 ? -z*0.12 : 0;
    g.mass(x*0.78,shaft,x*0.18,3.4,foot,y*cap,M.lift,lamp,0.16,M.metal);
  }
  if (r>0.61 && b.w<=72) {
    g.mass(0,0,x*0.29,z*0.23,y*0.96,y*0.99,M.fin,steel,0.15,M.metal);
    g.mass(0.31*x,z*0.26,x*0.115,z*0.10,y*0.96,y*0.985,M.plate,trim);
  }
  if (b.h > 120) {
    const xx = r > 0.61 ? -0.61*x : -0.28*x, zz = (b.kind === 'tower' && r < 0.25) || b.w > 72 ? -z*0.62 : 0;
    const roofX = b.kind === 'office' && r < 0.45 ? -x*0.10 : xx;
    g.mass(roofX,zz,0.65,0.65,y-2.7,y,M.beacon,coral,0,M.beacon);
  }
}

// A restaurant and interrupted halo round a tapered needle.
function spire(g, glass, trim, lamp) {
  const { X:x,Z:z,Y:y } = g, n = g.tier ? 20 : 12;
  const foot = base(g,glass,trim);
  g.mass(0,0,x*0.52,z*0.52,foot,y*0.69,M.fin,trim,0,M.metal,0.44,8);
  g.mass(0,0,x*0.33,z*0.33,y*0.60,y*0.68,M.plate,trim,0,M.metal,2.8,n);
  g.mass(0,0,x*0.94,z*0.94,y*0.68,y*0.749,M.lobby,glass,0,M.roof,0.93,n);
  g.mass(0,0,x*0.97,z*0.97,y*0.746,y*0.759,M.lamp,lamp,0,M.lamp,1,n);
  g.mass(0,0,x*0.35,z*0.35,y*0.759,y*0.84,M.fin,steel,0,M.roof,0.5,n);
  g.mass(0,0,2,2,y*0.84,y-1.6,M.metal,stone,0,M.metal,0.22,6);
  g.mass(0,0,0.85,0.85,y-1.6,y,M.beacon,coral,0,M.beacon);
}

function resort(g, glass, trim, lamp) {
  const { X:x,Z:z,Y:y,site:b } = g, side = Math.sign(b.c), tiers = b.zone === 'gateway' ? 3 : 4;
  const foot = base(g,glass,trim,0.18);
  const curved = b.seed > 0.47 && b.zone !== 'gateway' ? (g.tier ? 14 : 10) : 0;
  const step = (y-foot-1.2)/tiers;
  for (let i = 0; i < tiers; i++) {
    const k = i/tiers, h = foot+i*step, end = h+step, a = (0.91-0.21*k)*x, d = (0.88-0.39*k)*z;
    g.mass(0,side*k*z*0.37,a,d,h,end-1.1,M.gallery,glass,0.43,null,1,curved);
    g.mass(0,side*k*z*0.37,a+x*0.043,d+z*0.063,end-1.1,end,M.plate,trim,0.43,i%2 ? M.garden : M.roof,1,curved);
  }
  g.mass(0,side*z*0.24,x*0.53,z*0.23,y-1.2,y,M.metal,trim,0.5,b.zone === 'gateway' ? M.metal : M.pool,1,curved);
  if (b.zone === 'gateway') {
    // Sculpted roofs of the departure halls, visibly aiming down the strip.
    for (const sign of [-1,1]) {
      const k = sign*x*0.54;
      g.beam([k,0.46*y,-side*z*0.90],[k,0.86*y,-side*z*0.45],1.08,M.plate,trim);
      g.beam([k,0.86*y,-side*z*0.45],[k,y-1.4,side*z*0.56],1.08,M.plate,trim);
    }
  }
  if (b.zone === 'gateway') g.mass(0,-side*z*0.941,x*0.57,0.6,foot+0.12,foot+1.3,M.lamp,lamp,0,M.lamp);
}

function village(g, glass, trim, lamp) {
  const { X:x,Z:z,Y:y,site:b } = g, arc = b.zone === 'arcades';
  const podium = base(g,glass,trim,arc ? 0.27 : 0.23);
  for (const side of [-1,1]) {
    const u = side * x * 0.52, high = y * (side < 0 ? 0.90 : 0.54 + b.seed * 0.35);
    const k = b.seed < 0.40 ? side*0.16*z : 0, d = k ? 0.70*z : 0.89*z;
    g.mass(u,k,x*0.39,d,podium,high,M.home,trim,0.1,M.garden);
    if (arc || b.seed > 0.67) g.mass(u,k,x*0.28,z*0.44,high,high+0.086*y,M.gallery,glass,0.14,M.roof);
    else {
      // A tiled saddle roof with end gables amongst the planted terraces.
      const p = (dx,dz,h) => [u+x*dx,high+h*y,k+d*dz];
      const ridge = [p(0,-0.95,0.09),p(0,0.95,0.09)];
      for (const sign of [-1,1]) {
        const e = [p(0.393*sign,-0.95,0),p(0.393*sign,0.95,0)];
        const roof = [e[0],e[1],ridge[1],ridge[0]];
        g.face(sign > 0 ? roof.reverse() : roof,M.plate,[0.42,0.105,0.043]);
        const end = [p(-0.393,sign*0.95,0),p(0.393,sign*0.95,0),p(0,sign*0.95,0.09)];
        g.face(sign > 0 ? end : end.reverse(),M.metal,trim);
      }
    }
    if (arc) {
      const ledge = high*0.72;
      g.mass(u,0,x*0.445,z*0.95,ledge,ledge+1.6,M.plate,stone,0.1);
      g.mass(u,0,x*0.438,z*0.94,ledge-0.61,ledge,M.lamp,lamp,0.08,null);
    }
  }
  if (arc) {
    g.mass(0,z*0.27,x*0.17,z*0.29,y*0.42,y*0.54,M.lobby,glass);
    const face = -Math.sign(b.c);
    g.mass(-x*0.57,face*z*0.88,x*0.12,z*0.08,podium,y*0.85,M.fin,dark);
    g.mass(-x*0.57,face*z*0.963,x*0.075,z*0.012,podium,y*0.81,M.lamp,lamp);
  }
}

// Large public terraces stepping over a glazed market. The projecting bands are
// continuous across the deep atrium. The upper buildings face opposite ends.
function market(g, glass, trim, lamp) {
  const { X:x,Z:z,Y:y,site:b } = g;
  const h = base(g,glass,trim,0.20);
  for (const side of [-1,1]) {
    const c = z*0.56*side;
    g.mass(0,c,x*0.81,z*0.29,h,y*0.65,M.lobby,glass);
    g.mass(-side*x*0.28,c,x*0.52,z*0.345,y*0.65,y*(side>0 ? 1 : 0.83),M.home,trim,0.22,M.garden);
  }
  for (const k of [0.32,0.48,0.63]) {
    g.mass(0,0,x*0.93,z*0.95,k*y,k*y+1.5,M.plate,trim,0.26,M.metal);
    g.mass(0,0,x*0.925,z*0.941,k*y-0.51,k*y,M.lamp,lamp,0.26,null);
  }
  g.mass(0,0,x*0.62,z*0.41,0.645*y,0.715*y,M.gallery,glass,0.29,M.pool);
}

function winterGarden(g, glass, trim, lamp) {
  const { X:x,Z:z,Y:y,site:b } = g;
  const h = base(g,glass,trim,0.24);
  const ring = b.kind === 'dome', tall = (y-h)*(ring ? 1 : 0.65);
  if (!ring) {
    g.mass(0,0,x*0.94,z*0.94,h,y-tall,M.gallery,glass,0.46,M.garden,0.86);
    g.mass(0,0,x*0.8,z*0.8,y-tall-2,y-tall,M.lamp,lamp,0.46,M.garden);
  }
  const rx = x*(ring ? 0.97 : 0.7), rz = z*(ring ? 0.97 : 0.69);
  g.dome(0,y-tall,0,rx,tall,rz,M.glasshouse,green);
  if (ring && g.tier) for (const side of [-1,1]) {
    const p = (i) => [side*rx*0.44,y-tall+tall*0.914*Math.sin(i*Math.PI/16),rz*0.914*Math.cos(i*Math.PI/16)];
    for (let i=0;i<16;i++) g.beam(p(i),p(i+1),0.64,M.metal,trim);
  }
}

// The aeronautical museum. Broad, folded galleries and a delta balanced on a pylon.
function museum(g, glass, trim, lamp) {
  const { X:x,Z:z,Y:y } = g;
  const h = base(g,glass,trim,0.22);
  for (const side of [-1,1]) g.mass(0,side*z*0.41,x*0.79,z*0.4,h,y*0.55,M.lobby,glass,0.30,M.plate,1.13,0,side*x*0.06);
  g.mass(0,0,x*0.12,z*0.2,h,y*0.86,M.fin,trim,0.15);
  const nose = [-0.91*x,0.98*y,0], tail = [0.74*x,0.74*y,0];
  for (const side of [-1,1]) {
    const tip = [0.86*x,0.92*y,side*0.91*z], a = [0,0.90*y,0];
    for (const tri of [[nose,a,tip],[a,tail,tip]]) {
      g.face(tri,M.metal,stone); g.face(tri.reverse(),M.metal,steel);
    }
    g.beam(nose,tip,0.62,M.lamp,lamp);
  }
  g.beam(nose,tail,1.3,M.plate,trim,8);
}

function event(g, glass, trim, lamp) {
  const { X:x,Z:z,Y:y,site:b } = g;
  const h = base(g,glass,trim,0.22);
  const sides = b.seed > 0.5 ? 8 : 14;
  g.mass(0,0,x*0.75,z*0.75,h,y*0.49,M.fin,trim,0,M.metal,1.24,sides);
  g.mass(0,0,x*0.93,z*0.93,y*0.49,y*0.82,M.office,glass,0,M.metal,0.91,sides);
  g.mass(0,0,x*0.86,z*0.86,y*0.82,y*0.85,M.lamp,lamp,0,M.lamp,1,sides);
  g.mass(0,0,x*0.84,z*0.84,y*0.85,y,M.plate,trim,0,M.roof,0.45,sides);
}

function globe(g, glass, trim, lamp) {
  const { X:x,Z:z,Y:y } = g, r = Math.min(x,z,y*0.449);
  base(g,glass,trim,0.11);
  g.mass(0,0,x*0.61,z*0.61,y*0.11,y*0.19,M.fin,steel,0,M.metal,0.84,20);
  g.mass(0,0,x*0.59,z*0.59,y*0.176,y*0.188,M.lamp,lamp,0,M.lamp,1,20);
  g.dome(0,y-r,0,r,r,r,M.orb,aqua,true);
}

function wheel(g, glass, trim, lamp) {
  const { X:x,Z:z,Y:y } = g, mid = 0.535*y, r = Math.min(0.421*y,0.86*z), n = g.tier ? 72 : 48;
  base(g,glass,trim,0.069);
  const pt = (a, scale=1, depth=0) => [depth,mid + r * scale * Math.sin(a),r * scale * Math.cos(a)];
  for (const side of [-1,1]) {
    for (const foot of [-1,1]) g.beam([side*x*0.81,y*0.06,foot*z*0.51],[side*x*0.54,mid,0],2.7,M.plate,stone,6);
    g.beam([side*x*0.54,mid,0],[side*x*0.61,mid,0],r*0.088,M.lamp,lamp,16);
  }
  g.beam([-x*0.57,mid,0],[x*0.57,mid,0],r*0.073,M.metal,trim,16);
  g.motion = { y: mid };
  for (let i = 0; i < n; i++) {
    const a = i*TAU/n, b = (i+1)*TAU/n;
    for (const sign of [-1,1]) {
      const d = sign * 3.65;
      g.beam(pt(a,1,d),pt(b,1,d),1.41,M.lamp,sign > 0 ? lamp : aqua);
      g.beam(pt(a,0.94,d),pt(b,0.94,d),0.78,M.metal,stone);
      g.beam(pt(a,0.94,d),pt(b,1,d),0.4,M.plate,steel,3);
    }
    if (i % (n / 24) === 0) {
      g.beam(pt(a,1,-4),pt(a,1,4),0.84,M.metal,steel);
      for (const sign of [-1,1]) g.beam(pt(a+0.18,0.068,sign*8),pt(a,0.95,sign*3.65),0.29,M.plate,stone,3);
    }
  }
  for (let i = 0; i < 24; i++) {
    const p = pt(i*TAU/24,1.029);
    g.motion = { y: mid, cabin: p };
    g.mass(0,p[2],4,2.85,p[1]-2.8,p[1]+2.4,M.lobby,glass,0.58,M.metal);
    g.mass(0,p[2],4.1,2.94,p[1]-2.99,p[1]-2.35,M.lamp,i%3 ? aqua : gold,0.58,M.lamp);
  }
}

export function buildSite(g, site) {
  g.begin(site);
  const name = site.kind, zone = site.zone;
  const make = name === 'sphere' ? globe : name === 'wheel' ? wheel : name === 'spire' ? spire
    : name === 'garden' || name === 'dome' ? winterGarden : name === 'museum' ? museum
    : name === 'theatre' ? event : name === 'hotel' ? resort
    : name === 'mall' && site.seed > 0.38 ? market
    : name === 'residence' || name === 'mall' || zone === 'homestead' ? village : towers;
  make(g,...palette(site));
}
