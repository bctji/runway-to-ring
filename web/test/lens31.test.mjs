// Two genuine simulation modules, one reversible set of view bindings.
// No renderer, events, browser or physical headset required.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {vessel,start} from './city-guard-flight.mjs';
import {START} from '../src/core.js';
import {swapFlight31} from '../src/lens31.js';
import {capture31,restore31} from '../src/checkpoint31.js';
import {guard} from '../src/guard-view.js';
import {deck} from '../src/deck-view.js';
import {dock} from '../src/dock-view.js';
import {ret,RET_OUT} from '../src/return-view.js';
import {DOCK_OUT} from '../src/dock-hud.js';
import {sky} from '../src/sky.js';
import {SKY} from '../src/sky-model.js';
import {fd} from '../src/fd-view.js';
import {FDO} from '../src/fd-goal.js';
import {BOOM_OUT} from '../src/boom-hud.js';
import {boom} from '../src/boom-view.js';
import {boomRing} from '../src/boom-ring.js';
import {Flown} from '../src/boom-math.js';
import {BoomSound} from '../src/boom-sound.js';
import {ringAir} from '../src/ring-air.js';
import {map} from '../src/map.js';
import {fx} from '../src/fx.js';
import {Track} from '../src/fx-ribbons.js';
import {autoland} from '../src/autoland-view.js';

function rig(c){
 for(const [key,name,fields]of [['ret','return',RET_OUT],['dock','dock',DOCK_OUT],['sky','sky',SKY],['fdo','fd',FDO],['boom','boom',BOOM_OUT]]){
  c.addBlock(key,'_oc_'+name+'_out','_oc_'+name+'_out_len',fields)
 }
 return c
}
const clock=c=>Math.round(c.s.t*50);
const native=c=>[c.hash(),c.m._oc_boom_hash(),c.m._oc_systems_hash(),c.sky.jd,c.guard.on,c.ringAir.wind,c.fdo.goal,c.deck.pad];
test('moving the cockpit switches instrument aliases by identity and restores original flight and queued effects',async()=>{
 const a=rig(await vessel()),b=rig(await vessel());start(a,8,3,1);start(b,1,1,0);
 a.m._oc_sky_set_epoch(2461111.125);a.step(1);b.step(1);
 const ctx={core:a,get s(){return this.core.s},START,box31:{flying:true,reviewing:true}};
 const refs=[[guard,'g','guard'],[deck,'d','deck'],[dock,'d','dock'],[ret,'r','ret'],[fd,'o','fdo'],[sky,'k','sky'],[autoland,'o','autoland']];
 const display=refs.map(([f,key,block])=>({...f,[key]:a[block]}));
 const view={...boom,flown:new Flown(),sound:new BoomSound(ctx)};
 view.forget();view.sound.log.push({t:12});
 const wheel={...boomRing};wheel.init();wheel.wheel.events.push({t:9});wheel.travel=300;
 const oldWheel=wheel.wheel,oldFlight=view.flown,oldSound=view.sound.log;
 const dust={...fx,airAt:fx.airReader(a),fire:new Track(),tips:[],ropes:[],trails:[]};
 const liveReader=dust.airAt;
 const parts=[...display,view,wheel,map,dust];
 const untouched=native(a),original=native(b);
 let parentWrites=0,branchWrites=0;
 for(const c of [a,b]){
  const atm=c.m._oc_atmosphere;
  c.m._oc_atmosphere=(...args)=>{if(c===a)parentWrites++;else branchWrites++;atm(...args)}
 }
 for(let i=0;i<2;i++){
  display[3].skipping=true;
  swapFlight31(parts,ctx,a,b);ctx.core=b;
  refs.forEach(([,key,block],j)=>assert.equal(display[j][key],b[block]));
  assert.equal(display[3].skipping,false);
  assert.notEqual(wheel.wheel,oldWheel);assert.equal(wheel.wheel.events.length,0);
  assert.notEqual(view.flown,oldFlight);assert.equal(view.sound.log.length,0);
  assert.notEqual(dust.airAt,liveReader);assert(dust.airAt(100).rho>0);
  assert.equal(parentWrites,0);assert.equal(branchWrites,i+1);
  assert.deepEqual(native(a),untouched);assert.deepEqual(native(b),original);
  swapFlight31(parts,ctx,b,a);ctx.core=a;
  refs.forEach(([,key,block],j)=>assert.equal(display[j][key],a[block]));
  assert.equal(display[3].skipping,true);assert.equal(dust.airAt,liveReader);
  assert.equal(wheel.wheel,oldWheel);assert.equal(wheel.travel,300);assert.equal(oldWheel.events.length,1);
  assert.equal(view.flown,oldFlight);assert.equal(view.sound.log,oldSound);assert.equal(oldSound[0].t,12)
 }
});
test('a replay frame cannot reassert current FD, air, wind or ground listener before extending or transferring',async()=>{
 const a=rig(await vessel()),b=rig(await vessel()),r=capture31(a);
 a.reset();start(a,1,1,0);a.m._oc_fd(1);a.m._oc_boom_air(15);a.m._oc_boom_ear(1,32.91,-97.01,10);a.read();
 assert(r.mark(clock(a)));a.step(1);assert(r.mark(clock(a)));
 const t=r.snapshot(),s=restore31(b,t,t.first).pump(8);
 assert(s.ok);
 const ctx={core:b,s:b.s,START,box31:{flying:true,reviewing:true}},saved=native(b);
 const director={...fd,o:b.fdo,mode:'off',chosen:4};
 const ring={...ringAir,wind:3};
 const wave={...boom,last:{v:[300,0,0]},home:false,west:67};
 // Choose the dynamic ground camera without modifying core readouts.
 const ground={...ctx,core:{...b,boom:{...b.boom,mach:1.2},read:()=>b.read()},s:{...b.s,alt:2200}};
 director.sync(ctx);ring.blow(ctx);wave.homeward(ctx);
 assert.equal(wave.seat(ground,[3000,0,2200]).own,1);
 assert.deepEqual(native(b),saved);
 assert(s.extend(t.last));s.pump(1);
 assert(s.ok);assert.deepEqual(native(b),native(a));assert(s.fork());
 ctx.box31.flying=false;ctx.box31.reviewing=false;
 ring.blow(ctx);assert.equal(b.ringAir.wind,3)
});
test('incomplete sensor layouts cannot partly replace active instruments',()=>{
 const one={},two={},view={d:one},ctx={};
 const old={blocks:[{key:'deck'},{key:'fdo'}],deck:one,fdo:{}};
 assert.throws(()=>swapFlight31([view],ctx,old,{deck:two}),/world/);assert.equal(view.d,one);
 assert.throws(()=>swapFlight31([view,{borrowView31(){throw Error('offline')}}],ctx,old,{deck:two,fdo:{}}),/offline/);
 assert.equal(view.d,one)
});
