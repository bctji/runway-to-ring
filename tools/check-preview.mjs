// Compare a passive copy to the subsequent ticks of an independent vessel.
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {vessel,start,built} from '../web/test/city-guard-flight.mjs';
import {SCENE,handsFor} from '../web/src/scenes-cards.js';
import {AUTO,SAS} from '../web/src/core.js';
import {forecast,framePoints,projected} from '../web/src/flight-path.js';
import {dot,sub,cross} from '../web/src/frames.js';
const rows=[];
for(const plain of [false,true]){
 const module=plain?resolve('build-web-core/orbit_core_plain.js'):built;
 const [a,b]=await Promise.all([vessel(module),vessel(module)]);
 for(const [scene,delay,pitch,roll] of [[SCENE.floor,0,0,1],[SCENE.loop,180,1,0],[SCENE.loops,400,1,0],[SCENE.aerobatics,0,.14,-.2],[SCENE.approach,0,0,0],[SCENE.hover,0,0,0]]){
   for(const c of [a,b]){
     start(c,scene,1,0);c.auto(AUTO.off);c.m._oc_tv(0);c.read();
     if(scene===SCENE.approach)c.sas(SAS.deck);
   }
   const h={...handsFor(a.s,a.deck,SAS),pitch,roll};
   if(scene===SCENE.loops)h.throttle=1;
   if(scene===SCENE.approach)h.throttle=.16;
   for(const c of [a,b]){c.controls(h);if(delay)c.step(delay);}
   const before=a.hash();
   // Issue an unrelated hypothetical command first. Both the requested hands
   // and all subsequent state, including held-loop feedback, must stay intact.
   forecast(a,{...h,pitch:-1,roll:1,throttle:0});
   const rec=forecast(a,h);assert(rec&&rec.n===41,'missing points for scene '+scene);
   assert.equal(before,a.hash());assert.equal(before,b.hash());
   let maxError=0;
   for(let i=0;i<rec.n;i++){
     if(i){a.step(5);b.step(5);}
     assert.equal(a.hash(),b.hash());
     const s=b.s,q=[s.siteE,s.siteN,s.siteU],rel=sub(q,[s.ringE,s.ringN,s.ringU]);
     const X=[s.ringRefE,s.ringRefN,s.ringRefU],Y=[s.ringAxE,s.ringAxN,s.ringAxU],Z=cross(X,Y);
     const expected=rec.ring?[dot(rel,X),dot(rel,Y),dot(rel,Z)]:q;
     const err=Math.hypot(...sub(expected,rec.raw.subarray(3*i,3*i+3)));
     maxError=Math.max(maxError,err);
     const projectedNow=framePoints(rec,s)[i];
     assert(Math.hypot(...sub(q,projectedNow))<.025,'frame projection '+scene+' at '+i+' err '+err);
   }
   rows.push({scene,plain,n:rec.n,maxError,hash:b.hash()});console.log(JSON.stringify(rows.at(-1)));
   assert(maxError<.025);
 }
 start(a,SCENE.approach,1,1);assert.equal(forecast(a,handsFor(a.s,a.deck,SAS)),null);
}
for(let i=0;i<6;i++)assert.equal(rows[i].hash,rows[i+6].hash);
assert.equal(projected([1,1,-100],[-1,-1,-1],100,60),null);
assert.equal(projected([11,0,10],[20,0,10],100,60),null);
assert.deepEqual(projected([-2,0,1],[2,0,1],100,60),[[0,30],[100,30],false]);
assert(projected([0,0,-5],[1,1,6],120,60).flat().slice(0,4).every(Number.isFinite));
console.log('PASS',rows.length,'scenarios',rows.reduce((n,r)=>n+r.n,0),'points. Maximum error',Math.max(...rows.map(r=>r.maxError)),'m');
