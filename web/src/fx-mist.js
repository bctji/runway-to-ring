// The water the air gives up over the wing when the craft pulls hard: the two vortices off the leading edges, thin
// bright ropes in rolled-up sheets, the cloud over the whole upper side, and, past the stall, the torn white wake that
// takes their place. One volume in the craft's frame, looked through pixel by pixel, each of its parts only where it is: a
// vortex summed about its line at a stroke, the slab over the wing and the air downstream sampled. How thick each is comes from the physics of
// the air it is in (fx-math.js, leeMist). MIT.

import * as THREE from 'three';
import { RAY, Volume, noiseBlock } from './fx-volume.js';
import { CLOUD13 } from './fx-load13-cloud.js';

const VERT = /* glsl */ `
  uniform vec3 uLow, uHigh;
  varying vec3 vHere;
  varying vec3 vView;
  flat varying vec3 vEye;
  void main() {
    vHere = mix(uLow, uHigh, position + 0.5);
    vec4 mv = modelViewMatrix * vec4(vHere, 1.0);
    vView = mv.xyz;
    vEye = (inverse(modelViewMatrix) * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
    gl_Position = projectionMatrix * mv;
  }`;

// The leading edge's half-span at x, craft-shape.js's.
export const SPAN_AT = /* glsl */ `
  float spanAt(float x) {
    if (x > 9.5) return 1.95 * pow(max(0.0, (16.0 - x) / 6.5), 0.62);
    return min(max(1.95 + 0.229 * (9.5 - x), 4.7 + 0.4526 * (-2.5 - x)), 9.0);
  }`;

