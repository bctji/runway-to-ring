// Tests check volume registration without drawing a single object or choosing a camera.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { makeAirspace } from '../src/airspace.js';
import { RingCruise } from '../src/ring-cruise.js';
import { CityGuard } from '../src/city-guard.js';
import { BUILDINGS } from '../src/city-plan.js';
import { DISTRICTS, CIRCUIT, delta, districtAt, sectorAt } from '../src/districts.js';
import { treesIn,CELLS,STRIDE } from '../src/ring-wood.js';
import { SCENE, handsFor } from '../src/scenes-cards.js';
import { SAS, DT } from '../src/core.js';
import { built, start, vessel } from './city-guard-flight.mjs';
const ring=(s,c,h)=>[(5000-h)*Math.sin(s/5000),c,(5000-h)*Math.cos(s/5000)];
const axis={s:{qw:1,qx:0,qy:0,qz:0,ringRefE:1,ringRefN:0,ringRefU:0,ringAxE:0,ringAxN:1,ringAxU:0,gear:0}};
test('the 8 stops wrap at spoke zero and 237 building lots keep distinct IDs and reserved bounds',()=>{
  assert.equal(new Set(BUILDINGS.map(b=>b.id)).size,237);
  for(const d of DISTRICTS){
    assert.equal(districtAt(d.s+CIRCUIT),d);
    assert.equal(districtAt(d.s-CIRCUIT),d);
    assert(BUILDINGS.some(b=>b.zone===d.id));
  }
  for(const [i,a] of BUILDINGS.entries()){
    assert(Math.abs(a.c)-a.w/2>=86&&Math.abs(a.c)+a.w/2<=400);
    for(const b of BUILDINGS.slice(i+1)){
      assert(Math.abs(delta(a.s,b.s))>(a.l+b.l)/2||Math.abs(a.c-b.c)>(a.w+b.w)/2,a.id+' vs '+b.id);
    }
  }
});
test('cross the zero seam at speed, and sweep a wing through a thin surface with no centre-line hit',()=>{
 for(const plain of [false,true]){
   const obstacle={id:'corner',zone:'test',s:0,c:8,h:45,bottom:0,w:.08,l:.1,proxy:true};
   const world=makeAirspace({sites:[obstacle],landscape:false,plain});
   const a=ring(CIRCUIT-40,0,22), b=ring(40,0,22);
   assert.equal(world.sweep(a,b,0),null);
   assert.equal(world.contact(axis,a,null),null);
   assert.equal(world.contact(axis,b,a).id,'corner');
   assert.equal(world.contact(axis,b,null),null);
 }
});
test('native and fallback check an actual offscreen tree trunk and crown and keep an overflight clear', t=>{
 const k=155,tree=treesIn(k).data;
 let j=0;while(j<tree.length&&tree[j+3]<7)j+=STRIDE;
 assert(j<tree.length);
 const [s,c,h,top]=tree.subarray(j,j+4);
 for(const plain of [false,true]){
   const w=makeAirspace({plain});
   assert.equal(w.trees,0);
   const p=ring(s,c,h+top*.65),before=ring(s-60,c,h+top*.65), high=ring(s,c,80);
   assert.equal(w.contact(axis,before,null)?.object==='tower',false);
   assert.equal(w.contact(axis,p,before)?.object,'tree');
   assert.equal(w.contact(axis,high,null),null);
   assert(w.loaded.size<CELLS/2);
   const n=w.trees;
   assert(w.contact(axis,ring(s,c,h+1),null));
   assert.equal(w.trees,n);
   t.diagnostic('tree '+[s,c,h,top].join('/')+' · '+w.loaded.size+' of '+CELLS+' cells');
 }
});
test('a curved drift with no nose alignment detects a tree without using the draw list',()=>{
  const k=155,D=treesIn(k).data;let i=0;
  while(i<D.length&&D[i+3]<7)i+=STRIDE;
  const [s,c,h,top]=D.subarray(i,i+4);
  const w=makeAirspace({sites:[{s,c,w:8,l:8,h:h+top,bottom:h,tree:true,id:'pine',zone:'test'}],landscape:false});
  const d={sectorS:s-5000*Math.PI/6,c:c-58,height:h+top*.7,along:0,across:17,vertical:0,heading:180};
  assert.equal(w.threat(d,{},{},true,{s:{t:10}})?.b.id,'pine');
  assert.equal(w.threat({...d,across:-17},{},{},true,{s:{t:20}}),null);
});
test('the application city index is active throughout a full sightseeing flight and the actual crew approach', {skip:!existsSync(built)},async t=>{
 const c=await vessel(),city=new CityGuard(),w=city.world=makeAirspace();
 const seconds=Math.max(265,Number(process.env.CITY_HOURS||0)*3600);
 start(c,SCENE.floor);
 const pilot=new RingCruise();
 for(let i=0;i<seconds/DT;i++){
   pilot.step(c);
   if(city.observe(c)||c.s.crashed||c.guard.saves)assert.fail(JSON.stringify([city.hit,c.s.crashed,c.guard.saves]));
 }
 assert.equal(w.loaded.size,CELLS);
 assert(w.trees>80000&&w.forms>1500);
 assert(pilot.turns>1);
 t.diagnostic(JSON.stringify({seconds,turns:pilot.turns,registeredTrees:w.trees,otherForms:w.forms,hullReserve:city.closest,fuel:c.s.prop,saves:c.guard.saves}));
 for(const wind of [0,1,2,3]){
   start(c,SCENE.approach,wind);
   city.reset();
   const h=handsFor(c.s,c.deck,SAS);
   for(let i=0;i<5000&&!c.deck.onDeck&&!c.s.crashed&&!city.hit;i+=5)city.step(c,h,5);
   assert(c.deck.onDeck&&!city.hit&&!c.s.crashed&&!city.takes&&!c.guard.saves,JSON.stringify([city.hit,wind,c.deck.onDeck]));
   assert.equal(c.autoland.pad,1);
   t.diagnostic(JSON.stringify({wind,closest:city.closest,station:sectorAt(c.deck)}));
 }
});
