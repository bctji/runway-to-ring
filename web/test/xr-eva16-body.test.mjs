// World-space geometry and gesture alignment tests. No browser or GPU.
// MIT.
import test from 'node:test';
import assert from 'node:assert/strict';
import {Scene,Raycaster,Vector3,Quaternion} from 'three';
import {XREvaBody16} from '../src/xr-eva16-body.js';
import {WALK} from '../src/walk-core.js';
const V=Vector3;
function rig(t){
  const world=new Scene(),suit=new XREvaBody16(world);
  t.after(()=>suit.dispose());
  const hand=s=>({pos:[s*.23,-.24,-.35],quat:[0,0,0,1]});
  const xr={left:hand(-1),right:hand(1),origin:{x:0,y:0,z:0,s:0,c:1},
    pose:{transform:{position:{x:0,y:0,z:0},orientation:{x:0,y:0,z:0,w:1}}}};
  const pose={eye:[0,WALK.eye,0],fwd:[0,0,-1],right:[1,0,0],lean:[0,1,0]};
  const o={pressure:101325,jets:[0,0,0]},e={pack:{o},active:true,pose:f=>{assert.equal(f,.37);return pose;}};
  const draw=()=>{suit.draw(e,.37,xr);world.updateMatrixWorld(true);};
  draw();
  return {world,suit,xr,e,o,pose,draw};
}
test('Headset body, boot soles, wrists and tether fitting share the physical pose',t=>{
  const {suit,xr,pose,draw}=rig(t);
  const g=suit.root;
  assert(g.visible);
  let n=0;
  for(const part of g.children){
    assert(part.isMesh&&part.material.depthTest);
    for(const a of Object.values(part.geometry.attributes))assert(a.array.every(Number.isFinite));
    // A misplaced paint value in a loft row can become a finite radius
    // thousands of metres wide. Bound every posed vertex in metres.
    const attr=part.geometry.attributes.position,p=new V();
    for(let i=0;i<attr.count;i++){
      p.fromBufferAttribute(attr,i).applyMatrix4(part.matrixWorld);
      assert(p.y>=-.05&&p.y<1.6&&Math.abs(p.x)<.6&&Math.abs(p.z)<.55,part.name);
    }
    n+=part.geometry.index.count/3;
  }
  t.diagnostic(n+' triangles / '+g.children.length+' parts including both wash meshes');
  assert(n<22000);
  const ray=new Raycaster();
  const at=(...p)=>ray.set(new V(...pose.eye),new V(...p).sub(new V(...pose.eye)).normalize());
  for(const p of suit.parts){
    const {foot,base,lower,upper}=p;
    assert(upper.visible&&lower.visible&&!p.plume.visible);
    const w=xr[p.side<0?'left':'right'];
    assert(upper.position.distanceTo(base)<1e-7);
    assert(lower.position.distanceTo(new V(...w.pos).add(new V(0,WALK.eye-.004,.098)))<1e-7);
    const a=foot.geometry.attributes.position;
    let bottom=Infinity;
    for(let i=0;i<a.count;i++)bottom=Math.min(bottom,new V().fromBufferAttribute(a,i).applyMatrix4(foot.matrixWorld).y);
    assert(bottom>=0&&bottom<.006);
    at(p.side*.15,.05,-.264);assert.equal(ray.intersectObject(g)[0]?.object,foot);
    at(p.side*.273,1.42,.205);assert(ray.intersectObject(suit.torso).length);
  }
  at(0,1.07,-.055);assert(ray.intersectObject(suit.torso).length);
  // Neither eye sees a limb or mirror of the helmet on the forward ray.
  for(const x of [-.033,.033]){
    ray.set(new V(x,WALK.eye,0),new V(0,0,-1));
    assert(!ray.intersectObject(g).length);
  }
  const q=new Quaternion().setFromAxisAngle(new V(2,3,1).normalize(),2.86);
  for(const k of ['lean','right','fwd'])pose[k]=new V(...pose[k]).applyQuaternion(q).toArray();
  pose.eye=[-3842,44.3,2111.7];draw();
  assert(g.quaternion.angleTo(q)<1e-6);
  assert(g.localToWorld(new V(0,WALK.eye,0)).distanceTo(new V(...pose.eye))<1e-6);
  const clip=g.localToWorld(new V(0,1.07,-.055));
  const expected=new V(...pose.eye).add(new V(0,1.07-WALK.eye,-.055).applyQuaternion(q));
  assert(clip.distanceTo(expected)<1e-6);
});
test('Only delivered lift makes wash, and poses stay read-only across repeated eyes',t=>{
  const {e,o,pose,suit,draw,xr}=rig(t);
  o.jets=[0,1600,0];
  const first=structuredClone({o,pose,xr});
  draw();draw();
  assert.deepEqual({o,pose,xr},first);
  const jet=suit.parts[0].plume;
  assert(jet.visible&&suit.glow.opacity>0&&suit.lamps.visible);
  const h=jet.scale.y;
  o.jets=[0,3200,0];draw();assert(jet.scale.y>h);
  o.jets=[3150,-50,0];draw();assert(!jet.visible&&!suit.lamps.visible);
  xr.right=null;draw();assert(!suit.parts[1].upper.visible&&suit.parts[0].upper.visible);
  xr.pose.transform.position.y=-.29;draw();
  assert(!suit.torso.visible&&suit.legs.visible);
  suit.draw(e,.37,null);assert(!suit.root.visible);
  e.active=false;draw();assert(!suit.root.visible);
});
test('A visit releases all shared suit assets exactly once',t=>{
  const {suit,world,draw}=rig(t);
  const counts=new Map();
  for(const o of suit.root.children)for(const item of [o.geometry,o.material])if(!counts.has(item)){
    counts.set(item,0);item.addEventListener('dispose',()=>counts.set(item,counts.get(item)+1));
  }
  suit.dispose();suit.dispose();draw();
  assert(!world.children.length);
  assert([...counts.values()].every(c=>c===1));
});