const FRAG = /* glsl */ `
  ${RAY}
  ${SPAN_AT}
  uniform vec3 uLow, uHigh;
  uniform vec4 uMist;       // what the cores, the sheets and the wake hide, 1/m, and how much of the vortices has burst
  uniform vec3 uFlow;       // the way the air goes past the craft, its frame
  uniform float uSpeed;     // m/s
  uniform vec3 uSun, uSunLight, uSkyLight;
  uniform vec4 uFloor;
  uniform vec3 uNear;       // near Mach 1: where the shock stands, m ahead of the middle; how much it is there; how near
  uniform vec4 uFlash;      // a flash of light: where, the craft's frame, and the size of it
  uniform vec3 uFlashLight;
  vec2 grain(vec3 p) { return textureLod(uNoise, p, 0.0).rg; }
  float up_, run_, burstFrom;      // how far the air comes from below, 0 to 1; how far it has gone; where along the craft the vortices burst

  // Where a vortex's core is at x, over the wing on one side: out along the strake and the wing, then away with the air.
  vec2 coreAt(float x) {
    float s = spanAt(max(x, -15.0)), past = max(0.0, -15.0 - x);
    return vec2(-0.35 + 0.30 * (s - 1.2) * up_ + past * uFlow.y / max(-uFlow.x, 0.25), s * mix(0.84, 0.70, up_) - 0.02 * past);
  }
  float coreSize(float x) {
    float s = spanAt(max(x, -15.0)), burst = 1.0 - smoothstep(burstFrom - 5.0, burstFrom + 4.0, x);
    return (0.10 + 0.135 * max(s - 1.7, 0.0) + 0.02 * max(0.0, -15.0 - x)) * (1.0 + 1.3 * burst);
  }
  // The sheet that winds round a vortex's core, at q: streaked along the winding, 0 to 1.
  float wound(vec3 q, float rc) {
    vec2 e = vec2(q.y, abs(q.z)) - coreAt(q.x);
    float a = q.x * 1.1 / (rc + 0.45) + run_ * 0.35;   // the way run is not divided by a size that changes along it: that would spin it a thousand turns a metre
    vec2 w = vec2(e.x * cos(a) - e.y * sin(a), e.x * sin(a) + e.y * cos(a)), n = grain(vec3(w * 0.13 / (0.35 + rc), (q.x + run_) * 0.035));
    return smoothstep(0.26, 0.62, n.x + 0.2 * n.y);
  }
  // What a ray meets of a mist that thins from a line as exp(-(r / size)^2): off is how near it comes to the line, squared,
  // slant the sine of the angle between them, and t0 and t1 where it begins and ends, from where it is nearest. In closed
  // form, but for the error function, which is very nearly a tanh (and a tanh of a large number is not a number on some cards).
  float along(float off, float size, float slant, float t0, float t1) {
    float k = 1.2025 * slant / size;
    return exp(-off / (size * size)) * 0.8862 * size / slant * (tanh(clamp(k * t1, -9.0, 9.0)) - tanh(clamp(k * t0, -9.0, 9.0)));
  }
  // Near the speed of sound a shock stands on the wing, and the air behind it is warm again and clear: the same shock that
  // ends the boom's own cloud (boom-math.js, coneShape). uNear: where it stands, m ahead of the middle, and how much it is there.
  float behind(float x) { return 1.0 - uNear.y * (1.0 - smoothstep(uNear.x - 0.25, uNear.x + 0.25, x)); }
  // The cloud over the upper side: from where the wing begins to pull, thick over its middle, brought to nothing at the
  // trailing edge, where the pressure comes back.
  float haze(vec3 q) {
    float az = abs(q.z), s = spanAt(max(q.x, -15.0)), body = az < 2.1 ? 2.1 * sqrt(1.0 - az * az / 4.41) : 0.0, h = q.y + 0.35 - body;
    float on_ = smoothstep(0.0, 1.0, s - 0.7 - az) * (1.0 - smoothstep(1.0, 8.0, q.x)) * smoothstep(-15.6, -12.6, q.x);
    on_ *= behind(q.x);
    if (h < -0.3 || on_ <= 0.0) return 0.0;
    vec2 n = grain(vec3(q.z * 0.10, h * 0.10, (q.x + run_) * 0.022));
    return uMist.y * 1.05 * on_ * exp(-max(h, 0.0) / ((0.5 + 0.7 * n.y) * (1.0 + 1.7 * uNear.z))) * smoothstep(0.20, 0.66, n.x);
  }
  // The wake past the stall: whatever lies down the air from the craft, torn.
  float torn(vec3 q) {
    float t = (q.y + 0.4) / uFlow.y;
    if (t <= 0.0) return 0.0;
    vec3 p = q - uFlow * t;
    float edge = min(spanAt(p.x) - abs(p.z), p.x + 15.6) + 0.02 * t;
    vec2 n = grain((q - uFlow * run_) * 0.036), f = grain((q - uFlow * run_ * 1.15) * 0.11);
    float body = smoothstep(-1.2 - 0.12 * t, 1.6, edge) * exp(-t / 13.0) * smoothstep(0.0, 1.0, t);
    return uMist.z * body * smoothstep(min(0.38 + 0.012 * t, 0.78), 0.80, n.x * 0.72 + f.x * 0.42);
  }
  // In and out of a box, along a ray.
  vec2 through(vec3 o, vec3 inv, vec3 low, vec3 high) {
    vec3 a = (low - o) * inv, b = (high - o) * inv, lo = min(a, b), hi = max(a, b);
    return vec2(max(lo.x, max(lo.y, lo.z)), min(hi.x, min(hi.y, hi.z)));
  }
  ${CLOUD13}

  vec4 ordinaryMist(vec3 o, vec3 d, vec3 inv, float stop) {
    up_ = clamp(uFlow.y * 2.2, 0.15, 1.0);
    run_ = uClock * uSpeed;
    burstFrom = mix(-60.0, 11.0, uMist.w);
    float start = speck(), thick = 0.0, lit = 0.0, flash = 0.0;
    float glance = dot(d, uSun);

    // each vortex a chain of straight lengths, each a bright rope down its middle, a sheet wound round it, and where it has
    // burst a torn swelling: Gaussians about the line, summed along the ray at a stroke (the sheet the difference of two)
    if (uMist.x + uMist.y > 0.02 && uMist.w < 0.999) for (int k = 0; k < 8; k++) {
      float side = k < 4 ? 1.0 : -1.0;
      int m = k < 4 ? k : k - 4;
      float x0 = m == 0 ? 9.8 : m == 1 ? -2.5 : m == 2 ? -9.0 : -15.0, x1 = m == 0 ? -2.5 : m == 1 ? -9.0 : m == 2 ? -15.0 : uLow.x;
      vec2 c0 = coreAt(x0), c1 = coreAt(x1);
      vec3 A = vec3(x0, c0.x, side * c0.y), w = normalize(vec3(x1, c1.x, side * c1.y) - A);
      vec3 dw = d - dot(d, w) * w, ow = (o - A) - dot(o - A, w) * w;
      float a = max(dot(dw, dw), 1e-6), slant = sqrt(a), tc = -dot(ow, dw) / a, off = max(0.0, dot(ow, ow) - tc * tc * a), t0 = uClear, t1 = stop;
      if (off > sq(2.4 * coreSize(x1) + 0.2)) continue;
      if (abs(d.x) > 1e-5) { float p = (x0 - o.x) / d.x, q = (x1 - o.x) / d.x; t0 = max(t0, min(p, q)); t1 = min(t1, max(p, q)); }   // its own length only
      if (t1 <= t0) continue;
      float at = clamp(tc, t0, t1);
      vec3 q = o + d * at;
      float rc = coreSize(q.x), burst = 1.0 - smoothstep(burstFrom - 5.0, burstFrom + 4.0, q.x), half_ = sqrt(max(0.0, sq(0.88 * rc) - off)) / slant;
      float there = (1.0 - smoothstep(7.5, 9.8, q.x)) * smoothstep(uLow.x, uLow.x + 0.6 * (-15.0 - uLow.x) + 1.0, q.x);   // handed on to the strands behind (fx-ribbons.js)
      vec3 nearer = o + d * clamp(tc - half_, t0, t1);
      float streaks = 0.5 * (wound(nearer, rc) + wound(o + d * clamp(tc + half_, t0, t1), rc));
      float D = uMist.x * (1.0 - 0.92 * burst) * along(off, 0.24 * rc + 0.07, slant, t0 - tc, t1 - tc);
      D += (0.30 * uMist.x + uMist.y * mix(1.0, 0.45, uNear.z)) * 0.60 * (1.0 - 0.5 * burst) * exp(-max(0.0, -15.0 - q.x) / 13.0) * streaks * 3.17 * max(0.0, along(off, 1.12 * rc, slant, t0 - tc, t1 - tc) - along(off, 0.72 * rc, slant, t0 - tc, t1 - tc));
      D += uMist.x * 0.35 * burst * along(off, 1.3 * rc, slant, t0 - tc, t1 - tc) * streaks;
      D *= there;
      thick += D;
      flash += D / (dot(q - uFlash.xyz, q - uFlash.xyz) + uFlash.w * uFlash.w);
      lit += D * (0.76 + 0.24 * dot(normalize(vec3(0.0, nearer.y, abs(nearer.z)) - vec3(0.0, coreAt(nearer.x)) + vec3(0.0, 1e-4, 0.0)), vec3(0.0, uSun.y, uSun.z * side)));
    }
    if (uMist.y > 0.01) {
      vec2 t = through(o, inv, vec3(-15.6, -0.7, -9.2), vec3(8.0, 4.4, 9.2));
      float t0 = max(uClear, t.x), t1 = min(stop, t.y);
      if (t1 > t0) {
        float dt = (t1 - t0) / float(HAZE);
        for (int i = 0; i < HAZE; i++) {
          vec3 q = o + d * (t0 + (float(i) + start) * dt);
          float D = haze(q) * dt;
          thick += D;
          flash += D / (dot(q - uFlash.xyz, q - uFlash.xyz) + uFlash.w * uFlash.w);
          lit += D * (0.62 + 0.38 * smoothstep(0.0, 2.6, q.y));
        }
      }
    }
    if (uMist.z > 0.01 && uFlow.y > 0.25) {
      vec2 t = through(o, inv, uLow, uHigh);
      float t0 = max(uClear, t.x), t1 = min(stop, t.y);
      if (t1 > t0) {
        float dt = (t1 - t0) / float(WAKE);
        for (int i = 0; i < WAKE; i++) {
          vec3 q = o + d * (t0 + (float(i) + start) * dt);
          float D = torn(q) * dt * (1.0 - smoothstep(uHigh.y - 5.0, uHigh.y, q.y));
          thick += D;
          lit += D * (0.60 + 0.40 * exp(-0.35 * thick));
        }
      }
    }
    float hides = 1.0 - exp(-0.42 * thick);
    vec3 light = uSunLight * (0.46 + 0.45 * pow(max(0.0, 0.5 + 0.5 * glance), 6.0)) * lit / max(thick, 1e-6)
      + uSkyLight + uFlashLight * 0.08 * flash / max(thick, 1e-6);
    return vec4(light * hides, hides);
  }

  void main() {
    vec3 o = vEye, d = normalize(vHere - o);
    vec3 inv = mix(vec3(-1.0), vec3(1.0), step(vec3(0.0), d)) / max(abs(d), vec3(1e-7));
    float stop = min(toCraft(), toFloor(o, d, uFloor));
    if (stop <= uClear) discard;
    vec4 pulled = vec4(0.0);
    if (uLoad13.w > 0.0) pulled = cloud13(o, d, inv, stop);
    if (uLoad13.w < 1.0) pulled = mix(ordinaryMist(o, d, inv, stop), pulled, uLoad13.w);
    if (pulled.a < 0.0025) discard;
    // At Low and in XR there is no linear HDR composite. Tone-map straight
    // colour first so a transparent fringe cannot turn into a bright border.
    gl_FragColor = vec4(pulled.rgb / pulled.a, pulled.a);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    gl_FragColor.rgb *= gl_FragColor.a;
  }`;

