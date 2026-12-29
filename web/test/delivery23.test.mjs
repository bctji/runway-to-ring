// The independent delivery presentation must fail closed on missing
// authority, stalled work, bad contact or missing stock. MIT.
import {test,after} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {create23,act23,step23,snapshot23,restore23} from '../src/hab23.js';
import {contact23,thrust23} from '../src/hab23-freight.js';
import {carrier23 as D,Delivery23} from '../src/delivery23.js';

const q=new Delivery23();
after(()=>q.dispose());
const close=(n,w,e=1e-6)=>assert.ok(Math.abs(n-w)<e,n+' expected '+w);
const basis={x:6.929,y:-.23767,z:-51.94947,yaw:165*Math.PI/180};
const surface=(x,z)=>.027*x-.021*z;
const options={sun:[-.5,.61,-.618],ground:surface};
function act(h,id){
  assert.ok(act23(h,id),id+' denied · '+h.note);
}
function start(t=0){
  const h=create23();act(h,'dispatch');step23(h,t);return h;
}
function view(h,opts={}){
  const before=snapshot23(h);
  q.update(h,.02,opts);q.group.updateMatrixWorld(true);
  assert.deepEqual(h,before,'visual ownership');
}
function parcelBox(){
  return new T.Box3().setFromObject(q.parcel,true);
}
function anchor(a){
  a.group.position.set(basis.x,basis.y,basis.z);
  a.group.rotation.y=-basis.yaw;
}
function world(x,y,z){
  const c=Math.cos(basis.yaw),s=Math.sin(basis.yaw);
  return new T.Vector3(basis.x+c*x-s*z,basis.y+y,basis.z+s*x+c*z);
}

test('transfer is not on the surface, then all motion and thrust agree with the freight model',()=>{
  const idle=create23();view(idle);assert.ok(!q.group.visible);
  const h=start(3.8);view(h);assert.ok(!q.group.visible);
  step23(h,.2);view(h);
  assert.equal(h.cargo.stage,'flight');
  assert.ok(q.group.visible&&q.jet.visible&&!q.shade.mesh.visible);
  close(q.carrier.position.x,120);close(q.carrier.position.y,144);
  const d=new T.Vector3(0,-1,0).applyQuaternion(q.jet.quaternion);
  const first=q.jet.material.uniforms.intensity.value;
  for(const seconds of [.02,.48,1.5,3,7,8,2,1]){
    const {fuelKg,vx,vy}=h.cargo,thrust=thrust23(h.cargo),mass=fuelKg+420;
    const bulk=Math.hypot(thrust.x,thrust.y);
    close(d.x,-thrust.x/bulk);close(d.y,-thrust.y/bulk);
    step23(h,seconds);view(h,options);
    const c=h.cargo;
    close((c.vx-vx)/seconds,thrust.x/mass);
    close((c.vy-vy)/seconds+1.62,thrust.y/mass);
    close(Math.log(mass/(420+c.fuelKg))*3100/seconds,bulk/mass);
    close(q.carrier.position.x,c.x);close(q.carrier.position.y,c.y);
    close(q.jet.material.uniforms.intensity.value,(420+c.fuelKg)/480);
    assert.ok(q.jet.visible);
  }
  assert.ok(q.shade.mesh.visible);
  assert.ok(q.jet.material.uniforms.intensity.value<first);
  step23(h,1);view(h);
  assert.equal(h.cargo.stage,'landed');
  assert.ok(q.parcel.visible&&!q.jet.visible);
  close(q.carrier.position.y,0);close(h.cargo.vy,-.3);
  assert.ok(h.cargo.fuelKg>0,'residuals are not an engine command');
});

