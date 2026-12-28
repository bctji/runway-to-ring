// Synthetic WebXR controller poses, actual animated meshes. MIT.
import test from 'node:test';
import assert from 'node:assert/strict';
import {Euler,Matrix4,Quaternion,Raycaster,Scene,Vector3 as V} from 'three';
import {Body13} from '../src/xr-body13.js';
import {fingerTip11,wristPose11} from '../src/xr-walk-hands11.js';
import {BANKS13,hit13} from '../src/xr-switches13-layout.js';
import {LOOP13,THROW13} from '../src/xr-touch13.js';

const sides=['left','right'];
const vec=xyz=>new V(...xyz);
const q=(a,b,c)=>new Quaternion().setFromEuler(new Euler(a,b,c,'YXZ')).toArray();
const sample=side=>({pos:[side==='left'?-.27:.27,-.28,-.35],quat:[0,0,0,1],source:{handedness:side}});
const close=(a,b,e=1e-6)=>assert(Math.abs(a-b)<e,a+' differs from '+b);
function eachVertex(mesh,fn,frame=mesh.matrixWorld){
  const p=new V();
  for(let i=0;i<mesh.geometry.attributes.position.count;i++)fn(mesh.getVertexPosition(i,p).applyMatrix4(frame),i);
}
function fixture(run){
  const old=globalThis.document;
  const g={beginPath(){},roundRect(){},fill(){},clearRect(){},fillRect(){},fillText(){}};
  globalThis.document={createElement:()=>({getContext:()=>g})};
  const ctx={core:{s:{t:91,auto:0,prop:21560}},input:{hands:{yaw:0,brake:0}}};
  const xr={left:sample('left'),right:sample('right')};
  const scene=new Scene(),body=new Body13(scene);
  let now=0;
  const draw=(frame={},dt=90)=>{
    body.draw(ctx,xr,frame,now+=dt);
    scene.updateMatrixWorld(true);
  };
  try{run({ctx,xr,scene,body,draw});}finally{
    body.dispose();if(old)globalThis.document=old;else delete globalThis.document;
  }
}

test('Free index tips and the resting watch follow the controller coordinate convention',()=>fixture(({body,xr,ctx,draw})=>{
  assert(!body.root.visible);
  draw();
  const w=wristPose11(xr.left);
  close(body.watch.mount.getWorldPosition(new V()).distanceTo(vec(w.pos)),0);
  close(body.watch.mount.getWorldDirection(new V()).distanceTo(vec(w.normal)),0);
  for(const rot of [[.23,.27,-.53],[-.35,.44,.1],[.02,-.3,.37]]){
    for(const side of sides)xr[side].quat=q(...rot);
    const before=structuredClone({ctx,xr});draw();
    assert.deepEqual({ctx,xr},before);
    for(const side of sides){
      const p=body[side],tip=vec(fingerTip11(xr[side]));
      assert(p.hand.visible&&p.fore.visible&&p.upper.visible&&!p.grip.visible);
      close(p.hand.position.distanceTo(vec(xr[side].pos)),0);
      let best=Infinity;
      eachVertex(p.skin,v=>{best=Math.min(best,v.distanceTo(tip));});
      close(best,0);
      assert(p.elbow.y<p.shoulder.y&&p.elbow.x*p.sign>.16);
      assert(p.wrist.distanceTo(p.elbow)<.31);
      const sleeveEnd=p.fore.localToWorld(new V(0,0,.24));
      close(sleeveEnd.distanceTo(p.elbow),0);
    }
  }
}));

