// The downtowns from twenty metres (earth-lights.js has where their towers stand; core/skyline.cpp the same boxes, solid): the walls with floors, piers
// and glass that has the sky in it and rooms behind it, the roofs, and the streets the towers stand along, which the globe knows nothing of. The Sun
// comes down between them: each point asks the town's own boxes whether one stands in its way, so the shade in a street is where it should be at any
// hour. Everything is worked out in the shaders from the boxes and a few seeds; nothing is loaded. At the low tier the walls are plain, and there are
// no streets. MIT.

import * as THREE from 'three';
import { AIR_GLSL } from './earth-air.js';
import { CLOUD_COVER_GLSL } from './earth-cloud.js';
import { GRAIN_TURN_GLSL } from './earth-ground.js';
import { DOWNTOWNS, towers } from './earth-lights.js';
import { PRINT_GLSL, SKY_VIEW_GLSL } from './earth-sky.js';
import { RE } from './frames.js';

const BLOCK = 95;            // m from street to street (skyline.cpp)
const STREET = 9.5, WALK = 5;   // m: half a street's width from kerb to kerb, and its pavement's

// What walls and streets share: the light, the town's own ways, and what stands in the Sun's.
const TOWN = (count) => /* glsl */ `
  precision highp float;
  const float RE = ${RE.toFixed(1)};
  uniform vec3 uSun;
  uniform float uAlt;
  uniform float uPixel;
  uniform float uFocal;
  uniform float uTime;
  uniform float uSunE;
  uniform float uDark;
  uniform vec2 uTurn;                  // the cosine and the sine of the streets' turn
  uniform vec4 uBox[${count}];         // each tower's middle along them, east and north of the town's, and half its sides, m
  uniform float uTop[${count}];        // and how high it stands
  ${AIR_GLSL}
  ${SKY_VIEW_GLSL}
  ${PRINT_GLSL}
  float chance(vec2 c) { return fract(sin(dot(c, vec2(12.9898, 78.233))) * 43758.5453); }
  // a way in the picture's axes, in the town's: along its streets east and north, and up
  vec3 inTown(vec3 v) { return vec3(uTurn.x * v.x - uTurn.y * v.z, -uTurn.y * v.x - uTurn.x * v.z, v.y); }
  // how much of the Sun gets to a place past the towers: each box entered by the ray under its roof takes it, softly by how far off it stands
  float inSun(vec3 p, vec3 s) {
    if (s.z <= 0.0) return 1.0;
    vec2 way = vec2(abs(s.x) < 1e-4 ? 1e-4 : s.x, abs(s.y) < 1e-4 ? 1e-4 : s.y), inv = 1.0 / way, side = sign(way);
    float lit = 1.0;
    for (int i = 0; i < ${count}; i++) {
      vec4 b = uBox[i];
      vec2 a = (b.xy - side * b.zw - p.xy) * inv, z = (b.xy + side * b.zw - p.xy) * inv;
      float in_ = max(max(a.x, a.y), 0.02), out_ = min(z.x, z.y);
      float under = uTop[i] - p.z - in_ * s.z, soft = 0.25 + 0.0093 * in_;
      lit = min(lit, 1.0 - clamp((out_ - in_) / soft, 0.0, 1.0) * clamp(under / soft + 0.5, 0.0, 1.0));
    }
    return lit;
  }
  // how much of the sky a wall or a street has over it, among the towers: more the higher
  float open_(float high) { return 0.42 + 0.58 * smoothstep(0.0, 110.0, high); }
  // a colour lit out there, as it comes through the air to the eye
  vec3 seen(vec3 back, vec3 d, float dist) {
    vec3 T = exp(-dist * (AIR_R * exp(-0.5 * uAlt / 8000.0) + AIR_MX * exp(-0.5 * uAlt / 1200.0))), through;
    vec3 veil = skyLight(normalize(d - uUp * (dot(d, uUp) - 0.004)), false, dot(d, uSun), through) * (1.0 - T) / max(1.0 - through, vec3(0.02));
    return print(uSunE * (back * T + veil));
  }
  // the share of a pixel so wide that a strip covers: |fract(x) - 0.5| under its half, evenly blurred by the pixel's width
  float strip(float x, float half_, float w) { float a = abs(fract(x) - 0.5); return clamp((half_ - a) / max(w, 1e-4) + 0.5, 0.0, 1.0) * step(w, 0.9) + step(0.9, w) * 2.0 * half_; }
`;

