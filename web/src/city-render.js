// The open Ring's occupied lots. Each section is a single draw, with a simpler
// silhouette for distant sections. Both use the open Ring's own light and clock. MIT.
import * as THREE from 'three';
import { BUILDINGS } from './city-plan.js';
import { RING } from './core.js';
import { CITY_FRAGMENT, CITY_VERTEX } from './city-render-light.js';
import { Block, SKIN, TAU } from './city-render-mesh.js';
import { buildSite } from './city-render-sites.js';
import { ShuttleLine } from './city-render-transit.js';

const SECTIONS = 18;
const REACH = [2500,3650,4600,5600];

function geometry(block, lots) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(block.position, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(block.normal, 3));
  g.setAttribute('aPaint', new THREE.Uint8BufferAttribute(block.paint, 4, true));
  g.setAttribute('aRect', new THREE.Float32BufferAttribute(block.rect, 4));
  g.setAttribute('aSeed', new THREE.Float32BufferAttribute(block.seed, 1));
  if (lots) {
    const survey = new Int16Array(block.seed.length * 4);
    let at = 0;
    for (const [end,b] of lots) {
      while (at < end * 4) {
        survey[at++] = b.s; survey[at++] = b.c; survey[at++] = b.l; survey[at++] = b.w;
      }
    }
    g.setAttribute('aLot', new THREE.Int16BufferAttribute(survey, 4));
  }
  g.setIndex(block.index);
  g.computeBoundingSphere();
  return g;
}

function distant(g, b) {
  g.begin(b);
  const tall = b.kind === 'spire', dome = b.kind === 'dome' || b.kind === 'garden';
  if (b.kind === 'sphere') g.dome(0,g.Y*0.55,0,g.X*0.89,g.Y*0.44,g.Z*0.89,SKIN.orb,[0.1,0.5,0.86],true);
  else if (b.kind === 'wheel') {
    const r = Math.min(g.Y*0.42,g.Z*0.86), p = (i) => [0,g.Y*0.535+r*Math.sin(i*TAU/24),r*Math.cos(i*TAU/24)];
    for (let i = 0; i < 24; i++) g.beam(p(i),p(i+1),1.8,SKIN.lamp,[1,0.17,0.34],3);
  } else g.mass(0,0,g.X*0.9,g.Z*0.9,-3.4,g.Y,tall ? SKIN.fin : SKIN.office,
    dome ? [0.10,0.34,0.18] : [0.12,0.21,0.28],0,SKIN.roof,tall ? 0.14 : dome ? 0.42 : 0.83);
}

export class RingCity {
  constructor(light, tier) {
    this.group = new THREE.Group();
    this.group.name = 'ring.city';
    this.tier = tier;
    this.material = new THREE.ShaderMaterial({
      name: 'RingCity', uniforms: { ...light }, vertexShader: CITY_VERTEX, fragmentShader: CITY_FRAGMENT,
      defines: { TIER: Math.min(1,tier), ...(light.uLots ? { PLOT_SHADOWS: 1 } : {}) },
    });
    // A downtown scene is never safe to show with just its painted lots.
    // The shuttle variant uses instancing. Keep its program out of the
    // building material even when WebGL links both on the same frame.
    this.material.userData.must=true;
    this.sections = [];
    const bins = Array.from({ length: SECTIONS }, () => []);
    for (const b of BUILDINGS) bins[Math.floor(b.s / (TAU*RING.floor) * SECTIONS) % SECTIONS].push(b);
    for (const sites of bins) if (sites.length) {
      const make = (far) => {
        const block = new Block(far ? 0 : tier), lots = light.uLots ? [] : null;
        for (const site of sites) {
          (far ? distant : buildSite)(block,site);
          lots?.push([block.seed.length,site]);
        }
        const model = new THREE.Mesh(geometry(block,lots),this.material);
        model.name = far ? 'city.distant' : 'city.street';
        model.visible = far;
        this.group.add(model);
        return model;
      };
      const close = make(false), away = make(true);
      this.sections.push({ close, away, bounds: close.geometry.boundingSphere });
    }
    this.transitMaterial = new THREE.ShaderMaterial({
      name:'RingShuttles',uniforms:this.material.uniforms,
      vertexShader:CITY_VERTEX,fragmentShader:CITY_FRAGMENT,defines:{...this.material.defines}
    });
    this.traffic = new ShuttleLine(this.transitMaterial,geometry,tier);
    this.group.add(this.traffic.mesh);
  }

  refresh(eye, t) {
    this.material.uniforms.uTime.value = t;
    this.traffic.refresh(eye,t);
    const reach = REACH[this.tier];
    for (const { close, away, bounds } of this.sections) {
      const d = eye.distanceTo(bounds.center) - bounds.radius;
      close.visible = d < reach + (close.visible ? 160 : 0);
      away.visible = !close.visible && d < 40000;
    }
  }

  dispose() {
    for (const part of this.group.children) part.geometry.dispose();
    this.traffic.mesh.dispose();
    this.material.dispose();
    this.transitMaterial.dispose();
    this.group.removeFromParent();
  }
}
