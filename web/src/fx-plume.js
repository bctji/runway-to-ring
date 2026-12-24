// The drive's exhaust, and the lift jet's and the roll posts' when the craft is jet-borne: each a volume of glowing gas
// looked through along every pixel's ray, its shape the gas dynamics of fx-math.js: a column pinched by thick air, with
// the shocks standing in it; a long swelling one in thin air; a wide faint fan where there is none. All of them are one
// mesh drawn as many times as there are jets lit, one draw call. MIT.

import * as THREE from 'three';
import { bulk, exhaust, plumeBox, rim } from './fx-math.js';
import { RAY, Volume, noiseBlock } from './fx-volume.js';

const JETS = 5;   // two ducts, the lift jet, two roll posts

// The bulk's radius and the outer edge's, fx-math.js's.
const GAS = /* glsl */ `
  uniform vec4 uGas;       // the column's radius, a cell's length, how far the glow lasts, the slope it spreads at
  uniform vec2 uEdge;      // the outer edge's last radius, and how fast it comes to it, 1/m; 0: none but the bulk's
  float bulk(float x) {
    if (uGas.x <= 1.0) return mix(1.0, uGas.x, smoothstep(0.0, max(0.5, uGas.y * 0.5), x)) + 0.045 * x;
    float o = 1.0 + x * uGas.w, c = uGas.x;
    float k = o / c, k6 = k * k * k * k * k * k;
    return max(1.0, o / pow(1.0 + k6, 0.166667)) + mix(0.045, 0.02, smoothstep(1.1, 2.0, c)) * x;
  }
  float rim(float x) { return uEdge.y > 0.0 ? uEdge.x - (uEdge.x - 1.0) * exp(-x * uEdge.y) : bulk(x); }`;
const BELL_IN = 1.1;       // m: how far up the bell the light is looked for

const VERT = /* glsl */ `
  attribute vec3 aPlace;     // the mouth, the craft's frame
  attribute vec3 aWay;       // the way the gas goes, a unit vector
  attribute vec2 aSize;      // the jet's size over the drive's own, and its strength
  uniform vec2 uBox;         // length and radius of the volume, m, for a jet of the drive's size
  uniform vec4 uFloor;       // the floor in the craft's frame
  ${GAS}
  varying vec3 vHere;
  varying vec3 vView;
  flat varying vec3 vEye;
  flat varying vec4 vFloor;
  flat varying vec2 vJet;
  flat varying vec3 vTwin;   // the plane midway to the other duct, in the jet's own axes: its normal across, and how far it is
  void main() {
    vec3 w = aWay, u = normalize(abs(w.y) < 0.9 ? cross(vec3(0.0, 1.0, 0.0), w) : cross(vec3(1.0, 0.0, 0.0), w)), v = cross(w, u);
    float x = position.z * (uBox.x + ${BELL_IN.toFixed(1)}) - ${BELL_IN.toFixed(1)};
    vHere = vec3(position.xy * min(uBox.y, max(2.75 * bulk(max(x, 0.0)), 1.12 * rim(max(x, 0.0))) + 0.05), x);   // the volume follows the gas
    vec4 mv = modelViewMatrix * vec4(aPlace + (u * vHere.x + v * vHere.y + w * vHere.z) * aSize.x, 1.0);
    vView = mv.xyz;
    vec3 eye = (inverse(modelViewMatrix) * vec4(0.0, 0.0, 0.0, 1.0)).xyz - aPlace;
    vEye = vec3(dot(eye, u), dot(eye, v), dot(eye, w)) / aSize.x;
    vFloor = vec4(dot(uFloor.xyz, u), dot(uFloor.xyz, v), dot(uFloor.xyz, w), (uFloor.w - dot(uFloor.xyz, aPlace)) / aSize.x);
    vTwin = vec3(u.z, v.z, aSize.x > 0.9 ? -aPlace.z / aSize.x : 1e6);
    vJet = aSize;
    gl_Position = projectionMatrix * mv;
  }`;