const TOWER_VERTEX = /* glsl */ `
  attribute vec4 tower;        // half its width and depth, its height, a seed
  attribute vec4 stand;        // m east and north of the start, and of the town's middle along its streets
  uniform vec2 uTurn;
  varying vec3 vWorld;
  varying vec3 vNormal;
  varying vec3 vFace;          // the wall's own way out, along the town's streets
  varying vec2 vPlace;         // along the face and up it, m
  flat varying float vSeed;    // the building's own number: the same to the last bit over all of it, for whatever is drawn by chance from it
  varying vec3 vTown;          // in the town's ways, m from its middle
  varying vec3 vSize;
  const float RE = ${RE.toFixed(1)};
  void main() {
    vec3 box = position * vec3(1.0, 1.0, -1.0), out_ = normal * vec3(1.0, 1.0, -1.0);   // north is the picture's -z: turned about here and again below, for once would show the boxes' insides
    vec3 s = vec3(box.x * tower.x, (box.y + 0.5) * tower.z, box.z * tower.y) * vec3(2.0, 1.0, 2.0);
    vec2 q = vec2(s.x * uTurn.x - s.z * uTurn.y, s.x * uTurn.y + s.z * uTurn.x);
    vec3 at = vec3(stand.x + q.x, s.y - dot(stand.xy, stand.xy) / (2.0 * RE), -(stand.y + q.y));
    vNormal = vec3(out_.x * uTurn.x - out_.z * uTurn.y, out_.y, -(out_.x * uTurn.y + out_.z * uTurn.x));
    vFace = vec3(out_.x, out_.z, out_.y);
    vec4 w = modelMatrix * vec4(at, 1.0);
    vWorld = w.xyz;
    vPlace = vec2(abs(out_.x) > 0.5 ? s.z * out_.x : -s.x * out_.z, s.y);
    vSeed = tower.w;
    vTown = vec3(stand.zw + vec2(s.x, s.z), s.y);
    vSize = vec3(tower.xy, tower.z);
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`;

// The low tier (including seated XR) paints its flat cloud layer in the
// far scene, before the near depth buffer is cleared. Let that picture
// through the facades only where the same layer lies in front of them.
// Use the shared weather and grain in Earth coordinates for each eye.
export const TOWER_CLOUD = /* glsl */ `
  const float PI = 3.14159265;
  uniform vec3 uEarthC;
  uniform mat3 uToEcef;
  uniform highp sampler3D uGrain;
  uniform float uGrainN, uPixelAngle;
  #define CLOUD_SHADOWS 0
  ${GRAIN_TURN_GLSL}
  ${CLOUD_COVER_GLSL}
  float towerVisibility(vec3 point) {
    if (uAlt <= LOW_AT) return 1.0;
    vec3 o = cameraPosition - uEarthC;
    vec3 ray = point - cameraPosition;
    float dist = length(ray);
    vec3 d = ray / max(dist, 0.01);
    float t = shellAt(dot(o, d), LOW_AT);
    if (t <= 0.0 || t >= dist) return 1.0;
    vec3 n = normalize(o + d * t), e = uToEcef * n;
    float cosine = abs(dot(n, d));
    float foot = t * uPixelAngle / sqrt(max(cosine, 0.02));
    vec4 w = weatherAt(e, foot);
    if (w.r < 0.01) return 1.0;
    float h = lowOver(lowAt(e * RE, w, foot), foot);
    if (h <= 0.004) return 1.0;
    return 1.0 - lowCover(h) * smoothstep(0.004, 0.03, cosine);
  }
`;

