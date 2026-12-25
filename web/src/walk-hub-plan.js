// The hub's hall, as a plan: where its floor is glass. The hall is a drum about the Ring's axis (orbit_walk.h's lobby: its
// floor 150 m from the axis, where one weighs three hundredths of a g), inside the hub's barrel, which is 10 m further
// out. What makes it unlike any other room is what is outside it, so its floor is cut through to the barrel in a belt of
// wells, glazed level with the floor and walked on: under the feet the spokes go away to the land five kilometres down,
// the land goes round, and the Earth goes by behind it. The Sun comes in through the wells and crosses the hall once in
// each turn of the wheel. No three.js here: the page's tests read this file as it is. MIT.

import { RING } from './core.js';
import { WALK } from './walk-core.js';

const TAU = 2 * Math.PI, SECTOR = TAU / RING.spokes;

// Chosen. The belt lies past the hub's collar (60 m along the axis: from a well one sees its face, not its inside), and
// each well between a spoke and the radiator that stands midway to the next: twelve of them, two to a sector, a
// quarter and three quarters of the way across it.
export const HALL = {
  r: WALK.lobby, shell: RING.hub, c0: WALK.lobbyC0, c1: WALK.lobbyC1,
  wells: 2 * RING.spokes, wellC0: 62, wellC1: 88, wellArc: 56,   // m along the axis; m of arc on the floor
  // through the 10 m of the hub's shell a well widens to its mouth in the barrel, so that one sees out of it from beside it and
  // not only from over it: by this much at each end round the floor, and along the axis toward the collar and away from it
  // (where the hub's first hoop is, 100 m along)
  splayS: 6, splayC0: 2, splayC1: 6,
  pane: 8,           // m: the glass is in panes this large, in a frame one can see one is standing on
  sunSoft: 0.00465,  // the Sun's half-width, rad: how soft the edge of its light is, a metre for each 215 m gone
};
export const WELL_HALF = HALL.wellArc / 2;
// The line on the floor from the hatch's way out onto the nearest well's glass: it leaves that way at c and goes round to s.
export const GLASS_WAY = { c: 34, s: 0.25 * SECTOR * HALL.r - HALL.wellArc / 2 + 8 };
// The middle of well i, rad round the axis from spoke 0 (spinward), and all of them.
export const wellAngle = (i) => (Math.floor(i / 2) + (i % 2 ? 0.75 : 0.25)) * SECTOR;
export const WELLS = Array.from({ length: HALL.wells }, (_, i) => wellAngle(i));

const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// How much of a well is at th round the axis and c along it, its edge blur metres soft: 1 in the glass, 0 in the floor.
// mouth: 0 for the glass in the floor, 1 for the well's mouth in the barrel.
export function wellAt(th, c, blur = 1e-6, mouth = 0) {
  const k = th / SECTOR, f = k - Math.floor(k);
  const off = Math.min(Math.abs(f - 0.25), Math.abs(f - 0.75)) * SECTOR * HALL.r;
  return smooth(-blur, blur, WELL_HALF + mouth * HALL.splayS - off) * smooth(-blur, blur, Math.min(c - HALL.wellC0 + mouth * HALL.splayC0, HALL.wellC1 + mouth * HALL.splayC1 - c));
}

// How much of the Sun's light reaches p in the hall (the Ring's frame: y the axis) from the direction d, a unit vector:
// what gets in through a well's glass and its mouth in the barrel. `past(q, d)`: how much of it gets as far as q, outside
// (walk-math.js's sunReach: the rim walls and the hull). The shader below says the same.
export function hallSun(p, d, past = () => 1) {
  const rp = Math.hypot(p[0], p[2]);
  if (rp > HALL.r + 0.05) return p[0] * d[0] + p[2] * d[2] > 0 ? 1 : 0;   // down a well: its sunward wall is lit
  const a = d[0] * d[0] + d[2] * d[2];
  if (a < 1e-6) return 0;
  const b = p[0] * d[0] + p[2] * d[2];
  const out = (R) => (-b + Math.sqrt(Math.max(0, b * b - a * (rp * rp - R * R)))) / a;
  const t = out(HALL.r), t2 = out(HALL.shell), at = (s) => [p[0] + s * d[0], p[1] + s * d[1], p[2] + s * d[2]];
  const q = at(t), q2 = at(t2), blur = 0.3 + HALL.sunSoft * t;
  const w = wellAt(Math.atan2(q[0], q[2]), q[1], blur) * wellAt(Math.atan2(q2[0], q2[2]), q2[1], blur, 1);
  return w <= 0 ? 0 : w * 0.9 * past(at(t2 + 3), d);
}

