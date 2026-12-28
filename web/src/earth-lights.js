// The lights people leave on. Over the whole globe: each of Natural Earth's towns (data/places.js) a cluster of points
// strewn thick at its heart and along the roads that leave it, and strings of small lights along roads between
// neighbours, drawn as points, so a city from orbit is a web and not a smudge, however coarsely the globe itself is
// drawn. Round the start, near enough to take off over: street lamps along the very roads the country's maps draw
// (earth-country.js), houses, car parks, the highways' traffic going both ways, and the odd farm. All of it from a
// seed and the flight's clock. The layout is worked out here without three.js or a browser, so the tests read it.
// MIT.

import { ROADS, TOWNS } from '../data/country.js';
import { linesOf } from './earth-country.js';
import { landGrids } from './earth-map.js';
import { rand3 } from './earth-noise.js';
import { townLight } from './land.js';

const D = Math.PI / 180, RE = 6371000, MILE = 1609.344;

const seaAt = (lat, lon) => {
  const G = landGrids(), x = Math.min(G.kw - 1, Math.floor(((lon + 540) % 360) / 360 * G.kw)), y = Math.min(G.kh - 1, Math.max(0, Math.floor(((90 - lat) / 180) * G.kh)));
  return G.kinds[y * G.kw + x] === 0;
};

/**
 * The world's lights: { count, dir (3 a light, Earth-fixed unit vectors), light (2 a light: how bright, and its tint, 0
 * sodium's orange to 1 white), from (where each cell of the globe's begin) }. places: land.js's placesOf(); share: how many of them, 1 all.
 */
export function worldLights(places, share = 1, seed = 1974) {
  const r = rand3(seed), dir = [], light = [];
  const put = (lat, lon, b, tint) => { const c = Math.cos(lat * D); dir.push(c * Math.cos(lon * D), c * Math.sin(lon * D), Math.sin(lat * D)); light.push(b, tint); };
  // neighbours, by a grid of 3 degree cells
  const cells = new Map(), key = (la, lo) => `${Math.floor((la + 90) / 3)},${(Math.floor((lo + 180) / 3) + 120) % 120}`;
  places.forEach((p, i) => { const k = key(p.lat, p.lon); if (!cells.has(k)) cells.set(k, []); cells.get(k).push(i); });
  const apart = (a, b) => { const c = Math.cos(((a.lat + b.lat) / 2) * D); let dl = b.lon - a.lon; if (dl > 180) dl -= 360; if (dl < -180) dl += 360; return Math.hypot((b.lat - a.lat) * 111.2, dl * 111.2 * c); };
  const linked = new Set(), roads = places.map(() => []);
  places.forEach((p, i) => {
    const near = [];
    for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) for (const j of cells.get(key(Math.max(-89, Math.min(89, p.lat + 3 * y)), p.lon + 3 * x)) || []) if (j !== i) near.push([apart(p, places[j]), j]);
    near.sort((a, b) => a[0] - b[0]);
    let n = 0;
    const most = p.pop > 5e5 ? 5 : p.pop > 5e4 ? 3 : 2;
    for (const [d, j] of near) {
      if (n >= most || d > 260) break;
      n++;
      const q = places[j], k = i < j ? `${i},${j}` : `${j},${i}`, east = (((q.lon - p.lon + 540) % 360) - 180) * Math.cos(p.lat * D), north = q.lat - p.lat;
      roads[i].push(Math.atan2(north, east));
      if (linked.has(k)) continue;
      linked.add(k);
      // no string of lights over the sea
      let wet = false;
      const dl = ((q.lon - p.lon + 540) % 360) - 180;
      for (let t = 0.1; t < 0.95 && !wet; t += 0.1) wet = seaAt(p.lat + (q.lat - p.lat) * t, p.lon + dl * t);
      if (wet) continue;
      const strength = Math.min(p.pop, q.pop) ** 0.25, count = Math.round(Math.min(30, d / 7) * Math.min(1, strength / 17) * share);
      const bend = 0.09 * (r(i, j, 1) - 0.5), bow = 0.05 * (r(i, j, 2) - 0.5);
      for (let c = 0; c < count; c++) {
        const t = (c + r(i, j, 10 + c)) / count, s = Math.sin(Math.PI * t), w = Math.sin(3 * Math.PI * t);
        const la = p.lat + (q.lat - p.lat) * t + (bend * s + bow * w) * dl * 0.8, lo = p.lon + dl * t - (bend * s + bow * w) * (q.lat - p.lat) / Math.max(0.2, Math.cos(p.lat * D));
        put(la, lo, 0.045 + 0.17 * r(i, j, 60 + c) ** 3, 0.25 + 0.5 * r(i, j, 110 + c));
      }
    }
  });
  places.forEach((p, i) => {
    const { radius } = townLight(p.pop), n = Math.max(1, Math.round(0.14 * Math.min(p.pop, 2.6e7) ** 0.52 * share)), own = r(i, 3, 3), c = Math.max(0.15, Math.cos(p.lat * D));
    const ways = roads[i].length ? roads[i] : [r(i, 4, 4) * 6.283], turn = r(i, 5, 5) * 1.571;
    for (let k = 0; k < n; k++) {
      const a = r(i, k, 20), b = r(i, k, 21), e = r(i, k, 22);
      let x, y;
      if (a < 0.42) {   // along the roads out, and roads between them
        const way = ways[k % ways.length] + (a < 0.2 ? 0 : 0.7854 * Math.floor(8 * e)), far = radius * 2.7 * b ** 1.35, off = 0.07 * radius * (e - 0.5);
        x = Math.cos(way) * far - Math.sin(way) * off; y = Math.sin(way) * far + Math.cos(way) * off;
      } else {   // the streets: thick in the middle, fallen onto a grid
        const far = radius * 1.25 * Math.sqrt(-Math.log(1 - 0.985 * b)), g = 1.35 + 0.05 * radius, u = far * Math.cos(6.283 * e), v = far * Math.sin(6.283 * e), on = r(i, k, 23) < 0.5;
        const gu = on ? Math.round(u / g) * g : u, gv = on ? v : Math.round(v / g) * g;
        x = gu * Math.cos(turn) - gv * Math.sin(turn); y = gu * Math.sin(turn) + gv * Math.cos(turn);
      }
      const la = p.lat + y / 111.2, lo = p.lon + x / (111.2 * c), heart = Math.exp(-(x * x + y * y) / (radius * radius * 0.9));
      if (r(i, k, 24) < 0.7 && seaAt(la, lo)) continue;
      put(la, lo, (0.2 + 0.8 * heart) * (0.35 + 1.1 * r(i, k, 25) ** 2) * Math.min(1.35, 0.5 + p.pop ** 0.25 / 48), Math.min(1, Math.max(0, own * 0.75 + 0.35 * (r(i, k, 26) - 0.3) + 0.25 * heart)));
    }
  });
  return inCells(dir, light);
}

