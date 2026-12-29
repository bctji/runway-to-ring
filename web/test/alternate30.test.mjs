// End-to-end observation QA against the native and portable flight engines.
// No renderer, storage service or action injection is needed to test the
// immutable timing, optics and actor ownership of a comparison. MIT.
import test from 'node:test';
import assert from 'node:assert/strict';
import {resolve,dirname} from 'node:path';
import * as T from 'three';
import {built,vessel,start} from './city-guard-flight.mjs';
import {SCENE} from '../src/scenes-cards.js';
import {District24} from '../src/district24.js';
import {frame24} from '../src/district24-horizon.js';
import {bodyReading30,profile30,validProfiles30} from '../src/alternate30-body.js';
import {Alternate30} from '../src/alternate30.js';
import {decode30,Reel30,PRE30,POST30} from '../src/alternate30-track.js';
import {Trace30,shutterEye30,inFrame30,readings30} from '../src/alternate30-render.js';
import {HomeTrail29,RoomMemory29,validHome29} from '../src/memory29-district.js';
import {badge29,verifiedPhoto29} from '../src/memories29.js';
import {FlightTape08} from '../src/flight-tape08.js';
import {freeze28} from '../src/reel28.js';
import {Pass24} from '../src/pass24.js';
import {pose27} from '../src/beacon27-geometry.js';
import {Traffic15} from '../src/traffic15.js';
import {BOOM_OUT} from '../src/boom-hud.js';
import {LevelPass08} from '../src/sonic08.js';
import {Craft} from '../src/craft.js';
import {EYE} from '../src/craft-shape.js';
import {DT} from '../src/core.js';
import {path26} from '../src/path26.js';
const close=(a,b,eps=1e-6)=>assert.ok(Math.abs(a-b)<=eps,a+' vs '+b);
const pose=(at,then=true,playing=true)=>({at,then,playing,suspended:false});
const compare=(a,b,eps)=>a.forEach((v,i)=>close(v,b[i],eps));
const fps=Math.round(1/DT);

