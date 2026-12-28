import assert from 'node:assert/strict';
import test from 'node:test';
import {seat,pose,press} from './xr-pilot08-fixture.mjs';
import {LOOP13} from '../src/xr-touch13.js';
import {cell13,cellClip13} from '../src/xr-escape13.js';
import {FlightTape08,expand08} from '../src/flight-tape08.js';
import {reviewHTML} from '../src/box-review08.js';
import {DT} from '../src/core.js';
import {SCENE} from '../src/scenes-cards.js';
const down=()=>pose(0,0,0,[-Math.sin(.5),0,0,Math.cos(.5)]);
function near(r){r.xr.pose=down();r.right.gripSpace=pose(...LOOP13);r.read();r.read(155);}
function up(r,y,ms=45){r.right.gripSpace=pose(0,y,-.265);r.read(ms);}
function take(r){
 near(r);assert(r.xr.touch.frame.armed);
 press(r.right,1);r.read();up(r,-.34);up(r,-.268);
 press(r.right);r.read();return r.xr.escape;
}
test('a grip moved past the handle never acquires it, even with the pilot looking down',async()=>{
 const r=await seat();r.select('scene-aerobatics');r.select('resume');
 press(r.right,1);r.read();near(r);up(r,-.23,140);
 assert(!r.xr.escape.active);assert(r.xr.user.gripR);
 press(r.right);r.read();
 near(r);press(r.right,1);r.read();up(r,-.355);
 assert(r.xr.touch.frame.pull>0);
 press(r.right);r.read();up(r,-.15);
 assert(!r.xr.escape.active);
 near(r);press(r.right,1);r.read();up(r,-.36);r.right.gripSpace.lost=true;r.read();
 assert(r.xr.menu&&!r.xr.escape.active);
 r.right.gripSpace.lost=false;up(r,-.19);assert(!r.xr.escape.active);
});
test('no release on menu, gaze elsewhere, a pose jump, Chase, or a held trigger',async()=>{
 const r=await seat();r.select('scene-deck');
 for(const mode of ['paused','away','jump','trigger','chase']){
   if(mode!=='paused'&&r.xr.menu)r.select('resume');
   if(mode==='chase')r.xr.changeView(0);
   r.xr.pose=mode==='away'?pose():down();r.right.gripSpace=pose(...LOOP13);
   press(r.right,...(mode==='trigger'?[0]:[]));r.read();r.read(180);
   press(r.right,1);r.read();up(r,mode==='jump'?0:-.24,80);press(r.right);r.read();
   assert(!r.xr.escape.active,mode);assert.equal(cell13(r.core),null);
 }
});
for(const plain of [false,true]){
 test('single release, two bodies, protected independent recovery, no second debit · '+(plain?'JS':'Wasm'),async()=>{
   const r=await seat({plain});r.select('scene-deck');r.select('resume');const {core:c,xr}=r;
   const saves=[];const tape=c.recorder=new FlightTape08(r.ctx,x=>saves.push(x));
   r.ctx.blackbox={tape,add:x=>saves.push(x)};
   c.m._oc_guard(0);c.read();assert(c.equip());
   c.equipmentAction('shortL');c.equipmentAction('shortR');c.step(2);
   const fuel=c.s.prop,m=c.s.mass,start=c.s.t;
   const a=take(r);
   assert(a.active);assert.equal(c.s.t,start);assert.equal(c.s.mass,m-195);
   assert.equal(c.s.prop,fuel);assert.equal(c.m._oc_escape13(),0);
   const hash=c.hash();
   for(let i=0;i<25;i++)cell13(c);
   assert.equal(c.hash(),hash);
   const seatHeight=a.current.height;
   let peakG=0,top=seatHeight;
   const tick=ms=>{
     const prev=a.current;
     a.step(xr,.02,ms);
     const v=a.current, dot=(x,y)=>x.reduce((s,n,k)=>s+n*y[k],0);
     top=Math.max(top,v.height);
     if(v.age<=.22)peakG=Math.max(peakG,v.load);
     for(const axis of ['up','forward']){
       assert(Math.abs(dot(v[axis],v[axis])-1)<1e-8);
       assert(dot(prev[axis],v[axis])>Math.cos(.015));
     }
     assert(Math.abs(dot(v.up,v.forward))<1e-8);
     if(v.age<3)assert.equal(v.canopy,0,'no canopy on powered climb');
   };
   for(let i=0;i<20;i++)tick(i*20);
   assert(peakG>19&&peakG<22&&a.current.vertical>40&&a.current.load<1);
   assert(a.current.height>seatHeight+12);
   const before=c.hash();xr.dispatch('panel',401);a.step(xr,.2,600);assert.equal(c.hash(),before);
   xr.read(r.frame,610);xr.poll(.02);r.select('resume');
   for(let i=0;i<1200&&!a.terminal;i++)tick(800+i*20);
   assert(top-seatHeight>85&&top-seatHeight<110,'measured vertical climb');
   assert(a.current.age>13&&a.current.age<22);
   assert.equal(a.history.filter(e=>e.type==='Boost complete').length,1);
   assert.equal(a.history.filter(e=>e.type==='Top of climb').length,1);
   assert(a.terminal);assert.equal(a.current.phase,5);
   assert(a.current.impact<11.5);assert(a.current.clear);
   assert.equal(a.history.filter(e=>e.type==='Separation').length,1);
   assert(a.history.some(e=>e.detail.includes('Main canopy')));
   assert.equal(a.history.at(-1).type,'Pilot outcome');
   assert.equal(saves.filter(s=>s.escape13).length,1);
   const book=saves.find(s=>s.escape13);
   const text=reviewHTML(expand08(book));
   assert(text.includes('Rescue cell events')&&text.includes('Pilot outcome'));
   assert.equal(book.escape13.events.at(-1).tick,Math.round(c.s.t/DT));
   assert.equal(c.s.prop,fuel);
   assert(Math.abs(c.s.t-start-a.current.age)<1e-9);
   assert.equal(c.systems.tick,Math.round(c.s.t*50));
   console.log('recovery',plain,a.current.age,a.current.impact,c.hash());
 });
 test('orbital rescue remains ballistic, reset clears it · '+(plain?'JS':'Wasm'),async()=>{
   const {core:c}=await seat({plain});assert(c.m._oc_scene(SCENE.orbit));c.read();
   assert(c.m._oc_escape13());c.step(2000);
   const a=cell13(c);
   assert(a.clear&&!a.terminal&&a.phase===2&&a.canopy===0&&a.density<1e-6);
   assert(Math.abs(a.reserve-860)<1e-6);
   assert(a.range>100);
   c.reset();assert.equal(cell13(c),null);
 });
}
test('cell vs obstacle sweep follows station-relative travel',()=>{
 const hit={fraction:.45},a={region:1,local:[5,2,9]},b={region:1,local:[3,2,5]};
 const ctx={cityGuard:{world:{sweep:(x,y,r)=>{assert.deepEqual(x,a.local);assert.deepEqual(y,b.local);assert(r>0&&r<1);return hit;}}}};
 assert.equal(cellClip13(ctx,a,b),hit);
 assert.equal(cellClip13(ctx,a,{...b,region:2}),null);
});

