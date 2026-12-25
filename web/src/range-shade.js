// The Range's ground as light: the shader every piece of it is drawn with. It stands in the globe's own light and air (earth-air.js, earth-sky.js),
// at the globe's exposure, so that the mountains, the sky behind them and the craft before them are one photograph. What the ground is made of
// comes of where it is: how high, how steep, whether it is a hollow or a rib, which way it faces, and how near water. MIT.

import { AIR_GLSL } from './earth-air.js';
import { PRINT_GLSL, SKY_VIEW_GLSL } from './earth-sky.js';
import { RE } from './frames.js';
import { RANGE } from './range-land.js';
import { SHADE_MID } from './range-light.js';
import { FACE } from './range-rock.js';
import { STUFF } from './range-stuff.js';
import { STREAM } from './range-stream.js';

const f = (v) => { const s = String(v); return /[.e]/.test(s) ? s : `${s}.0`; };

export const WINDOW = 1024;            // corners of the net to a side of the window that is kept round the eye

// The heights, for a vertex shader: the net's corners about the eye, the wide net's further out, or the table's places.
export const HEIGHTS = /* glsl */ `
  uniform isampler2D uTable;   // the coarse table, eighths of a metre
  uniform highp sampler2D uWindow;   // the net's corners about the eye: the ground, and the ground as the wide net has it
  uniform highp sampler2D uWider;    // the wide net's: the ground, and the same as the table has it
  vec2 ground(vec2 p, int net) {
    if (net == 0) return texelFetch(uWindow, ivec2(floor(p / ${f(RANGE.net)} + 0.5)) & ${WINDOW - 1}, 0).rg;
    if (net == 1) return texelFetch(uWider, ivec2(floor(p / ${f(RANGE.wide)} + 0.5)) & ${WINDOW - 1}, 0).rg;
    ivec2 c = ivec2(floor(p / ${f(RANGE.cell)} + 0.5)) + ${RANGE.table / 2};
    float h = any(lessThan(c, ivec2(0))) || any(greaterThan(c, ivec2(${RANGE.table - 1}))) ? 0.0 : float(texelFetch(uTable, c, 0).r) * ${f(1 / RANGE.units)};
    return vec2(h);
  }
`;
// A place of the map as the page draws it, from the eye: round the Earth, the drop of the level from differences, so that small numbers stay small.
export const PLACED = /* glsl */ `
  uniform vec2 uEyeAt;         // the eye on the map: whole net squares, m, and the rest
  uniform vec2 uEyeOff;
  uniform float uEyeH;
  uniform mat3 uAxes;          // the map's east, north and up as the page draws
  vec3 placed(vec2 p, vec2 off, float z) {
    return uAxes * vec3(off + (p * z - (uEyeAt + uEyeOff) * uEyeH) / ${f(RE)}, z - uEyeH - dot(off, p + uEyeAt + uEyeOff) / ${f(2 * RE)});
  }
`;

// What the fragment shaders of everything that stands in the Range share: the light, the mountains' shade, the craft's, and the air.
export const LIT = /* glsl */ `
  const float RE = ${f(RE)};
  const float PI = 3.14159265;
  uniform vec3 uEarthC;
  uniform vec3 uSun;
  uniform float uAlt;
  uniform float uSunE;
  uniform float uVeil;
  uniform mat3 uAxes;
  uniform float uEyeH;
  uniform vec2 uEyeAt;
  uniform vec2 uEyeOff;
  uniform sampler2D uShade;    // how high the mountains' shadow stands over each place, and how far off what throws it is, km
  uniform sampler2D uOpen;     // how much of the sky each place sees, and how much of it near things leave
  uniform vec3 uCraftAt;       // the craft from the eye, and its nose, back and right wing ways, the page's axes
  uniform mat3 uCraftAxes;
  uniform sampler2D uPlan;     // its outline from above, by the distance inside it (craft.js)
  uniform float uCraftOn;
  uniform vec3 uMist;          // what lies in the valleys: how thick at its bottom, a metre; its scale height; and where its bottom is
  ${AIR_GLSL}
  ${SKY_VIEW_GLSL}
  ${PRINT_GLSL}
  // How thick air of a scale height is between two heights, against the ground's.
  float between(float a, float b, float scale) { float d = (b - a) / scale; return exp(-a / scale) * (abs(d) < 0.01 ? 1.0 - 0.5 * d : (1.0 - exp(-d)) / d); }
  // How much of the Sun clears the mountains at a place: its disc is half a degree wide, so far shadows are soft.
  float cleared(vec2 map, float h) {
    vec2 s = textureLod(uShade, map / ${f(2 * RANGE.half)} + 0.5, 0.0).rg;
    float soft = 3.0 + s.y * 4.7;
    return smoothstep(-soft, soft, h - (s.x + ${f(SHADE_MID)}));
  }
  // And the craft's shadow, thrown as the Sun throws it: up from here toward the Sun until the plane of its wings.
  float unwinged(vec3 rel) {
    if (uCraftOn < 0.5) return 1.0;
    vec3 v = rel - uCraftAt;
    float lean = dot(uSun, uCraftAxes[1]);
    lean = abs(lean) < 0.10 ? (lean < 0.0 ? -0.10 : 0.10) : lean;
    float t = -dot(v, uCraftAxes[1]) / lean;
    if (t < 0.0 || t > 9000.0) return 1.0;
    v += uSun * t;
    vec2 at = vec2(dot(v, uCraftAxes[0]), dot(v, uCraftAxes[2])), uv = vec2((at.x + 22.0) / 40.0, at.y / 24.0 + 0.5), out_ = max(max(-uv, uv - 1.0), 0.0) * vec2(40.0, 24.0);
    if (max(out_.x, out_.y) > 30.0) return 1.0;
    float in_ = (textureLod(uPlan, clamp(uv, 0.004, 0.996), 0.0).r - 0.5) * 12.0 - length(out_), soft = 0.25 + 0.0047 * t;
    return 1.0 - smoothstep(-soft, soft, in_) * min(1.0, 7.0 / soft);
  }
  // How much of the air on the way to a place the Sun reaches, by a look or five at it: the mountains' shadow stands in the haze as it lies on the ground.
  float sunned(vec2 map, float high) {
    vec2 eye = uEyeAt + uEyeOff;
    float sum = 0.0;
    int n = length(map - eye) < 900.0 ? 1 : 5;   // (near by there is not enough of it to look twice)
    for (int k = 0; k < n; k++) { float t = n == 1 ? 0.5 : 0.06 + 0.22 * float(k); sum += cleared(mix(eye, map, t), mix(uEyeH, high, t)); }
    return sum / float(n);
  }
  // The air before a thing so far off, at a height: what it leaves of the light, and into veil the light that has gone astray into it. lit: how much of that air the Sun reaches.
  vec3 aired(vec3 rel, float far, float high, float lit, out vec3 veil) {
    vec3 d = rel / max(far, 1e-3);
    float mist = uMist.x * between(max(uEyeH - uMist.z, 0.0), max(high - uMist.z, 0.0), uMist.y);
    vec3 T = exp(-far * (AIR_R * between(uEyeH, high, 8000.0) + AIR_MX * between(uEyeH, high, 1200.0) + vec3(0.92, 0.97, 1.05) * mist));
    // of the whole ray, to the ground or out of the air (skyLight, earth-sky.js, in its two parts: straight from the Sun, and what other air hands on, which comes into the shade too)
    float mu = dot(d, uUp), nu = dot(d, uSun);
    vec3 through = vec3(1.0);
    veil = vec3(0.0);
    if (mu < uSkyView.y || uSkyView.y >= 0.999) {
      vec3 flat_ = d - mu * uUp;
      vec2 uv = vec2((acos(clamp(dot(flat_, uSunFlat) / max(length(flat_), 1e-6), -1.0, 1.0)) / PI * (uSkyView.z - 1.0) + 0.5) / uSkyView.z, skyRow(mu, mu < uSkyView.x - 1e-5));
      vec4 a = textureLod(uSkyR, uv, 0.0), b = textureLod(uSkyS, uv, 0.0), t = textureLod(uSkyT, uv, 0.0);
      through = t.rgb;
      veil = (a.rgb * airPhaseR(nu) + vec3(a.a, t.a, b.a) * airPhaseM(nu)) * lit + b.rgb;
    }
    veil *= (1.0 - T) / max(1.0 - through, vec3(0.012));                          // that share which has been met with before the thing
    veil *= mix(1.0, uVeil, smoothstep(600.0, 16000.0, uAlt) * smoothstep(0.06, 0.4, -mu));   // looking down from high up, as much of it kept as the globe keeps
    return T;
  }
  vec3 seen(vec3 back, vec3 rel, float far, float high, float lit) { vec3 veil, T = aired(rel, far, high, lit, veil); return print(uSunE * (back * T + veil)); }
`;

