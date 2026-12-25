// sea-water.js — the Gulf's water near enough to have a shape: a fan of rings laid out round the point under the eye, out past the horizon,
// each corner lifted to the height the core is solid at there and then (sea-level.js, orbit_sea.h), and coloured pixel by pixel in the globe's
// own air: the sky it mirrors is the sky's table (earth-sky.js), the Sun's light that of the ground's, the haze before it that of
// everything's. The waves too small or too far off for a pixel to tell are not left out but counted: they roughen the mirror (Cox and Munk's
// slopes; Bruneton, Neyret and Holzschuch 2010 for what a rough sea mirrors on the mean). Far off it goes over into the globe's sea. MIT.

import * as THREE from 'three';
import { AIR_GLSL } from './earth-air.js';
import { PRINT_GLSL, SKY_VIEW_GLSL } from './earth-sky.js';
import { RE } from './frames.js';
import { FoamMap } from './sea-foam.js';
import { CARRIED, GREAT, GREAT_LONG, GULF, REACH, SEA_WAVES, STEEPNESS, TO_SHORE } from './sea-level.js';
import { SmallWaves } from './sea-small.js';
import { FINEST } from './sea-spectrum.js';

const f = (x) => { const t = String(x); return /[.e]/.test(t) ? t : `${t}.0`; };
export const RIPPLES = 14, DISHES = 3;
export const CRAFT_PLAN = { x0: -22, x1: 18, z: 12, shade: 6 };   // craft.js's PLAN and SHADE

export const GREAT_GLSL = /* glsl */ `
  // The great wave (sea.cpp, greatAt). uGreat: the eye along the way it goes, from its crest, and to the right of that way, m; its height,
  // m (0: there is none); how far it has broken. uGreatLong: the lengths of its front and its back; the draw-down's depth, and how far ahead. uDrawLong: that one's length.
  uniform vec4 uGreat;
  uniform vec4 uGreatLong;
  uniform float uDrawLong;
  const vec2 SHOREWARD = vec2(${f(TO_SHORE[0].toFixed(9))}, ${f(TO_SHORE[1].toFixed(9))});
  const float E1 = ${f((0.75 * STEEPNESS).toFixed(6))}, E2 = ${f((0.625 * STEEPNESS * STEEPNESS).toFixed(6))}, E3 = ${f((1.2625 * STEEPNESS * STEEPNESS).toFixed(6))};
  vec2 alongAside(vec2 g) { return vec2(dot(g, SHOREWARD), g.x * SHOREWARD.y - g.y * SHOREWARD.x) + uGreat.xy; }
  float crestAhead(float b) { return 15.0 * sin(b / 377.0) + 9.0 * sin(b / 163.0 + 2.0) - b * b / ${f(2 * GREAT.bow)}; }
  float crestHigher(float b) { return 1.0 + 0.045 * sin(b / 510.0 + 1.1) + 0.03 * sin(b / 211.0 + 4.0); }
  // its height at p, m along and aside; and into on: how far ahead of its crest that is, in its own lengths there
  float greatHigh(vec2 p, out float on) {
    float x = p.x - crestAhead(p.y), u = x / (x > 0.0 ? uGreatLong.x : uGreatLong.y), v = (x - uGreatLong.w) / uDrawLong;
    on = u;
    float a = exp(-min(abs(u), 12.0)), s = 2.0 * a / (1.0 + a * a), s2 = s * s, t2 = 1.0 - s2;
    float b = exp(-min(abs(v), 12.0)), d = 2.0 * b / (1.0 + b * b);
    return (1.0 - smoothstep(${f(GREAT.full)}, ${f(GREAT.gone)}, abs(p.y))) * (uGreat.z * crestHigher(p.y) * (s2 - E1 * s2 * t2 + E2 * s2 * t2 - E3 * s2 * s2 * t2) - uGreatLong.z * d * d);
  }
  // how far on it has carried the water, m
  float greatCarried(float on, float aside) { return (1.0 - smoothstep(${f(GREAT.full)}, ${f(GREAT.gone)}, abs(aside))) * uGreat.z * ${f((GREAT_LONG / GULF.depth).toFixed(6))} * (1.0 - tanh(clamp(on, -9.0, 9.0))); }

  // What a ray from a place on the water, p m along and aside of the great wave's crest and h m up, meets of it on a way w (m along, aside and up for
  // each it goes): how much of the ray is clear, 0 to 1, and into inside how many metres of it lie in the water, with what share of its first few does.
  float greatClear(vec2 p, float h, vec3 w, float far, out vec2 inside) {
    float clear_ = 1.0, on, was = 0.0;
    inside = vec2(0.0);
    for (int i = 0; i < 12; i++) {
      float x = (float(i) + 0.6) / 12.0, t = far * x * x, over = h + w.z * t - greatHigh(p + w.xy * t, on);   // closer together near by
      clear_ = min(clear_, smoothstep(-0.02, 0.03, over / t));
      float in_ = smoothstep(1.0, -1.0, over);
      inside.x += (t - was) * in_;
      if (i < 3) inside.y = max(inside.y, in_);
      was = t;
    }
    return clear_;
  }
`;

