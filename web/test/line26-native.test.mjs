import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {resolve,dirname} from 'node:path';
import {DT,SAS} from '../src/core.js';
import {WalkCore,PLACE} from '../src/walk-core.js';
import {OpenSolids} from '../src/ground-solid.js';
import {withVisit,visit} from '../src/visit-walk.js';
import {withDeck,LandTeller} from '../src/walk-land.js';
import {GUIDE26,STOPS26,withLine26,stopAt26,lineBoxes26} from '../src/line26-plan.js';
import {Line26} from '../src/line26.js';
import {StationTraffic15} from '../src/station-traffic15.js';
import {RingLine} from '../src/transit-run.js';
import {RingCruise} from '../src/ring-cruise.js';
import {makeAirspace} from '../src/airspace.js';
import {CityGuard} from '../src/city-guard.js';
import {handsFor,SCENE} from '../src/scenes-cards.js';
import {vessel,start as sceneStart} from './city-guard-flight.mjs';

const {homestead:H,gateway:G,riviera:V}=STOPS26;
const near=(x,y,tol=1e-7)=>assert.ok(Math.abs(x-y)<tol,x+' versus '+y);
const corePath=resolve(process.env.ORBIT_CORE??fileURLToPath(new URL('../generated/orbit_core.js',import.meta.url)));
async function host(plain=false){
  const path=plain?resolve(dirname(corePath),'orbit_core_plain.js'):corePath;
  const core=await vessel(path);
  sceneStart(core,SCENE.deck);core.step(3600);
  assert.ok(core.deck.onDeck&&core.deck.pad===1);
  const wc=new WalkCore(core.m);
  wc.reset(PLACE.craft);
  const o=wc.o,ground=new OpenSolids(),plan=withLine26(withVisit(withDeck(ground)));
  const land=new LandTeller(wc,plan),station=new StationTraffic15();
  const ctx26={core,traffic15:{ships:[]},walk:{ringLine:new RingLine()}};
  const v={on:true,core:wc,land,ctx26,look:{heading:o.heading,pitch:-.07},warp:1};
  const line=new Line26();
  const start=core.s.t,ship=[o.craftS,o.craftC,o.craftTurn];
  function advance(n,manual={}){
    const c={fwd:0,right:0,...v.look,...manual};
    line.controls(v,c);visit.controls(wc,land,c);wc.controls(c);
    land.round(o.s,o.c);
    visit.step(wc,land,n);
    core.step(n);
    ctx26.traffic15.ships=station.sample(core.s.t,core.deck,core.s);
    const answer=line.step(v,n);
    near(core.s.t-start,o.t,1e-6);
    assert.ok(core.deck.onDeck&&core.deck.pad===1);
    assert.deepEqual([o.craftS,o.craftC,o.craftTurn],ship);
    assert.equal(o.aboard,0);assert.equal(o.wading,0);assert.equal(land.left,0);
    return answer;
  }
  function place(s,c){
    land.round(s,c,Infinity);
    assert.ok(wc.put(s,c));
  }
  return {o,v,land,line,core,wc,ctx26,advance,place};
}

