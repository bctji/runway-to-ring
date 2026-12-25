// What stands up round the start, for an eye low enough to see that things do: the sheds and stores along the highways,
// the houses and the trees of the suburbs. Each stands on the very roof or canopy the country's maps paint there
// (earth-country.js, town()), for its place comes of the same hashes of the same whole numbers and the same noise,
// worked out here on the processor; so nothing slides against the ground, and from higher up, where these go, the
// painting is what was under them all along. The layout needs no three.js; the tests read it. MIT.
//
// The sheds and a thinned-out belt of trees round the field are always there: they are the skyline from the runway. The
// houses and the full count of trees are laid out for the half-mile tracts round the eye as it comes over them.

import * as THREE from 'three';
import { LAKES, RIVERS, ROADS } from '../data/country.js';
import { AIR_GLSL } from './earth-air.js';
import { TILT, eased, linesOf, offField } from './earth-country.js';
import { DOWNTOWNS, townMask } from './earth-lights.js';
import { PRINT_GLSL, SKY_VIEW_GLSL } from './earth-sky.js';
import { grainAt } from './earth-weather.js';
import { RE } from './frames.js';

const MILE = 1609.344, HALF = MILE / 2;
const smooth = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

/** The country shader's rnd(): a hash of whole numbers, 0 to 1. */
export function rnd(x, y, k) {
  const a = Math.imul((x + Math.imul(k, 7919)) | 0, 1597334677), b = Math.imul((y + Math.imul(k, 104729)) | 0, 3812015801 | 0);
  let n = Math.imul(a ^ b, 1597334677);
  n ^= n >>> 15;
  n = Math.imul(n, 2246822519 | 0);
  return ((n ^ (n >>> 13)) >>> 0) / 4294967296;
}

/** The country shader's grain(): the noise block cut by the same tilted plane. */
export const grainOf = (blocks, x, y, size, z, c) => grainAt(blocks, (TILT[0] * x + TILT[3] * y) / size, (TILT[1] * x + TILT[4] * y) / size, (TILT[2] * x + TILT[5] * y) / size + z, c);

/** A noise block averaged down to `to` texels a side, as the graphics card's own smaller copies of it are. */
export function smaller(blocks, to) {
  let { n, grain } = blocks;
  while (n > to) {
    const m = n >> 1, out = new Uint8Array(m ** 3 * 4);
    for (let z = 0, i = 0; z < m; z++) for (let y = 0; y < m; y++) for (let x = 0; x < m; x++) for (let c = 0; c < 4; c++, i++) {
      let s = 0;
      for (let k = 0; k < 8; k++) s += grain[(((2 * z + (k >> 2)) * n + 2 * y + ((k >> 1) & 1)) * n + 2 * x + (k & 1)) * 4 + c];
      out[i] = Math.round(s / 8);
    }
    n = m;
    grain = out;
  }
  return { n, grain };
}

/** What the layout reads of the place: its towns, its highways, its lakes; and, given the start's longitude, the downtowns' own ground. */
export function placeOf(lat0, lon0) {
  const town = townMask(lat0), roads = offField(linesOf(ROADS, lat0)), lakes = linesOf(LAKES, lat0).map((l) => l.line), segs = [];
  for (const { kind, line } of roads) for (let i = 1; i < line.length; i++) {
    const [ax, ay] = line[i - 1], [bx, by] = line[i];
    if (Math.min(Math.abs(ax), Math.abs(bx)) < 40000 && Math.min(Math.abs(ay), Math.abs(by)) < 40000) segs.push([ax, ay, bx, by, kind]);
  }
  // the rivers as the painter draws them, their bends eased, with their banks: kinds 2 and 3 here, the greater and the lesser. No house
  // stands in one. (A river wanders a quarter of its width in its bed: the room given is its bed's and a garden's.)
  for (const { kind, line } of linesOf(RIVERS, lat0)) { const l = eased(line); for (let i = 1; i < l.length; i++) {
    const [ax, ay] = l[i - 1], [bx, by] = l[i];
    if (Math.min(Math.abs(ax), Math.abs(bx)) < 80000 && Math.min(Math.abs(ay), Math.abs(by)) < 80000) segs.push([ax, ay, bx, by, 2 + kind]);
  } }
  const wide = (k) => (k === 0 ? 62 : k === 1 ? 26 : k === 2 ? 100 : 46);
  const off = ([ax, ay, bx, by], x, y) => { const u = bx - ax, v = by - ay, t = Math.min(1, Math.max(0, ((x - ax) * u + (y - ay) * v) / (u * u + v * v || 1))); return Math.hypot(x - ax - u * t, y - ay - v * t); };
  // a downtown's streets are its own (earth-town.js lays them to `wide` + 260 m from its middle): no house or tree of the suburbs on them
  const cores = lon0 === undefined ? [] : DOWNTOWNS.map((d) => [(d.lon - lon0) * 111195 * Math.cos(lat0 * (Math.PI / 180)), (d.lat - lat0) * 111195, d.wide + 270]);
  const core = (x, y, r) => cores.some((c) => Math.hypot(x - c[0], y - c[1]) < c[2] + r);
  const inside = (l, x, y) => { let odd = false; for (let i = 0, j = l.length - 1; i < l.length; j = i++) if ((l[i][1] > y) !== (l[j][1] > y) && x < ((l[j][0] - l[i][0]) * (y - l[i][1])) / (l[j][1] - l[i][1]) + l[i][0]) odd = !odd; return odd; };
  return {
    town,
    // the highways' margins, as the painter's marks have them: 1 beside one, nought a kilometre off
    margin: (x, y) => { let m = 0; for (const s of segs) { if (s[4] > 1) continue; const w = s[4] ? 480 : 1100; if (Math.abs(x - (s[0] + s[2]) / 2) < w + Math.abs(s[0] - s[2]) / 2 && Math.abs(y - (s[1] + s[3]) / 2) < w + Math.abs(s[1] - s[3]) / 2) m = Math.max(m, 1 - smooth(0.35 * w, w, off(s, x, y))); } return m; },
    // on or beside a highway, or in a lake
    taken: (x, y, r) => core(x, y, r) || segs.some((s) => off(s, x, y) < wide(s[4]) + r) || lakes.some((l) => inside(l, x, y)),
    // the same question for places in one tract only (r up to `most`), asked of the few roads and lakes that come near it: there
    // are hundreds in all, and a tract asks thousands of times
    takenIn: (tract, most) => {
      const x0 = tract.i * HALF, y0 = tract.j * HALF, x1 = x0 + HALF, y1 = y0 + HALF, m = 100 + most;
      const by = segs.filter((s) => Math.min(s[0], s[2]) < x1 + m && Math.max(s[0], s[2]) > x0 - m && Math.min(s[1], s[3]) < y1 + m && Math.max(s[1], s[3]) > y0 - m);
      const wet = lakes.filter((l) => l.some((p) => p[0] > x0) && l.some((p) => p[0] < x1) && l.some((p) => p[1] > y0) && l.some((p) => p[1] < y1));
      const town = cores.some((c) => Math.hypot(tract.x - c[0], tract.y - c[1]) < c[2] + most + HALF);
      return (x, y, r) => (town && core(x, y, r)) || by.some((s) => off(s, x, y) < wide(s[4]) + r) || wet.some((l) => inside(l, x, y));
    },
  };
}