// Where in the picture the wells are, for an eye in the hall (the Ring's frame) looking along the camera's axes
// { fwd, up, right } with this vertical field of view (degrees) and aspect: boxes round them, each as parts of the picture
// from its left and its bottom edges, { x0, x1, y0, y1 }; none when no well is in it. The sky is drawn only there
// (cut.js), and the Earth is the dearest thing there is to draw: so wells that lie apart in the picture get a box each,
// `most` of them at the most, and not one box round all of them with the hall's wall in its middle.
export function hallSkyBoxes(eye, axes, fovDeg, aspect, most = 4) {
  const ty = Math.tan((fovDeg * Math.PI) / 360), tx = ty * aspect, NEAR = 0.05, boxes = [];
  for (const mid of WELLS) {
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, ahead = false;
    for (let i = 0; i <= 6; i++) {
      const th = mid + ((i / 3 - 1) * WELL_HALF) / HALL.r, sn = Math.sin(th), cs = Math.cos(th);
      for (let j = 0; j <= 2; j++) {
        const c = HALL.wellC0 + (j / 2) * (HALL.wellC1 - HALL.wellC0);
        const v = [HALL.r * sn - eye[0], c - eye[1], HALL.r * cs - eye[2]];
        const z = v[0] * axes.fwd[0] + v[1] * axes.fwd[1] + v[2] * axes.fwd[2];
        if (z > NEAR) ahead = true;
        // a corner behind the eye is taken to be far off to its side: the well then reaches the picture's edge there
        const zz = Math.max(z, NEAR);
        const x = (v[0] * axes.right[0] + v[1] * axes.right[1] + v[2] * axes.right[2]) / (zz * tx);
        const y = (v[0] * axes.up[0] + v[1] * axes.up[1] + v[2] * axes.up[2]) / (zz * ty);
        x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
      }
    }
    if (!ahead || x1 < -1 || x0 > 1 || y1 < -1 || y0 > 1) continue;
    const part = (x) => Math.min(1, Math.max(0, (x + 1) / 2));
    boxes.push({ x0: part(x0 - 0.03), x1: part(x1 + 0.03), y0: part(y0 - 0.03), y1: part(y1 + 0.03) });
  }
  // boxes that touch are one; then, while there are too many, the two that cost least to join
  const area = (b) => (b.x1 - b.x0) * (b.y1 - b.y0), join = (a, b) => ({ x0: Math.min(a.x0, b.x0), x1: Math.max(a.x1, b.x1), y0: Math.min(a.y0, b.y0), y1: Math.max(a.y1, b.y1) });
  const extra = (a, b) => area(join(a, b)) - area(a) - area(b);
  for (;;) {
    let best = null;
    for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
      const e = extra(boxes[i], boxes[j]);
      if (!best || e < best.e) best = { i, j, e };
    }
    if (!best || (best.e > 0.002 && boxes.length <= most)) break;
    boxes[best.i] = join(boxes[best.i], boxes[best.j]);
    boxes.splice(best.j, 1);
  }
  return boxes;
}
// The one box round all of them, or null.
export function hallSkyBox(eye, axes, fovDeg, aspect) {
  const boxes = hallSkyBoxes(eye, axes, fovDeg, aspect, 1);
  return boxes.length ? boxes.reduce((a, b) => ({ x0: Math.min(a.x0, b.x0), x1: Math.max(a.x1, b.x1), y0: Math.min(a.y0, b.y0), y1: Math.max(a.y1, b.y1) })) : null;
}

