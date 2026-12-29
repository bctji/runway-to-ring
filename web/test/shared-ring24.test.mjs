// The street, pool, walking map, flight camera and Guard use one Ring. MIT.
import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3,Group,Scene,Matrix4} from 'three';
import {coord24,frame24,placement24,DistrictRing24} from '../src/district24-horizon.js';
import {grove24} from '../src/district24-wood.js';
import {BUILDINGS,OBSTACLES,parcelAt24} from '../src/city-plan.js';
import {siteBoxes24,sites24} from '../src/site24-plan.js';
import {makeAirspace} from '../src/airspace.js';
import {RING} from '../src/core.js';
import {districtAt} from '../src/districts.js';
import {waterAt,heightAt} from '../src/ring-land.js';
import {onStreet} from '../src/city-lanes.js';
import {CELL,STRIDE,treesIn} from '../src/ring-wood.js';
import {OpenSolids} from '../src/ground-solid.js';
import {TILE_S,solidsOf,tileOf} from '../src/walk-land.js';

const entries=[['homestead',7.24,-35,7,'site24-brookhaven'],['riviera',0,0,72,'site24-terrace']];
const near=(a,b)=>assert(Math.abs(a-b)<1e-7,a+' vs '+b);

test('The domestic camera borrows the flight Ring itself, uses the correct current station, then returns it intact',()=>{
 const holder=new Scene(),group=new Group(),city=new Group();
 group.add(city);holder.add(group);group.position.set(44,55,66);group.visible=false;
 const prior={t:1},origCam={},ring={scene:prior,group,open:{sites24:{visitor:null},camera:origCam},deck:{update(){}},
   update(p,axis,ref,t){
     group.position.fromArray(p);const x=new Vector3(...ref),y=new Vector3(...axis);
     group.quaternion.setFromRotationMatrix(new Matrix4().makeBasis(x,y,new Vector3().crossVectors(x,y)));
     assert.equal(t,1250)
   }};
 const view=new DistrictRing24({ring,renderer:{getPixelRatio:()=>1},quality:{shadowMap:0},core:{s:{t:1250}}});
 assert.equal(group.parent,view.scene);assert.equal(city.parent,group);assert(group.visible);
 for(const [id,x,z,y] of entries){
   const frame=frame24(id),eye=new Vector3(x,y,z),cam={};
   view.place(frame,eye,cam,{sun:new Vector3(0,1,0),earth:new Vector3(1,2,3),eclipse:false});
   assert.equal(ring.open.camera,cam);assert.equal(ring.open.sites24.visitor,id);
   assert.equal(ring.scene.t,1250);assert.equal(ring.scene.craft,null);
   const {axis,ref}=placement24(frame,eye);
   near(new Vector3(...axis).dot(new Vector3(...ref)),0);
   for(const p of [eye,new Vector3(0,0,0),new Vector3(-140,20,-210)]){
     const actual=group.localToWorld(new Vector3(...frame.ring(p)));
     near(actual.distanceTo(p.clone().sub(eye)),0)
   }
   const at=new Vector3(...frame.O);near(Math.hypot(at.x,at.z),RING.floor);
   near(at.y,sites24[id].c);assert.equal(coord24(id),sites24[id])
 }
 view.dispose();
 assert.equal(group.parent,holder);assert.equal(ring.open.camera,origCam);
 assert(!group.visible);assert.equal(ring.scene,prior);assert.equal(ring.open.sites24.visitor,null);
 assert.deepEqual(group.position.toArray(),[44,55,66])
});

test('Survey both parcels against the original buildings, watercourses, footways and planted trees',()=>{
 assert.equal(BUILDINGS.length,237);
 assert.equal(grove24().trees.length,2);
 for(const [id] of entries){
   const {s,c}=coord24(id),parcel=parcelAt24(s,c);
   assert.equal(districtAt(s).id,id);
   assert(parcel);assert(!BUILDINGS.includes(parcel));
   for(const b of BUILDINGS){
     assert(Math.abs(b.s-parcel.s)>(parcel.l+b.l)/2||Math.abs(b.c-parcel.c)>(parcel.w+b.w)/2,b.id)
   }
   for(let d=-parcel.l/2;d<=parcel.l/2;d++)for(let x=-parcel.w/2;x<=parcel.w/2;x++){
     const p=parcel.s+d,q=parcel.c+x;
     assert(waterAt(p,q)<0,id+' water '+p+' '+q);
     assert(heightAt(p,q)<.1,id+' hill');
     assert(!onStreet(p,q,2),id+' street '+p+' '+q)
   }
   for(let i=Math.floor((s-110)/CELL);i<=Math.floor((s+110)/CELL);i++){
     const {data,count}=treesIn(i);
     for(let n=0;n<count*STRIDE;n+=STRIDE){
       if(parcelAt24(data[n],data[n+1])!==parcel)continue;
       assert.equal(id,'homestead');
       const x=data[n+1]-c,z=s-data[n];
       assert.equal(grove24().sweep(x,1,z,x,1,z,.05)?.kind,'trunk');
     }
   }
 }
});

test('Native and fallback casts hit the visible roof and terrace without a renderer, and clear both above',()=>{
 for(const plain of [false,true]){
   const space=makeAirspace({plain});
   assert.equal(space.native,!plain);
   for(const [id,x,z,y,name] of entries){
     const f=frame24(id),p=h=>f.ring({x,y:h,z});
     assert.equal(space.sweep(p(150),p(y),.01)?.id,name);
     assert.equal(space.sweep(p(150),p(90),.01),null)
   }
 }
});

test('Every added foundation fits the ground tile budget at both stops',()=>{
 const q=new OpenSolids(),cache=new Map();
 for(const b of siteBoxes24){
   assert(OBSTACLES.includes(b));
   const [i,j]=tileOf(b.s,b.c);
   if(!cache.has(i))cache.set(i,q.solids(i*TILE_S-1,(i+1)*TILE_S+1));
   const list=cache.get(i),hit=list.find(k=>k.s===b.s&&k.c===b.c&&k.h1===b.h);
   assert(hit,b.id);
   assert.equal(solidsOf(list,i,j).left,0,b.id)
 }
});