const FRAG = /* glsl */ `
  ${RAY}
  ${GAS}
  uniform vec2 uBox;
  uniform vec4 uShocks;    // how strong the shocks are, how rough the edge, how thin the air (0 to 1), how much of what is behind it hides
  uniform vec2 uSpear;     // how hard the air has made it, 0 to 1, and where it comes to a point, m
  uniform float uShell;    // and how much of an edge the thin air still gives it: none in a vacuum
  uniform vec3 uCore, uKnot, uSheath, uTail, uSpearHue;
  uniform float uLands;    // 1 where the jet reaches a floor
  flat varying vec4 vFloor;
  flat varying vec2 vJet;
  flat varying vec3 vTwin;

  float step_;             // m: how far apart the samples lie where one is being taken
  // What the gas at q shines with, for each metre of it.
  vec3 gasLight(vec3 q) {
    float r = length(q.xy), x = q.z;
    if (x < 0.0) {   // in the bell: white-hot, hotter the deeper
      float e = r / (1.0 + 0.36 * x);
      return e < 1.0 ? mix(uCore, uKnot * 0.8, -x / ${BELL_IN.toFixed(1)}) * exp(-e * e * 1.7) * vJet.y : vec3(0.0);
    }
    float w = bulk(x), life = x / uGas.z;
    #if STEPS > 8
      vec2 n = textureLod(uNoise, vec3(q.xy * 0.13 / vJet.x, x * 0.045 - uClock * 1.9), 0.0).rg - 0.5;   // it streams: the pattern goes down the jet
    #else
      vec2 n = vec2(0.22 * sin(x * 1.7 - uClock * 71.0 + q.x), 0.0);
    #endif
    float rough = 1.0 + uShocks.y * (n.x * 1.5 + n.y * 0.6) * smoothstep(0.02, 0.9, life * 0.62);   // clean at the mouth, ragged as the air mixes in
    float torn = mix(smoothstep(-0.22, 0.34, 0.92 - life * 0.60 + n.x * 1.5 + n.y * 0.6), 1.0, uShocks.z);   // and at its end torn to tongues
    float e = r * rough / w, far = 1.0 - smoothstep(0.6, 1.0, x / uBox.x), burn = exp(-life) * torn * far;
    vec3 hue = mix(mix(uCore, uSheath, smoothstep(0.0, 0.85, life)), uTail, smoothstep(0.75, 1.9, life));
    float thin = 1.0 / (w * w * pow(max(w, 1.0), 1.5 * uShocks.z));   // spread over its width; and in thin air, where it glows by what meets what, as the square of how much is there
    vec3 light = hue * exp(-e * e * 1.25) * thin * burn;
    light += uSheath * exp(-e * e * 0.42) * thin * smoothstep(0.0, 1.6, x) * burn * 0.13;   // the mantle: air it has drawn in and lit
    if (uSpear.x > 0.01) {
      // In thick air the jet has an edge. The air eats into it from outside, so that what is left of it is a cone that comes to a
      // point where the mixing meets in the middle (uSpear.y, m); it is clear blue within, and brightest in its skin, where it
      // burns against the air; what is outside that is only the glow of what has been torn off
      float point = clamp(1.0 - x / uSpear.y, 0.0, 1.0), c = w * (0.10 + 0.90 * pow(point, 0.72)) * (1.0 + 0.10 * n.x * life), g = r / max(c, 0.04), blur = 0.40 * step_ / max(c, 0.04), soft = length(vec2(0.045 + 0.10 * life, blur)), thick = 0.06 + 0.10 * life, seen = length(vec2(thick, blur));
      float inside = 1.0 - smoothstep(1.0 - soft, 1.0 + soft, g), skin = exp(-sq((g - 0.93) / seen)) * thick / seen;   // no thinner than the samples can tell, and then as much fainter
      vec3 spear = (uSpearHue * 0.26 * inside + (uSpearHue + uCore * 0.10) * skin * 0.62) * smoothstep(0.0, 0.10, point) / (0.45 + 0.55 * w * w);
      light = mix(light, spear + light * (0.10 + 0.25 * exp(-x * 0.9)), uSpear.x);
    }
    if (uShocks.x > 0.01) {
      // where the shocks cross on the axis the gas is squeezed hot again: a lens, blunt ahead and drawn out behind, each
      // fainter than the last; and faintly the oblique shocks that run between them
      float R = min(uGas.x, w), ph = x / uGas.y - 0.62, k = floor(ph + 0.5), u = ph - k, fade = exp(-max(k, 0.0) * 0.16) * step(-0.5, k) * uShocks.x * mix(1.0, burn, 0.9) * mix(1.0, smoothstep(0.02, 0.22, 1.0 - x / uSpear.y), uSpear.x);   // and none past the cone's point
      float lens = exp(-u * u * mix(u < 0.0 ? 90.0 : 30.0, u < 0.0 ? 420.0 : 46.0, uSpear.x) - sq(r / (0.56 * R * max(0.08, 1.0 - 1.7 * abs(u)))));   // the harder the air, the sharper its face
      light = light * (1.0 - 0.38 * uShocks.x * exp(-sq((abs(u) - 0.5) * 4.0))) + uKnot * fade * lens * (1.0 + 0.5 * uSpear.x) / (0.35 + 0.65 * w * w);   // and dimmer half way, where it has cooled
      #if STEPS > 8
        light += mix(uCore, uSheath, 0.6) * fade * mix(0.30, 0.62, uSpear.x) * exp(-sq((r / R - 1.85 * abs(u)) * mix(3.4, 8.5, uSpear.x))) * step(r, w);
      #endif
    }
    #if STEPS > 8
      if (uEdge.y > 0.0 && uShocks.z > 0.02 && r < 1.15 * rim(x)) {
        // thin air: the jet swells off the lip to an edge of its own, a shell of shocked gas round a hollow, streaked from the lip
        float B = rim(x), g = r / B, a = atan(q.y, q.x);
        vec2 st = textureLod(uNoise, vec3(a * 0.95, g * 0.25, x * 0.012 - uClock * 0.8), 0.0).rg - 0.5;
        float shell = exp(-sq((g - 0.95) / 0.09)) * (1.0 + 2.2 * st.x) + 0.10 * (1.0 - smoothstep(0.0, 1.0, g));
        light += uSheath * uShell * shell * exp(-x / (0.55 * uGas.z)) * far * 0.95 / pow(0.55 + B, 1.45) * smoothstep(0.0, 0.7, x);
        // and where the two ducts' jets run into each other, a sheet, brighter than either, and thicker as it goes: seen from behind,
        // where the eye looks along it, a thin one was a bright line ruled down the picture
        float mid = dot(q.xy, vTwin.xy) - vTwin.z;
        light += (uCore * 0.35 + uSheath) * uShocks.z * exp(-sq(mid / (0.20 + 0.11 * x))) * exp(-e * e * 1.9) / (w * sqrt(w)) * exp(-x / (0.30 * uGas.z)) * smoothstep(0.6, 3.0, x) * 0.42 * (1.0 - 0.75 * uShocks.z * uShocks.z);
      }
    #endif
    return light * vJet.y;
  }

  void main() {
    vec3 o = vEye, d = normalize(vHere - o);
    // in and out of the volume: a cylinder, and its ends
    float a = dot(d.xy, d.xy), b = dot(o.xy, d.xy), c = dot(o.xy, o.xy) - uBox.y * uBox.y, in0 = 0.0, out0 = 1e9;
    if (a > 1e-7) { float q = sqrt(max(0.0, b * b - a * c)); in0 = (-b - q) / a; out0 = (-b + q) / a; }
    if (abs(d.z) > 1e-6) { float s = (${(-BELL_IN).toFixed(1)} - o.z) / d.z, e = (uBox.x - o.z) / d.z; in0 = max(in0, min(s, e)); out0 = min(out0, max(s, e)); }
    in0 = max(in0, uClear);
    out0 = min(out0, min(toCraft() / vJet.x, toFloor(o, d, vFloor)));
    if (out0 <= in0) discard;
    // within a cone the bulk widens in, or the outer edge where there is one: past that there is nothing to see
    float s_ = uGas.x <= 1.0 ? 0.045 : uGas.w + 0.02, K = mix(6.8, 2.2, uSpear.x), h0 = 1.0 + s_ * o.z, A = a - K * s_ * s_ * d.z * d.z, B = b - K * h0 * s_ * d.z, C = dot(o.xy, o.xy) - K * h0 * h0, D2 = B * B - A * C;
    if (uEdge.y <= 0.0 && A > 0.0) {
      if (D2 <= 0.0) discard;
      float q = sqrt(D2);
      in0 = max(in0, (-B - q) / A); out0 = min(out0, (-B + q) / A);
      if (out0 <= in0) discard;
    }
    // the samples evenly in angle as seen from the mouth, so that they crowd where the light is, close to it (Kulla and
    // Fajardo's equi-angular sampling)
    float mid = -dot(o, d), away = max(0.35, length(o + d * mid)), g0 = atan((in0 - mid) / away), g1 = atan((out0 - mid) / away), jitter = speck();
    vec3 sum = vec3(0.0);
    for (int i = 0; i < STEPS; i++) {
      float run = away * tan(mix(g0, g1, (float(i) + jitter) / float(STEPS))), dt = (away * away + run * run) / away * (g1 - g0) / float(STEPS);
      step_ = dt;
      vec3 q = o + d * (mid + run), light = gasLight(q);
      // the floor turns the jet along itself: what would be below it lies spread over it, pressed flat (a mirror's image,
      // squashed to half its height)
      if (uLands > 0.5) {
        float wall = min(uBox.y, max(2.75 * bulk(max(q.z, 0.0)), 1.12 * rim(max(q.z, 0.0))));   // gone before the volume's own edge
        light += gasLight(q - (1.0 + 2.1) * (dot(vFloor.xyz, q) - vFloor.w) * vFloor.xyz) * 1.4 * (1.0 - smoothstep(0.55, 1.0, length(q.xy) / wall));
      }
      sum += light * dt;
    }
    gl_FragColor = vec4(sum, 1.0 - exp(-uShocks.w * dot(sum, vec3(0.3, 0.5, 0.2))));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

const smoothOver = (x, a, b) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export class Plumes {
  constructor(steps, depth) {
    this.reach = steps > 8 ? 1 : 0.42;   // how much of the thin far part is drawn: a phone does without most of it
    const g = new THREE.InstancedBufferGeometry(), tube = new THREE.CylinderGeometry(1.03, 1.03, 1, 18, 9, false).translate(0, 0.5, 0).rotateX(Math.PI / 2);
    g.setAttribute('position', tube.attributes.position);
    g.setIndex(tube.index);
    this.place = new THREE.InstancedBufferAttribute(new Float32Array(3 * JETS), 3).setUsage(THREE.DynamicDrawUsage);
    this.way = new THREE.InstancedBufferAttribute(new Float32Array(3 * JETS), 3).setUsage(THREE.DynamicDrawUsage);
    this.size = new THREE.InstancedBufferAttribute(new Float32Array(2 * JETS), 2).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('aPlace', this.place);
    g.setAttribute('aWay', this.way);
    g.setAttribute('aSize', this.size);
    this.geometry = g;
    this.uniforms = {
      ...depth.uniforms, uNoise: { value: noiseBlock() }, uClock: { value: 0 }, uFloor: { value: new THREE.Vector4(0, 1, 0, -1e6) }, uBox: { value: new THREE.Vector2(1, 1) },
      uGas: { value: new THREE.Vector4(1, 1, 1, 0) }, uEdge: { value: new THREE.Vector2() }, uShocks: { value: new THREE.Vector4() }, uSpear: { value: new THREE.Vector2(0, 1) }, uShell: { value: 0 }, uLands: { value: 0 },
      uCore: { value: new THREE.Vector3() }, uKnot: { value: new THREE.Vector3() }, uSheath: { value: new THREE.Vector3() }, uTail: { value: new THREE.Vector3() }, uSpearHue: { value: new THREE.Vector3() },
    };
    this.volume = new Volume(g, { vertexShader: VERT, fragmentShader: FRAG, uniforms: this.uniforms, defines: { STEPS: steps }, blending: THREE.CustomBlending, order: 4 });
    for (const m of [this.volume.outside, this.volume.inside]) Object.assign(m, { blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor });
    this.mesh = this.volume.mesh;
  }

  // jets: [{ p, d, size, power }] in the craft's frame; throttle and the pressure round the mouths give the gas its
  // shape, one for all of them. eye: in the craft's frame; floor: { up, w } there, or null; near: how close to the eye the
  // picture starts, m.
  update(jets, throttle, pressure, clock, eye, floor, near = 1) {
    const lit = jets.filter((j) => j.power > 0.003), e = exhaust(throttle, pressure);
    this.gas = e;
    this.mesh.visible = lit.length > 0 && e.throttle > 0;
    if (!this.mesh.visible) return e;
    const u = this.uniforms, box = plumeBox(e, this.reach), thin = Math.min(1, Math.max(0, Math.log10(Math.max(e.radius, 1)) / 1.3));   // 0 in thick air, 1 in none
    let within = false;
    lit.forEach((j, i) => {
      this.place.setXYZ(i, ...j.p);
      this.way.setXYZ(i, ...j.d);
      this.size.setXY(i, j.size, j.power);
      const q = eye.map((v, k) => v - j.p[k]), x = q[0] * j.d[0] + q[1] * j.d[1] + q[2] * j.d[2], r = Math.hypot(q[0] - x * j.d[0], q[1] - x * j.d[1], q[2] - x * j.d[2]);
      within ||= x > -near && x < box.length * j.size + near && r < Math.min(box.width, Math.max(2.75 * bulk(e, Math.max(0, x / j.size)), 1.12 * rim(e, Math.max(0, x / j.size)))) * j.size * 1.05 + near;
    });
    this.place.needsUpdate = this.way.needsUpdate = this.size.needsUpdate = true;
    this.geometry.instanceCount = lit.length;
    this.volume.within(within);
    u.uClock.value = clock % 1000;
    u.uBox.value.set(box.length, box.width);
    const last = 1 / (1 / Math.max(0.5, 0.95 * e.reach) + 1 / (75 - 50 * thin));   // in thin air the gas cools as it swells, long before any air has mixed in
    u.uGas.value.set(e.mach < 1 ? 1 : Math.max(e.radius, 0.45), Math.max(0.5, e.cell), last, e.spread);
    const end = Math.max(1.02, Math.min(1.35 * e.radius, 60));
    u.uEdge.value.set(end, e.turn > 0 ? Math.tan(Math.min(e.turn, 1.35)) / (end - 1) : 0);
    u.uShocks.value.set(e.cell > 0 ? e.diamonds * (1 - Math.min(1, Math.max(0, (e.cell - 14) / 50))) * Math.min(1, e.throttle * 1.6) : 0, 1 - 0.75 * thin, thin, 0.16 * (1 - thin) ** 2);
    u.uSpear.value.set(e.mach > 1 ? smoothOver(e.radius, 1.35, 0.95) : 0, Math.max(2, 1.25 * e.reach));   // a column no wider than the bell is one the air holds in
    u.uShell.value = thin * Math.max(0, 1 - Math.max(0, thin - 0.62) / 0.3);
    // blue-white, and a paler, more violet light where it is thin; brighter than white, so that it blooms; burnt out orange
    const t = Math.pow(e.throttle, 0.62) * (1 - 0.45 * thin) * (this.reach < 1 ? 0.6 : 1);   // a ghost, where nothing holds it together; and dimmer where each thing is tone-mapped by itself
    u.uCore.value.set(1.7, 2.7, 5.6).multiplyScalar(t * (1 + 0.5 * thin));
    u.uSheath.value.set(0.24 + 0.32 * thin, 0.60, 2.5).multiplyScalar(t * (1 + 0.9 * thin));
    u.uKnot.value.set(7.4, 6.6, 7.6).multiplyScalar(t);
    u.uSpearHue.value.set(0.10, 0.42, 2.9).multiplyScalar(t);
    u.uTail.value.set(0.75 - 0.4 * thin, 0.42, 0.75 + 1.2 * thin).multiplyScalar(t);
    // whether the jet comes down on the floor before it has burnt out
    const j0 = lit[0], sink = floor ? -(floor.up[0] * j0.d[0] + floor.up[1] * j0.d[1] + floor.up[2] * j0.d[2]) : 0, over = floor ? floor.up[0] * j0.p[0] + floor.up[1] * j0.p[1] + floor.up[2] * j0.p[2] - floor.w : 1e9;
    u.uLands.value = over / Math.max(sink + 0.12, 1e-3) < Math.min(box.length, 1.6 * last) ? 1 : 0;
    const f = floor ? [...floor.up, floor.w] : [0, 1, 0, -1e6];
    u.uFloor.value.set(...f);
    return e;
  }

  dispose() { this.volume.dispose(); }
}
export { bulk };