test('walk on and off all six routes with a single station clock and real native walking contacts',async t=>{
  const {o,v,line,core,wc,advance,place}=await host();
  const tour=[H,G,V,H,V,G,H];
  // Only the first place is a fixture. Walk out to the approach after
  // each arrival, reverse, then walk all the way back into the next car.
  place(H.s+.58,H.approach.c);
  for(const [i,a] of tour.slice(0,-1).entries()){
    const b=tour[i+1];
    assert.equal(line.canBoard(v),false);
    v.look.heading=-a.face*Math.PI/2;
    for(let j=0;j<100&&!line.canBoard(v);j++)advance(5,{fwd:1});
    assert.equal(stopAt26(o),a);near(o.h,GUIDE26.platform);
    assert.ok(o.speed>1);
    const start={...o},dt=core.s.t;
    const before=[o.eyeX,o.eyeY,o.eyeZ];
    assert.ok(line.start(v,b.id).ok);
    const eyes=line.view(v,o,1);
    near(Math.hypot(eyes.eyeX-before[0],eyes.eyeY-before[1],eyes.eyeZ-before[2]),0);
    const m=line.trip;
    const cadence=i%2?[1,4,1,2,5]:[17,5,33,11,24];
    let exit;
    for(let k=0;k<5000&&line.active;k++){
      // Free look throughout. Stale locomotion, use and jump are masked.
      v.look.heading+=.0007;
      let n=Math.min(cadence[k%cadence.length],m.ticks-m.tick);
      if(m.tick<m.dockTick)n=Math.min(n,m.dockTick-m.tick);
      if(!n)assert.fail('unexpected stop with pending trip');
      exit=advance(n,{fwd:1,right:-.4,use:true,jump:true,run:true});
      assert.ok(!m.held);
      const view=line.view(v,o,.37);
      assert.ok(Math.abs(view.eyeY-view.c)<1e-7);
      assert.equal(view.jumps,0);
      if(m.tick<m.dockTick){near(o.s,start.s);near(o.c,start.c);}
      if(m.tick===m.dockTick){
        near(o.s,b.s+start.s-a.s);near(o.c,b.c+start.c-a.c);
        near(view.eyeY,o.eyeY);near(view.eyeX,o.eyeX,.001);near(view.eyeZ,o.eyeZ,.001);
      }
    }
    assert.equal(exit?.ok,true);
    assert.equal(line.active,false);
    assert.equal(stopAt26(o),b);
    near(core.s.t-dt,m.ticks*DT,1e-6);
    near(o.c-b.c,start.c-a.c);near(o.s-b.s,start.s-a.s);
    near(o.h,GUIDE26.platform);near(o.speed,0);assert.equal(o.ground,1);
    assert.equal(wc.o.use,0);
    v.look.heading=b.face*Math.PI/2;
    for(let j=0;j<100&&(o.c-b.c)*b.face<7;j++)advance(5,{fwd:1});
    advance(48);
    assert.ok((o.c-b.c)*b.face>7);near(o.h,0);assert.equal(line.canBoard(v),false);
    t.diagnostic(a.id+' → '+b.id+' · '+m.ticks+' accepted steps');
  }
});

test('plain factory holds at a freshly obstructed destination without returning to origin or advancing twice',async()=>{
  const {v,line,o,advance,place,land}=await host(true);
  place(G.s,G.c);
  assert.ok(line.start(v,H.id).ok);
  const m=line.trip;
  advance(m.dockTick-1);
  const solids=land.plan.solids;
  land.plan.solids=(x,y)=>solids(x,y).concat({s:H.s,c:H.threshold.c,r:.7,h1:2});
  const denied=advance(1);
  assert.equal(denied.ok,false);assert.equal(m.held,true);assert.equal(line.pose.open,0);
  near(o.s,G.s);near(o.c,G.c);
  const p=line.view(v,o,.4);
  near(p.s,H.s);near(p.c,H.c);near(p.h,GUIDE26.platform);
  for(let j=0;j<25;j++){
    line.step(v,50);
    assert.equal(m.tick,m.dockTick);
    assert.equal(line.pose.open,0);
  }
  land.plan.solids=solids;
  assert.ok(advance(m.ticks-m.dockTick).ok);
  assert.equal(line.active,false);near(o.s,H.s);near(o.c,H.c);
});

test('the cabin jamb and rear glass stop the native walker outside the marked aperture',async()=>{
  const {o,v,line,place,advance}=await host();
  for(const b of [H,G,V]){
    place(b.s+1.87,b.c+b.face*4.32);
    v.look.heading=-b.face*Math.PI/2;
    advance(137,{fwd:1,run:true});
    assert.ok(b.face*(o.c-b.c)>2.25);assert.equal(line.canBoard(v),false);
    place(b.s,b.c);
    advance(137,{fwd:1,run:true});
    assert.ok(-b.face*(o.c-b.c)<1.65);
    assert.ok(-b.face*(o.c-b.c)>1.4);
  }
});

test('the aircraft still completes its Pad 2 approach and sightseeing lap with all guideway volumes loaded',async t=>{
  const core=await vessel(corePath);
  for(const scenario of [SCENE.approach,SCENE.floor]){
    sceneStart(core,scenario);
    const guard=new CityGuard(),cruise=scenario===SCENE.floor?new RingCruise():null;
    guard.world=makeAirspace({rails18:lineBoxes26});
    const hands=handsFor(core.s,core.deck,SAS);
    for(let i=0;i<14000&&!core.deck.onDeck&&!cruise?.laps;i++){
      if(cruise){cruise.step(core);guard.observe(core);}
      else guard.step(core,hands,1);
      assert.equal(guard.hit,null);
      assert.equal(core.s.crashed,0);
    }
    assert.equal(core.guard.saves,0);
    assert.equal(guard.takes,0);
    if(cruise)assert.equal(cruise.laps,1);
    else assert.ok(core.deck.onDeck&&core.deck.tdPad===1);
    t.diagnostic((cruise?'Cruise':'Approach')+' · '+guard.world.forms+' forms, no guard intervention');
  }
});
