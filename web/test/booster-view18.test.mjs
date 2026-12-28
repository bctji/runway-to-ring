// Mesh/probe conformance, including extended legs, turning frame, two views
// of the same instant, native tile packing and the actual guest circuits. MIT.
import test from 'node:test';
import assert from 'node:assert/strict';
import {why} from './three-here.mjs';
import {Booster18,STANDS18,boosterWalkSolids18} from '../src/booster18.js';
import {DECK_S} from '../src/ring-land.js';
import {DT,RING} from '../src/core.js';
import {tileOf,TILE_S,solidsOf,deckSolids} from '../src/walk-land.js';
import {SOLID} from '../src/walk-core.js';
import {OVERLOOK,ENTRY,LIFT} from '../src/visit-plan.js';
const close=(a,b,e=1e-8)=>assert.ok(Math.abs(a-b)<e,[a,b]);
const accept=(kind,kg)=>kg;
const input={accept,airAt:(s,c,h)=>({rho:1.215*(1-h/300),along:4,across:-1})};
const scene=async()=>{
  const THREE=await import('three');
  const {BoosterView18}=await import('../src/booster-view18.js');
  const d=new Booster18();d.request('tanker');d.request('cargo');d.sample(0);
  return {THREE,d,view:new BoosterView18(),root:new THREE.Group()};
};
function probes(d,q){
  const tracks=new Map();
  d.tracks(q.s,q.c,q.h,20,(id,s,c,h,u,v,w,r,kind)=>{
    assert.ok(id<1e6&&id>=0&&!tracks.has(id)&&r>0&&[s,c,h,u,v,w,r].every(Number.isFinite));
    assert.equal(kind,'spacecraft');
    tracks.set(id,{s,c,h,u,v,w,r});
  });
  return tracks;
}

test('Static 13 m safety reservations pack in the actual walker tiles and leave the guest route open',()=>{
  assert.deepEqual(boosterWalkSolids18(DECK_S-400,DECK_S+20),[]);
  for(const b of Object.values(STANDS18)){
    const list=boosterWalkSolids18(b.s-13,b.s+13);
    assert.equal(list.length,1);assert.equal(list[0].r,13);
    for(const dest of [ENTRY,LIFT,OVERLOOK,{s:DECK_S,c:0}])assert.ok(Math.hypot(dest.s-b.s,dest.c-b.c)>150);
    for(const x of [-12.9,0,12.9])for(const z of [-12.9,0,12.9]){
      const [i,j]=tileOf(b.s+x,b.c+z);
      const a=i*TILE_S-1,e=(i+1)*TILE_S+1;
      const solids=deckSolids(a,e).concat(boosterWalkSolids18(a,e));
      const {n,left,data}=solidsOf(solids,i,j);
      assert.equal(left,0);
      assert.ok(n>0);
      const at=data.findIndex((v,k)=>k%8===1&&v===b.s);
      assert.ok(at>0);assert.equal(data[at-1],SOLID.post);
      close(data[at+1],b.c);close(data[at+3],13);
      assert.ok(data[at+6]>1.4&&data[at+6]<2);
    }
  }
});

test('Measured probe velocities include vehicle attitude and leg motion at 50 Hz',{skip:why},async()=>{
  const {d}=await scene();
  for(const t of [1,15.6,18,20,28,35]){
    d.sample(t,input);
    const before=d.actors.map(q=>probes(d,q));
    d.sample(t+DT,input);
    for(let i=0;i<d.actors.length;i++){
      const q=d.actors[i];
      for(const [id,p] of probes(d,q)){
        // The first 20 ms of line deployment emerges from a flush well.
        const a=before[i].get(id)??(q.link>0&&q.link<=DT/3&&id-820000-q.id*32>=18?
          {s:STANDS18[q.kind].s,c:STANDS18[q.kind].c-11.8,h:.08}:null);
        assert.ok(a);
        close((p.s-a.s)/DT,p.u);close((p.c-a.c)/DT,p.v);close((p.h-a.h)/DT,p.w);
      }
    }
  }
});

