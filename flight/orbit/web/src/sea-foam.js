// sea-foam.js — the foam: born where the surface folds over on a crest, and left behind on the water as the crest goes on, first white and whole, then
// lace, then nothing. Two square maps of it lie under the eye, one fine and one wide, each texel at a place of its own on the water that does not
// move with the eye: as the eye goes on, the far side of the square comes round to the near. The place is the water's, not the ground's: where the
// great wave has lifted the water and carried it on, its foam goes with it, up the face and over. Whatever else stirs the water, a leg it runs
// past, a hull, a jet, is put in as a place, a width and how much. MIT.
//
// A texel new to the map is given what the last seconds would have left there, by looking back at the waves as they were then; so a place comes
// into view with its foam on it, and a flight begun anywhere has the same sea as one flown there. What the map holds goes by the flight's time.

import * as THREE from 'three';
import { SEA_WAVES, WAVE } from './sea-level.js';

export const FOAM = { across: [0.8, 4.4], fresh: 1.2, old: 7.5, stirs: 24 };   // m a texel, fine and wide; s: how long the white lasts, and the lace
const f = (x) => { const t = String(x); return /[.e]/.test(t) ? t : `${t}.0`; };

// WAVES: sea-water.js's functions of the waves and the great wave (uWave, uGreat, seaShare, greatHigh, ...), given by whoever makes the map
const fragment = (WAVES, SMALL) => /* glsl */ `
  precision highp float;
  precision highp int;
  uniform sampler2D uWas;
  uniform vec2 uFirst;            // m from the eye's place on the water to the map's first texel's middle, east and north
  uniform vec2 uStart;            // which texel that is
  uniform vec2 uMoved;            // how many texels the map has gone on since it was last drawn
  uniform float uAcross;          // m a texel
  uniform float uSince;           // s since then; under nought, all of it is new
  uniform float uTurns[${SEA_WAVES}];
  uniform vec4 uStir[${FOAM.stirs}];   // where the water is stirred, from the eye's place on it; m across; how much
  uniform float uStirs;
  uniform float uTime;
  uniform highp sampler3D uGrain;
  ${WAVES}
  ${SMALL}
  layout(location = 0) out vec4 o;

  // How far the solid waves fold the surface at g, on the water, so many seconds ago: k a cos, summed.
  float folded(vec2 g, float ago) {
    float ck = 0.0;
    for (int i = 0; i < WAVES; i++) { float k = length(uWave[i].xy); ck += k * uWave[i].z * cos(dot(uWave[i].xy, g) + uWave[i].w + uTurns[i] * ago); }
    return ck;
  }
  void main() {
    vec2 p = gl_FragCoord.xy - 0.5, n = vec2(N), at = mod(p - uStart, n), g = uFirst + at * uAcross;
    // the great wave there: how far ahead of its crest, in its own lengths, with the water it has carried on taken back
    float on = 9.0, lifted = 0.0;
    vec2 q = vec2(1e6);
    if (uGreat.z > 0.0) {
      vec2 l = alongAside(g);
      q = l;
      for (int i = 0; i < 4; i++) {   // Newton's: where what has been carried so far now is
        lifted = greatHigh(q, on);
        float th = tanh(clamp(on, -9.0, 9.0));
        q.x -= (q.x - greatCarried(on, q.y) - l.x) / (1.0 + max(uGreat.z, 0.0) * ${f((1 / 150).toFixed(6))} * (1.0 - th * th));
      }
      lifted = greatHigh(q, on);
    }
    float much = seaShare(g), small = smallFold(g, uAcross), steep = 1.0 + max(lifted, 0.0) * 0.011;   // on the great wave they are drawn together, and break the sooner
    float now = smoothstep(0.34, 0.50, much * (2.2 * folded(g, 0.0) * steep + small * mix(1.0, steep, 0.5)));
    // its crest: spilling here and there along it in the deep, all of it where it breaks
    if (uGreat.z > 20.0 && abs(on) < 3.0) {
      float along = textureLod(uGrain, vec3(q.y / 740.0, uTime * 0.011, 0.3), 0.0).r, fine = textureLod(uGrain, vec3(q.y / 97.0, q.x / 60.0, uTime * 0.05), 0.0).b;
      float spills = smoothstep(0.62 - 0.75 * uGreat.w, 0.86 - 0.75 * uGreat.w, along) * smoothstep(0.20, 0.55, fine + 0.6 * uGreat.w);
      now = max(now, spills * smoothstep(0.17 + 0.9 * uGreat.w, 0.02, on) * smoothstep(-0.10, -0.01, on));
    }
    for (int i = 0; i < ${FOAM.stirs}; i++) {
      if (float(i) >= uStirs) break;
      vec4 s = uStir[i];
      vec2 d = g - s.xy;
      float r2 = dot(d, d) / (s.z * s.z);
      if (r2 < 4.0) now = max(now, s.w * exp(-r2 * 1.4) * (0.45 + 0.9 * textureLod(uGrain, vec3(g / 9.0 + 0.5, uTime * 0.21), 0.0).b));
    }
    vec2 back = at + uMoved;      // where it lay in the map as it was
    bool known = uSince >= 0.0 && back.x >= 0.0 && back.y >= 0.0 && back.x < n.x && back.y < n.y;
    vec2 was = vec2(0.0);
    if (known) was = texelFetch(uWas, ivec2(p), 0).rg * vec2(exp(-uSince / ${f(FOAM.fresh)}), exp(-uSince / ${f(FOAM.old)}));
    else for (int i = 1; i < 7; i++) {   // what the last seconds would have left
      float ago = float(i) * 1.6, b = smoothstep(0.30, 0.46, much * (2.2 * folded(g, ago) * steep + small * 0.7));
      was = max(was, b * vec2(exp(-ago / ${f(FOAM.fresh)}), 0.9 * exp(-ago / ${f(FOAM.old)})));
    }
    float fresh = max(was.x, now);
    o = vec4(fresh, max(was.y, 0.92 * fresh), 0.0, 1.0);
  }
`;

