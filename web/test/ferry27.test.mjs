// Full 17C starts on the shipped flight, traffic and collision engines.
// Tests may obstruct an admission, but never set an aircraft coordinate.
import test from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {dirname,resolve} from 'node:path';
import {vessel} from './city-guard-flight.mjs';
import {AUTO,DT,START,RING} from '../src/core.js';
import {DECK_S} from '../src/ring-land.js';
import {mountSurface17} from '../src/surface17.js';
import {Traffic15} from '../src/traffic15.js';
import {Freight18,freightRails18} from '../src/freight18.js';
import {lineBoxes26} from '../src/line26-plan.js';
import {CityGuard} from '../src/city-guard.js';
import {DfwGuard} from '../src/dfw-guard.js';
import {makeAirspace} from '../src/airspace.js';
import {Standing} from '../src/earth-standing.js';
import {noiseBlocks} from '../src/earth-noise.js';
import {Dispatch27} from '../src/dispatch27.js';
import {Ferry27,FERRY27} from '../src/ferry27.js';
import {supported27} from '../src/clear27.js';
import {pose27,track27} from '../src/beacon27-geometry.js';
import {BeaconSound27} from '../src/beacon27-sound.js';
import {frame24} from '../src/district24-horizon.js';
import {PLACE} from '../src/walk-core.js';
import {WIND_SEED} from '../src/ring-air.js';

const wasm=resolve(process.env.ORBIT_CORE??fileURLToPath(new URL('../generated/orbit_core.js',import.meta.url)));
const js=resolve(dirname(wasm),'orbit_core_plain.js');
let standing;
async function flight(route,plain=false){
  const core=await vessel(plain?js:wasm);
  if(plain)core.note='plain JS';
  const d=mountSurface17(core);
  const city=new CityGuard(),traffic=city.traffic15=new Traffic15(true);
  const ctx={core,traffic15:traffic,cityGuard:city,input:{hands:{}}};
  city.world=makeAirspace({plain,traffic:traffic.stationTracks,rails18:[...lineBoxes26,...freightRails18()]});
  if(!standing){
    standing=new Standing({},[START.lat,START.lon]);
    standing.set(noiseBlocks(64),1,2600);
  }
  city.dfw=new DfwGuard(standing,{plain,traffic:traffic.airportTracks});
  d.freight=new Freight18(ctx,{d});
  core.reset();
  core.m._oc_world(1);
  core.m._oc_guard(1);
  core.m._oc_hands(0);
  core.m._oc_ring_wind(WIND_SEED,1);
  core.read();
  assert.ok(core.equip(1));
  const job=new Dispatch27(ctx,route,'01-return27');
  return {job,core,city,traffic,tower:job.tower,pilot:job.pilot};
}
const visitor=()=>({s:DECK_S,c:0,h:0,vs:0,vc:0,vh:0});
const near=(a,b,d=1e-6)=>assert.ok(Math.abs(a-b)<d,a+' expected '+b);
// Independent sample in the turning frame. These are distances outside a
// 22 m enclosing sphere. The native swept body test remains authoritative.
function structure(d){
  const {floor:R,spokes,spoke,yoke,hub,roof,width,rim,hull}=RING;
  const step=2*Math.PI/spokes,t=(d.sectorS+DECK_S)/R;
  const u=t-step*Math.round(t/step),radius=R-d.height;
  const x=radius*Math.cos(u),z=Math.abs(radius*Math.sin(u)),y=Math.abs(d.c);
  const gap=(v,lo,hi)=>Math.max(lo-v,0,v-hi);
  return Math.min(
    Math.hypot(gap(y,width/2-30,width/2),gap(radius,rim,hull)),
    Math.hypot(gap(y,0,spoke/2),gap(x,hub,roof),gap(z,0,spoke/2)),
    Math.hypot(gap(y,0,width/2),gap(x,yoke.r0,yoke.r1),gap(z,0,yoke.half))
  )-22;
}
const tick=(pilot,kind)=>{
  const all=pilot.events.filter(e=>e.kind===kind);
  assert.equal(all.length,1,kind+' must be observed exactly once');
  return all[0].tick;
};