const f = (x) => Number(x).toFixed(4);
// The hall's light, for walk-world.js's shaders, after their sunReach and upAt: its own lamps, warm; the Sun through
// the wells, hard and white, going round; and down a well the light of what is outside.
export const HALL_GLSL = /* glsl */ `
  float wellAt(float th, float c, float blur, float mouth) {
    float k = th / ${f(SECTOR)}, fr = k - floor(k);
    float off = min(abs(fr - 0.25), abs(fr - 0.75)) * ${f(SECTOR * HALL.r)};
    return smoothstep(-blur, blur, ${f(WELL_HALF)} + mouth * ${f(HALL.splayS)} - off)
      * smoothstep(-blur, blur, min(c - ${f(HALL.wellC0)} + mouth * ${f(HALL.splayC0)}, ${f(HALL.wellC1)} + mouth * ${f(HALL.splayC1)} - c));
  }
  float hallSun(vec3 p, vec3 d) {
    float rp = length(p.xz);
    if (rp > RL + 0.05) return dot(p.xz, d.xz) > 0.0 ? 1.0 : 0.0;
    float a = dot(d.xz, d.xz);
    if (a < 1e-6) return 0.0;
    float b = dot(p.xz, d.xz);
    float t = (-b + sqrt(max(0.0, b * b - a * (rp * rp - RL * RL)))) / a;
    float t2 = (-b + sqrt(max(0.0, b * b - a * (rp * rp - HUB * HUB)))) / a;
    vec3 q = p + t * d, q2 = p + t2 * d;
    float blur = 0.3 + ${f(HALL.sunSoft)} * t;
    float w = wellAt(atan(q.x, q.z), q.y, blur, 0.0) * wellAt(atan(q2.x, q2.z), q2.y, blur, 1.0);
    if (w <= 0.0) return 0.0;
    return w * 0.9 * sunReach(p + (t2 + 3.0) * d, d);
  }
  vec3 hallLight(vec3 p, vec3 n) {
    float r = length(p.xz), ndu = dot(n, upAt(p));
    float lamp = pow(clamp(RL / max(r, 20.0), 1.0, 7.5), 0.55);   // nearer the axis and its lamps, brighter
    vec3 light = uLobbyLight * (0.5 + 0.42 * ndu) * lamp + vec3(0.02) + uSunLight * 0.012;
    float ndl = dot(n, uSun);
    if (ndl > 0.0 && uSunLight.r + uSunLight.g > 0.0) light += uSunLight * ndl * hallSun(p + n * 0.05, uSun);
    light += (uFillSky * 0.12 + uEarthLight) * smoothstep(RL + 0.2, RL + 4.0, r);
    return light;
  }
`;

// ---- how the hall is painted ------------------------------------------------------------------------------------------

// Each well looks down on one country of the wheel, always the same one, since the hub turns with it (ring-land.js's
// REACHES, in their order from spoke 1): its colour is on the floor beside the well and on the sign over it. Chosen.
export const REACH_COLOURS = [[0.22, 0.48, 0.80], [0.04, 0.42, 0.50], [0.74, 0.55, 0.10], [0.72, 0.26, 0.13], [0.09, 0.36, 0.16], [0.66, 0.20, 0.44]];

