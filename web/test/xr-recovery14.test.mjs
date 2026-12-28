// A real pilot cell, native walker, and the collision plan used on the page.
import assert from 'node:assert/strict';
import test from 'node:test';
import {seat} from './xr-pilot08-fixture.mjs';
import {OpenSolids} from '../src/ground-solid.js';
import {LandTeller,withDeck} from '../src/walk-land.js';
import {withVisit} from '../src/visit-walk.js';
import {WalkCore,WHERE,PLACE} from '../src/walk-core.js';
import {RF,wrapPi} from '../src/walk-math.js';
import {move14,besideCell14,ringSite14} from '../src/xr-steps14.js';
import {panel08} from '../src/xr-hud08-draw.js';
import {tileEnabled} from '../src/xr-seat.js';
import {watchRead13} from '../src/xr-watch13.js';
import {DT} from '../src/core.js';
import {FlightTape08} from '../src/flight-tape08.js';
const d=(a,b)=>Math.hypot(RF*wrapPi((a.s-b.s)/RF),a.c-b.c);
for(const plain of [false,true]){
 const tag=plain?'JS':'Wasm';
 test('E-01 is the collision anchor after a real parked release, with no transfer of control · '+tag,async()=>{
   const r=await seat({plain}),{xr,core:c,ctx}=r;
   r.select('scene-deck');r.select('resume');
   assert(c.equip());
   const clips=[],tape=c.recorder=new FlightTape08(ctx,x=>clips.push(x));
   ctx.blackbox={tape,add:x=>clips.push(x)};
   c.step(50);
   const e=xr.escape;
   assert(e.launch(xr,0));
   for(let i=1;i<=1200&&!e.terminal;i++)e.step(xr,DT,i*20);
   const cell=e.current;
   assert(cell.clear&&cell.terminal&&cell.phase===5);
   assert.equal(clips.filter(q=>q.escape13).length,1);
   assert.equal(clips.find(q=>q.escape13).escape13.forecast.level,'limited');
   const before=[c.s.t,c.hash(),c.s.prop,c.systems.tick,tape.last,tape.count,clips.length];
   const wc=new WalkCore(c.m),v={core:wc,on:true};
   const land=v.land=new LandTeller(wc,withVisit(withDeck(new OpenSolids())));
   wc.reset(PLACE.floor);
   const site=ringSite14(ctx,cell);assert(site);
   const a=besideCell14(v,site);
   assert(a);assert.equal(wc.o.where,WHERE.floor);
   assert(Math.abs(d(wc.o,a)-2.25)<1e-6);
   assert.equal(wc.o.t,0);assert.equal(wc.o.aboard,0);
   assert.notEqual(wc.m._oc_step_out14(1),0);
   const start={...wc.o};
   v.look={heading:start.heading,pitch:0};v.rescue14=a;
   const hop=(s,c,commit)=>move14(v,{},null,s,c,commit);
   const forward=angle=>[Math.cos(start.heading+angle),Math.sin(start.heading+angle)];
   const [x,y]=forward(0),[u,k]=forward(Math.PI/2);
   const h=wc.hash();
   assert.equal(hop(3.9*x,3.9*y,true),null,'cannot hop through E-01');
   for(const ds of [NaN,Infinity,5,-5,0])assert.equal(hop(ds,0,true),null);
   assert.equal(move14(v,{trip:{}},null,2,0,true),null);
   const left=hop(2*u,2*k,false),sign=left?1:-1;
   const goal=hop(2*sign*u,2*sign*k,false);
   assert(goal);assert.equal(wc.hash(),h);
   assert(hop(2*sign*u,2*sign*k,true));
   assert(d(wc.o,goal)<1e-7);assert.deepEqual(v.cur,v.prev);
   assert.equal(wc.o.t,0);assert.equal(wc.o.walked,0);
   // Run toward the seat. Neither the ordinary cylinder nor a shortcut
   // should pass through the empty shell.
   const face=Math.atan2(a.c-wc.o.c,RF*wrapPi((a.s-wc.o.s)/RF));
   wc.controls({heading:face,pitch:0,fwd:1,right:0,run:true});
   for(let i=0;i<120;i++)assert(d(wc.step(1),a)>1.05);
   assert(d(wc.o,a)<1.1);
   assert.equal(wc.o.aboard,0);
   assert.deepEqual([c.s.t,c.hash(),c.s.prop,c.systems.tick,tape.last,tape.count,clips.length],before);
   const t=watchRead13(ctx,{walk:{t:0}}).time;
   assert.notEqual(watchRead13(ctx,{walk:wc.o}).time,t);
   ctx.walk={stepOut14:()=>false};xr.menu=true;xr.recoverySite14();
   assert(tileEnabled('step-out',ctx,xr));
   const card=panel08({...ctx,s:c.s},xr,'','PILOT',null);
   assert(card.cell14&&card.entries[30].enabled);
   assert.equal(card.entries[30].name,'STEP OUT');
   assert.equal(card.cell14.forecast,e.advice14.label);
   assert.equal(card.cell14.impact,cell.impact);
   assert(!tileEnabled('step-out',ctx,{menu:true,escape:e,review:{active:true}}));
 });
 test('a lost or still flying cell never authorizes an observer walk · '+tag,async()=>{
   const {ctx,xr}=await seat({plain}),e=xr.escape;
   e.active=true;xr.menu=true;
   for(const phase of [1,2,3,4,6]){
     e.current={phase,terminal:phase===6,region:1,clear:true};e.terminal=e.current.terminal;
     assert.equal(ringSite14(ctx,e.current),null);
     assert(!tileEnabled('step-out',ctx,xr));assert.equal(xr.recoverySite14(),null);
   }
 });
}
