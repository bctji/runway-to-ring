// Pilot authority using the real page, native simulation, controller buttons and two GL eyes.
// The harness owns the WebXR runtime, stick samples and poses only. MIT.
import assert from 'node:assert/strict';
import {tile22} from '../web/src/pilot22-ui-xr.js';
import {enter,browser,errors,page,view,frames,shot,press,aim,moon,stick,until,tile21} from './lunar-rig22.mjs';

async function deck(id){
  assert((await view()).pilotMenu,'Open pilot menu before '+id);
  const available=await page.evaluate(id=>!orbitSketch.ctx.pilot22.ui.field.buttons[id]?.disabled,id);
  assert(available,'Unavailable deck action '+id);
  await aim(tile22(id));
}
const stopped=()=>until(()=>orbitSketch.ctx.pilot22.s.mode!=='flying');
async function compare(){
 await moon('guard22');
 const start=await shot('drill');
 assert(start.xr&&start.pilot&&start.pilotMenu&&start.arm&&start.pilotCamera==='cockpit');
 await deck('guard');
 assert(!(await view()).arm);
 await press(5);await stopped();
 const loss=await shot('loss');
 assert.equal(loss.regime,'crashed');assert(loss.sink>16);
 assert.equal(loss.pilotProp,start.pilotProp);
 await deck('retry');
 const retry=await view();
 assert(retry.arm);assert.deepEqual(retry.pilotPose,start.pilotPose);assert.equal(retry.pilotProp,start.pilotProp);
 await press(5);await frames(6);
 const brake=await shot('guard-burn');
 assert(brake.authority&&brake.pilotProp<start.pilotProp);
 await page.evaluate(()=>{rig.loss=rig.L.gripSpace});await frames(4);
 const off=await view();assert(off.pilotMenu);
 await page.evaluate(()=>{rig.loss=null;rig.L.gamepad.axes=[0,0,0,-1]});
 await frames(5);await press(5);const held=await view();assert.equal(held.pilotT,off.pilotT);
 assert(held.pilotMenu);
 await page.evaluate(()=>{rig.L.gamepad.axes=[0,0,0,0]});await frames(3);await press(5);
 await stopped();const safe=await shot('protected');
 assert.equal(safe.regime,'landed');assert(safe.sink>0&&safe.sink<.5);
 assert.equal(safe.shipFuel,start.shipFuel);assert.equal(safe.station,start.station);
 assert.equal(safe.guard,start.guard);
 await deck('exit');
 await frames(7);const back=await view();assert(!back.pilot&&back.xr);
 await moon('nav22');
 assert.equal((await view()).lab,'system');
 await moon('nav22-fuel');await moon('nav-show');
 const chart=await shot('forecast');assert(chart.chart);
 assert.equal(chart.shipFuel,start.shipFuel);
 await press(5);await press(5);
 const closed=await view();assert(!closed.lab);
 await moon('pilot22');await frames(6);
 await deck('next');const target=(await view()).pilotTarget;
 assert(Math.hypot(target.x,target.z)>15);
 await deck('home');await press(5);
 await stick(.58,0,15);await press(3);
 const bank=await shot('drift');assert(Math.abs(bank.pilotPose[2])>.1);
 assert.equal(bank.pilotCamera,'down');
 await press(5);await deck('crew');await stopped();
 const arrival=await shot('center');assert.equal(arrival.regime,'landed');
 await deck('eva');await frames(9);
 const walk=await shot('egress');assert(walk.live&&walk.film>4);assert(!walk.pilot);
 assert.equal(walk.station,start.station);
}
async function mission(){
 await moon('land');
 if(process.argv.includes('--far'))await moon('site');
 await moon('hand22');assert((await view()).readyFlight);
 await moon('fuel');await until(()=>!orbitSketch.ctx.moon19.m.fueling&&orbitSketch.core.s.prop>29999);
 await moon('depart');
 await until(()=>{const {moon19,xr}=orbitSketch.ctx;return moon19.m.owns&&xr.moonOwned&&xr.menu&&xr.moonPage&&xr.left?.ray&&xr.right?.ray});
 await frames(3);await press(5);assert(!(await view()).menu);
 for(let i=0;i<24&&!(await view()).pilot;i++)await press(4);
 const gate=await shot('approach');
 assert(gate.pilot&&gate.pilotMenu&&!gate.readyFlight&&gate.kind==='final');
 assert.equal(gate.pilotProp,gate.landingFuel);assert.equal(gate.arm,!!gate.guard);
 await deck('crew');await frames(22);await press(3);await press(3);await press(3);
 const outside=await shot('descent');assert.equal(outside.pilotCamera,'chase');
 await stopped();const parked=await shot('wheel');
 assert(parked.pilot&&parked.pilotMenu&&parked.regime==='landed');
 assert(parked.sink<1.6&&parked.pilotProp<gate.pilotProp);
 await deck('eva');
 await until(()=>orbitSketch.ctx.moon21.active&&orbitSketch.ctx.moon21.ui?.field);
 await frames(7);const w=await shot('outside');
 assert(w.live&&!w.pilot&&w.film>5&&w.mission==='surface'&&w.xr);
 assert.equal(w.landingFuel,parked.pilotProp);
 if(!w.pause)await press(5);await aim(tile21('replay'));
 await page.evaluate(()=>{rig.pitch=1;rig.heading=-1.3});
 await frames(32);const film=await shot('replay');assert(film.replay<0);
 await page.evaluate(()=>{rig.pitch=rig.heading=0});await press(5);await aim(tile21('replay'));
 await press(5);await aim(tile21('board'));await frames(6);
 assert(!(await view()).live);
 await moon('ascent22');const dock=await shot('launch');
 assert(dock.pilot&&dock.pilotMenu&&dock.kind==='depart');assert.equal(dock.pilotProp,w.landingFuel);
 await deck('launch');await frames(33);const burn=await shot('rising');
 assert(burn.pilotPose[1]>4);await stopped();const top=await shot('gate');
 assert.equal(top.regime,'departed');assert(top.pilotPose[1]>119);
 await deck('continue');await frames(5);
 const trip=await shot('joined');assert(!trip.pilot&&trip.xr);
 assert.equal(trip.ticket.length,2);assert(trip.ticket[1][3]<1);
 assert(trip.landingFuel<top.pilotProp);
 if(trip.menu)await press(5);
 for(let i=0;i<24&&(await view()).mission!=='entry';i++)await press(4);
 const entry=await shot('entry');assert.equal(entry.mission,'entry');assert(entry.landingFuel>=500);
 await moon('entry');await moon('fast');
 // Low-cadence stereo rendering can outlast a desktop timeout. Require
 // physical progress on the return and evidence of the final stop.
 let previous=-1;
 for(let i=0;i<192;i++){
  const t=await page.evaluate(()=>{const c=orbitSketch.core;return {time:c.s.t,alt:c.s.alt,
    prop:c.s.prop,stopped:c.ret?.stopped,crash:c.s.crashed,fast:orbitSketch.ctx.moon19.fast}});
  console.log('return',JSON.stringify(t));
  if(t.stopped||t.crash)break;
  assert(t.fast,'Crew acceleration is not selected');
  assert(t.time>previous,'Return did not advance');
  previous=t.time;
  await page.waitForFunction(t=>orbitSketch.core.s.t>t+45||orbitSketch.core.s.crashed||orbitSketch.core.ret?.stopped,
    t.time,{polling:400,timeout:105000});
 }
 const home=await shot('17C');
 assert.equal(home.guard,gate.guard);assert(home.shipFuel>0);
 assert(await page.evaluate(()=>!!orbitSketch.core.ret?.stopped&&!orbitSketch.core.s.crashed));
}
try{
 await enter();
 if(process.argv.includes('--mission'))await mission();
 else await compare();
 assert.deepEqual(errors,[]);
 console.log('PASS Lunar command · stereo views and controllers');
}catch(e){
 console.log('FAILED',e.stack?.slice(0,800),errors,await view().catch(()=>null));
 process.exitCode=1;
}finally{await browser.close()}
