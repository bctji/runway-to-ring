// The drive's exhaust, and the lift jet's and the roll posts' when the craft is jet-borne: each a volume of glowing gas
// looked through along every pixel's ray, its shape the gas dynamics of fx-math.js: a column pinched by thick air, with
// the shocks standing in it; a long swelling one in thin air; a wide faint fan where there is none. All of them are one
// mesh drawn as many times as there are jets lit, one draw call. MIT.

import * as THREE from 'three';
import { bulk, exhaust, plumeBox } from './fx-math.js';
import { RAY, Volume, noiseBlock } from './fx-volume.js';

const JETS = 5;   // two ducts, the lift jet, two roll posts

const VERT = /* glsl */ `
  attribute vec3 aPlace;     // the mouth, the craft's frame
  attribute vec3 aWay;       // the way the gas goes, a unit vector
  attribute vec2 aSize;      // the jet's size over the drive's own, and its strength
  uniform vec2 uBox;         // length and radius of the volume, m, for a jet of the drive's size
  uniform vec4 uFloor;       // the floor in the craft's frame
  varying vec3 vHere;
  varying vec3 vView;
  flat varying vec3 vEye;
  flat varying vec4 vFloor;
  flat varying vec2 vJet;
  void main() {
    vec3 w = aWay, u = normalize(abs(w.y) < 0.9 ? cross(vec3(0.0, 1.0, 0.0), w) : cross(vec3(1.0, 0.0, 0.0), w)), v = cross(w, u);
    vHere = vec3(position.xy * uBox.y, position.z * uBox.x - 0.06);
    vec4 mv = modelViewMatrix * vec4(aPlace + (u * vHere.x + v * vHere.y + w * vHere.z) * aSize.x, 1.0);
    vView = mv.xyz;
    vec3 eye = (inverse(modelViewMatrix) * vec4(0.0, 0.0, 0.0, 1.0)).xyz - aPlace;
    vEye = vec3(dot(eye, u), dot(eye, v), dot(eye, w)) / aSize.x;
    vFloor = vec4(dot(uFloor.xyz, u), dot(uFloor.xyz, v), dot(uFloor.xyz, w), (uFloor.w - dot(uFloor.xyz, aPlace)) / aSize.x);
    vJet = aSize;
    gl_Position = projectionMatrix * mv;
  }`;