export const LIT_PLACED = ['uniform mat3 uAxes;', 'uniform float uEyeH;', 'uniform vec2 uEyeAt;', 'uniform vec2 uEyeOff;'].reduce((s, u) => s.replace(u, ''), LIT);   // for whoever has PLACED, which declares those
// A corner of a piece: where it stands on the map, and from the eye; how far off; and how high.
const CORNER = /* glsl */ `
  attribute vec4 node;         // a piece's south-west corner on the map, m; m between its corners; its level
  uniform float uNear;         // a piece is cut in four while it is nearer than so many times its size
  uniform vec4 uFade;          // m from the eye: between the first two the net gives way to the wide net, between the others that to the table
  float corner(out vec2 p, out vec2 off, out float far) {
    float apart = node.z;
    int net = node.w < 2.5 ? 0 : node.w < 4.5 ? 1 : 2;
    vec2 odd = mod(position.xy, 2.0) * apart;
    p = node.xy + position.xy * apart;
    off = p - uEyeAt - uEyeOff;
    vec2 g = ground(p, net);
    far = length(vec3(off, g.x - uEyeH));
    // on the way out to where the next coarser piece takes over, the corners it does not have come down onto its edges
    float reach = uNear * apart * 64.0, m = smoothstep(0.85, 1.0, far / reach);
    if (m > 0.0) g = mix(g, 0.5 * (ground(p - odd, net) + ground(p + odd, net)), m);
    return mix(g.x, g.y, net == 0 ? smoothstep(uFade.x, uFade.y, far) : smoothstep(uFade.z, uFade.w, far));
  }
`;
export const RANGE_VERTEX = /* glsl */ `
  precision highp float;
  precision highp int;
  precision highp isampler2D;
  varying vec3 vRel;
  varying vec2 vMap;
  varying float vHigh;
  varying float vFar;
  varying float vDepth;
  varying vec3 vSun;           // the Sun's light there, and the sky's; and what the air before it leaves of any light, and adds
  varying vec3 vSky;
  varying vec3 vLeft;
  varying vec3 vVeil;
  varying float vMus;
  varying vec2 vOpen;          // how much of the sky it sees (uOpen), told at the corners where they stand near each other
  ${HEIGHTS}
  ${PLACED}
  ${LIT_PLACED}
  ${CORNER}
  void main() {
    vec2 off;
    float h = corner(vMap, off, vFar);
    vRel = placed(vMap, off, h - position.z * node.z * 2.5);   // the skirt, for whatever crack is left between two pieces
    vHigh = h;
    vec4 view = viewMatrix * vec4(vRel, 1.0);
    vDepth = -view.z;
    vMus = dot(normalize(uAxes * vec3(vMap / RE, 1.0)), uSun);
    vSun = airSun(h, vMus);
    vSky = airSky(vMus);
    vLeft = aired(vRel, length(vRel), h, sunned(vMap, h), vVeil);
    vOpen = textureLod(uOpen, vMap / ${f(2 * RANGE.half)} + 0.5, 0.0).rg;
    gl_Position = projectionMatrix * view;
  }
`;
// The same ground for the depth buffer alone, before anything is drawn that it hides: the globe, and the far mountains behind the near ones, which
// would be worked out for nothing. A little lower than it is, so that it never hides what is seen over it.
export const MASK_VERTEX = /* glsl */ `
  precision highp float;
  precision highp int;
  precision highp isampler2D;
  varying vec4 vAt;            // on the map, how high, and m ahead of the eye
  ${HEIGHTS}
  ${PLACED}
  ${CORNER}
  void main() {
    vec2 p, off;
    float far, h = corner(p, off, far);
    vec4 view = viewMatrix * vec4(placed(p, off, h - position.z * node.z * 2.5 - 0.6 - 0.0018 * far), 1.0);
    vAt = vec4(p, far > 28000.0 ? 0.0 : h, -view.z);
    gl_Position = projectionMatrix * view;
    gl_Position.z = -0.9999 * gl_Position.w;
  }
`;
export const MASK_FRAGMENT = /* glsl */ `
  precision highp float;
  uniform vec2 uCut;
  varying vec4 vAt;
  void main() {
    if (vAt.z < 8.0 || dot(vAt.xy, vAt.xy) > ${f((RANGE.out - 1600) ** 2)} || vAt.w > uCut.y) discard;   // where it runs out it is drawn half through
    gl_FragColor = vec4(1.0);
  }
`;

