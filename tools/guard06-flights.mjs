// Edition 06 paired flights. Run with the shipped flight and airspace factories.
// Matching time-indexed pilot commands, no writes to the simulated position.
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {vessel,start,built} from '../web/test/city-guard-flight.mjs';
import {makeAirspace} from '../web/src/airspace.js';
import {CityGuard} from '../web/src/city-guard.js';
import {SAS,DT} from '../web/src/core.js';
import {SCENE,handsFor} from '../web/src/scenes-cards.js';
import {OBSTACLES} from '../web/src/city-plan.js';
import {RF,DECK_S} from '../web/src/ring-land.js';
import {bodyAxes,dot,cross} from '../web/src/frames.js';

const plain=process.argv.includes('--plain');
const c=await vessel(plain?resolve(process.env.ORBIT_PLAIN||'build-web-core/orbit_core_plain.js'):built);
assert.equal(c.m._oc_path_axes(),1,'build Edition 06 first');
const city=new CityGuard(),full=makeAirspace({plain});
const round=n=>+n.toFixed(5);
const roof={id:'test-span',zone:'test',kind:'bridge',proxy:true,s:DECK_S,c:0,l:80,w:88,bottom:45.8,h:46.4};
let epoch,job;
const traffic=(s,y,z,t,reach,visit)=>{
  assert(t<=c.s.t+1e-7);
  const u=t-epoch;
  const x=DECK_S+job.x+(job.vx||0)*u,q=job.y+(job.vy||0)*u;
  if(Math.hypot(x-s,q-y,20-z)<=reach+3)visit(88,x,q,20,job.vx||0,job.vy||0,0,3);
};
const open=makeAirspace({plain,traffic}),covered=makeAirspace({plain,traffic,sites:[...OBSTACLES,roof]});
const jobs=[
  {name:'loop push',scene:SCENE.loop,wind:1,press:500,steps:510},
  {name:'floor push',scene:SCENE.floor,wind:1,press:450,steps:460},
  {name:'tower',scene:SCENE.hover,steps:700,mast:true},
  {name:'oncoming',scene:SCENE.hover,steps:650,x:120,y:5,vx:-20},
  {name:'oncoming below span',scene:SCENE.hover,steps:650,x:120,y:5,vx:-20,roof:true},
  {name:'crossing',scene:SCENE.hover,steps:650,x:-8,y:-90,vy:15},
  {name:'parallel clear',scene:SCENE.hover,steps:650,x:150,y:35,vx:-25,clear:true},
];
if(process.argv.includes('--winds'))for(const wind of [0,2,3])for(const b of jobs.slice(0,2))jobs.push({...b,wind});
const counters={plain,pairs:0,offImpacts:0,onImpacts:0,nativeSaves:0,lateDecisions:0,cleanPairs:0,ticks:0,axisSamples:0,worstAxisError:0,worstPositionError:0};
const observation=()=>{
  const {s,deck:d}=c,a=(DECK_S+d.sectorS)/RF,x=[s.ringRefE,s.ringRefN,s.ringRefU],y=[s.ringAxE,s.ringAxN,s.ringAxU];
  const f=bodyAxes([s.qw,s.qx,s.qy,s.qz]).fwd;
  return [(RF-d.height)*Math.sin(a),d.c,(RF-d.height)*Math.cos(a),dot(f,x),dot(f,y),dot(f,cross(x,y))];
};
const difference=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]));
function fly(armed,reference){
  start(c,job.scene,job.wind??1,armed);
  c.m._oc_tv(0);c.read();
  city.world=job.press||job.mast?full:job.roof?covered:open;
  city.reset();assert.equal(city.world.native,!plain);
  epoch=c.s.t;
  const base=handsFor(c.s,c.deck,SAS);
  let first=0,back=0,before=null,review=null,decision=null,motion=null;
  const trace=[];
  for(let i=0;i<job.steps&&!city.hit&&!c.s.crashed;i++){
    const pilot=Object.freeze({...base,...(job.mast?{pitch:.625,roll:.475}:job.press?{pitch:i<job.press?-1:0}:{})});
    c.controls(pilot);
    if(job.press&&i===5&&!armed){
      const hash=c.hash();
      const at=c.m._oc_roll_path(pilot.pitch,pilot.roll,pilot.yaw,pilot.throttle,pilot.tx,pilot.ty,pilot.tz,+pilot.gear,pilot.brake,0)/8;
      assert.equal(c.hash(),hash,'the copy must leave the live ship alone');
      assert(at>0);
      const heap=c.m.HEAPF64;
      motion=Array.from({length:heap[at+183]+1},(_,j)=>[...heap.slice(at+j*3,at+j*3+3),...heap.slice(at+184+j*3,at+187+j*3)]);
    }
    const pose=observation();
    if(motion&&i%5===0&&motion[i/5-1]){
      const copy=motion[i/5-1];
      counters.axisSamples++;
      counters.worstPositionError=Math.max(counters.worstPositionError,difference(copy.slice(0,3),pose.slice(0,3)));
      counters.worstAxisError=Math.max(counters.worstAxisError,difference(copy.slice(3),pose.slice(3)));
    }
    if(armed&&!first){
      assert(reference[i]&&difference(reference[i],pose)<1e-7,'trajectories diverged before intervention at '+i);
    }
    if(!armed)trace.push(pose);
    city.step(c,pilot,1);counters.ticks++;
    assert.equal(c.guard.on,armed);
    assert(Math.abs(c.s.t-epoch-(i+1)*DT)<1e-6);
    const taking=!!(city.active||c.guard.flying);
    if(taking&&!first){
      first=i+1;review=city.world.rollReview;
      decision={layer:city.active?'city':'native',path:city.world.lastPrediction?.path,id:city.avoid?.id,choice:city.world.lastEvasion?.candidate};
    }
    if(!first)before=city.world.rollReview;
    if(!taking&&first&&!back)back=i+1;
  }
  assert(!c.s.crashed);
  if(armed){
    if(city.hit)counters.onImpacts++;
    assert(!city.hit,JSON.stringify(city.hit));
    if(!job.clear)assert(first>1);
    else assert.equal(first,0);
    if(job.press){
      assert(before?.canWait&&review&&!review.canWait);
      assert(Math.abs(review.time-before.time-DT)<1e-6);
      assert(back>first);counters.lateDecisions++;
    }
    if(!job.press&&!job.mast&&!job.clear){
      assert.equal(decision.path,'traffic');assert(back>first);
    }
  }else{
    assert.equal(first,0);
    assert.equal(!!city.hit,!job.clear);
    if(city.hit){
      counters.offImpacts++;
      const t=c.s.t;city.step(c,base,3);assert.equal(c.s.t,t);
    }else counters.cleanPairs++;
  }
  counters.nativeSaves+=c.guard.saves;
  return {trace,row:{seconds:round(c.s.t-epoch),hit:city.hit?.id??null,first,back,takes:city.takes,saves:c.guard.saves,decision,
    before:job.press&&armed?before:undefined,review:job.press&&armed?review:undefined}};
}
for(job of jobs){
 const off=fly(0),on=fly(1,off.trace);
 console.log(JSON.stringify({name:job.name,wind:job.wind??1,off:off.row,on:on.row}));
 counters.pairs++;
 if(on.row.first)assert(on.row.first*DT<off.row.seconds);
}
console.log(JSON.stringify(counters));
assert(counters.axisSamples>20&&counters.worstPositionError<.001&&counters.worstAxisError<.00001);
