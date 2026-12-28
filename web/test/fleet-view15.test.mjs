// Exterior, attachment, lighting and residency checks. No renderer or WebGL needed. MIT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createFleetModel15,FLEET_DIMENSIONS15,fleetAnchors15} from '../src/fleet-view15.js';
const expected={
  regional:[30,27,9,2.5],jet:[39,36,12,3],heavy:[64,61,18,4.8],
  transfer:[33,20,9,2.9],cargo:[36,24,11,3.5]
};
const kinds=Object.keys(expected);
const close=(n,v,e=.0001)=>assert.ok(Math.abs(n-v)<e,n+' should be '+v+' within '+e);
const obj=(m,name)=>m.group.getObjectByName('fleet15.'+name);
const array=(m,name,attribute)=>obj(m,name).geometry.attributes[attribute].array;
const actor=(kind,extra={})=>Object.freeze({kind,id:37,gear:1,agl:expected[kind][3],phase:'parked',speed:0,...extra});
const box=(m,name)=>{
  const geometry=obj(m,name).geometry;
  geometry.computeBoundingBox();return geometry.boundingBox.clone();
};
function inspect(m){
  let calls=0,triangles=0;
  m.group.traverseVisible(o=>{
    if(!o.geometry)return;
    calls++;
    const g=o.geometry;
    for(const attr of Object.values(g.attributes))assert.ok(attr.array.every(Number.isFinite),o.name);
    if(g.index){
      assert.ok(g.index.array.every(i=>i<g.attributes.position.count));
      triangles+=g.index.count/3;
    }
  });
  return {calls,triangles};
}

for(const kind of kinds)test(kind+' preserves world dimensions, lights and tire contact across levels',t=>{
  const m=createFleetModel15(kind),[length,span,height,center]=expected[kind];
  const d=FLEET_DIMENSIONS15[kind];
  assert.deepEqual([d.length,d.span,d.height,d.center],expected[kind]);
  for(const [lod,distance,limit] of [[2,4,24000],[1,15*length,10000],[0,45*length,4200]]){
    m.update(actor(kind),1,312,distance);
    const {calls,triangles}=inspect(m);
    t.diagnostic('lod '+lod+' '+calls+' draws, '+triangles+' triangles');
    assert.equal(m.group.userData.detail,lod);
    assert.ok(calls<=5);
    assert.ok(triangles<=limit);
    const b=box(m,'shell').union(box(m,'equipment'));
    close(b.min.x,-length/2);close(b.max.x,length/2);
    close(b.min.y,-span/2);close(b.max.y,span/2);
    close(b.min.z,center-height);close(b.max.z,center);
    const v=array(m,'equipment','position');
    const wheels=fleetAnchors15(kind).wheels;
    for(const [x,y,z] of wheels){
      let gap=Infinity;
      for(let i=0;i<v.length;i+=3){
        if(Math.abs(v[i+2]-z)<.0001)gap=Math.min(gap,Math.hypot(v[i]-x,v[i+1]-y));
      }
      assert.ok(gap<d.tyre*.35,kind+' missing wheel '+[x,y,z]+' gap '+gap);
    }
  }
  m.dispose();
});

test('gear retracts, flaps move and deployment is a pure function of the current pose',()=>{
  for(const kind of kinds){
    const m=createFleetModel15(kind);
    const snapshot=()=>array(m,'equipment','position').slice();
    const set=gear=>m.update(actor(kind,{phase:'climb',gear,thrust:.8}),0,11,3);
    set(1);const down=snapshot(),g=obj(m,'equipment').geometry;
    const openCount=g.drawRange.count;
    set(.56);const partial=snapshot();set(0);
    const up=snapshot();
    assert.ok(g.drawRange.count>0&&g.drawRange.count<openCount,'gear bay masks wheels');
    assert.notDeepEqual(up,down);assert.notDeepEqual(partial,up);assert.notDeepEqual(partial,down);
    assert.ok(box(m,'equipment').max.z<FLEET_DIMENSIONS15[kind].center-.2,kind);
    set(.56);assert.deepEqual(snapshot(),partial);
    set(1);assert.deepEqual(snapshot(),down);assert.equal(g.drawRange.count,openCount);
    if(kind!=='cargo'&&kind!=='transfer'){
      m.update(actor(kind,{flaps:.95,spoilers:.4}),0,11,3);
      assert.notDeepEqual(snapshot(),down);
    }
    m.dispose();
  }
});

test('shared skins survive releasing another actor, with independent transforms, livery and motion',()=>{
  const a=createFleetModel15('jet',3),b=createFleetModel15('jet',3);
  a.group.position.set(8,5,-4);a.group.rotation.set(.1,.4,.7);
  const q=a.group.quaternion.clone();
  const still=actor('jet');
  a.update(still);b.update(still);
  assert.equal(obj(a,'shell').geometry,obj(b,'shell').geometry);
  const parked=array(a,'equipment','position').slice();
  b.update(actor('jet',{gear:.2}));
  assert.deepEqual(array(a,'equipment','position'),parked);
  assert.notDeepEqual(array(b,'equipment','position'),parked);
  let freed=0;
  obj(a,'shell').geometry.addEventListener('dispose',()=>freed++);
  const original=array(a,'shell','color').slice();
  b.dispose();b.dispose();assert.equal(freed,0);
  a.update(actor('jet',{livery:5}));assert.equal(freed,1);
  assert.notDeepEqual(array(a,'shell','color'),original);
  assert.deepEqual(a.group.position.toArray(),[8,5,-4]);assert.ok(a.group.quaternion.equals(q));
  a.dispose();assert.equal(a.group.children.length,0);
});

test('night cabin, strobes and drive light follow aircraft phase on the simulation clock',()=>{
  const m=createFleetModel15('transfer',2);
  const a=actor('transfer',{id:0,phase:'final',speed:38,thrust:.88,nozzle:90});
  const show=(night,t)=>{
    m.update(a,night,t,40);
    return array(m,'running-lights','color').slice();
  };
  show(0,0);assert.equal(obj(m,'cabin').visible,false);
  const flash=show(1,0);assert.ok(obj(m,'cabin').visible);
  const ordinary=show(1,.36);assert.notDeepEqual(flash,ordinary);
  assert.ok(ordinary[0]>ordinary[1]&&ordinary[4]>ordinary[3]);
  assert.ok(ordinary[27]>0&&ordinary[29]>ordinary[27]);
  assert.deepEqual(show(1,0),flash);
  m.update(actor('transfer',{id:0,phase:'parked',thrust:0}),0,0,40);
  assert.ok(array(m,'running-lights','color').every(x=>x===0));
  m.dispose();
});

test('the contact shade stays on the ground while the nose rises',()=>{
  const m=createFleetModel15('heavy');
  const a=actor('heavy',{bank:3,pitch:6,agl:5.22});
  m.group.rotation.set(a.bank*Math.PI/180,a.pitch*Math.PI/180,.32,'ZYX');
  m.group.position.z=-a.agl;
  m.update(a,0,45,17);
  const plane=obj(m,'contact');
  assert.ok(plane.visible);
  const map=plane.material.map.image;
  assert.ok(map.data.some((x,i)=>i%4===3&&x>135));
  assert.equal(map.data[3],0);
  m.group.updateMatrixWorld(true);
  for(const u of [-18,18])for(const v of [-15,15]){
    const p=new THREE.Vector3(u,v,0).applyMatrix4(plane.matrixWorld);
    close(p.z,-.047);
  }
  m.update(actor('heavy',{agl:180}),0,100,300);
  assert.equal(plane.visible,false);m.dispose();
});
