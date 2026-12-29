// Compare against the installed Three light preparation on the CPU. The
// browser shader compiler and final post-processing need a render check.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {WebGLLights} from 'three/src/renderers/webgl/WebGLLights.js';
import {bindLight24} from '../src/property24-light.js';
import {SiteViews24} from '../src/site24.js';
import {District24} from '../src/district24.js';
import {siteFrame24} from '../src/site24-plan.js';

const V=(...a)=>new T.Vector3(...a);
const shader=m=>{
  const lib=T.ShaderLib[m.isMeshLambertMaterial?'lambert':m.isMeshPhongMaterial?'phong':'standard'];
  const p={fragmentShader:lib.fragmentShader,vertexShader:lib.vertexShader,uniforms:{}};
  m.onBeforeCompile(p);
  return p;
};
const compare=(a,b)=>a.toArray().forEach((x,i)=>{
  const y=b.toArray()[i];
  assert.ok(Math.abs(x-y)<1e-10,x+' != '+y);
});

// This is how the existing visit is lit, before moving a single property
// between the tangent space, spinning Ring and the flight camera.
function reference(camera,sun,eclipse){
  const key=new T.DirectionalLight(0xfff6e9,eclipse?0:2.52);
  const sky=new T.HemisphereLight(0xcae5ff,0xebd4ac,eclipse?.84:1.59);
  const lamps=[key,sky],prep=WebGLLights({has:()=>false});
  key.position.copy(sun);
  for(const obj of [key,key.target,sky,camera])obj.updateMatrixWorld(true);
  prep.setup(lamps);prep.setupView(lamps,camera);
  return [prep.state.directional[0],prep.state.hemi[0]];
}

test('one moving site matches Three visit lighting in both eyes under all three host transforms',()=>{
  const site=new T.Group(),arm=new T.Group(),scene=new T.Scene();
  const material=new T.MeshStandardMaterial(),mesh=new T.Mesh(new T.BoxGeometry(),material);
  site.add(arm);arm.add(mesh);
  const hostLamp=new T.DirectionalLight(0x77ff00,39);
  scene.add(hostLamp);const light=bindLight24(site);
  const {uniforms:u}=shader(material);
  const version=material.version;
  for(const location of ['homestead','riviera']){
    const {X,Y,Z,O}=siteFrame24(location);
    const ring=new T.Matrix4().makeBasis(V(...X),V(...Y),V(...Z)).setPosition(...O);
    const flight=new T.Matrix4().makeRotationFromEuler(new T.Euler(.71,-1.2,1.92));
    flight.setPosition(9000,-88000,30111).multiply(ring);
    for(const eye of [-1,1])for(const dark of [false,true]){
      const local=new T.PerspectiveCamera();
      local.rotation.set(.19,-.27+.013*eye,.073);
      local.position.set(4.3+.032*eye,1.6,-22);
      const sun=dark?V(-.6,-.2,.9):V(.7,.45,-.02);
      const [key,fill]=reference(local,sun,dark);
      light.update(sun,dark);
      for(const matrix of [new T.Matrix4(),ring,flight]){
        const frame=new T.Group();frame.matrixAutoUpdate=false;frame.matrix.copy(matrix);
        const camera=local.clone();scene.add(frame);frame.add(site,camera);
        arm.rotation.y+=.79;mesh.rotation.x+=.18;
        scene.updateMatrixWorld(true);
        material.onBeforeRender(null,scene,camera,mesh.geometry,mesh,null);
        compare(u.siteSun24.value,key.direction);compare(u.siteUp24.value,fill.direction);
        compare(u.siteKey24.value,key.color);compare(u.siteSky24.value,fill.skyColor);
        compare(u.siteGround24.value,fill.groundColor);
        const normal=V(0,1,0).applyNormalMatrix(new T.Matrix3().getNormalMatrix(
          new T.Matrix4().multiplyMatrices(camera.matrixWorldInverse,mesh.matrixWorld)));
        const incident=normal.dot(u.siteSun24.value);
        const localNormal=V(0,1,0).applyQuaternion(mesh.quaternion).applyQuaternion(arm.quaternion);
        assert.ok(Math.abs(incident-localNormal.dot(sun.clone().normalize()))<1e-10);
        frame.removeFromParent();
      }
    }
  }
  assert.equal(material.version,version,'no frame or eye recompilation');
  assert.deepEqual(scene.children,[hostLamp]);assert.equal(hostLamp.intensity,39);
  light.dispose();mesh.geometry.dispose();material.dispose();
});

