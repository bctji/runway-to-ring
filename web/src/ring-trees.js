// The trees near the eye: every one the plan has planted (ring-land-paint.js) within reach, drawn as a picture that
// faces the eye, taken from the sheet at the eye's own height over it (ring-tree-paint.js) and lit leaf by leaf by
// the Ring's Sun and lamps. Two triangles a tree and one draw for them all: the nearest are all drawn, further off
// ever fewer, and past `far` the woods are the ground shader's crowns alone. Under each that stands by itself, its shadow:
// a soft-edged crown and a trunk laid on the ground the way the Sun throws them, in one more draw. MIT.

import * as THREE from 'three';
import { RF, ROUND } from './ring-land.js';
import { CRAFT_FLOOD, floodUniforms } from './ring-ground.js';
import { RING_LIGHT, RING_OUT } from './ring-light.js';
import { hands } from './hands.js';
import { rng } from './paint.js';
import { COLUMNS, KINDS, REACH } from './ring-tree-paint.js';
import {parcelAt24} from './city-plan.js';
import {CloseTrees24} from './close-trees24.js';
import {siteTrees24} from './site24-plan.js';
import { CELL, CELLS, SPECIES, STRIDE, planted, plant, treesIn } from './ring-wood.js';

const ROWS = 8;
// How far up a kind's lowest leaves hang, in the tree's heights: its masses asked of the kind as its picture asks them (ring-tree-paint.js).
function crownFoot(name) {
  const k = KINDS[name], r = rng(977);
  let low = 1;
  for (let i = 0; i < 240; i++) low = Math.min(low, k.at(r)[1] - k.r[0]);
  return Math.max(0.04, low + 0.03);
}
const f = (x) => { const t = Number(x).toFixed(6).replace(/0+$/, ''); return t.endsWith('.') ? `${t}0` : t; };

const VERTEX = /* glsl */ `
  ${RING_LIGHT}
  ${CRAFT_FLOOD}
  attribute vec3 aFoot;        // its foot, the Ring's frame
  attribute vec3 aTree;        // its height, its kind, a number 0..1 of its own
  uniform float uFar;          // m: how far off trees are drawn
  varying vec2 vUv;
  varying vec3 vPos;
  varying vec3 vRight;
  varying vec3 vTop;
  varying vec3 vFill;
  varying vec4 vAir;
  varying vec3 vShade;         // the Sun's reach, the lamps' on this tree, its own tone
  varying vec2 vAt;            // on the picture, in the tree's own heights: across from the trunk's line, up from the foot
  flat varying vec4 vTree;     // its height, m; its kind; a number of its own; how high over it the eye is, 0 level to 1 overhead
  void main() {
    vec3 up = upAt(aFoot);
    float d = distance(uEye, aFoot), tall = aTree.x * (1.0 - smoothstep(0.86, 1.0, d / (uFar * (0.55 + 0.45 * aTree.z))));
    vec3 mid = aFoot + up * tall * 0.5, v = normalize(uEye - mid);
    float el = asin(clamp(dot(v, up), 0.0, 1.0)) / 1.5707963;   // how high over it the eye is: 0 level, 1 straight above
    float col = clamp(floor(el * ${f(COLUMNS - 1)} + 0.5 + (aTree.z - 0.5) * 0.5), 0.0, ${f(COLUMNS - 1)});
    vec3 right = cross(up, v);
    float l = length(right);
    right = l > 0.02 ? right / l : normalize(cross(up, vec3(0.0, 1.0, 0.0)));
    vec3 top = cross(v, right);
    // turned about the line of sight when seen from above, so that no two crowns lie alike
    float turn = (aTree.z * 6.283) * smoothstep(0.75, 1.0, el), ct = cos(turn), st = sin(turn), flip = fract(aTree.z * 17.0) < 0.5 ? -1.0 : 1.0;
    vec3 x = right * ct + top * st, y = top * ct - right * st;
    vec3 p = mid + (x * position.x * flip * (0.84 + 0.34 * fract(aTree.z * 29.0)) + y * (position.y + 0.09 * (fract(aTree.z * 41.0) - 0.5) * position.x)) * tall * ${f(REACH)} + v * tall * 0.2;
    vUv = vec2((col + position.x * 0.5 + 0.5) / ${f(COLUMNS)}, (aTree.y + position.y * 0.5 + 0.5) / ${f(ROWS)});
    vAt = vec2(position.x, position.y) * ${f(REACH)} + vec2(0.0, 0.5);
    vTree = vec4(tall, aTree.y, aTree.z, el);
    vRight = x * flip;
    vTop = y;
    vPos = p;
    float vis = sunReach(mid, EDGE), sunUp = dot(up, uSun);
    vShade = vec3(vis, dusk(sunUp), 0.8 + 0.4 * fract(aTree.z * 7.3));
    // Sample the crown in the same moving pool as the field. Work at the vertices,
    // with a point fixed to the tree so turning the camera cannot move the light.
    vFill = fillLight(mid, up) + floodFill(aFoot + up * tall * 0.68, up);
    vAir = airLight(mid, vis);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
    if (uNearM.z > 0.0 && distance(aFoot, uNear) < uNearM.z) gl_Position = vec4(0.0, 0.0, 2.0, 1.0);
  }
`;

