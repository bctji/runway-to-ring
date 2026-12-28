// Drive the same controller and recorder paths used in the cockpit.
// Use a new output filename on each run. The HTML file contains a real
// airframe recording with the independent E-01 event history.
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {seat,pose,press} from '../web/test/xr-pilot08-fixture.mjs';
import {FlightStore08} from '../web/src/flight-store08.js';
import {reviewHTML} from '../web/src/box-review08.js';
import {expand08} from '../web/src/flight-tape08.js';
import {LOOP13} from '../web/src/xr-touch13.js';
import {start} from '../web/test/city-guard-flight.mjs';
import {SCENE,handsFor} from '../web/src/scenes-cards.js';
import {DT,SAS} from '../web/src/core.js';

const inverted=process.argv.includes('--inverted');
const out=process.argv[2]||(inverted?'Override-14.html':'E-01-14.html');
const r=await seat({plain:process.argv.includes('--plain')});
r.select('scene-deck');r.select('resume');
const {ctx,core,xr,right}=r;
const store=ctx.blackbox=new FlightStore08(ctx,{mode:'300',storage:async()=>{throw Error('Memory capture');}});
await store.ready;
if(inverted){
 start(core,SCENE.floor,1,1);r.city.reset();
 const h={...handsFor(core.s,core.deck,SAS),roll:1};
 for(let i=0;i<300&&Math.abs(core.ringAir.bank)<177;i++){core.controls(h);r.city.step(core,h,1);}
 assert(Math.abs(core.ringAir.bank)>=177&&core.guard.on);
}else core.step(50);
xr.pose=pose(0,0,0,[-Math.sin(.5),0,0,Math.cos(.5)]);
right.gripSpace=pose(...LOOP13);
r.read();r.read(165);assert(xr.touch.frame.armed);
press(right,1);r.read();
for(const delta of [.03,.06,.09,.12,.14]){
 right.gripSpace=pose(LOOP13[0],LOOP13[1]+delta,LOOP13[2]);r.read(35);
}
press(right);r.read();
const e=xr.escape;assert(e.active);
const first=e.current.height;
let peak=first,g=0;
for(let i=0;i<1200&&!e.terminal;i++){
 e.step(xr,DT,1000+20*i);
 peak=Math.max(peak,e.current.height);
 if(e.current.age<.23)g=Math.max(g,e.current.load);
}
if(inverted){
 assert.equal(e.advice14.level,'danger');
 assert.equal(e.current.phase,6);assert.equal(e.current.cause,3);
 assert.equal(e.current.age,e.advice14.seconds);
}else{
 assert.equal(e.current.phase,5);
 assert(peak-first>85&&g>19&&g<22);
}
await store.requests;
const clip=await store.get(store.list().find(h=>h.rescue13).id);
const events=clip.escape13.events;
for(const key of ['Escape forecast','Separation','Boost complete',inverted?'Manual override':'Top of climb','Pilot outcome'])
 assert.equal(events.filter(e=>e.type===key).length,1,key);
const origin=events.find(e=>e.type==='Separation').tick;
for(const e of events)console.log(((e.tick-origin)*DT).toFixed(2),e.type,e.detail);
const html=reviewHTML(expand08(clip));
assert(html.includes(inverted?'Manual override':'Top of climb')&&html.includes('Rescue cell events'));
writeFileSync(out,html,{flag:'wx'});
console.log('PASS E-01 report',JSON.stringify({first,peak,g,age:e.current.age,impact:e.current.impact}));