async function mission(route,plain,t){
  const {job,core,city,tower,pilot}=await flight(route,plain);
  const {s,deck,guard,depot17}=core;
  const fuel=s.prop,stock=depot17.stock;
  assert.equal(s.phase,0);
  assert.ok(s.onGround&&s.auto===AUTO.crew&&s.gear);
  assert.equal(fuel,30000);
  const initial=core.hash();
  assert.equal(pilot.step({}),false);
  assert.equal(job.step(),false);
  assert.equal(core.hash(),initial);
  assert.equal(job.call(),true);
  assert.equal(job.call(),false);
  const view={ear:{x:3.86,y:72.104,z:-8.43},frame:frame24('riviera')};
  const sonic=route==='sonic',audio=sonic?new BeaconSound27(job.ctx):null;
  const ear=view.frame.ring(view.ear),right=view.frame.vector({x:1,y:0,z:0}),hits=[];
  let shell=Infinity,low=Infinity,staticGap=Infinity;
  const positions=[];
  let previous=fuel,peak=0,nearest=null,firstAir,propulsive=0;
  let firstLoad,firstIdle,stopped=0,passState;
  for(let n=1;n<=110000&&job.authority;n++){
    assert.equal(job.step(),true,job.issue);
    assert.equal(job.tick,n);
    assert.equal(core.systems.tick,n);
    assert.equal(tower.tick,n);
    assert.equal(s.t,n*DT);
    assert.ok(s.prop<=previous+1e-8&&s.prop>0);
    assert.ok(s.gear===0||s.gear===1);
    previous=s.prop;
    assert.equal(guard.on,1);
    assert.equal(s.crashed,0);
    if(n%2000===0)positions.push([n,core.hash(),s.siteE,s.siteN,s.siteU,s.prop]);
    if(s.ringRange<8500){
      shell=Math.min(shell,structure(deck));
      staticGap=Math.min(staticGap,city.clearance);
      if(pilot.mode==='wing'||pilot.mode==='capture')low=Math.min(low,deck.height-22);
    }
    if(deck.onDeck){
      if(core.ground17.wheels.every(w=>w.load>500))firstLoad??=n;
      if(s.throttle===0)firstIdle??=n;
      stopped=supported27(core)?stopped+1:0;
      if(stopped<150)assert.ok(!job.parked);
    }
    if(s.ringRange<6500&&deck.height<600&&Math.abs(deck.c)<500){
      const p=pose27(core);
      if(p.inAir){
        firstAir??=n;
        peak=Math.max(peak,p.mach);
        if(s.throttle>.02)propulsive++;
      }else assert.equal(p.mach,null);
      if(sonic&&s.t>1690&&s.t<1840){
        audio.append(p,s.t);
        if(n%4===0)for(const h of audio.listen({at:s.t,ear,right,inside:false,paused:false}).hits){
          if(h.kind==='nose'||h.kind==='tail')hits.push([h.kind,h.arrival,h.level]);
        }
      }
      if(Math.abs(deck.sectorS+DECK_S-7516)<700&&(!sonic||pilot.mode==='wing'&&!pilot.events.some(e=>e.kind==='circuit'))){
        const sight=track27(p,view);
        if(!nearest||sight.range<nearest.range){
          nearest=sight;
          passState={tick:n,air:p.inAir,throttle:p.throttle,across:deck.c,height:deck.height};
        }
      }
    }
  }
  assert.ok(job.parked&&job.supports(),job.issue||pilot.phase);
  assert.ok(pilot.parked&&pilot.done&&!pilot.fail);
  assert.equal(guard.saves,0);
  assert.equal(city.takes,0);
  assert.equal(city.hit,null);
  assert.equal(tower.arrival,'parked');
  assert.equal(tower.stable,150);
  assert.equal(stopped,150);
  assert.equal(depot17.pumped,0);
  assert.equal(depot17.stock,stock);
  assert.ok(s.prop>3000&&s.prop<3800);
  assert.equal(deck.tdPad,1);
  assert.equal(deck.tdVerdict,1);
  assert.ok(deck.tdSink>0&&deck.tdSink<.5);
  assert.ok(deck.tdOff<.5);
  assert.equal(core.m._oc_walk_refusal(PLACE.craft),0);
  assert.deepEqual([pilot.hands.throttle,pilot.hands.gear,pilot.hands.brake],[0,true,1]);
  const contact=tick(pilot,'contact'),loaded=tick(pilot,'loaded');
  const idle=tick(pilot,'shutdown'),park=tick(pilot,'parked');
  assert.equal(contact,Math.round(deck.tdT/DT));
  assert.equal(loaded,firstLoad);
  assert.equal(idle,firstIdle);
  assert.ok(contact<loaded&&loaded<idle&&idle+149===park);
  assert.equal(tower.events.find(e=>e.type==='pad-occupied').tick,contact);
  for(const k of ['launch','roll','rotate','airborne','climb','ascent','insertion','orbit',
      'transfer','turn','pass','final','convert','descend'])assert.ok(tick(pilot,k)<contact);
  assert.ok(peak>0&&propulsive>100);
  assert.ok(shell>0&&staticGap>0);
  assert.equal(core.systems.maxDamage,0);
  assert.ok(nearest.visible);
  near(nearest.t,FERRY27[route].pass,.3);
  near(deck.tdT,FERRY27[route].touch,.4);
  if(sonic){
    assert.ok(peak>1.1&&peak<1.15&&low>10);
    assert.ok(firstAir<passState.tick&&passState.air);
    near(nearest.range,291.17,1);
    near(nearest.bearing,270.3,1);
    near(nearest.elevation,19.8,1);
    near(nearest.delay,.856,.01);
    assert.ok(tick(pilot,'wing')<tick(pilot,'pass'));
    assert.ok(tick(pilot,'circuit')<tick(pilot,'capture'));
    assert.ok(pilot.circuit.distance>2*Math.PI*RING.floor);
    assert.equal(hits.length,6);
    for(let k=0;k<3;k++){
      const nose=hits[2*k],tail=hits[2*k+1];
      assert.equal(nose[0],'nose');assert.equal(tail[0],'tail');
      near(nose[1],[1730.965,1813.149,1821.559][k],.3);
      near(tail[1]-nose[1],.38);
      assert.ok(nose[2]>tail[2]&&tail[2]>0);
      if(k)assert.ok(nose[2]<hits[0][2]);
    }
    audio.dispose();
  }else if(route==='scenic'){
    assert.ok(peak<1);
    assert.ok(firstAir<passState.tick&&passState.air&&passState.throttle>.02);
    near(nearest.range,132.31,1);
    near(nearest.bearing,272,1);
    near(nearest.elevation,44.6,1);
    near(nearest.delay,.389,.01);
  }else{
    assert.ok(peak<1);
    assert.ok(firstAir>passState.tick&&!passState.air);
    near(nearest.range,416.9,1);
    assert.equal(nearest.delay,null);
  }
  const receipt={park,contact,loaded,idle,hash:core.hash(),kg:s.prop,passState};
  t.diagnostic(JSON.stringify({...receipt,peak,firstAir,range:nearest.range,delay:nearest.delay,
    shell,staticGap,wingClearance:low,hits}));
  positions.push([park,core.hash(),s.siteE,s.siteN,s.siteU,s.prop]);
  assert.equal(job.step(),false);
  assert.equal(pilot.step({runway:true,arrival:true,final:true}),false);
  assert.equal(core.hash(),receipt.hash);
  // The existing hull is still flyable. A new mission cannot claim it.
  assert.equal(new Ferry27(core,city).fail,'state');
  assert.equal(core.hash(),receipt.hash);
  job.dispose();
  core.auto(AUTO.takeoff);
  core.step(250);
  assert.ok(s.prop<receipt.kg&&deck.height>10&&!deck.onDeck&&!s.crashed);
  return {receipt,positions,hits};
}