async function record({file=built,sonic=false,scene=SCENE.floor,away=false,vr=false,ticks=sonic?900:300,after=sonic?225:65}={}){
 const core=await vessel(file);
 core.addBlock('boom','_oc_boom_out','_oc_boom_out_len',BOOM_OUT);
 start(core,scene);
 const area=new District24(),ctx={core,traffic15:new Traffic15(),xr:{active:vr},state:{},sound:{on:false}};
 assert(area.goto('pool'));
 const h=ctx.home24={area,ctx,active:true,pass:new Pass24(ctx),album:{films:[],photos:[]},beacon:{},
   observer(){return {ear:this.area.view,frame:frame24(this.area.s.location),right:{x:1,y:0,z:0}}}};
 const trail=new HomeTrail29(),camera=new T.PerspectiveCamera(69,1.6,.038,15400);
 camera.lookAt(away?1:-.13,away ? .1 : .24,away?-.1:-1);
 if(vr){
   camera.position.set(-.046,.03,-.08);
   camera.rotateZ(.08);camera.projectionMatrix.elements[8]=-.017;camera.projectionMatrix.elements[9]=.015
 }
 camera.updateMatrixWorld(true);
 for(let i=0;i<=ticks;i++){
   if(i){core.step(1);area.step(DT,{})}
   h.beacon.pose=pose27(core);trail.sample(h)
 }
 const memory=trail.capture(h,camera),image=JSON.stringify(memory),shot=Math.round(core.s.t*fps);
 const opt={source:'photo-29',id:'alternate-30',shot,start:shot-ticks,width:1280,height:800};
 const r=new Alternate30(ctx,memory,opt);
 start(core,scene);
 if(sonic){core.m._oc_hands(2);core.read()}
 const level=new LevelPass08();
 let frozen=null,armed=0,exact;
 for(let i=0;i<=ticks+after;i++){
   if(i){if(sonic)core.controls(level.command(core,1));core.step(1)}
   const old=core.hash(),prop=core.s.prop;
   const take=r.sample();
   if(take){armed++;assert.equal(i,ticks);frozen=r.finish();exact=pose27(core)}
   assert.equal(core.s.prop,prop);assert.equal(core.hash(),old);
   assert.equal(r.ready,i>=ticks);assert.equal(r.sample(),false)
 }
 assert.equal(armed,1);assert.equal(JSON.stringify(memory),image);
 const m=r.finish(),track=decode30(m);
 assert.ok(track&&validHome29(m));assert.ok(validHome29(frozen));
 const row={kind:'photo',id:opt.id,memory:badge29(opt.id,m),seconds:shot*DT};
 assert.ok(verifiedPhoto29(row,JSON.parse(JSON.stringify(m))));
 return {core,h,camera,ctx,r,m,memory,opt,row,track,frozen,exact,area}
}
test('The alternate keeps the actual eyes, position, exposure tick and live roster in a bounded record',async()=>{
 const {memory,m,opt,r,camera,area,ctx,track,exact,frozen}=await record({vr:true});
 assert(r.ready&&r.framed);assert.equal(r.sampleCount,366);
 close(r.seconds,65*DT);assert.equal(frozen.alternate30.count,301);
 const a=m.alternate30;
 assert.equal(a.source,opt.source);assert.equal(a.id,opt.id);assert.equal(a.shot,opt.shot);
 assert.deepEqual(m.lens,memory.lens);assert.deepEqual(m.rows.at(-1).s,memory.rows.at(-1).s);
 assert.equal(m.traffic.ships.length,2);assert.equal(m.rows.at(-1).ships.length,2);
 compare(track.read(track.mark).at,exact.at);
 assert.deepEqual(frozen.rows.at(-1).craft,m.rows.at(-1).craft);
 const view=shutterEye30(m,area,opt.width,opt.height);
 compare(view.camera.position.toArray(),camera.position.toArray());
 compare(view.camera.quaternion.toArray(),camera.quaternion.toArray());
 for(const i of [0,5,8,9])close(view.camera.projectionMatrix.elements[i],camera.projectionMatrix.elements[i]);
 assert.equal(inFrame30(view,exact),true);
 assert.equal(ctx.traffic15.rt,-1);assert.equal(ctx.traffic15.et,-1);
 assert.ok(JSON.stringify(m).length<450000);
 assert.equal(a.frames.length,4*Math.ceil(42*4*r.sampleCount/3))
});
test('Turning away and missing Zero-One is a valid unchanged composition. A missing shutter is never credited',async()=>{
 const {ctx,r,m,opt,memory}=await record({away:true});
 assert.equal(r.framed,false);assert.equal(m.alternate30.framed,false);
 assert.deepEqual(memory.lens,m.lens);
 assert.throws(()=>new Alternate30(ctx,m,opt));
 for(const invalid of [{shot:1},{start:opt.shot+1},{source:opt.id},{width:2500},{height:7},{id:'../id'}])
   assert.throws(()=>new Alternate30(ctx,memory,{...opt,...invalid}));
 const cut=new Alternate30(ctx,memory,opt);
 assert(!cut.sample());assert(!cut.ready);assert.equal(cut.finish(),null);
 await assert.rejects(cut.expose());
 const bad={...ctx,core:{...ctx.core,s:{...ctx.core.s,t:opt.shot*DT,crashed:1}}};
 const ended=new Alternate30(bad,memory,opt);assert(!ended.sample());assert(!ended.ready)
});
test('An early 17C exposure sees a real empty Ring sightline and never creates another craft',async()=>{
 const {m,r,h,row}=await record({scene:SCENE.runway,ticks:650});
 assert(!r.framed&&r.ready);assert(!m.rows.some(k=>k.craft));
 const v=await new RoomMemory29(h,m).prepare(row);
 assert(v.valid30);assert(!v.angle30('cockpit'));
 assert.equal(v.frame(pose(v.mark),0).pass.pose,null);
 assert(v.compare30('both'));assert(!v.frame(pose(v.mark),0).trace30);
 v.dispose()
});
test('Malformed tracks, mismatched shutter/print, invalid optics and chronology reject observation',async()=>{
 const {row,m}=await record();
 const mutations=[x=>x.alternate30.frames='',x=>x.alternate30.count=1e9,x=>x.alternate30.start=-5,
  x=>x.alternate30.shot++,x=>x.alternate30.last++,x=>x.alternate30.id=x.alternate30.source,
  x=>x.alternate30.source='/',x=>x.alternate30.reference[0].up=[0,0,0],
  x=>x.rows.at(-1).craft.at[1]+=73,x=>x.lens.optics30[8]=0,x=>x.lens.optics30[2]=1e10,
  x=>x.alternate30.frames='z'.repeat(111)+x.alternate30.frames.slice(111)];
 for(const change of mutations){
   const b=structuredClone(m);change(b);
   assert(!validHome29(b));assert(!verifiedPhoto29(row,b))
 }
 assert(!verifiedPhoto29({...row,id:'another'},m));
 assert(verifiedPhoto29(row,m))
});
test('Cameras share the observed body and only explicit present-day Stay may move the resident',async()=>{
 const {ctx,h,core,m,row}=await record(),before=JSON.stringify(h.area.s),hash=core.hash();
 const v=await new RoomMemory29(h,m).prepare(row);
 assert(v.valid30);assert.equal(v.source30,'pilot');assert.equal(v.camera30,'photo');assert.equal(v.count30,366);
 assert(!v.angle30('drone')&&!v.compare30('extra'));assert(v.angle30('photo'));
 const anchor={...v.pos};
 const selected=()=>v.frame(pose(v.mark),DT);
 for(const k of ['photo','pool','home','gateway','chase','cockpit']){
   assert(v.angle30(k));assert.equal(v.camera30,k);
   const f=selected();assert(f.pass.pose);assert.equal(v.stay30,k==='photo');
   if(k!=='photo')assert.equal(v.enter(),false);
   const frame=frame24(f.area.s.location);
   if(k==='home'){
     assert.equal(f.area.s.location,'homestead');assert(f.area.sheltered);
     assert(f.area.p.y>3)
   }
   if(k==='pool')assert(f.area.swimming>.7);
   if(f.mount30){
     const eye=frame.ring(f.mount30.eye),p=f.pass.pose;
     const diff=eye.map((a,i)=>a-p.at[i]);
     close(f.mount30.up.dot(f.mount30.dir),0);
     if(k==='gateway'){
       const point=path26('gateway')[0];close(eye[1],point.c);close(Math.hypot(eye[0],eye[2]),4998.35);
       close(Math.atan2(eye[0],eye[2])*5000,point.s)
     }
     if(k==='chase')assert(Math.hypot(...diff)>50);
     if(k==='cockpit')compare(diff,p.fwd.map((x,i)=>EYE[0]*x+EYE[1]*p.up[i]));
     const prior=f.mount30.dir.clone();
     v.move(.1,{turn:.5,tilt:.25},true);
     const moved=selected().mount30;
     assert(moved.dir.distanceTo(prior)>.1);compare(frame.ring(moved.eye),eye)
   }
   assert.equal(core.hash(),hash);assert.equal(JSON.stringify(h.area.s),before);
   assert.equal(ctx.traffic15.rt,-1)
 }
 assert.ok(v.angle30('photo'));assert.deepEqual(v.pos,anchor);
 v.dispose();
 assert.equal(core.hash(),hash);assert.equal(JSON.stringify(h.area.s),before)
});

