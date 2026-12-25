// shore-view.js — the island drawn (shore-land.js has its mesh, shore-shade.js its sand): in the globe's own light and air, and wet where the sea's own
// water is. MIT.

import * as THREE from 'three';
import { CRAFT_SHADOW } from './sea-water.js';
import { bedMap, sheetOf } from './shore-land.js';
import { BOATS, boat, boatNow, built, lampAt } from './shore-built.js';
import { BUILT_FRAGMENT, BUILT_VERTEX, LAMP_FRAGMENT, LAMP_TURNS, LAMP_VERTEX, SHORE_FRAGMENT, SHORE_VERTEX, SURF_FRAGMENT, SURF_VERTEX } from './shore-shade.js';
import { heightIn } from './shore-land.js';

const TURN = new THREE.Matrix4();
const AIR = ['uAirT', 'uAirM', 'uAirE', 'uSkyView', 'uSkyR', 'uSkyS', 'uSkyT', 'uUp', 'uSunFlat', 'uSun', 'uSunE', 'uGain', 'uLook', 'uGrain', 'uGrainN'];
const WATER = ['uWave', 'uSeaEye', 'uGreat', 'uGreatLong', 'uDrawLong', 'uEyeUp', 'uEyeHigh', ...CRAFT_SHADOW];
// how far the way to the Sun is followed over the dunes, in steps; and how wide the squares of the sheet on the shallows are, in the lattice's own
const FINE = { low: { shade: 0, sheet: 8, built: 0 }, medium: { shade: 6, sheet: 4, built: 1 }, high: { shade: 8, sheet: 2, built: 2 }, ultra: { shade: 10, sheet: 2, built: 2 } };