export class FoamMap {
  // water: the sea's uniforms (sea-water.js); glsl: { waves, small }: its functions' text; own: what the small waves' text reads
  constructor(water, grain, glsl, own, n = 512) {
    this.n = n;
    const target = (k, i) => { const t = new THREE.WebGLRenderTarget(n, n, { type: THREE.HalfFloatType, format: THREE.RGFormat, depthBuffer: false, stencilBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, generateMipmaps: false }); t.texture.name = `orbit.sea.foam.${k}.${i}`; return t; };
    this.levels = FOAM.across.map((across, k) => ({ across, a: target(k, 0), b: target(k, 1), first: null, t: null }));
    const names = ['uWave', 'uSeaEye', 'uGreat', 'uGreatLong', 'uDrawLong'];
    this.uniforms = {
      ...Object.fromEntries(names.map((k) => [k, water[k]])), ...own, uGrain: grain, uWas: { value: null }, uFirst: { value: new THREE.Vector2() }, uStart: { value: new THREE.Vector2() }, uMoved: { value: new THREE.Vector2() },
      uAcross: { value: 1 }, uSince: { value: -1 }, uTurns: { value: new Float32Array(SEA_WAVES) }, uStir: { value: Array.from({ length: FOAM.stirs }, () => new THREE.Vector4()) }, uStirs: { value: 0 }, uTime: { value: 0 },
    };
    this.material = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: 'void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: fragment(glsl.waves, glsl.small), uniforms: this.uniforms, defines: { N: n }, depthTest: false, depthWrite: false, blending: THREE.NoBlending, toneMapped: false });
    this.mesh = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)), this.material);
    this.mesh.frustumCulled = false;
    this.scene = new THREE.Scene();
    this.scene.add(this.mesh);
    this.camera = new THREE.Camera();
  }

  turns(waves) { for (let i = 0; i < SEA_WAVES; i++) this.uniforms.uTurns.value[i] = waves[i * WAVE.fields + WAVE.turns]; }

  // The maps at a time t of the flight, round a place on the water (m, in doubles) that the shaders count from; ahead: how far on from it their
  // middle lies, m. stirs: [[x, y, wide, much], ...] from that place.
  draw(renderer, t, at, ahead, stirs) {
    const u = this.uniforms, was = renderer.getRenderTarget(), face = renderer.getActiveCubeFace(), mip = renderer.getActiveMipmapLevel(), auto = renderer.autoClear, n = this.n;
    renderer.autoClear = false;
    u.uTime.value = t % 4096;
    u.uStirs.value = Math.min(stirs.length, FOAM.stirs);
    stirs.slice(0, FOAM.stirs).forEach((s, i) => u.uStir.value[i].set(...s));
    this.levels.forEach((L, k) => {
      const reach = Math.min(1, (0.3 * n * L.across) / Math.max(1, Math.hypot(...ahead))), first = at.map((v, c) => Math.floor((v + ahead[c] * reach) / L.across) - n / 2), since = L.t === null ? -1 : t - L.t;
      if (since === 0 && L.first && first[0] === L.first[0] && first[1] === L.first[1]) return;   // the flight stands still, and so does the eye
      const known = L.first && since >= 0 && since < 4;
      u.uAcross.value = L.across;
      u.uSince.value = known ? since : -1;
      u.uFirst.value.set((first[0] + 0.5) * L.across - at[0], (first[1] + 0.5) * L.across - at[1]);
      u.uStart.value.set(((first[0] % n) + n) % n, ((first[1] % n) + n) % n);
      if (known) u.uMoved.value.set(first[0] - L.first[0], first[1] - L.first[1]);
      u.uWas.value = L.a.texture;
      renderer.setRenderTarget(L.b);
      renderer.render(this.scene, this.camera);
      [L.a, L.b] = [L.b, L.a];
      L.first = first;
      L.t = t;
    });
    u.uWas.value = null;
    renderer.setRenderTarget(was, face, mip);
    renderer.autoClear = auto;
  }

  // For the water's shader: each map's texture, a metre as a share of it, where the eye's place lies in it, and how far its middle is from there, m.
  reads(at) {
    return this.levels.map((L) => {
      const size = this.n * L.across, c = L.first || [0, 0];
      return { texture: L.a.texture, per: 1 / size, eye: at.map((v) => v / size - Math.floor(v / size)), middle: [0, 1].map((i) => (c[i] + this.n / 2) * L.across - at[i]), half: size / 2 };
    });
  }

  dispose() { for (const L of this.levels) { L.a.dispose(); L.b.dispose(); } this.material.dispose(); this.mesh.geometry.dispose(); }
}
