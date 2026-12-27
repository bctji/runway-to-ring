// Exercise actual cockpit inputs against both guard layers with an empty tank.
import {ready} from './launch07.mjs';
import {SCENE} from '../web/src/scenes-cards.js';
import {FlightTape08,expand08} from '../web/src/flight-tape08.js';
import {writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
export async function dryFlight({plain=false,guard=1,law=2,record=true,roll=0,pitch=-1,power=1,gear=false,period=0,returnCount=0,max=10000}={}){
 const {core:c,city,hands:h}=await ready({plain});
 assert.equal(c.m._oc_scene(SCENE.glide),1);
 c.m._oc_guard(guard);c.m._oc_hands(law);c.read();
 city.reset();
 Object.assign(h,{throttle:power,pitch,gear,roll,brake:0});
 const ctx={core:c,input:{hands:h},cityGuard:city};
 let caught;const box=new FlightTape08(ctx,b=>{caught=b});
 if(record)c.recorder=box;
 let last=false,release=-1,enters=0,leaves=0;
 const initial=c.s.t;
 for(let n=0;n<max&&!city.hit&&!c.s.crashed;n++){
   const flying=!!(c.guard.flying||city.active);
   if(flying&&!last)++enters;
   if(last&&!flying){release=n;leaves++;}
   last=flying;
   const allow=release<0||n-release>returnCount;
   const push=allow&&(!period||n%(2*period)<period);
   h.pitch=push?pitch:0;h.roll=push?roll:0;
   c.controls(h);city.step(c,h,1);
   if(city.hit&&record)box.impact(city.hit);
   if(n%100===0)assert.equal(c.s.prop,0);
   assert.equal(c.s.throttle,0);
 }
 const info={guard,law,roll,pitch,period,returnCount,plain,enters,leaves,t:c.s.t-initial,saves:c.guard.saves,takes:city.takes,crash:c.s.crashed,at:city.hit?.id,alt:c.s.alt,hash:c.hash()};
 if(record){
   const snap=caught||box.snapshot(),cols=snap.fields;
   let maxThrust=0,maxRequest=0,jets=0;
   for(let i=cols.length;i<snap.samples.length;i+=cols.length){
     const a=snap.samples;
     assert.equal(a[i+cols.indexOf('available')],0);
     maxThrust=Math.max(maxThrust,a[i+cols.indexOf('thrust')]);
     maxRequest=Math.max(maxRequest,a[i+cols.indexOf('demand')]);
     jets=Math.max(jets,a[i+cols.indexOf('rcs')]);
   }
   assert.equal(maxThrust,0);
   Object.assign(info,{maxThrust,maxRequest,jets,rows:snap.samples.length/cols.length,cause:snap.cause});
 }
 return {box,info};
}
if(resolve(process.argv[1]||'')===fileURLToPath(import.meta.url)){
 const opt={};
 for(const v of process.argv.slice(2)){const [k,x]=v.slice(2).split('=');opt[k]=x===undefined?true:k==='json'?x:+x;}
 const {box,info}=await dryFlight(opt);
 console.log(JSON.stringify(info));
 const clip=expand08(box.snapshot(box.sealed?'Impact':'Review'));
 console.log(clip.events.slice(-16));
 if(opt.json)writeFileSync(opt.json,JSON.stringify(clip),{flag:'wx'});
}
