// Re-entry, room-scale head motion and the first real parked aircraft pose.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {Core} from '../src/core.js';
import {Motion,CRAFT_OUT} from '../src/craft-motion.js';
import {parkedCraft26} from '../src/fx-now.js';
import {DECK_OUT} from '../src/deck-hud.js';
import {RING_AIR_OUT} from '../src/ring-air.js';
import {District24,restoreVisit24} from '../src/district24.js';
import {Home24} from '../src/district24-host.js';
import {HomeControls24} from '../src/district24-controls.js';
import {restraint} from '../src/xr-walk-render11.js';
import {poseAll} from '../src/craft-shape.js';
import {doorSolids26} from '../src/clearance26.js';
const require=createRequire(import.meta.url);

test('leaving the desk, a full round trip and a saved lift keep household state independent of focus',()=>{
 const a=new District24();
 assert(a.goto('pc'));assert(a.command('pc'));assert(a.pc);
 assert(a.command('leaveDesk'));assert(a.s.house.pc&&!a.pc);
 assert(a.goto('lift'));assert(a.command('lobby'));
 const lift=a.s.hotel;
 a.step(.02);assert(a.inLift);
 assert(restoreVisit24(a.s));assert(!a.goto('foyer'));
 assert(a.goto('foyer',true));assert(a.home);assert(a.s.house.pc);
 assert.equal(a.s.hotel,lift);assert.equal(lift.target,'lobby');
 assert(restoreVisit24(a.s));a.away26(1350);
 assert.equal(lift.level,'lobby');assert.equal(lift.elapsed,0);
 assert(a.arrive26({id:'riviera',p:{x:-1.4,z:-20.55,y:0,yaw:Math.PI,pitch:0}}));
 assert(a.s.house.pc);assert(!a.pc);assert(restoreVisit24(a.s));
});

test('both lenses share the same room-scale correction at the seam and right Shift releases',()=>{
 const area=new District24(),c={xr:{active:false}},host=new Home24(c);
 host.area=area;host.active=true;
 assert(area.arrive26({id:'homestead',p:{x:-54.55,z:-10.5,y:-.057,yaw:-1.57,pitch:0}}));
 for(const eye of [[0,0,0],[.4,.41,-.2],[-.56,-.8,.2]]){
   const d=host.shift26(eye),y=restraint(eye);
   for(const side of [-.032,.032])for(let i=0;i<3;i++){
     const x=eye[i]+(i?0:side)+d[i];
     assert(Math.abs(y[i]+(i?0:side)-x)<1e-9)
   }
 }
 const controls=Object.create(HomeControls24.prototype);
 Object.assign(controls,{host,keys:new Set(),pointer:new Map()});
 controls.crossing(c.xr,['ShiftLeft','KeyW']);
 controls.key({type:'keyup',key:'Shift',code:'ShiftRight',shiftKey:false,preventDefault(){},stopImmediatePropagation(){}});
 assert.deepEqual([...controls.keys],['KeyW'])
});

for(const file of ['orbit_core','orbit_core_plain'])test(file+' · front hall can be the first rendered view without losing gear doors',async()=>{
 const core=new Core(await require('../generated/'+file+'.js')());
 for(const [id,names,suffix] of [['craft',CRAFT_OUT,'craft'],['deck',DECK_OUT,'deck'],['ringAir',RING_AIR_OUT,'ring_air']]){
   const key='_oc_'+suffix+'_out';core.addBlock(id,key,key+'_len',names)
 }
 core.reset();core.m._oc_world(1);core.m._oc_scene(8);core.read();core.enableSurface17();
 assert(core.equip(1));core.step(1);
 const ctx={core,craft:{move(p){this.current=p}},fx:{motion:new Motion()}};
 for(const t of [0,150,2000]){
   if(t)core.step(t);
   const hash=core.hash(),p=parkedCraft26(ctx);
   assert.equal(core.hash(),hash);assert.equal(ctx.craft.current,p);
   assert.equal(p.jet,1);assert.equal(p.gear,1);assert.equal(p.swivel,Math.PI/2);
   assert.equal(p.legs,core.systems.legs);assert(p.legs.every(x=>x.locked&&x.door===1));
   assert(p.compress.every(x=>x>0&&x<.16));assert(poseAll(p,null).length>0);
   assert(doorSolids26({craft:1,open:1,craftS:Math.PI*5000/6,craftC:0,craftTurn:0},p,core).length>0);
 }
});