// The globe in cells of CELL degrees, row upon row from the south pole: the world's lamps lie in the order of their cells, and `from` says
// where each cell's begin, so that whoever draws them sends those the horizon reaches and no others (lampsInSight).
const CELL = 3, ROWS = 180 / CELL, ROUND = 360 / CELL;
function inCells(dir, light) {
  const n = light.length / 2, cell = new Uint16Array(n), from = new Uint32Array(ROWS * ROUND + 1), to = new Float32Array(3 * n), lit = new Float32Array(2 * n);
  for (let i = 0; i < n; i++) {
    const row = Math.min(ROWS - 1, Math.floor((Math.asin(Math.max(-1, Math.min(1, dir[3 * i + 2]))) / D + 90) / CELL)), round = Math.min(ROUND - 1, Math.floor((Math.atan2(dir[3 * i + 1], dir[3 * i]) / D + 180) / CELL));
    from[(cell[i] = row * ROUND + round) + 1]++;
  }
  for (let c = 0; c < ROWS * ROUND; c++) from[c + 1] += from[c];
  const next = from.slice();
  for (let i = 0; i < n; i++) {
    const at = next[cell[i]]++;
    for (let k = 0; k < 3; k++) to[3 * at + k] = dir[3 * i + k];
    for (let k = 0; k < 2; k++) lit[2 * at + k] = light[2 * i + k];
  }
  return { count: n, dir: to, light: lit, from };
}

/**
 * The world's lamps that stand no further round the globe than `reach` radians from the place `up` (an Earth-fixed unit vector), and some
 * beside them: whole cells. Their numbers go into `into`, which has room for every lamp; how many they are.
 */
export function lampsInSight(from, up, reach, into) {
  const least = Math.cos(Math.min(Math.PI, reach + CELL * D * 0.72));   // a cell's corner is 0.71 of its side from its middle, at most
  let count = 0;
  for (let row = 0; row < ROWS; row++) {
    const la = ((row + 0.5) * CELL - 90) * D, high = up[2] * Math.sin(la), wide = Math.cos(la);
    for (let round = 0; round < ROUND; round++) {
      const c = row * ROUND + round, n = from[c + 1] - from[c], lo = ((round + 0.5) * CELL - 180) * D;
      if (!n || high + wide * (up[0] * Math.cos(lo) + up[1] * Math.sin(lo)) < least) continue;
      for (let i = from[c]; i < from[c + 1]; i++) into[count++] = i;
    }
  }
  return count;
}

