// Physical positions and life-cycle checks. No WebGL context or clock. MIT.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { GEAR } from '../src/craft-shape.js';
import { RM, CAP } from '../src/lunar-dynamics19.js';
import { planLunar19, startLunar19, advanceLunar19 } from '../src/lunar19.js';
import { makeMoon19, makeSurface19 } from '../src/selenography19.js';

const moon = makeMoon19(), ground = makeSurface19();
after(() => { ground.dispose(); moon.dispose(); });
const sphere = moon.getObjectByName('Lunar sphere');
const basin = ground.getObjectByName('Lunar basin');
const ejecta = ground.getObjectByName('Lunar ejecta');
const close = (a,b,e,unit='m') => assert.ok(Math.abs(a-b)<=e, `${a} vs ${b} ${unit} (±${e})`);
const plan = planLunar19({route:'land',prop:CAP});
const target = plan.events.find(e=>e.kind==='touchdown').longitude;
const flight = startLunar19(plan);
function at(seconds) {
  const f = seconds < flight.at ? startLunar19(plan) : flight;
  const s = advanceLunar19(f,seconds-f.at);
  const before = structuredClone(s);
  ground.update(s,target);
  ground.updateMatrixWorld(true);
  assert.deepEqual(s,before,'drawing left the physical snapshot intact');
  return s;
}

test('near side, north pole and eastern meridians use the same atlas convention as the sky', () => {
  const {position:p,uv} = sphere.geometry.attributes;
  for (let i=0; i<p.count; i+=11) {
    const longitude = (uv.getX(i)-.5)*2*Math.PI, latitude = (uv.getY(i)-.5)*Math.PI;
    const c = Math.cos(latitude);
    close(p.getX(i),c*Math.cos(longitude),3e-7,'radius');
    close(p.getY(i),Math.sin(latitude),3e-7,'radius');
    close(p.getZ(i),-c*Math.sin(longitude),3e-7,'radius');
  }
  const {uAlbedo19,uSlopes19,uSoil19} = sphere.material.uniforms;
  const {width,height,data} = uAlbedo19.value.image;
  function reflectance(lon,lat) {
    const x = Math.floor((.5+lon/360)*width), y = Math.floor((.5-lat/180)*height);
    let sum = 0;
    for (let j=-4; j<=4; j++) for (let i=-4; i<=4; i++) sum += data[4*((y+j)*width+x+i)];
    return sum/81;
  }
  assert.ok(reflectance(-18,33)<.8*reflectance(145,-44),'darker near-side basalt plains');
  for (const t of [uSlopes19,uSoil19]) {
    const {data:a} = t.value.image;
    let lit=0, dark=0;
    for (let i=0; i<a.length; i+=4) { lit += a[i]>158; dark += a[i]<96; }
    assert.ok(lit>100 && dark>100,'impact rims have both east- and west-facing slopes');
  }
});

test('the spherical low-pass cap extends past the visible limb during approach and departure', () => {
  const ray = new THREE.Raycaster(), from = new THREE.Vector3(), dir = new THREE.Vector3();
  for (const [time,sign] of [[plan.landingTime-479,1],[plan.launchTime+479,-1]]) {
    const s = at(time);
    assert.ok(sign*basin.position.x>330000,'the landing site is ahead on approach, behind after launch');
    close(Math.hypot(basin.position.x,RM+basin.position.y),RM,1e-7);
    close(Math.atan2(basin.position.x,RM+basin.position.y),s.moonLongitude-target,1e-12,'rad');
    const angle = Math.asin(RM/(RM+s.moonAlt))-.006;
    from.set(0,s.moonAlt,0);
    for (let i=0; i<4; i++) {
      const az = Math.PI*i/2;
      dir.set(Math.sin(angle)*Math.cos(az),-Math.cos(angle),Math.sin(angle)*Math.sin(az));
      ray.set(from,dir);
      const [hit] = ray.intersectObject(basin,false);
      assert.ok(hit,'no exposed edge inside the horizon');
      assert.ok(hit.distance>400000 && hit.distance<650000);
      const lon = s.moonLongitude-Math.atan2(hit.point.x,RM+hit.point.y);
      close(target+2*Math.PI*hit.uv.x,lon,.0003,'rad');
    }
  }
});

test('real touchdown places all three wheels on the clear patch and leaves the site fixed through lunar rotation', () => {
  const ray = new THREE.Raycaster();
  const land = at(plan.landingTime+.01);
  assert.equal(land.phase,'surface');
  for (const wheel of GEAR) {
    ray.set(new THREE.Vector3(wheel.x,land.moonAlt,wheel.z),new THREE.Vector3(0,-1,0));
    const [hit] = ray.intersectObject(basin,false);
    close(hit.distance,3,.001);
  }
  const rocks = basin.children.find(x=>x.isGroup);
  for (const child of rocks.children) {
    if (child.material.transparent) continue;
    const p = child.geometry.attributes.position;
    for (let i=0; i<p.count; i++) assert.ok(Math.hypot(p.getX(i),p.getZ(i))>23,'clear of boulders');
  }
  const stay = at(plan.launchTime-1);
  assert.ok(Math.hypot(stay.x-land.x,stay.y-land.y)>1e6,'the Moon actually moved');
  close(basin.position.length(),0,.0001);
  ground.update(stay,target-2*Math.PI);
  close(basin.position.length(),0,.0001);
});

test('ejecta follow the burn, finish their free arcs after cutoff, and replay without hidden time', () => {
  const high = at(plan.landingTime-90);
  assert.ok(high.throttle>0 && !ejecta.visible);
  const final = at(plan.landingTime-1);
  assert.ok(final.throttle>0 && ejecta.visible);
  const points = () => ejecta.geometry.attributes.position.array.slice(0,3*ejecta.geometry.drawRange.count);
  const grains = points();
  assert.ok(grains.length>90 && grains.every(Number.isFinite));
  ground.update({...final,throttle:0},target);
  assert.equal(ejecta.visible,false);
  const cut = at(plan.landingTime+.02);
  assert.equal(cut.throttle,0);
  assert.ok(ejecta.visible);
  at(plan.landingTime+2.1);
  assert.equal(ejecta.visible,false);
  at(plan.launchTime+1.8);
  assert.ok(ejecta.visible);
  ground.update(final,target);
  assert.deepEqual(points(),grains);
});

test('the low pass keeps its buffers at every warp and shares paintings without owning the host sky', () => {
  let bytes = 0, triangles = 0;
  const buffers = new Set();
  for (const group of [moon,ground]) group.traverse(({geometry:g}) => {
    if (!g) return;
    buffers.add(g);
    for (const a of Object.values(g.attributes)) bytes += a.array.byteLength;
    if (g.index) { bytes += g.index.array.byteLength; triangles += g.index.count/3; }
  });
  assert.ok(bytes<2500000 && triangles<100000);
  for (const time of [plan.launchTime+8,plan.landingTime-280,plan.landingTime+3]) {
    at(time);
    ground.traverse(o => { if (o.geometry) assert.ok(buffers.has(o.geometry)); });
  }
  const t = new THREE.DataTexture(), replacement = new THREE.DataTexture();
  let released = 0;
  for (const map of [t,replacement]) map.addEventListener('dispose',()=>released++);
  const sky = {uAlbedo:{value:t},uSlopes:{value:t}};
  const preview = makeMoon19(sky);
  sky.uAlbedo.value = replacement;
  assert.equal(preview.children[0].material.uniforms.uAlbedo19.value,replacement);
  preview.dispose();
  preview.dispose();
  assert.equal(released,0);
  t.dispose();
  replacement.dispose();
  assert.equal(released,2);
});