test('The comparison is one real skin plus a passive translucent copy of that exact geometry',async()=>{
 const {h,m,row}=await record({sonic:true,ticks:600});
 const v=await new RoomMemory29(h,m).prepare(row);
 const craft=new Craft({craft:{detail:0},anisotropy:2,shadowMap:0});
 const bone0=craft.skeleton.boneMatrices.slice();
 const scene=new T.Scene(),trace=new Trace30(scene,craft);
 let deleted=false;
 craft.mesh.geometry.addEventListener('dispose',()=>deleted=true);
 const f=frame24('riviera'),eye=new T.Vector3(h.area.view.x,h.area.view.y,h.area.view.z);
 assert.equal(v.source30,'pilot');assert.equal(v.frame(pose(v.mark),DT).trace30,null);
 assert(v.compare30('both'));
 const both=v.frame(pose(v.mark),DT);assert(v.covered30&&both.pass.pose&&both.trace30);
 assert.notDeepEqual(both.pass.pose.at,both.trace30.at);
 assert.equal(trace.mesh.geometry,craft.mesh.geometry);assert.notEqual(trace.mesh.skeleton,craft.skeleton);
 assert(trace.mesh.material.transparent&&trace.mesh.material.opacity<.8);
 assert(!trace.mesh.castShadow&&!trace.mesh.receiveShadow&&!trace.mesh.material.depthWrite);
 assert(trace.place(f,eye,both.trace30));assert(trace.mesh.visible);
 assert.deepEqual(craft.skeleton.boneMatrices,bone0);
 assert.equal(v.frame(pose(v.mark+.1),DT).trace30,null);assert.equal(v.covered30,false);
 assert(!trace.place(f,eye,null)&&!trace.mesh.visible);
 assert(v.compare30('original'));const old=v.frame(pose(v.mark),DT);
 compare(old.pass.pose.at,m.alternate30.reference.at(-1).at);
 assert.equal(old.trace30,null);
 assert(v.compare30('pilot'));v.frame(pose(v.mark,false),DT);
 assert.equal(v.adapter.trace30,null);
 trace.dispose();assert(!deleted);assert(!trace.mesh.parent);craft.dispose();assert(deleted);
 v.dispose()
});

