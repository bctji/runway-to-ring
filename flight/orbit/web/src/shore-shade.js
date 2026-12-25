// shore-shade.js — the island's sand, as a shader: wet and dark at the water's edge, where the water is the sea's own surface there and then (sea-water.js's
// sum, so the wet follows each wave up the beach and back), a line of lace where it ends, damp below the last tide's mark and dry and pale above it, the
// sea's ripples in the damp and the wind's on the dunes, a wrack line, shells; marram on the dunes in clumps, a salt marsh in the lee; and under the still
// water's level, where the great wave's draw-down lays it bare, the sea's floor, dark, with weed. The dunes throw their shadows: the way to the Sun is
// followed over the island's own heights (uBed). Lit as the platform is (rig-view.js): the globe's own Sun, sky and air.
//
// And the sheet on the shallow water (SURF_*): the sand seen through it, green and then gone as it deepens, and the foam of the waves that break on the
// shoal and on the beach, where the sea's own crests are, left behind them for some seconds and thinning. Its own ways: x shoreward, y up, z to the right. MIT.

import { AIR_GLSL } from './earth-air.js';
import { PRINT_GLSL, SKY_VIEW_GLSL } from './earth-sky.js';
import { RE } from './frames.js';
import { GULF, TO_SHORE } from './sea-level.js';
import { CRAFT_GLSL, WAVES_GLSL } from './sea-water.js';
import { SHORE } from './shore-level.js';
import { FIELD } from './shore-land.js';

const f = (x) => { const t = String(x); return /[.e]/.test(t) ? t : `${t}.0`; };
const NA = Math.round((FIELD.a1 - FIELD.a0) / SHORE.grid) + 1, NB = Math.round((FIELD.b1 - FIELD.b0) / SHORE.grid) + 1;
const LEVEL_OF = /* glsl */ `vec2(along * ${f(TO_SHORE[0].toFixed(9))} + aside * ${f(TO_SHORE[1].toFixed(9))}, along * ${f(TO_SHORE[1].toFixed(9))} - aside * ${f(TO_SHORE[0].toFixed(9))})`;

export const SHORE_VERTEX = /* glsl */ `
  attribute vec3 way;
  attribute float high;          // m over the sphere, which the mesh's own y is not: the Earth is round under it
  uniform vec2 uSeaEye;
  varying vec3 vP;
  varying vec3 vN;
  varying float vHigh;
  varying vec3 vRel;
  varying vec2 vG;               // m east and north of the eye's place on the Gulf's level
  void main() {
    vP = position;
    vN = way;
    vHigh = high;
    vec4 at = modelMatrix * vec4(position, 1.0);
    vRel = at.xyz;
    float along = ${f(SHORE.at)} + position.x, aside = position.z;
    vG = ${LEVEL_OF} - uSeaEye;
    gl_Position = projectionMatrix * viewMatrix * at;
  }
`;

