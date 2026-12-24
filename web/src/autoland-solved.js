// autoland-solved.js — the way the autoland has solved, standing in the sky before the craft (autoland-way.js has it): a road from the
// craft to the touch, laid again each time it is solved again, a light running down it as it is, the ones before it fading; a rung across
// it for every second of the flight to come, far apart while it is fast and closing up as it slows; and on the pad a mark where it is to
// come down, as wide as that is sure. In the Ring's turning frame, hung on what turns. MIT.

import * as THREE from 'three';
import { overPad, smooth, waysAt } from './autoland-math.js';
import { pixelAt } from './autoland-path.js';
import { along } from './autoland-way.js';
import { cross, length, scale, sub, unit } from './frames.js';

const COLOUR = [0.24, 0.98, 0.80], GHOSTS = 3, STEPS = 80, HALF = 5.5, UNDER = 2.4;   // m: the road's half-width, and how far under the craft's middle it runs

// The road: a band along the way, level across, clear but for its edges and a rung at every second of the flight to come. Never narrower
// on the screen than a line that can be seen. Drawn over what is behind it and not added to it, or a sunlit deck would drown it.
const ROAD_VERTEX = /* glsl */ `
  attribute vec3 side;       // across it, to its right, of length 1
  attribute vec4 lay;        // -1 or 1 across, s of the flight's clock (from the way's first row), m of floor to the pad, m/s
  uniform float uPixel;
  varying vec4 vLay;
  varying float vFar;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vFar = length(mv.xyz);
    mv = modelViewMatrix * vec4(position + side * lay.x * max(${HALF.toFixed(1)}, 1.3 * uPixel * vFar), 1.0);
    vLay = lay;
    gl_Position = projectionMatrix * mv;
  }`;