// What the great wave leaves on the water it lifts. The water under it is drawn together along its way, by as much again as it is lifted over the depth, and so is
// whatever floats on it: the old foam of the sea lies in lines along the wave from some way up its face, over the top and for a kilometre and more behind, where it is
// drawn apart again. Thin, and few: at the most a sixth of the water there is white, and the face stays dark, for it is its dark face that tells it from a
// horizon. (Tried and thrown out: streaks combed up the face by the wind of its going. Heavy, they were icicles on a wall; fine, hair.)
export const STREAKS_GLSL = /* glsl */ `
  float streakHash(vec2 i) { i = mod(i, 289.0); return fract(sin(i.x * 12.9898 + i.y * 78.233) * 43758.5453); }
  float streakGrain(vec2 q) {
    vec2 i = floor(q), f = fract(q), u = f * f * (3.0 - 2.0 * f);
    return mix(mix(streakHash(i), streakHash(i + vec2(1.0, 0.0)), u.x), mix(streakHash(i + vec2(0.0, 1.0)), streakHash(i + vec2(1.0, 1.0)), u.x), u.y);
  }
  // w: a place on the water (not on the wave: the foam lies where it was left), m along the wave's way and aside; on: how far ahead of the crest that is, in the wave's
  // lengths; aside: m from its middle; foot: what a pixel spans there along the way, m. How much of the water is white, 0 to 1.
  float greatStreaks(vec2 w, float on, float aside, float foot) {
    float behind = -min(on, 0.0) * uGreatLong.y;
    float much = (on > 0.0 ? 1.0 - smoothstep(0.0, 0.7, on) : exp(-behind / 1200.0)) * smoothstep(20.0, 80.0, uGreat.z) * (1.0 - smoothstep(${f(GREAT.full)}, ${f(GREAT.gone * 0.8)}, abs(aside)));
    if (much < 0.02) return 0.0;
    w.x += 7.0 * sin(w.y / 41.0 + 2.0 * sin(w.y / 97.0)) + 2.5 * sin(w.y / 13.0);   // no line on water is ruled
    float v = 0.60 * streakGrain(vec2(w.x / 5.5, w.y / 38.0)) + 0.40 * streakGrain(vec2(w.x / 17.0 + 31.0, w.y / 44.0 + 7.0));
    float far = clamp(foot / 5.5 - 0.6, 0.0, 1.0), edge = 0.80 - 0.18 * much;   // too fine for the pixel, they are a veil of the same whiteness on the mean
    return 0.5 * much * smoothstep(edge - mix(0.09, 0.24, far), edge + mix(0.09, 0.24, far), mix(v, 0.5, far));
  }
  // And windrows: the hill pushes the air before it, and a wind lays what foam there is in long thin rows down its way, some thirty metres apart, as any gale does. On the
  // flat before the wave they run straight to the horizon; at its foot they turn up the face, and that turn is what an eye before it knows a slope by. They lie on the
  // water, begin a kilometre and a half before the crest and go over it. across: what a pixel spans across them, m: narrower than that, a row is as much fainter.
  float greatRows(vec2 w, float on, float aside, float across) {
    float behind = -min(on, 0.0) * uGreatLong.y;
    float much = (on > 0.0 ? 1.0 - smoothstep(4.2, 6.6, on) : exp(-behind / 900.0)) * smoothstep(20.0, 80.0, uGreat.z) * (1.0 - smoothstep(${f(GREAT.full)}, ${f(GREAT.gone * 0.8)}, abs(aside)));
    if (much < 0.02) return 0.0;
    // no two alike: each wanders, is as wide as it happens to be, has gaps, and some are not there at all
    float y = w.y + 6.0 * sin(w.x / 173.0 + 1.3 * sin(w.x / 71.0)) + 2.2 * sin(w.x / 37.0 + w.y / 53.0), row = floor(y / 23.0), h1 = streakHash(vec2(row, 5.0)), h2 = streakHash(vec2(row, 9.0));
    float ragged = streakGrain(vec2(w.x / 7.0, row * 1.7)), own = 1.6 + 3.4 * h2 * h2, wide = max(own * (0.6 + 0.8 * ragged), 0.75 * across);
    float d = abs(y - row * 23.0 - (0.2 + 0.6 * h1) * 23.0 + 1.6 * (ragged - 0.5));
    float broken = smoothstep(0.40, 0.60, streakGrain(vec2(w.x / 140.0 + 13.0 * h1, row * 0.37))) * step(0.38, streakHash(vec2(row, 2.0))) * (0.45 + 0.55 * streakGrain(vec2(w.x / 19.0 + 5.0, row * 2.3)));
    float flecked = mix(0.3 + 0.7 * smoothstep(0.30, 0.70, streakGrain(vec2(w.x / 3.1, y / 1.9))), 0.65, clamp(across / 1.9 - 0.5, 0.0, 1.0));   // foam, not paint: in flecks, seen near
    return much * broken * flecked * (1.0 - smoothstep(0.0, wide, d)) * min(1.0, own / wide);
  }
`;

// The platform's boxes (rig-view.js, occluders) as what they keep the light from: how much of it comes to o along d, 0 to 1. Its own ways: along, up, aside.
export const BOXES = 26;
export const BOXES_GLSL = /* glsl */ `
  uniform vec4 uBoxLow[${BOXES}];   // a corner, and how much of the light it stops: a lattice lets most of it by
  uniform vec4 uBoxHigh[${BOXES}];  // the other
  uniform float uBoxes;             // how many there are now
  float boxesClear(vec3 o, vec3 d) {
    float lit = 1.0;
    vec3 inv = 1.0 / (d + vec3(lessThan(abs(d), vec3(1e-5))) * 1e-5);
    for (int i = 0; i < ${BOXES}; i++) {
      if (float(i) >= uBoxes) break;
      vec3 a = (uBoxLow[i].xyz - o) * inv, b = (uBoxHigh[i].xyz - o) * inv, m = min(a, b), M = max(a, b);
      float t0 = max(max(m.x, m.y), m.z), t1 = min(min(M.x, M.y), M.z);
      if (t0 > 0.02) lit *= 1.0 - uBoxLow[i].w * smoothstep(0.0, 0.25 + 0.012 * t0, t1 - t0);
    }
    return lit;
  }
`;

// The waves' height and slope at g, m east and north of the eye's place on the Gulf's level.
export const WAVES_GLSL = /* glsl */ `
  #define WAVES ${SEA_WAVES}
  uniform vec4 uWave[WAVES];     // the way each goes, rad/m east and north; m tall; its phase under the eye now
  uniform vec2 uSeaEye;          // the eye on the Gulf's level, m
  float seaShare(vec2 g) {
    vec2 at = uSeaEye + g;
    float to = dot(at, vec2(${f(TO_SHORE[0].toFixed(9))}, ${f(TO_SHORE[1].toFixed(9))}));
    return (1.0 - smoothstep(${f(REACH.full)}, ${f(REACH.gone)}, length(at))) * (1.0 - smoothstep(${f(REACH.shoal)}, ${f(REACH.shore)}, to))
      * smoothstep(${f(REACH.west)}, ${f(REACH.westFull)}, at.x) * (1.0 - smoothstep(${f(REACH.northFull)}, ${f(REACH.north)}, at.y));
  }
  ${GREAT_GLSL}
  // The height at g, m, where the mesh's corners stand so far apart: a wave they cannot carry is left to the colour.
  float seaHigh(vec2 g, float apart) {
    float c = 0.0, s = 0.0, ck = 0.0, sk = 0.0, much = seaShare(g), lifted = 0.0;
    if (uGreat.z > 0.0) {
      vec2 p = alongAside(g);
      float on;
      lifted = greatHigh(p, on);
      g -= SHOREWARD * greatCarried(on, p.y);   // where the water here was before it came
    }
    for (int i = 0; i < WAVES; i++) {
      float k = length(uWave[i].xy), keep = 1.0 - smoothstep(${f(CARRIED[0])}, ${f(CARRIED[1])}, k * apart);
      if (keep <= 0.0) continue;
      float at = dot(uWave[i].xy, g) + uWave[i].w, a = uWave[i].z * keep, ac = a * cos(at), as = a * sin(at);
      c += ac; s += as; ck += k * ac; sk += k * as;
    }
    return lifted + much * (c + 0.5 * much * (c * ck - s * sk));
  }
`;

// The small waves (sea-small.js), read off their three tiles at g, m from the eye's place on the water.
export const SMALL_GLSL = /* glsl */ `
  uniform sampler2D uSmall0;
  uniform sampler2D uSmall1;
  uniform sampler2D uSmall2;
  uniform vec4 uTile[3];          // the tile's ways, as a turn's cosine and sine; a metre as a share of it; the variance of its slopes
  uniform float uSmallBias;       // what is added to them as they are kept (sea-small.js)
  uniform vec4 uTileAt[3];        // the eye's place in it; the levels of its copies between which its waves are averaged away
  vec2 tileAt(int i, vec2 g) { vec4 t = uTile[i]; return vec2(t.x * g.x + t.y * g.y, -t.y * g.x + t.x * g.y) * t.z + uTileAt[i].xy; }
  // how far they fold the surface, over a texel so wide
  float smallFold(vec2 g, float wide) {
    vec4 a = textureLod(uSmall0, tileAt(0, g), log2(max(wide * uTile[0].z * float(textureSize(uSmall0, 0).x), 1.0)));
    return a.z + a.w - 2.0 * uSmallBias;
  }
`;

