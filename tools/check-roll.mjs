// Web 04. Rehearse the Ring wing law on real controls, with two independent
// rotation measurements and checks of native as well as supplemental authority.
import { resolve } from 'node:path';
import { writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { built,vessel,start } from '../web/test/city-guard-flight.mjs';
import { DT,AUTO,SAS } from '../web/src/core.js';
import { SCENE,handsFor } from '../web/src/scenes-cards.js';
import { CityGuard } from '../web/src/city-guard.js';
import { makeAirspace } from '../web/src/airspace.js';
const plain=process.argv.includes('--plain'),all=process.argv.includes('--all');
const filename=process.argv.find(a=>a.startsWith('--json='))?.slice(7);
const c=await vessel(plain?resolve('build-web-core/orbit_core_plain.js'):built);
const guard=new CityGuard();
guard.world=makeAirspace({plain});assert.equal(guard.world.native,!plain);
const results=[],q=s=>[s.qw,s.qx,s.qy,s.qz],r=n=>Math.round(n*1e4)/1e4;
function run(dir,{wind=1,mode=1,armed=1,ticks=500,dive=false,reverse=false,letGo=500,scene=SCENE.floor}={}){
 start(c,scene,wind,armed);guard.reset();c.auto(AUTO.off);c.m._oc_hands(mode);c.m._oc_tv(0);c.read();
 const h=handsFor(c.s,c.deck,SAS),t0=c.s.t,rows=[];
 const bank=()=>scene===SCENE.floor?c.ringAir.bank:c.s.roll;
 let last=bank(),angle=0,twist=0,turns=0,first=-1,lo=Infinity,hi=-Infinity,peak=0,rate=0;
 let takeover=-1,warning=-1,review=null,delay=null,release=-1,wingTicks=0,lastRoll=0,bodyAtSwitch=null;
 const hash0=c.hash(),initial={dir,wind,mode,armed,scene,dive,reverse,letGo,power:h.throttle,hash0};
 for(let j=0;j<ticks;++j){
   h.roll=reverse&&j>=letGo?0:reverse&&j>=230?-dir:dir;
   if(j===230)bodyAtSwitch=twist;
   if(dive&&j>=240)h.pitch=-1;
   const [a,b,d,e]=q(c.s);
   c.controls(h);guard.step(c,h,1);
   const [w,x,y,z]=q(c.s);
   const dot=a*w+b*x+d*y+e*z,rx=a*x-b*w-d*z+e*y;
   assert(Math.abs(dot)>.98,'single-tick attitude discontinuity');
   twist+=2*Math.atan2(dot<0?-rx:rx,Math.abs(dot))*180/Math.PI;
   const next=bank();angle+=(next-last+540)%360-180;last=next;
   rate+=c.tv.rollRate*DT;peak=Math.max(peak,Math.abs(angle));
   const t=(j+1)*DT;
   if(dir*twist>=360&&first<0)first=t;
   if(guard.world.rollReview?.canWait&&warning<0)warning=j;
   if(guard.world.rollReview?.canWait)delay=guard.world.rollReview;
   if(c.guard.flying||guard.active){
     if(takeover<0){takeover=j;review=guard.world.rollReview;}
   }else if(takeover>=0&&release<0)release=j;
   const hgt=scene===SCENE.floor?c.deck.height:c.s.alt;
   lo=Math.min(lo,hgt);hi=Math.max(hi,hgt);
   assert.equal(c.guard.on,armed);assert.equal(c.tv.on,0);assert.equal(c.s.auto,AUTO.off);
   if(c.s.ringRoll)wingTicks++;
   if(!dive&&scene===SCENE.floor&&mode===1&&(!reverse||j<letGo||letGo===500)){
     assert.equal(c.tv.flying,0,'no vectoring or TV recovery on clear run');
     assert.equal(c.s.ringRoll,1,'actual rate law active');
     assert.equal(guard.active,false);assert.equal(c.guard.flying,0);
   }
   rows.push([r(t),r(next),r(angle),r(twist),r(c.tv.rollRate),r(hgt),r(c.deck.c),h.roll,h.pitch,+guard.active,c.guard.flying]);
   if(guard.hit||c.s.crashed)break;
 }
 const summary={...initial,n:rows.length,first,turns:r(twist/360),bankTravel:r(angle),peak:r(peak),rateIntegral:r(rate),bodyBeforeReverse:r(bodyAtSwitch),rateEnd:r(c.tv.rollRate),lo:r(lo),hi:r(hi),wingTicks,warning,takeover,release,saves:c.guard.saves,hit:guard.hit?.id??null,crash:c.s.crashed,hash:c.hash()};
 console.log(JSON.stringify(summary));results.push({summary,review,delay,rows});
 assert(Math.abs((c.s.t-t0)-DT*rows.length)<1e-5);
 const risky=reverse&&letGo===530;
 if((dive||risky)&&!armed){assert(guard.hit||c.s.crashed);assert.equal(takeover,-1);return;}
 assert.equal(guard.hit,null);assert(!c.s.crashed);assert.equal(rows.length,ticks);
 if(dive||risky){assert(warning>=(risky?letGo:240)&&takeover>warning);assert(delay.canWait&&!review.canWait);assert(release>takeover);return;}
 if(mode!==1){assert(peak<80&&peak>70);assert(first<0);assert.equal(wingTicks,0);return;}
 assert.equal(takeover,-1);
 if(reverse){assert(dir*bodyAtSwitch>450&&dir*(bodyAtSwitch-twist)>460);assert(Math.abs(c.tv.rollRate)<3);return;}
 assert(dir*twist>=360*3);assert(Math.abs(twist-rate)<3.5);assert(first>0&&first<4);
}
for(const dir of [1,-1])run(dir,{ticks:all?1000:500});
if(all)for(const wind of [0,2,3])for(const dir of [1,-1])run(dir,{wind,ticks:1000});
if(!plain){
 for(const dir of [1,-1]){
   run(dir,{mode:2,armed:0,ticks:180});
   run(dir,{mode:2,ticks:180});
   run(dir,{dive:true,armed:0,ticks:750});run(dir,{dive:true,ticks:750});
   run(dir,{scene:SCENE.aerobatics,ticks:400});
 }
 for(const dir of [1,-1]){
    run(dir,{reverse:true,ticks:740});
    run(dir,{reverse:true,ticks:950,letGo:530});
 }
 run(1,{reverse:true,ticks:950,letGo:530,armed:0});
}
if(filename)writeFileSync(filename,JSON.stringify({dt:DT,plain,columns:['seconds','localBank','travel','twist','bodyRate','height','across','inputRoll','inputPitch','cityGuard','coreGuard'],results}),{flag:'wx'});
console.log('PASS',results.length,'protected roll and guard comparison cases');
