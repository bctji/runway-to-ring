// The Range drawn: one square of 32 by 32, set down again and again, larger the further off, its corners raised in the shader to the core's own
// heights (range-land.js); near the eye to the very corners of the net the craft flies into. Two passes, for the depth buffer's sake: what lies
// further than SPLIT ahead goes under the near things, with depths of its own, and the rest among them. MIT.

import * as THREE from 'three';
import { three } from './frames.js';
import { FINE, RANGE, SQUARES, WIDE, choose } from './range-land.js';
import { STREAM, streamOf } from './range-stream.js';
import { RangeLight } from './range-light.js';
import { RangeBuilt } from './range-built.js';
import { RangeCloud } from './range-cloud.js';
import { RangeFalls } from './range-falls.js';
import { MASK_FRAGMENT, MASK_VERTEX, RANGE_FRAGMENT, RANGE_VERTEX, WINDOW } from './range-shade.js';
import { FACE, rockFaceBy } from './range-rock.js';
import { RangeRelief } from './range-relief.js';
import { RangeWood } from './range-wood.js';

export const SEEN = 2;                           // the layer of what only the page's own camera is to draw, and not the reflected sky's six
export const SPLIT = 4000;                       // m ahead of the eye: nearer is drawn among the near things
const SPAN = WINDOW / RANGE.tile;                // pieces of the net to a side of the window kept round the eye
const FADE = [1250, 1750, 5600, 7400];           // m: between the first two the net gives way to the wide net, between the others that to the table
const MOST = 1400;                               // pieces to a pass

// The square: 33 corners a side, and round its edge a skirt that hangs down behind the next piece's.
function square() {
  const n = SQUARES, pos = [], idx = [], at = (i, j) => j * (n + 1) + i;
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) pos.push(i, j, 0);
  // cut from the south-west corner to the north-east, as the core has it
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) idx.push(at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j), at(i + 1, j + 1), at(i, j + 1));
  const rim = [];
  for (let i = 0; i < n; i++) rim.push([i, 0]);
  for (let j = 0; j < n; j++) rim.push([n, j]);
  for (let i = n; i > 0; i--) rim.push([i, n]);
  for (let j = n; j > 0; j--) rim.push([0, j]);
  const from = pos.length / 3;
  for (const [i, j] of rim) pos.push(i, j, 1);
  rim.forEach(([i, j], k) => { const next = (k + 1) % rim.length, [p, q] = rim[next]; idx.push(at(i, j), from + k, from + next, at(i, j), from + next, at(p, q)); });
  return { pos: new Float32Array(pos), idx: new Uint16Array(idx) };
}

const share = (v) => Math.round(127.5 + 127.5 * Math.min(1, Math.max(-1, v)));
const byte = (s) => { const q = Math.sign(s) * Math.sqrt(Math.min(1, Math.abs(s) / 5)); return Math.round(127.5 + 127.5 * q); };   // a slope, by the root, 5 to 1 at the ends

// A net's corners about the eye, kept on the graphics card in a window that goes along with it: each at its place modulo the window's side, so that
// only what comes into it is sent. Beside them the slopes between them, whether they crease or edge, and how far within water each is; or, for the
// wide net, that alone, for the rest of it is told all over the Range (range-relief.js).
class Net {
  constructor(name, apart, tile, slopes = true) {
    this.apart = apart;
    this.leans = slopes;
    this.tile = tile;
    this.made = 0;
    const T = RANGE.tile, of = (data, w, format, type, more) => Object.assign(new THREE.DataTexture(data, w, w, format, type), { generateMipmaps: false, needsUpdate: true, ...more });
    const near = { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, internalFormat: 'RG32F' };
    this.corners = of(new Float32Array(WINDOW * WINDOW * 2), WINDOW, THREE.RGFormat, THREE.FloatType, { name: `orbit.range.${name}`, ...near });
    const each = slopes ? 4 : 1, bytes = slopes ? THREE.RGBAFormat : THREE.RedFormat;
    this.slopes = of(new Uint8Array(WINDOW * WINDOW * each), WINDOW, bytes, THREE.UnsignedByteType, { name: `orbit.range.${name}.slopes`, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, unpackAlignment: 1 });
    this.patch = [of(new Float32Array(T * T * 2), T, THREE.RGFormat, THREE.FloatType, near), of(new Uint8Array(T * T * each), T, bytes, THREE.UnsignedByteType, { unpackAlignment: 1 })];
    this.has = new Int32Array(SPAN * SPAN).fill(-1);   // which piece of the net each place of the window holds
    this.most = (2 * RANGE.half) / apart / T;          // pieces to a side of all there is
    this.wants = [];
    this.at = '';
  }