const FRAGMENT = /* glsl */ `
  uniform sampler2D uTrees;
  uniform sampler2D uLeaves;
  uniform vec3 uEye;
  uniform vec3 uSun;
  uniform vec3 uSunLight;
  uniform vec3 uGlow;
  varying vec2 vUv;
  varying vec3 vPos;
  varying vec3 vRight;
  varying vec3 vTop;
  varying vec3 vFill;
  varying vec4 vAir;
  varying vec3 vShade;
  varying vec2 vAt;
  flat varying vec4 vTree;
  #define WHEN(c) for (int once = 0; once < 1 && (c); once++)   // done once where it holds: a loop no pixel of a group enters costs nothing (earth-ground.js)
  // each kind's trunk as its picture has it (ring-tree-paint.js): its radius and how far up it goes, in the tree's heights; 1 for pale
  // bark; and how far up its lowest leaves hang
  const vec4 TRUNK[${SPECIES.length}] = vec4[${SPECIES.length}](${SPECIES.map((k) => `vec4(${f(KINDS[k].trunk[0])}, ${f(KINDS[k].trunk[1])}, ${KINDS[k].pale ? '1.0' : '0.0'}, ${f(crownFoot(k))})`).join(', ')});
  float hash1(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise1(vec2 p) {
    vec2 i = floor(p), u = fract(p);
    u = u * u * (3.0 - 2.0 * u);
    return mix(mix(hash1(i), hash1(i + vec2(1.0, 0.0)), u.x), mix(hash1(i + vec2(0.0, 1.0)), hash1(i + vec2(1.0, 1.0)), u.x), u.y);
  }
  // Sprays of leaves size metres long, one to a cell of a grid, each turned and shifted its own way: how far inside the nearest
  // one p is, 1 at its middle and under nought outside. One grid shows its lines; two of them, turned to one another, do not.
  float sprays(vec2 p, float size, float seed) {
    vec2 g = p / size + seed, id = floor(g), q = fract(g) - 0.5;
    float turn = hash1(id) * 6.283, c = cos(turn), s = sin(turn);
    q = vec2(c * q.x + s * q.y, c * q.y - s * q.x) + (vec2(hash1(id + 3.1), hash1(id + 7.7)) - 0.5) * 0.3;
    return 1.0 - length(q * vec2(1.15, 1.9)) * 1.55;
  }
  // how far p is from the line a to b, and how far along it, 0 to 1
  vec2 toBough(vec2 p, vec2 a, vec2 b) { vec2 d = b - a; float t = clamp(dot(p - a, d) / dot(d, d), 0.0, 1.0); return vec2(length(p - a - d * t), t); }
  void main() {
    vec4 leaf = texture2D(uTrees, vUv), t = texture2D(uLeaves, vUv);
    vec3 v = normalize(uEye - vPos);
    float dist = distance(uEye, vPos), near = 1.0 - smoothstep(12.0, 30.0, dist), cover = leaf.a, tone = 1.0, thin = 0.0, wood = 0.0, hole = 0.0;
    vec3 bark = vec3(0.0), grainN = vec3(0.0);
    // Within thirty metres a picture of a tree is not enough of one. What is worked out here, on the picture, in metres: sprays of
    // leaves a third of a metre long, each turned its own way, and the leaves in them, which make the crown's edge and its light
    // and dark; a trunk with its girth, round, in furrowed bark; boughs going up into the crown; and, to an eye that comes
    // right in among them, the gaps between the sprays, through which the boughs and the land beyond are seen.
    WHEN(near > 0.0) {
      vec2 m = vAt * vTree.x;
      vec2 w = m + 0.3 * (vec2(noise1(m / 0.8 + vTree.z * 17.0), noise1(m / 0.8 + 40.0 - vTree.z * 23.0)) - 0.5);   // nothing in a crown lies on a grid
      float spray = max(sprays(w, 0.36, vTree.z * 37.0), sprays(vec2(0.8 * w.x + 0.6 * w.y, 0.8 * w.y - 0.6 * w.x), 0.29, vTree.z * 71.0 + 5.0));
      float leaves = 0.0;
      WHEN(dist < 16.0) leaves = max(sprays(w, 0.12, 11.0), sprays(vec2(0.6 * w.x + 0.8 * w.y, 0.6 * w.y - 0.8 * w.x), 0.1, 3.0)) * (1.0 - smoothstep(6.0, 16.0, dist));
      float masses = noise1(m / 1.5 + vTree.z * 91.0) - 0.5;                                    // and the boughs' loads of them, a metre and more across
      float L = 0.62 * spray + 0.38 * leaves + 0.7 * masses;
      cover += near * 0.5 * (L - 0.15) * step(0.02, leaf.a);
      // close to, each leaf has an edge, and between two of them one looks into the crown's own dark
      float close = 1.0 - smoothstep(4.0, 14.0, dist), edged = smoothstep(-0.06, 0.08, leaves);
      tone = mix(1.0, (0.72 + 0.6 * clamp(L, 0.0, 1.0)) * mix(1.0, 0.5 + 0.68 * edged, close), near);
      thin = near * (1.0 - clamp(L + 0.3, 0.0, 1.0));
      hole = step(L - 0.25 * (edged - 0.5) * close, mix(-0.5, 0.42, 1.0 - smoothstep(2.5, 10.0, dist)));
      // the trunk, where the picture has it or has nothing: seen level it is a round post, wider at the foot
      vec4 T = TRUNK[int(vTree.y + 0.5)];
      float level = 1.0 - smoothstep(0.25, 0.5, vTree.w), y = vAt.y, px = max(fwidth(vAt.x), 1e-5);
      float girth = T.x * (1.0 + 0.45 * exp(-y * 22.0)) * max(0.2, 1.0 - 0.75 * y);
      // bare below the crown; in it, behind the leaves, and seen where they part
      // (and where the picture itself has the post before the leaves, which is where it is browner than green; but a tree in blossom is that all over)
      float bare = max(max(max(step(y, T.w), step(leaf.a, 0.3)), hole), step(leaf.g, leaf.r) * step(0.5, abs(vTree.y - ${f(SPECIES.indexOf('blossom'))})));
      float stem = level * clamp((girth - abs(vAt.x)) / px + 0.5, 0.0, 1.0) * step(0.0, y) * step(y, T.y) * bare;
      // boughs: five, leaving the trunk in its upper half and going out and up, thinner as they go; in the crown they are behind the leaves
      float bough = 0.0, across = vAt.x / max(girth, 1e-4);
      WHEN(hole > 0.5 && leaf.a >= 0.5 && level > 0.0) for (int k = 0; k < 5; k++) {
        float h = hash1(vec2(float(k) + 1.0, vTree.z * 53.0)), side = mod(float(k), 2.0) < 0.5 ? -1.0 : 1.0;
        vec2 a = vec2(0.0, T.y * (0.45 + 0.11 * float(k))), b = a + vec2(side * (0.12 + 0.16 * h), 0.1 + 0.2 * fract(h * 7.0));
        vec2 d = toBough(vAt, a, b);
        float wide = T.x * mix(0.45, 0.12, d.y);
        if (d.x < wide && stem < 0.5) { bough = 1.0; across = (d.x / wide) * side; }
      }
      bough *= level * step(0.5, leaf.a) * hole * step(T.x, 0.5) * step(0.001, T.x);
      wood = max(stem, bough);
      WHEN(wood > 0.0) {
        // bark: ridges that run up it, deeper toward the foot; a birch's is pale, with dark eyes across it
        float round_ = asin(clamp(across, -1.0, 1.0)) * girth * vTree.x, pm = px * vTree.x, sharp = 1.0 - smoothstep(0.02, 0.07, pm);   // m round it; m to a pixel
        float ridge = mix(0.5, noise1(vec2(round_ / 0.055 + vTree.z * 9.0, m.y / 0.7)), sharp), fine = mix(0.5, noise1(vec2(round_ / 0.014, m.y / 0.09)), 1.0 - smoothstep(0.005, 0.02, pm));
        vec3 dark = vec3(0.085, 0.062, 0.042) * (0.5 + 0.9 * ridge + 0.3 * (fine - 0.5));
        vec3 pale = vec3(0.42, 0.4, 0.36) * (0.85 + 0.3 * fine) * (1.0 - 0.7 * sharp * step(0.8, noise1(vec2(round_ / 0.16, m.y / 0.03 + vTree.z * 7.0))));
        bark = mix(dark, pale, T.z) * (y < 0.42 ? 1.0 : 0.6);
        grainN = vec3(across + 0.6 * (ridge - 0.5), 0.0, sqrt(max(1.0 - across * across, 0.0)));
      }
    }
    // the cover, sharpened to a pixel's edge whatever the distance, for the multisampled edge to be made from
    float a = clamp((cover - 0.42) / max(fwidth(cover), 1e-3) + 0.5, 0.0, 1.0);
    if (max(a * (1.0 - hole), wood) < 0.5) discard;
    vec3 up = normalize(vec3(-vPos.x, 0.0, -vPos.z));
    vec3 m3 = t.xyz * 2.0 - 1.0, n = normalize(vRight * m3.x + vTop * m3.y + v * m3.z);
    float open_ = t.a, l = dot(n, uSun);
    // leaves let some light through: the side away from the Sun is not black, and glows when the Sun is behind it; the more where they are thin
    float lit = max(l, 0.0) * 0.85 + 0.22 * smoothstep(-0.7, 0.4, l) + (0.3 + 0.9 * thin) * pow(max(dot(-v, uSun), 0.0), 6.0) + 0.12 * thin * smoothstep(-0.2, 0.6, dot(up, uSun));
    vec3 light = uSunLight * lit * vShade.x * (0.35 + 0.65 * open_) + vFill * (0.42 + 0.7 * open_) * (0.75 + 0.35 * dot(n, up)) + uGlow * vShade.y * 0.035 * (1.2 - open_);
    // At dusk the outer leaves catch both the wall lamps and the ship's light.
    light += vFill * (0.12 + 0.20 * (1.0 - abs(dot(n, v)))) * open_ * vShade.y;
    vec3 colour = leaf.rgb * tone * vShade.z * light;
    if (wood >= 0.5) {
      vec3 nb = normalize(vRight * grainN.x + v * grainN.z);
      colour = bark * (uSunLight * max(dot(nb, uSun), 0.0) * vShade.x + vFill * (0.55 + 0.25 * grainN.z) + uGlow * vShade.y * 0.03);
    }
    gl_FragColor = vec4(colour * vAir.a + vAir.rgb, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

// The shadow of a tree standing by itself: its crown, an egg, and its trunk, along the ground away from the Sun; and at its
// foot, by any light, a little dark.
const SHADE_VERTEX = /* glsl */ `
  ${RING_LIGHT}
  attribute vec4 aLone;        // the foot, the Ring's frame; the height, less than nought for a narrow tree
  uniform float uFar;
  varying vec2 vAt;            // m along its shadow from the foot, and across it
  flat varying vec4 vEgg;      // how far along the crown's shadow lies, half its length, half its width; the tree's height
  varying vec2 vKeep;          // what is left of the light under the shadow, and under the foot's own dark
  void main() {
    vec3 foot = aLone.xyz, up = upAt(foot);
    float tall = abs(aLone.w), sunUp = dot(up, uSun), vis = sunUp > 0.03 ? sunReach(foot + up * tall * 0.6, EDGE) : 0.0, d = distance(uEye, foot);
    vec3 away = up * sunUp - uSun;
    float l = max(length(away), 1e-3), long_ = min(l / max(sunUp, 0.05), 3.2);
    away /= l;
    vec3 across = cross(up, away);
    float R = tall * (aLone.w < 0.0 ? 0.17 : 0.4), H = tall * (aLone.w < 0.0 ? 0.42 : 0.33);     // the crown, half as wide and half as tall
    vEgg = vec4(tall * (aLone.w < 0.0 ? 0.55 : 0.62) * long_, sqrt(R * R + H * H * long_ * long_), R, tall);
    vAt = mix(vec2(-0.5 * R, -1.15 * R), vec2(vEgg.x + 1.12 * vEgg.y, 1.15 * R), position.xy);
    vec3 p = foot + away * vAt.x + across * vAt.y;
    p.xz *= (length(foot.xz) - 0.16) / length(p.xz);
    vec3 fill = fillLight(foot, up);
    float f_ = dot(fill, vec3(0.3333)), s_ = dot(uSunLight, vec3(0.3333)) * max(sunUp, 0.0) * vis;
    float seen = (1.0 - smoothstep(0.7, 1.0, d / uFar)) * airLight(foot, vis).a;
    vKeep = vec2(1.0 - 0.9 * s_ / max(s_ + f_, 1e-4) * seen, 1.0 - 0.34 * seen);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }
