// The landing lights' beam, seen from the side by what is in the air to send its light on: nothing in a vacuum, a shaft of it
// in thick damp air by night. A cone from the lamp on the nose leg, and through each pixel the light its ray meets on the way
// across: the lamp's falls as the square of the distance and the way through grows as the distance, so what is seen falls as
// the distance alone; and it is faint at the cone's edge, where the way through is short. One draw call, and none by day,
// without air, or with the lamps out. MIT.

import * as THREE from 'three';

const LONG = 95, WIDE = 0.15;   // m, and the tangent of half its spread

export class Beam {
  // long, wide: m, and the tangent of half its spread: the leg lamps' own; the floods turned to the floor are shorter and wide (fx.js)
  constructor(long = LONG, wide = WIDE) {
    const LONG = long, WIDE = wide;   // eslint-disable-line no-shadow
    this.uniforms = {
      uColour: { value: new THREE.Vector3() }, uUp: { value: new THREE.Vector3(0, 1, 0) }, uFloorAt: { value: -1e6 },
    };
    // round its own middle line, x along it; the mesh is a little wider than the light
    const g = new THREE.CylinderGeometry(LONG * WIDE * 1.02, 0.12, LONG, 28, 1, true).rotateZ(-Math.PI / 2).translate(LONG / 2, 0, 0);
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      vertexShader: /* glsl */ `
        uniform vec3 uUp;
        uniform float uFloorAt;
        varying vec3 vHere;
        varying float vHigh;
        flat varying vec3 vEye;
        void main() {
          vec4 at = modelMatrix * vec4(position, 1.0);
          vHere = position;
          vHigh = dot(at.xyz, uUp) - uFloorAt;
          vEye = (inverse(modelViewMatrix) * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
          gl_Position = projectionMatrix * viewMatrix * at;
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uColour;
        varying vec3 vHere;
        varying float vHigh;
        flat varying vec3 vEye;
        void main() {
          // where the ray through here comes nearest the beam's middle line, and how near, against how wide the beam is there
          vec3 d = normalize(vHere - vEye);
          float a = dot(d.yz, d.yz), t = -dot(vEye.yz, d.yz) / max(a, 1e-4);
          vec3 q = vEye + d * max(t, 0.0);
          float x = clamp(q.x, 0.0, ${LONG.toFixed(1)}), r = 0.12 + ${WIDE.toFixed(3)} * x, e = length(q.yz) / r;
          float light = exp(-2.6 * e * e) / (1.6 + x) * min(1.0 / sqrt(max(a, 0.02)), 4.0) * (1.0 - smoothstep(0.45, 1.0, x / ${LONG.toFixed(1)})) * smoothstep(0.0, 0.6, x) * step(0.0, q.x) * smoothstep(0.0, 2.2, vHigh);
          if (light < 0.0006) discard;
          gl_FragColor = vec4(uColour * light, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
      transparent: true, depthWrite: false, side: THREE.BackSide, blending: THREE.AdditiveBlending,   // its far wall, so that it is there for an eye within it, and drawn once
    }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 6;
    this.mesh.visible = false;
  }

  // on: how strongly the lamps burn, 0 to 1; dense: the air's density over sea level's; from, way: the lamp and where it points,
  // the craft's frame; up, floorAt: the floor's, the picture's axes, or null for none.
  update(on, dense, from, way, up = null, floorAt = -1e6) {
    const strength = on * Math.min(1.2, dense);
    this.mesh.visible = strength > 0.01;
    if (!this.mesh.visible) return;
    this.mesh.position.set(...from);
    this.mesh.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), new THREE.Vector3(...way).normalize());
    this.uniforms.uColour.value.set(1.0, 0.95, 0.84).multiplyScalar(1.15 * strength);
    if (up) this.uniforms.uUp.value.set(...up);
    this.uniforms.uFloorAt.value = up ? floorAt : -1e6;
  }

  dispose() { this.mesh.parent?.remove(this.mesh); this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}