// The floor and the end walls, for walk-world.js's shader of boxes, after its lines() and hash(). The floor: rubber tile
// to hold a sole by, plate round the wells, a line round each well's glass and the colour of the country under it. An end
// wall: a dado one can find with a hand, a lit line over it, two rows of windows of the rooms behind (most lit: people work
// here), then panels up to the axis.
export const HALL_PAINT_GLSL = /* glsl */ `
  const vec3 REACH_COLOUR[6] = vec3[6](${REACH_COLOURS.map((c) => `vec3(${c.map(f).join(', ')})`).join(', ')});
  vec3 hallFloor(vec3 p, float th) {
    float s = th * RL, c = p.y, fs = length(vec2(fwidth(p.x), fwidth(p.z))), fc = fwidth(p.y), fw = max(fs, fc);
    bool belt = c > 58.0;
    float size = belt ? 2.0 : 1.0;
    vec3 col = belt ? vec3(0.2, 0.21, 0.23) : vec3(0.125, 0.13, 0.145);
    col *= 0.86 + 0.14 * hash(floor(vec2(s, c) / size));
    col *= 1.0 - 0.4 * max(lines(s, size, 0.02, fs), lines(c, size, 0.02, fc));
    float k = th / ${f(SECTOR)}, fr = k - floor(k);
    int reach = int(mod(floor(k), 6.0));
    float off = min(abs(fr - 0.25), abs(fr - 0.75)) * ${f(SECTOR * HALL.r)};
    float d = max(off - ${f(WELL_HALF)}, max(${f(HALL.wellC0)} - c, c - ${f(HALL.wellC1)}));   // m outside the nearest well's glass
    col = mix(col, vec3(0.72, 0.52, 0.07), lines(d - 0.5, 1000.0, 0.09, fw));
    col = mix(col, REACH_COLOUR[reach], step(abs(d - 1.5), 0.4) * step(c, ${f(HALL.wellC0)}) * step(off, ${f(WELL_HALF)}));
    col = mix(col, vec3(0.5), lines(c - 58.0, 1000.0, 0.05, fc));
    col *= 0.7 + 0.3 * smoothstep(0.0, 2.5, min(c - ${f(HALL.c0)}, ${f(HALL.c1)} - c));   // dimmer in the corner under a wall
    return col;
  }
  vec3 hallWall(vec3 p, float th, float r, out vec3 emit) {
    emit = vec3(0.0);
    float h = RL - r, fh = fwidth(r), fa = length(vec2(fwidth(p.x), fwidth(p.z)));
    vec3 col = vec3(0.46, 0.44, 0.40);
    float ray = 6.2831853 / 24.0, offa = abs(th - ray * floor(th / ray + 0.5)) * r;
    col *= 1.0 - 0.3 * max(lines(r, 15.0, 0.12, fh), lines(offa, 1000.0, 0.12, fa) * step(22.0, r));
    if (r < 21.0) col = vec3(0.12, 0.125, 0.135);
    if (h < 3.2) {
      col = vec3(0.04, 0.115, 0.135) * (0.9 + 0.1 * hash(vec2(floor(th * RL / 1.2), 1.0)));
      col *= 1.0 - 0.35 * lines(th * RL, 1.2, 0.015, fa);
      col *= 0.55 + 0.45 * smoothstep(0.0, 0.4, h);
    }
    emit += vec3(1.0, 0.72, 0.42) * 2.5 * lines(h - 3.3, 1000.0, 0.05, fh);
    // the rooms behind: two storeys of windows, a room three panes wide, most rooms lit, each as bright as its own lamp
    float row = max(step(abs(h - 7.0), 0.85), step(abs(h - 10.6), 0.85));
    float n = th / 6.2831853 * 720.0, room = floor(n / 3.0) + (h > 8.8 ? 311.0 : 0.0);
    float pane = step(abs(fract(n) - 0.5), 0.42), on = step(hash(vec2(room, 5.0)), 0.6);
    vec3 glow = mix(vec3(1.0, 0.7, 0.4), vec3(0.55, 0.78, 1.0), step(0.88, hash(vec2(room, 9.0)))) * (0.35 + 0.65 * hash(vec2(room, 2.0)));
    float near = 1.0 - smoothstep(0.4, 1.6, fa);   // far off, the windows as their average
    col = mix(col, vec3(0.03, 0.035, 0.04), row * pane * near);
    col *= 1.0 - 0.25 * step(abs(h - 8.8), 2.9) * (1.0 - row);   // the band they are set in
    emit += glow * 0.9 * row * mix(0.5, pane * on, near);
    col *= 0.8 + 0.2 * smoothstep(0.0, 14.0, h);
    return col;
  }
`;

// ---- the wells' lining ---------------------------------------------------------------------------------------------------------

// Through 10 m of shell a well is as much lining as glass to whoever stands beside it and not over it. So the lining is polished
// plate, and shows what is outside by reflection: the Earth where it stands, the band of the land where a line from the
// plate meets the wheel's floor, lit where the Sun is on it, and the dark between. Worked out, not mirrored: the land in it is its
// colour and its light, not its streets. d: the way the reflected line goes, a unit vector.
export const LINING_GLSL = /* glsl */ `
  vec3 hallOutside(vec3 p, vec3 d) {
    float rp = length(p.xz);
    if (dot(p.xz, d.xz) <= 0.02 * rp) return uLobbyLight * 0.22;        // back into the hall: its own light
    vec3 col = vec3(0.0);
    float earth = smoothstep(0.34, 0.40, dot(d, uEarth));               // the Earth, 68 degrees to its limb from here
    col += earth * (vec3(0.02, 0.03, 0.06) + vec3(0.9, 1.25, 1.9) * uEarthLight * (0.6 + 2.2 * smoothstep(0.34, 0.5, dot(d, uEarth)) ));
    float a = dot(d.xz, d.xz);
    if (a > 1e-6) {                                                     // the land, where the line meets the floor's cylinder
      float b = dot(p.xz, d.xz), t = (-b + sqrt(max(0.0, b * b - a * (rp * rp - RF * RF)))) / a;
      vec3 q = p + t * d;
      float on = 1.0 - smoothstep(HALF - 30.0, HALF + 30.0, abs(q.y));
      if (on > 0.0) {
        vec3 up = vec3(-q.x, 0.0, -q.z) / RF;
        vec3 land = mix(vec3(0.06, 0.12, 0.045), vec3(0.05, 0.09, 0.12), 0.5 + 0.5 * sin(atan(q.x, q.z) * 7.0 + q.y * 0.004));
        vec3 light = uFillSky * 0.6 + uSunLight * max(dot(up, uSun), 0.0) * sunReach(q + up * 2.0, uSun);
        col = mix(col, land * light, on);
      }
    }
    return col;
  }
  // a plate of the lining at p facing n, seen from the eye: what it mirrors, more of it the lower one looks along it; and its seams
  vec3 hallLining(vec3 base, vec3 p, vec3 n, out vec3 emit) {
    vec3 v = normalize(p - cameraPosition);
    float fres = 0.3 + 0.7 * pow(1.0 - max(dot(-v, n), 0.0), 3.0), r = length(p.xz);
    float seam = 1.0 - 0.5 * max(lines(r - RL, 2.5, 0.03, fwidth(r)), lines(atan(p.x, p.z) * RL, 4.0, 0.03, length(vec2(fwidth(p.x), fwidth(p.z)))));
    emit = hallOutside(p, reflect(v, n)) * fres * seam;
    return base * (1.0 - fres) * seam;
  }
`;

