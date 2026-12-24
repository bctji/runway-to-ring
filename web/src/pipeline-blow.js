// A blast wave, seen: thin shells of pressed air that bend the light behind them, and what the picture does as one goes over
// the eye. One pass over the finished scenes, before the glow and the tone curve; pipeline.js makes it only in the frames that
// ask for it, so it is nothing at all the rest of the time. At low it works on a copy of the canvas.
//
// A shell is a sphere, and all there is to know of a ray and a sphere is how near the ray comes to its middle, b, against its
// radius, r. Where the step in the air's index is met at a slant, light is turned by the step times the tangent of that slant
// (Snell's law for a thin step), and the slant's sine is b / r: nothing through the middle, and everything at the rim, where
// the ray runs along the shell. So the rim is a line, dark ahead and bright within as a shadowgraph has it, with the world
// behind it pulled aside; and an eye the shell has gone over sees no rim, for no ray it has runs along it. That comes of itself:
// the ring opens round the picture, passes its edges, and is gone as the blow is felt. How hard the light bends, and how
// bright a rim is, are chosen, and far stronger than life (README, What is stronger than life). The sums are fx-math.js's
// (graze, kick). MIT.

import * as THREE from 'three';
import { BLOW_LASTS, kick } from './fx-math.js';

export const SHELLS = 4, BLOWS = 2;
const FRAG = /* glsl */ `
  uniform sampler2D uFrame;
  uniform vec2 uTan;               // of half the lens, across and up
  uniform float uPixel;            // rad: a pixel at the picture's middle
  uniform vec4 uShell[${SHELLS}];  // the middle, the camera's axes, m, and the radius
  uniform vec2 uHow[${SHELLS}];    // how hard, and how thick, m
  uniform vec4 uFloor;             // the ground's up, the camera's axes, and the eye's height over it, m
  uniform vec4 uBlow[${BLOWS}];    // where it came from, the picture's own -1 to 1; how far on its ring is; how hard (0: none)
  uniform vec3 uKick[${BLOWS}];    // kick()'s, by its age
  uniform vec3 uLight;             // what a rim shines with
  uniform vec3 uSun;               // the way to the Sun, the camera's axes
  uniform int uReads;              // how many times the picture is read along a smear
  varying vec2 vUv;
  float sq(float x) { return x * x; }
  // The air a shell runs through is never quite even: a slow swell round it, -1 to 1, fixed to the shell.
  float swell(vec3 n, float k) { return sin(dot(n, vec3(3.1, 5.3, 4.1)) * k + 1.3) * sin(dot(n, vec3(-4.7, 2.9, 3.7)) * k + 4.1) * 0.6 + sin(dot(n, vec3(7.9, -6.1, 5.9)) * k) * 0.4; }
  void main() {
    vec2 p = vUv * 2.0 - 1.0, wide = vec2(uTan.x / uTan.y, 1.0), aside = vec2(0.0), smear = vec2(0.0);   // in shares of half the picture's height
    vec3 d = normalize(vec3(p * uTan, -1.0)), glow = vec3(0.0);
    float shade = 1.0, down = dot(d, uFloor.xyz), ground = down < -1e-4 ? uFloor.w / -down : 1e9;
    for (int i = 0; i < ${SHELLS}; i++) {
      float k = uHow[i].x;
      if (k <= 0.0) continue;
      vec3 c = uShell[i].xyz;
      float r = uShell[i].w, along = dot(c, d), b = sqrt(max(0.0, dot(c, c) - along * along)), w = max(uHow[i].y, 2.2 * uPixel * max(along, 0.35 * length(c)));
      vec3 out_ = (d * along - c) / max(b, 1e-3);   // the way out of the shell, where the ray comes nearest its middle
      b += 0.05 * w * swell(out_, 1.4);
      float u = (r - b) / w, depth = sqrt(max(0.0, r * r - b * b)), far = along + depth, first = along - depth > 0.0 ? along - depth : far;
      if (u < -2.5 || far <= 0.0) continue;
      float seen = k * smoothstep(0.0, 0.02 * first + 2.0 * w, ground - first) * smoothstep(0.0, 3.0 * w, far);   // what is under the ground, or behind the eye, is not seen
      if (seen <= 0.002) continue;
      vec2 way = out_.xy / max(length(out_.xy), 1e-4);
      aside -= way * 0.115 * seen * (u < 0.0 ? exp(-3.0 * u * u) : exp(-u / 3.5) / sqrt(1.0 + 1.6 * u));
      // the rim itself is a hair's breadth: a dark line where the shell is and a brilliant one just within it; behind them the
      // shell is glass, a breath of light on it that gathers toward the rim
      float line = max(0.10 * w, 1.1 * uPixel * max(along, 0.35 * length(c))), e = (r - b) / line;
      float bright = exp(-0.5 * (e - 1.6) * (e - 1.6)) + 0.28 * exp(-abs(e - 1.6) / 5.0) * step(0.0, e), dark = exp(-0.35 * (e + 1.2) * (e + 1.2));
      bright *= (0.42 + 0.95 * sq(0.5 + 0.5 * dot(out_, uSun))) * (0.86 + 0.30 * swell(out_, 2.1));   // it has its light from the Sun, and not all of it alike
      shade *= 1.0 - 0.70 * seen * dark;
      glow += uLight * seen * (bright + (u > 0.0 ? 0.075 * pow(min(b / r, 1.0), 5.0) * exp(-u / 30.0) : 0.0));
    }
    for (int i = 0; i < ${BLOWS}; i++) {
      float k = uBlow[i].w;
      if (k <= 0.0) continue;
      vec2 q = (p - uBlow[i].xy) * wide;
      float R = length(q), x = (R - uBlow[i].z) * 4.0;
      aside -= q * uKick[i].x * k;                                                        // thrown out from where it came, and back
      aside += q / max(R, 1e-3) * k * 0.075 * uKick[i].y * 7.7 * (-2.33 * x * exp(-x * x));   // the ring of it running on over the picture
      smear += q / max(R, 1e-3) * min(R, 1.5) * uKick[i].y * k;
      shade *= 1.0 + uKick[i].z * k;
    }
    vec3 c;
    float moved = dot(aside, aside) + dot(smear, smear);
    if (moved < 1e-9) c = texture2D(uFrame, vUv).rgb;
    else {
      // read along the way it is smeared, red from its near end and blue from its far one, as a glass splits them
      vec3 sum = vec3(0.0), share = vec3(0.0);
      for (int i = 0; i < 12; i++) {
        if (i >= uReads) break;
        float s = (float(i) + 0.5) / float(uReads);
        vec3 a = clamp(1.4 - abs(s * 2.0 - vec3(0.0, 1.0, 2.0)) * 1.2, 0.0, 1.0);
        vec2 at = vUv + (aside * (0.90 + 0.20 * s) - smear * (s - 0.15)) * 0.5 / wide;
        sum += textureLod(uFrame, clamp(at, vec2(0.0015), vec2(0.9985)), 0.0).rgb * a;
        share += a;
      }
      c = sum / share;
    }
    gl_FragColor = vec4(c * shade + glow, 1.0);
  }`;