const ROAD_FRAGMENT = /* glsl */ `
  varying vec4 vLay;
  varying float vFar;
  uniform float uAt;         // the craft's own metres of floor to the pad
  uniform float uShown;
  uniform float uGhost;      // 1 for a way given up: its edges alone
  uniform float uPulse;      // s along it: where the light of a new solution has run to
  uniform float uFresh;
  void main() {
    float a = 1.0 - abs(vLay.x), fa = fwidth(vLay.x), edge = 1.0 - smoothstep(0.035 + 0.6 * fa, 0.035 + 1.8 * fa, a);
    float every = 1.0, d = abs(fract(vLay.y / every + 0.5) - 0.5) * every * max(vLay.w, 1.0), fd = fwidth(vLay.y) * max(vLay.w, 1.0);
    float rung = (1.0 - smoothstep(0.16 + 0.5 * fd, 0.16 + 1.6 * fd, d)) * (1.0 - smoothstep(0.12, 0.45, fd / max(vLay.w, 1.0)));   // m; gone where they would run together
    float run = exp(-pow((vLay.y - uPulse) / 1.6, 2.0)) * uFresh;
    float ahead = uAt - vLay.z, on = smoothstep(4.0, 60.0, ahead) * smoothstep(8.0, 40.0, vFar);
    float alpha = mix(0.24 + 0.66 * rung + 0.92 * edge, 0.6 * edge, uGhost) + 0.55 * run * (1.0 - uGhost);
    vec3 c = vec3(${COLOUR.map((v) => v.toFixed(2)).join(', ')}) * (0.82 + 0.7 * run) + vec3(0.4) * run;
    gl_FragColor = vec4(c, clamp(alpha, 0.0, 1.0) * on * uShown);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;
function road(rows, t0, pad) {
  const n = rows.length, at = rows.map((q) => overPad(pad, q.s, q.h - UNDER * smooth(6, 22, q.h), q.c)), pos = new Float32Array(n * 6), side = new Float32Array(n * 6), lay = new Float32Array(n * 8), idx = [];
  at.forEach((p, i) => {
    const w = waysAt(p), a = at[Math.max(0, i - 1)], b = at[Math.min(n - 1, i + 1)], go = sub(b, a), s = cross(length(go) > 0.4 ? go : scale(w.spin, -1), w.up), across = unit(s);
    for (const k of [0, 1]) { pos.set(p, (2 * i + k) * 3); side.set(across, (2 * i + k) * 3); lay.set([k ? 1 : -1, rows[i].at - t0, rows[i].s, rows[i].speed], (2 * i + k) * 4); }
    if (i < n - 1) idx.push(2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 2, 2 * i + 1, 2 * i + 3);
  });
  const g = new THREE.BufferGeometry();
  for (const [name, array, size] of [['position', pos, 3], ['side', side, 3], ['lay', lay, 4]]) g.setAttribute(name, new THREE.BufferAttribute(array, size));
  g.setIndex(idx);
  return g;
}

const none = () => new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(0), 3));   // a road not laid yet
const MARK = 9;   // m: half the mark's plane

const MARK_VERTEX = /* glsl */ `
  varying vec2 vAt;
  void main() { vAt = (uv * 2.0 - 1.0) * ${MARK.toFixed(1)}; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const MARK_FRAGMENT = /* glsl */ `
  varying vec2 vAt;
  uniform float uWide;       // the spread it is foreseen to, m
  uniform float uFresh;      // 1 as a new way is taken up, falling
  uniform float uShown;
  float line(float r, float at, float w) { float f = max(fwidth(r), 1e-3); return 1.0 - smoothstep(max(w, 0.5 * f), max(w, 0.5 * f) + f + 0.05, abs(r - at)); }
  void main() {
    float r = length(vAt), wide = clamp(uWide, 0.7, ${(MARK - 1).toFixed(1)}), ring = line(r, wide, 0.10);
    float cross_ = max(line(vAt.x, 0.0, 0.06) * step(abs(vAt.y), wide + 1.4) * step(0.35, abs(vAt.y)), line(vAt.y, 0.0, 0.06) * step(abs(vAt.x), wide + 1.4) * step(0.35, abs(vAt.x)));
    float wave = line(r, wide + 5.0 * (1.0 - uFresh), 0.12) * uFresh;
    vec3 c = vec3(${COLOUR.map((v) => v.toFixed(2)).join(', ')}) * (ring + 0.8 * cross_ + 0.9 * wave + 0.16 * (1.0 - smoothstep(wide - 0.3, wide, r)));
    gl_FragColor = vec4(c * uShown * 1.25, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

export class SolvedWay {
  constructor() {
    this.group = new THREE.Group();
    this.group.name = 'autoland solved';
    this.group.visible = false;
    this.roads = Array.from({ length: GHOSTS + 1 }, (_, i) => {
      const uniforms = { uAt: { value: 1e6 }, uPixel: { value: 0.001 }, uShown: { value: 0 }, uGhost: { value: i ? 1 : 0 }, uPulse: { value: 0 }, uFresh: { value: 0 } };
      const mesh = new THREE.Mesh(none(), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: ROAD_VERTEX, fragmentShader: ROAD_FRAGMENT, uniforms }));
      Object.assign(mesh, { frustumCulled: false, renderOrder: 2, visible: false });
      return { mesh, uniforms, way: null };
    });
    this.uniforms = { uWide: { value: 2 }, uFresh: { value: 0 }, uShown: { value: 0 } };
    this.mark = new THREE.Mesh(new THREE.PlaneGeometry(2 * MARK, 2 * MARK), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, vertexShader: MARK_VERTEX, fragmentShader: MARK_FRAGMENT, uniforms: this.uniforms }));
    Object.assign(this.mark, { frustumCulled: false, renderOrder: 4, matrixAutoUpdate: false });
    this.group.add(...this.roads.map((l) => l.mesh), this.mark);
  }

  // ctx: main.js's; ways: autoland-way.js's; al: the autoland's readouts; t: the flight's clock; shown: 0 to 1.
  update(ctx, { ways, al, pad, t, shown }) {
    const way = ways.way;
    this.group.visible = Boolean(way) && shown > 0.01;
    if (!this.group.visible) return;
    const pixel = pixelAt(ctx), since = t - way.taken, ghosts = ways.ghosts(t).slice(0, GHOSTS);
    this.roads.forEach((r, i) => {
      const g = i ? ghosts[i - 1] : { way, share: 1 };
      r.mesh.visible = Boolean(g);
      if (!g) { r.way = null; return; }
      if (r.way !== g.way || r.pad !== pad) {
        Object.assign(r, { way: g.way, pad });
        r.mesh.geometry.dispose();
        r.mesh.geometry = road(along(g.way, g.way.taken, STEPS), Math.floor(g.way.taken), pad);   // counted from a whole second, so that a rung stands where the craft will be at one
      }
      const U = r.uniforms, long = g.way.rows[g.way.rows.length - 1].at - g.way.taken;
      U.uAt.value = al.toGo; U.uPixel.value = pixel; U.uShown.value = shown * (i ? 0.8 * g.share : 1);
      U.uPulse.value = g.way.taken - Math.floor(g.way.taken) + long * Math.min(1, since / 0.3); U.uFresh.value = Math.max(0, 1 - since / 0.34);   // down the whole of it before the next
    });
    const c = overPad(pad, al.touchS, 0.62, al.touchC), w = waysAt(c);
    this.mark.matrix.makeBasis(new THREE.Vector3(...scale(w.axis, -1)), new THREE.Vector3(...w.spin), new THREE.Vector3(...w.up)).setPosition(...c);
    this.uniforms.uWide.value = al.touchSpread; this.uniforms.uFresh.value = Math.max(0, 1 - since / 0.45); this.uniforms.uShown.value = shown * Math.min(1, al.touchT / 1.5);
  }
}