test('Both hands seat the pad on each switch without moving a controller or the active grip',()=>fixture(({body,xr,draw})=>{
  for(const bank of BANKS13){
    const inv=new Matrix4().makeBasis(vec(bank.across),vec(bank.up),vec(bank.out)).setPosition(vec(bank.origin)).invert();
    const side=bank.side<0?'left':'right',p=body[side],h=xr[side];
    for(const {point,id} of bank.cells)for(const angles of [[0,0,0],[-.38,-bank.side*.65,0],[-.46,-bank.side*.80,.30]]){
      h.pos=[0,0,0];h.quat=q(...angles);h.trigger=true;
      h.pos=vec(point).sub(vec(fingerTip11(h))).addScaledVector(vec(bank.out),.018).toArray();
      const tip=fingerTip11(h),hit=hit13(tip);
      assert.equal(hit.id,id);
      const frame={tips:{[side]:tip},targets:{[side]:hit.point},hover:{[side]:id}};
      const before=structuredClone({frame,h});
      draw(frame);
      assert.deepEqual({frame,h},before);
      let best=Infinity,deepest=Infinity;
      const center=vec(point).applyMatrix4(inv);
      eachVertex(p.skin,v=>{
        best=Math.min(best,v.distanceTo(center));
        if(Math.abs(v.x)<.114&&Math.abs(v.y)<.139)deepest=Math.min(deepest,v.z);
      },inv.clone().multiply(p.skin.matrixWorld));
      close(best,0);
      assert(deepest>.018,id+' hand intersected the panel');
      for(const item of [p.upper,p.fore])eachVertex(item,v=>{
        assert(Math.abs(v.x)>.114||Math.abs(v.y)>.139||v.z>.045,id+' sleeve crossed hardware');
      },inv.clone().multiply(item.matrixWorld));
      const capture=side==='left'?'lever':'stick';
      draw({...frame,captured:{[side]:capture}});
      close(p.hand.position.distanceTo(vec(h.pos)),0);
      assert(p.grip.visible);assert.deepEqual(p.skin.morphTargetInfluences,[1,1]);
      draw({targets:{[side]:[1,0,0]}});
      close(p.hand.position.distanceTo(vec(h.pos)),0);
    }
  }
}));

test('Only captured palm grips appear. Curl, stick, lever, toe brake and yaw animate independently',()=>fixture(({body,xr,ctx,draw})=>{
  draw();
  const {left:l,right:r}=body;
  const knee=r.knee.rotation.x,toe=r.ankle.rotation.x;
  xr.right.trigger=true;draw();assert.deepEqual(r.skin.morphTargetInfluences,[0,1]);
  assert(!r.grip.visible&&!l.grip.visible);
  xr.right.trigger=false;draw();
  const before=r.elbow.clone();
  const f={captured:{left:'lever',right:'stick'},stick:[.8,-.5],throttle:.75};
  ctx.input.hands={yaw:.7,brake:1};
  xr.right.pos[2]-=.16;
  draw(f,32);
  assert(r.grip.visible&&l.grip.visible);
  assert(r.skin.morphTargetInfluences[0]>0&&r.skin.morphTargetInfluences[0]<1);
  assert(r.elbow.distanceTo(before)>.03);
  assert(l.knee.rotation.x<knee&&r.knee.rotation.x>knee);
  assert(r.ankle.rotation.x>toe&&r.pedal.parent===r.ankle);
  assert(r.grip.rotation.x>0&&r.grip.rotation.z>0&&l.grip.rotation.x<0);
  draw(f);assert.deepEqual(l.skin.morphTargetInfluences,[1,1]);
  draw();assert(!l.grip.visible&&!r.grip.visible);
}));

test('The emergency opening clears both thighs and a captured fist follows the horizontal tube',()=>fixture(({body,xr,draw})=>{
  draw();
  eachVertex(body.lap,p=>{
    if(Math.abs(p.z-LOOP13[2])<.08&&p.y>-.64)assert(Math.abs(p.x)>.092);
  });
  for(const side of sides){
    const p=body[side],h=xr[side];
    for(const travel of [0,.35,.75,.99]){
      const point=vec(LOOP13);point.y+=THROW13*travel;
      h.pos=point.clone().add(new V(p.sign*.025,.011,.006)).toArray();
      draw({captured:{[side]:'escape'},escapePoint:point.toArray()});
      const center=p.hand.localToWorld(new V(-p.sign*.021,0,-.023));
      const shaft=new V(0,1,0).applyQuaternion(p.hand.quaternion);
      close(Math.abs(shaft.x),1);
      close(center.y,point.y+.009);close(center.z,point.z);
      assert(Math.abs(center.x)<=.020001&&!p.grip.visible);
      assert.deepEqual(p.skin.morphTargetInfluences,[1,1]);
    }
    draw();close(p.hand.position.distanceTo(vec(h.pos)),0);
  }
  draw({ejected:true,live:false,captured:{left:'lever',right:'stick'}});
  assert(body.root.visible);
  for(const k of sides)assert(body[k].hand.visible&&body[k].knee.visible&&!body[k].pedal.visible&&!body[k].grip.visible);
}));