for(const id of ['homestead','riviera'])test(id+' keeps real property shaders, lamps and controls through a day and eclipse',()=>{
  const sites=new SiteViews24(0),station=sites.stations.find(s=>s.id===id);
  const area=new District24(),state=area.s,sun=V(.48,.83,-.39).normalize();
  const parent=new T.Group();
  const site=sites.borrow(id,parent,area,412,{sun,eclipse:false},0,false);
  const camera=new T.PerspectiveCamera();camera.updateMatrixWorld(true);
  const before=new Set(site.materials);
  let surfaces=0,ao=0,custom=0;
  try{
    assert.equal(site.group.parent,parent);
    assert.equal(site.group.children.filter(m=>m.isLight).length,0);
    for(const m of site.materials){
      if(m.isShaderMaterial||m.isMeshBasicMaterial||m.isPointsMaterial){
        assert(!m.customProgramCacheKey().includes('|site24-v1'));custom++;continue;
      }
      if(!m.isMeshLambertMaterial&&!m.isMeshPhongMaterial&&!m.isMeshStandardMaterial)continue;
      const {fragmentShader:code,uniforms}=shader(m);
      assert.match(m.customProgramCacheKey(),/\|site24-v1$/);
      assert.equal(code.match(/IncidentLight directLight;/g)?.length,1);
      assert.match(code,/RE_Direct\( directLight/);
      assert.match(code,/mix\( siteGround24, siteSky24/);
      assert.doesNotMatch(code,/directionalLights\[|hemisphereLights\[|pointLights\[|getShadow\(|#include <lights_fragment_begin>/);
      for(const part of ['lights_fragment_maps','lights_fragment_end','tonemapping_fragment','colorspace_fragment','logdepthbuf_fragment'])
        assert.ok(code.includes('#include <'+part+'>'));
      if(m.isMeshStandardMaterial)assert.match(code,/material\.multiScatteringCompensation/);
      if(m.aoMap){
        assert.match(code,/reflectedLight\.directDiffuse \*= vec3\(ambientOcclusion/);
        assert.match(m.customProgramCacheKey(),/^court24-ground-v1\|/);ao++;
      }
      m.onBeforeRender(null,null,camera);
      compare(uniforms.siteSun24.value,sun);
      assert.equal(uniforms.siteKey24.value.r,2.52);
      surfaces++;
    }
    assert.ok(surfaces>3&&custom>0);
    const room=site.house?.materials,water=site.hotel?.group.getObjectByName('Riviera · moving water')?.material;
    if(room){
      assert.equal(ao,4);assert.equal(room.day.value,1);
      state.house.lights=false;
    }else{
      compare(water.uniforms.sun24.value,sun);assert.equal(water.uniforms.time24.value,412);
    }
    // Return the actual property to its surveyed site and measure the same
    // sunlight through its Ring transform, with the observer beside it.
    sites.returnVisit();
    const observer=station.anchor.clone().addScaledVector(V(...siteFrame24(id).Y),room?1.7:73.7);
    const ringSun=sun.clone().applyMatrix3(station.basis);
    sites.light.uSun.value.copy(ringSun);sites.light.uSunLight.value.set(1,.95,.86);
    sites.refresh(observer,412);sites.group.updateMatrixWorld(true);
    assert.equal(parent.children.length,0);assert.equal(site.group.parent,station.root);
    assert.equal(station.detail,site);assert(site.group.visible);
    const probe=[...site.materials].find(m=>m.isMeshLambertMaterial);
    const {uniforms:u}=shader(probe);
    station.root.add(camera);sites.group.updateMatrixWorld(true);
    probe.onBeforeRender(null,null,camera);
    compare(u.siteSun24.value,sun);compare(u.siteUp24.value,V(0,1,0));
    compare(sites.light.uSun.value,ringSun);
    const newSun=V(-.3,.4,.7).normalize();
    sites.light.uSun.value.copy(newSun).applyMatrix3(station.basis);
    sites.light.uSunLight.value.setScalar(0);sites.refresh(observer,467);
    probe.onBeforeRender(null,null,camera);
    compare(u.siteSun24.value,newSun);assert.equal(u.siteKey24.value.r,0);
    camera.removeFromParent();camera.updateMatrixWorld(true);
    const next=new T.Group();
    assert.equal(sites.borrow(id,next,area,467,{sun:newSun,eclipse:true},0,true),site);
    probe.onBeforeRender(null,null,camera);
    compare(u.siteSun24.value,newSun);assert.equal(u.siteKey24.value.r,0);
    assert.equal(next.children[0],site.group);
    assert.deepEqual(site.materials,before);
    if(room){
      assert.equal(room.day.value,.84/1.59);assert.equal(room.lamps.value,0);
    }else{
      assert.equal(water.uniforms.sun24.value.length(),0);assert.equal(water.uniforms.time24.value,467);
    }
  }finally{sites.dispose();}
});

test('material hooks and cache keys survive reuse, stereo variants and release',()=>{
  const site=new T.Group(),m=new T.MeshPhongMaterial(),other=new T.MeshLambertMaterial();
  const o=new T.Mesh(new T.BoxGeometry(),[m,m,other]);site.add(o);
  let calls=0,variant=1;
  const render=m.onBeforeRender=function(){assert.equal(this,m);calls++;};
  const compile=m.onBeforeCompile=function(p){assert.equal(this,m);p.uniforms.old={value:7};};
  const cache=m.customProgramCacheKey=()=>'old-'+variant;
  const original=other.customProgramCacheKey();
  const light=bindLight24(site),a=shader(m),version=m.version;
  bindLight24(o,light,site);
  assert.equal(m.version,version);
  assert.equal(m.customProgramCacheKey(),'old-1|site24-v1');variant++;
  assert.equal(m.customProgramCacheKey(),'old-2|site24-v1');
  assert.equal(other.customProgramCacheKey(),original+'|site24-v1');
  assert.equal(a.uniforms.old.value,7);
  assert.equal(a.uniforms.siteKey24,shader(m).uniforms.siteKey24);
  m.onBeforeRender(null,null,new T.PerspectiveCamera());assert.equal(calls,1);
  assert.throws(()=>bindLight24(site),/two site frames/);
  light.dispose();light.dispose();
  assert.equal(m.onBeforeRender,render);assert.equal(m.onBeforeCompile,compile);
  assert.equal(m.customProgramCacheKey,cache);assert.equal(other.customProgramCacheKey(),original);
  m.dispose();other.dispose();o.geometry.dispose();
});
