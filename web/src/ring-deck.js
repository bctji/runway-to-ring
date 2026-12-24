// The open Ring's flight deck: 1,500 m of floor from wall to wall, between the gate towers, and what is painted on it.
// It is laid out for the eye that comes in over the Long Water at 60 m: a threshold of bars, a pale lane down the middle
// between two edges, arrows that point the way, a wide target round each pad with its number beside it as tall as a house,
// and curved yellow ways from each pad to the hangars. Under the paint, plates of dark metal, stained and swept by the jets
// and the tyres; at the sides aprons before the hangar doors, lit by whichever of them stand open. All of it is the
// shader's; what stands on the aprons is ring-yard.js's, and the pads themselves and their lights are deck-view.js's. MIT.

import * as THREE from 'three';
import { DECK_S0, DECK_S1, RF } from './ring-land.js';
import { AT_CORNERS, HALF, RING_LIGHT, RING_OUT } from './ring-light.js';
import { DECK } from './ring-plan.js';
import { CRAFT_REACH } from './ring-ground.js';
import { DRAWN } from './ring-walls.js';

const f = (x) => { const t = Number(x).toFixed(6).replace(/0+$/, ''); return t.endsWith('.') ? `${t}0` : t; };

// The way the craft comes in is antispinward: s, m from the deck's middle, falls from +750 to the pads.
export const LANE = 60;                    // m: half the width of the landing lane
export const APRON = 402;                  // m from the Ring's plane: where the aprons before the hangars begin

const VERTEX = /* glsl */ `
  #if TIER == 0
  ${AT_CORNERS}
  ${RING_LIGHT}
  #endif
  attribute vec2 aAt;          // m from the deck's middle along the band, m across it
  varying vec3 vPos;
  varying vec2 vAt;
  void main() {
    vPos = position;
    vAt = aAt;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  #if TIER == 0
    vHaze = airLight(position, wallReach(position, ${f(HALF)}));
    vFill = fillLight(position, upAt(position));
  #endif
  }
`;