const FRAG = /* glsl */ `
  ${RAY}
  uniform vec2 uBox;
  uniform vec4 uGas;       // the column's radius, a cell's length, how far the glow lasts, the slope it spreads at
  uniform vec2 uShocks;    // how strong the diamonds are, how rough the edge
  uniform vec3 uCore, uKnot, uSheath;
  flat varying vec4 vFloor;
  flat varying vec2 vJet;
  float bulk(float x) {    // fx-math.js, bulk
    if (uGas.x <= 1.0) return mix(1.0, uGas.x, smoothstep(0.0, max(0.5, uGas.y * 0.5), x)) + 0.045 * x;
    float o = 1.0 + x * uGas.w, c = uGas.x;
    return o * c / pow(o * o * o + c * c * c, 0.33333) + 0.02 * x;
  }
  void main() {
    vec3 o = vEye, d = normalize(vHere - o);
    // in and out of the cylinder
    float a = dot(d.xy, d.xy), b = dot(o.xy, d.xy), c = dot(o.xy, o.xy) - uBox.y * uBox.y, in0 = 0.0, out0 = 1e9;
    if (a > 1e-7) { float q = sqrt(max(0.0, b * b - a * c)); in0 = (-b - q) / a; out0 = (-b + q) / a; }
    if (abs(d.z) > 1e-6) { float s = -o.z / d.z, e = (uBox.x - o.z) / d.z; in0 = max(in0, min(s, e)); out0 = min(out0, max(s, e)); }
    in0 = max(in0, 0.0);
    out0 = min(out0, min(toCraft() / vJet.x, toFloor(o, d, vFloor)));
    if (out0 <= in0) discard;
    // the samples go where the light is: about where the ray passes the axis, as wide as the gas is there
    float mid = a > 1e-5 ? clamp(-b / a, in0, out0) : 0.5 * (in0 + out0);
    float half_ = 2.5 * bulk(clamp(o.z + d.z * mid, 0.0, uBox.x)) / sqrt(max(a, 0.004));
    float t0 = max(in0, mid - half_), t1 = min(out0, mid + half_), dt = (t1 - t0) / float(STEPS), jitter = speck();
    vec3 sum = vec3(0.0);
    for (int i = 0; i < STEPS; i++) {
      vec3 q = o + d * (t0 + (float(i) + jitter) * dt);
      float x = max(q.z, 0.0), w = bulk(x), r = length(q.xy);
      vec2 n = texture(uNoise, vec3(q.xy * 0.13 / vJet.x, x * 0.045 - uClock * 1.9)).rg - 0.5;   // it streams: the pattern goes down the jet
      float rough = 1.0 + uShocks.y * (n.x * 1.7 + n.y * 0.7) * smoothstep(0.3, 3.0, x);
      float e = r * rough / w, burn = exp(-x / uGas.z);
      float gas = exp(-e * e * 1.25) / (w * w);
      float mantle = exp(-e * e * 0.42) / (w * w) * smoothstep(0.0, 1.2, x);
      vec3 light = mix(uCore, uSheath, smoothstep(0.0, 0.85, x / uGas.z)) * gas * burn + uSheath * mantle * burn * 0.16;
      if (uShocks.x > 0.01) {
        // the diamonds: a bright double cone where the shocks cross on the axis, blunt ahead and drawn out behind, each
        // fainter than the last, and the oblique shocks between them
        float ph = x / uGas.y - 0.62, k = floor(ph + 0.5), u = ph - k, fade = exp(-max(k, 0.0) * 0.26) * step(-0.5, k) * burn;
        float cone = 1.0 - abs(u) / (u < 0.0 ? 0.17 : 0.34) - r / (0.78 * min(uGas.x, w));
        light += uKnot * uShocks.x * fade * smoothstep(0.0, 0.5, cone);
        light += uSheath * uShocks.x * fade * 0.5 * exp(-pow((r / min(uGas.x, w) - 1.7 * abs(u)) * 5.0, 2.0)) * step(r, w);
      }
      sum += light * dt;
    }
    gl_FragColor = vec4(sum * vJet.y, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

export class Plumes {
  constructor(steps, depth) {
    const g = new THREE.InstancedBufferGeometry(), tube = new THREE.CylinderGeometry(1, 1, 1, 24, 1, false).translate(0, 0.5, 0).rotateX(Math.PI / 2);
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
      uGas: { value: new THREE.Vector4(1, 1, 1, 0) }, uShocks: { value: new THREE.Vector2() },
      uCore: { value: new THREE.Vector3() }, uKnot: { value: new THREE.Vector3() }, uSheath: { value: new THREE.Vector3() },
    };
    this.volume = new Volume(g, { vertexShader: VERT, fragmentShader: FRAG, uniforms: this.uniforms, defines: { STEPS: steps }, order: 4 });
    this.mesh = this.volume.mesh;
  }

  // jets: [{ p, d, size, power }] in the craft's frame; throttle and the pressure round the mouths give the gas its
  // shape, one for all of them. eye: in the craft's frame; floor: { up, w } there, or null.
  update(jets, throttle, pressure, clock, eye, floor) {
    const lit = jets.filter((j) => j.power > 0.003), e = exhaust(throttle, pressure);
    this.gas = e;
    this.mesh.visible = lit.length > 0 && e.throttle > 0;
    if (!this.mesh.visible) return e;
    const u = this.uniforms, box = plumeBox(e), thin = Math.min(1, Math.max(0, Math.log10(Math.max(e.radius, 1)) / 1.3));   // 0 in thick air, 1 in none
    let within = false;
    lit.forEach((j, i) => {
      this.place.setXYZ(i, ...j.p);
      this.way.setXYZ(i, ...j.d);
      this.size.setXY(i, j.size, j.power);
      const q = eye.map((v, k) => v - j.p[k]), x = q[0] * j.d[0] + q[1] * j.d[1] + q[2] * j.d[2], r = Math.hypot(q[0] - x * j.d[0], q[1] - x * j.d[1], q[2] - x * j.d[2]);
      within ||= x > -1.5 && x < box.length * j.size + 1.5 && r < box.width * j.size * 1.05 + 1.5;
    });
    this.place.needsUpdate = this.way.needsUpdate = this.size.needsUpdate = true;
    this.geometry.instanceCount = lit.length;
    this.volume.within(within);
    u.uClock.value = clock % 1000;
    u.uBox.value.set(box.length, box.width);
    const last = 1 / (1 / Math.max(0.5, 0.95 * e.reach) + 1 / 75);
    u.uGas.value.set(e.mach < 1 ? 1 : Math.max(e.radius, 0.45), Math.max(0.5, e.cell), last, e.spread);
    u.uShocks.value.set(e.cell > 0 ? e.diamonds * (1 - Math.min(1, Math.max(0, (e.cell - 14) / 60))) * Math.min(1, e.throttle * 1.6) : 0, 1 - 0.75 * thin);
    // blue-white, and a paler, more violet light where it is thin; brighter than white, so that it blooms
    const t = Math.pow(e.throttle, 0.85);
    u.uCore.value.set(2.6, 3.7, 6.2).multiplyScalar(t * (1 + 0.5 * thin));
    u.uSheath.value.set(0.34 + 0.25 * thin, 0.72, 2.3).multiplyScalar(t * (1 + 0.9 * thin));
    u.uKnot.value.set(6.4, 6.0, 7.6).multiplyScalar(t);
    const f = floor ? [...floor.up, floor.w] : [0, 1, 0, -1e6];
    u.uFloor.value.set(...f);
    return e;
  }

  dispose() { this.volume.dispose(); }
}
export { bulk };