test('DFW to Riviera and Pad 2, live controls agree on both portable engines',async t=>{
  const first=await mission('scenic',false,t);
  const second=await mission('scenic',true,t);
  assert.deepEqual(second,first);
});
test('standard Pad 2 arrival is an independent control flight',async t=>{
  const first=await mission('direct',false,t);
  const second=await mission('direct',true,t);
  assert.deepEqual(second,first);
});
test('supersonic crossing, pressure pairs and a full braking circuit on both engines',async t=>{
  const first=await mission('sonic',false,t);
  const second=await mission('sonic',true,t);
  assert.deepEqual(second,first);
});

test('unapproved dispatch, an off-clock step and a disabled guard earn no flight credit',async()=>{
  const {core,job,traffic}=await flight('direct');
  traffic.enabled=false;
  assert.equal(job.call(),false);
  assert.equal(core.s.t,0);
  traffic.enabled=true;
  assert.ok(job.call());
  core.step(1);
  assert.equal(job.step(),false);
  assert.equal(job.issue,'clock');
  assert.equal(core.s.t,DT);
  const b=await flight('scenic');
  assert.ok(b.job.call());
  b.core.m._oc_guard(0);b.core.read();
  assert.equal(b.job.step(),false);
  assert.equal(b.job.issue,'guard');
  assert.equal(b.core.s.t,0);
});

