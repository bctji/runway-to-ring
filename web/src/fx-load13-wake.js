// Water shed into the moving air, in the frame where each sample was
// left. Each length is a small volume with its own axis and cross-section.
// The camera can see it across, along or from within. No facing sprites.
// The two wings and their four streams share one instanced draw. MIT.

import * as THREE from 'three';
import { smooth } from './craft-mesh.js';
import { RAY, noiseBlock } from './fx-volume.js';

const VERT = /* glsl */ `
  attribute vec4 aNew, aOld;        // centre in scene metres, age
  attribute vec4 aVane;             // up at emission, signed stream kind
  attribute vec4 aWater;            // new/old amounts, distance and interval
  varying vec3 vHere, vView;
  flat varying vec3 vEye;
  flat varying vec4 vWater, vShape;
  flat varying vec2 vAge;
  void main() {
    vec3 back = aOld.xyz - aNew.xyz;
    float span = max(length(back), 0.0001);
    back /= span;
    vec3 seed = abs(dot(aVane.xyz, back)) > 0.995
      ? (abs(back.x) > 0.8 ? vec3(0,1,0) : vec3(1,0,0)) : aVane.xyz;
    vec3 across = normalize(cross(seed, back)), up = cross(back, across);
    mat3 basis = mat3(across, up, back);
    vAge = max(vec2(0.0), vec2(aNew.w, aOld.w));
    vec2 r = abs(aVane.w) < 1.5 ? 0.155 + 0.52 * sqrt(vAge) : 0.33 + 0.65 * sqrt(vAge);
    r += 0.13 * vAge;
    float width = 4.6 * max(r.x, r.y);
    vHere = vec3(position.xy * width, (position.z + 0.5) * span);
    vec4 mv = modelViewMatrix * vec4(aNew.xyz + basis * vHere, 1.0);
    vView = mv.xyz;
    vec3 origin = (inverse(modelViewMatrix) * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
    vEye = (origin - aNew.xyz) * basis;
    vWater = aWater;
    vShape = vec4(r, span, aVane.w);
    gl_Position = projectionMatrix * mv;
  }
`;

const FRAG = /* glsl */ `
  ${RAY}
  flat varying vec4 vWater, vShape;
  flat varying vec2 vAge;
  uniform vec3 uWhite;
  void main() {
    vec3 o = vEye, d = normalize(vHere - o);
    float a = uClear, b = toCraft();
    if (abs(d.z) < 1e-6) {
      if (o.z < 0.0 || o.z > vShape.z) discard;
    } else {
      float p = -o.z / d.z, q = (vShape.z - o.z) / d.z;
      a = max(a, min(p, q));
      b = min(b, max(p, q));
    }
    // Intersect the ray with the round tube. The outer box only limits
    // fragment work. Its flat sides do not decide the water density.
    float k = max(dot(d.xy, d.xy), 1e-8);
    float nose = -dot(o.xy, d.xy) / k;
    vec2 crossAt = o.xy + nose * d.xy;
    float reach = sq(2.3 * max(vShape.x, vShape.y)) - dot(crossAt, crossAt);
    if (reach <= 0.0) discard;
    float halfWay = sqrt(reach / k);
    a = max(a, nose - halfWay);
    b = min(b, nose + halfWay);
    if (b <= a) discard;
    float ds = (b - a) * 0.2, wet = 0.0, silver = 0.0;
    float outer = abs(vShape.w) < 1.5 ? 1.0 : 0.0;
    for (int i = 0; i < 5; i++) {
      vec3 p = o + d * (a + (float(i) + 0.5) * ds);
      float f = clamp(p.z / vShape.z, 0.0, 1.0);
      float radius = mix(vShape.x, vShape.y, f);
      vec2 r = vec2(sign(vShape.w) * p.x, p.y) / radius;
      float track = (vWater.z + f * vWater.w) * (1.0 / 96.0);
      float roll = 6.2831853 * ((3.0 + outer) * track - mix(vAge.x, vAge.y, f) * 1.65);
      vec2 axis = vec2(cos(roll), sin(roll));
      vec2 spiral = vec2(dot(r, axis), dot(r, vec2(-axis.y, axis.x)));
      vec2 n = textureLod(uNoise, vec3(spiral * 0.115 + vec2(0.42,0.16), 3.0 * track), 0.0).rg;
      vec2 e = spiral - (n - 0.5) * 0.5;
      float r2 = dot(e, e);
      float filament = exp(-3.7 * r2);
      float coil = exp(-9.0 * dot(e - vec2(0.65,0.0), e - vec2(0.65,0.0)));
      float fringe = exp(-1.12 * r2) * smoothstep(0.25, 0.65, n.x + n.y * 0.12);
      float rho = (filament + 0.59 * coil + 0.45 * fringe) * (0.51 + 1.05 * n.x);
      float tau = rho * ds / radius * mix(vWater.x, vWater.y, f);
      wet += tau;
      silver += tau * (0.58 + 0.60 * filament + 0.26 * n.y);
    }
    if (wet < 0.003) discard;
    gl_FragColor = vec4(uWhite * (silver / wet), 1.0 - exp(-wet));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    gl_FragColor.rgb *= gl_FragColor.a;
  }
`;