  fill(renderer, eye, budget) {
    const T = RANGE.tile, wide = T * this.apart, ci = Math.floor((eye[0] + RANGE.half) / wide), cj = Math.floor((eye[1] + RANGE.half) / wide), half = SPAN / 2 - 1, began = performance.now();
    if (this.at !== `${ci},${cj}`) {
      this.at = `${ci},${cj}`;
      this.wants = [];
      for (let j = Math.max(0, cj - half); j <= Math.min(this.most - 1, cj + half); j++) for (let i = Math.max(0, ci - half); i <= Math.min(this.most - 1, ci + half); i++) {
        if (this.has[(j & (SPAN - 1)) * SPAN + (i & (SPAN - 1))] !== j * 1024 + i) this.wants.push([i, j, (i - ci) ** 2 + (j - cj) ** 2]);
      }
      this.wants.sort((a, b) => b[2] - a[2]);   // the nearest last, to be taken off the end
    }
    while (this.wants.length && performance.now() - began < budget) {
      const [i, j] = this.wants.pop(), h = this.tile(i, j), N = RANGE.told, R = N * (T + 1), c = this.patch[0].image.data, f = this.patch[1].image.data;
      for (let q = 0, k = 0; q < T; q++) for (let p = 0; p < T; p++, k++) {
        const o = q * R + p * N, e = h[o + N] - h[o], g = h[o + R] - h[o];
        c[2 * k] = h[o];
        c[2 * k + 1] = h[o + 1];
        if (!this.leans) { f[k] = Math.max(1, Math.min(255, Math.round(h[o + 2]) + 128)); continue; }
        f[4 * k] = byte((e + h[o + R + N] - h[o + R]) / (2 * this.apart));
        f[4 * k + 1] = byte((g + h[o + R + N] - h[o + N]) / (2 * this.apart));
        f[4 * k + 2] = share((e + g - (p > 0 ? h[o] - h[o - N] : e) - (q > 0 ? h[o] - h[o - R] : g)) / (1.25 * this.apart));   // a crease or an edge
        f[4 * k + 3] = Math.max(1, Math.min(255, Math.round(h[o + 2]) + 128));
      }
      const to = new THREE.Vector2((i & (SPAN - 1)) * T, (j & (SPAN - 1)) * T);
      renderer.copyTextureToTexture(this.patch[0], this.corners, null, to);
      renderer.copyTextureToTexture(this.patch[1], this.slopes, null, to);
      this.has[(j & (SPAN - 1)) * SPAN + (i & (SPAN - 1))] = j * 1024 + i;
      this.made++;
    }
  }

  // Whether the window has all the corners of a square, 2^level of its pieces to a side.
  holds(level, i, j) {
    const m = 1 << level;
    for (let q = 0; q <= m; q++) for (let p = 0; p <= m; p++) {
      const a = Math.min(i * m + p, this.most - 1), b = Math.min(j * m + q, this.most - 1);
      if (this.has[(b & (SPAN - 1)) * SPAN + (a & (SPAN - 1))] !== b * 1024 + a) return false;
    }
    return true;
  }

  dispose() { this.corners.dispose(); this.slopes.dispose(); }
}

// The table's slopes, whether each place is a hollow or a rib, by what lies two and five places off, and how far it is within water: for the card, some
// milliseconds of the work between one yield and the next.
function* leansOf(land) {
  const n = RANGE.table, a = land.table, clip = (v) => (v < 0 ? 0 : v >= n ? n - 1 : v), out = new Uint8Array(n * n * 4), per = 1 / (2 * RANGE.cell * RANGE.units);
  for (let j = 0, k = 0; j < n; j++) {
    const up = clip(j + 2) * n, dn = clip(j - 2) * n, up5 = clip(j + 5) * n, dn5 = clip(j - 5) * n;
    for (let i = 0; i < n; i++, k += 4) {
      const c = j * n + i, h = a[c];
      out[k] = byte((a[i < n - 1 ? c + 1 : c] - a[i > 0 ? c - 1 : c]) * per);
      out[k + 1] = byte((a[j < n - 1 ? c + n : c] - a[j > 0 ? c - n : c]) * per);
      out[k + 2] = share(((a[j * n + clip(i + 2)] + a[j * n + clip(i - 2)] + a[up + i] + a[dn + i] - 4 * h) / 110 + (a[j * n + clip(i + 5)] + a[j * n + clip(i - 5)] + a[up5 + i] + a[dn5 + i] - 4 * h) / 380) / RANGE.units);
      out[k + 3] = land.wet[c] + 128;
    }
    if (j % 24 === 23) yield;
  }
  return out;
}