// What every lit thing of the island shares: the light on a surface of colour c, normal N (its own ways), gloss 0 to 1, h m over the sea, seen along rel; lit: how
// much of the Sun comes to it; seen: how much of the sky.
export const SHORE_LIGHT = /* glsl */ `
  uniform vec3 uSun;
  uniform float uSunE;
  uniform float uEyeHigh;
  uniform vec3 uEyeUp;
  uniform vec3 uShoreSun;        // toward the Sun in the island's own ways
  uniform vec3 uShoreEye;        // the eye there, m
  uniform float uPixel;          // rad a pixel
  uniform highp sampler3D uGrain;
  uniform float uGrainN;
  uniform sampler2D uBed;        // the island's heights on its lattice, m over the sphere (shore-land.js, bedMap)
  uniform vec4 uTower;           // the lighthouse: where it stands, x and z; its top, m; how wide it is, m from its middle
  const float RE = ${RE.toFixed(1)};
  const float PI = 3.14159265;
  ${AIR_GLSL}
  ${SKY_VIEW_GLSL}
  ${PRINT_GLSL}
  ${CRAFT_GLSL}
  vec4 grain(vec3 p, float size, float foot) { return textureLod(uGrain, p / size, log2(max(foot * uGrainN / size, 1.0))); }
  // the same twice over, the second turned and a little larger, so that the pattern does not come round where one can see it
  vec4 grains(vec3 p, float size, float foot) {
    vec3 q = vec3(0.8 * p.x - 0.6 * p.z, p.y + 0.37 * p.x, 0.6 * p.x + 0.8 * p.z) + 11.3;
    return clamp(0.5 + 0.72 * (grain(p, size, foot) + grain(q, size * 1.618, foot) - 1.0), 0.0, 1.0);
  }
  float band(float x, float low, float high_, float soft) { return smoothstep(low - soft, low + soft, x) * (1.0 - smoothstep(high_ - soft, high_ + soft, x)); }
  // the ground's height at a place of the island, m shoreward of its foot and to the right
  float bedAt(vec2 ab) { return textureLod(uBed, vec2((ab.y - ${f(FIELD.b0)}) / ${f(SHORE.grid)} + 0.5, (ab.x - ${f(FIELD.a0)}) / ${f(SHORE.grid)} + 0.5) / vec2(${f(NB)}, ${f(NA)}), 0.0).r; }
  // how much of the Sun the island's own ground lets by to a place on it
  float bedClear(vec3 P, float h) {
    float flat_ = length(uShoreSun.xz), clear_ = 1.0;
    if (uShoreSun.y <= 0.0) return 0.0;
    if (flat_ < 0.05) return 1.0;
    vec2 w = uShoreSun.xz / flat_;
    float rise = uShoreSun.y / flat_;
    for (int i = 0; i < SHADE; i++) {
      float d = 5.0 * pow(1.55, float(i));
      clear_ = min(clear_, smoothstep(-0.5, 0.35, (h + rise * d - bedAt(P.xz + w * d)) / (0.35 + 0.06 * d)));
    }
    // and the lighthouse, which is a post: where the way to the Sun passes it under its top
    vec2 to = uTower.xy - P.xz;
    float on = dot(to, w), miss = abs(to.x * w.y - to.y * w.x), soft = 0.4 + 0.012 * on;
    if (on > 0.0) clear_ = min(clear_, 1.0 - (1.0 - smoothstep(uTower.w - soft, uTower.w + soft, miss)) * (1.0 - smoothstep(uTower.z - 6.0 - soft, uTower.z - 6.0 + 2.0 * soft, h + rise * on)));
    return clear_;
  }
  vec3 shoreLit(vec3 c, vec3 N, float gloss, float h, vec3 P, vec3 rel, float lit, float seen) {
    float t = length(rel);
    vec3 d = rel / t, V = normalize(uShoreEye - P), up = normalize(uEyeUp * (RE + uEyeHigh) + rel), T;
    float mus = dot(up, uSun), ndl = max(dot(N, uShoreSun), 0.0);
    WHEN(uCraft.w > 0.5 && lit > 0.0) { vec3 o = rel - uCraft.xyz; if (dot(o, o) < 62500.0) lit *= craftClear(rel); }
    vec3 sun = airSun(max(h, 0.0), mus), sky = airSky(mus);
    vec3 round_ = sky * seen * (0.55 + 0.45 * N.y) + sun * max(mus, 0.0) * 0.05 * (0.5 - 0.5 * N.y);
    vec3 back = c * (sun * ndl * lit + round_) / PI;
    vec3 H = normalize(V + uShoreSun);
    float fres = 0.04 + 0.96 * pow(1.0 - max(dot(N, V), 0.0), 5.0), shine = mix(18.0, 300.0, gloss);
    back += sun * lit * ndl * fres * gloss * (shine + 8.0) / 25.0 * pow(max(dot(N, H), 0.0), shine);
    back += fres * gloss * seen * sky / PI * (0.6 + 0.8 * max(N.y, 0.0));
    vec3 light = uSunE * skyLight(d, dot(d, uUp) < uSkyView.x, dot(d, uSun), T);
    float hm = max(abs(uEyeHigh - h), 1.0), lo = max(0.0, min(uEyeHigh, h));
    vec3 ext = AIR_R * exp(-lo / 8000.0) * (8000.0 / hm) * (1.0 - exp(-hm / 8000.0)) + AIR_MX * exp(-lo / 1200.0) * (1200.0 / hm) * (1.0 - exp(-hm / 1200.0)), Tc = exp(-ext * t);
    return print(uSunE * back * Tc + light * clamp((1.0 - Tc) / max(1.0 - T, vec3(1e-3)), 0.0, 1.0));
  }
`;
const HEAD = /* glsl */ `
  precision highp float;
  #define WHEN(c) for (int once = 0; once < 1 && (c); once++)
`;

