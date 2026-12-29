import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {createModel24,stepModel24,model24Specs} from '../src/model24.js';
import {buildModel24} from '../src/model24-view.js';

const near=(a,b,e=1e-6)=>assert.ok(Math.abs(a-b)<e,a+' vs '+b);
function vertices(root,visitor) {
  root.updateMatrixWorld();
  const p=new T.Vector3();
  for(const m of root.children) {
    if(!m.visible) continue;
    const a=m.geometry.attributes.position;
    for(let i=0;i<a.count;i++) visitor(p.fromBufferAttribute(a,i).applyMatrix4(m.matrixWorld),m);
  }
}
const bounds=root=>{
  const box=new T.Box3();
  vertices(root,p=>box.expandByPoint(p));
  return box;
};

test('Flight bench, 1.64 m wing, three contact wheels and bounded draw complexity',t=>{
  const scene=new T.Scene(),model=buildModel24(scene);
  const q=createModel24('bench');
  const root=model.update(q),box=bounds(root);
  near(box.min.y,.90,.00001);
  near(box.max.z-box.min.z,model24Specs.span);
  near(box.max.x-box.min.x,1.148,.002);
  assert.ok(box.max.y<1.41);
  let triangles=0;
  const touches=new Set(),geometries=new Set(),materials=new Set();
  vertices(root,p=>{
    if(p.y<.902) touches.add(p.x>q.x?'nose':p.z>q.z?'right':'left');
  });
  assert.equal(touches.size,3);
  assert.equal(root.getObjectByName('Propeller blur').visible,false);
  assert.ok(root.children.length<=8);
  for(const mesh of root.children) {
    const g=mesh.geometry;
    geometries.add(g);
    materials.add(mesh.material);
    const count=(g.index?.count??g.attributes.position.count)/3;
    assert.ok(Number.isInteger(count));
    triangles+=count;
    for(const k of ['position','normal','color']) {
      const attr=g.attributes[k];
      if(!attr && mesh.material.isMeshBasicMaterial && k==='color') continue;
      assert.ok(attr.array.every(Number.isFinite));
      assert.equal(attr.count,g.attributes.position.count);
    }
    const n=g.attributes.normal;
    for(let i=0;i<n.count;i++) {
      near(Math.hypot(n.getX(i),n.getY(i),n.getZ(i)),1,.0001);
    }
  }
  assert.ok(triangles<5000);
  assert.equal(materials.size,2);
  t.diagnostic(JSON.stringify({meshes:root.children.length,materials:materials.size,triangles,bounds:box}));
  let disposed=0;
  for(const obj of [...geometries,...materials]) obj.addEventListener('dispose',()=>++disposed);
  model.dispose();
  assert.equal(scene.children.length,0);
  assert.equal(disposed,geometries.size+materials.size);
});

test('Body convention matches yaw zero, nose-up pitch and a positive right bank',()=>{
  const model=buildModel24(),s=createModel24('strip');
  const pose={...s,yaw:0,pitch:.2,roll:.35};
  const root=model.update(pose),dir=(x,y,z)=>new T.Vector3(x,y,z).applyQuaternion(root.quaternion);
  const forward=dir(1,0,0),right=dir(0,0,1);
  near(forward.x,0);
  near(forward.y,Math.sin(.2));
  near(forward.z,-Math.cos(.2));
  near(right.x,Math.cos(.35));
  near(right.y,-Math.cos(.2)*Math.sin(.35));
  const p=model.update(s);
  near(p.quaternion.angleTo(new T.Quaternion()),0);
  model.dispose();
});

test('An accepted flight drives each surface, gear and propeller without advancing the simulation',()=>{
  const model=buildModel24();
  const s=createModel24('launch');
  stepModel24(s,2.5);
  stepModel24(s,.15,{bank:.65,pitch:.58});
  const before=structuredClone(s),root=model.update(s);
  const object=name=>root.getObjectByName(name);
  near(object('Propeller').rotation.x,s.prop);
  assert.ok(object('Propeller blur').visible && object('Propeller blur').material.opacity>.05);
  assert.ok(object('Left flaperon').rotation.z>0);
  assert.ok(object('Right flaperon').rotation.z<0);
  assert.ok(object('Rudder').rotation.y>0);
  assert.ok(object('Elevator').rotation.z<0);
  assert.ok(object('Landing gear').rotation.z<0);
  const a=bounds(root);
  for(let j=0;j<200;j++) model.update(s);
  assert.deepEqual(s,before);
  assert.ok(a.equals(bounds(root)));
  model.dispose();
});

test('The actual circuit crosses the original Court 01 lens with a readable silhouette',t=>{
  const s=createModel24('demo');
  stepModel24(s,17.8,{}, {rho:h=>1.225*Math.exp(-h/75)*(1-(h/300)**4)**2});
  const model=buildModel24();
  const root=model.update(s);
  const deg=Math.PI/180;
  const camera=new T.PerspectiveCamera(2*Math.atan(Math.tan(39*deg)*9/16)/deg,16/9,.04,600);
  camera.position.set(3.22,1.74,-2.25);
  camera.rotation.set(10.86*deg,5.4*deg,0,'YXZ');
  camera.updateMatrixWorld();
  const rect=new T.Box2();
  vertices(root,p=>{
    p.project(camera);
    assert.ok(Math.abs(p.x)<1 && Math.abs(p.y)<1 && Math.abs(p.z)<1);
    rect.expandByPoint(new T.Vector2((1+p.x)*960,(1-p.y)*540));
  });
  const size=rect.getSize(new T.Vector2());
  assert.ok(size.x>65 && size.y>33,JSON.stringify(rect));
  t.diagnostic(JSON.stringify({screen:[1920,1080],lens:78,rect,size}));
  model.dispose();
});
