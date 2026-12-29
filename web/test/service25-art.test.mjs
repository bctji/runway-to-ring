// Node-only measurements on the real buildCraft meshes, actual renderer
// buffers and the two service views. No renderer, clock, action or store. MIT.
import {test,after} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {buildCraft,ZONE} from '../src/craft-parts.js';
import {edgeAt,GROUND,chunkAt,poseAll,BONE} from '../src/craft-shape.js';
import {ServiceArt25,SERVICE25 as S,onHull25} from '../src/service25-art.js';

const art=new ServiceArt25(),center=new T.Vector3(...S.centre),out=new T.Vector3(...S.normal);
const drone={x:-5.013,y:-.6,z:6.869,yaw:-.425,pitch:0,lamp:1,powered:true};
const human={x:-4.9,y:-1.35,z:7.05,yaw:-.449,pitch:.577};
const xyz=({x,y,z})=>new T.Vector3(x,y,z);
const near=(a,b,e=1e-6)=>assert.ok(Math.abs(a-b)<e,a+' expected '+b);
const direction=({yaw,pitch})=>new T.Vector3(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),-Math.cos(yaw)*Math.cos(pitch));
const visible=(root=art.group)=>{
  const result=[];
  root.traverseVisible(m=>{if(m.isMesh)result.push(m)});
  return result;
};
function draw(bits,changes={}){
  const view={bits,tick:1400,enabled:true,actor:0,op:0,light:.88,drone,...changes};
  const before=structuredClone(view);
  art.update(view);art.group.updateMatrixWorld(true);
  assert.deepEqual(view,before);
}
const hit=(origin,dir,meshes)=>new T.Raycaster(origin,dir).intersectObjects(meshes,false)[0];
function visual(eye,u,v,d){
  const p=xyz(eye),target=new T.Vector3(...onHull25(u,v,d));
  const h=hit(p,target.sub(p).normalize(),visible(art.mount));
  assert.ok(h);
  const i=4*h.face.a,rgba=h.object.geometry.attributes.lacquer.array;
  return {part:h.object.name,rgb:(rgba[i]<<16)+(rgba[i+1]<<8)+rgba[i+2],distance:h.distance};
}
after(()=>art.dispose());

function wing(detail){
  const {craft}=buildCraft(detail,true),faces=[];
  // Exact hull triangles in the neighbourhood of the tile. Their bone
  // is the unbroken starboard wing, with the identity parked pose.
  for(let i=0;i<craft.idx.length;i+=3){
    const tri=craft.idx.slice(i,i+3);
    if(craft.tone[tri[0]*4+3]!==ZONE.carbon||craft.pos[tri[0]*3+2]<4)continue;
    if(!tri.some(k=>Math.abs(craft.pos[3*k]-S.centre[0])<2.5))continue;
    for(const k of tri)assert.equal(craft.bone[k],BONE.wingR);
    faces.push(...tri);
  }
  assert.ok(faces.length>=120);
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(craft.pos,3));
  g.setIndex(faces);
  return new T.Mesh(g,new T.MeshBasicMaterial({side:T.DoubleSide}));
}

test('the commissioned patch belongs to the physical starboard swept edge at every graphics tier',()=>{
  assert.deepEqual(S.centre,edgeAt(-5.4,Math.PI/2));assert.equal(chunkAt(...S.centre),'wingR');
  assert.deepEqual(poseAll({})[BONE.wingR],[1,0,0,0,0,1,0,0,0,0,1,0]);
  near(GROUND,-3);near(S.normal[0]/S.normal[2],.4526,1e-10);
  const a=new T.Vector3(...onHull25(-.4,0)),b=new T.Vector3(...onHull25(.4,0));
  near(a.distanceTo(b),.80);near(onHull25(0,.09)[1]-onHull25(0,-.09)[1],.18);
  for(let j=0;j<=16;j++){
    const [x,y,z]=onHull25(.21,.18*(j/16-.5));
    const actual=edgeAt(x,Math.acos((y+.6)/.115));
    near(z,actual[2],1e-10);near(y,actual[1],1e-10);
  }
  draw(3);
  const dir=out.clone().negate();
  const support=art.panel.support;
  for(const detail of [0,1,2]){
    const surface=wing(detail),body=[surface];
    for(const u of [-.399,-.271,-.12,0,.089,.249,.399]){
      for(let j=-89;j<=89;j++){
        const v=j*.001;
        const origin=new T.Vector3(...onHull25(u,v,.31));
        const contact=hit(origin,dir,body);
        assert.ok(contact,'missing physical wing at detail '+detail);
        const dz=contact.distance-.31;
        assert.ok(dz>-.0065&&dz<.038,'measured chord relative to continuous shape');
        // The rear of the curved skirt is embedded even in the lowest
        // detail chord. The visible backing stays clear of the skin.
        assert.ok(dz<.048-S.standoff);
        if(j%7===0||j===89||j===-89){
          const mount=hit(origin,dir,[support]);
          assert.ok(mount&&contact.distance-mount.distance>.002,'support z-fighting at '+[detail,u,v]);
        }
      }
    }
    surface.geometry.dispose();surface.material.dispose();
  }
});

