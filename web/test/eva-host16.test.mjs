// Exercise real suit and traffic flight at 50 Hz with both compiled engines. MIT.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {vessel,start} from './city-guard-flight.mjs';
import {WalkCore,PLACE} from '../src/walk-core.js';
import {SCENE} from '../src/scenes-cards.js';
import {withVisit,visit} from '../src/visit-walk.js';
import {withDeck,LandTeller} from '../src/walk-land.js';
import {OpenSolids} from '../src/ground-solid.js';
import {makeAirspace} from '../src/airspace.js';
import {Traffic15} from '../src/traffic15.js';
import {Suit16} from '../src/eva16.js';
import {routes16,destination16,avoid16} from '../src/eva-world16.js';
import {EvaRoute16} from '../src/eva-route16.js';

export async function fixture16(plain=false){
 const c=await vessel(fileURLToPath(new URL('../generated/'+(plain?'orbit_core_plain':'orbit_core')+'.js',import.meta.url)));
 start(c,SCENE.deck);
 const w=new WalkCore(c.m),o=w.reset(PLACE.craft),land=new LandTeller(w,withVisit(withDeck(new OpenSolids())));
 land.round(o.s,o.c,Infinity);w.step(0);
 const v={on:true,core:w,land,look:{heading:o.heading,pitch:0},pressed:new Set()};
 const traffic15=new Traffic15();
 const ctx={core:c,traffic15,cityGuard:{world:makeAirspace({traffic:traffic15.stationTracks,plain})}};
 const e=new Suit16(ctx,v,visit,null,()=>{w.reset(PLACE.craft);e.reset()});
 assert.ok(e.canArm);
 assert.ok(e.action('arm').startsWith('Armed'),JSON.stringify(e.info()));
 assert.ok(e.active);return {c,w,v,e,ctx};
}
for(const plain of [false,true]){
 const tag=plain?'Fallback':'Wasm';
 test(tag+' · launch, brake, land and keep spent fuel after stow',async()=>{
  const {c,w,e}=await fixture16(plain),before=c.s.t;
  const fly=(cmd,n)=>{e.control(cmd);for(let k=0;k<n;k++)e.step()};
  fly({lift:.7},125);const height=e.info().height;
  assert(height>3,JSON.stringify(e.info()));
  fly({brake:true},70);fly({lift:-.85},390);fly({},65);
  assert(e.pack.o.grounded&&!e.pack.o.failed);
  assert(Math.abs(c.s.t-before-13)<1e-6);assert(Math.abs(w.o.t-13)<1e-6);
  const left=e.pack.o.fuel;assert(left<18);e.action('stow');assert(!e.active);
  e.action('arm');assert(e.active);assert.equal(e.pack.o.fuel,left);
 });
 test(tag+' · assist from parked ship to launch terrace, across and into a walk',async()=>{
  const {c,w,e}=await fixture16(plain);
  const run=(goal,n)=>{
    e.index=goal;
    const target=e.target();const msg=e.action('assist');assert.ok(e.assist,msg);
    let peak=0,vac=0;
    for(let k=0;k<n&&e.assist;k++){
      e.step();peak=Math.max(peak,e.pack.o.h);if(e.pack.o.pressure===0)vac++;
    }
    assert(!e.assist&&e.pack.o.canStow&&Math.hypot(...e.pack.o.p.map((x,i)=>x-target.p[i]))<.8);
    return {peak,vac};
  };
  const startProp=c.s.prop;
  run(0,1600);const at=run(1,5700);
  assert(at.peak>3900&&at.vac>2800);
  assert.equal(startProp,c.s.prop);
  e.action('stow');assert(!e.active);assert(w.o.ground);
 });
}

const launch={
  active:true,grounded:true,supported:true,v:[0,0,0],mass:160,fuel:18,air:1200,charge:1,maxAccel:20,
  ...routes16[0],
};
test('Crossing advice prices the reverse leg and distinguishes a terrace from a transfer',()=>{
 const preview=(index,patch={})=>{
    const host=Object.assign(Object.create(Suit16.prototype),{index,ctx:{core:{s:{t:0}}}});
    const body={...launch,...patch},before=JSON.stringify(body);
    const plan=host.estimate(body,destination16(index,body));
    assert.equal(JSON.stringify(body),before);
    return plan;
 };
 assert.match(preview(6).planNote,/Choose Across/);
 assert.match(preview(0,{...routes16[6]}).planNote,/Choose Across/);
 assert.match(preview(5).planNote,/Economy return possible/);
 assert.match(preview(5,{air:180}).planNote,/One way/);
 assert.match(preview(5,{charge:.045}).planNote,/One way/);
 assert.match(preview(1).planNote,/One way/);
 assert.match(preview(5,{fuel:3}).planNote,/Insufficient propellant/);
 // A stowed pilot can keep walking. Read the current walker's hemisphere.
 assert.equal(destination16(5,{...launch,active:false},routes16[6]).s,routes16[0].s);
});
test('Guard forecasts actual powered turns separately from drift and still sees a blocked route',()=>{
 const planner=new EvaRoute16();
 assert(planner.start(launch,routes16[1],0));
 const {plan}=planner,t=42,ref=plan.path(plan,t);
 const o={...launch,p:ref.p,v:ref.v,h:3000,grounded:false};
 const probes=[],core={solid:(...a)=>{probes.push(a.slice(0,3));return 0;}};
 assert.equal(avoid16(o,{},core,plan,t),null);
 const obstacle=probes[Math.floor(probes.length*.7)];
 const threat={solid:(...p)=>Math.hypot(...obstacle.map((x,i)=>x-p[i]))<1};
 assert(avoid16(o,{},threat,plan,t));
 assert.equal(avoid16(o,{},threat),null);
 assert.equal(avoid16({...o,limited:true},{},threat,plan,t),null);
});