const TOWER_FRAGMENT = (count, fine) => /* glsl */ `
  ${TOWN(count)}
  ${fine ? '' : TOWER_CLOUD}
  varying vec3 vWorld;
  varying vec3 vNormal;
  varying vec3 vFace;
  varying vec2 vPlace;
  flat varying float vSeed;
  varying vec3 vTown;
  varying vec3 vSize;

  // A room behind the glass, by where the eye's ray meets its walls: f along and up the pane, 0 to 1; d the ray, along, up and inward; big: its sides, m.
  // What daylight there is in it, and in lit what its lamps make of it, which no eye's exposure touches: they are added after the print.
  vec3 room(vec2 f, vec3 d, vec3 big, vec2 cell, float lamp, vec3 day, out vec3 lit) {
    vec3 p = vec3(f * big.xy, 0.0), way = vec3(abs(d.x) < 1e-3 ? 1e-3 : d.x, abs(d.y) < 1e-3 ? 1e-3 : d.y, max(d.z, 0.05));
    vec3 far = vec3((step(0.0, way.xy) * big.xy - p.xy) / way.xy, big.z / way.z);
    float t = min(far.x, min(far.y, far.z));
    vec3 h = p + way * t;
    float tint = chance(cell + 3.7), back = step(far.z, min(far.x, far.y)), updown = step(far.y, min(far.x, far.z));
    vec3 wall = mix(vec3(0.55, 0.52, 0.47), vec3(0.42, 0.46, 0.50), tint);
    wall = mix(wall, wall * (0.45 + 0.4 * step(0.35, fract(h.x / big.x * 1.0 + tint)) * step(h.y, 2.2)), back);                  // something stood against the back wall
    vec3 c = mix(wall, way.y > 0.0 ? vec3(0.72) : vec3(0.20, 0.17, 0.15) + 0.12 * tint, updown);
    float strips = updown * step(0.0, way.y) * step(abs(fract(h.z / 2.4) - 0.5), 0.16) * step(abs(h.x / big.x - 0.5), 0.32);     // the lamps in its ceiling
    vec3 warm = mix(vec3(1.0, 0.80, 0.55), vec3(0.88, 0.95, 1.0), step(0.55, tint));
    lit = lamp * warm * (c * (0.55 + 0.45 * exp(-abs(h.y - big.y) / 2.0)) + strips * 2.4);
    return c * day * exp(-h.z / 2.6);
  }

  void main() {
    ${fine ? '' : 'float visible = towerVisibility(vWorld); if (visible < 0.006) discard;'}
    float dist = length(vWorld), mus = dot(uUp, uSun), seed = vSeed;
    vec3 d = vWorld / dist, n = normalize(vNormal), s = inTown(uSun), dl = inTown(d);
    vec3 sun = airSun(0.0, mus), sky = airSky(mus);
    float shade = ${fine ? 'dot(n, uSun) > 0.0 ? inSun(vTown + vFace * 0.05, s) : 0.0' : '1.0'}, over = ${fine ? 'open_(vPlace.y)' : '1.0'};
    float px = dist / uFocal;                                        // m a pixel here, square on
    float slant = max(0.12, abs(dot(d, n)));
    vec3 light = sun * max(dot(n, uSun), 0.0) * shade + sky * (0.55 + 0.45 * n.y) * over + sun * vec3(1.0, 0.93, 0.82) * (0.035 + 0.07 * max(s.z, 0.0)) * step(n.y, 0.5);   // the last thrown back by the walls and the street across
    vec3 back, shine = vec3(0.0);
    if (n.y > 0.5) {                                                 // the roof: gravel, a parapet, and what keeps the building breathing
      vec2 at = vTown.xy - floor(vTown.xy / ${BLOCK.toFixed(1)} + 0.5) * ${BLOCK.toFixed(1)}, edge = vSize.xy - abs(at);
      float rim = min(edge.x, edge.y);
      vec3 c = mix(vec3(0.34, 0.33, 0.31), vec3(0.52, 0.51, 0.49), chance(vec2(seed, 1.0))) * (0.92 + 0.16 * chance(floor(at * 2.0) + seed) * step(px, 0.3));
      vec2 unit = at / 7.0 + seed * 7.0, box = abs(fract(unit) - 0.5);
      float there = step(0.55, chance(floor(unit) + seed)) * step(5.0, rim), on = step(max(box.x, box.y), 0.30);
      vec2 lee = abs(fract(unit + s.xy / max(s.z, 0.25) * 0.16) - 0.5);
      c = mix(c, c * 0.42, there * step(max(lee.x, lee.y), 0.30) * (1.0 - on) * step(0.02, s.z) * shade);
      c = mix(c, vec3(0.60, 0.61, 0.62) * (0.75 + 0.25 * step(0.5, fract(at.x * 1.6))), there * on);
      c = mix(c, vec3(0.62, 0.60, 0.56), step(rim, 0.7));
      c = mix(c, c * 0.62, step(0.7, rim) * step(rim, 1.7));
      back = c * light / 3.14159265;
    } else {
      // four ways of building, by the seed: punched windows in stone; bands of glass; piers of stone with glass between; and a wall all of glass
      float way = floor(fract(seed * 7.13) * 4.0), tone = fract(seed * 13.7);
      vec2 big = vec2(way == 2.0 ? 2.6 : way == 3.0 ? 1.9 : 3.4, way == 3.0 ? 4.1 : 3.7), cell = vPlace / big, w = vec2(px / slant, px) / big;
      vec2 half_ = way == 0.0 ? vec2(0.30, 0.31) : way == 1.0 ? vec2(0.485, 0.27) : way == 2.0 ? vec2(0.33, 0.44) : vec2(0.47, 0.475);
      float foot = step(vPlace.y, 6.0), crown = smoothstep(vSize.z - 2.4, vSize.z - 2.2, vPlace.y), corner = step(vFace.x != 0.0 ? vSize.y - 1.2 : vSize.x - 1.2, abs(vPlace.x));
      float glass = strip(cell.x, half_.x, w.x) * strip(cell.y, half_.y, w.y) * (1.0 - crown) * (1.0 - corner * step(way, 2.5));
      glass = mix(glass, strip(vPlace.x / 5.2, 0.44, px / slant / 5.2) * step(vPlace.y, 4.6) * step(0.4, vPlace.y), foot);
      vec3 stone = way == 3.0 ? mix(vec3(0.10, 0.12, 0.14), vec3(0.30, 0.32, 0.34), tone) : mix(mix(vec3(0.34, 0.29, 0.23), vec3(0.50, 0.47, 0.42), tone), vec3(0.36, 0.20, 0.15), step(0.8, tone) * step(way, 1.5));
      float course = 1.0 - 0.13 * strip(cell.y + 0.5, 0.05, w.y);                                                                    // the joint at each floor
      stone *= course * (0.95 + 0.1 * chance(floor(cell) + seed * 3.0) * step(max(w.x, w.y), 0.5)) * mix(1.0, 1.12, crown);
      back = stone * light / 3.14159265;
      // the glass: what it throws back of the sky, or of the town across the street, and what is behind it
      vec3 r = reflect(d, n), T0;
      float clear = max(dot(-d, n), 0.0), fresnel = 0.05 + 0.95 * pow(1.0 - clear, 5.0), coat = way == 3.0 ? 0.34 : way == 1.0 ? 0.20 : 0.12;
      vec3 tint = way == 3.0 ? mix(vec3(0.72, 0.86, 0.95), vec3(0.90, 0.80, 0.62), step(0.72, tone)) : vec3(0.90, 0.95, 1.0);
      vec3 above = skyLight(normalize(vec3(r.x, max(r.y, 0.02), r.z)), false, min(dot(r, uSun), 0.995), T0);
      vec3 street = (sun * 0.05 * max(s.z, 0.0) + sky * 0.10) * vec3(0.9, 0.88, 0.85) / 3.14159265 * 2.2;
      ${fine ? 'float open_way = r.y > 0.0 ? inSun(vTown + vFace * 0.05, inTown(r)) : 0.0;' : 'float open_way = smoothstep(-0.02, 0.06, r.y);'}
      vec3 mirror = mix(street, above, open_way) * mix(vec3(1.0), tint, 0.8);
      mirror += sun * shade * 40.0 * pow(max(dot(r, uSun), 0.0), 900.0);
      float late = uDark, hash = chance(floor(cell) + seed * 91.0), level_ = chance(vec2(floor(cell.y), seed * 57.0));
      // a window narrower than a pixel is not lit or dark by chance, or a far tower is salt and pepper: it has the share of its floor's that are
      // lit, and a floor lower than a pixel the share of the wall's
      float dim = 0.62 - 0.32 * level_ - 0.12 * late, small = max(w.x, w.y);
      float lamp = mix(step(dim, hash), mix(1.0 - dim, 0.54 + 0.12 * late, smoothstep(0.3, 0.9, w.y)), smoothstep(0.3, 0.9, small));
      vec3 inside, lit;
      ${fine ? `if (max(w.x, w.y) < 0.35) inside = room(fract(cell), vec3(vFace.x != 0.0 ? dl.y * vFace.x : -dl.x * vFace.y, dl.z, -dot(d, n)), vec3(big, 6.5), floor(cell), lamp, sky * 0.35 * over, lit);
      else ` : ''}{ inside = vec3(0.16, 0.15, 0.14) * sky * 0.12; lit = lamp * mix(vec3(1.0, 0.78, 0.52), vec3(0.88, 0.95, 1.0), step(0.6, fract(seed * 13.0))) * 0.42; }
      float through = 1.0 - clamp(fresnel + coat, 0.0, 1.0);
      vec3 pane = mix(mirror, inside, through);
      float mullion = 1.0 - 0.6 * strip(cell.x * 2.0 + 0.5, 0.03, w.x * 2.0) * step(1.0, way);
      back = mix(back, pane * mullion, glass);
      // and what is lit behind it, a little by day and by night the whole of it
      shine = glass * through * mullion * lit * mix(0.30, 0.95, late) * (1.0 + 0.5 * foot) * exp(-dist / 42000.0);
    }
    vec3 c = seen(back, d, dist) + shine;
    gl_FragColor = vec4(c, ${fine ? '1.0' : 'visible'});
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

const STREET_VERTEX = /* glsl */ `
  uniform vec2 uTurn;
  uniform vec4 uTownAt;        // the town's middle, m east and north of the start; how far its streets go
  varying vec3 vWorld;
  varying vec2 vTown;
  const float RE = ${RE.toFixed(1)};
  void main() {
    vTown = position.xy * uTownAt.z;
    vec2 e = uTownAt.xy + vec2(vTown.x * uTurn.x - vTown.y * uTurn.y, vTown.x * uTurn.y + vTown.y * uTurn.x);
    vec4 w = modelMatrix * vec4(e.x, 0.25 - dot(e, e) / (2.0 * RE), -e.y, 1.0);
    vWorld = w.xyz;
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`;

const STREET_FRAGMENT = (count) => /* glsl */ `
  ${TOWN(count)}
  uniform vec4 uTownAt;
  varying vec3 vWorld;
  varying vec2 vTown;
  float edge(float a, float at, float w) { return clamp((a - at) / w + 0.5, 0.0, 1.0); }   // 0 under it, 1 over, a pixel's width between

  // Cars on one side of a street: x along it, y from its middle; which: the street; going: m/s, nought where they are parked. Colour, and in the last how much.
  vec4 cars(vec2 at, float which, float going, float far, float w) {
    float lane = 7.6, along = at.x - going * uTime, n = floor(along / lane), k = chance(vec2(n, which));
    vec2 q = vec2(fract(along / lane) - 0.5, 0.0) * lane;
    float there = step(k, going == 0.0 ? 0.62 : 0.30), long_ = 2.2 + 0.4 * fract(k * 31.0);
    float body = (1.0 - edge(abs(q.x), long_, w)) * (1.0 - edge(abs(at.y), 0.92, w)) * there;
    float top_ = (1.0 - edge(abs(q.x + 0.2), long_ * 0.52, w)) * (1.0 - edge(abs(at.y), 0.72, w));
    vec3 paint = fract(k * 17.0) < 0.35 ? vec3(0.55) : fract(k * 17.0) < 0.6 ? vec3(0.05, 0.05, 0.06) : fract(k * 17.0) < 0.8 ? vec3(0.28, 0.30, 0.33) : fract(k * 17.0) < 0.9 ? vec3(0.30, 0.04, 0.03) : vec3(0.05, 0.10, 0.24);
    return vec4(mix(paint, paint * 0.35 + 0.02, top_ * 0.8), body * far);
  }

  void main() {
    float dist = length(vWorld), mus = dot(uUp, uSun);
    vec3 d = vWorld / dist, s = inTown(uSun);
    float w = dist / uFocal / max(0.06, abs(dot(d, uUp)));          // m a pixel, at its longest
    vec2 at = vTown, block = floor(at / ${BLOCK.toFixed(1)} + 0.5), in_ = at - block * ${BLOCK.toFixed(1)};    // m from the middle of its block
    vec2 far_ = ${(BLOCK / 2).toFixed(1)} - abs(in_);                                                        // and from the middles of the streets round it
    float road = min(far_.x, far_.y), k = chance(block + 5.0), near_ = clamp(1.4 - w / 1.2, 0.0, 1.0);
    // the block's own ground: a paved court, a car park, or grass and trees
    vec3 paved = vec3(0.40, 0.385, 0.36) * (0.94 + 0.1 * chance(floor(at / 1.5)) * near_) * (1.0 - 0.12 * near_ * (1.0 - min(1.0, strip(at.x / 3.0 + 0.5, 0.03, w / 3.0) * 0.0 + 1.0)));
    vec3 tar = vec3(0.115, 0.115, 0.12) * (0.93 + 0.14 * chance(floor(at / 0.7)) * near_), grass = vec3(0.10, 0.135, 0.055) * (0.85 + 0.3 * chance(floor(at / 1.1)) * near_);
    vec3 yard = k < 0.42 ? tar * 1.15 : k < 0.72 ? paved : grass;
    if (k < 0.42) {                                                  // the car park: rows of bays, most of them taken
      vec2 bay = vec2(in_.x / 2.7, in_.y / 17.0);
      float line = strip(bay.x, 0.022, w / 2.7) * step(abs(abs(fract(bay.y) - 0.5) * 17.0 - 5.2), 2.6);
      yard = mix(yard, vec3(0.55), line * 0.8);
      vec2 q = vec2((fract(bay.x + 0.5) - 0.5) * 2.7, abs(abs(fract(bay.y) - 0.5) * 17.0 - 5.2));
      float c = chance(floor(vec2(bay.x + 0.5, bay.y * 2.0 + 0.5)) + block * 7.0), body = (1.0 - edge(abs(q.x), 0.9, w)) * (1.0 - edge(q.y, 2.2, w)) * step(c, 0.66);
      yard = mix(yard, mix(vec3(0.04), vec3(0.62), fract(c * 23.0)) * (1.0 - 0.6 * (1.0 - edge(abs(q.x), 0.7, w)) * (1.0 - edge(q.y, 1.2, w))), body);
    }
    // trees along the kerb, and in the grass: a round crown and its shade
    float trees = 0.0, under = 0.0;
    { vec2 g = k < 0.72 ? vec2(9.5, 9.5) : vec2(8.0, 8.0), c = (floor(in_ / g) + 0.5) * g, kerb = ${(BLOCK / 2).toFixed(1)} - abs(c);
      float kind = k < 0.72 ? step(min(kerb.x, kerb.y), ${(STREET + WALK + 3).toFixed(1)}) * step(${(STREET + 1.2).toFixed(1)}, min(kerb.x, kerb.y)) : step(${(STREET + WALK).toFixed(1)}, min(kerb.x, kerb.y)) * step(chance(c + block), 0.7);
      float r = 2.1 + 1.3 * chance(c + 2.0);
      trees = kind * (1.0 - edge(length(in_ - c), r, max(w, 0.5)));
      under = kind * (1.0 - edge(length(in_ - c + s.xy / max(s.z, 0.2) * 4.0), r, max(w, 0.9))) * (1.0 - trees); }
    vec3 c = yard;
    float walk_ = 1.0 - edge(road, ${(STREET + WALK).toFixed(1)}, w), tarred = 1.0 - edge(road, ${STREET.toFixed(1)}, w);
    c = mix(c, paved * 1.12, walk_);
    c = mix(c, vec3(0.46), (1.0 - edge(abs(road - ${STREET.toFixed(1)}), 0.14, w)) * near_);                   // the kerb
    c = mix(c, tar, tarred);
    // the paint on it: the middle's double line, the lanes', and the bars where one crosses
    bool east_ = far_.y < far_.x;                                    // the street runs east and west here
    float across = east_ ? far_.y : far_.x, along = east_ ? at.x : at.y, toCross = east_ ? far_.x : far_.y, which = east_ ? block.y + (in_.y > 0.0 ? 0.5 : -0.5) + 40.0 : block.x + (in_.x > 0.0 ? 0.5 : -0.5);
    float open_road = edge(toCross, ${(STREET + 4.5).toFixed(1)}, w), side = east_ ? sign(in_.y) : -sign(in_.x);
    float paint = (1.0 - edge(abs(across - 0.22), 0.07, w)) * open_road;
    c = mix(c, vec3(0.62, 0.45, 0.10), paint * tarred * 0.85);
    c = mix(c, vec3(0.60), (1.0 - edge(abs(across - 3.6), 0.07, w)) * step(0.5, fract(along / 9.0)) * open_road * tarred * 0.8);
    float bars = (1.0 - edge(abs(toCross - ${(STREET + 2.2).toFixed(1)}), 1.4, w)) * strip(across / 1.3, 0.24, w / 1.3) * tarred;
    c = mix(c, vec3(0.62), bars * 0.85);
    // what stands and goes on it, each on its own side
    vec4 parked = cars(vec2(along, across - ${(STREET - 1.3).toFixed(1)}), which * 3.0 + side, 0.0, open_road, w), going = cars(vec2(along, across - 1.9), which * 5.0 + side, side * (9.0 + 3.0 * chance(vec2(which, side))), 1.0, w), outer = cars(vec2(along, across - 5.3), which * 7.0 + side, side * (7.5 + 3.0 * chance(vec2(side, which))), 1.0, w);
    c = mix(c, parked.rgb, parked.a * tarred); c = mix(c, going.rgb, going.a * tarred); c = mix(c, outer.rgb, outer.a * tarred);
    c = mix(c, vec3(0.055, 0.085, 0.03) * (0.7 + 0.6 * chance(floor(at * 1.4)) * near_), trees);
    float shade = inSun(vec3(vTown, 0.3), s) * (1.0 - 0.75 * under);
    vec3 light = airSun(0.0, mus) * max(mus, 0.0) * shade + airSky(mus) * open_(0.0) * 1.25;
    // the lamps along it by night, each a pool, and the cars' own
    float pool = exp(-pow(length(vec2((fract(along / 32.0) - 0.5) * 32.0, across - ${(STREET + 0.6).toFixed(1)})) / 8.5, 2.0)) * step(road, ${(STREET + WALK + 4).toFixed(1)});
    // (the pools dim with distance as the lamps' own points do, earth-night.js: undimmed, a downtown 5 km off at dawn was a pale disc)
    vec3 shine = uDark * clamp(1700.0 / dist, 0.035, 1.0) * (c * pool * vec3(1.0, 0.74, 0.44) * 0.95 + (going.a + outer.a) * tarred * (side * (east_ ? 1.0 : -1.0) > 0.0 ? vec3(0.9, 0.9, 0.8) : vec3(0.7, 0.05, 0.03)) * 0.35);
    vec3 col = seen(c * light / 3.14159265, d, dist) + shine;
    float gone = smoothstep(0.80, 1.0, length(vTown) / uTownAt.z + 0.10 * (chance(block + 2.0) - 0.5));
    gl_FragColor = vec4(col, 1.0 - gone);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

/** The downtowns within sight of a start point: their walls, and at a tier that has them their streets. uniforms: the night's own, shared; fine: whether to do it well. */
export function townsAt([lat0, lon0], uniforms, fine) {
  const group = new THREE.Group();
  for (const place of DOWNTOWNS) {
    const all = towers({ ...place, lat0, lon0 });
    if (!all.length) continue;
    const { turn } = all[0], K = 111195, mid = [(place.lon - lon0) * K * Math.cos((lat0 * Math.PI) / 180), (place.lat - lat0) * K], c = Math.cos(turn), s = Math.sin(turn);
    if (Math.hypot(...mid) > 72000) continue;   // the core has none farther than this (skyline.cpp, SIGHT)
    const own = all.map((t) => [(t.x - mid[0]) * c + (t.y - mid[1]) * s, -(t.x - mid[0]) * s + (t.y - mid[1]) * c]);
    const u = { ...uniforms, uTurn: { value: new THREE.Vector2(c, s) }, uTownAt: { value: new THREE.Vector4(mid[0], mid[1], place.wide + 260, 0) },
      uBox: { value: all.map((t, i) => new THREE.Vector4(own[i][0], own[i][1], t.w / 2, t.d / 2)) }, uTop: { value: all.map((t) => t.h) } };
    const box = new THREE.BoxGeometry(1, 1, 1), g = new THREE.InstancedBufferGeometry();
    g.index = box.index;
    g.setAttribute('position', box.attributes.position);
    g.setAttribute('normal', box.attributes.normal);
    g.instanceCount = all.length;
    g.setAttribute('tower', new THREE.InstancedBufferAttribute(Float32Array.from(all.flatMap((t) => [t.w / 2, t.d / 2, t.h, t.seed])), 4));
    g.setAttribute('stand', new THREE.InstancedBufferAttribute(Float32Array.from(all.flatMap((t, i) => [t.x, t.y, own[i][0], own[i][1]])), 4));
    const walls = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: TOWER_VERTEX, fragmentShader: TOWER_FRAGMENT(all.length, fine), uniforms: u }));
    // Keep the normal opaque sort and depth writes for buildings, with
    // the far cloud already in the colour buffer behind them.
    if (!fine) Object.assign(walls.material, {
      blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
    });
    walls.name = `towers ${place.name}`;
    group.add(walls);
    if (fine) {
      const round = new THREE.CircleGeometry(1, 72), streets = new THREE.Mesh(round, new THREE.ShaderMaterial({ vertexShader: STREET_VERTEX, fragmentShader: STREET_FRAGMENT(all.length), uniforms: u, transparent: true, depthWrite: false }));
      streets.name = `streets ${place.name}`;
      streets.renderOrder = -1;
      group.add(streets);
    }
  }
  for (const m of group.children) m.frustumCulled = false;
  return group;
}