`;
const SHADE_FRAGMENT = /* glsl */ `
  varying vec2 vAt;
  flat varying vec4 vEgg;
  varying vec2 vKeep;
  float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float noise(vec2 p) { vec2 i = floor(p), u = fract(p); u = u * u * (3.0 - 2.0 * u); return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y); }
  void main() {
    float e = length((vAt - vec2(vEgg.x, 0.0)) / vEgg.yz), foot = length(vec2(dFdx(vAt.y), dFdy(vAt.y)));
    e += 0.34 * (noise(vAt * 3.2 / vEgg.z + vEgg.w * 31.0) - 0.5);                              // leaves at its edge
    float in_ = 1.0 - smoothstep(0.8, 1.0, e);
    in_ *= 0.86 + 0.14 * smoothstep(0.2, 0.5, noise(vAt * 1.7 + vEgg.w * 7.0));                 // and light let through
    float trunk = (1.0 - smoothstep(0.02 * vEgg.w, 0.035 * vEgg.w + foot, abs(vAt.y))) * step(0.0, vAt.x) * step(vAt.x, vEgg.x);
    float keep = mix(1.0, vKeep.x, max(in_, 0.9 * trunk)) * mix(1.0, vKeep.y, exp(-dot(vAt, vAt) / (0.1 * vEgg.z * vEgg.z)));
  #if TIER == 0
    keep = pow(max(keep, 0.0), 0.45);
  #endif
    gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0 - keep);
  }