export class RangeView {
  /** What is worked out by the processor once, whatever the tier, a few milliseconds of it between one yield and the next; and the view that comes of it. */
  static* make(land, uniforms, quality) {
    if (!land.slopes) land.slopes = yield* leansOf(land);
    if (!land.face && quality !== 'low') land.face = yield* rockFaceBy(FACE.side);
    yield;
    if (!land.stream) land.stream = streamOf(land.way);
    yield;
    return new RangeView(land, uniforms, quality);
  }

  constructor(land, uniforms, quality) {
    this.land = land;
    this.quality = quality;
    this.tier = {
      low: { side: 1024, near: 0.9, water: 1, wood: 0, relief: 2048, slant: 1 }, medium: { side: 2048, near: 1, water: 2, wood: 1000, relief: 4096, slant: 1 },
      high: { side: 2048, near: 1.8, water: 3, wood: 1500, relief: 4096, slant: 4 }, ultra: { side: 2048, near: 2.6, water: 3, wood: 1800, relief: 4096, slant: 8 },
    }[quality];
    const n = RANGE.table, a = land.table, slopes = land.slopes;
    const table = new THREE.DataTexture(a, n, n, THREE.RedIntegerFormat, THREE.ShortType);
    Object.assign(table, { name: 'orbit.range.table', internalFormat: 'R16I', minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false, unpackAlignment: 2, needsUpdate: true });
    const mapped = new THREE.DataTexture(slopes, n, n, THREE.RGBAFormat, THREE.UnsignedByteType);
    Object.assign(mapped, { name: 'orbit.range.slopes', minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, anisotropy: 1, needsUpdate: true });
    this.nets = [new Net('net', RANGE.net, (i, j) => land.tile(i, j)), new Net('wide', RANGE.wide, (i, j) => land.tileWide(i, j), false)];
    const side = land.face ? FACE.side : 1, face = new THREE.DataTexture(land.face || new Uint8Array([128, 128, 128, 255]), side, side, THREE.RGBAFormat, THREE.UnsignedByteType);
    Object.assign(face, { name: 'orbit.range.face', wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, anisotropy: 1, needsUpdate: true });
    const stream = new THREE.DataTexture(land.stream, STREAM.side, STREAM.side, THREE.RGBAFormat, THREE.UnsignedByteType);
    Object.assign(stream, { name: 'orbit.range.stream', minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false, needsUpdate: true });
    this.textures = { table, mapped, face, stream };
    this.light = new RangeLight(table, this.tier.side);
    this.relief = new RangeRelief(table, mapped, uniforms, this.tier.relief, this.tier.slant, RangeBuilt.kept(land));
    this.shared = {
      ...uniforms, uTable: { value: table }, uSlopes: { value: mapped }, uWindow: { value: this.nets[0].corners }, uFine: { value: this.nets[0].slopes }, uWider: { value: this.nets[1].corners }, uFiner: { value: this.nets[1].slopes },
      uEyeAt: { value: new THREE.Vector2() }, uEyeOff: { value: new THREE.Vector2() }, uEyeH: { value: 0 }, uAxes: { value: new THREE.Matrix3() },
      uNear: { value: 2 }, uFade: { value: new THREE.Vector4(...FADE) }, uClock: { value: 0 }, uFace: { value: face }, uStream: { value: stream }, uLane: { value: new THREE.Vector4(-4037.3, 8999.4, -0.6496, -0.7603) }, uMist: { value: new THREE.Vector3(4.2e-5, 300, 260) },
      uCraftAt: { value: new THREE.Vector3() }, uCraftAxes: { value: new THREE.Matrix3() }, uPlan: { value: null }, uCraftOn: { value: 0 }, ...this.light.reads, ...this.relief.reads,
    };
    this.far = new THREE.Scene();
    // three lists of pieces: the far ones, the near, and those that reach over the line between the two; and each three times, for a piece with no water in it
    // is drawn by a shader that knows nothing of water, and one that is all water by one that knows of nothing else
    [this.under, this.close, this.over] = ['far', 'near', 'between'].map((name, k) => {
      const cut = k === 2 ? 1 : 0, [dry, wet, sea] = [['', 0, 1], ['.wet', this.tier.water, 1], ['.water', this.tier.water, 0]].map(([more, water, land_]) => this.piece(`orbit.range.${name}${more}`, cut, 0, water, land_));
      dry.add(wet, sea);
      dry.userData.also = [wet, sea];
      return dry;
    });
    this.close.add(this.over);
    // what they will hide is not worked out: the globe behind all of it, and the far part behind the near
    this.mask = this.piece('orbit.range.mask', 0, 1e9);
    this.mask.layers.set(SEEN);
    this.screen = this.piece('orbit.range.screen', 0, SPLIT);
    this.far.add(this.under, this.screen);
    this.wood = this.tier.wood ? new RangeWood(this.shared, this.tier.wood) : null;
    if (this.wood) this.close.add(this.wood.group);
    this.falls = new RangeFalls(this.shared, land);
    this.close.add(this.falls.group[0]);
    this.far.add(this.falls.group[1]);
    this.built = new RangeBuilt(this.shared, land, [[0, SPLIT], [SPLIT * 0.97, 1e9]]);
    this.close.add(this.built.group[0]);
    this.far.add(this.built.group[1]);
    this.cloud = new RangeCloud(this.shared, land, [[0, SPLIT], [SPLIT * 0.97, 1e9]]);
    this.close.add(this.cloud.group[0]);
    this.far.add(this.cloud.group[1]);
    this.near = this.tier.near;
    this.frustum = new THREE.Frustum();
    this.tmp = { m: new THREE.Matrix4(), s: new THREE.Sphere() };
    this.count = { pieces: 0, triangles: 0, made: 0 };
  }

