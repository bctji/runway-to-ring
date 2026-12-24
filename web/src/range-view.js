// The Range drawn: one square of 32 by 32, set down again and again, larger the further off, its corners raised in the shader to the core's own
// heights (range-land.js); near the eye to the very corners of the net the craft flies into. Two passes, for the depth buffer's sake: what lies
// further than SPLIT ahead goes under the near things, with depths of its own, and the rest among them. MIT.

import * as THREE from 'three';
import { three } from './frames.js';
import { RANGE, SQUARES, choose } from './range-land.js';
import { RangeLight } from './range-light.js';
import { RANGE_FRAGMENT, RANGE_VERTEX, WINDOW } from './range-shade.js';

export const SPLIT = 4000;                       // m ahead of the eye: nearer is drawn among the near things
const SPAN = WINDOW / RANGE.tile;                // pieces of the net to a side of the window kept round the eye
const FADE = [1250, 1750];                       // m: between these what is finer than the table goes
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

export class RangeView {
  constructor(land, uniforms, quality) {
    this.land = land;
    this.tier = { low: { side: 1024, near: 1.4, water: 0 }, medium: { side: 2048, near: 2, water: 1 }, high: { side: 2048, near: 2.6, water: 1 }, ultra: { side: 2048, near: 3.2, water: 1 } }[quality] || { side: 2048, near: 2, water: 1 };
    const n = RANGE.table, a = land.table, clip = (v) => (v < 0 ? 0 : v >= n ? n - 1 : v), slopes = new Uint8Array(n * n * 4), per = 1 / (2 * RANGE.cell * RANGE.units);
    for (let j = 0, k = 0; j < n; j++) for (let i = 0; i < n; i++, k += 4) {
      const c = j * n + i;
      slopes[k] = byte((a[i < n - 1 ? c + 1 : c] - a[i > 0 ? c - 1 : c]) * per);
      slopes[k + 1] = byte((a[j < n - 1 ? c + n : c] - a[j > 0 ? c - n : c]) * per);
      // a hollow or a rib, by what lies two and five places off
      const up = clip(j + 2) * n, dn = clip(j - 2) * n, up5 = clip(j + 5) * n, dn5 = clip(j - 5) * n, h = a[c];
      slopes[k + 2] = share(((a[j * n + clip(i + 2)] + a[j * n + clip(i - 2)] + a[up + i] + a[dn + i] - 4 * h) / 110 + (a[j * n + clip(i + 5)] + a[j * n + clip(i - 5)] + a[up5 + i] + a[dn5 + i] - 4 * h) / 380) / RANGE.units);
      slopes[k + 3] = land.wet[c] + 128;
    }
    const table = new THREE.DataTexture(a, n, n, THREE.RedIntegerFormat, THREE.ShortType);
    Object.assign(table, { name: 'orbit.range.table', internalFormat: 'R16I', minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false, unpackAlignment: 2, needsUpdate: true });
    const mapped = new THREE.DataTexture(slopes, n, n, THREE.RGBAFormat, THREE.UnsignedByteType);
    Object.assign(mapped, { name: 'orbit.range.slopes', minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, anisotropy: 4, needsUpdate: true });
    // the window about the eye: the net's corners, and the slopes between them, each at its place modulo the window's side
    const corners = new THREE.DataTexture(new Float32Array(WINDOW * WINDOW * 2), WINDOW, WINDOW, THREE.RGFormat, THREE.FloatType);
    Object.assign(corners, { name: 'orbit.range.corners', internalFormat: 'RG32F', minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false, needsUpdate: true });
    const fine = new THREE.DataTexture(new Uint8Array(WINDOW * WINDOW * 4), WINDOW, WINDOW, THREE.RGBAFormat, THREE.UnsignedByteType);
    Object.assign(fine, { name: 'orbit.range.fine', minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, generateMipmaps: false, needsUpdate: true });
    this.textures = { table, mapped, corners, fine };
    this.light = new RangeLight(table, this.tier.side);
    this.patch = {
      corners: Object.assign(new THREE.DataTexture(new Float32Array(RANGE.tile ** 2 * 2), RANGE.tile, RANGE.tile, THREE.RGFormat, THREE.FloatType), { internalFormat: 'RG32F' }),
      fine: new THREE.DataTexture(new Uint8Array(RANGE.tile ** 2 * 4), RANGE.tile, RANGE.tile, THREE.RGBAFormat, THREE.UnsignedByteType),
    };
    this.has = new Int32Array(SPAN * SPAN).fill(-1);   // which piece of the net each place of the window holds
    this.shared = {
      ...uniforms, uTable: { value: table }, uWindow: { value: corners }, uSlopes: { value: mapped }, uFine: { value: fine },
      uEyeAt: { value: new THREE.Vector2() }, uEyeOff: { value: new THREE.Vector2() }, uEyeH: { value: 0 }, uAxes: { value: new THREE.Matrix3() },
      uNear: { value: 2 }, uFade: { value: new THREE.Vector2(...FADE) }, uClock: { value: 0 }, uMist: { value: new THREE.Vector3(4.2e-5, 300, 260) },
      uCraftAt: { value: new THREE.Vector3() }, uCraftAxes: { value: new THREE.Matrix3() }, uPlan: { value: null }, uCraftOn: { value: 0 }, ...this.light.reads,
    };
    this.far = new THREE.Scene();
    this.under = this.piece('orbit.range.far', [SPLIT * 0.97, 1e9]);
    this.close = this.piece('orbit.range.near', [0, SPLIT]);
    this.far.add(this.under);
    this.near = this.tier.near;
    this.frustum = new THREE.Frustum();
    this.tmp = { m: new THREE.Matrix4(), s: new THREE.Sphere() };
    this.count = { pieces: 0, triangles: 0, made: 0 };
  }

