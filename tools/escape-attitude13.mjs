// Optional long-form replay. Fly to the attitude with ordinary controls.
// Invoke the release at a chosen simulation instant to isolate the escape
// physics. The separate cockpit test verifies the actual hand gesture.
import {seat} from '../web/test/xr-pilot08-fixture.mjs';
import {SCENE,handsFor} from '../web/src/scenes-cards.js';
import {start} from '../web/test/city-guard-flight.mjs';
import {DT,SAS} from '../web/src/core.js';
import assert from 'node:assert/strict';
for(const plain of [false,true]){
 const r=await seat({plain}),{ctx,xr,core:c,city}=r;
 for(const [name,angle] of [['floor',0],['floor',177],['loop',177],['aerobatics',177]]){
 for(const guard of [1,0]){
   start(c,SCENE[name],1,guard);city.reset();
   xr.escape.clear();xr.menu=false;xr.liveView='cockpit';
   const h=handsFor(c.s,c.deck,SAS);
   h.pitch=+(name==='loop');h.roll=+(name!=='loop');
   const bank=()=>name==='aerobatics'?c.s.roll:c.ringAir.bank;
   for(let j=0;j<550&&(Math.abs(bank())<angle||name==='loop'&&Math.abs(c.ringAir.pitch)>3);j++){
     c.controls(h);city.step(c,h,1);
     if(c.s.crashed||city.hit)break;
   }
   const info={name,plain,guard:c.guard.on,saves:c.guard.saves,city:city.takes,bank:bank(),pitch:name==='aerobatics'?c.s.pitch:c.ringAir.pitch,h:name==='aerobatics'?c.s.alt:c.ringAir.height};
   assert(Math.abs(bank())>=angle&&!c.s.crashed&&!city.hit);
   const e=xr.escape;assert(e.launch(xr,0));

   for(let i=0;i<25000&&!e.terminal;i++){
     e.step(xr,DT,i*20);
     if(i===10)info.up=e.current.vertical;
     if(e.current.phase===4)info.canopy=true;
   }
   const {age,status,impact,height}=e.current;
   assert(e.terminal);
   assert.equal(info.guard,guard);
   if(name==='aerobatics'||!angle)assert.equal(e.current.phase,5);
   if(name==='floor'&&angle)assert(age<1&&e.current.phase===6);
   console.log('Result',JSON.stringify({...info,age,status,impact,height,object:e.history.find(x=>x.type==="Obstacle contact")?.detail},(k,v)=>typeof v==='number'?+v.toFixed(3):v));
 }
 }
}