export const SHORE_FRAGMENT = /* glsl */ `
  ${HEAD}
  ${SHORE_LIGHT}
  ${WAVES_GLSL}
  varying vec3 vP;
  varying vec3 vN;
  varying float vHigh;
  varying vec3 vRel;
  varying vec2 vG;

  void main() {
    float t = length(vRel), foot = max(t * uPixel, 1e-3), h = vHigh, v = vP.z, s = vP.x - v * v / ${f(2 * SHORE.bow)};
    vec3 N = normalize(vN), p = vec3(v, h, s);
    vec4 wide = grain(vec3(v, 0.0, s), 310.0, foot), mid = grains(vec3(v, 3.0, s), 41.0, foot), fine = grains(vec3(v, 0.3 * s, s), 5.1, foot), dust = grains(vec3(v, 0.3 * v, s), 0.83, foot);
    // where on the island: the beach, the dunes, the flats in the lee
    float dunes = smoothstep(115.0, 190.0, s + 30.0 * (mid.r - 0.5)) * (1.0 - smoothstep(430.0, 520.0, s)), flats = smoothstep(430.0, 520.0, s), beach = 1.0 - smoothstep(115.0, 190.0, s);
    // the water there now, and how far over it this ground is
    float water = (h < 8.0 || uGreat.z > 0.0) ? seaHigh(vG, 0.0) : 0.0, over = h - water;

    vec3 dry = mix(vec3(0.47, 0.405, 0.30), vec3(0.58, 0.515, 0.39), dunes) * (0.84 + 0.22 * wide.g + 0.12 * mid.b);
    float damp = (1.0 - smoothstep(0.35, 1.5 + 0.5 * mid.g, h)) * (1.0 - dunes);
    float wet = 1.0 - smoothstep(0.03, 0.42 + 0.3 * mid.r, over);
    vec3 c = mix(dry, dry * vec3(0.60, 0.585, 0.57), 0.75 * damp);
    c *= 0.94 + 0.12 * dust.r;
    // shells and small stones, low on the beach: few, and small
    float shell = step(0.972, dust.g) * step(0.5, fine.b) * damp * (1.0 - smoothstep(0.012, 0.06, foot));
    c = mix(c, mix(vec3(0.50, 0.47, 0.42), vec3(0.20, 0.17, 0.15), step(0.5, dust.b)), shell * 0.85);
    // the wrack: what the last high water left, a thin broken line of weed, and an older, fainter one higher up
    float strand = smoothstep(0.52, 0.7, fine.r * 0.7 + mid.g * 0.45), thin = 0.012 + foot * 0.05;
    float wrack = band(h + 0.05 * (fine.b - 0.5) + 0.10 * (mid.b - 0.5), 0.86, 0.90, thin) * strand + 0.45 * band(h + 0.06 * (fine.g - 0.5) + 0.12 * (mid.r - 0.5), 1.66, 1.69, thin) * (1.0 - strand);
    c = mix(c, vec3(0.05, 0.043, 0.03), min(1.0, wrack) * 0.9 * beach * step(0.0, s));
    // marram on the dunes, in clumps with sand between, thickest out of the wind; a salt marsh in the lee, with pans of bare mud
    float grows = smoothstep(0.36, 0.72, wide.r * 0.5 + mid.g * 0.6 + 0.16 * dunes + 0.5 * N.x) * smoothstep(2.6, 4.6, h + 1.5 * (mid.r - 0.5)) * (dunes + flats);
    float clump = mix(smoothstep(0.30, 0.72, fine.r * 0.55 + dust.b * 0.6), 0.66, smoothstep(0.02, 0.22, foot));   // each clump its own near by; further off, how much of the sand they cover
    vec3 blade = mix(vec3(0.115, 0.15, 0.055), vec3(0.33, 0.31, 0.15), dust.r * 0.6 + 0.4 * fine.g);
    c = mix(c, blade, grows * clump * (1.0 - flats));
    float marsh = flats * smoothstep(0.42, 0.56, mid.r * 0.6 + wide.b * 0.5) * smoothstep(0.4, 1.2, h);
    c = mix(c, mix(vec3(0.085, 0.115, 0.05), vec3(0.20, 0.19, 0.09), fine.g), marsh * (0.55 + 0.45 * clump));
    c = mix(c, vec3(0.16, 0.14, 0.105) * (0.8 + 0.4 * fine.b), flats * (1.0 - marsh) * (1.0 - smoothstep(0.2, 1.4, h)) * 0.8);
    // under the still sea's level: the floor, with weed where it is deeper
    float floor_ = 1.0 - smoothstep(-0.6, 0.1, h);
    c = mix(c, mix(vec3(0.20, 0.175, 0.13), vec3(0.028, 0.045, 0.026), smoothstep(0.5, 0.66, mid.g * 0.7 + wide.b * 0.4) * smoothstep(-0.8, -3.5, h)) * (0.85 + 0.3 * fine.r), floor_);

    // ripples: the sea's in the damp sand and on the floor, the wind's on the dunes
    float near = 1.0 - smoothstep(0.10, 0.34, foot), lean = 0.0;
    lean += 0.34 * near * max(damp, floor_) * cos(6.2832 * (s / 0.46 + 2.2 * (fine.r - 0.5) + 0.7 * (mid.b - 0.5) * 6.0));
    float windy = (1.0 - smoothstep(0.5, 2.0, foot)) * dunes * (1.0 - grows * clump);
    lean += 0.20 * windy * cos(6.2832 * ((s + 0.4 * v) / 2.3 + 1.6 * (fine.b - 0.5) + 4.0 * (mid.g - 0.5)));
    N = normalize(N + vec3(lean, 0.0, 0.25 * lean));

    c = mix(c, c * 0.42, wet);
    float gloss = mix(0.03, 0.55, wet * (1.0 - 0.6 * smoothstep(0.1, 0.4, over)));
    // the lace where the water ends
    float lace = (1.0 - smoothstep(0.0, 0.07 + 0.08 * fine.g, over)) * smoothstep(0.25, 0.6, fine.r + 0.5 * dust.r);
    c = mix(c, vec3(0.72, 0.74, 0.74), 0.85 * lace * step(-0.5, h));
    float lit = 1.0;
    #if SHADE > 0
      lit = bedClear(vP, h + 0.05);
    #endif
    gl_FragColor = vec4(shoreLit(c, N, gloss, h, vP, vRel, lit, 1.0), 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

// ---- the sheet on the shallow water ------------------------------------------------------------------------------------
const LIFT = 0.12;   // m over the water it lies on
export const SURF_VERTEX = /* glsl */ `
  ${WAVES_GLSL}
  varying vec3 vP;               // on the water, in the island's ways
  varying vec3 vRel;
  varying float vWater;          // m: the water's height there
  varying vec4 vCrest;           // how near a crest the sea's own waves are there now, and were a while ago and a while before that; and how much of them there is
  void main() {
    float along = ${f(SHORE.at)} + position.x, aside = position.z;
    vec2 g = ${LEVEL_OF} - uSeaEye;
    vWater = seaHigh(g, 0.0);
    vec3 crest = vec3(0.0);
    float all = 0.0;
    for (int i = 0; i < WAVES; i++) {
      float k = length(uWave[i].xy), turns = sqrt(9.80665 * k * tanh(k * ${f(GULF.depth)})), at = dot(uWave[i].xy, g) + uWave[i].w;
      crest += uWave[i].z * cos(at + turns * vec3(0.0, 2.4, 5.0));
      all += uWave[i].z * uWave[i].z;
    }
    vCrest = vec4(crest / (1.45 * sqrt(all)), seaShare(g));
    vP = position + vec3(0.0, vWater + ${f(LIFT)}, 0.0);
    vec4 at_ = modelMatrix * vec4(vP, 1.0);
    vRel = at_.xyz;
    gl_Position = projectionMatrix * viewMatrix * at_;
  }