export class Mist {
  constructor(steps, depth) {
    this.uniforms = {
      ...depth.uniforms, uNoise: { value: noiseBlock() }, uClock: { value: 0 }, uLow: { value: new THREE.Vector3() }, uHigh: { value: new THREE.Vector3() },
      uMist: { value: new THREE.Vector4() }, uFlow: { value: new THREE.Vector3(-1, 0, 0) }, uSpeed: { value: 0 }, uFloor: { value: new THREE.Vector4(0, 1, 0, -1e6) },
      uSun: { value: new THREE.Vector3(0, 1, 0) }, uSunLight: { value: new THREE.Vector3() }, uSkyLight: { value: new THREE.Vector3() },
      uNear: { value: new THREE.Vector3(-99, 0, 0) }, uFlash: { value: new THREE.Vector4(0, 0, 0, 1) }, uFlashLight: { value: new THREE.Vector3() },
      uLoad13: { value: new THREE.Vector4() },
    };
    this.volume = new Volume(new THREE.BoxGeometry(1, 1, 1), { vertexShader: VERT, fragmentShader: FRAG, uniforms: this.uniforms, defines: {
      HAZE: Math.max(6, Math.round(steps * 0.55)), WAKE: Math.max(8, Math.round(steps * 0.8)), CLOUD_STEPS: 14 + Math.round(steps * 0.25),
    }, blending: THREE.CustomBlending, order: 4 });
    for (const m of [this.volume.outside, this.volume.inside]) Object.assign(m, { blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor });
    this.mesh = this.volume.mesh;
  }