for(const [name,file] of [['WebAssembly',built],['portable',resolve(dirname(built),'orbit_core_plain.js')]]){
 test(name+' · actual supersonic motion yields the same local and returning shocks in pilot and comparison views',async()=>{
   const {core,h,m,row,track}=await record({file,sonic:true});
   const before=JSON.stringify(h.area.s),hash=core.hash(),fuel=core.s.prop;
   const v=await new RoomMemory29(h,m).prepare(row);
   const play=(mode,dt)=>{
     assert(v.compare30(mode));
     let heard=false;
     for(let i=0;i<=v.duration/dt;i++){
       const t=i*dt,adapter=v.frame(pose(t),dt);
       if(adapter.trace30)assert.equal(mode,'both');
       if(v.past.sound.voices?.length)heard=true
     }
     assert(!v.past.error);
     return {heard,hits:v.past.shocks.map(k=>[k.kind,k.arrival,k.wrapped])}
   };
   assert.equal(core.boom.crossings,1);assert.ok(v.duration>track.duration+90);
   const {heard,hits}=play('pilot',.1);
   assert(heard);assert.equal(hits.length,4);
   for(const j of [0,2]){
     assert.equal(hits[j][0],'nose');assert.equal(hits[j+1][0],'tail');
     close(hits[j+1][1]-hits[j][1],.38,.0001)
   }
   assert.equal(hits[0][2],false);assert.equal(hits[2][2],true);
   assert.deepEqual(play('original',.05).hits,[]);
   const second=play('both',.05);assert(second.heard);assert.equal(second.hits.length,hits.length);
   second.hits.forEach((hit,j)=>{close(hit[1],hits[j][1],.0001);assert.equal(hit[0],hits[j][0])});
   v.frame(pose(v.mark,true,false),0);assert.equal(v.past.shocks.length,0);
   v.frame(pose(v.mark-DT,true,false),0);assert.equal(v.past.shocks.length,0);
   const at=v.frame(pose(v.mark),0).pass.pose.at,prev=v.frame(pose(v.mark-DT),0).pass.pose.at;
   assert(Math.hypot(...at.map((x,i)=>x-prev[i]))>6);
   assert.equal(core.hash(),hash);assert.equal(core.s.prop,fuel);assert.equal(JSON.stringify(h.area.s),before);
   v.dispose()
 })
}

test('Bounded 50 Hz observations refuse gaps through the shutter, overflow and repeated frames',async()=>{
 const c=await vessel();start(c,SCENE.runway);
 const r=new Reel30(PRE30),ctx={core:c};
 for(let i=0;i<=POST30+PRE30+2;i++){
   // Hold the same optical basis at the edge of the fixed-size recorder.
   // The actual physics and route checks above use the ordinary core clock.
   const model={...c,s:{...c.s,t:i*DT}};
   assert.equal(r.take({core:model}),i<=POST30+PRE30);
   assert(!r.take({core:model}))
 }
 assert.equal(r.count,POST30+PRE30+1);assert.equal(r.shot,PRE30);
 assert(r.snapshot().frames.length<3*1024*1024);
 const first=new Reel30(6);
 assert(first.take(ctx));c.step(7);assert(!first.take(ctx));assert.equal(first.snapshot(),null)
});