/**
 * The half-mile tract i east and j north: { i, j, x, y (its middle), a, kind: 'works', 'open', 'homes', or null where the
 * painter does not have a whole tract of town there, or where it is too near a thing between two kinds to be sure }.
 */
export function tractAt(place, i, j) {
  const x = (i + 0.5) * HALF, y = (j + 0.5) * HALF, t = rnd(i, j, 11), a = rnd(i, j, 12), tract = { i, j, x, y, a, kind: null };
  if (Math.max(Math.abs(x + 900) - 3500, Math.abs(y + 1150) - 4300) < 700) return tract;   // the airfield's own ground
  for (const [u, v] of [[0, 0], [900, 0], [-900, 0], [0, 900], [0, -900], [650, 650], [-650, 650], [650, -650], [-650, -650]]) if (!place.town.at(x + u, y + v)) return tract;
  const works = 0.09 + 0.42 * place.margin(x, y);
  if (Math.abs(t - works) < 0.03) return tract;
  tract.kind = t < works ? 'works' : t > 0.9 ? 'open' : 'homes';
  return tract;
}

const clearOfMiles = (x, y, r) => Math.min(Math.abs(x - Math.round(x / MILE) * MILE), Math.abs(y - Math.round(y / MILE) * MILE)) > r;

/** The sheds of a tract of works: { x, y, w, d (half its width and depth), h, turn, tone }, each the painter's own roof. */
export function shedsOf(place, tract) {
  const out = [], S = tract.a < 0.4 ? 155 : tract.a < 0.75 ? 235 : 340, x0 = tract.i * HALF, y0 = tract.j * HALF, taken = place.takenIn(tract, S / 2);
  for (let cx = Math.floor(x0 / S); cx * S < x0 + HALF; cx++) for (let cy = Math.floor(y0 / S); cy * S < y0 + HALF; cy++) {
    const r = rnd(cx, cy, 13), s = rnd(cx, cy, 14), x = (cx + 0.5) * S, y = (cy + 0.5) * S, w = (S / 2) * (0.45 + 0.38 * r), d = (S / 2) * (0.4 + 0.4 * s);
    if (x - w < x0 + 3 || x + w > x0 + HALF - 3 || y - d < y0 + 3 || y + d > y0 + HALF - 3 || !clearOfMiles(x, y, Math.max(w, d) + 12) || taken(x, y, Math.max(w, d))) continue;
    const tone = r < 0.24 ? [0.36, 0.35, 0.33].map((c) => c * (0.65 + 0.5 * s)) : r < 0.66 ? [0.215, 0.2, 0.177] : [0.14, 0.13, 0.12];
    out.push({ x, y, w, d, h: 6 + 6 * s, turn: 0, tone });
  }
  return out;
}