const FRAGMENT = /* glsl */ `
  ${AT_CORNERS}
  ${RING_LIGHT}
  ${DRAWN}
  ${CRAFT_REACH}
  varying vec3 vPos;
  varying vec2 vAt;
  const float PADS = ${f(DECK.pads)};
  const float GAP = ${f(DECK.padSpacing)};
  const float LANE = ${f(LANE)};
  const float APRON = ${f(APRON)};
  float ring(float r, float at, float w, float px) { return edge(abs(r - at) - w, px); }
  void main() {
    float s = vAt.x, c = vAt.y, ac = abs(c);
    float px = max(length(vec2(dFdx(s), dFdy(s))), 1e-3), py = max(length(vec2(dFdx(c), dFdy(c))), 1e-3), p1 = max(px, py), least = min(px, py);
    vec3 up = upAt(vPos), v = normalize(uEye - vPos), n = up;
    float vis = sunReach(vPos, HALF), sunUp = dot(up, uSun), night = dusk(sunUp);
    if (vis > 0.0) vis *= craftReach(vPos);

    // the plates: 20 m square, each a shade of its own, their joints; near to, panels 2.5 m square with a fastener at each corner
    vec2 plate = floor(vec2(s, c) / 20.0);
    float tone = hash12(plate + 3.0), fine = 1.0 - smoothstep(0.05, 0.3, p1), mid = 1.0 - smoothstep(3.0, 14.0, p1);
  #if TIER == 0
    float stain = 0.5, worn = vnoise(vec2(s * 0.012, c * 0.02)), grit = 0.5;
  #else
    float stain = vnoise(vec2(s * 0.006, c * 0.009) + 4.0), worn = vnoise(vec2(s * 0.04, c * 0.07)), grit = 0.5;
    grit = mix(0.5, vnoise(vec2(s * 0.9, c * 1.6)), 1.0 - smoothstep(0.5, 2.0, p1));
  #endif
    vec3 albedo = vec3(0.034, 0.036, 0.0395) * (0.8 + 0.28 * stain + 0.14 * worn + 0.24 * (grit - 0.5)) * (1.0 + 0.22 * mid * (tone - 0.5));
    float joint = max(share(s, 20.0, 0.0, 0.008, px), share(c, 20.0, 0.0, 0.008, py));
    albedo *= 1.0 - 0.55 * joint;
    if (fine > 0.0) {
      vec2 t = vec2(cell(s, 2.5), cell(c, 2.5));
      albedo *= 1.0 - fine * (0.3 * max(share(s, 2.5, 0.0, 0.014, px), share(c, 2.5, 0.0, 0.014, py)) + 0.4 * edge(length(abs(t) - 1.1) - 0.045, p1));
      albedo *= 1.0 + 0.5 * fine * (vnoise(vec2(s, c) * 7.0) - 0.5);
    }

    // the lane, a shade paler, and where wheels have come down on it and jets have swept it: rubber in long streaks, short of
    // each pad; round each pad scorched, blown out antispinward
    float lane = edge(ac - LANE, py);
    albedo *= 1.0 + 0.35 * lane;
    float k = clamp(floor(s / GAP + 0.5), -1.0, 1.0), ds = s - k * GAP, r = length(vec2(ds, c));
    float streak = 0.0;
  #if TIER > 0
    streak = vnoise(vec2(s * 0.012 + k * 9.0, c * 0.9)) * vnoise(vec2(s * 0.004, c * 0.33 + 7.0));
    streak *= exp(-c * c / 420.0) * smoothstep(30.0, 60.0, ds) * (1.0 - smoothstep(120.0, 230.0, ds));
  #endif
    albedo *= 1.0 - 0.75 * smoothstep(0.12, 0.45, streak);
    vec2 q = vec2(ds + 10.0, c) * vec2(ds < -10.0 ? 0.42 : 1.0, 1.0);
    float burn = exp(-dot(q, q) / 1300.0);
  #if TIER > 0
    burn *= 0.55 + 0.75 * vnoise(vec2(atan(c, abs(ds) + 1.0) * 14.0 + k * 5.0, r * 0.03));
  #endif
    albedo = mix(albedo, vec3(0.012, 0.011, 0.0105), clamp(burn, 0.0, 0.85));

    // white: the lane's edges, the threshold's bars, the arrows before each pad, the target round it and its number
    float white = ring(ac, LANE, 0.6, least) * edge(abs(s) - 722.0, px);
    white = max(white, edge(abs(s - 706.0) - 18.0, px) * share(c, 9.0, 0.22, 0.78, py) * edge(ac - LANE + 4.0, py));
    white = max(white, edge(abs(s - 676.0) - 0.9, px) * edge(ac - LANE, py));
    float a1 = mod(s - 58.0 + ac * 0.9, 26.0) - 13.0;
    white = max(white, edge(abs(a1) - 1.5, px + py) * edge(ac - 13.0, py) * edge(3.0 - ac, py) * edge(abs(ds - 122.0) - 58.0, px) * edge(abs(s) - 640.0, px) * 0.9);
    float turn = atan(c, ds);
    white = max(white, ring(r, 52.0, 0.9, least * 1.3) * (1.0 - share(turn, 1.5707963, 0.0, 0.09, px / 52.0)) * step(abs(k), 1.5));
    white = max(white, edge(abs(r - 60.0) - 5.0, least) * share(turn + 0.012, 0.5235988, 0.0, 0.046, max(px, py) / 60.0));
    vec2 fig = vec2(0.5 - (ac - 88.0) * sign(c) / 20.0, 0.5 - ds / 54.0);                              // read by whoever comes in, with the pads ahead
    white = max(white, figure(fig, k + 2.0) * edge(p1 - 9.0, 6.0));
    // yellow: the ways from each pad to the hangars, turning into the lane that runs along the doors; the edge of the aprons
    float bend = 70.0, yw = 0.32, yellow = 0.0;
    float way1 = ac < APRON - bend ? abs(ds) : abs(length(vec2(abs(ds) - bend, ac - APRON + bend)) - bend);
    if (ac < APRON - bend || abs(ds) < bend) yellow = edge(way1 - yw, least) * step(56.0, ac) * step(ac, APRON);
    yellow = max(yellow, edge(abs(ac - APRON) - yw, py) * edge(abs(s) - 716.0, px));
    // before the hangars: paler, in bays, each numbered as its door is
    float bay = ${f(DECK.arc / 14)}, apron = edge(APRON + 6.0 - ac, py + 0.5), id = floor((s + ${f(DECK.arc / 2)}) / bay), bx = s + ${f(DECK.arc / 2)} - (id + 0.5) * bay, side_ = c > 0.0 ? 1.0 : -1.0;
    albedo = mix(albedo, vec3(0.115, 0.115, 0.113) * (0.72 + 0.4 * stain + 0.24 * worn) * (1.0 - 0.45 * joint), apron * 0.85);
    white = max(white, apron * edge(${f(DECK.arc / 28)} - abs(bx) - 0.4, px) * edge(ac - 496.0, py));
    float box = max(abs(bx) - 26.0, abs(ac - 448.0) - 30.0);
    white = max(white, ring(box, 0.0, 0.28, least) * step(0.45, fract((bx + ac) / 5.0)) * apron * edge(p1 - 1.5, 1.0) * 0.8);
    // the lane lights' own line: a band of hatching at each gate, keep out
    float keep = edge(736.0 - abs(s), px) * edge(LANE + 8.0 - ac, py);
    yellow = max(yellow, keep * share(s + ac, 9.0, 0.0, 0.42, p1) * 0.8);
    float rub = 0.62 + 0.38 * smoothstep(0.25, 0.6, mix(0.6, vnoise(vec2(s * 0.5, c * 0.9)), 1.0 - smoothstep(0.4, 2.5, p1)));   // worn paint
    albedo = mix(albedo, vec3(0.62, 0.62, 0.6), white * 0.9 * rub * (1.0 - 0.5 * burn));
    albedo = mix(albedo, vec3(0.6, 0.41, 0.05), yellow * 0.85 * rub);

    // light: the Sun, the valley's, and by night what comes out of the open hangars and down from the aprons' masts
    vec3 light = uSunLight * max(sunUp, 0.0) * vis + FILL(vPos, n);
    float ajar = hangarOpen(id, side_), out_ = ${f(HALF)} - ac;
    if (ajar > 0.5) {
      float half_ = ajar + 0.32 * out_, spill = edge(abs(bx) - half_, 5.0 + 0.4 * out_) * exp(-out_ / 48.0);
      light += vec3(1.0, 0.98, 0.94) * spill * mix(0.35, 1.15, night) * (ajar > 20.0 ? 1.0 : 0.6);
    }
    vec2 mast = vec2(abs(bx) - ${f(DECK.arc / 28)}, ac - 446.0);
    light += vec3(1.0, 0.94, 0.82) * night * 0.55 * 900.0 / (900.0 + dot(mast, mast) * 1.6) * (1.0 - smoothstep(1.0, 120.0, length(mast)));
    vec3 colour = albedo * light;
    // small lights let into the plates: along the lane's edges, across the threshold, along the ways
    float dot_ = 0.0, wide = max(0.5, 0.8 * least);
    vec2 g1 = vec2(cell(s, 24.0), ac - LANE - 1.6), g2 = vec2(s - 727.0, cell(c, 9.0)), g3 = vec2(ds, cell(ac, 20.0));
    vec3 lamps = vec3(1.0, 0.93, 0.8) * edge(length(g1) - wide, least) * edge(abs(s) - 722.0, px);
    lamps += vec3(0.25, 1.0, 0.45) * edge(length(g2) - wide, least) * edge(ac - LANE, py);
    lamps += vec3(0.35, 0.55, 1.0) * edge(length(g3) - 0.8 * wide, least) * step(66.0, ac) * step(ac, APRON - bend);
    colour += lamps * mix(0.6, 5.0, night) * clamp(0.5 / least, 0.12, 1.0);

    // the plating has a sheen: the walls' lights and the Sun lie along it when it is seen low, blurred by its wear
    vec3 rf = reflect(-v, n);
    float cs = max(dot(v, n), 0.0), fres = 0.02 + 0.34 * graze(cs), rough = (0.62 + 0.3 * worn + 0.2 * mid * (tone - 0.5)) * (1.0 - 0.6 * max(white, yellow));
    float tw = (HALF * sign(rf.y) - vPos.y) / (abs(rf.y) > 1e-4 ? rf.y : 1e-4);
    vec3 w = vPos + tw * rf;
    float wr = length(w.xz), wh = RF - wr;
    if (fres * rough > 0.02 && tw > 0.0 && wh > 0.0 && wh < 420.0) {
      vec3 wall = vec3(0.36) * (uSunLight * max(-sign(rf.y) * uSun.y, 0.0) * wallReach(w, HALF, 20.0) + FILL(w, vec3(0.0, -sign(rf.y), 0.0)));
      wall += uGlow * 0.8 * wallGlow(atan(w.x, w.z) * RF, wh, sign(rf.y), 2.0) * dusk(dot(upAt(w), uSun));
      colour += fres * rough * smoothstep(0.0, 60.0, wh) * (1.0 - smoothstep(330.0, 420.0, wh)) * wall;
    }
    colour += uSunLight * vis * (0.02 + fres) * rough * 2.2 * pow(max(dot(rf, uSun), 0.0), 40.0);
    ${RING_OUT}
  }
`;