test('Body, moving feet and service line remain within the physical sweep on both tiers',{skip:why},async()=>{
  const {THREE,root,d,view}=await scene(),{floor:R}=RING;
  for(const t of [1,15.2,17.5,22,25,27.7,30.5,40,60]){
    const actors=d.sample(t,input),accepted=structuredClone(actors);
    for(const tier of [2,0]){
      for(let eye=0;eye<2;eye++)view.draw(root,actors,[2500+eye*.06,0,4300],tier);
      root.updateMatrixWorld(true);
      assert.deepEqual(actors,accepted);
      let draws=0,tri=0;
      root.traverseVisible(m=>{
        if(!m.geometry)return;
        draws++;tri+=(m.geometry.index?.count??m.geometry.attributes.position.count)/3*(m.count||1);
        assert.ok(m.matrixWorld.elements.every(Number.isFinite));
      });
      // Includes the solid receiver, both marked safety aprons and every
      // instance in the two volumetric wash passes. Leave margin beneath
      // the headset target of 20 draws and 20,000 triangles for the pair.
      assert.ok(draws<=18&&tri<(tier===0?16000:18500)&&tri>2300,
        JSON.stringify({tier,t,draws,tri}));
      for(const q of actors){
        const unit=view.units.get(q.kind);
        const hull=[...probes(d,q).values()].map(({s,c,h,r})=>({
          at:new THREE.Vector3((R-h)*Math.sin(s/R),c,(R-h)*Math.cos(s/R)),r
        }));
        const p=unit.ship.root.position;
        close(p.x,(R-q.h)*Math.sin(q.s/R));close(p.y,q.c);close(p.z,(R-q.h)*Math.cos(q.s/R));
        let checked=0;
        function check(m){
          if(!m.geometry||!/[.](body|gear|beacons|umbilical)$/.test(m.name))return;
          const attr=m.geometry.attributes.position,indices=m.geometry.index;
          const verify=v=>{
            v.applyMatrix4(m.matrixWorld);
            if(!hull.some(p=>v.distanceToSquared(p.at)<=p.r*p.r+1e-6))assert.fail([q.kind,t,tier,m.name,v.toArray()]);
            checked++;
          };
          for(let j=0;j<attr.count;j++)verify(new THREE.Vector3().fromBufferAttribute(attr,j));
          for(let j=0;j<indices.count;j+=3){
            const mid=new THREE.Vector3();
            for(let k=0;k<3;k++)mid.add(new THREE.Vector3().fromBufferAttribute(attr,indices.array[j+k]));
            verify(mid.multiplyScalar(1/3));
          }
        }
        unit.ship.root.traverseVisible(check);unit.root.traverseVisible(check);
        assert.ok(checked>800);
      }
    }
  }
  const other=new THREE.Group();
  view.draw(other,d.actors,[0,0,0],0);
  assert.equal(root.children.length,0);
  let visible=0;other.traverseVisible(m=>{if(m.geometry)visible++;});
  assert.equal(visible,0);
  view.hide();assert.equal(view.group.visible,false);
  view.dispose();assert.equal(other.children.length,0);
});

test('A full scheduled rotation of guest ships leaves both low freight corridors clear',{skip:why},async()=>{
  const {StationTraffic15}=await import('../src/station-traffic15.js');
  const fleet=new StationTraffic15();
  const pilot={sectorS:0,c:0,height:3};
  for(let t=1125;t<=1605;t+=.5){
    const ships=fleet.sample(t,pilot,{ringRange:5000});
    for(const b of Object.values(STANDS18))for(const a of ships){
      if(a.h<450)assert.ok(Math.hypot(a.s-b.s,a.c-b.c)>135);
    }
  }
});