/** The houses of a tract of homes, on the painter's roofs along its curving streets. soft: smaller(blocks, n / 4). */
export function homesOf(place, tract, soft) {
  const out = [], th = tract.a < 0.45 ? 0 : (tract.a - 0.72) * 1.7, c = Math.cos(th), s = Math.sin(th), x0 = tract.i * HALF, y0 = tract.j * HALF, taken = place.takenIn(tract, 14);
  // the painter adds 0.7 to all three of the block's axes here
  const bend = (x, y) => [0, 1].map((k) => 210 * (grainAt(soft, (TILT[0] * x + TILT[3] * y) / 5200 + 0.7, (TILT[1] * x + TILT[4] * y) / 5200 + 0.7, (TILT[2] * x + TILT[5] * y) / 5200 + 0.7, k) - 0.5));
  let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9;
  for (const [x, y] of [[x0, y0], [x0 + HALF, y0], [x0, y0 + HALF], [x0 + HALF, y0 + HALF]]) { const u = c * x - s * y, v = s * x + c * y; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
  let last = bend(tract.x, tract.y);
  for (let row = Math.floor((v0 - 110) / 76); row * 76 < v1 + 110; row++) for (let lot = Math.floor((u0 - 110) / 20); lot * 20 < u1 + 110; lot++) for (const side of [0, 1]) {
    const id = row * 2 + side, r = rnd(lot, id, 16), k = rnd(lot, id, 17);
    if (r < 0.06) continue;
    const qx = (lot + 0.5) * 20 - 1.5 * (k - 0.5), qy = (row + 0.5) * 76 + (side ? 17.5 : -17.5);
    if (115 - Math.abs(qx / 230 - Math.floor(qx / 230) - 0.5) * 230 < 13) continue;   // a cross street
    // where on the ground the painter's bent grid has this lot
    let w = last, x = 0, y = 0;
    for (let n = 0; n < 6; n++) {
      const u = qx - w[0], v = qy - w[1];
      x = c * u + s * v;
      y = -s * u + c * v;
      if (n === 0 && (x < x0 - 130 || x > x0 + HALF + 130 || y < y0 - 130 || y > y0 + HALF + 130)) break;
      w = bend(x, y);
    }
    if (x < x0 + 8 || x > x0 + HALF - 8 || y < y0 + 8 || y > y0 + HALF - 8 || !clearOfMiles(x, y, 24) || taken(x, y, 14)) continue;
    last = w;
    out.push({ x, y, w: 5.6 + 1.6 * r, d: 5.4 + 2 * k, h: rnd(lot, id, 19) < 0.7 ? 3.1 : 5.8, turn: th + (side ? Math.PI : 0), th, face: side ? 1 : -1, tone: r < 0.4 ? [0.13, 0.115, 0.1] : r < 0.75 ? [0.19, 0.165, 0.135] : [0.085, 0.08, 0.078], seed: k });
  }
  return out;
}

/**
 * What makes a street of a row of houses, for those close enough to the eye to show it: a drive from the garage to the kerb, on
 * most a car standing on it, and a fence along the back of the lot. Boxes as shedsOf gives them, with `code`: 1 a car, 2 a
 * fence, 3 a drive. The lot's own ways: u along the street, v toward it.
 */
export function yardOf(house) {
  const c = Math.cos(house.th), s = Math.sin(house.th), f = house.face, out = [], k = house.seed;
  const at = (du, dv) => ({ x: house.x + c * du + s * dv, y: house.y - s * du + c * dv });
  const g = (k * 7.31) % 1 < 0.5 ? 1 : -1, run = Math.max(2, (14.2 - house.d) / 2);   // the garage's end of the house; half the way from wall to kerb
  out.push({ ...at(g * (house.w - 2.4), f * (house.d + run)), w: 1.7, d: run, h: 0.07, turn: house.turn, tone: [0.36, 0.35, 0.325], code: 3 });
  if ((k * 13.7) % 1 < 0.62) {
    const paint = [[0.42, 0.42, 0.43], [0.05, 0.05, 0.06], [0.26, 0.28, 0.31], [0.30, 0.05, 0.04], [0.06, 0.11, 0.25], [0.55, 0.53, 0.48]][Math.floor(((k * 29.3) % 1) * 6)];
    out.push({ ...at(g * (house.w - 2.4), f * (house.d + 1.2 + 2.3 + ((k * 3.1) % 1) * Math.max(0, 2 * run - 6))), w: 0.92, d: 2.25, h: 1.3, turn: house.turn, tone: paint, code: 1 });
  }
  if ((k * 17.9) % 1 < 0.72) out.push({ ...at(0, -f * 16.4), w: 9.9, d: 0.07, h: 1.75, turn: house.turn, tone: (k * 5.3) % 1 < 0.6 ? [0.27, 0.215, 0.15] : [0.40, 0.39, 0.36], code: 2 });
  return out;
}

/** Trees where the painter has canopy in a tract of homes or of open ground: { x, y, w (across), h, seed }. */
export function treesOf(place, tract, blocks, soft, count) {
  const out = [], taken = place.takenIn(tract, 6);
  for (let k = 0; k < count; k++) {
    const x = (tract.i + rnd(tract.i * 4096 + k, tract.j, 31)) * HALF, y = (tract.j + rnd(tract.i * 4096 + k, tract.j, 32)) * HALF, s = rnd(tract.i * 4096 + k, tract.j, 33);
    const canopy = tract.kind === 'open' ? grainOf(blocks, x, y, 2400, 0.3, 2) - 0.67 : grainOf(soft, x, y, 118, 0.2, 2) - 0.63;
    if (canopy < 0 || !clearOfMiles(x, y, 18) || taken(x, y, 6)) continue;
    out.push({ x, y, w: 6.5 + 6 * s, h: 6 + 7 * s, seed: s });
  }
  return out;
}

// How far a place is from the nearest runway's line, m: the country shader's offRunways().
export const offRunways = (x, y) => Math.min(Math.abs(x), Math.abs(x + 365), Math.abs(x + 2310), Math.abs(x + 2676), Math.abs(x - 1515), Math.abs((x - 555) * 0.711 + (y + 479) * 0.703), Math.abs((x + 5341) * 0.755 + (y + 676) * 0.656));

/** The copses along the airfield's fence, where the painter has them: trees, as treesOf gives them. */
export function fence(blocks, count, seed = 1974) {
  const out = [];
  for (let k = 0; k < count; k++) {
    const x = -900 + (rnd(k, seed, 41) - 0.5) * 7000, y = -1150 + (rnd(k, seed, 42) - 0.5) * 8600, s = rnd(k, seed, 43);
    if (Math.max(Math.abs(x + 900) - 3500, Math.abs(y + 1150) - 4300) < -780 || offRunways(x, y) < 250 || grainOf(blocks, x, y, 900, 0.45, 2) < 0.66) continue;
    out.push({ x, y, w: 10 + 8 * s, h: 11 + 8 * s, seed: s });
  }
  return out;
}

// ---- drawn --------------------------------------------------------------------------------------------------
const COMMON = /* glsl */ `
  const float RE = ${RE.toFixed(1)};
  uniform vec3 uEarthC;
  uniform vec3 uSun;
  uniform float uAlt;
  uniform float uSunE;
`;
const SEEN = /* glsl */ `
  // The light on a face: the Sun's, the sky's by how much of it the face is open to, and what the sunlit grass hands back
  // up, without which a wall in shadow would be black.
  vec3 lightOn(vec3 n, float soft) {
    float mus = dot(uUp, uSun), up = dot(n, uUp);
    vec3 sun = airSun(0.0, mus), sky = airSky(mus);
    return sun * max(mix(dot(n, uSun), 1.0, soft), 0.0) + sky * (0.6 + 0.4 * up) + (0.5 - 0.5 * up) * vec3(0.26, 0.23, 0.15) * (sun * max(mus, 0.0) + sky);
  }
  // and the air before it, as the globe's own shader has it
  vec3 seenIn(vec3 back, vec3 world) {
    float dist = length(world);
    vec3 d = world / dist, through;
    vec3 T = exp(-dist * (AIR_R * exp(-0.5 * uAlt / 8000.0) + AIR_MX * exp(-0.5 * uAlt / 1200.0)));
    vec3 veil = skyLight(normalize(d - uUp * (dot(d, uUp) - 0.004)), false, dot(d, uSun), through) * (1.0 - T) / max(1.0 - through, vec3(0.02));
    return print(uSunE * (back * T + veil));
  }
`;
const BOX_VERTEX = /* glsl */ `
  attribute vec4 box;          // half its width and depth, its height, a roof's pitch
  attribute vec4 stand;        // m east and north, the turn's cosine and sine
  attribute vec3 tone;
  uniform float uKeep;         // how much of these stands: they sink into the painting as the eye climbs away
  uniform vec3 uEyeAt;         // the eye, m east and north of the start, and how far round it these stand
  varying vec3 vWorld;
  varying vec3 vNormal;
  varying vec3 vTone;
  varying vec2 vWall;          // m along the face and up it
  varying vec3 vFace;          // half the face's length, m; how high its eaves; which face: 1 the front, 2 the back, 0 an end, under nought the roof
  flat varying float vCode;    // nought a building; 1 a car, 2 a fence, 3 a drive
  flat varying vec2 vOwn;      // the building's own two numbers, the same to the last bit over all of it: what is drawn by chance from them does not flicker
  void main() {
    float round_ = distance(stand.xy, uEyeAt.xy), keep = uKeep * (1.0 - smoothstep(0.8, 1.0, round_ / uEyeAt.z));
    float pitch = max(box.w, 0.0), ridge = position.y > 0.75 ? 1.0 : 0.0, eaves = box.z * keep, up = position.y <= 0.0 ? 0.0 : eaves + ridge * pitch * keep;
    vec3 s = vec3(position.x * box.x, up, position.z * box.y);
    // a pitched roof comes out past its walls by half a metre, and down by what its slope makes of that
    if (normal.y > 0.1 && pitch > 0.0) { s.x += sign(position.x) * 0.45; if (ridge < 0.5) { s.z += sign(position.z) * 0.5; s.y -= 0.5 * pitch / box.y * keep; } }
    vec2 q = vec2(s.x * stand.z - s.z * stand.w, s.x * stand.w + s.z * stand.z);
    vec3 at = vec3(stand.x + q.x, s.y - dot(stand.xy, stand.xy) / (2.0 * ${RE.toFixed(1)}), -(stand.y - q.y));
    vec3 n = normal;
    if (normal.y > 0.1) n = normalize(vec3(0.0, box.y, sign(normal.z) * pitch));   // the two slopes of a roof, or a flat one
    vNormal = vec3(n.x * stand.z - n.z * stand.w, n.y, n.x * stand.w + n.z * stand.z);
    vec4 w = modelMatrix * vec4(at, 1.0);
    vWorld = w.xyz;
    vTone = tone;
    vWall = vec2(abs(normal.x) > 0.5 ? s.z : s.x, normal.y > 0.1 ? -1.0 : s.y);
    vFace = vec3(abs(normal.x) > 0.5 ? box.y : box.x, box.z, normal.y > 0.1 ? -1.0 : abs(normal.x) > 0.5 ? 0.0 : normal.z > 0.0 ? 1.0 : 2.0);
    if (normal.y > 0.1) vWall = vec2(s.x, abs(s.z) * sqrt(1.0 + pitch * pitch / (box.y * box.y)));   // along the ridge, and down the slope from it
    vFace.x = box.w > 0.0 ? vFace.x : -vFace.x;   // a shed's wall, under nought
    vCode = -min(box.w, 0.0);
    vOwn.x = fract(tone.r * 977.0 + tone.g * 311.0);
    vOwn.y = fract(vOwn.x * 37.0 + box.z * 0.37 + box.x * 1.3 + box.y * 0.7);
    gl_Position = keep > 0.004 ? projectionMatrix * viewMatrix * w : vec4(2.0, 2.0, 2.0, 1.0);
  }
`;
const BOX_FRAGMENT = /* glsl */ `
  precision highp float;
  ${COMMON}
  ${AIR_GLSL}
  ${SKY_VIEW_GLSL}
  ${PRINT_GLSL}
  ${SEEN}
  varying vec3 vWorld;
  varying vec3 vNormal;
  varying vec3 vTone;
  varying vec2 vWall;
  varying vec3 vFace;
  flat varying float vCode;
  flat varying vec2 vOwn;
  // the share of a pixel w wide that lies within half_ of at
  float within(float x, float at, float half_, float w) { return clamp((half_ - abs(x - at)) / max(w, 1e-3) + 0.5, 0.0, 1.0); }
  void main() {
    // A house from the street: brick, siding or stone by the house, each its own shade; windows with their frames in every bay, a
    // door and a garage's in the front, the course it stands on; shingles in rows on the roof. A pixel that holds a whole window has
    // the wall's and the window's tones by their shares, so from a kilometre the same wall is only a little darker for its glass.
    float kind = vOwn.x, own = vOwn.y, w = max(fwidth(vWall.x), fwidth(vWall.y));
    // From far, where a pixel is wider than a window, a wall is its own tone a little darkened and a roof its own: nothing else is
    // worked out. (A loop and not an if: drawn in software both sides of an if are worked out at every pixel, earth-ground.js.)
    vec3 tone = vFace.z < 0.0 ? vTone * 1.14 : vFace.x < 0.0 ? vec3(0.30, 0.29, 0.275) : (kind < 0.45 ? vec3(0.235, 0.152, 0.115) : kind < 0.75 ? vec3(0.34, 0.335, 0.31) : vec3(0.285, 0.252, 0.21)) * 0.88;
    for (int once = 0; once < 1 && vCode > 0.5; once++) {
      // what stands in a yard: a car is its paint with a band of dark glass and darker below the sills; a fence boards; a drive concrete
      tone = vTone;
      if (vCode < 1.5) tone = vFace.z < 0.0 ? vTone : mix(vTone, vec3(0.03, 0.035, 0.04), max(within(vWall.y, 1.0, 0.17, w) * (1.0 - within(abs(vWall.x), abs(vFace.x), 0.35, w)), within(vWall.y, 0.0, 0.2, w)));
      else if (vCode < 2.5) tone *= 0.86 + 0.14 * within(fract(vWall.x / 0.16), 0.5, 0.42, w / 0.16) * (1.0 - smoothstep(0.03, 0.1, w));
    }
    for (int once = 0; once < 1 && w < 1.2 && vCode < 0.5; once++) {
    vec3 far_ = tone;
    if (vFace.z < 0.0) {
      // the roof: courses of shingles down the slope, close to; a darker cap along the ridge; flat roofs as they were
      float courses = vFace.x > 0.0 ? 0.10 * (within(fract(vWall.y / 0.42), 0.5, 0.42, w / 0.42) - 0.84) * (1.0 - smoothstep(0.1, 0.3, w)) : 0.0;
      tone = vTone * (1.14 + 0.16 * (own - 0.5) + courses) * (vFace.x > 0.0 ? 1.0 - 0.22 * within(vWall.y, 0.0, 0.22, w) : 1.0);
    } else if (vFace.x < 0.0) {
      // a shed's wall: ribbed sheet in one tone, a band of doors along its foot
      tone = mix(vec3(0.36, 0.35, 0.33), vec3(0.27, 0.26, 0.25), own) * (0.94 + 0.06 * within(fract(vWall.x / 1.2), 0.5, 0.25, w / 1.2) * (1.0 - smoothstep(0.2, 0.6, w)));
      tone = mix(tone, tone * 0.45, within(vWall.y, 2.0, 1.9, w) * within(fract(vWall.x / 9.0), 0.5, 0.2, w / 9.0));
    } else {
      vec3 wall = kind < 0.45 ? mix(vec3(0.27, 0.17, 0.125), vec3(0.20, 0.135, 0.105), own) : kind < 0.75 ? mix(vec3(0.38, 0.36, 0.32), vec3(0.30, 0.31, 0.30), own) : mix(vec3(0.33, 0.29, 0.235), vec3(0.24, 0.215, 0.185), own);
      float half_ = vFace.x, floors = vFace.y > 4.5 ? 2.0 : 1.0, high = vFace.y / floors, bays = max(2.0, floor(half_ * 2.0 / 3.3)), bay = 2.0 * half_ / bays;
      float x = vWall.x + half_, n = floor(x / bay), u = x - (n + 0.5) * bay, level = min(floor(vWall.y / high), floors - 1.0), v = vWall.y - level * high;
      // which bay has the door, and which the garage: in the front only, and on the ground
      float door = abs(vFace.z - 1.0) < 0.25 && level == 0.0 && n == floor(own * (bays - 1.0)) ? 1.0 : 0.0, garage = abs(vFace.z - 1.0) < 0.25 && level == 0.0 && n == bays - 1.0 && door == 0.0 ? 1.0 : 0.0;
      float blank = abs(vFace.z) < 0.25 ? step(0.45, fract(own * 7.0 + n * 0.37)) : 0.0;   // an end wall has fewer
      float glass = within(u, 0.0, 0.55, w) * within(v, 1.55, 0.62, w) * (1.0 - door) * (1.0 - garage) * (1.0 - blank) * step(vWall.y, vFace.y);
      float frame = within(u, 0.0, 0.66, w) * within(v, 1.55, 0.73, w) * (1.0 - door) * (1.0 - garage) * (1.0 - blank) * step(vWall.y, vFace.y);
      float bars = max(within(u, 0.0, 0.035, w), within(v, 1.55, 0.035, w)) * (1.0 - smoothstep(0.05, 0.14, w));
      vec3 c = wall;
      // brick in courses, boards in laps: only close to
      c *= 1.0 + (kind < 0.45 ? 0.07 * (within(fract(vWall.y / 0.085), 0.5, 0.4, w / 0.085) - 0.8) * (1.0 - smoothstep(0.02, 0.06, w)) : kind < 0.75 ? 0.10 * (within(fract(vWall.y / 0.2), 0.5, 0.44, w / 0.2) - 0.88) * (1.0 - smoothstep(0.05, 0.15, w)) : 0.0);
      c = mix(c, vec3(0.52, 0.51, 0.48), frame);
      c = mix(c, mix(vec3(0.035, 0.045, 0.055), vec3(0.50, 0.49, 0.46), bars), glass);
      c = mix(c, mix(vec3(0.16, 0.05, 0.04), vec3(0.06, 0.09, 0.13), step(0.5, fract(own * 13.0))), door * within(u, 0.0, 0.48, w) * within(v, 1.05, 1.05, w));
      c = mix(c, vec3(0.46, 0.45, 0.42) * (0.9 + 0.1 * within(fract(v / 0.52), 0.5, 0.45, w / 0.52)), garage * within(u, 0.0, min(1.25, bay * 0.42), w) * within(v, 1.05, 1.05, w));
      c = mix(c, vec3(0.30, 0.29, 0.27), within(vWall.y, 0.0, 0.22, w));                        // the course it stands on
      c *= 1.0 - 0.35 * within(vWall.y, vFace.y, 0.3, w) * step(vWall.y, vFace.y + 0.02);       // and the eaves' shade under them
      tone = c;
    }
    tone = mix(tone, far_, smoothstep(0.7, 1.2, w));
    }
    gl_FragColor = vec4(seenIn(tone * lightOn(normalize(vNormal), 0.0) / 3.14159265, vWorld), 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;
const TREE_VERTEX = /* glsl */ `
  attribute vec4 tree;         // m east and north, across, high
  attribute float seed;
  uniform float uKeep;
  uniform vec3 uEyeAt;
  varying vec3 vWorld;
  varying vec2 vAt;
  varying float vSeed;
  varying vec3 vRight;
  varying vec3 vOver;
  void main() {
    float round_ = distance(tree.xy, uEyeAt.xy), keep = uKeep * (1.0 - smoothstep(0.8, 1.0, round_ / uEyeAt.z));
    vec4 w = modelMatrix * vec4(tree.x, tree.w * 0.5 * keep - dot(tree.xy, tree.xy) / (2.0 * ${RE.toFixed(1)}), -tree.y, 1.0);   // its foot on the ground
    vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), over = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
    w.xyz += keep * (right * position.x * tree.z * 0.56 + over * position.y * tree.w * 0.5);
    vWorld = w.xyz;
    vAt = position.xy;
    vSeed = seed;
    vRight = right;
    vOver = over;
    gl_Position = keep > 0.004 ? projectionMatrix * viewMatrix * w : vec4(2.0, 2.0, 2.0, 1.0);
  }