// ---- the dial ---------------------------------------------------------------------------------------------------------------

// On the far wall, straight before whoever comes in at the hatch: the wheel as it stands round the hall at this moment, each
// country in its colour in the direction it really lies from here (spoke 1 and the hatch's floor at the foot of the dial), the
// part of the land the Sun is on bright and the rest dim, and round its edge where the Sun and the Earth stand. The hall turns
// with the wheel, so the countries keep their places on it and the day goes round them once in 142 s. From the hatch the land
// itself cannot be in the first picture (the wells there are seen edge on, or look past the band to the sky): the dial is.
export const DIAL = { s: 0, h: 31.2, r: 13.5 };   // where on the far wall: m round the floor from the hatch's line, m up to its middle, its radius
// Where on the dial (across to spinward and up, in radii) the land at th round the wheel from spoke 1 is drawn, and what is there
// at such a place: { reach, lit } on the band of the land, null off it. sun: toward it, the Ring's frame.
export const dialPlace = (th, r = 0.74) => [r * Math.sin(th), -r * Math.cos(th)];
export function dialAt(u, v, sun) {
  const r = Math.hypot(u, v), th = Math.atan2(u, -v);
  if (r < 0.62 || r > 0.86) return null;
  const k = Math.floor(th / SECTOR), l = Math.hypot(sun[0], sun[2]) || 1;
  return { reach: ((k % 6) + 6) % 6, lit: smooth(-0.15, 0.15, -(Math.sin(th) * sun[0] + Math.cos(th) * sun[2]) / l) };
}
export const DIAL_GLSL = /* glsl */ `
  vec3 hallDial(vec3 p) {
    vec2 q = vec2(p.x - ${f(DIAL.s)}, ${f(HALL.r - DIAL.h)} - p.z) / ${f(DIAL.r)};
    float r = length(q), th = atan(q.x, -q.y), fw = fwidth(r) * 1.5;
    vec2 sun = normalize(uSun.xz + vec2(1e-5, 0.0)), earth = normalize(uEarth.xz + vec2(1e-5, 0.0));
    vec3 col = vec3(0.006, 0.008, 0.012);
    // the land: six countries, the Sun on those whose floor faces it
    float band = smoothstep(0.62 - fw, 0.62 + fw, r) * (1.0 - smoothstep(0.86 - fw, 0.86 + fw, r));
    float k = th / ${f(SECTOR)}, lit = smoothstep(-0.15, 0.15, -dot(vec2(sin(th), cos(th)), sun)) * step(0.01, uSunLight.g);
    vec3 land = REACH_COLOUR[int(mod(floor(k), 6.0))] * (0.1 + 1.1 * lit);
    float deck = step(abs(th - ${f((RING.deck.angle * Math.PI) / 180)}), ${f(RING.deck.arc / RING.floor / 2)}) * step(abs(r - 0.74), 0.045);
    land = mix(land, vec3(0.55) * (0.25 + 0.75 * lit), deck);
    col = mix(col, land, band);
    // the spokes and the hub
    float off = abs(k - floor(k + 0.5)) * ${f(SECTOR)} * r;
    col = mix(col, vec3(0.22, 0.23, 0.25), (1.0 - smoothstep(0.012 - fw, 0.012 + fw, off)) * step(r, 0.62));
    col = mix(col, vec3(0.5, 0.42, 0.28), 1.0 - smoothstep(0.07 - fw, 0.07 + fw, r));
    // where the Sun and the Earth stand, round the edge
    vec2 at = vec2(q.x, -q.y);
    col = mix(col, vec3(1.6, 1.3, 0.6), (1.0 - smoothstep(0.05 - fw, 0.05 + fw, length(at - 0.93 * sun))) * step(0.01, uSunLight.g));
    col = mix(col, vec3(0.15, 0.45, 1.3), 1.0 - smoothstep(0.065 - fw, 0.065 + fw, length(at - 0.93 * earth)));
    col += vec3(0.10, 0.11, 0.12) * (1.0 - smoothstep(0.0, fw, abs(r - 0.985) - 0.006));
    return col * step(r, 1.0);
  }
`;