// Same bound as the two pairs of tracks in fx.js. Geometry and buffers
// persist across frames, even when flying through air too dry for a trail.
export const SAMPLES13 = 78;

function channel() {
  return new THREE.InstancedBufferAttribute(new Float32Array(4 * 4 * SAMPLES13), 4)
    .setUsage(THREE.DynamicDrawUsage);
}

export class Wake13 {
  constructor(depth) {
    const box = new THREE.BoxGeometry(1, 1, 1);
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', box.attributes.position);
    g.setIndex(box.index);
    this.channels = [channel(), channel(), channel(), channel()];
    [this.fresh, this.old, this.vane, this.water] = this.channels;
    g.setAttribute('aNew', this.fresh);
    g.setAttribute('aOld', this.old);
    g.setAttribute('aVane', this.vane);
    g.setAttribute('aWater', this.water);
    g.instanceCount = 0;
    this.uniforms = { ...depth.uniforms, uNoise: { value: noiseBlock() }, uWhite: { value: new THREE.Vector3() } };
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: FRAG, uniforms: this.uniforms,
      side: THREE.BackSide, transparent: true, depthWrite: false, depthTest: true,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
    }));
    this.mesh.name = 'wing.vortices';
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 4;
    this.mesh.visible = false;
  }

  begin(white) {
    this.count = 0;
    this.uniforms.uWhite.value.set(...white).multiplyScalar(1.55);
  }

  // Points run from the real tip (or strake) back into its own history.
  // They carry the aircraft's up direction when each was shed. The wake
  // drops away slightly in that direction even after the aircraft rolls.
  strand(points, side, outer) {
    let prev;
    for (const q of points) {
      if (q.age > 1.6 || q.age < -1e-6 || this.count >= 4 * SAMPLES13) break;
      const age = Math.max(q.age, 0), fade = smooth(outer ? 1.54 : 1.22, 0.06, age);
      const drop = -age * (outer ? 1.75 : 1.25);
      const p = q.p.map((x, k) => x + drop * q.up[k]);
      const amount = q.power * fade * (outer ? 1.0 : 0.74) / (1 + 1.4 * age);
      if (prev && (amount > 0.005 || prev.amount > 0.005)) {
        const dx = prev.p[0] - p[0], dy = prev.p[1] - p[1], dz = prev.p[2] - p[2];
        if (dx * dx + dy * dy + dz * dz > 0.0001) {
          const i = this.count++;
          this.fresh.setXYZW(i, ...prev.p, prev.q.age);
          this.old.setXYZW(i, ...p, age);
          this.vane.setXYZW(i, ...prev.q.up, side * (outer ? 1 : 2));
          this.water.setXYZW(i, prev.amount, amount, prev.q.along % 96, q.along - prev.q.along);
        }
      }
      prev = { p, amount, q };
    }
  }

  end() {
    const g = this.mesh.geometry;
    g.instanceCount = this.count;
    this.mesh.visible = this.count > 0;
    if (!this.mesh.visible) return;
    for (const c of this.channels) {
      c.clearUpdateRanges();
      c.addUpdateRange(0, this.count * 4);
      c.needsUpdate = true;
    }
  }

  dispose() {
    this.mesh.parent?.remove(this.mesh);
    this.mesh.material.dispose();
    this.mesh.geometry.dispose();
  }
}