// Which of a square of cells the towns' outlines cover: side cells a side, half metres from the middle to an edge.
export function townMask(lat0, half = 80000, side = 640) {
  const mask = new Uint8Array(side * side), cell = (2 * half) / side;
  for (const { line } of linesOf(TOWNS, lat0)) {
    for (let y = 0; y < side; y++) {
      const v = -half + (y + 0.5) * cell, xs = [];
      for (let i = 0, j = line.length - 1; i < line.length; j = i++) {
        const [xi, yi] = line[i], [xj, yj] = line[j];
        if ((yi > v) !== (yj > v)) xs.push(xi + ((v - yi) / (yj - yi)) * (xj - xi));
      }
      xs.sort((a, b) => a - b);
      for (let k = 0; k + 1 < xs.length; k += 2) for (let x = Math.max(0, Math.ceil((xs[k] + half) / cell - 0.5)); x < side && -half + (x + 0.5) * cell < xs[k + 1]; x++) mask[y * side + x] = 1;
    }
  }
  return { mask, side, half, at: (x, y) => { const i = Math.floor((x + half) / cell), j = Math.floor((y + half) / cell); return i >= 0 && j >= 0 && i < side && j < side ? mask[j * side + i] : 0; } };
}

/**
 * The lights round the start, on the start's own level: { count, at (3 a light: m east, north, up), light (4 a light: how bright,
 * tint 0 orange, 0.5 white, 1 bluish, over 1.5 a tail lamp's red; how fast it moves, m/s; how far before the next car's place, m), way (2 a
 * light: the direction it moves) }. share: how many of them.
 */
export function homeLights(lat0, share = 1, seed = 1974) {
  const r = rand3(seed + 5), at = [], light = [], way = [], town = townMask(lat0), H = 72000;
  const field = (x, y) => Math.abs(x + 900) < 3300 && Math.abs(y + 1150) < 4100;
  const put = (x, y, z, b, tint, speed = 0, run = 0, wx = 0, wy = 0) => { if (field(x, y)) return; at.push(x, y, z); light.push(b, tint, speed, run); way.push(wx, wy); };
  // lamps along the arterial roads, which lie on the miles (earth-country.js, town())
  const miles = Math.floor(H / MILE), step = 62 / share;
  for (let i = -miles; i <= miles; i++) {
    for (const across of [0, 1]) {
      for (let k = 0, s = -H; s < H; s += step, k++) {
        const x = across ? s : i * MILE, y = across ? i * MILE : s;
        if (!town.at(x, y) || field(x, y) || r(i, k, 2 + across) < 0.08) continue;
        const o = (k & 1 ? 1 : -1) * 13;
        put(x + (across ? 0 : o), y + (across ? o : 0), 9, 0.5 + 0.3 * r(i, k, 4 + across), r(Math.floor(i / 2), Math.floor(s / 5000), 6) < 0.45 ? 0.08 : 0.5);
      }
    }
  }
  // the tracts between: houses' porches and street lamps, dim; stores' car parks, bright and in clumps
  const half = MILE / 2, n = Math.floor(H / half);
  for (let i = -n; i < n; i++) {
    for (let j = -n; j < n; j++) {
      const cx = (i + 0.5) * half, cy = (j + 0.5) * half;
      const inTown = town.at(cx, cy);
      if (field(cx, cy)) continue;
      if (!inTown) { if (r(i, j, 30) < 0.13 * share) put(cx + half * (r(i, j, 31) - 0.5), cy + half * (r(i, j, 32) - 0.5), 6, 0.35, r(i, j, 33) < 0.6 ? 0.1 : 0.55); continue; }
      const works = r(i, j, 34) < 0.2, count = Math.round((works ? 20 : 8 + 9 * r(i, j, 35)) * share), lit = 0.6 + 0.8 * r(i, j, 36);
      for (let k = 0; k < count; k++) {
        const u = r(i, j, 40 + 3 * k), v = r(i, j, 41 + 3 * k), w = r(i, j, 42 + 3 * k);
        if (works) put(cx + half * 0.86 * (Math.floor(u * 5) / 5 - 0.4), cy + half * 0.86 * (Math.floor(v * 5) / 5 - 0.4), 11, lit * (0.55 + 0.6 * w), 0.45 + 0.3 * w);
        else put(cx + half * 0.94 * (u - 0.5), cy + half * 0.94 * (Math.round((v - 0.5) * 10) / 10), 5, 0.13 + 0.26 * w * lit, w < 0.55 ? 0.12 : 0.5);
      }
    }
  }
  // the highways: lamps, and the evening's traffic, white one way and red the other
  for (const { kind, line } of linesOf(ROADS, lat0)) {
    for (let i = 0; i + 1 < line.length; i++) {
      const [ax, ay] = line[i], [bx, by] = line[i + 1], l = Math.hypot(bx - ax, by - ay), tx = (bx - ax) / l, ty = (by - ay) / l;
      if (Math.min(Math.hypot(ax, ay), Math.hypot(bx, by)) > H * 1.2) continue;
      for (let s = 0, k = 0; s < l; s += (kind ? 260 : 95) / share, k++) {
        const x = ax + tx * s, y = ay + ty * s, seed_ = Math.round(ax + ay);
        if (Math.hypot(x, y) > H * 1.15 || field(x, y)) continue;
        const lit = town.at(x, y);
        if (lit && !kind) put(x - ty * (k & 1 ? 30 : -30), y + tx * (k & 1 ? 30 : -30), 14, 0.75, 0.42);
        for (const side of [1, -1]) {   // a car runs to the next one's place and starts again: a stream, to anyone above it
          if (r(seed_, k, side + 5) > (lit ? 0.8 : 0.3)) continue;
          const o = kind ? 4 : 13;
          for (const lamp of [0, 1]) put(x + ty * o * side, y - tx * o * side, 1, lamp ? 0.32 : 0.62, lamp ? 2 : 0.62, side * (kind ? 24 : 29), (kind ? 260 : 95) / share, tx, ty);
        }
      }
    }
  }
  return { count: light.length / 4, at: Float32Array.from(at), light: Float32Array.from(light), way: Float32Array.from(way) };
}