  piece(name, cut) {
    const { pos, idx } = this.shape || (this.shape = square()), g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    const node = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4), 4);
    node.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('node', node);
    g.instanceCount = 0;
    const m = new THREE.ShaderMaterial({
      vertexShader: RANGE_VERTEX, fragmentShader: RANGE_FRAGMENT, uniforms: { ...this.shared, uCut: { value: new THREE.Vector2(...cut) } }, side: THREE.FrontSide, defines: { WATER: this.tier.water },
      transparent: true, depthWrite: true, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    });
    const mesh = new THREE.Mesh(g, m);
    Object.assign(mesh, { name, frustumCulled: false, renderOrder: -5 });
    return mesh;
  }

  // The net's corners about the eye, sent to the graphics card a piece at a time, the nearest first, for no more than so many milliseconds.
  fill(renderer, eye, budget) {
    const T = RANGE.tile, wide = T * RANGE.net, ci = Math.floor((eye[0] + RANGE.half) / wide), cj = Math.floor((eye[1] + RANGE.half) / wide), half = SPAN / 2 - 1, began = performance.now();
    if (this.at !== `${ci},${cj}`) {
      this.at = `${ci},${cj}`;
      this.wants = [];
      for (let j = cj - half; j <= cj + half; j++) for (let i = ci - half; i <= ci + half; i++) {
        if (i < 0 || j < 0 || i >= RANGE.table * 8 / T || j >= RANGE.table * 8 / T) continue;
        if (this.has[(j & (SPAN - 1)) * SPAN + (i & (SPAN - 1))] !== j * 1024 + i) this.wants.push([i, j, (i - ci) ** 2 + (j - cj) ** 2]);
      }
      this.wants.sort((a, b) => b[2] - a[2]);   // the nearest last, to be taken off the end
    }
    while (this.wants.length && performance.now() - began < budget) {
      const [i, j] = this.wants.pop(), h = this.land.tile(i, j), W = T + 1, N = RANGE.told, R = N * W, c = this.patch.corners.image.data, f = this.patch.fine.image.data;
      for (let q = 0, k = 0; q < T; q++) for (let p = 0; p < T; p++, k++) {
        const o = (q * W + p) * N, e = h[o + N] - h[o], g = h[o + R] - h[o];
        c[2 * k] = h[o];
        c[2 * k + 1] = h[o + 1];
        f[4 * k] = byte((e + h[o + R + N] - h[o + R]) / (2 * RANGE.net));
        f[4 * k + 1] = byte((g + h[o + R + N] - h[o + N]) / (2 * RANGE.net));
        f[4 * k + 2] = share((e + g - (p > 0 ? h[o] - h[o - N] : e) - (q > 0 ? h[o] - h[o - R] : g)) / 5);   // a crease or an edge
        f[4 * k + 3] = Math.max(0, Math.min(255, Math.round(h[o + 2]) + 128));
      }
      const to = new THREE.Vector2((i & (SPAN - 1)) * T, (j & (SPAN - 1)) * T);
      renderer.copyTextureToTexture(this.patch.corners, this.textures.corners, null, to);
      renderer.copyTextureToTexture(this.patch.fine, this.textures.fine, null, to);
      this.has[(j & (SPAN - 1)) * SPAN + (i & (SPAN - 1))] = j * 1024 + i;
      this.count.made++;
    }
  }
  // Whether the window holds all the net's corners a piece wants.
  holds(level, i, j) {
    const m = 1 << level;
    for (let q = 0; q <= m; q++) for (let p = 0; p <= m; p++) {
      const a = Math.min(i * m + p, 511), b = Math.min(j * m + q, 511);
      if (this.has[(b & (SPAN - 1)) * SPAN + (a & (SPAN - 1))] !== b * 1024 + a) return false;
    }
    return true;
  }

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
    const seen = (x, y, size, low, high) => {
      const cx = x + size / 2 - eye[0], cy = y + size / 2 - eye[1], ch = (low + high) / 2 - eye[2] - (cx * (cx + 2 * eye[0]) + cy * (cy + 2 * eye[1])) / 12742000;
      s.center.set(e[0] * cx + n[0] * cy + up[0] * ch, e[1] * cx + n[1] * cy + up[1] * ch, e[2] * cx + n[2] * cy + up[2] * ch);
      const radius = Math.hypot(size * 0.7072, (high - low) / 2) * 1.01;
      for (let k = 0; k < 4; k++) if (planes[k].distanceToPoint(s.center) < -radius) return false;   // the four sides; how near and how far is the two passes' business
      return true;
    };
    const a = this.under.geometry.attributes.node.array, b = this.close.geometry.attributes.node.array;
    let na = 0, nb = 0;
    choose(this.land, eye, this.near, (level, i, j) => this.holds(level, i, j) && this.holds(level, i + 1, j) && this.holds(level, i, j + 1) && this.holds(level, i + 1, j + 1), seen, (x, y, level, off, low, high) => {
      const size = SQUARES * RANGE.net * 2 ** level, apart = RANGE.net * 2 ** level;
      const reach = Math.hypot(Math.max(Math.abs(x - eye[0]), Math.abs(x + size - eye[0])), Math.max(Math.abs(y - eye[1]), Math.abs(y + size - eye[1])), Math.max(Math.abs(low - eye[2]), Math.abs(high - eye[2])));
      if (off < SPLIT * 2.2 && nb < MOST) { b.set([x, y, apart, level], nb * 4); nb++; }       // the cut is by depth ahead, and a thing to the side is further than its depth
      if (reach > SPLIT * 0.97 && na < MOST) { a.set([x, y, apart, level], na * 4); na++; }
    });
    for (const [mesh, k] of [[this.under, na], [this.close, nb]]) {
      mesh.geometry.instanceCount = k;
      mesh.visible = k > 0;
      const node = mesh.geometry.attributes.node;
      node.clearUpdateRanges();
      node.addUpdateRange(0, k * 4);
      node.needsUpdate = true;
    }
    this.count.pieces = na + nb;
    this.count.triangles = (na + nb) * this.shape.idx.length / 3;
  }

  bytes() { return RANGE.table ** 2 * (2 + 4 * 4 / 3) + WINDOW ** 2 * 12 + this.light.bytes(); }

  dispose() {
    for (const m of [this.under, this.close]) { m.parent?.remove(m); m.geometry.dispose(); m.material.dispose(); }
    for (const t of Object.values(this.textures)) t.dispose();
    this.light.dispose();
  }
}