`;
export const SURF_FRAGMENT = /* glsl */ `
  ${HEAD}
  ${SHORE_LIGHT}
  varying vec3 vP;
  varying vec3 vRel;
  varying float vWater;
  varying vec4 vCrest;
  void main() {
    float bed = bedAt(vP.xz), deep = vWater - bed;
    if (deep < 0.015) discard;
    float t = length(vRel), foot = max(t * uPixel, 1e-3), v = vP.z, s = vP.x - v * v / ${f(2 * SHORE.bow)};
    vec4 mid = grains(vec3(v, 3.0, s), 41.0, foot), fine = grains(vec3(v, 0.0, s), 9.7, foot), lacy = grains(vec3(v + 0.6 * vWater, 0.4 * s, s), 4.3, foot);
    // the floor seen through the water: sand, weed where it is deeper; the water takes the red first
    vec4 wide = grain(vec3(v, 0.0, s), 310.0, foot);
    vec3 floor_ = mix(vec3(0.42, 0.37, 0.27), vec3(0.05, 0.07, 0.04), smoothstep(0.42, 0.68, mid.g * 0.45 + wide.b * 0.6) * smoothstep(0.8, 3.5, -bed)) * (0.85 + 0.3 * fine.r);
    vec3 through = exp(-deep * vec3(0.95, 0.24, 0.17));
    float veil = 0.92 * exp(-deep / 2.6) * smoothstep(0.015, 0.12, deep);
    // the foam: where a crest is over the shoal or on the beach, whole; where one was, in lace that thins
    float breaks = (1.0 - smoothstep(1.7, 3.3, deep + 0.5 * (mid.r - 0.5))) * smoothstep(0.03, 0.16, vCrest.w) * step(s, 70.0);
    float torn = 0.3 * (fine.g - 0.5) + 0.3 * (mid.b - 0.5);
    float now = smoothstep(0.30, 0.68, vCrest.x + torn), was = smoothstep(0.30, 0.68, vCrest.y + torn), before = smoothstep(0.30, 0.68, vCrest.z + torn);
    float foam = breaks * max(now * smoothstep(0.12, 0.5, lacy.r + 0.45), max(0.8 * was * smoothstep(0.38, 0.6, lacy.r + 0.12 * fine.b), 0.6 * before * smoothstep(0.5, 0.68, lacy.g + 0.1 * fine.b)));
    // and at the very edge the swash's own lace, always
    foam = max(foam, 0.7 * (1.0 - smoothstep(0.02, 0.16, deep)) * smoothstep(0.3, 0.6, lacy.b) * smoothstep(0.02, 0.1, vCrest.w));
    foam = clamp(foam, 0.0, 1.0);
    float a = veil + foam - veil * foam;
    if (a < 0.004) discard;
    vec3 c = (floor_ * through * veil * (1.0 - foam) + vec3(0.80, 0.82, 0.82) * foam) / a;
    gl_FragColor = vec4(shoreLit(c, vec3(0.0, 1.0, 0.0), 0.0, max(vWater, 0.0), vP, vRel, 1.0, 1.0), a);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

// ---- what is built on it (shore-built.js) ------------------------------------------------------------------------------
export const BUILT_VERTEX = /* glsl */ `
  attribute vec3 way;
  attribute vec3 tint;
  attribute float stuff;
  #if PIECE
    uniform mat4 uPiece;         // a boat: where it lies in the island's ways
  #endif
  varying vec3 vP;
  varying vec3 vO;               // in its own ways, for what is painted on it to go with it
  varying vec3 vN;
  varying vec3 vTint;
  varying float vStuff;
  varying vec3 vRel;
  void main() {
    vP = vO = position;
    vN = way;
    #if PIECE
      vP = (uPiece * vec4(position, 1.0)).xyz;
      vN = mat3(uPiece) * way;
    #endif
    vTint = tint * tint;
    vStuff = stuff;
    vec4 at = modelMatrix * vec4(vP, 1.0);
    vRel = at.xyz;
    gl_Position = projectionMatrix * viewMatrix * at;
  }
`;
export const BUILT_FRAGMENT = /* glsl */ `
  ${HEAD}
  ${SHORE_LIGHT}
  uniform float uDark;           // 0 by day to 1 by night
  varying vec3 vP;
  varying vec3 vO;
  varying vec3 vN;
  varying vec3 vTint;
  varying float vStuff;
  varying vec3 vRel;
  void main() {
    float t = length(vRel), foot = max(t * uPixel, 1e-3), gloss = 0.05, glow = 0.0;
    vec3 N = normalize(vN), c = vTint;
    if (dot(N, uShoreEye - vP) < 0.0) N = -N;
    int stuff = int(vStuff + 0.5);
    vec4 g = grain(vO * vec3(1.0, 0.2, 1.0) + 3.0, 9.0, foot), h = grain(vO.zxy, 1.9, foot);
    if (stuff == 0) c = mix(c * (0.90 + 0.14 * h.r), c * vec3(0.62, 0.56, 0.50), 0.55 * smoothstep(0.62, 0.9, g.r));                   // paint, weathered in streaks
    else if (stuff == 1) {                                                                                                               // stone, in courses, dark and green where the water reaches
      float course = floor(vO.y / 0.62), along = (abs(N.x) > 0.6 ? vO.z : vO.x) / 1.3 + 0.5 * mod(course, 2.0) + 0.17 * course;
      float joint = max(1.0 - band(fract(vO.y / 0.62), 0.07, 0.93, foot / 0.62), (1.0 - band(fract(along), 0.04, 0.96, foot / 1.3)) * step(N.y, 0.5));
      float own = fract(sin(dot(vec2(course, floor(along)), vec2(12.9, 78.2))) * 4375.5);
      c = c * (0.74 + 0.4 * own + 0.14 * h.g) * (1.0 - 0.5 * joint * (1.0 - smoothstep(0.02, 0.2, foot)));
      float wet = 1.0 - smoothstep(0.1, 1.1, vP.y + 0.3 * (h.r - 0.5));
      c = mix(c, vec3(0.03, 0.045, 0.028) * (0.6 + 0.8 * h.b), 0.85 * wet);
      gloss = mix(gloss, 0.3, wet);
    } else if (stuff == 2) { gloss = 0.6; glow = uDark * 0.5; }                                                                          // glass
    else if (stuff == 3) c *= 0.8 + 0.3 * band(fract(length(vO.xz) * 2.2 + vO.y * 2.2), 0.08, 0.92, foot * 2.2) * (0.8 + 0.3 * h.r);     // a roof, in courses
    else if (stuff == 4) c *= (0.72 + 0.4 * band(fract((abs(N.y) > 0.6 ? vO.z : vO.x + vO.z) * 3.1), 0.06, 0.94, foot * 3.1)) * (0.8 + 0.35 * h.g);   // boards
    else if (stuff == 5) { c *= 0.9 + 0.14 * h.r; gloss = 0.22; c = mix(c, c * 0.5, 0.6 * smoothstep(0.55, 0.9, g.g) * (1.0 - smoothstep(0.0, 0.5, vO.y))); }   // a hull
    else if (stuff == 6) glow = 0.25 + 0.75 * uDark;                                                                                      // a lamp's glass
    vec3 lit = shoreLit(c, N, gloss, max(vP.y, 0.0), vP, vRel, 1.0, 1.0);
    gl_FragColor = vec4(lit + (stuff == 6 ? vTint * 3.0 : vec3(1.0, 0.78, 0.5)) * glow, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

// The lighthouse's lamp: a point that is bright to an eye one of its two beams is on, and dim between; it turns once in LAMP_TURNS seconds.
export const LAMP_TURNS = 12;
export const LAMP_VERTEX = /* glsl */ `
  uniform vec3 uShoreEye;
  uniform float uTurn;           // rad: where the beams point now
  uniform float uDark;
  uniform float uFocal;          // the drawing buffer's pixels to a radian at the middle of the view
  uniform float uPixelRatio;
  varying float vBright;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    float d = max(length(mv.xyz), 1.0);
    mv.xyz *= 1.0 - min(0.5, (2.7 + 0.004 * d) / d);          // toward the eye, out of the lantern
    vec3 to = uShoreEye - position;
    float off = mod(atan(to.z, to.x) - uTurn + 1.5707963, 3.14159265) - 1.5707963, flash = exp(-off * off / 0.008) * (1.0 - smoothstep(0.1, 0.5, abs(to.y) / max(length(to.xz), 1.0)));
    vBright = (0.45 + 0.55 * uDark) * (0.6 + 8.0 * flash) + 2.5 * flash;
    gl_PointSize = max((3.0 + 5.0 * flash + 2.0 * uDark) * uPixelRatio, min(1.4 * uFocal / d * (1.0 + 2.5 * flash), 96.0));
    gl_Position = projectionMatrix * mv;
  }
`;
export const LAMP_FRAGMENT = /* glsl */ `
  precision highp float;
  varying float vBright;
  void main() {
    vec2 p = gl_PointCoord * 2.0 - 1.0;
    float r2 = dot(p, p);
    if (r2 > 1.0) discard;
    float edge = 1.0 - smoothstep(0.7, 1.0, r2);
    gl_FragColor = vec4(vec3(1.0, 0.93, 0.74) * vBright * (exp(-r2 * 9.0) + 0.25 * exp(-r2 * 2.5) + 0.8 * exp(-r2 * 30.0)) * edge, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;
