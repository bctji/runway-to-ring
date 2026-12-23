// The entry's fire: the air behind the bow shock, hot enough to shine, wrapped close round the windward side, brightest
// at the nose and the edges the air meets square; and what pours off behind, two sheets from the wings' edges that
// close in a neck a length back and run on as a streaming wake. One volume in the craft's frame, looked through pixel
// by pixel, its strength and its colours from the core's heating (fx-math.js, sheath). MIT.

import * as THREE from 'three';
import { SPAN_AT } from './fx-mist.js';
import { RAY, Volume, noiseBlock } from './fx-volume.js';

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

const FRAG = /* glsl */ `
  ${RAY}
  ${SPAN_AT}
  uniform vec3 uLow, uHigh, uFlow, uHot, uRim;
  uniform float uStrength;
  // The craft as a slab, near enough for its glow: how far out of it q is, and the way out.
  vec4 offCraft(vec3 q) {
    float s = spanAt(clamp(q.x, -15.4, 15.99)), side = abs(q.z) - s, fore = q.x - 15.9, aft = -15.4 - q.x;
    float body = 2.3 * sqrt(max(0.0, 1.0 - q.z * q.z / 4.4)) * step(q.x, 12.5), top = q.y - (-0.35 + body), low = -0.95 - q.y;
    vec3 out_ = vec3(max(fore, 0.0) - max(aft, 0.0) + max(side, 0.0) * 0.27, max(top, 0.0) - max(low, 0.0), sign(q.z) * max(side, 0.0));
    float far = length(out_);
    if (far < 1e-3) return vec4(0.0, q.y > -0.6 ? 1.0 : -1.0, 0.0, 0.0);
    return vec4(out_ / far, far);
  }
  void main() {
    vec3 o = vEye, d = normalize(vHere - o), inv = 1.0 / (d + vec3(1e-7));
    vec3 a = (uLow - o) * inv, b = (uHigh - o) * inv, lo = min(a, b), hi = max(a, b);
    float t0 = max(0.0, max(lo.x, max(lo.y, lo.z))), t1 = min(min(hi.x, min(hi.y, hi.z)), toCraft());
    if (t1 <= t0) discard;
    float dt = (t1 - t0) / float(STEPS), t = t0 + dt * speck(), run = uClock * 90.0;
    vec3 sum = vec3(0.0);
    for (int i = 0; i < STEPS; i++, t += dt) {
      vec3 q = o + d * t;
      vec4 off = offCraft(q);
      // the layer: square to the air it is hottest; it thickens back along the craft as the shock stands further off
      float square_ = clamp(-dot(off.xyz, uFlow), 0.0, 1.0), thick = 0.34 + 0.030 * (16.0 - q.x);
      float layer = exp(-off.w / (thick * (0.45 + 0.9 * square_))) * (0.02 + square_ * square_);
      layer *= 1.0 + 1.6 * smoothstep(11.0, 16.0, q.x);
      // what streams away: this point carried back up the air to the plane of the wings
      float up = max(uFlow.y, 0.12), back = (q.y + 0.5) / up;
      float wake = 0.0;
      if (back > 0.0) {
        vec3 p = q - uFlow * back;
        float edge = min(min(spanAt(p.x) - abs(p.z), (p.x + 15.6) * up), (16.0 - p.x)), draw_ = 0.115 * back;   // it closes in as it goes
        vec3 along = vec3(dot(q, uFlow) * 0.0065 - run * 0.0060, p.x * 0.055, p.z * 0.075);
        vec2 n = texture(uNoise, along).rg, f = texture(uNoise, along * vec3(2.7, 2.9, 2.6)).rg;
        float ribs = smoothstep(0.30, 0.78, n.x * 0.75 + f.x * 0.35);
        float sheet = exp(-pow((edge - draw_) / (0.55 + 0.045 * back), 2.0));
        float middle = smoothstep(draw_ - 0.5, draw_ + 5.0, edge) * smoothstep(10.0, 34.0, back) * 0.32;
        wake = (sheet * 0.55 + middle) * ribs * exp(-back / 40.0) * smoothstep(0.0, 1.5, back);
      }
      float hot = layer * 1.15;
      sum += (uHot * hot * (1.0 + hot) + uRim * (layer * 0.45 + wake)) * dt;
    }
    float quiver = 1.0 + 0.10 * (texture(uNoise, vec3(uClock * 0.9, 0.3, uClock * 0.37)).r - 0.5);
    gl_FragColor = vec4(sum * uStrength * quiver, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

export class Sheath {
  constructor(steps, depth) {
    this.uniforms = {
      ...depth.uniforms, uNoise: { value: noiseBlock() }, uClock: { value: 0 }, uLow: { value: new THREE.Vector3() }, uHigh: { value: new THREE.Vector3() },
      uFlow: { value: new THREE.Vector3(-1, 0, 0) }, uHot: { value: new THREE.Vector3() }, uRim: { value: new THREE.Vector3() }, uStrength: { value: 0 },
    };
    this.volume = new Volume(new THREE.BoxGeometry(1, 1, 1), { vertexShader: VERT, fragmentShader: FRAG, uniforms: this.uniforms, defines: { STEPS: steps }, order: 4 });
    this.mesh = this.volume.mesh;
  }

  // glow: sheath's; flow: the air's way past the craft, the craft's frame; eye: in that frame.
  update(glow, flow, clock, eye) {
    this.mesh.visible = glow.strength > 0.004;
    if (!this.mesh.visible) return;
    const u = this.uniforms, far = 16 + 52 * glow.strength;   // how far back the wake is drawn
    const at = (k, lo, hi) => [Math.min(lo, lo + flow[k] * far), Math.max(hi, hi + flow[k] * far)];
    const x = at(0, -18, 17.5), y = at(1, -3.4, 3.2), z = at(2, -10.6, 10.6);
    u.uLow.value.set(x[0], y[0], z[0]);
    u.uHigh.value.set(x[1], y[1], z[1]);
    u.uFlow.value.set(...flow);
    u.uClock.value = clock % 1000;
    u.uHot.value.set(...glow.core).multiplyScalar(1.7);
    u.uRim.value.set(...glow.edge).multiplyScalar(0.95);
    u.uStrength.value = glow.strength;
    this.volume.within(eye[0] > x[0] - 1 && eye[0] < x[1] + 1 && eye[1] > y[0] - 1 && eye[1] < y[1] + 1 && eye[2] > z[0] - 1 && eye[2] < z[1] + 1);
  }

  dispose() { this.volume.dispose(); }
}