test('engine cut can be ballistic loss, safe near-contact cutoff, or an unrelated pad obstruction',()=>{
  const h=start(9);act(h,'fail');view(h);
  assert.ok(h.cargo.fuelKg>0&&!q.jet.visible);
  const {vx,vy,fuelKg}=h.cargo;
  step23(h,.5);view(h);close(h.cargo.vx,vx);close(h.cargo.vy,vy-.81);close(h.cargo.fuelKg,fuelKg);
  step23(h,24);view(h,options);
  assert.equal(h.cargo.stage,'lost');
  assert.ok(q.carrier.position.x>1&&q.rig.rotation.z>0&&!q.jet.visible);
  close(q.carrier.position.x,h.cargo.x);
  close(q.carrier.position.y,surface(h.cargo.x,0));
  assert.equal(act23(h,'unload'),false);
  const late=start(27.89);act(late,'fail');step23(late,2);view(late);
  assert.ok(late.cargo.failed&&late.cargo.stage==='landed');
  assert.ok(q.group.visible&&!q.jet.visible);close(q.rig.rotation.z,0);
  const blocked=start(27.5);step23(blocked,.5,{landingClear:false});view(blocked);
  assert.ok(blocked.cargo.blocked&&!blocked.cargo.failed);
  assert.equal(blocked.cargo.stage,'lost');close(q.rig.rotation.z,0);
  assert.equal(act23(blocked,'claim'),false);
});

test('the hoist clears the carrier frame on its full travel, and a power stop and restore hold it',()=>{
  const h=start(28);act(h,'unload');
  const g=q.frame.geometry,pos=g.attributes.position;
  const region=new T.Box3(new T.Vector3(-1.88,-.21,-.46),new T.Vector3(.5,2,.46));
  const triangles=[];
  for(let i=0;i<g.index.count;i+=3){
    const triangle=new T.Triangle(...[0,1,2].map(j=>new T.Vector3().fromBufferAttribute(pos,g.index.getX(i+j))));
    if(region.intersectsTriangle(triangle))triangles.push(triangle);
  }
  assert.ok(triangles.length>200);
  let prev=0;
  for(let i=0;i<=200;i++){
    if(i)step23(h,.02);
    q.update(h,.02,options);q.group.updateMatrixWorld(true);
    const box=parcelBox();
    // The lower 10 mm belong to the two skids which intentionally sit
    // on the deck at the beginning. Add 5 mm to the rest of the body.
    box.min.y+=.010;box.expandByScalar(.005);
    assert.ok(!triangles.some(t=>box.intersectsTriangle(t)),'pallet clips frame at '+i);
    assert.ok(q.parcel.position.x<=prev+1e-8);
    prev=q.parcel.position.x;
    if(i===57||i===130){
      const savedPosition=q.parcel.position.clone();
      const wire=q.hoist.mesh.geometry.attributes.position.array.slice();
      act(h,'trip');step23(h,5);view(h,options);
      assert.ok(savedPosition.equals(q.parcel.position));
      assert.deepEqual(q.hoist.mesh.geometry.attributes.position.array,wire);
      const restored=new Delivery23();
      restored.update(restore23(snapshot23(h)),0,options);
      assert.ok(savedPosition.equals(restored.parcel.position));
      assert.deepEqual(restored.hoist.mesh.geometry.attributes.position.array,wire);
      restored.dispose();
      act(h,'trip');
    }
  }
  assert.equal(h.cargo.stage,'delivered');
  close(q.parcel.position.x,D.parcelX);
  close(q.parcel.position.y,surface(D.parcelX,0));
  const skids=q.parcel.geometry.attributes.position;
  let contacts=0;
  for(let i=0;i<skids.count;i++){
    if(skids.getY(i)>.041)continue;
    const p=new T.Vector3().fromBufferAttribute(skids,i).applyMatrix4(q.parcel.matrixWorld);
    close(p.y,surface(p.x,p.z));contacts++;
  }
  assert.equal(contacts,48,'four foot pads with shared face corners');
  assert.ok(q.parcel.visible);
  act(h,'claim');view(h,options);
  assert.ok(q.group.visible&&!q.parcel.visible);
  assert.ok(q.frame.visible&&!q.jet.visible);
  assert.equal(act23(h,'claim'),false);
});

test('each spent bay remains at its own measured position without a second available pallet',()=>{
  const h=start(28);act(h,'unload');step23(h,4);act(h,'claim');
  act(h,'dispatch');step23(h,4.35);act(h,'fail');step23(h,30);
  act(h,'dispatch');step23(h,12);
  const copies=[...h.stock.records.map(r=>({...r,...contact23(r)})),h.cargo];
  assert.deepEqual(copies.map(c=>c.stage),['claimed','lost','flight']);
  const scenes=copies.map((cargo,i)=>{
    const a=new Delivery23();
    anchor(a);a.group.position.z+=9*i;
    a.update({cargo},.04,options);a.group.updateMatrixWorld(true);
    const p=a.carrier.getWorldPosition(new T.Vector3());
    const desired=world(cargo.x,i===2?cargo.y:surface(cargo.x,0),0);
    desired.z+=9*i;
    close(p.distanceTo(desired),0);
    assert.equal(a.material.uniforms.serial.value,cargo.id);
    assert.equal(a.jet.visible,i===2);
    return a;
  });
  assert.ok(!scenes[0].parcel.visible&&scenes[1].parcel.visible);
  assert.ok(scenes[1].rig.rotation.z>0);
  for(const a of scenes)a.dispose();
});