`;

function sheet(bytes, w, h, srgb, anisotropy) {
  const t = new THREE.DataTexture(bytes, w, h, THREE.RGBAFormat, THREE.UnsignedByteType);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = anisotropy;
  t.needsUpdate = true;
  return t;
}

export function treeSheets(size) {
  const P = hands.get('trees', size);
  return [sheet(P.colour, P.w, P.h, true, 1), sheet(P.facing, P.w, P.h, false, 1)];
}

const FRESH = 14;   // stretches of 64 m planted in one frame at the most: a millisecond or so each

export class Trees {
  // land: ring-open.js's: { trees: the two sheets }; q: the tier's (OPEN_TIERS): trees (how many at once), treeFar,
  // treeShare (of a cell's trees, how many), treeShades (how many shadows)
  constructor(light, land, q, tier) {
    this.q = q;
    this.light24=light;
    this.close=new CloseTrees24(light,land.leaves24);
    this.material = new THREE.ShaderMaterial({
      vertexShader: VERTEX, fragmentShader: FRAGMENT, defines: { TIER: Math.min(tier, 1) }, side: THREE.DoubleSide,
      uniforms: { ...light, ...floodUniforms(light), uFar: { value: q.treeFar }, uTrees: { value: land.trees[0] }, uLeaves: { value: land.trees[1] } },
    });
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    this.foot = new THREE.InstancedBufferAttribute(new Float32Array((q.trees + siteTrees24.length) * 3), 3).setUsage(THREE.DynamicDrawUsage);
    this.tree = new THREE.InstancedBufferAttribute(new Float32Array((q.trees + siteTrees24.length) * 3), 3).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('aFoot', this.foot);
    g.setAttribute('aTree', this.tree);
    g.instanceCount = 0;
    this.mesh = new THREE.Mesh(g, this.material);
    this.mesh.frustumCulled = false;
    this.mesh.name = 'open.trees';
    const flat_ = new THREE.InstancedBufferGeometry();
    flat_.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0], 3));
    flat_.setIndex([0, 1, 2, 0, 2, 3]);
    this.alone = new THREE.InstancedBufferAttribute(new Float32Array((q.treeShades + siteTrees24.length) * 4), 4).setUsage(THREE.DynamicDrawUsage);
    flat_.setAttribute('aLone', this.alone);
    flat_.instanceCount = 0;
    this.shades = new THREE.ShaderMaterial({
      vertexShader: SHADE_VERTEX, fragmentShader: SHADE_FRAGMENT, defines: { TIER: Math.min(tier, 1) }, side: THREE.DoubleSide, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8,
      uniforms: { ...light, uFar: { value: q.treeFar } },
    });
    this.shade = new THREE.Mesh(flat_, this.shades);
    this.shade.frustumCulled = false;
    this.shade.name = 'open.shade.trees';
    this.last = null;
  }

  // the whole Ring's trees (ring-wood.js), for who wants them at once
  get planted() { return plant(); }

  // eye: the Ring's frame, m; ahead: the way it looks (unit, the Ring's frame) and its half-angle's cosine, or null:
  // the cells of trees within reach and in sight, each thinned by its distance, the nearest first until the count is met.
  refresh(eye, ahead = null, cos = -1) {
    const changed=this.close.refresh(eye,this.visitor24);
    const l = this.last;
    if (!changed && l && Math.hypot(eye.x - l.x, eye.y - l.y, eye.z - l.z) < 6 && (!ahead || !l.ahead || ahead.dot(l.ahead) > 0.9993)) return;
    this.last = { x: eye.x, y: eye.y, z: eye.z, ahead: ahead ? ahead.clone() : null };
    const { q } = this, far = q.treeFar, r = Math.hypot(eye.x, eye.z);
    let n = 0, m = 0, fresh = 0;
    if (r > RF - far && Math.abs(eye.y) < 470 + far) {
      const s = ((Math.atan2(eye.x, eye.z) * RF) % ROUND + ROUND) % ROUND, i0 = Math.floor(s / CELL), reach = Math.ceil(far / CELL) + 1;
      for (let k = 0; k <= 2 * reach && n < q.trees; k++) {
        const i = ((i0 + (k % 2 ? 1 : -1) * Math.ceil(k / 2)) % CELLS + CELLS) % CELLS, a = ((i + 0.5) * CELL) / RF;
        const mx = RF * Math.sin(a) - eye.x, mz = RF * Math.cos(a) - eye.z, near = Math.max(0, Math.hypot(mx, mz) - CELL / 2);
        if (near > far) continue;
        // the share of the cell to draw: all of it near, thinner as it goes away
        if (!planted(i) && ++fresh > FRESH) { this.last = null; continue; }   // the rest of them at the next frame
        const { data: D, count, alone } = treesIn(i), to = Math.ceil(count * q.treeShare * Math.min(1, Math.pow(Math.max(0, 1 - near / far), 1.3) * 1.9));
        const limit=near<40&&this.close.active?count:to;
        for (let t = 0; t < limit && n < q.trees; t++) {
          if(t>=to&&!this.close.keep(D[t*STRIDE],D[t*STRIDE+1]))continue;
          const o = t * STRIDE, c = D[o + 1], x0 = D[o] / RF, R = RF - D[o + 2] + 0.25;
          if ((this.visitor24==='homestead'||this.light24.uVisit24?.value.x)&&parcelAt24(D[o], c)?.id==='brookhaven') continue;
          const x = R * Math.sin(x0), z = R * Math.cos(x0), dx = x - eye.x, dy = c - eye.y, dz = z - eye.z, d = Math.hypot(dx, dy, dz);
          if (d > far * (0.55 + 0.45 * D[o + 5])) continue;
          if (ahead && d > 60 && dx * ahead.x + dy * ahead.y + dz * ahead.z < d * cos - 20) continue;
          if(d>70||!this.close.has(D[o],c)){
            this.foot.setXYZ(n,x,c,z);this.tree.setXYZ(n++,D[o+3],D[o+4],D[o+5]);
          }
          const g = alone[t];
          if (g && m < q.treeShades) { this.alone.array[m * 4] = x; this.alone.array[m * 4 + 1] = c; this.alone.array[m * 4 + 2] = z; this.alone.array[m++ * 4 + 3] = g * D[o + 3]; }
        }
      }
    }
    // Reserved capacity keeps every legacy instance. The street and
    // hotel share exactly the same atlas, incidence, fog and shadows.
    this.siteStart24=n;
    for(const p of siteTrees24){
      if(p.zone===this.visitor24||this.light24.uVisit24?.value[p.zone==='homestead'?'x':'y'])continue;
      const a=p.s/RF,radius=RF-p.g+.25,x=radius*Math.sin(a),z=radius*Math.cos(a);
      const d=Math.hypot(x-eye.x,p.c-eye.y,z-eye.z);
      if(d>far*(.55+.45*p.own))continue;
      if(!this.close.has(p.s,p.c)){
        this.foot.setXYZ(n,x,p.c,z);this.tree.setXYZ(n++,p.h,p.kind,p.own);
      }
      if(d<=q.shadeFar)this.alone.setXYZW(m++,x,p.c,z,p.h);
    }
    this.mesh.geometry.instanceCount = n;
    this.mesh.visible = n > 0;
    this.shade.geometry.instanceCount = m;
    this.shade.visible = m > 0;
    this.foot.needsUpdate = this.tree.needsUpdate = this.alone.needsUpdate = true;
  }

  dispose() {
    this.close.dispose();
    this.mesh.geometry.dispose();
    this.shade.geometry.dispose();
    this.material.dispose();
    this.shades.dispose();
  }
}