test('both eyes are eligible sight lines and the two defects remain independent before and after work',()=>{
  for(const eye of [human,drone]){
    const delta=xyz(eye).sub(center),distance=delta.length();
    assert.ok(distance>=.35&&distance<=1.65);
    assert.ok(delta.normalize().dot(out)>.5&&direction(eye).dot(delta)<-.999);
    const seen=[];
    for(const bits of [0,1,2,3]){
      draw(bits,{firstPerson:eye===drone});
      const seam=visual(eye,-.046,-.025,.013),socket=visual(eye,.183,-.004,.037);
      assert.equal(seam.rgb,bits&2?0xa56a40:0x4c565e,'recessed backing or carbon');
      assert.equal(socket.part,bits&1?'R-25 · saddle':'R-25 · locking collar');
      seen.push([seam,socket]);
    }
    assert.deepEqual(seen[0][0],seen[1][0]);
    assert.deepEqual(seen[0][1],seen[2][1]);
    assert.ok(seen[2][0].distance>seen[0][0].distance+.004,'physical recess, not a colour change');
    draw(1,{sealTick:900});
    assert.deepEqual(visual(eye,.183,-.004,.037),seen[1][1]);
    assert.equal(visual(eye,-.046,0,.013).rgb,0xabb8c6,'fresh splice');
    assert.equal(visual(eye,-.046,-.031,.0247).rgb,0x2cc0bd,'witness crossing the splice');
    draw(2,{calTick:905});
    assert.deepEqual(visual(eye,-.046,-.025,.013),seen[2][0]);
    assert.ok(art.lead.plug.getObjectByName('R-25 · torque paint').visible);
    draw(3,{calTick:905,sealTick:900});
    assert.deepEqual(visual(eye,-.046,-.025,.013),seen[3][0]);
    assert.deepEqual(visual(eye,.183,-.004,.037),seen[3][1]);
    assert.ok(!art.lead.plug.getObjectByName('R-25 · torque paint').visible);
    draw(0,{calTick:1500,sealTick:1500});
    assert.deepEqual(visual(eye,-.046,-.025,.013),seen[0][0],'no future witness after seek');
  }
});