// ---- who is in the hall ------------------------------------------------------------------------------------------------

export const HALL_MOST = { low: 5, medium: 12, high: 18, ultra: 18 };
const ROUND = TAU * HALL.r, RL = HALL.r;
const seeded = (i, k) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };

// Who is in the hall at t (s), at most `most` of them: [{ kind, s, c, to (rad round from spinward toward +c), does, since, ... }], the
// nearest the hatch first. A greeter by the hatch who waves at whoever comes aboard, and then points to the nearest well; the desk's clerk; somebody
// on the bench; people at the wells' rails looking down at their country, one of them pointing; one holding on; and those
// who go round the belt at a walk, both ways, as people do who have a wheel to look after.
export function hallPeople(t, most = 18) {
  const fixed = [
    // (who waves, then turns and points the way to the glass, for a while)
    { kind: 'crew', s: 1.5, c: HALL.c0 + 5.5, to: -2.07 + 3.27 * smooth(9, 10.5, t), does: t < 9 ? 'wave' : t > 10.5 && t < 45 ? 'point' : 'stand', since: t < 9 ? t : t - 9, own: 0.31 },
    { kind: 'shirt', s: 9, c: HALL.c0 + 1.6, to: Math.PI / 2, does: 'stand', since: t, own: 0.45, looks: true },
    { kind: 'dress', s: -8, c: HALL.c0 + 0.45, to: Math.PI / 2, does: 'sit', since: t, own: 0.2 },
  ];
  const atWells = [], walkers = [];
  [0, 1, 11, 3, 6, 8].forEach((w, i) => {
    const mid = WELLS[w] * RL, end = i % 2 ? 1 : -1, s = mid + end * (WELL_HALF + 0.95), c = HALL.wellC0 + 4 + 14 * seeded(w, 1);
    atWells.push({ kind: ['pack', 'shirt', 'dress', 'crew'][i % 4], s, c, to: end > 0 ? Math.PI : 0, does: i === 1 ? 'point' : i === 4 ? 'hold' : 'look', since: t, own: seeded(w, 2), well: mid, grip: [0.38, 1.02, -0.2] });
    if (i < 2) atWells.push({ kind: i ? 'shirt' : 'dress', s: s + end * 0.1, c: c + 1.1, to: end > 0 ? Math.PI : 0, does: 'stand', since: t, own: seeded(w, 3), well: mid });
  });
  // round the belt, on the line between the lifts and the wells
  for (let i = 0; i < 7; i++) {
    const way = i % 2 ? 1 : -1, pace = 0.9 + 0.35 * seeded(i, 4), s = ((seeded(i, 5) * ROUND + way * pace * t) % ROUND + ROUND) % ROUND;
    walkers.push({ kind: ['doctor', 'crew', 'shirt', 'pack', 'crew', 'dress', 'shirt'][i], s, c: 55.5 + 2.2 * seeded(i, 6), to: way > 0 ? 0 : Math.PI, does: 'walk', pace, since: t + 9 * seeded(i, 7), own: seeded(i, 8) });
  }
  // so that whatever the tier has room for is some of each
  return [fixed[0], fixed[1], atWells[0], atWells[1], walkers[0], fixed[2], walkers[1], ...atWells.slice(2, 4), walkers[2], ...atWells.slice(4), ...walkers.slice(3)].slice(0, most);
}