`;
const TREE_FRAGMENT = /* glsl */ `
  precision highp float;
  ${COMMON}
  ${AIR_GLSL}
  ${SKY_VIEW_GLSL}
  ${PRINT_GLSL}
  ${SEEN}
  varying vec3 vWorld;
  varying vec2 vAt;
  varying float vSeed;
  varying vec3 vRight;
  varying vec3 vOver;
  float h(float k) { return fract(sin(vSeed * 91.7 + k * 12.99) * 43758.5453); }
  float leafy(vec2 c) { return fract(sin(dot(c, vec2(12.9898, 78.233)) + vSeed * 37.0) * 43758.5453); }
  void main() {
    // A tree from the street: a trunk under a crown of billows that is not a ball. The crown is broader below its middle than at its
    // top, each billow takes the light on its own and the whole crown has a lit side besides; clumps of leaves break its outline and
    // its shade, close to; the hollows between billows are dark. From far (a pixel a twentieth of the tree and more) it is five billows.
    float w = fwidth(vAt.x), near_ = 1.0 - smoothstep(0.03, 0.09, w), best = -1.0;
    vec2 at = vAt + near_ * 0.07 * (vec2(leafy(floor(vAt * 13.0)), leafy(floor(vAt * 13.0) + 7.0)) - 0.5);
    vec3 n = vec3(0.0, 0.0, 1.0);
    int count = w > 0.05 ? 5 : 9;
    for (int i = 0; i < count; i++) {
      float k = float(i), a = 6.2832 * (k * 0.618 + 0.13 * h(k)), far = i == 0 ? 0.0 : 0.30 + 0.24 * h(k + 9.0), r = i == 0 ? 0.46 : 0.24 + 0.14 * h(k + 5.0);
      vec2 c = vec2(cos(a) * far * 0.92, 0.26 + sin(a) * far * 0.62 - 0.10 * abs(cos(a)));
      vec2 q = (at - c) / r;
      float z = 1.0 - dot(q, q);
      if (z > 0.0) { float front = sqrt(z) * r + 0.1 * h(k + 3.0); if (front > best) { best = front; n = vec3(q, sqrt(z)); } }
    }
    vec3 toEye = cross(vRight, vOver), tone;
    if (best < 0.0) {
      // the trunk, and a fork into the crown
      float girth = 0.045 + 0.02 * h(31.0) - 0.012 * vAt.y;
      if (abs(vAt.x - 0.03 * sin(vAt.y * 4.0 + vSeed * 9.0)) > girth || vAt.y > 0.2) discard;
      vec3 bark = mix(vec3(0.085, 0.07, 0.055), vec3(0.14, 0.125, 0.105), h(33.0)) * (0.85 + 0.3 * leafy(floor(vAt * vec2(60.0, 9.0))) * near_);
      gl_FragColor = vec4(seenIn(bark * lightOn(normalize(vRight * (vAt.x / girth) * 0.8 + toEye * 0.6), 0.1) / 3.14159265, vWorld), 1.0);
    } else {
      vec3 crown = normalize(vec3(vAt.x, (vAt.y - 0.26) * 1.2, 0.55)), m = normalize(mix(n, crown, 0.4));
      vec3 N = normalize(m.x * vRight + m.y * vOver + m.z * toEye);
      // leaves let light through: a crown's far side from the Sun is never as dark as a wall's
      tone = mix(vec3(0.080, 0.092, 0.036), vec3(0.150, 0.105, 0.045), h(21.0) * h(22.0)) * (0.75 + 0.5 * h(23.0));
      tone *= (0.62 + 0.38 * smoothstep(0.0, 0.3, best)) * (1.0 + near_ * 0.5 * (leafy(floor(vAt * 26.0) + 3.0) - 0.5));
      gl_FragColor = vec4(seenIn(tone * lightOn(N, 0.24) / 3.14159265, vWorld), 1.0);
    }
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

// A box with no floor and, over it, the two slopes of a roof whose pitch may be nought.
function boxGeometry() {
  const at = [], n = [], quad = (a, b, c, d, m) => { for (const p of [a, b, c, a, c, d]) { at.push(...p); n.push(...m); } };
  quad([-1, 0, 1], [1, 0, 1], [1, 0.5, 1], [-1, 0.5, 1], [0, 0, 1]);
  quad([1, 0, -1], [-1, 0, -1], [-1, 0.5, -1], [1, 0.5, -1], [0, 0, -1]);
  quad([1, 0, 1], [1, 0, -1], [1, 0.5, -1], [1, 0.5, 1], [1, 0, 0]);
  quad([-1, 0, -1], [-1, 0, 1], [-1, 0.5, 1], [-1, 0.5, -1], [-1, 0, 0]);
  quad([-1, 0.5, 1], [1, 0.5, 1], [1, 1, 0], [-1, 1, 0], [0, 1, 1]);
  quad([1, 0.5, -1], [-1, 0.5, -1], [-1, 1, 0], [1, 1, 0], [0, 1, -1]);
  for (const x of [1, -1]) for (const [p, m] of [[[x, 0.5, x], [x, 0, 0]], [[x, 0.5, -x], [x, 0, 0]], [[x, 1, 0], [x, 0, 0]]]) { at.push(...p); n.push(...m); }
  return { at, n };
}

// What stands, as the numbers the card takes: kept by the tract, so that a picture's worth is only laid end to end.
function boxesOf(all) {
  const n = all.length, box = new Float32Array(4 * n), stand = new Float32Array(4 * n), tone = new Float32Array(3 * n);
  all.forEach((b, i) => { box.set([b.w, b.d, b.h, b.code ? -b.code : b.seed === undefined ? 0 : 1.6 + 1.2 * b.seed], 4 * i); stand.set([b.x, b.y, Math.cos(b.turn), Math.sin(b.turn)], 4 * i); tone.set(b.tone, 3 * i); });
  return { n, box, stand, tone };
}
function crownsOf(all) {
  const n = all.length, tree = new Float32Array(4 * n), seed = new Float32Array(n);
  all.forEach((t, i) => { tree.set([t.x, t.y, t.w, t.h], 4 * i); seed[i] = t.seed; });
  return { n, tree, seed };
}
function joined(g, parts, sizes) {
  const n = parts.reduce((a, p) => a + p.n, 0);
  for (const [key, size] of Object.entries(sizes)) {
    const all = new Float32Array(size * n);
    let at = 0;
    for (const p of parts) { all.set(p[key], at); at += size * p.n; }
    g.setAttribute(key, new THREE.InstancedBufferAttribute(all, size));
  }
  return n;
}

const BELT = { reach: 9000, trees: 14000, seen: 22000 };   // m from the start: the sheds and the belt of trees always there; how many; from how far
const TOWNS_REACH = 70000;   // m from the start: as far as the houses and trees round a low eye go with it (the towns' outlines are known to 80 km)
const YARDS = 420;            // m round the eye: as far as a drive, a car and a fence stand by each house
const PLOTS = 4;              // a tract's houses and trees are kept in this many plots a side
const ROUND = { high: 900, gone: 1500 };     // m: as the eye climbs from one height to the next the houses and trees round it sink away

export class Standing {
  // uniforms: the globe's own; start: [lat, lon]
  constructor(uniforms, start) {
    this.start = start;
    this.uniforms = uniforms;
    this.group = new THREE.Group();
    this.group.name = 'orbit.standing';
    this.share = 0;
    this.cache = new Map();
    this.ahead = [];     // tracts to lay out before they are wanted: [i, j], the nearest last
    this.at = '';
    const of = (vertexShader, fragmentShader, own) => new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms: { ...uniforms, ...own }, side: THREE.DoubleSide });
    this.belt = { uKeep: { value: 1 }, uEyeAt: { value: new THREE.Vector3(0, 0, 1e9) } };
    this.round = { uKeep: { value: 1 }, uEyeAt: { value: new THREE.Vector3(0, 0, 1) } };
    this.close = { uKeep: { value: 1 }, uEyeAt: { value: new THREE.Vector3(0, 0, 1) } };   // what makes a street of the nearest houses
    this.materials = { yards: of(BOX_VERTEX, BOX_FRAGMENT, this.close), sheds: of(BOX_VERTEX, BOX_FRAGMENT, this.belt), belt: of(TREE_VERTEX, TREE_FRAGMENT, this.belt), homes: of(BOX_VERTEX, BOX_FRAGMENT, this.round), trees: of(TREE_VERTEX, TREE_FRAGMENT, this.round) };
  }

  // parts: lists of what is to stand, each as boxesOf or crownsOf has made numbers of it.
  boxes(name, parts) {
    const { at, n } = this.box || (this.box = boxGeometry()), g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
    this.put(name, g, joined(g, parts, { box: 4, stand: 4, tone: 3 }));
  }

  crowns(name, parts) {
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    this.put(name, g, joined(g, parts, { tree: 4, seed: 1 }));
  }

  put(name, geometry, count) {
    geometry.instanceCount = count;
    let m = this.group.children.find((c) => c.name === name);
    if (!m) { m = Object.assign(new THREE.Mesh(geometry, this.materials[name]), { name, frustumCulled: false }); this.group.add(m); } else { m.geometry.dispose(); m.geometry = geometry; }
    m.userData.count = count;
  }

  // The noise the maps were painted with, the tier's share of trees, and how far round the eye the houses stand, m (0:
  // none); laid out afresh when any changes.
  set(blocks, share, homes) {
    if (this.blocks === blocks && this.share === share && this.homes === homes) return;
    Object.assign(this, { blocks, share, homes, soft: smaller(blocks, blocks.n >> 1), softer: smaller(blocks, blocks.n >> 2), place: this.place || placeOf(this.start[0], this.start[1]), at: '', tractAt: '' });
    this.cache.clear();
    const n = Math.ceil(BELT.reach / HALF), tracts = [];
    for (let i = -n; i < n; i++) for (let j = -n; j < n; j++) { const t = tractAt(this.place, i, j); if (t.kind && Math.hypot(t.x, t.y) < BELT.reach) tracts.push(t); }
    this.boxes('sheds', [boxesOf(tracts.filter((t) => t.kind === 'works').flatMap((t) => shedsOf(this.place, t)))]);
    // tall ones, and thickest by the airfield's fence, whence the runway sees them
    const wooded = tracts.filter((t) => t.kind !== 'works').map((t) => ({ t, by: Math.max(Math.abs(t.x + 900) - 3500, Math.abs(t.y + 1150) - 4300) < 2100 ? 4 : 1 })), all = wooded.reduce((a, b) => a + b.by, 0);
    this.crowns('belt', [crownsOf(fence(this.blocks, Math.round(24000 * share)).concat(wooded.flatMap(({ t, by }) => treesOf(this.place, t, this.blocks, this.soft, Math.ceil((BELT.trees * share * 2.7 * by) / Math.max(1, all))).map((b) => ({ ...b, w: b.w * 1.5, h: b.h * 1.5 })))))]);
  }

  // The tracts round the eye, kept for a while. Those one tract further out than any that shows are laid out ahead, one a frame,
  // the nearest first: when the eye comes into the next tract all it wants is there, and is only put together. (Laid out as they
  // were wanted, a row of them stopped the picture for a fifth of a second every eight seconds of the approach.)
  near(east, north) {
    // Each tract's houses and trees are kept in sixteen plots, and only the plots the eye's circle reaches are sent to be drawn: by
    // whole tracts, two in three of what was sent stood outside it, sunk to nothing and still worked out corner by corner.
    const S = HALF / PLOTS, I2 = Math.floor(east / S), J2 = Math.floor(north / S), at = `${I2},${J2}`;
    const I = Math.floor(east / HALF), J = Math.floor(north / HALF), n = Math.ceil(this.homes / HALF);
    if (at === this.at) {
      let key = this.ahead.pop();
      while (key && this.cache.has(key.join())) key = this.ahead.pop();
      if (key) this.tract(...key);
      return;
    }
    this.at = at;
    const homes = [], trees = [], yards = [], far = [], ex = (I2 + 0.5) * S, ey = (J2 + 0.5) * S, reach = this.homes + 1.42 * S;
    for (let i = I - n - 1; i <= I + n + 1; i++) for (let j = J - n - 1; j <= J + n + 1; j++) {
      if (Math.max(Math.abs(i - I), Math.abs(j - J)) > n) { if (!this.cache.has(`${i},${j}`)) far.push([i, j]); continue; }
      const c = this.tract(i, j);
      for (let g = 0; g < PLOTS * PLOTS; g++) {
        if (Math.hypot((i * PLOTS + (g % PLOTS) + 0.5) * S - ex, (j * PLOTS + Math.floor(g / PLOTS) + 0.5) * S - ey) > reach) continue;
        if (c.homes[g]) homes.push(c.homes[g]);
        if (c.yards[g] && Math.hypot((i * PLOTS + (g % PLOTS) + 0.5) * S - ex, (j * PLOTS + Math.floor(g / PLOTS) + 0.5) * S - ey) <= YARDS + 1.42 * S) yards.push(c.yards[g]);
        if (c.trees[g]) trees.push(c.trees[g]);
      }
      if (c.sheds.n && Math.hypot((i + 0.5) * HALF - ex, (j + 0.5) * HALF - ey) < this.homes + HALF) homes.push(c.sheds);
    }
    const x = east / HALF - 0.5, y = north / HALF - 0.5;
    if (`${I},${J}` !== this.tractAt) { this.tractAt = `${I},${J}`; this.ahead = far.sort((a, b) => Math.hypot(b[0] - x, b[1] - y) - Math.hypot(a[0] - x, a[1] - y)); }   // the nearest last, for pop()
    this.boxes('homes', homes);
    this.boxes('yards', yards);
    this.crowns('trees', trees);
  }

  tract(i, j) {
    const key = `${i},${j}`;
    let c = this.cache.get(key);
    if (c) { this.cache.delete(key); this.cache.set(key, c); return c; }   // to the end of the line: the one longest unused goes first
    const t = tractAt(this.place, i, j), S = HALF / PLOTS, built = t.kind === 'homes' ? homesOf(this.place, t, this.softer) : [];
    const plots = (all, of) => { const by = Array.from({ length: PLOTS * PLOTS }, () => []); for (const b of all) by[Math.min(PLOTS - 1, Math.max(0, Math.floor((b.x - i * HALF) / S))) + PLOTS * Math.min(PLOTS - 1, Math.max(0, Math.floor((b.y - j * HALF) / S)))].push(b); return by.map((l) => (l.length ? of(l) : null)); };
    // past the belt round the field no shed stands for good: there the big roofs come up round the eye with the houses, or from low
    // over them a tract of works is grey slabs painted on the ground
    c = { homes: plots(built, boxesOf), yards: plots(built.flatMap(yardOf), boxesOf), sheds: boxesOf(t.kind === 'works' && Math.hypot(t.x, t.y) >= BELT.reach ? shedsOf(this.place, t) : []), trees: plots(t.kind === 'homes' || t.kind === 'open' ? treesOf(this.place, t, this.blocks, this.soft, Math.round(1500 * this.share)) : [], crownsOf) };
    this.cache.set(key, c);
    if (this.cache.size > 420) this.cache.delete(this.cache.keys().next().value);
    return c;
  }

  // Each frame: the eye, m east and north of the start and up.
  update(east, north, alt) {
    const off = Math.hypot(east, north), belt = this.share > 0 && alt < 9000 && off < BELT.seen, round = this.share > 0 && this.homes > 0 && alt < ROUND.gone && off < TOWNS_REACH;
    this.group.visible = belt || round;   // the houses go with the eye, to Dallas and past it: the belt round the field is what stays behind
    if (round) this.near(east, north);
    this.belt.uKeep.value = 1 - smooth(5000, 9000, alt);
    this.round.uKeep.value = 1 - smooth(ROUND.high, ROUND.gone, alt);
    this.round.uEyeAt.value.set(east, north, this.homes || 1);
    this.close.uKeep.value = this.round.uKeep.value;
    this.close.uEyeAt.value.set(east, north, YARDS);
    for (const c of this.group.children) c.visible = c.name === 'sheds' || c.name === 'belt' ? belt : round;
  }
}