const V4 = (n) => Array.from({ length: n }, () => new THREE.Vector4());

export class Blow {
  constructor() {
    this.copy = null;      // the canvas's, where the tier draws straight to it
    this.uniforms = {
      uFrame: { value: null }, uTan: { value: new THREE.Vector2(1, 1) }, uPixel: { value: 1e-3 }, uShell: { value: V4(SHELLS) }, uHow: { value: Array.from({ length: SHELLS }, () => new THREE.Vector2()) },
      uFloor: { value: new THREE.Vector4(0, 1, 0, 1e9) }, uBlow: { value: V4(BLOWS) }, uKick: { value: Array.from({ length: BLOWS }, () => new THREE.Vector3()) }, uLight: { value: new THREE.Vector3(1, 1, 1) }, uSun: { value: new THREE.Vector3(0, 1, 0) }, uReads: { value: 3 },
    };
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
      uniforms: this.uniforms, depthTest: false, depthWrite: false, toneMapped: false, blending: THREE.NoBlending,
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: FRAG,
    }));
    quad.frustumCulled = false;
    this.scene = new THREE.Scene();
    this.scene.add(quad);
    this.quad = quad;
    this.eye = new THREE.Camera();
  }

  // Whether these ask for anything: shells or blows with any strength to them.
  static asked(shells, blows) { return shells.some((s) => s.k > 0.002 && s.r > 0) || blows.some((b) => b.k > 0.002 && b.age >= 0 && b.age <= BLOW_LASTS); }

  // From `frame`, the picture as a texture, into `target` (null: the canvas), as `camera` saw it. hdr: the picture is in light,
  // not yet as the screen has it. floor: { up, h } the ground's up, three.js axes, and the eye's height over it, or null; sun: the way to it, three.js axes; light: the
  // day's, 1 at noon.
  draw(renderer, frame, target, camera, { shells = [], blows = [], floor = null, sun = [0, 1, 0], light = 1, hdr = true }) {
    const u = this.uniforms, back = camera.quaternion.clone().invert(), v = new THREE.Vector3(), t = Math.tan((camera.fov * Math.PI) / 360), high = frame.image?.height || renderer.domElement.height;
    u.uFrame.value = frame;
    u.uTan.value.set(t * camera.aspect, t);
    u.uPixel.value = (2 * t) / high;
    u.uShell.value.forEach((s, i) => {
      const from = shells[i];
      if (!from || !(from.r > 0)) { u.uHow.value[i].set(0, 1); return; }
      v.set(...from.c).sub(camera.position).applyQuaternion(back);
      s.set(v.x, v.y, v.z, from.r);
      u.uHow.value[i].set(Math.min(1, Math.max(0, from.k)), Math.max(0.05, from.w ?? 3));
    });
    if (floor) { v.set(...floor.up).applyQuaternion(back); u.uFloor.value.set(v.x, v.y, v.z, Math.max(0, floor.h)); } else u.uFloor.value.set(0, 1, 0, 1e9);
    let smeared = false;
    u.uBlow.value.forEach((b, i) => {
      const from = blows[i], on = from && from.k > 0 && from.age >= 0 && from.age <= BLOW_LASTS, k = kick(on ? from.age : -1);
      b.set(on ? from.x : 0, on ? from.y : 0, on ? 0.2 + 9 * from.age : 0, on ? Math.min(1.4, from.k) : 0);
      u.uKick.value[i].set(k.throw_, k.smear, k.lift);
      smeared ||= on && k.smear * from.k > 0.004;
    });
    u.uReads.value = smeared ? (hdr ? 12 : 7) : 3;
    u.uSun.value.set(...sun).applyQuaternion(back);
    u.uLight.value.setScalar(light * (hdr ? 2.4 : 0.55));
    renderer.setRenderTarget(target);
    renderer.render(this.scene, this.eye);
  }

  // The canvas as it stands, as a texture.
  canvas(renderer) {
    const w = renderer.domElement.width, h = renderer.domElement.height;
    if (!this.copy || this.copy.image.width !== w || this.copy.image.height !== h) {
      this.copy?.dispose();
      this.copy = new THREE.FramebufferTexture(w, h);
      this.copy.minFilter = this.copy.magFilter = THREE.LinearFilter;
    }
    renderer.copyFramebufferToTexture(this.copy);
    return this.copy;
  }

  dispose() { this.copy?.dispose(); this.copy = null; this.quad.geometry.dispose(); this.quad.material.dispose(); }
}