test('cabin pressure is a branch observation, available only while powered and attached',async()=>{
  const {core:c}=await seat();
  assert(c.m._oc_scene(SCENE.orbit));c.read();assert.equal(c.cabin13,null);
  assert(c.equip());c.step(10);
  assert(c.cabin13.valid&&Math.abs(c.cabin13.kpa-101.325)<.01);
  const before=c.hash();
  for(let i=0;i<300;i++)c.read();
  assert.equal(c.hash(),before);
  assert(c.equipmentAction('dataOff'));c.step(1);
  assert(!c.cabin13.valid&&c.cabin13.kpa===null);
  assert(c.equipmentAction('dataOn'));c.step(120);
  assert(c.cabin13.valid);
  assert(c.m._oc_escape13());c.read();assert.equal(c.cabin13,null);
});
test('a deliberately fast Ring separation has a finite failure mode, even if the guard is armed',async()=>{
 const {core:c}=await seat();
 const {LevelPass08}=await import('../src/sonic08.js');
 assert(c.m._oc_scene(SCENE.floor));c.m._oc_hands(1);c.m._oc_guard(1);c.read();
 const flight=new LevelPass08();
 for(let i=0;i<910;i++){c.controls(flight.command(c,1));c.step(1);}
 assert(c.s.mach>1);
 assert(c.m._oc_escape13());c.step(120);
 const a=cell13(c);
 assert(a.terminal&&a.phase===6);
 assert(a.cause>0);
 assert.equal(c.m._oc_escape13(),0);
});
test('a canopy stays with the pilot after the hull is lost, under both builds',async()=>{
 for(const plain of [false,true]){
   const {core:c}=await seat({plain});
   assert(c.m._oc_scene(SCENE.approach));c.read();
   assert(c.m._oc_escape13());c.step(26);c.m._oc_abandoned_hit13(1);c.read();
   assert(c.s.crashed);const at=c.s.t;
   for(let i=0;i<3000&&!cell13(c).terminal;i++)c.step(1);
   const a=cell13(c);assert(a.clear);assert(a.phase===5&&a.impact<11.5);
   assert(c.s.t>at+10);
 }
});

test('a rescue cell crosses a real Exchange tower gap and meets its connector, in both city engines',async()=>{
 const {makeAirspace}=await import('../src/airspace.js');
 const point=h=>[(5000-h)*Math.sin(5070/5000),-159,(5000-h)*Math.cos(5070/5000)];
 for(const plain of [false,true]){
  const world=makeAirspace({plain});
  assert.equal(world.native,!plain);
  assert.equal(world.cellSweep(point(39.45),point(50),.71),null);
  const hit=world.cellSweep(point(50),point(80),.71);
  assert(hit&&hit.id==='exchange-5070--159');
  const contact=50+30*hit.fraction;
  assert(contact>68.9&&contact<69.4,JSON.stringify({contact,hit}));
  assert.equal(world.cellSweep(point(92),point(112),.71),null);
 }
});

test('partial-tick contact is anchored to the spinning deck, including after a hull strike',async()=>{
 for(const plain of [false,true]){
  const r=await seat({plain});r.select('scene-deck');r.select('resume');
  const {core:c,xr}=r;
  assert(xr.escape.launch(xr,0));
  c.step(8);
  c.m._oc_abandoned_hit13(1);c.read();
  const from=cell13(c);
  c.step(1);
  const to=cell13(c);
  const d=to.local.map((x,i)=>x-from.local[i]);
  c.m._oc_cell_blocked13(.25,...d);
  const v=cell13(c);
  assert.equal(v.cause,3);
  for(let i=0;i<3;i++)assert(Math.abs(v.local[i]-from.local[i]-.25*d[i])<1e-6);
  assert(Math.abs(5000-Math.hypot(v.local[0],v.local[2])-v.height)<1e-6);
 }
});