test('Cockpit telemetry follows the stored attitude after the active aircraft changes',async()=>{
 const {core,m,track}=await record();
 const saved=track.read(track.mark),n=readings30(saved,m.t),original=JSON.stringify(n);
 close(n.height,5000-Math.hypot(saved.at[0],saved.at[2]));
 close(n.speed,saved.speed);close(n.nozzle,saved.nozzle);
 assert(Number.isFinite(n.roll+n.pitch+n.climb));assert(Math.abs(n.pitch)<.5);
 start(core,SCENE.runway);
 assert.equal(JSON.stringify(readings30(track.read(track.mark),m.t)),original);
 assert.notEqual(core.s.t,m.t)
});

test('Playback preserves the measured power, struts, wear, temperatures and lamp feed without touching live systems',async()=>{
 const {core,track,exact,m}=await record({after:0});
 const q=m.alternate30,at=q.shot*DT;
 core.equip(1);
 const profile=profile30(core,q.shot);
 assert(validProfiles30([profile],q.shot,q.shot));
 const frozen=structuredClone(profile),mass=core.s.mass,fuel=core.s.prop,alpha=core.s.alpha;
 start(core,SCENE.runway);
 const b=bodyReading30(track.read(track.mark),track.sky(track.mark),{profiles:[profile]});
 assert.deepEqual(frozen,profile);assert.equal(b.core.s.mass,mass);assert.equal(b.core.s.prop,fuel);
 assert.equal(b.body.legs.length,3);assert.equal(b.core.systems.heat.length,8);
 close(b.core.s.t,at);close(b.pose.t,at);close(b.pose.throttle,exact.throttle);
 close(b.pose.alpha,alpha);close(b.body.swivel,exact.nozzle*Math.PI/180);
 assert.notEqual(core.s.prop,b.core.s.prop);
 const bad=structuredClone(m);bad.alternate30.profiles[0][4]=-1;
 assert(!validHome29(bad));
 for(const p of [[profile,profile],[[0,1]],null,Array(320).fill(profile)])assert(!validProfiles30(p,q.shot,q.shot))
});

test('A verified favorite extends only its corresponding reference, with gaps left empty after deletion',async()=>{
 const {core,h,m,row}=await record({ticks:450});
 start(core,SCENE.floor);
 const tape=core.recorder=new FlightTape08({core,input:{hands:{throttle:.026}}});
 for(let i=0;i<750;i++)core.step(1);
 const source=tape.snapshot();
 core.recorder=null;
 row.stamp='same-flight';source.id=row.stamp+'-park';
 const frozen=freeze28(source),physical=core.hash(),before=JSON.stringify(h.area.s);
 const movie={actor:row.stamp,source:source.id,id:'our-favorite'};
 h.album.films=[movie];h.album.library={read:id=>{assert.equal(id,movie.id);return frozen}};
 const v=await new RoomMemory29(h,m).prepare(row);
 assert(v.valid30);assert(v.compare30('both'));
 const out=v.frame(pose(v.mark+1),DT);
 assert(out.trace30&&out.pass.pose&&v.covered30);
 const ref=out.trace30.at.slice();
 assert(v.compare30('original'));
 const signature=v.frame(pose(v.mark+1),DT).pass.pose;
 compare(ref,signature.at);
 assert.equal(v.source30,'original');v.dispose();
 h.album.films=[];
 const old=await new RoomMemory29(h,m).prepare(row);
 assert(old.compare30('both'));
 assert.equal(old.frame(pose(old.mark+1),DT).trace30,null);
 assert(old.frame(pose(old.mark),DT).trace30);old.dispose();
 h.album.films=[movie];h.album.library.read=()=>({...frozen,bytes:0});
 const lost=await new RoomMemory29(h,m).prepare(row);
 assert(lost.compare30('original'));
 assert.equal(lost.frame(pose(lost.mark+1),DT).pass.pose,null);
 assert(lost.frame(pose(lost.mark),DT).pass.pose);lost.dispose();
 assert.equal(core.hash(),physical);assert.equal(JSON.stringify(h.area.s),before)
});