test('missed outer slot gets a real hub hold and a later authorized arrival',async t=>{
  const {job,pilot,tower,core,traffic}=await flight('scenic');
  assert.ok(job.call());
  let denied=0;
  while(job.authority&&job.tick<115000){
    if(!denied&&pilot.needsFinal){
      denied=job.tick;
      traffic.walker16=visitor();
    }
    if(denied&&job.tick===denied+1){
      assert.equal(tower.arrival,'hold');
      assert.equal(core.s.auto,AUTO.approach);
      assert.equal(pilot.phase,'hold');
      assert.equal(tower.occupied,true);
      traffic.walker16=null;
    }
    job.step();
  }
  assert.ok(job.parked);
  assert.equal(tick(pilot,'hold'),denied);
  const admitted=tower.events.find(e=>e.type==='final').tick;
  assert.ok(admitted>denied+1000&&admitted<tick(pilot,'contact'));
  t.diagnostic(JSON.stringify({denied,admitted,parked:job.tick,prop:core.s.prop}));
});

test('loss on final flies a powered wave-off without occupying or releasing the pad',async()=>{
  const {job,pilot,tower,core,traffic}=await flight('direct');
  assert.ok(job.call());
  while(job.authority&&job.tick<87000){
    if(job.tick===82299)traffic.walker16=visitor();
    job.step();
  }
  assert.ok(job.failed);
  assert.equal(tower.arrival,'lost');
  assert.equal(tower.protected,true);
  assert.equal(job.issue,'clearance');
  assert.equal(tick(pilot,'divert'),82300);
  assert.ok(!core.deck.onDeck&&!core.deck.tdVerdict&&!job.parked&&!core.s.crashed);
  near(core.deck.height,60,.2);
  assert.ok(core.s.throttle>.1&&core.s.prop>1500);
});

test('loss during the fast circuit closes power and stops the flight short of landing',async t=>{
  const {job,pilot,tower,core,traffic}=await flight('sonic');
  assert.ok(job.call());
  while(job.authority&&job.tick<99000){
    if(job.tick===89999)traffic.walker16=visitor();
    job.step();
    if(job.tick>90000&&pilot.mode==='wing')assert.equal(pilot.hands.throttle,0);
  }
  assert.equal(tick(pilot,'divert'),90000);
  assert.ok(job.failed&&!job.parked&&tower.protected);
  assert.equal(job.issue,'clearance');
  assert.equal(tower.arrival,'lost');
  assert.ok(!core.deck.onDeck&&!core.deck.tdVerdict&&!core.s.crashed);
  assert.ok(core.deck.height>45);
  assert.ok(Math.hypot(core.deck.along,core.deck.across,core.deck.vertical)<.25);
  t.diagnostic(JSON.stringify({tick:job.tick,h:core.deck.height,s:core.deck.sectorS,prop:core.s.prop}));
});

test('loss just after contact retains the supported aircraft and denies boarding',async()=>{
  const {job,pilot,tower,core,traffic}=await flight('direct');
  assert.ok(job.call());
  while(job.authority&&job.tick<86000){
    if(pilot.contact)traffic.enabled=false;
    job.step();
  }
  assert.ok(pilot.contact&&pilot.loaded&&pilot.shutdown);
  assert.ok(job.failed&&!job.parked&&!job.supports());
  assert.ok(tower.occupied&&tower.protected);
  assert.equal(tower.arrival,'lost');
  assert.equal(core.s.throttle,0);
  assert.ok(supported27(core));
  assert.equal(core.deck.pad,1);
});