export const RANGE_FRAGMENT = /* glsl */ `
  precision highp float;
  precision highp int;
  precision highp isampler2D;
  uniform sampler2D uSlopes;   // the table's own: its slopes by the root, whether it is a rib or a hollow, how far within water; with smaller copies for afar
  uniform sampler2D uFine;     // the net's, about the eye
  uniform sampler2D uFiner;    // and of the wide net's how far within water
  uniform sampler2D uRelief;   // what is finer than the table all over the Range: slopes, hollows and edges, and how far under the table's ground it lies (range-relief.js)
  uniform sampler2D uCover;    // how thick the woods stand, and which are larches
  uniform sampler2D uFlat;     // a flat cut through the globe's noise
  uniform vec4 uLane;          // the village's lane: its middle on the map, and which way it goes
  uniform sampler2D uWaves;    // and one through its block of small unevennesses, as ways out
  uniform sampler2D uTall;
  uniform vec4 uFade;
  uniform vec2 uCut;           // m ahead of the eye: drawn to here, for the rest is another picture's
  uniform float uClock;        // s
  uniform sampler2D uFace;     // a face of rock (range-rock.js)
  uniform sampler2D uStream;   // the rivers as a current: the way down one as a phase, m across it, how it bends (range-stream.js)
  varying vec3 vRel;
  varying vec2 vMap;
  varying float vHigh;
  varying float vFar;
  varying float vDepth;
  varying vec3 vSun;
  varying vec3 vSky;
  varying vec3 vLeft;
  varying vec3 vVeil;
  varying float vMus;
  varying vec2 vOpen;
  ${LIT}
  ${STUFF}

  vec2 slopeOf(vec2 s) { vec2 q = s * 2.0 - 1.0; return q * abs(q) * 5.0; }
  vec2 mapUV(vec2 m) { return (m / ${f(RANGE.cell)} + ${f(RANGE.table / 2 + 0.5)}) / ${f(RANGE.table)}; }

  // Rock, stones, grass, wood and snow: the tone of a place. n: its normal on the map; fine: how much of the small things to look at
  struct Made { vec3 tone; float snow; float leaf; float bare; };
  // A face of rock laid on a place from the side it mostly faces, east, north or up: which way it leans there on the map, its tone, and how open it lies.
  // One look and not three blended, for the broken line where one side gives way to the next is lost in broken rock.
  struct Face { vec3 lean; float tone; float open; };
  Face faceOf(vec3 q, vec3 side) {
    vec3 dx = dFdx(q), dy = dFdy(q), along = vec3(1.0, 0.0, 0.0), up = vec3(0.0, 0.0, 1.0);
    vec2 at = q.xz + 0.37, ax = dx.xz, ay = dy.xz;
    if (side.x > 0.5) { at = q.yz; ax = dx.yz; ay = dy.yz; along = vec3(0.0, 1.0, 0.0); }
    if (side.z > 0.5) { at = q.xy + 0.71; ax = dx.xy; ay = dy.xy; up = vec3(0.0, 1.0, 0.0); }
    float a = dot(ax, ax), b = dot(ay, ay);   // the smaller copy it wants, for a look at a slant between what it would for its length and for its breadth
    vec4 t = textureLod(uFace, at, 0.375 * log2(max(a, b) * ${f(FACE.side ** 2)} + 1e-6) + 0.125 * log2(min(a, b) * ${f(FACE.side ** 2)} + 1e-6));
    vec2 g = t.rg * 2.0 - 1.0;
    g *= abs(g) * ${f(FACE.steepest)};
    return Face(g.x * along + g.y * up, t.b * 2.0 - 1.0, t.a);
  }
  // whole: with the faces of rock and the small things; else what a mirror or a far slope needs. lean: which way what it is made of leans
  Made madeOf(vec2 p, float h, vec3 n, vec2 broad, float hollow, float sunk, float wet, float fine, bool whole, out vec3 lean) {
    Made g;
    float s = length(broad), steep = 1.0 - n.z;
    lean = vec3(0.0);
    vec2 up_ = p + h * vec2(0.71, -0.58);   // so that a wall, which is all one place on the map, has its own noise from its foot to its top
    vec3 side = step(max(abs(n.yzx), abs(n.zxy)), abs(n));   // which way it mostly faces, east, north or up
    vec4 a = texture(uFlat, p / 5300.0), b = texture(uFlat, p / 730.0 + h / 3100.0), c = vec4(0.5), d = vec4(0.5);
    if (whole) { float mid = 1.0 - smoothstep(4000.0, 11000.0, vFar), low = 1.0 - smoothstep(1800.0, 5000.0, vFar); if (mid > 0.0) c = mix(vec4(0.5), texture(uFlat, up_ / 71.0 + 0.17), mid); if (low > 0.0) d = mix(vec4(0.5), texture(uFlat, up_ / 13.0 + 0.53), low); }
    float bare = smoothstep(0.315, 0.405, steep + 0.07 * (b.a - 0.5) + 0.05 * (c.r - 0.5) - 0.05 * hollow);
    float loose = smoothstep(0.50, 0.58, s + 0.10 * (b.r - 0.5)) * (1.0 - bare) * smoothstep(750.0, 1250.0, h + 500.0 * (b.g - 0.5) + 260.0 * s);
    loose = max(loose, smoothstep(1700.0, 2150.0, h + 160.0 * (c.b - 0.5)) * (1.0 - bare));
    g.bare = max(bare, 0.7 * loose);
    // snow: by height, less where it is steep, more in the hollows and on the side away from the Sun
    float shy = clamp(broad.y / (s + 0.1), -1.0, 1.0) * min(1.0, 1.5 * s);   // over nought: it falls to the south
    float lies = h - SNOWS + 330.0 * hollow - 210.0 * shy + 200.0 * (a.r - 0.5) + 130.0 * (b.b - 0.5) + 60.0 * (c.g - 0.5) - 1050.0 * max(0.0, steep - 0.20);
    // (where it is too steep for snow the line is a sharp and ragged one near by, as rock's is: drawn soft, a knob of bare rock a few metres across
    // stood in a snow slope as a dark smudge with a halo)
    float rag = 0.09 - 0.06 * fine;
    g.snow = smoothstep(-40.0, 130.0, lies) * (1.0 - smoothstep(0.49 - rag, 0.49 + rag, steep + 0.08 * (c.r - 0.5) + 0.16 * fine * (d.a - 0.5)));
    g.snow *= 1.0 - 0.90 * smoothstep(0.66, 0.76, 0.50 * d.a + 0.34 * c.g + 0.24 * b.a);   // but for a rock here and there
    // the woods from above: dark, the light lost between the trees
    vec2 wood = texture(uCover, p / ${f(2 * RANGE.half)} + 0.5).rg;
    g.leaf = wood.r * smoothstep(-12.0, -34.0, wet) * smoothstep(-102.0, -100.4, wet) * (1.0 - bare * 0.8);
    g.leaf = smoothstep(0.30, 0.70, g.leaf + (g.leaf > 0.0 ? 0.55 * (d.g - 0.5) + 0.45 * (c.b - 0.5) : 0.0));
    g.snow *= 1.0 - g.leaf * 0.75;
    Face face = Face(vec3(0.0), 0.0, 1.0), big = face, turf = face;
    #if FINE
    if (whole) {
      vec3 w = abs(n) * (0.86 + 0.28 * c.rgb), q = vec3(p, h);
      side = step(max(w.yzx, w.zxy), w);   // (the line between two broken up)
      big = faceOf(q / ${f(FACE.metres * 6.3)}, side);
      // near by a second and finer one; or where grass grows, tussocks by the same picture, smaller and from above
      bool grown = g.bare < 0.3 && wet < -30.0;
      face = faceOf(grown ? vec3(p / 4.6 + 0.35 * (c.rg - 0.5), 0.0) : q / ${f(FACE.metres)}, grown ? vec3(0.0, 0.0, 1.0) : side);
      if (grown) { float share = smoothstep(0.55, 0.95, fine) * (1.0 - g.snow); turf.tone = face.tone * share; turf.open = mix(1.0, face.open, share); face = Face(vec3(0.0), 0.0, 1.0); }
    }
    #endif
    lean = (big.lean * 0.62 + face.lean * 0.85 * fine) * g.bare * (1.0 - 0.8 * g.snow);
    g.tone = vec3(0.0);
    if (bare > 0.0) {
      // rock: a warm grey and a cold, broken upright and along its beds, with the dark ways water takes down it
      float bed = h + 0.055 * p.x - 0.030 * p.y + 22.0 * (a.r - 0.5), bedded = smoothstep(0.40, 0.62, a.b);
      vec4 beds = FINE > 1 ? texture(uFlat, vec2((p.x + p.y) / 5500.0, bed / 190.0)) : b, streak = textureLod(uFlat, vec2((side.x > 0.5 ? p.y : p.x) / 61.0, h / 900.0 + p.x / 7300.0) + 0.2, log2(1.0 + vFar * 0.0042));   // (its smaller copies by how far off it is, for where the side changes there is no telling by the pixels beside it)
      vec3 rock = mix(vec3(0.150, 0.142, 0.137), vec3(0.218, 0.182, 0.146), smoothstep(0.35, 0.70, 0.65 * a.g + 0.35 * b.r));
      rock *= 0.80 + 0.40 * mix(b.g, beds.g, 0.35 + 0.5 * bedded);
      rock *= 1.0 - 0.34 * smoothstep(0.54, 0.82, 0.72 * streak.r + 0.28 * c.b) * smoothstep(0.35, 0.6, steep);
      rock *= (1.0 + 0.55 * face.tone * fine + 0.38 * big.tone) * mix(1.0, face.open, 0.85 * fine) * mix(1.0, big.open, 0.55);
      g.tone = bare * mix(rock, rock * vec3(1.18, 1.0, 0.80), 0.55 * smoothstep(0.52, 0.75, b.a) * smoothstep(0.35, 0.6, steep));
    }
    if (bare < 1.0) {
      // stones lie at their own slope under it, paler, for they are newly broken
      vec3 stones = mix(vec3(0.200, 0.186, 0.168), vec3(0.245, 0.222, 0.190), b.g) * (0.86 + 0.28 * d.b) * (1.0 + 0.35 * face.tone * fine) * mix(1.0, face.open, 0.7 * fine);
      // grass: green by the water, tawny on the slopes, brown over the woods
      float lush = smoothstep(-100.0, -10.0, wet) * 0.6 + 0.15 + 0.5 * (a.b - 0.4) + 0.35 * (b.g - 0.5);
      vec3 grass = mix(vec3(0.178, 0.143, 0.066), vec3(0.094, 0.110, 0.036), clamp(lush + 0.25, 0.0, 1.0));
      grass = mix(grass, vec3(0.128, 0.104, 0.066), smoothstep(1500.0, 1900.0, h)) * (0.70 + 0.60 * c.r) * (0.80 + 0.40 * d.g);
      // tussocks, and low bushes that the autumn has turned, by the water more of them
      grass *= (1.0 + 0.7 * turf.tone) * (0.76 + 0.24 * turf.open);
      float bush = smoothstep(0.58, 0.70, 0.6 * d.b + 0.4 * c.b + 0.10 * smoothstep(-100.0, -20.0, wet)) * (1.0 - smoothstep(1700.0, 2000.0, h));
      grass = mix(grass, mix(vec3(0.095, 0.046, 0.022), vec3(0.120, 0.090, 0.024), c.a) * (0.7 + 0.6 * d.r), 0.75 * bush);
      vec3 ground = mix(grass, stones, loose);
      if (whole) {   // about the village its fields, in strips, each as it was last used; and its lane, down to the landing stage
        vec2 v = p - uLane.xy, l = vec2(dot(v, uLane.zw), dot(v, vec2(uLane.w, -uLane.z)));
        float about = (1.0 - smoothstep(330.0, 420.0, abs(l.x))) * (1.0 - smoothstep(250.0, 330.0, abs(l.y))) * smoothstep(-16.0, -24.0, wet) * (1.0 - smoothstep(0.10, 0.20, s));
        vec2 field = vec2(l.x / 46.0 + 0.16 * floor(l.y / 88.0), l.y / 88.0), cell = floor(field), in_ = abs(fract(field) - 0.5) * vec2(46.0, 88.0);
        float kind = fract(sin(dot(cell, vec2(12.9898, 78.233))) * 43758.5453);
        vec3 strip = kind < 0.45 ? ground * vec3(1.05, 1.18, 0.90) : kind < 0.72 ? vec3(0.225, 0.190, 0.082) * (0.8 + 0.4 * d.g) : kind < 0.86 ? vec3(0.105, 0.078, 0.052) * (0.7 + 0.6 * abs(fract(l.x / 1.6) - 0.5) + 0.3 * d.r) : ground * 0.85;
        strip = mix(strip, vec3(0.045, 0.050, 0.025), 0.7 * smoothstep(1.6, 0.6, min(23.0 - in_.x, 44.0 - in_.y)));   // a hedge between two
        ground = mix(ground, mix(ground, strip, 0.85), about * smoothstep(24.0, 34.0, abs(l.y)));
        vec2 w = l - vec2(-228.0, 0.0), e = vec2(-92.0, -56.0);
        float lane = min(max(abs(l.y) - 2.4, abs(l.x) - 230.0), length(w - e * clamp(dot(w, e) / dot(e, e), 0.0, 1.0)) - 1.9);
        ground = mix(ground, vec3(0.235, 0.218, 0.190) * (0.8 + 0.4 * d.r), 0.9 * smoothstep(0.7, -0.7, lane) * (1.0 - smoothstep(1500.0, 4000.0, vFar)));
      }
      // gravel along the water
      // (here a bar some twenty metres wide, there the grass down to the water: an even grey band along it was a road's verge)
      float shingle = smoothstep(-6.0 - 15.0 * smoothstep(0.38, 0.66, b.r) - 6.0 * (c.g - 0.5), -1.0, wet) * (0.72 + 0.28 * smoothstep(0.30, 0.55, d.g));
      ground = mix(ground, mix(vec3(0.190, 0.180, 0.165), vec3(0.275, 0.262, 0.238), d.r) * (0.85 + 0.30 * c.g) * (1.0 + 0.5 * face.tone * fine), shingle);
      g.tone += (1.0 - bare) * ground;
    }
    if (g.leaf > 0.0) {
      vec3 leaf = mix(vec3(0.032, 0.044, 0.022), vec3(0.160, 0.100, 0.028), wood.g * 0.55 * smoothstep(0.30, 0.62, b.r * 0.5 + d.g * 0.5)) * (0.36 + 1.28 * d.b) * (0.75 + 0.5 * c.b);
      g.tone = mix(g.tone, leaf, g.leaf * 0.93);
    }
    if (wet < -100.6) {
      // the glacier: old ice, cut across where it goes over steeper ground, dark along the lines where two of its arms have met and along its edges
      float e = (-100.0 - wet) / 27.0, ice = smoothstep(0.02, 0.12, e), out_ = clamp(1.0 - (e - 0.12) / 0.88, 0.0, 1.0);   // out from its middle, squared
      float at = (p.y + 0.12 * p.x) / 27.0 + 2.2 * out_ + 1.8 * (b.r - 0.5) + 0.30 * (c.r - 0.5), cut = abs(at - floor(at) - 0.5) * 2.0;   // in bows, for the middle runs ahead of the sides
      float crack = smoothstep(0.66, 0.90, cut) * smoothstep(0.16, 0.30, s + 0.22 * (b.g - 0.5)) * smoothstep(0.38, 0.60, c.b + 0.10 * d.b) * (1.0 - smoothstep(0.70, 0.95, out_));
      vec3 frozen = mix(vec3(0.34, 0.45, 0.52), vec3(0.62, 0.69, 0.73), 0.55 * c.g + 0.45 * d.r);
      frozen = mix(frozen, vec3(0.035, 0.150, 0.225), 0.85 * crack);
      float seam = sqrt(out_) - 0.40 - 0.16 * (b.b - 0.5), dirt = max(0.8 * exp(-seam * seam / 0.0034) * (0.55 + 0.9 * c.a), smoothstep(0.60, 0.92, out_ + 0.25 * (c.r - 0.5)));
      frozen = mix(frozen, vec3(0.120, 0.112, 0.104) * (0.7 + 0.6 * d.g), 0.86 * dirt);
      g.tone = mix(g.tone, frozen, ice);
      g.leaf *= 1.0 - ice;
      g.bare *= 1.0 - ice;
    }
    g.tone = mix(g.tone, vec3(0.80, 0.835, 0.88) * (0.93 + 0.10 * d.r - 0.05 * c.g), g.snow);
    return g;
  }

  float tableAt(vec2 m) { return textureLod(uTall, mapUV(m), 0.0).r; }   // the table's height, between its places
  vec3 lightOn(vec3 tone, vec3 n, vec2 p, float h, float open, float clear, vec3 sun, vec3 sky, float mus) {
    float lit = max(dot(uAxes * n, uSun), 0.0) * clear;
    vec3 round_ = (sun * max(mus, 0.15) + sky) * vec3(0.30, 0.285, 0.265);   // what the slopes about it hand on, and the snow
    return tone * (sun * lit + sky * 1.22 * open * (0.66 + 0.34 * n.z) + round_ * (0.30 + 0.70 * (1.0 - open))) / PI;
  }

  #if WATER
  // What is mirrored in water at a place, looking along r (on the map): the mountains if the way meets them, else the sky.
  vec3 mirrored(vec3 at, vec3 r, float mus, vec3 sun, vec3 sky) {
    vec3 through, d = uAxes * r;
    vec3 back = skyLight(normalize(d + uUp * max(0.0, 0.02 - dot(d, uUp))), false, min(dot(d, uSun), 0.995), through);
    // longer steps for lesser cards, and there whatever is met is a plain slope; else all that is known of the place
    #if WATER == 1
    const int STEPS = 9, HALVES = 0; const float FIRST = 60.0, MORE = 1.9;
    #elif WATER == 2
    const int STEPS = 12, HALVES = 3; const float FIRST = 24.0, MORE = 1.72;
    #else
    const int STEPS = 26, HALVES = 4; const float FIRST = 14.0, MORE = 1.31;
    #endif
    // The heights are read from the smaller copy whose places are as far apart as the steps are there, and every pixel's steps begin alike. (They began a
    // little otherwise at each, to lose in the ripples what falls between two steps: but a ridge thinner than a step was then met by one pixel's steps and
    // missed by its neighbour's, and the far shore's mountains stood in the lake as a weave of specks.) So what is mirrored from afar is a rounder
    // mountain, and whole. But never from a copy coarser than the way is high over the water there: a shore's wall, spread over the water at its foot,
    // would stand in the way of all that looks low across a lake, and the lake be a plain.
    float t = FIRST, was = 0.0, b = -1.0, graze = 1e9, grazed = 0.0, last = 0.0;
    for (int k = 0; k < STEPS; k++) {
      vec3 q = at + r * t;
      if (q.z > ${f(RANGE.top)}) break;
      float lod = max(0.0, log2(min(t * (MORE - 1.0), q.z - at.z) * ${f(1 / RANGE.cell)})), over = q.z - textureLod(uTall, mapUV(q.xy), lod).r;
      if (over < 0.0) {
        float a = was;
        b = t;
        for (int j = 0; j < HALVES; j++) { float m = 0.5 * (a + b); if (textureLod(uTall, mapUV((at + r * m).xy), lod).r > at.z + r.z * m) b = m; else a = m; }
        break;
      }
      float g = over / (t * (MORE - 1.0));   // how nearly it touched, by the step there, where the ground was coming up to it
      if (over < last && g < graze) { graze = g; grazed = t; }
      last = over;
      was = t;
      t *= MORE;
    }
    // what only just went by a crest has a share of it, so that the mirrored skyline is an edge and no row of dots
    float share = b < 0.0 ? 1.0 - smoothstep(0.0, 0.22, graze) : 1.0;
    if (share <= 0.0) return back;
    if (b < 0.0) b = grazed;
    {
      {
        vec2 m = (at + r * b).xy;
        vec4 q4 = textureLod(uSlopes, mapUV(m), 1.0);
        vec2 s = slopeOf(q4.rg);
        vec3 n = normalize(vec3(-s, 1.0)), tone;
        float hh = at.z + r.z * b + 6.0;
        #if WATER < 3
        float leaf = textureLod(uCover, m / ${f(2 * RANGE.half)} + 0.5, 1.0).r;
        tone = mix(vec3(0.150, 0.125, 0.060), vec3(0.185, 0.165, 0.142), smoothstep(0.55, 1.0, length(s)));
        tone = mix(tone, vec3(0.044, 0.053, 0.026), 0.9 * leaf);
        tone = mix(tone, vec3(0.80, 0.835, 0.88), smoothstep(-40.0, 130.0, hh - SNOWS + 330.0 * (q4.b * 2.0 - 1.0) - 1050.0 * max(0.0, 0.80 - n.z)));
        #else
        vec3 lean;
        Made g = madeOf(m, hh, n, s, q4.b * 2.0 - 1.0, 0.0, -100.0, 0.0, false, lean);
        tone = g.tone;
        #endif
        vec3 light = lightOn(tone, n, m, hh, textureLod(uOpen, m / ${f(2 * RANGE.half)} + 0.5, 0.0).r, cleared(m, hh), sun, sky, mus);
        float T = exp(-b / 38000.0);
        return mix(back, light * T + back * (1.0 - T) * 0.8, share);
      }
    }
  }
  #endif

  void main() {
    #if CUT
      if (vDepth > uCut.y) discard;   // only the pieces that reach over the line between the two pictures pay for it
    #endif
    float edge = smoothstep(${f(RANGE.out - 100)}, ${f(RANGE.out - 1500)}, length(vMap)) * smoothstep(0.2, 6.0, vHigh);
    // what the Earth's own curve hides
    if (vFar > 30000.0) { float t = clamp(dot(vRel, uEarthC) / dot(vRel, vRel), 0.0, 1.0); edge *= smoothstep(-12.0, 0.0, length(vRel * t - uEarthC) - RE); }
    vec4 table = texture(uSlopes, mapUV(vMap));
    vec2 broad = slopeOf(table.rg), slope = broad;
    float hollow = table.b * 2.0 - 1.0, wet = table.a * 255.0 - 128.0, close = 1.0 - smoothstep(uFade.x, uFade.y, vFar), wide = 1.0 - smoothstep(uFade.z, uFade.w, vFar), small = 1.0 - smoothstep(500.0, 2600.0, vFar), crease = 0.0, sunk = 0.0;
    #if DRY   // (what is all water needs to know no more of the ground)
    vec4 r = texture(uRelief, vMap / ${f(2 * RANGE.half)} + 0.5);
    slope = slopeOf(r.rg);
    crease = r.b * 2.0 - 1.0;
    sunk = r.a * 2.0 - 1.0;
    #if WATER
    if (wide > 0.0 && close < 1.0) {   // the water's edge, better told
      float net = texture(uFiner, (vMap / ${f(RANGE.wide)}) / ${f(WINDOW)}).r;
      wet = mix(wet, net * 255.0 - 128.0, wide * step(0.002, net));
    }
    #endif
    if (close > 0.0) {
      vec4 net = texture(uFine, (vMap / ${f(RANGE.net)}) / ${f(WINDOW)});
      close *= smoothstep(0.0, 0.004, net.a);   // nought where a piece has not come yet
      slope = mix(slope, slopeOf(net.rg), close);
      crease = mix(crease, net.b * 2.0 - 1.0, close);
      wet = mix(wet, net.a * 255.0 - 128.0, close);
    }
    #endif
    vec3 n = normalize(vec3(-slope, 1.0)), sun = vSun, sky = vSky;
    float mus = vMus;
    #if NEAR
    vec2 open = vOpen;
    float clear = cleared(vMap, vHigh) * unwinged(vRel);
    #else
    vec2 open = texture(uOpen, vMap / ${f(2 * RANGE.half)} + 0.5).rg;
    float clear = cleared(vMap, vHigh);
    #endif
    vec3 back;
    #if WATER
    #if DRY
    if (wet > 0.0 && vHigh > 1.0)
    #endif
    {
      // water: the sky and the mountains in it, the more the flatter one looks, and its own milky green, for a glacier feeds it
      vec3 d = transpose(uAxes) * (vRel / vFar);
      bool lake = vHigh > ${f(698.5)} && vHigh < ${f(701.5)} && length(vMap - vec2(-700.0, 10300.0)) < 6000.0;
      float t = uClock, rough = lake ? 1.0 : 3.2, calm = exp(-vFar / (lake ? 500.0 : 1500.0)), deep = smoothstep(0.0, lake ? 40.0 : 16.0, wet), foam = 0.0, bar = 0.0, stone = 0.0, least = lake ? 0.0 : 0.07;
      vec3 body = mix(vec3(0.150, 0.165, 0.130), lake ? vec3(0.012, 0.070, 0.074) : vec3(0.070, 0.150, 0.132), deep);   // the river is the milkier: the glacier's flour has not sunk yet
      vec2 tilt;
      #if DRY
      // A river runs. Where it is on its way down, and how far from its middle, the map of the current tells (range-stream.js): by that it is drawn out
      // in streaks that go with it, quicker in the middle and round the outside of a bend, shallow and pale on the inside, deep and green on the outside,
      // broken white where it runs over a shoal and behind each stone, and smooth enough between to hold the sky and the wall opposite.
      vec4 st = texture(uStream, vMap / ${f(2 * RANGE.half)} + 0.5);
      vec2 ph = st.rg * 2.0 - 1.0;
      float runs = lake ? 0.0 : smoothstep(0.30, 0.70, length(ph)), across = (st.b * 2.0 - 1.0) * ${f(STREAM.wide)}, pp = max(dot(ph, ph), 0.01);
      // (how the way down changes from pixel to pixel, taken from the phase's two parts: the way itself jumps where the phase comes round)
      vec2 gx = vec2((ph.x * dFdx(ph.y) - ph.y * dFdx(ph.x)) / pp * ${f(STREAM.round / (2 * Math.PI))}, dFdx(across)), gy = vec2((ph.x * dFdy(ph.y) - ph.y * dFdy(ph.x)) / pp * ${f(STREAM.round / (2 * Math.PI))}, dFdy(across));
      if (runs > 0.0) {
        float along = atan(ph.y, ph.x) * ${f(STREAM.round / (2 * Math.PI))}, bend = st.a * 2.0 - 1.0, inner = clamp(-bend * across / 9.0, -1.0, 1.0);   // inner: over nought on the inside of a bend
        vec4 lie = texture(uFlat, vMap / 430.0 + 0.37);                                      // the bed, as it lies on the map: shoals and pools
        float shoal = smoothstep(0.47, 0.64, lie.r + 5.0 * length(broad)), mid = smoothstep(0.0, 9.0, wet);
        float depth = wet * (1.0 - 0.82 * max(inner, 0.0)) * (1.0 + 0.6 * max(-inner, 0.0)) * (1.0 - 0.45 * shoal);
        float fast = (1.5 + 3.5 * shoal) * (0.30 + 0.70 * mid) * (1.0 - 0.45 * inner);        // m/s
        // the same streaks twice, each carried down for three seconds and then begun again while the other is seen: so the middle may outrun the banks for ever
        vec2 turn = fract(t / 3.0 + vec2(0.0, 0.5)), seen = 1.0 - abs(2.0 * turn - 1.0), down = along - fast * 3.0 * (turn - 0.5) + vec2(0.0, 37.0);
        const vec2 LONG = vec2(${f(1 / STREAM.round)}, ${f(1 / 37)}), FINE_ = vec2(${f(3 / STREAM.round)}, ${f(1 / 11)});   // drawn out seven times as long as wide, twice over
        vec3 r1 = textureGrad(uWaves, vec2(down.x, across) * FINE_, gx * FINE_, gy * FINE_).rgb - 0.5, r2 = textureGrad(uWaves, vec2(down.y, across) * FINE_ + 0.31, gx * FINE_, gy * FINE_).rgb - 0.5;
        vec2 f1 = textureGrad(uFlat, vec2(down.x, across) * LONG, gx * LONG, gy * LONG).rg, f2 = textureGrad(uFlat, vec2(down.y, across) * LONG + 0.57, gx * LONG, gy * LONG).rg;
        float streak = 0.5 + (0.62 * (f1.r * seen.x + f2.r * seen.y - 0.5) + 0.38 * (r1.z * seen.x + r2.z * seen.y)) / length(seen);
        rough = mix(1.1, 4.2, shoal) * (1.0 - 0.4 * smoothstep(3.0, 12.0, depth));
        tilt = (r1.xy * seen.x + r2.xy * seen.y) * 0.11 * rough * mix(0.10, 1.0, calm);
        float white = smoothstep(0.0, 0.20, streak - mix(0.72, 0.56, shoal) + 0.05 * (1.0 - mid)), fine = r1.z * seen.x + r2.z * seen.y;   // where it is white, and that in threads
        foam = white * smoothstep(-0.22, 0.10, fine / length(seen) + 0.5 * (white - 0.6)) * (0.30 + 0.70 * shoal) * runs;
        if (foam > 0.01 && vFar < 700.0) {   // and near by the threads' own threads
          const vec2 THIN = vec2(${f(12 / STREAM.round)}, ${f(1 / 3.1)});
          float thin = textureGrad(uFlat, vec2(down.x, across) * THIN + 0.23, gx * THIN, gy * THIN).g * seen.x + textureGrad(uFlat, vec2(down.y, across) * THIN + 0.71, gx * THIN, gy * THIN).g * seen.y;
          foam *= mix(1.0, smoothstep(-0.20, 0.12, (thin - 0.5) / length(seen) + 0.6 * (white - 0.5)), 1.0 - smoothstep(350.0, 700.0, vFar));
        }
        // gravel bars: on the inside of a bend, and where a shoal comes out of the water
        bar = runs * smoothstep(0.35, -0.25, depth - (4.5 * max(inner, 0.0) + 3.0 * shoal) * smoothstep(0.38, 0.62, lie.g + 0.25 * (f1.g - 0.5)));
        #if WATER > 1
        float nearby = 1.0 - smoothstep(900.0, 1700.0, vFar);
        if (nearby > 0.0) {   // stones, each with the water piled white before it and drawn out in a tongue behind
          const vec2 CELL = vec2(${f(STREAM.round / 12)}, 9.0);
          vec2 at = vec2(along, across) / CELL, in_ = floor(at);
          for (int k = 0; k < 2; k++) {   // the cell's own stone, and the one upstream, whose tongue reaches here
            vec2 id = in_ - vec2(float(k), 0.0), key = vec2(mod(id.x + 6.0, 12.0), id.y);
            vec3 h = fract(sin(vec3(dot(key, vec2(127.1, 311.7)), dot(key, vec2(269.5, 183.3)), dot(key, vec2(419.2, 371.9)))) * 43758.5453);
            vec2 rel = (at - id - 0.15 - 0.70 * h.xy) * CELL;   // m down the river from it, and to the right
            float r = 0.35 + 0.65 * h.z, has = step(h.z * 0.6 + 0.4 * h.x, 0.10 + 0.42 * shoal) * nearby * step(1.5 * r, wet), dn = max(rel.x, 0.0), off = abs(rel.y), far_ = length(rel * vec2(0.85, 1.0));
            float arms = exp(-pow((off - 0.7 * r - 0.20 * dn) / (0.30 * r + 0.07 * dn), 2.0)) * exp(-dn / (9.0 * r)), wash = exp(-dn / (3.5 * r)) * smoothstep(1.1 * r, 0.2 * r, off);
            float pile = exp(-pow((far_ - 1.35 * r) / (0.32 * r), 2.0)) * step(rel.x, 0.3 * r);
            foam = max(foam, has * max(step(0.0, rel.x) * max(arms, wash), 0.9 * pile) * (0.55 + 0.45 * shoal + 0.3 * mid));
            stone = max(stone, has * smoothstep(r, 0.8 * r, far_));
          }
        }
        #endif
        // shallow water is pale over its gravel, deep water dark and green
        body = mix(vec3(0.250, 0.255, 0.190), vec3(0.030, 0.098, 0.080), smoothstep(0.2, 12.0, depth) * runs + deep * (1.0 - runs));
        least = mix(0.10, 0.05, shoal);
      } else
      #endif
      {
        vec3 w1 = texture(uWaves, vMap / (lake ? 23.0 : 8.5) + vec2(0.021, 0.013) * t * rough).rgb - 0.5, w2 = texture(uWaves, vMap.yx / (lake ? 5.7 : 2.3) - vec2(0.03, -0.05) * t * rough).rgb - 0.5;
        tilt = (w1.xy * 0.055 + w2.xy * 0.045) * rough * mix(0.10, 1.0, calm);
      }
      vec3 wn = normalize(vec3(tilt, 1.0));
      vec3 rd = reflect(d, wn);
      rd.z = max(rd.z, 0.012);
      rd = normalize(rd);
      float cv = clamp(-dot(d, wn), 0.02, 1.0), fres = max(0.02 + 0.98 * pow(1.0 - cv, 5.0), least);   // (broken water mirrors a little from wherever it is seen)
      vec3 image = mirrored(vec3(vMap, vHigh), rd, mus, sun, sky);
      // white where it runs down steeply
      float falls = max(lake ? 0.0 : 0.75 * smoothstep(0.030, 0.085, length(broad)), smoothstep(0.55, 1.2, length(slope)));
      #if DRY
      foam = max(foam, falls * smoothstep(0.35, 0.75, texture(uFlat, vMap / 19.0 + vec2(0.0, t * 0.35 - vHigh / 26.0)).r + 0.5 * falls));
      #endif
      vec3 h_ = normalize(transpose(uAxes) * uSun - d);
      float s2 = 0.0016 * rough, ch = max(dot(wn, h_), 1e-3), glint = exp(-(1.0 - ch * ch) / (ch * ch * s2)) / (4.0 * PI * s2 * cv * ch * ch * ch * ch) * (0.02 + 0.98 * pow(1.0 - max(dot(h_, transpose(uAxes) * uSun), 0.0), 5.0));
      // a river's milk scatters what sky there is over it, down between walls too, where the ground about it has little
      float skied = lake ? open.r : max(open.r, 0.45);
      vec3 falling = sun * max(mus, 0.0) * clear + sky * skied;
      back = mix(body * falling / PI, image, fres) + sun * min(glint, 60.0) * clear;
      back = mix(back, vec3(0.80) * (sun * (0.25 + 0.75 * max(mus, 0.0)) * clear + sky * skied) / PI, max(foam, falls * 0.55));
      back = mix(back, vec3(0.265, 0.250, 0.225) * (0.70 + 0.6 * texture(uFlat, vMap / 3.1).g) * falling / PI, bar);
      back = mix(back, vec3(0.115, 0.108, 0.098) * (sun * (0.3 + 0.7 * max(mus, 0.0)) * clear + sky * skied) / PI, stone);
    }
    #if DRY
    else
    #endif
    #endif
    #if DRY
    {
      vec3 lean;
      Made g = madeOf(vMap, vHigh, n, broad, clamp(hollow + 0.5 * crease + 0.6 * sunk, -1.0, 1.0), sunk, wet, small, true, lean);
      n = normalize(n - (lean - dot(lean, n) * n));
      n = normalize(mix(n, normalize(vec3(-broad, 1.0)), 0.55 * g.snow));   // snow lies smooth over what is under it
      if (small > 0.0 && (g.bare < 0.9 || g.snow > 0.05)) {                 // the small unevenness of whatever is not rock; and in snow the drifts that the west wind lays and cuts again
        bool white = g.snow > 0.4;
        vec3 q = white ? vec3(vMap.x / 46.0, vMap.y / 15.0, vHigh / 40.0) : vec3(vMap, vHigh * 0.45) / 33.0, b1 = texture(uWaves, q.xy + q.z * vec2(0.6, 0.8)).rgb - 0.5, b2 = FINE > 1 ? texture(uWaves, (q.xy + q.z * vec2(0.6, 0.8)) * (white ? 3.7 : 4.6) + 0.4).rgb - 0.5 : b1.yxz;
        n = normalize(n + small * (white ? vec3(0.30, 0.42, 0.0) * b1 + vec3(0.16, 0.24, 0.0) * b2 : (1.0 - g.bare) * (0.22 * b1 + 0.14 * b2)));
      }
      float shut = mix(open.g, 1.0, 0.25) * (1.0 - 0.40 * max(crease, 0.0)) * (1.0 - 0.38 * max(sunk, 0.0)) * (1.0 - 0.30 * g.leaf);   // creases and the floor of a wood see little of the sky
      back = lightOn(g.tone, n, vMap, vHigh, open.r * shut, clear, sun, sky, mus);
    }
    #endif
    gl_FragColor = vec4(print(uSunE * (back * vLeft + vVeil)), edge);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;
