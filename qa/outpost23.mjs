// Use the real stereo controls to commission, inhabit, provision and
// expand a previously built shelter. No writes to the application.
import assert from 'node:assert/strict';
import {tile23} from '../web/src/cabin-ui23.js';
import {browser,errors,enter,view,frames,shot,press,aim,moon,stick,until,page,tile21} from './lunar-rig22.mjs';
const far=process.argv.includes('--far');
const hud=async id=>{
 const k=await page.evaluate(id=>orbitSketch.ctx.moon21.ui.field.hab.buttons[id],id);
 assert(k&&!k.disabled,'Unavailable '+id+' '+JSON.stringify(k));
 await aim(tile23(id));await frames(2)
};
async function panel(){
 const state=await view();
 if(state.home?.deck)return;
 if(!state.pause)await press(5);
 await hud('open');
 assert((await view()).home?.deck)
}
async function snap(name){
 const r=await shot(name);
 assert(r.live&&r.xr&&r.home&&r.save);
 console.log(name,r.home.room,r.home.stage,r.home.at,r.home.pressure,r.home.cell,r.home.alert);return r
}
async function walk(){
 // Closed-loop stick commands from the existing bearing to the point
 // of use. The wearer accelerates, slows, stops and collides normally.
 await page.evaluate(()=>new Promise((ok,fail)=>{
   let n=0;rig.before=()=>{
     const f=orbitSketch.ctx.moon21,s=f.s,target=f.station.extras(false).target23;
     if(!target||n++>195||f.paused){
       rig.L.gamepad.axes=[0,0,0,0];rig.before=null;
       fail(Error('Blocked walk '+n));return
     }
     const dx=target.x-s.x,dz=target.z-s.z,len=Math.hypot(dx,dz);
     if(len<.28){rig.L.gamepad.axes=[0,0,0,0];rig.before=null;ok();return}
     const a=Math.atan2(dz,dx)-s.yaw,q=Math.min(.98,.18+.55*len);
     rig.L.gamepad.axes=[0,0,q*Math.sin(a),-q*Math.cos(a)]
   }
 }));
 await frames(12)
}
async function lookAtBay(){
 await page.evaluate(()=>{
   const m=orbitSketch.ctx.moon21,s=m.s,q=m.station.yard.pads[0];
   rig.heading=s.yaw-Math.atan2(q.z-s.z,q.x-s.x)
 });
 await frames(3)
}
async function level(){await page.evaluate(()=>{rig.heading=rig.pitch=0});await frames(4)}
try{
 if(process.argv.includes('--cold')){
   await enter();await moon('workshop23')
 }else{
   await enter('&habitat='+(far?'far':'near'));
   await moon('land');if(far)await moon('site');
   await moon('practice21')
 }
 await until(()=>orbitSketch.ctx.moon21?.ui?.field?.hab);await frames(5);
 const start=await snap('Threshold');assert.equal(start.site,far?'far':'near');
 assert(!start.home.ok&&start.home.pressure===0);
 await panel();await snap('Panel');await hud('commission');
 await until(()=>orbitSketch.ctx.moon21.station.h.safe);
 await panel();await hud('enter');
 await until(()=>orbitSketch.ctx.moon21.station.h.where==='inside');
 const inside=await snap('Cabin');assert(inside.home.oxygen>20&&inside.home.oxygen<22);
 await panel();await hud('next');await snap('Console');
 await panel();const charge=await snap('Costs');await hud('shift');
 const changed=await snap('Shift');assert(Math.abs(changed.time-charge.time-60)<1e-5);
 assert.equal(changed.oxygen,charge.oxygen);assert(changed.home.total>charge.home.total);
 await hud('dispatch');const staged=await view();assert.equal(staged.home.pending,'dispatch');assert.equal(staged.home.flights,3);
 await hud('dispatch');assert.equal((await view()).home.flights,2);
 await panel();await hud('next');
 const win=await snap('Window');assert.equal(win.home.at,'window');
 // Inner door is near x=0.54. Move the seated observer down the aisle.
 await stick(-.95,0,17);await panel();await hud('exit');
 await until(()=>orbitSketch.ctx.moon21.station.h.where==='outside');
 await lookAtBay();
 await until(()=>{const c=orbitSketch.ctx.moon21.station.h.cargo;return c.stage==='flight'&&c.y<7});
 await snap('Freight');
 await until(()=>orbitSketch.ctx.moon21.station.h.cargo.stage==='landed');
 const delivery=await snap('Touchdown');assert(Math.abs(delivery.home.fall+.30)<.001);
 await level();await walk();await lookAtBay();await snap('AtLander');await level();
 await panel();await hud('unload');await lookAtBay();await frames(15);await snap('Hoist');
 await until(()=>orbitSketch.ctx.moon21.station.h.cargo.stage==='delivered');
 await snap('Supplies');await level();await panel();await hud('claim');
 const claim=await snap('Stock');assert.equal(claim.home.claims,1);assert.equal(claim.home.units,1);
 await walk();await panel();await hud('enter');await until(()=>orbitSketch.ctx.moon21.station.h.where==='inside');
 await panel();await hud('expand');await until(()=>orbitSketch.ctx.moon21.station.h.expanded);
 const big=await snap('Annex');assert.equal(big.home.units,0);
 await stick(0,-1,56);const lab=await snap('Lab');assert(lab.home.pose.x< -3);
 await stick(0,1,85);
 await panel();await hud('exit');await until(()=>orbitSketch.ctx.moon21.station.h.where==='outside');
 // Crossing the outer threshold requires a fresh neutral pair before B.
 await frames(6);await press(5);assert((await view()).pause,'Survey did not open');
 await aim(tile21('recover'));await frames(5);const rescue=await view();
 assert(Math.hypot(rescue.pose[0]-10,rescue.pose[2]+6.4)<.15);
 await press(4);await frames(5);
 const aboard=await shot('Rejoin');assert(!aboard.live&&aboard.xr);assert.equal(aboard.shipFuel,start.shipFuel);
 await moon(process.argv.includes('--cold')?'workshop23':'practice21');await frames(7);const back=await snap('Return');assert(back.home.annex);
 assert.equal(back.home.claims,1);assert.equal(back.home.flights,2);assert.equal(back.home.units,0);
 assert.deepEqual(errors,[]);console.log('PASS cargo and habitat · controller only')
}catch(e){
 console.log(e.stack?.slice(0,880),errors,await view().catch(()=>null));
 await shot('Issue').catch(()=>{});process.exitCode=1
}finally{await browser.close()}