function wireLength(){
  const pos=art.lead.wire.geometry.attributes.position;
  const p=new T.Vector3(),last=p.clone(),q=p.clone();
  let length=0;
  for(let j=0;j<=24;j++){
    p.set(0,0,0);
    for(let i=0;i<8;i++)p.add(q.fromBufferAttribute(pos,(j?j*16-8:0)+i));
    p.multiplyScalar(1/8);
    if(j)length+=last.distanceTo(p);
    last.copy(p);
  }
  return length;
}
function maxRadius(root,origin){
  let r=0;
  const p=new T.Vector3();
  for(const m of visible(root)){
    const pos=m.geometry.attributes.position;
    for(let i=0;i<pos.count;i++){
      p.fromBufferAttribute(pos,i).applyMatrix4(m.matrixWorld);
      r=Math.max(r,p.distanceTo(origin));
    }
  }
  return r;
}
test('only paid technician work moves a contact head and the harness retains its length',()=>{
  draw(3);const loose=art.lead.plug.position.clone();
  const before=art.lead.wire.geometry.attributes.position.array.slice();
  for(const [op,ms] of [[2,1600],[3,4800],[4,2600]]){
    const head=art.tool.tools[op-2];
    draw(3,{actor:1,op,elapsedMs:400,targetMs:ms});assert.ok(!head.visible);
    draw(3,{actor:2,op,elapsedMs:0,targetMs:ms});assert.ok(!head.visible);
    for(let j=1;j<ms/20;j++){
      draw(3,{actor:2,op,elapsedMs:j*20,targetMs:ms});
      assert.ok(head.visible&&art.tool.tools.filter(m=>m.visible).length===1);
      assert.ok(maxRadius(head,center)<.32,'contact head outside work envelope');
      near(wireLength(),.144,.000012);
    }
    if(op===4){
      assert.ok(art.lead.plug.position.distanceTo(loose)>.028);
      assert.ok(art.lead.plug.position.x>.21,'unpaid completion cannot seat the lead');
    }
    draw(3,{actor:2,op:0});
    assert.ok(!head.visible);near(art.lead.plug.position.distanceTo(loose),0);
    assert.deepEqual(art.lead.wire.geometry.attributes.position.array,before,'cancel and restore');
  }
  draw(0,{calTick:1300});
  near(art.lead.plug.position.x,.183);near(wireLength(),.144,.000012);
});

test('the tilted lens retains the supplied eye, counter-rotating collars and appropriate illumination',()=>{
  for(const pitch of [-1.45,-.7,0,.45,.95,1.45])for(const yaw of [0,.87,-1.1,Math.PI]){
    const p={...drone,pitch,yaw};draw(1,{drone:p});
    const {root,lens,loops}=art.drone;
    near(lens.localToWorld(new T.Vector3(0,0,-.056)).distanceTo(xyz(p)),0);
    const look=new T.Vector3(0,0,-1).transformDirection(lens.matrixWorld);
    near(look.distanceTo(direction(p)),0);
    assert.ok(maxRadius(root,xyz(p))<S.droneRadius);
    near(loops[0].rotation.y,-loops[1].rotation.y);
  }
  const u=art.material.uniforms;
  draw(1,{firstPerson:true,light:1});assert.ok(!art.drone.root.visible&&art.mount.visible);
  near(u.access25.value,1);near(u.lamp25.value,1);
  draw(1,{light:0,drone:{...drone,powered:false}});
  assert.ok(art.drone.root.visible);near(u.lamp25.value,0);near(u.status25.value,0);
  near(u.access25.value,0);
  draw(0,{drone:null});assert.ok(!art.drone.root.visible);
  for(const v of [null,{}, {enabled:false,bits:1},{enabled:0,bits:0},{bits:7}]){
    art.update(v);assert.ok(!art.group.visible);
  }
});

test('no pilot UI, aircraft lights, growing buffers or duplicate releases',()=>{
  const seen=new Map(),attributes=new Set();
  let bytes=0,tris=0;
  function watch(x){
    if(seen.has(x))return;
    seen.set(x,0);x.addEventListener('dispose',()=>seen.set(x,seen.get(x)+1));
  }
  const q=new ServiceArt25();
  q.group.traverse(o=>{
    assert.ok(!o.isLight&&!o.isCamera&&!o.isSprite);
    if(!o.geometry)return;
    const g=o.geometry;watch(g);watch(o.material);
    for(const a of [g.index,...Object.values(g.attributes)]){
      attributes.add(a);bytes+=a.array.byteLength;
    }
    tris+=g.index.count/3;
    assert.ok(g.index.array.every(k=>k<g.attributes.position.count));
  });
  let calls=0;
  for(let i=0;i<100;i++){
    q.update({bits:i%4,drone,tick:i+200,sealTick:12,calTick:9,actor:2,op:2+i%3,elapsedMs:20*i,targetMs:2400});
    calls=Math.max(calls,visible(q.group).length);
    for(const m of visible(q.group))for(const a of Object.values(m.geometry.attributes)){
      assert.ok(attributes.has(a));
    }
  }
  for(const a of attributes)assert.ok(a.array.every(Number.isFinite));
  assert.ok(tris<18000&&bytes<710000&&calls<=11,JSON.stringify({bytes,tris,calls}));
  q.dispose();q.dispose();
  assert.equal(q.group.children.length,0);
  for(const n of seen.values())assert.equal(n,1);
});