test('all four feet and their projected contact marks follow a rotated slope as the sun moves',()=>{
  const h=start(28),a=new Delivery23();anchor(a);
  a.update(h,.02,options);a.group.updateMatrixWorld(true);
  const pos=a.pads.mesh.geometry.attributes.position;
  for(const f of a.pads.feet){
    const point=world(f.x,surface(f.x,f.z),f.z);
    const hit=new T.Raycaster(point.clone().add(new T.Vector3(0,-.11,0)),new T.Vector3(0,1,0))
      .intersectObject(a.pads.mesh,false)[0];
    assert.ok(hit);close(hit.point.distanceTo(point),0);
    close(pos.getY(f.start),surface(f.x,f.z));
  }
  const shade=a.shade.mesh.geometry.attributes.position;
  assert.ok(a.shade.mesh.visible&&a.shade.mesh.material.transparent);
  assert.ok(shade.getX(0)>0&&shade.getZ(0)>0);
  a.update(h,.02,{...options,sun:[.8,.49,.2]});
  assert.ok(shade.getX(0)<0&&shade.getZ(0)<0);
  for(let i=0;i<shade.count;i++){
    if(shade.getY(i)===0)continue;
    close(shade.getY(i),surface(shade.getX(i),shade.getZ(i))+.012,1e-5);
  }
  a.dispose();
});

test('stowed and extended equipment fit the actual yard envelope',()=>{
  function check(limit){
    const v=new T.Vector3();
    for(const m of [q.frame,q.pads.mesh,q.hoist.mesh,q.parcel]){
      const p=m.geometry.attributes.position;
      for(let i=0;i<p.count;i++){
        v.fromBufferAttribute(p,i).applyMatrix4(m.matrixWorld).sub(q.carrier.position);
        assert.ok(v.y<=D.height&&v.y>=-.00001,m.name+' height '+v.y);
        assert.ok(Math.hypot(v.x,v.z)<=limit,m.name+' footprint');
      }
    }
  }
  const h=start(12);view(h);check(D.radius);
  step23(h,16);act(h,'unload');
  for(const t of [.64,.57,.63,.6,1.56]){
    step23(h,t);view(h);check(D.reserve);
  }
  close(D.reserve,2.05);close(D.height,2.72);
});

test('bounded buffers, no scene light or clock, and a single release even after repeated seeks',()=>{
  const a=new Delivery23(),pool=new Set(),seen=new Map();
  let bytes=0,triangles=0,calls=0;
  a.group.traverse(m=>{
    assert.ok(!m.isLight);
    if(!m.geometry)return;
    calls++;
    const g=m.geometry;
    for(const item of [g,m.material]){
      if(seen.has(item))continue;
      seen.set(item,0);
      item.addEventListener('dispose',()=>seen.set(item,seen.get(item)+1));
    }
    for(const attr of [g.index,...Object.values(g.attributes)]){
      bytes+=attr.array.byteLength;pool.add(attr);
    }
    triangles+=g.index.count/3;
  });
  const states=[start(4),start(26.2),start(28),start(2)];
  for(let j=0;j<8;j++)for(const h of states){
    a.update(h,.1,options);
    a.group.traverse(m=>{
      if(!m.geometry)return;
      for(const attr of Object.values(m.geometry.attributes))assert.ok(pool.has(attr));
    });
  }
  for(const attr of pool)assert.ok(attr.array.every(Number.isFinite));
  assert.ok(calls<=6&&bytes<=320000&&triangles<=8500,JSON.stringify({calls,bytes,triangles}));
  a.dispose();a.dispose();assert.equal(a.group.children.length,0);
  for(const n of seen.values())assert.equal(n,1);
});