// The solid waves' slope, east and north, and height at a place on the water, by the sum itself; gx, gy: what the pixel spans there. A wave it is too wide for is
// left out, and its share of the slopes' variance added to `lost`.
const SOLID_GLSL = /* glsl */ `
  vec3 solidWaves(vec2 at_, vec2 gx, vec2 gy, float much, inout float lost) {
    float c = 0.0, s = 0.0, ck = 0.0, sk = 0.0;
    vec2 cd = vec2(0.0), sd = vec2(0.0), ckd = vec2(0.0), skd = vec2(0.0);
    for (int i = 0; i < WAVES; i++) {
      vec2 k2 = uWave[i].xy;
      float k = length(k2), wide = abs(dot(k2, gx)) + abs(dot(k2, gy)), keep = 1.0 - smoothstep(0.8, 2.8, wide), a = uWave[i].z;
      lost += (1.0 - keep * keep) * 0.5 * a * a * k * k * much * much;
      if (keep <= 0.0) continue;
      a *= keep;
      float at = dot(k2, at_) + uWave[i].w, ac = a * cos(at), as = a * sin(at);
      c += ac; s += as; ck += k * ac; sk += k * as;
      cd += k2 * ac; sd += k2 * as; ckd += k * k2 * ac; skd += k * k2 * as;
    }
    return vec3(much * (-sd + 0.5 * much * (-sd * ck - c * skd - cd * sk - s * ckd)), much * (c + 0.5 * much * (c * ck - s * sk)));
  }
`;
// The craft's shadow on whatever lies under it, the water or a deck: by its outline from above (craft.js) and its body's round. Wants uSun.
export const CRAFT_GLSL = /* glsl */ `
  uniform sampler2D uPlan;       // the craft from above: how far inside its outline, 0.5 at the edge (craft.js)
  uniform vec4 uCraft;           // the craft's middle from the eye; 1 where its shadow may fall
  uniform vec3 uCraftX;          // its nose, its back and its right wing
  uniform vec3 uCraftY;
  uniform vec3 uCraftZ;
  // How much of the Sun's light the craft lets by to a place at rel from the eye.
  float craftClear(vec3 rel) {
    vec3 o = rel - uCraft.xyz, s = uSun;
    vec3 l = vec3(dot(o, uCraftX), dot(o, uCraftY), dot(o, uCraftZ)), w = vec3(dot(s, uCraftX), dot(s, uCraftY), dot(s, uCraftZ));
    float far = length(o), soft = 0.15 + 0.006 * far, shade = 0.0;
    if (abs(w.y) > 0.03) {   // on its wing's plane
      vec2 q = (l - w * (l.y / w.y)).xz, t = vec2((q.x - ${f(CRAFT_PLAN.x0)}) / ${f(CRAFT_PLAN.x1 - CRAFT_PLAN.x0)}, q.y / ${f(2 * CRAFT_PLAN.z)} + 0.5);
      float in_ = (textureLod(uPlan, clamp(t, 0.004, 0.996), 0.0).r - 0.5) * ${f(2 * CRAFT_PLAN.shade)} - length(max(max(-t, t - 1.0), 0.0) * vec2(${f(CRAFT_PLAN.x1 - CRAFT_PLAN.x0)}, ${f(2 * CRAFT_PLAN.z)}));
      shade = smoothstep(-soft, soft, in_) * step(l.y / w.y, 0.0);
    }
    vec3 size = vec3(17.0, 1.7, 1.9), a = l / size, b = w / size;   // and its body, which a low Sun sees from the side
    float bb = dot(b, b), ab = dot(a, b), miss = sqrt(max(dot(a, a) - ab * ab / bb, 0.0));
    shade = max(shade, (1.0 - smoothstep(1.0 - soft / 1.7, 1.0 + soft / 1.7, miss)) * step(ab, 0.0));
    return 1.0 - shade;
  }
`;
export const CRAFT_SHADOW = ['uPlan', 'uCraft', 'uCraftX', 'uCraftY', 'uCraftZ'];   // its uniforms, of the water's
const SOLID = { n: 256, across: 2.5 };   // the map of them round the eye: texels a side, m a texel; the shortest is 29 m long

const VERTEX = /* glsl */ `
  attribute vec2 aAt;            // how far round the fan, 0 to 1, and how far out
  uniform vec4 uFan;             // the first ring's radius and the last's, m; the fan's middle and its half width, rad
  uniform vec3 uEyeUp;           // the vertical at the eye, and two level ways
  uniform vec3 uOne;
  uniform vec3 uTwo;
  uniform mat2 uToGulf;          // what a step along those is on the Gulf's level
  uniform float uEyeHigh;        // m: the eye over the sphere
  uniform vec2 uGrid;            // the fan's steps, round and out
  const float RE = ${f(RE.toFixed(1))};
  ${WAVES_GLSL}
  varying vec3 vRel;
  varying vec2 vG;
  varying float vOut;
  // the light there, and the air before it: they change so little from corner to corner that a pixel need not ask
  uniform vec3 uSun;
  uniform float uSunE;
  ${AIR_GLSL}
  ${SKY_VIEW_GLSL}
  varying vec3 vSun;
  varying vec3 vSky;
  varying vec3 vLight;
  varying vec3 vThrough;
  void lit() {
    vec3 d = normalize(vRel);
    float mus = dot(normalize(uEyeUp * (RE + uEyeHigh) + vRel), uSun);
    vSun = airSun(0.0, mus);
    vSky = airSky(mus);
    vLight = uSunE * skyLight(d, true, dot(d, uSun), vThrough);
  }
  #if RIDGE
    // The great wave's own mesh: strips along its crest, close together about the top, so that it is a line and not a saw's edge however far off. Its
    // corners are laid out on the Gulf's level, and lifted off it straight up.
    uniform vec3 uGulfE;
    uniform vec3 uGulfN;
    uniform vec3 uGulfU;
    uniform vec2 uRidge;           // where along it the strips are closest, m aside; and how close, m
    varying float vEdge;
    void main() {
      float w = aAt.x * 2.0 - 1.0, v = aAt.y * 2.0 - 1.0, wide = ${f(GREAT.gone)} * 2.0, k = log(1.0 + wide / uRidge.y);
      float aside = clamp(uRidge.x + sign(w) * uRidge.y * (exp(k * abs(w)) - 1.0), -${f(GREAT.gone)}, ${f(GREAT.gone)});
      float x = v * abs(v) * (v > 0.0 ? 3.6 * uGreatLong.x : 3.2 * uGreatLong.y);
      vec2 p = vec2(x + crestAhead(aside), aside) - uGreat.xy;                     // along and aside, from the eye
      vec2 g = vec2(p.x * SHOREWARD.x + p.y * SHOREWARD.y, p.x * SHOREWARD.y - p.y * SHOREWARD.x);
      float high = seaHigh(g, 2.0 * max(2.0 * abs(v) * 3.4 * max(uGreatLong.x, uGreatLong.y) / uGrid.y, (abs(aside - uRidge.x) + uRidge.y) * k / uGrid.x));
      vec2 at = uSeaEye + g;
      float z0 = sqrt(RE * RE - dot(uSeaEye, uSeaEye)), z1 = sqrt(RE * RE - dot(at, at));
      vec3 up = (uGulfE * at.x + uGulfN * at.y + uGulfU * z1) / RE;
      vRel = uGulfE * g.x + uGulfN * g.y - uGulfU * (dot(g, 2.0 * uSeaEye + g) / (z0 + z1)) + up * high - uEyeUp * uEyeHigh;
      vG = g;
      vOut = 0.0;
      vEdge = abs(v);
      lit();
      gl_Position = projectionMatrix * viewMatrix * vec4(vRel, 1.0);
    }
  #else
  // The dishes the jets dig: m from the eye's place on the level, how wide, and how deep.
  uniform vec4 uDish[${DISHES}];
  float dishAt(vec2 g) {
    float h = 0.0;
    for (int i = 0; i < ${DISHES}; i++) if (uDish[i].w > 0.01) { float r = length(g - uDish[i].xy) / uDish[i].z; h += -uDish[i].w * exp(-r * r) + 0.14 * min(uDish[i].w, 1.0) * exp(-(r - 1.75) * (r - 1.75) * 5.0); }
    return h;
  }
  void main() {
    float a = uFan.z + (aAt.x * 2.0 - 1.0) * uFan.w, steep = log(uFan.y / uFan.x), r = uFan.x * exp(steep * aAt.y);
    vec2 w = vec2(cos(a), sin(a));
    float rho = r / RE, sn = rho * (1.0 - rho * rho / 6.0), fall = 0.5 * rho * rho * (1.0 - rho * rho / 12.0);   // sine, and one less the cosine
    vec2 g = uToGulf * w * (RE * sn) - uSeaEye * fall;
    float high = seaHigh(g, r * max(steep / uGrid.y, 2.0 * uFan.w / uGrid.x)) + (uDish[0].w > 0.01 ? dishAt(g) : 0.0);
    vRel = uEyeUp * (high * (1.0 - fall) - uEyeHigh - RE * fall) + (uOne * w.x + uTwo * w.y) * ((RE + high) * sn);
    vG = g;
    vOut = r / uFan.y;
    lit();
    gl_Position = projectionMatrix * viewMatrix * vec4(vRel, 1.0);
  }
  #endif
`;