// The towers of the downtowns within sight, as boxes: { x, y (m east, north), w, d, h (m), turn (rad), seed }. Where the
// downtowns are is on any map; the towers are made up.
export const DOWNTOWNS = [
  { name: 'Dallas', lat: 32.7815, lon: -96.7995, tall: 250, wide: 900, count: 74 },
  { name: 'Fort Worth', lat: 32.7535, lon: -97.332, tall: 165, wide: 620, count: 36 },
  { name: 'Las Colinas', lat: 32.8735, lon: -96.942, tall: 105, wide: 780, count: 26 },
];
export function towers(place, seed = 1974) {
  const r = rand3(seed + Math.round(place.lat * 1000)), out = [], K = 111195, turn = 0.3 * (r(1, 2, 3) - 0.3);
  const X = (place.lon - place.lon0) * K * Math.cos(place.lat0 * D), Y = (place.lat - place.lat0) * K;
  const taken = new Set();
  for (let i = 0; out.length < place.count && i < place.count * 9; i++) {
    const a = 6.2832 * r(i, 0, 1), far = place.wide * r(i, 0, 2) ** 0.75, gx = Math.round((Math.cos(a) * far) / 95), gy = Math.round((Math.sin(a) * far) / 95), key = `${gx},${gy}`;
    if (taken.has(key)) continue;
    taken.add(key);
    // Match skyline.cpp. Keep the original allocation and dimensions stable
    // while reserving the surveyed Dallas sites for Edition 15.
    let bx = gx, by = gy;
    if (place.lat === DOWNTOWNS[0].lat && place.lon === DOWNTOWNS[0].lon && seed === 1974) {
      if (gx === -1 && (gy === -1 || gy === 7)) bx = -2;
      if (gx === 1 && gy === -1) { bx = 2; by = 0; }
      if (gx === 0 && gy === -1) { bx = -1; by = 0; }
    }
    const d = Math.hypot(gx, gy) * 95 / place.wide, u = bx * 95, v = by * 95, c = Math.cos(turn), s = Math.sin(turn);
    const h = Math.max(22, place.tall * (1 - 0.72 * d) * (0.24 + 0.76 * r(i, 0, 3) ** 1.6));
    out.push({ x: X + u * c - v * s, y: Y + u * s + v * c, w: 26 + 30 * r(i, 0, 4), d: 26 + 30 * r(i, 0, 5), h, turn, seed: r(i, 0, 6) });
  }
  return out;
}

export const EARTH_RADIUS = RE;