  static shows(m) { return m.core + m.sheet + m.wake > 0.03; }

  // m: leeMist's; seen: how much of it this eye sees, 0 to 1 (fx-math.js, mistSeen); flow: the air's way past the craft, its frame; speed m/s; sun: the way to it, the craft's frame; barrier: near
  // Mach 1, [where the shock stands, m, how much it is there, how near]; flash: { p, size, colour } or null.
  update(m, seen, flow, speed, clock, eye, sun, sunLight, skyLight, floor, near = 1, { barrier = [-99, 0, 0], flash = null, load = null } = {}) {
    this.mesh.visible = Mist.shows(m);
    this.uniforms.uLoad13.value.set(load?.cloud ?? 0, load?.vortex ?? 0, load?.phase ?? 0, load?.blend ?? 0);
    if (!this.mesh.visible) return;
    const u = this.uniforms, steep = Math.max(0, flow[1]), top = 3.5 + 30 * steep, tail = -17 - 30 * Math.max(0, -flow[0]);
    if (load?.blend === 1) {
      u.uLow.value.set(-15.55, -1.01, -9.91);
      u.uHigh.value.set(8.6, 2.98, 9.91);
    } else {
      u.uLow.value.set(tail, -1.6, -11.5);
      u.uHigh.value.set(10.5, top, 11.5);
    }
    u.uMist.value.set(Math.min(m.core, 4) * seen, Math.min(m.sheet, 3) * seen, Math.min(m.wake, 2.2) * seen, m.burst);   // seen: of what there is at the most; in the Ring's deep air a share of what there might be is still all of it
    u.uFlow.value.set(...flow);
    u.uSpeed.value = Math.min(speed, 260);
    u.uClock.value = clock % 1000;
    u.uSun.value.set(...sun);
    u.uSunLight.value.set(...sunLight);
    u.uSkyLight.value.set(...skyLight);
    u.uFloor.value.set(...(floor ? [...floor.up, floor.w] : [0, 1, 0, -1e6]));
    u.uNear.value.set(...barrier);
    u.uFlashLight.value.set(...(flash ? flash.colour : [0, 0, 0]));
    if (flash) u.uFlash.value.set(...flash.p, flash.size);
    const l = u.uLow.value, h = u.uHigh.value;
    this.volume.within(eye[0] > l.x - near && eye[0] < h.x + near && eye[1] > l.y - near && eye[1] < h.y + near && eye[2] > l.z - near && eye[2] < h.z + near);
  }

  dispose() { this.volume.dispose(); }
}