  // The passes it draws of its own, into maps: the light's and the relief's (features.js, asides).
  asides() { return [...this.light.asides(), ...this.relief.asides()]; }

  piece(name, cut, mask = 0, water = 0, dry = 1) {   // cut: 1 where it is to end at SPLIT; mask: for the depth buffer alone, to so many m ahead
    const { pos, idx } = this.shape || (this.shape = square()), g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    const node = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4), 4);
    node.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('node', node);
    g.instanceCount = 0;
    const m = mask ? new THREE.ShaderMaterial({ vertexShader: MASK_VERTEX, fragmentShader: MASK_FRAGMENT, uniforms: { ...this.shared, uCut: { value: new THREE.Vector2(0, mask) } }, colorWrite: false }) : new THREE.ShaderMaterial({
      vertexShader: RANGE_VERTEX, fragmentShader: RANGE_FRAGMENT, uniforms: { ...this.shared, uCut: { value: new THREE.Vector2(0, SPLIT) } }, side: THREE.FrontSide, defines: { WATER: water, DRY: dry, FINE: this.tier.water - 1, NEAR: name.includes('far') ? 0 : 1, CUT: cut },
      transparent: true, depthWrite: true, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    });
    const mesh = new THREE.Mesh(g, m);
    Object.assign(mesh, { name, frustumCulled: false, renderOrder: mask ? -50 : -5 });
    return mesh;
  }

  // The corners about the eye, sent to the graphics card for no more than so many milliseconds, the near net's first.
  fill(renderer, eye, budget) {
    const began = performance.now(), left = () => budget - (performance.now() - began);
    this.nets[0].fill(renderer, eye, this.count.made ? budget * 0.7 : budget * 0.5);
    this.nets[1].fill(renderer, eye, Math.max(0.4, left()));
    this.count.made = this.nets[0].made + this.nets[1].made;
  }
  // Whether a piece of a level has the corners it wants at hand.
  holds(level, i, j) { return level >= WIDE || this.nets[level < FINE ? 0 : 1].holds(level < FINE ? level : level - 2, i, j); }

  // Each frame, once the eye is placed: eye on the map; map: mapFrom's; camera, whose place is the origin.
  update(eye, map, camera) {
    const u = this.shared, whole = [0, 1].map((k) => Math.floor(eye[k] / RANGE.net) * RANGE.net);
    u.uEyeAt.value.set(...whole);
    u.uEyeOff.value.set(eye[0] - whole[0], eye[1] - whole[1]);
    u.uEyeH.value = eye[2];
    u.uNear.value = this.near;
    const [e, n, up] = [map.E, map.N, map.U].map(three);
    u.uAxes.value.set(e[0], n[0], up[0], e[1], n[1], up[1], e[2], n[2], up[2]);
    this.eye = eye;
    const P = camera.projectionMatrix;
    camera.updateMatrixWorld();
    this.frustum.setFromProjectionMatrix(this.tmp.m.multiplyMatrices(P, camera.matrixWorldInverse));
    const s = this.tmp.s, planes = this.frustum.planes;
    const ball = (x, y, size, low, high) => {   // round a square and all that stands on it, from the eye
      const cx = x + size / 2 - eye[0], cy = y + size / 2 - eye[1], ch = (low + high) / 2 - eye[2] - (cx * (cx + 2 * eye[0]) + cy * (cy + 2 * eye[1])) / 12742000;
      s.center.set(e[0] * cx + n[0] * cy + up[0] * ch, e[1] * cx + n[1] * cy + up[1] * ch, e[2] * cx + n[2] * cy + up[2] * ch);
      s.radius = Math.hypot(size * 0.7072, (high - low) / 2) * 1.01;
    };
    const seen = (x, y, size, low, high) => {
      ball(x, y, size, low, high);
      for (let k = 0; k < 4; k++) if (planes[k].distanceToPoint(s.center) < -s.radius) return false;   // the four sides; how near and how far is the two passes' business
      return true;
    };
    const all = [], ahead = this.tmp.ahead || (this.tmp.ahead = new THREE.Vector3());
    camera.getWorldDirection(ahead);
    choose(this.land, eye, this.near, (level, i, j) => this.holds(level, 2 * i, 2 * j) && this.holds(level, 2 * i + 1, 2 * j) && this.holds(level, 2 * i, 2 * j + 1) && this.holds(level, 2 * i + 1, 2 * j + 1), seen, (x, y, level, off, low, high) => {
      const size = SQUARES * RANGE.net * 2 ** level;
      ball(x, y, size, low, high);
      all.push([off, x, y, level, ahead.dot(s.center), s.radius]);
    });
    all.sort((p, q) => p[0] - q[0]);   // the nearest first, so that what they hide costs nothing
    const lists = [this.under, this.close, this.over, ...[0, 1].flatMap((k) => [this.under, this.close, this.over].map((m) => m.userData.also[k])), this.mask, this.screen].map((m) => ({ mesh: m, array: m.geometry.attributes.node.array, n: 0 }));
    const put = (l, [, x, y, level]) => { if (l.n < MOST) { l.array[4 * l.n] = x; l.array[4 * l.n + 1] = y; l.array[4 * l.n + 2] = RANGE.net * 2 ** level; l.array[4 * l.n + 3] = level; l.n++; } };
    for (const p of all) {
      const depth = p[4], r = p[5];   // how far ahead its middle is, and how far it reaches about that
      const wet = [0, 3, 3, 6][this.land.watered(p[1], p[2], p[3])];
      if (depth + r > SPLIT * 0.95) put(lists[wet], p);
      if (depth - r < SPLIT) { put(lists[wet + (depth + r < SPLIT ? 1 : 2)], p); put(lists[10], p); }
      put(lists[9], p);
    }
    for (const { mesh, n: k } of lists) {
      mesh.geometry.instanceCount = k;
      const node = mesh.geometry.attributes.node;
      node.clearUpdateRanges();
      node.addUpdateRange(0, Math.max(1, k) * 4);
      node.needsUpdate = true;
    }
    const na = lists[0].n + lists[3].n + lists[6].n, nb = lists[10].n;
    if (this.wood) this.wood.update(eye, this.land, seen);
    this.falls.update(eye);
    this.built.update(eye, whole, this.shared.uClock.value);
    this.cloud.update(eye);
    this.count.trees = this.wood ? Math.round(this.wood.count) : 0;
    this.count.pieces = na + nb;
    this.count.triangles = (na + nb) * this.shape.idx.length / 3;
  }

  bytes() { return RANGE.table ** 2 * (2 + 4 * 4 / 3) + WINDOW ** 2 * 21 + this.light.bytes() + this.relief.bytes(); }

  dispose() {
    for (const m of [this.over, this.under, this.close, this.mask, this.screen].flatMap((m) => [m, ...(m.userData.also || [])])) { m.parent?.remove(m); m.geometry.dispose(); m.material.dispose(); }
    for (const t of Object.values(this.textures)) t.dispose();
    this.light.dispose();
    this.relief.dispose();
    this.wood?.dispose();
    this.falls.dispose();
    this.built.dispose();
    this.cloud.dispose();
    for (const n of this.nets) n.dispose();
  }
}