export class ShoreView {
  // air: the globe's uniforms; water: the sea's; mesh: shore-land.js's meshOf; lattice: its latticeOf
  // boxes: what is built on it (shore-built.js, builtBoxes)
  constructor(air, water, mesh, tier, lattice, boxes) {
    const fine = FINE[tier] || FINE.medium, map = bedMap(lattice, THREE.DataUtils.toHalfFloat);
    this.bed = new THREE.DataTexture(map.data, map.wide, map.tall, THREE.RedFormat, THREE.HalfFloatType);
    Object.assign(this.bed, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping, needsUpdate: true });
    this.tier = tier;
    this.water = water;
    this.uniforms = {
      ...Object.fromEntries(AIR.map((n) => [n, air[n]])), ...Object.fromEntries(WATER.map((n) => [n, water[n]])),
      uShoreSun: { value: new THREE.Vector3(0, 1, 0) }, uShoreEye: { value: new THREE.Vector3() }, uPixel: { value: 0.001 }, uBed: { value: this.bed }, uTower: { value: new THREE.Vector4(0, 0, -1e3, 1) }, uDark: { value: 0 },
    };
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(mesh.at, 3));
    g.setAttribute('way', new THREE.BufferAttribute(mesh.way, 4, true));
    g.setAttribute('high', new THREE.BufferAttribute(mesh.high, 1));
    g.setIndex(new THREE.BufferAttribute(mesh.index, 1));
    this.sand = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: SHORE_VERTEX, fragmentShader: SHORE_FRAGMENT, defines: { SHADE: fine.shade }, uniforms: this.uniforms }));
    Object.assign(this.sand, { name: 'shore.sand', frustumCulled: false });
    this.group = new THREE.Group();
    this.group.name = 'shore';
    this.group.matrixAutoUpdate = false;
    const sheet = sheetOf(lattice, fine.sheet), s = new THREE.BufferGeometry();
    s.setAttribute('position', new THREE.BufferAttribute(sheet.at, 3));
    s.setIndex(new THREE.BufferAttribute(sheet.index, 1));
    this.surf = new THREE.Mesh(s, new THREE.ShaderMaterial({ vertexShader: SURF_VERTEX, fragmentShader: SURF_FRAGMENT, defines: { SHADE: 0 }, uniforms: this.uniforms, transparent: true, depthWrite: false,
      polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -60 }));
    Object.assign(this.surf, { name: 'shore.surf', frustumCulled: false, renderOrder: 3 });
    this.group.add(this.sand, this.surf);
    // what is built on it, the boats, and the lamp
    const ground = (x, z) => heightIn(lattice, x, z);
    this.ground = ground;
    const shaped = (S) => {
      const q = new THREE.BufferGeometry();
      q.setAttribute('position', new THREE.Float32BufferAttribute(S.at, 3));
      q.setAttribute('way', new THREE.Float32BufferAttribute(S.way, 3));
      q.setAttribute('tint', new THREE.Float32BufferAttribute(S.tint.map((v) => Math.sqrt(Math.min(1, v))), 3));
      q.setAttribute('stuff', new THREE.Uint8BufferAttribute(S.stuff, 1));
      q.setIndex(S.index);
      return q;
    };
    const solid = (PIECE, more = {}) => new THREE.ShaderMaterial({ vertexShader: BUILT_VERTEX, fragmentShader: BUILT_FRAGMENT, defines: { SHADE: 0, PIECE }, uniforms: { ...this.uniforms, ...more }, side: THREE.DoubleSide });
    this.built = new THREE.Mesh(shaped(built(boxes, ground, fine.built)), solid(0));
    Object.assign(this.built, { name: 'shore.built', frustumCulled: false });
    this.boats = BOATS.map((b, i) => Object.assign(new THREE.Mesh(shaped(boat(b, fine.built)), solid(1, { uPiece: { value: new THREE.Matrix4() } })), { name: `shore.boat.${i}`, frustumCulled: false }));
    const L = this.lamp = lampAt(boxes);
    this.uniforms.uTower.value.set(L.foot[0], L.foot[1], L.top, L.wide);
    this.lampUniforms = { uShoreEye: this.uniforms.uShoreEye, uDark: this.uniforms.uDark, uTurn: { value: 0 }, uFocal: { value: 600 }, uPixelRatio: { value: 1 } };
    this.light = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(L.at, 3)),
      new THREE.ShaderMaterial({ vertexShader: LAMP_VERTEX, fragmentShader: LAMP_FRAGMENT, uniforms: this.lampUniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    Object.assign(this.light, { name: 'shore.lamp', frustumCulled: false, renderOrder: 4 });
    this.group.add(this.built, ...this.boats, this.light);
  }

  // x, y, z: the island's ways in three.js's axes; at: its foot from the eye there; sun: toward the Sun there; pixel: rad
  place(x, y, z, at, sun, pixel) {
    const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], u = this.uniforms;
    this.group.matrix.set(x[0], y[0], z[0], at[0], x[1], y[1], z[1], at[1], x[2], y[2], z[2], at[2], 0, 0, 0, 1);
    this.group.matrixWorldNeedsUpdate = true;
    u.uShoreSun.value.set(dot(sun, x), dot(sun, y), dot(sun, z));
    u.uShoreEye.value.set(-dot(at, x), -dot(at, y), -dot(at, z));
    u.uPixel.value = pixel;
    u.uDark.value = 1 - Math.min(1, Math.max(0, (dot(sun, y) + 0.05) / 0.2));
  }

  // The boats where the water has them, and the lamp turned: t, s of the flight; level: (x, z) -> m, the sea's height in the island's ways; focal, ratio: the lens
  live(t, level, focal, ratio) {
    this.boats.forEach((m, i) => {
      const b = boatNow(BOATS[i], level, this.ground, t, i);
      m.material.uniforms.uPiece.value.makeRotationY(-b.turn).multiply(TURN.makeRotationZ(b.pitch)).multiply(TURN.makeRotationX(b.roll)).setPosition(...b.p);
    });
    Object.assign(this.lampUniforms.uTurn, { value: ((2 * Math.PI * t) / LAMP_TURNS) % (2 * Math.PI) });
    this.lampUniforms.uFocal.value = focal;
    this.lampUniforms.uPixelRatio.value = ratio;
  }

  dispose() {
    this.group.removeFromParent();
    for (const m of [this.sand, this.surf, this.built, this.light, ...this.boats]) { m.geometry.dispose(); m.material.dispose(); }
    this.bed.dispose();
  }
}
