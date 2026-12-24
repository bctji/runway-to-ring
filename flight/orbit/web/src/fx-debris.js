// What a wreck leaves lying about, drawn: the plates of torn skin (fx-wreck.js, Shards), all of them in one call; and what
// is on the floor, in one more: the furrows where the heavy pieces have ploughed, the ground burnt under the fire, and the
// shade each piece keeps on the floor beneath it. All in the frame of the craft as it lay when it struck. MIT.

import * as THREE from 'three';
import { add3, cross3, dot3, len3, mul3, sub3, turned, unit3 } from './craft-mesh.js';
import { noiseBlock } from './fx-volume.js';

const SKINS = [[0.52, 0.53, 0.54], [0.035, 0.034, 0.036], [0.20, 0.20, 0.21], [0.62, 0.17, 0.03]];   // fx-wreck.js's kinds: white skin, tile, bare metal, orange

export class Plates {
  constructor(shards) {
    const g = new THREE.BufferGeometry();   // a torn plate: five uneven corners, bent along its middle
    g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0.02, -0.42, 0.34, 0, -0.5, 0.5, 0.05, 0.06, 0.18, 0, 0.5, -0.44, 0.06, 0.3, 0, -0.06, 0], 3));
    g.setIndex([5, 1, 0, 5, 2, 1, 5, 3, 2, 5, 4, 3, 5, 0, 4]);
    g.computeVertexNormals();
    this.shards = shards;
    this.mesh = new THREE.InstancedMesh(g, new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), shards.count);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = true;
    const c = new THREE.Color();
    shards.all.forEach((s, i) => this.mesh.setColorAt(i, c.setRGB(...SKINS[s.kind]).multiplyScalar(0.75 + 0.5 * (s.a % 1))));
  }

  update() {
    const m = new THREE.Matrix4(), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3();
    this.shards.all.forEach((s, i) => {
      const a = this.shards.axes(s);
      m.makeBasis(X.set(...a.x).multiplyScalar(s.long), Y.set(...a.n).multiplyScalar(s.long), Z.set(...a.z).multiplyScalar(s.wide)).setPosition(...s.p);
      this.mesh.setMatrixAt(i, m);
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  dispose() { this.mesh.parent?.remove(this.mesh); this.mesh.geometry.dispose(); this.mesh.material.dispose(); this.mesh.dispose(); }
}

export class Floor {
  constructor(soft, most = 900) {
    this.most = most;
    const g = new THREE.BufferGeometry(), make = (n) => new THREE.BufferAttribute(new Float32Array(4 * most * n), n).setUsage(THREE.DynamicDrawUsage), idx = new Uint16Array(6 * most);
    this.at = make(3); this.put = make(4); this.dark = make(2);
    g.setAttribute('position', this.at);
    g.setAttribute('aPut', this.put);     // across, -1 to 1; along, m; half its width, m; what it is: 0 a furrow, 1 burnt, 2 shade
    g.setAttribute('aDark', this.dark);   // how strong; and from end to end, -1 to 1
    for (let i = 0; i < most; i++) idx.set([4 * i, 4 * i + 1, 4 * i + 2, 4 * i + 1, 4 * i + 3, 4 * i + 2], 6 * i);
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    this.uniforms = { uNoise: { value: noiseBlock() }, uLight: { value: new THREE.Vector3(1, 1, 1) }, uSoil: { value: new THREE.Vector3(...(soft ? [0.080, 0.058, 0.036] : [0.050, 0.050, 0.052])) }, uSoft: { value: soft ? 1 : 0 } };
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      vertexShader: /* glsl */ `
        attribute vec4 aPut;
        attribute vec2 aDark;
        varying vec4 vPut;
        varying vec2 vDark;
        void main() { vPut = aPut; vDark = aDark; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `
        precision highp sampler3D;
        uniform sampler3D uNoise;
        uniform vec3 uLight, uSoil;
        uniform float uSoft;
        varying vec4 vPut;
        varying vec2 vDark;
        void main() {
          float r = abs(vPut.x), a;
          vec3 c;
          if (vPut.w > 1.5) {          // shade: a soft pool, darkest in the middle
            float d = 1.0 - smoothstep(0.35, 1.0, length(vec2(vPut.x, vDark.y)));
            a = vDark.x * d;
            c = vec3(0.0);
          } else if (vPut.w > 0.5) {   // burnt: black, ragged at its rim, ash in it
            vec2 p = vec2(vPut.x, vDark.y), n = texture(uNoise, vec3(p * 0.45 * vPut.z * 0.12, 0.7)).rg - 0.5;
            a = vDark.x * (1.0 - smoothstep(0.45, 0.95, length(p) + n.x * 0.9 + n.y * 0.4));
            c = mix(vec3(0.010), vec3(0.055, 0.052, 0.050), smoothstep(0.0, 0.35, n.y)) * uLight;
          } else {                     // a furrow: streaked along, thrown up at its edges; on a hard floor only scored and blackened
            float x = vPut.x * vPut.z;
            vec2 n = texture(uNoise, vec3(x * 0.42, vPut.y * 0.012, 0.2)).rg - 0.5, m = texture(uNoise, vec3(x * 0.09, vPut.y * 0.05, 0.6)).rg - 0.5;
            float body = 1.0 - smoothstep(0.66, 1.0, r + m.x * 0.8), streak = smoothstep(-0.16, 0.22, n.x + 0.5 * n.y);
            a = vDark.x * body * mix(0.62 * streak, 0.45 + 0.5 * streak, uSoft) * (1.0 - smoothstep(0.5, 1.0, abs(vDark.y)));
            float bank = uSoft * smoothstep(0.55, 0.8, r + m.y * 0.4);
            c = uSoil * (0.55 + 0.9 * streak * uSoft + 1.1 * bank + 2.2 * (1.0 - uSoft) * smoothstep(0.20, 0.34, n.y)) * uLight;
          }
          if (a < 0.004) discard;
          gl_FragColor = vec4(c, a);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
      transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -18,
    }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1;
  }

  quad(a, b, sideA, sideB, putA, putB, darkA, darkB) {
    if (this.n >= this.most) return;
    const o = 4 * this.n++;
    [[a, sideA, -1, putA, darkA], [a, sideA, 1, putA, darkA], [b, sideB, -1, putB, darkB], [b, sideB, 1, putB, darkB]].forEach(([p, s, k, put, dark], i) => {
      this.at.setXYZ(o + i, p[0] + s[0] * k, p[1] + s[1] * k, p[2] + s[2] * k);
      this.put.setXYZW(o + i, k, ...put);
      this.dark.setXY(o + i, ...dark);
    });
  }

  // run: the Wreck; burnt: how black the ground under the fire has gone, 0 to 1; light: the floor's own light; shade: how
  // much of the sky's a piece lying on it hides.
  update(run, { burnt = 0, light, shade = 0.6 }) {
    this.n = 0;
    const { up, floor } = run, lift = mul3(up, 0.025), on = (p) => add3(add3(p, mul3(up, floor - dot3(p, up))), lift);
    if (burnt > 0.01) {
      const at = on(run.where('body').p), e = unit3(cross3(up, Math.abs(up[0]) < 0.8 ? [1, 0, 0] : [0, 0, 1])), f = cross3(up, e), R = 9.5;
      this.quad(add3(at, mul3(f, -R)), add3(at, mul3(f, R)), mul3(e, R), mul3(e, R), [0, R, 1], [2 * R, R, 1], [0.93 * burnt, -1], [0.93 * burnt, 1]);
    }
    for (const m of run.marks) {
      if (m.length < 2) continue;
      let along = 0;
      const total = m.length - 1, sides = m.map((q, i) => { const d = sub3(m[Math.min(total, i + 1)].p, m[Math.max(0, i - 1)].p), s = cross3(up, d), n = len3(s); return n > 1e-6 ? mul3(s, q.wide / n) : [0, 0, 0]; });
      const end = (i) => (i === 0 ? -1 : i === total ? 1 : 0);   // brought to nothing over the first and the last length
      for (let i = 0; i < total; i++) {
        const next = along + len3(sub3(m[i + 1].p, m[i].p));
        this.quad(add3(m[i].p, lift), add3(m[i + 1].p, lift), sides[i], sides[i + 1], [along, m[i].wide, 0], [next, m[i + 1].wide, 0], [0.35 + 0.6 * m[i].hard, end(i)], [0.35 + 0.6 * m[i + 1].hard, end(i + 1)]);
        along = next;
      }
    }
    for (const b of run.bodies) {   // under each piece: as long and as wide as it lies, fainter the higher it is
      const high = dot3(b.p, up) - floor;
      if (high > 14 || b.m < 0.5) continue;
      const pts = b.at.map((q) => turned(b.R, q)), x = turned(b.R, [1, 0, 0]), flat = sub3(x, mul3(up, dot3(x, up))), e = len3(flat) > 0.2 ? unit3(flat) : unit3(cross3(up, [0, 0, 1])), f = cross3(up, e);
      const ext = (d) => { let lo = 1e9, hi = -1e9; for (const p of pts) { const v = dot3(p, d); lo = Math.min(lo, v); hi = Math.max(hi, v); } return [lo, hi]; };
      const [x0, x1] = ext(e), [z0, z1] = ext(f), c = add3(on(b.p), add3(mul3(e, (x0 + x1) / 2), mul3(f, (z0 + z1) / 2))), wide = (z1 - z0) / 2 + 0.5 + 0.25 * high, long = (x1 - x0) / 2 + 0.5 + 0.25 * high, dark = shade * Math.max(0, 1 - high / 14) ** 2;
      this.quad(add3(c, mul3(e, -long)), add3(c, mul3(e, long)), mul3(f, wide), mul3(f, wide), [0, wide, 2], [2 * long, wide, 2], [dark, -1], [dark, 1]);
    }
    this.mesh.visible = this.n > 0;
    this.uniforms.uLight.value.set(...light);
    this.mesh.geometry.setDrawRange(0, 6 * this.n);
    for (const a of [this.at, this.put, this.dark]) { a.clearUpdateRanges(); a.addUpdateRange(0, 4 * this.n * a.itemSize); a.needsUpdate = true; }
  }

  dispose() { this.mesh.parent?.remove(this.mesh); this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}
