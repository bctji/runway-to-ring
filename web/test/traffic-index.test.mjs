// No window, draw list or graphics device. Hypothetical crossing tracks plus actual map traffic.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeAirspace } from '../src/airspace.js';
import { DECK_S,RF } from '../src/ring-land.js';
import { nearbyShuttles } from '../src/shuttle-motion.js';
const pos=(s,c,h)=>[(RF-h)*Math.sin(s/RF),c,(RF-h)*Math.cos(s/RF)];
function observer(s,c,h,t=20){
  return {s:{qw:1,qx:0,qy:0,qz:0,ringRefE:1,ringRefN:0,ringRefU:0,ringAxE:0,ringAxN:1,ringAxU:0,gear:0,t},
    deck:{height:h,sectorS:s-DECK_S,c,along:0,across:0,vertical:0,heading:0}};
}
for(const plain of [false,true]) {
 const name=plain?'JS':'WASM';
 test(name+' / a real unrendered shuttle is sensed, moves, and remains solid on impact',()=>{
   const w=makeAirspace({plain,sites:[],landscape:false,traffic:nearbyShuttles});
   assert.equal(w.native,!plain);
   let target=null;
   nearbyShuttles(0,0,0,20,12000,(id,s,c,h,vs,vc,vh,r)=>{
     if(!target && id%3===1)target={id,s,c,h,vs,vc,vh,r};
   });
   const b=target;assert(b);
   const q=observer(b.s,b.c,b.h);
   const hit=w.contact(q,pos(b.s,b.c,b.h),null);
   assert.equal(hit.zone,'traffic');assert.equal(hit.object,'shuttle');assert(w.tracked>=3);
   w.reset();assert.equal(w.tracked,0);
   const ahead=observer(b.s+b.vs*3,b.c+b.vc*3,b.h);
   const risk=w.threat(ahead.deck,{}, {},true,ahead);
   assert.equal(risk.path,'traffic');assert(risk.seconds<=3);
   w.reset();const above=observer(b.s,b.c,b.h+65);
   assert.equal(w.contact(above,pos(b.s,b.c,b.h+65),null),null);
 });
 test(name+' / contacts compare time of arrival and do not join an old sample across reset',()=>{
   const p=pos(0,0,60),q=observer(0,0,60);
   let next=0,include=true;
   // Both endpoints are clear. A moving track crosses the stationary fuselage
   // in one tick. Replacing the scene between those samples must not create a hit.
   const w=makeAirspace({plain,sites:[],landscape:false,
     traffic:(_s,_c,_h,t,_r,visit)=>{if(include)visit(44,0,next?18:-18,60,0,1800,0,.5);}});
   assert.equal(w.contact(q,p,null),null);
   next=1;q.s.t+=.02;
   const hit=w.contact(q,p,p);assert.equal(hit.id,'traffic-44');assert(hit.fraction>0&&hit.fraction<1);
   w.reset();next=0;q.s.t+=.02;assert.equal(w.contact(q,p,null),null);
   w.reset();next=1;q.s.t+=.02;assert.equal(w.contact(q,p,p),null);
   include=false;q.s.t+=.02;assert.equal(w.contact(q,p,p),null);assert.equal(w.tracked,0);
   include=true;next=0;q.s.t+=.02;assert.equal(w.contact(q,p,p),null);
   // The flight and track cross at different fractions of the same step.
   const v=makeAirspace({plain,sites:[],landscape:false,traffic:(_s,_c,_h,t,_r,visit)=>visit(7,0,t===1?-5:55,60,0,3000,0,1)});
   const a=observer(-48,0,60,1),b=observer(12,0,60,1.02);
   const from=pos(-48,0,60),to=pos(12,0,60);
   assert.equal(v.contact(a,from,null),null);
   assert.equal(v.contact(b,to,from),null);
 });
 test(name+' / an unknown crossing can reverse and disappear while the ship looks the other way',()=>{
   const q=observer(0,0,80);
   let approach=-24;
   const w=makeAirspace({plain,sites:[],landscape:false,traffic:(s,c,h,t,r,visit)=>{
     assert.equal(t,q.s.t);if(approach)visit(990,-30,50,80,14,approach,0,2);
   }});
   assert.equal(w.threat(q.deck,{}, {},true,q)?.path,'traffic');
   approach=24;q.s.t+=.02;
   assert.equal(w.threat(q.deck,{}, {},true,q),null);
   approach=0;q.s.t+=.02;
   assert.equal(w.threat(q.deck,{}, {},true,q),null);
   assert.equal(w.tracked,0);
 });
}