test('The same exhaust volume expands in vacuum, shortens at the physical deck and goes out on shutdown',{skip:why},async()=>{
  const {THREE,root,d,view}=await scene();
  const [q]=d.sample(3,input);
  const put=shot=>view.draw(root,[shot],null,0);
  put(q);
  const plume=root.getObjectByName('freight18.plume'),mat=plume.material;
  assert.ok(plume.visible&&mat.isShaderMaterial&&mat.transparent&&!mat.depthWrite);
  assert.equal(mat.blending,THREE.NormalBlending);
  assert.equal(mat.uniforms.uFire.value.x,0);
  const span=mat.uniforms.uBox.value.x;
  put({...q,airDensity:1.18});
  assert.equal(mat.uniforms.uFire.value.x,1);
  assert.ok(mat.uniforms.uBox.value.x<span*.62);
  put({...q,airDensity:1.18,h:9.65,tiltS:0,tiltC:0});
  close(mat.uniforms.uDeck.value.w,9.65-7.47);
  assert.ok(mat.uniforms.uBox.value.y<3.2);
  assert.equal(mat.uniforms.uNoise.value.isData3DTexture,true);
  put({...q,thrust:0});assert.equal(plume.visible,false);
  assert.equal(root.getObjectByName('freight18.plume'),plume);
  view.dispose();
});

test('The two eyes share one wash pool per craft and the accepted suspended material determines light and opacity',{skip:why},async()=>{
  const {THREE,root,d,view}=await scene();
  const [q]=d.sample(23,input);
  const eye=[2500,0,4300],actors=[q],physics=structuredClone(q);
  view.draw(root,actors,eye,0);
  const gas=root.getObjectByName('freight18.wash');
  assert.ok(gas.isInstancedMesh&&gas.visible&&gas.material.isShaderMaterial);
  assert.ok(gas.material.transparent&&!gas.material.depthWrite&&gas.count===40);
  const attributes=gas.geometry.attributes,seeds=attributes.aCloud;
  assert.equal(seeds.count,gas.count);
  const values=gas.material.uniforms.uSteam.value.clone();
  assert.ok(values.y>0&&values.z>0&&values.z<1);
  view.draw(root,actors,[eye[0]+.064,0,eye[2]],0);
  assert.equal(root.getObjectByName('freight18.wash'),gas);
  assert.equal(gas.geometry.attributes.aCloud,seeds);
  assert.deepEqual(gas.material.uniforms.uSteam.value,values);
  assert.deepEqual(q,physics);
  view.draw(root,[{...q,surface:{...q.surface,dustCloud:0,waterCloud:0}}],eye,0);
  assert.equal(gas.visible,false);
  view.draw(root,[{...q,surface:{...q.surface,dustCloud:0,waterCloud:4}}],eye,0);
  assert.equal(gas.visible,true);
  assert.equal(gas.material.uniforms.uSteam.value.z,1);
  const shade=root.getObjectByName('freight18.load shadow');
  assert.ok(shade.material.uniforms.uPulse.value.y>0);
  view.dispose();
});

test('The loaded Three shader library accepts the illuminated panel, link and receiver hooks',{skip:why},async()=>{
  const {THREE,root,d,view}=await scene();
  const actors=d.sample(34,input);
  view.draw(root,actors,null,1);
  const library=THREE.ShaderLib.phong;
  let count=0;
  root.traverseVisible(mesh=>{
    if(!mesh.material?.isMeshPhongMaterial)return;
    const geo=mesh.geometry,mat=mesh.material;
    const shader={uniforms:{},fragmentShader:library.fragmentShader,vertexShader:library.vertexShader};
    mat.onBeforeCompile(shader);
    assert.equal(geo.attributes.aFinish18.count,geo.attributes.position.count);
    assert.ok(geo.attributes.aFinish18.array.every(Number.isFinite));
    assert.equal(shader.uniforms.uHot18,mat.userData.coat.hot);
    assert.ok(shader.vertexShader.includes('vFinish18=aFinish18'));
    assert.ok(shader.fragmentShader.includes('material.specularStrength*='));
    assert.ok(shader.fragmentShader.includes('outgoingLight=0.84'));
    if(mesh.name==='freight18.umbilical')assert.equal(shader.uniforms.uFeed18.value,1);
    count++;
  });
  assert.equal(count,8);
  const paused=actors.map(q=>({...q,phase:'paused',flow:0}));
  view.draw(root,paused,null,1);
  const link=root.getObjectByName('freight18.umbilical');
  assert.ok(link.visible);assert.equal(link.material.userData.coat.feed.value,0);
  view.dispose();
});