test('Pilot geometry stays clear of a raised dial and no equipment follows a head turn',()=>fixture(({body,xr,draw})=>{
  xr.left.pos=[-.15,-.175,-.46];xr.left.quat=q(.33,-.44,-.16);
  draw();
  const front=body.watch.dial.getWorldPosition(new V()),fore=body.left.fore.matrixWorld.clone();
  const ray=new Raycaster(new V(),front.clone().normalize(),0,front.length()-.001);
  assert.deepEqual(ray.intersectObjects([body.left.skin,body.left.fore,body.left.upper]),[]);
  for(const yaw of [-2.8,-.3,1.7,3.1]){
    xr.origin={x:0,y:0,z:0,s:0,c:1};
    xr.pose={transform:{position:{x:.08,y:.03,z:0},orientation:{x:0,y:Math.sin(yaw/2),z:0,w:Math.cos(yaw/2)}}};
    draw();
    assert(fore.equals(body.left.fore.matrixWorld));
    close(body.watch.dial.getWorldPosition(new V()).distanceTo(front),0);
  }
  for(const mode of [{menu:true},{review:{active:true}},{liveView:'chase'},{foot:{}}]){
    Object.assign(xr,mode);draw();assert(!body.root.visible);delete xr[Object.keys(mode)[0]];
    draw();assert(body.root.visible);
  }
  for(const lost of [null,{pos:[1,0,0],quat:[0,0,0,0]},{pos:[NaN,0,0],quat:q(0,0,0)}]){
    xr.left=lost;draw();assert(!body.left.hand.visible&&!body.left.fore.visible&&!body.left.upper.visible);
    assert(body.right.hand.visible);
  }
}));

test('The cuff pivots under flexion without pulling the elbow or pushing fabric through the dial',()=>fixture(({body,xr,draw})=>{
  const {left,watch}=body;
  let readable=0;
  for(const x of [-.4,-.25,-.08])for(const y of [-.1,-.28,-.44])for(const z of [-.26,-.44,-.57])
  for(const pitch of [-.45,0,.45])for(const yaw of [-.5,0,.5])for(const roll of [-.7,0,.7]){
    xr.left.pos=[x,y,z];
    xr.left.quat=new Quaternion().setFromEuler(new Euler(pitch,yaw,roll)).toArray();
    draw();
    const face=watch.dial.getWorldPosition(new V()),toEye=face.clone().normalize().negate();
    assert(face.distanceTo(left.wrist)<.07601);
    if(watch.dial.getWorldDirection(new V()).dot(toEye)<.58||face.length()<.14)continue;
    assert(left.shoulder.distanceTo(left.elbow)<.42);
    const parts=[left.skin,left.fore,left.upper];
    const ray=new Raycaster(new V(),toEye.negate(),0,face.length()-.001);
    assert.equal(ray.intersectObjects(parts).length,0);
    const local=watch.mount.matrixWorld.clone().invert();
    for(const item of parts)eachVertex(item,v=>{
      if(Math.abs(v.x)<.056&&Math.abs(v.y)<.035&&v.z<.075)assert(v.z<0);
    },local.clone().multiply(item.matrixWorld));
    readable++;
  }
  assert(readable>200);
}));

test('Opaque, metre-scale indexed meshes and one persistent dial stay within the draw budget',()=>fixture(({body,scene,draw})=>{
  draw({captured:{left:'lever',right:'stick'}});
  const counts=new Map(),maps=new Set();
  let triangles=0,draws=0;
  scene.traverseVisible(o=>{
    assert(!o.isLight);
    if(!o.isMesh)return;
    const g=o.geometry,m=o.material;
    assert(g.index&&m.depthTest&&m.depthWrite&&!m.transparent);
    assert(o.matrixWorld.elements.every(Number.isFinite));
    for(const attr of [...Object.values(g.attributes),...Object.values(g.morphAttributes).flat()]){
      assert(attr.array.every(Number.isFinite));
      assert.equal(attr.count,g.attributes.position.count);
    }
    for(const a of [g.attributes.position,...(g.morphAttributes.position||[])])
      assert(a.array.every(x=>Math.abs(x)<.8),o.name+' outside its local envelope');
    for(const x of g.index.array)assert(x<g.attributes.position.count);
    if(m.map)maps.add(m.map);
    for(const resource of [g,m,m.map])if(resource&&!counts.has(resource)){
      counts.set(resource,0);resource.addEventListener('dispose',()=>counts.set(resource,counts.get(resource)+1));
    }
    draws++;triangles+=g.index.count/3;
  });
  assert(draws<=18&&triangles<32000);assert.equal(maps.size,1);
  const map=body.watch.map;
  body.hide();draw();assert.equal(map,body.watch.map);
  body.dispose();body.dispose();assert.equal(scene.children.length,0);
  assert([...counts.values()].every(n=>n===1));
}));