const FRAGMENT = /* glsl */ `
  precision highp float;
  #if SMALL
    ${SMALL_GLSL}
  #else
    #define RIPPLES ${RIPPLES}
    uniform vec4 uRipple[RIPPLES];
  #endif
  #if FOAM
    uniform sampler2D uFoam0;
    uniform sampler2D uFoam1;
    uniform vec4 uFoamAt[2];      // the eye's place in each map; a metre as a share of it; half its size, m
    uniform vec2 uFoamMid[2];     // m from there to its middle
    uniform vec4 uLace;           // the eye's place in the lace's pattern, coarse and fine
    uniform highp sampler3D uGrain;
    uniform float uGrainN;
    uniform float uTime;
  #endif
  uniform vec3 uEyeUp;
  uniform vec3 uOne;
  uniform vec3 uTwo;
  uniform mat2 uToGulf;
  uniform float uEyeHigh;
  uniform vec3 uSun;
  uniform float uSunE;
  uniform float uRough;          // the variance of the slopes of all the waves shorter than the ripples
  uniform float uShown;          // how much of it is shown: all, but high up, where the globe's own sea does
  const float RE = ${f(RE.toFixed(1))};
  const float PI = 3.14159265;
  ${AIR_GLSL}
  ${SKY_VIEW_GLSL}
  ${PRINT_GLSL}
  ${WAVES_GLSL}
  ${SOLID_GLSL}
  #if SOLID
    uniform sampler2D uSolid;
    uniform vec3 uSolidAt;        // m from the eye's place to the map's middle, taken off; a metre as a share of it
  #endif
  ${STREAKS_GLSL}
  ${BOXES_GLSL}
  uniform vec3 uRigSun;          // toward the Sun in the platform's ways
  uniform vec4 uDish[${DISHES}];
  uniform float uDishTime;
  ${CRAFT_GLSL}
  varying vec3 vRel;
  varying vec2 vG;
  varying float vOut;
  varying vec3 vSun;             // the Sun's light there and the sky's; the haze before it, and what comes through it
  varying vec3 vSky;
  varying vec3 vLight;
  varying vec3 vThrough;
  #if RIDGE
    varying float vEdge;
  #endif

  #define WHEN(c) for (int once = 0; once < 1 && (c); once++)   // done once where it holds: a loop no pixel of a group enters costs nothing (earth-ground.js)

  void main() {
    float t = length(vRel);
    vec3 d = vRel / t, up = normalize(uEyeUp * (RE + uEyeHigh) + vRel);
    vec2 gx = dFdx(vG), gy = dFdy(vG);
    #if SMALL
      float much = seaShare(vG), lost = ${f(FINEST)}, lifted = 0.0, on = 9.0, drawn = 1.0;
    #else
      float much = seaShare(vG), lost = uRough, lifted = 0.0, on = 9.0, drawn = 1.0;
    #endif
    vec2 at_ = vG, hill = vec2(0.0), p = vec2(1e6);
    float foot_ = sqrt(length(gx) * length(gy));
    WHEN(uGreat.z > 0.0) {
      p = alongAside(vG);
      lifted = greatHigh(p, on);
      float off;
      hill = vec2(greatHigh(p + vec2(1.0, 0.0), off) - greatHigh(p - vec2(1.0, 0.0), off), greatHigh(p + vec2(0.0, 4.0), off) - greatHigh(p - vec2(0.0, 4.0), off)) * vec2(0.5, 0.125);
      at_ -= SHOREWARD * greatCarried(on, p.y);
      drawn = 1.0 + max(0.0, lifted) / ${f(GULF.depth)};   // the waves on it are drawn together, as the water under them stands up
    }
    #if SMALL
      vec2 uv0 = tileAt(0, at_), uv1 = tileAt(1, at_), uv2 = tileAt(2, at_), dx0 = dFdx(uv0), dy0 = dFdy(uv0), dx1 = dFdx(uv1), dy1 = dFdy(uv1), dx2 = dFdx(uv2), dy2 = dFdy(uv2);
    #endif

    // the solid waves: height and slope. Near by they are read off a map of them drawn once a frame (SOLID_GLSL); further out, where a pixel is too wide for
    // the shorter ones, they are summed here, and what it is too wide for goes to the roughness
    float high = 0.0;
    vec2 slope = vec2(0.0);
    #if SOLID
      vec2 on_ = (at_ + uSolidAt.xy) * uSolidAt.z + 0.5, far_ = abs(on_ - 0.5);
      bool mapped = max(far_.x, far_.y) < 0.49 && max(length(gx), length(gy)) < 3.4;
      if (mapped) { vec4 v = textureLod(uSolid, on_, 0.0); slope = v.xy; high = v.z; }
    #else
      const bool mapped = false;
    #endif
    WHEN(!mapped) { vec3 v = solidWaves(at_, gx, gy, much, lost); slope = v.xy; high = v.z; }
    // the small waves: slope alone
    float still = mix(0.35, 1.0, much), white = 0.0, lace = 0.0;
    #if SMALL
      for (int i = 0; i < 3; i++) {
        vec2 dx = i == 0 ? dx0 : i == 1 ? dx1 : dx2, dy = i == 0 ? dy0 : i == 1 ? dy1 : dy2;
        // as wide as the card's own filter takes it: by the narrow way of the pixel's foot, up to so many times as long as it is wide. One it is too wide for is rough water, no more
        float n_ = float(textureSize(uSmall0, 0).x), a_ = length(dx) * n_, b_ = length(dy) * n_, long_ = i == 0 ? SMALL_LONG.x : i == 1 ? SMALL_LONG.y : SMALL_LONG.z, lod = log2(max(max(min(a_, b_), max(a_, b_) / long_), 1e-3));
        float gone = clamp((lod - uTileAt[i].z) / (uTileAt[i].w - uTileAt[i].z), 0.0, 1.0);
        lost += still * still * uTile[i].w * gone;
        if (gone >= 1.0) continue;
        vec4 w = ((i == 0 ? textureGrad(uSmall0, uv0, dx, dy) : i == 1 ? textureGrad(uSmall1, uv1, dx, dy) : textureGrad(uSmall2, uv2, dx, dy)) - uSmallBias) * still;
        vec2 l = clamp(w.xy / max(vec2(1.0) - 0.75 * w.zw, vec2(0.35)), vec2(-1.6), vec2(1.6)), t2_ = uTile[i].xy;   // folded together, a crest is steeper than it was
        slope += vec2(t2_.x * l.x - t2_.y * l.y, t2_.y * l.x + t2_.x * l.y);
      }
    #else
      for (int i = 0; i < RIPPLES; i++) {
        vec2 k2 = uRipple[i].xy;
        float k = length(k2), wide = abs(dot(k2, gx)) + abs(dot(k2, gy)), keep = 1.0 - smoothstep(0.8, 2.8, wide), a = uRipple[i].z * still;
        lost += (1.0 - keep * keep) * 0.5 * a * a * k * k;
        if (keep <= 0.0) continue;
        slope -= k2 * (a * keep * sin(dot(k2, at_) + uRipple[i].w));
      }
    #endif
    #if FOAM
      // the foam on it, off the fine map near by and the wide one further off; whole where it is new, lace where it is old
      vec2 off0 = abs(at_ - uFoamMid[0]) / uFoamAt[0].w, off1 = abs(at_ - uFoamMid[1]) / uFoamAt[1].w;
      float near_ = 1.0 - smoothstep(0.80, 0.97, max(off0.x, off0.y)), there = 1.0 - smoothstep(0.80, 0.97, max(off1.x, off1.y)), foot = foot_, wide_ = max(length(gx), length(gy));
      vec2 foam = max(textureLod(uFoam1, uFoamAt[1].xy + at_ * uFoamAt[1].z, 0.0).rg * there, textureLod(uFoam0, uFoamAt[0].xy + at_ * uFoamAt[0].z, 0.0).rg * near_);
      WHEN(foam.y > 0.004) {
        vec4 g1 = textureLod(uGrain, vec3(uLace.xy + at_ / 5.3, uTime * 0.021), log2(max(foot * uGrainN / 5.3, 1.0))), g2 = textureLod(uGrain, vec3(uLace.zw + at_ / 1.31, uTime * 0.05), log2(max(foot * uGrainN / 1.31, 1.0)));
        vec2 torn = (g1.rg - 0.5) * 2.3 + (g2.rg - 0.5) * 0.9;   // m: its edge is ragged, finer than the maps are
        // the wide map's texels are as big as a boat: looked at twice, apart, or they would lie there in rows
        foam = 0.5 * (textureLod(uFoam1, uFoamAt[1].xy + (at_ + 2.0 * torn) * uFoamAt[1].z, 0.0).rg + textureLod(uFoam1, uFoamAt[1].xy + (at_ + vec2(2.9, -1.7) - 2.6 * torn.yx) * uFoamAt[1].z, 0.0).rg) * there;
        foam = mix(foam, textureLod(uFoam0, uFoamAt[0].xy + (at_ + torn) * uFoamAt[0].z, 0.0).rg, near_);
        float web = 1.0 - (0.62 * g1.b + 0.38 * g2.b), soft = 0.10 + 0.55 * smoothstep(0.4, 5.0, wide_);
        lace = smoothstep(1.0 - foam.y - soft, 1.0 - foam.y + soft, web * 0.86) * smoothstep(0.02, 0.3, foam.y);
        white = max(foam.x * smoothstep(0.10, 0.5, web + 0.5 * foam.x), 0.62 * lace);
      }
      lost += 0.06 * white;
    #endif
    WHEN(uGreat.z > 20.0 && on < 6.6 && on > -30.0) {   // the foam the great wave draws into lines along itself, and its wind into rows down its way
      vec2 w = uSeaEye + at_, cross_ = vec2(SHOREWARD.y, -SHOREWARD.x);
      vec2 q = vec2(dot(w, SHOREWARD), dot(w, cross_));
      float streak = max(greatStreaks(q, on, p.y, abs(dot(gx, SHOREWARD)) + abs(dot(gy, SHOREWARD))), 0.36 * greatRows(q, on, p.y, abs(dot(gx, cross_)) + abs(dot(gy, cross_))));
      white = max(white, streak);
      lost += 0.05 * streak;
    }
    WHEN(uDish[0].w > 0.01) {   // the dishes, rings running out from them, and the skin of the water torn off in streaks where the wind of the jets goes
      for (int i = 0; i < ${DISHES}; i++) {
        vec4 D = uDish[i];
        vec2 o = vG - D.xy;
        float r = max(length(o), 0.05), q = r / D.z, hard = min(1.0, 1.4 * D.w);
        if (D.w <= 0.01 || q > 14.0) continue;
        float ring = 0.34 * hard * exp(-0.40 * q) * smoothstep(0.3, 1.0, q), keep = 1.0 - smoothstep(0.7, 2.6, 4.6 * foot_);
        slope += o / r * (2.0 * q * D.w / D.z * exp(-q * q) + ring * keep * (cos(r * 4.6 - uDishTime * 21.0) + 0.5 * cos(r * 11.0 - uDishTime * 38.0)));
        lost += 0.10 * ring;
        #if FOAM
          float turn = atan(o.y, o.x) / 6.2831853, l = log(q + 0.2), blows = hard * smoothstep(0.35, 0.9, q) * exp(-0.21 * max(q - 1.0, 0.0)) * (1.0 - smoothstep(2.5, 6.0, q));
          float streak = textureLod(uGrain, vec3(turn * 13.0 + 0.2 * l, 0.42 * l - 0.55 * uDishTime, 0.5), 0.0).b * 0.6 + textureLod(uGrain, vec3(turn * 6.0, 0.25 * l - 0.40 * uDishTime, 0.13), 0.0).r * 0.4;
          white = max(white, 0.80 * blows * smoothstep(0.86 - 0.42 * blows, 1.10 - 0.36 * blows, streak + 0.12));
          white = max(white, 0.8 * hard * exp(-3.0 * q * q));
        #endif
      }
    }
    // what the great wave draws together stands steeper along its way; and its own slope
    slope += SHOREWARD * (drawn - 1.0) * dot(slope, SHOREWARD) + SHOREWARD * hill.x + vec2(SHOREWARD.y, -SHOREWARD.x) * hill.y;
    vec2 lean = slope * uToGulf;   // along the eye's own two level ways
    vec3 n = normalize(up - uOne * lean.x - uTwo * lean.y);

    // the mean of what a sea so rough sends back: more of the sky from higher up, and less of it, the lower one looks along it
    float s2 = max(lost, 1e-4), sv = sqrt(0.5 * s2);
    float cv = dot(-d, n);
    vec3 level_ = normalize(d - up * dot(d, up) + 1e-5 * uOne);
    n = normalize(n - level_ * (1.25 * sv * sv / (sv + max(cv, 0.0)) + max(0.0, 0.03 - cv)));
    cv = max(dot(-d, n), 0.015);
    float fres = 0.02 + 0.98 * pow(1.0 - cv, 5.0 * exp(-2.69 * sv)) / (1.0 + 22.7 * pow(sv, 1.5));
    vec3 r = reflect(d, n);
    r = normalize(r + up * max(0.0, 0.01 - dot(r, up)));
    vec3 unused;
    vec3 mirrored = skyLight(r, false, dot(r, uSun), unused);
    float mus = dot(up, uSun);
    vec3 sun = vSun, sky = vSky;

    // the great wave stands before the Sun, and before the sky that the water ahead of it would mirror
    vec3 body = vec3(0.0016, 0.0072, 0.0150), through = vec3(0.0);
    float crest = smoothstep(0.9, 3.2, high), against = pow(max(dot(d, uSun), 0.0), 4.0) * max(0.0, 0.25 - dot(n, uSun));
    WHEN(uGreat.z > 1.0 && abs(on) < 14.0) {
      // which of them it would mirror goes by the wave's own slope more than by each ripple's, or the face is strewn with black specks
      vec2 hl = (SHOREWARD * hill.x + vec2(SHOREWARD.y, -SHOREWARD.x) * hill.y) * uToGulf;
      vec3 r0 = reflect(d, normalize(up - uOne * hl.x - uTwo * hl.y));
      r0 = normalize(mix(r0 + up * max(0.0, 0.01 - dot(r0, up)), r, 0.35));
      vec2 lv = vec2(dot(uSun, uOne), dot(uSun, uTwo)), rv = vec2(dot(r0, uOne), dot(r0, uTwo));
      vec2 sg = uToGulf * lv, rg = uToGulf * rv;
      vec3 ws = vec3(dot(sg, SHOREWARD), sg.x * SHOREWARD.y - sg.y * SHOREWARD.x, max(mus, 0.02)), wr = vec3(dot(rg, SHOREWARD), rg.x * SHOREWARD.y - rg.y * SHOREWARD.x, max(dot(r0, up), 0.03));
      float tall = uGreat.z * 1.08;
      vec2 inside, unused_;
      float lit = greatClear(p, lifted + 0.5, ws, clamp((tall - lifted) / ws.z, 4.0, 2600.0), inside);
      // the light that comes through it: green where it is thin, and blue, and none
      vec3 comes = exp(-inside.x * vec3(0.16, 0.021, 0.024)) * inside.y;
      through += (1.0 - lit) * comes * vec3(0.05, 0.42, 0.40) * 0.10 * (0.35 + 0.65 * pow(max(dot(d, uSun), 0.0), 2.0)) * (1.0 - fres);
      sun *= lit;
      float open_ = greatClear(p, lifted + 0.5, wr, clamp((tall - lifted) / wr.z, 4.0, 1800.0), unused_);
      mirrored = mix((body * 1.6 + 0.011) * sky, mirrored, open_);
    }

    // the Sun off the facets that face it
    vec3 h = normalize(uSun - d);
    float ch = max(dot(n, h), 1e-3), t2 = (1.0 - ch * ch) / (ch * ch), fsun = 0.02 + 0.98 * pow(1.0 - max(dot(h, uSun), 0.0), 5.0);
    float glint = fsun * exp(-t2 / s2) / (4.0 * PI * s2 * sqrt(cv * cv + 0.16 * s2) * ch * ch * ch * ch) * smoothstep(-0.02, 0.05, dot(n, uSun) + 0.1);

    // the water's own light, from below: dark and blue where it is deep; green through a crest that stands between the eye and the Sun
    // and the platform, in its shadow and in the mirror
    vec2 place = uSeaEye + vG;
    vec3 rig = vec3(dot(place, SHOREWARD), high, place.x * SHOREWARD.y - place.y * SHOREWARD.x);
    WHEN(uBoxes > 0.5 && dot(rig.xz, rig.xz) < 640000.0) {
      sun *= boxesClear(rig + vec3(0.0, 0.05, 0.0), uRigSun);
      vec2 rg = uToGulf * vec2(dot(r, uOne), dot(r, uTwo));
      float open_ = boxesClear(rig + vec3(0.0, 0.05, 0.0), normalize(vec3(dot(rg, SHOREWARD), max(dot(r, up), 0.02), rg.x * SHOREWARD.y - rg.y * SHOREWARD.x)));
      mirrored = mix(0.045 * sky + 0.02 * sun, mirrored, open_);
    }
    WHEN(uCraft.w > 0.5) { sun *= craftClear(vRel); }
    through += sun * vec3(0.004, 0.050, 0.040) * crest * against * (1.0 - fres);
    // foam is white, and hides the mirror; the water under it is full of air, and paler
    body += vec3(0.010, 0.034, 0.036) * lace;
    vec3 back = (1.0 - fres) * body * (sun * max(mus, 0.0) + sky) / PI + through + fres * mirrored + sun * glint;
    back = mix(back, 0.80 * (sun * max(dot(n, uSun) * 0.7 + 0.3 * mus, 0.0) + sky * (0.75 + 0.25 * dot(n, up))) / PI + 0.5 * through, white);

    // the air before it: what of the whole ray's light lies nearer than it does
    float over = max(uEyeHigh, 1.0);
    vec3 ext = AIR_R * (8000.0 / over) * (1.0 - exp(-over / 8000.0)) + AIR_MX * (1200.0 / over) * (1.0 - exp(-over / 1200.0));
    vec3 Tc = exp(-ext * t);
    vec3 natural = uSunE * back * Tc + vLight * clamp((1.0 - Tc) / max(1.0 - vThrough, vec3(1e-3)), 0.0, 1.0);
    #if RIDGE
      gl_FragColor = vec4(print(natural), 1.0 - smoothstep(0.86, 1.0, vEdge));
    #else
      gl_FragColor = vec4(print(natural), uShown * (1.0 - smoothstep(0.62, 0.98, vOut)));
    #endif
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

// The fan's corners: round, and out; ring by ring from the eye, so that what is near is drawn first and hides what is behind it.
function fan(around, out) {
  const at = new Float32Array((around + 1) * (out + 1) * 2), index = new Uint32Array(around * out * 6);
  let k = 0;
  for (let j = 0; j <= out; j++) for (let i = 0; i <= around; i++) { at[k++] = i / around; at[k++] = j / out; }
  k = 0;
  for (let j = 0; j < out; j++) for (let i = 0; i < around; i++) { const a = j * (around + 1) + i, b = a + around + 1; index.set([a, a + 1, b, b, a + 1, b + 1], k); k += 6; }
  const g = new THREE.BufferGeometry();
  g.setAttribute('aAt', new THREE.BufferAttribute(at, 2));
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array((around + 1) * (out + 1) * 3), 3));
  g.setIndex(new THREE.BufferAttribute(index, 1));
  return g;
}

// The map of the solid waves near the eye, drawn anew each frame: its texels keep their places on the water, so that nothing swims in it as the eye goes.
class SolidMap {
  constructor(water) {
    this.target = new THREE.WebGLRenderTarget(SOLID.n, SOLID.n, { type: THREE.HalfFloatType, depthBuffer: false, stencilBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false });
    this.target.texture.name = 'orbit.sea.solid';
    this.uniforms = { uWave: water.uWave, uSeaEye: water.uSeaEye, uGreat: water.uGreat, uGreatLong: water.uGreatLong, uDrawLong: water.uDrawLong, uMiddle: { value: new THREE.Vector2() } };
    this.material = new THREE.ShaderMaterial({
      vertexShader: 'void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }', depthTest: false, depthWrite: false, blending: THREE.NoBlending, toneMapped: false, uniforms: this.uniforms,
      fragmentShader: `precision highp float; uniform vec2 uMiddle; ${WAVES_GLSL} ${SOLID_GLSL} void main() { vec2 g = uMiddle + (gl_FragCoord.xy - ${f(SOLID.n / 2)}) * ${f(SOLID.across)}; float lost = 0.0; gl_FragColor = vec4(solidWaves(g, vec2(0.0), vec2(0.0), seaShare(g), lost), 1.0); }`,
    });
    this.mesh = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)), this.material);
    this.mesh.frustumCulled = false;
    this.scene = new THREE.Scene();
    this.scene.add(this.mesh);
    this.camera = new THREE.Camera();
  }
  draw(renderer, at, reads) {   // at: the eye's place on the water, m, in doubles
    const was = renderer.getRenderTarget(), face = renderer.getActiveCubeFace(), mip = renderer.getActiveMipmapLevel(), off = at.map((v) => v - SOLID.across * Math.floor(v / SOLID.across));
    this.uniforms.uMiddle.value.set(-off[0], -off[1]);
    reads.set(off[0], off[1], 1 / (SOLID.n * SOLID.across));
    renderer.setRenderTarget(this.target);
    renderer.render(this.scene, this.camera);
    renderer.setRenderTarget(was, face, mip);
  }
  dispose() { this.target.dispose(); this.material.dispose(); this.mesh.geometry.dispose(); }
}

// The heights the shader gives, for a test to hold against the core's: at: places, m from the eye's on the Gulf's level.
export function heightsDrawn(renderer, uniforms, at, apart) {
  const n = at.length, target = new THREE.WebGLRenderTarget(n, 1, { type: THREE.FloatType, depthBuffer: false });
  const places = new Float32Array(n * 4);
  at.forEach((p, i) => places.set([p[0], p[1], 0, 0], i * 4));
  const map = new THREE.DataTexture(places, n, 1, THREE.RGBAFormat, THREE.FloatType);
  map.needsUpdate = true;
  const m = new THREE.ShaderMaterial({
    vertexShader: 'void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }', toneMapped: false, depthTest: false, depthWrite: false,
    fragmentShader: `precision highp float; uniform sampler2D uPlaces; uniform float uApart; ${WAVES_GLSL} void main() { gl_FragColor = vec4(seaHigh(texelFetch(uPlaces, ivec2(gl_FragCoord.xy), 0).xy, uApart)); }`,
    uniforms: { uWave: uniforms.uWave, uSeaEye: uniforms.uSeaEye, uGreat: uniforms.uGreat, uGreatLong: uniforms.uGreatLong, uDrawLong: uniforms.uDrawLong, uPlaces: { value: map }, uApart: { value: apart } },
  });
  const tri = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)), m), scene = new THREE.Scene(), out = new Float32Array(n * 4), was = renderer.getRenderTarget();
  tri.frustumCulled = false;
  scene.add(tri);
  renderer.setRenderTarget(target);
  renderer.render(scene, new THREE.Camera());
  renderer.readRenderTargetPixels(target, 0, 0, n, 1, out);
  renderer.setRenderTarget(was);
  for (const x of [target, map, m, tri.geometry]) x.dispose();
  return at.map((_, i) => out[i * 4]);
}

// How white the great wave's lines of foam make the water (STREAKS_GLSL), and last how much of a row of its wind's there is, for a test: at: places, m from the eye's on the Gulf's level; foot: what a pixel spans there, m.
export function streaksDrawn(renderer, uniforms, at, foot = 0) {
  const n = at.length, target = new THREE.WebGLRenderTarget(n, 1, { type: THREE.FloatType, depthBuffer: false });
  const places = new Float32Array(n * 4);
  at.forEach((p, i) => places.set([p[0], p[1], 0, 0], i * 4));
  const map = new THREE.DataTexture(places, n, 1, THREE.RGBAFormat, THREE.FloatType);
  map.needsUpdate = true;
  const m = new THREE.ShaderMaterial({
    vertexShader: 'void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }', toneMapped: false, depthTest: false, depthWrite: false,
    fragmentShader: `precision highp float; uniform sampler2D uPlaces; uniform float uFoot; ${WAVES_GLSL} ${STREAKS_GLSL} void main() {
      vec2 g = texelFetch(uPlaces, ivec2(gl_FragCoord.xy), 0).xy, p = alongAside(g), w;
      float on, lifted = greatHigh(p, on);
      w = uSeaEye + g - SHOREWARD * greatCarried(on, p.y);
      vec2 q = vec2(dot(w, SHOREWARD), w.x * SHOREWARD.y - w.y * SHOREWARD.x);
      bool there = uGreat.z > 20.0 && on < 6.6 && on > -30.0;
      gl_FragColor = vec4(there ? greatStreaks(q, on, p.y, uFoot) : 0.0, on, lifted, there ? greatRows(q, on, p.y, uFoot) : 0.0); }`,
    uniforms: { uWave: uniforms.uWave, uSeaEye: uniforms.uSeaEye, uGreat: uniforms.uGreat, uGreatLong: uniforms.uGreatLong, uDrawLong: uniforms.uDrawLong, uPlaces: { value: map }, uFoot: { value: foot } },
  });
  const tri = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)), m), scene = new THREE.Scene(), out = new Float32Array(n * 4), was = renderer.getRenderTarget();
  tri.frustumCulled = false;
  scene.add(tri);
  renderer.setRenderTarget(target);
  renderer.render(scene, new THREE.Camera());
  renderer.readRenderTargetPixels(target, 0, 0, n, 1, out);
  renderer.setRenderTarget(was);
  for (const x of [target, map, m, tri.geometry]) x.dispose();
  return at.map((_, i) => [out[i * 4], out[i * 4 + 1], out[i * 4 + 2], out[i * 4 + 3]]);
}

export class Water {
  // air: the globe's own uniforms (earth.uniforms), taken by reference, so that it is lit and hazed as the globe is this frame
  // ridge: the great wave's strips, along it and across
  // small: texels a side of the small waves' tiles, and foam: of the foam's maps (0: the ripples, and no foam); both want a card that can draw into halves
  constructor(renderer, air, waves, { around = 192, out = 320, ridge = [200, 72], small = 256, foam = 512, anisotropy = 4, bytes = false } = {}) {
    const long = [anisotropy, Math.max(1, anisotropy / 2), Math.max(1, anisotropy / 4)];   // the finer the waves, the nearer the eye they are seen, and the less at a slant
    this.small = small ? new SmallWaves(renderer, small, long, bytes) : null;
    if (this.small && !this.small.canFloat) this.small = null;
    const take = ['uAirT', 'uAirM', 'uAirE', 'uSkyView', 'uSkyR', 'uSkyS', 'uSkyT', 'uUp', 'uSunFlat', 'uSun', 'uSunE', 'uGain', 'uLook'];
    for (const n of take) if (!air[n]) throw new Error(`the globe has no ${n}: the sea cannot be lit as it is`);
    this.uniforms = {
      ...Object.fromEntries(take.map((n) => [n, air[n]])),
      uWave: { value: new Float32Array(SEA_WAVES * 4) }, uRipple: { value: new Float32Array(RIPPLES * 4) }, uSeaEye: { value: new THREE.Vector2() },
      uFan: { value: new THREE.Vector4(1, 1e4, 0, Math.PI) }, uGrid: { value: new THREE.Vector2(around, out) },
      uEyeUp: { value: new THREE.Vector3(0, 1, 0) }, uOne: { value: new THREE.Vector3(1, 0, 0) }, uTwo: { value: new THREE.Vector3(0, 0, -1) },
      uGreat: { value: new THREE.Vector4() }, uGreatLong: { value: new THREE.Vector4(1, 1, 0, 1) }, uDrawLong: { value: 1 },
      uBoxLow: { value: Array.from({ length: BOXES }, () => new THREE.Vector4()) }, uBoxHigh: { value: Array.from({ length: BOXES }, () => new THREE.Vector4()) }, uDish: { value: Array.from({ length: DISHES }, () => new THREE.Vector4(0, 0, 1, 0)) }, uDishTime: { value: 0 }, uPlan: { value: null }, uCraft: { value: new THREE.Vector4(0, 0, 0, 0) }, uCraftX: { value: new THREE.Vector3(1, 0, 0) }, uCraftY: { value: new THREE.Vector3(0, 1, 0) }, uCraftZ: { value: new THREE.Vector3(0, 0, 1) },
      uBoxes: { value: 0 }, uRigSun: { value: new THREE.Vector3(0, 1, 0) },
      uGulfE: { value: new THREE.Vector3(1, 0, 0) }, uGulfN: { value: new THREE.Vector3(0, 0, -1) }, uGulfU: { value: new THREE.Vector3(0, 1, 0) }, uRidge: { value: new THREE.Vector2(0, 100) },
      uToGulf: { value: new THREE.Matrix2() }, uEyeHigh: { value: 1 }, uRough: { value: 0.03 }, uShown: { value: 1 },
    };
    this.foam = null;
    if (this.small) {
      const r = this.small.reads(), U = this.uniforms, own = {
        uSmall0: { value: r[0].texture }, uSmall1: { value: r[1].texture }, uSmall2: { value: r[2].texture },
        uTile: { value: r.map((t) => new THREE.Vector4(Math.cos(t.turn), Math.sin(t.turn), t.per, t.variance)) }, uTileAt: { value: r.map((t) => new THREE.Vector4(0, 0, t.from, t.to)) }, uSmallBias: { value: this.small.bias },
      };
      Object.assign(U, own);
      if (foam) {
        this.foam = new FoamMap(U, air.uGrain, { waves: WAVES_GLSL, small: SMALL_GLSL }, own, foam);
        this.foam.turns(waves);
        Object.assign(U, { uFoam0: { value: null }, uFoam1: { value: null }, uFoamAt: { value: [new THREE.Vector4(), new THREE.Vector4()] }, uFoamMid: { value: [new THREE.Vector2(), new THREE.Vector2()] }, uLace: { value: new THREE.Vector4() }, uGrain: air.uGrain, uGrainN: air.uGrainN, uTime: { value: 0 } });
      }
    }
    this.solid = this.small ? new SolidMap(this.uniforms) : null;   // it wants a card that can draw into halves, as they do
    if (this.solid) Object.assign(this.uniforms, { uSolid: { value: this.solid.target.texture }, uSolidAt: { value: new THREE.Vector3() } });
    const drawn = { SOLID: this.solid ? 1 : 0, SMALL: this.small ? 1 : 0, FOAM: this.foam ? 1 : 0, SMALL_LONG: `vec3(${long.map((v) => v.toFixed(1)).join(', ')})` };
    const made = (grid, defines, name, renderOrder, own = {}) => {
      const m = new THREE.Mesh(fan(...grid), new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms: { ...this.uniforms, ...own }, defines: { ...drawn, ...defines }, transparent: true, depthWrite: true, side: THREE.DoubleSide }));
      return Object.assign(m, { frustumCulled: false, renderOrder, name });
    };
    this.level = made([around, out], { RIDGE: 0 }, 'sea.water', -11);   // first, for the ridge's edges are blended over it
    this.ridge = made(ridge, { RIDGE: 1 }, 'sea.ridge', -10, { uGrid: { value: new THREE.Vector2(...ridge) } });
    this.ridge.visible = false;
    this.mesh = new THREE.Group();
    this.mesh.name = 'sea';
    this.mesh.add(this.level, this.ridge);
  }

  // What is worked out ahead of the picture: the small waves and the foam at a time. at: the eye's place on the water, m, in doubles (the great wave's
  // carrying taken back); ahead: the way it looks, m; stirs: what else stirs the water (sea-foam.js).
  // high: the eye, m over it.
  before(renderer, t, at, ahead, stirs, high = 0) {
    if (!this.small) return;
    const U = this.uniforms, frac = (v) => v - Math.floor(v);
    this.solid.draw(renderer, at, U.uSolidAt.value);
    this.small.draw(renderer, t);
    this.small.reads().forEach((r, i) => { const c = Math.cos(r.turn), s = Math.sin(r.turn), v = U.uTileAt.value[i]; v.x = frac((c * at[0] + s * at[1]) * r.per); v.y = frac((-s * at[0] + c * at[1]) * r.per); });
    if (!this.foam) return;
    this.foam.draw(renderer, t, at, ahead, stirs, high);
    this.foam.reads(at).forEach((r, i) => { U[`uFoam${i}`].value = r.texture; U.uFoamAt.value[i].set(r.eye[0], r.eye[1], r.per, r.half); U.uFoamMid.value[i].set(...r.middle); });
    U.uLace.value.set(frac(at[0] / 5.3), frac(at[1] / 5.3), frac(at[0] / 1.31), frac(at[1] / 1.31));
    U.uTime.value = t % 4096;
  }

  // The passes it draws of its own before the picture (the solid waves' map, the small waves' transform, the foam), [thing, camera] each, for whoever asks
  // for shaders ahead (warm.js); and their materials, which before() is not to be called without.
  asides() { return [...(this.solid ? [[this.solid.scene, this.solid.camera]] : []), ...(this.small ? this.small.asides() : []), ...(this.foam ? [[this.foam.scene, this.foam.camera]] : [])]; }
  get passes() { return this.own ||= this.asides().map(([thing]) => (thing.isScene ? thing.children[0] : thing).material); }
  // Whether the water is drawn at all: not before its maps have been (sea.js).
  shown(fed) { for (const m of [this.level, this.ridge]) m.geometry.setDrawRange(0, fed ? Infinity : 0); }

  dispose() { this.solid?.dispose(); this.small?.dispose(); this.foam?.dispose(); this.mesh.removeFromParent(); for (const m of [this.level, this.ridge]) { m.geometry.dispose(); m.material.dispose(); } }
}