const ACROSS = [-HALF, -390, -250, -90, 90, 250, 390, HALF];   // m: where it is cut, for the light worked out at the corners (low)
const P = (s, y, h) => { const a = s / RF, r = RF - h; return [r * Math.sin(a), y, r * Math.cos(a)]; };

export function deckMesh(light, craft, around, tier) {
  const n = Math.max(24, Math.round(around / 4)), pos = [], at = [], idx = [], mid = (DECK_S0 + DECK_S1) / 2;
  const quad = (pts, ats) => { const o = pos.length / 3; for (const p of pts) pos.push(...p); for (const a of ats) at.push(...a); idx.push(o, o + 1, o + 2, o, o + 2, o + 3); };
  for (let i = 0; i < n; i++) {
    const a = DECK_S0 + ((DECK_S1 - DECK_S0) * i) / n, b = DECK_S0 + ((DECK_S1 - DECK_S0) * (i + 1)) / n;
    for (let k = 0; k < ACROSS.length - 1; k++) { const y0 = ACROSS[k], y1 = ACROSS[k + 1]; quad([P(a, y0, 0), P(b, y0, 0), P(b, y1, 0), P(a, y1, 0)], [[a - mid, y0], [b - mid, y0], [b - mid, y1], [a - mid, y1]]); }
  }
  for (const [s, g] of [[DECK_S0, -1], [DECK_S1, 1]]) {   // its ends: the deck's edge, down to the water
    quad([P(s, -HALF, 0), P(s, HALF, 0), P(s, HALF, -4), P(s, -HALF, -4)], [[g * 750, -HALF], [g * 750, HALF], [g * 754, HALF], [g * 754, -HALF]]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aAt', new THREE.Float32BufferAttribute(at, 2));
  g.setIndex(idx);
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, defines: { TIER: tier }, side: THREE.DoubleSide, uniforms: { ...light, ...craft } }));
  mesh.frustumCulled = false;
  mesh.name = 'open.deck';
  return mesh;
}
