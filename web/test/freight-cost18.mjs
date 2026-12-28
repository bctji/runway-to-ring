// Opt in with node web/test/freight-cost18.mjs after the usual Web build.
// Uses the existing flight module. No renderer, rebuild or benchmark threshold. MIT.
import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
import {basename} from 'node:path';
import {built,start,vessel} from './city-guard-flight.mjs';
import {DT} from '../src/core.js';
import {Freight18} from '../src/freight18.js';
import {Traffic15} from '../src/traffic15.js';
import {STANDS18} from '../src/booster18.js';
import {AIR_TOP_M,WIND_SEED} from '../src/ring-air.js';
import {mountSurface17,START17} from '../src/surface17.js';

const core=await vessel(),strength=3,windowTicks=800;
const round=n=>Number(n.toFixed(3));
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-5,a+' vs '+b);
function stats(times){
  assert.ok(times.length);
  const sorted=times.slice().sort((a,b)=>a-b),n=times.length;
  return {ticks:n,mean:round(times.reduce((a,b)=>a+b,0)/n),
    median:round(sorted[Math.ceil(.5*n)-1]),p95:round(sorted[Math.ceil(.95*n)-1])};
}

// Observe the density actually used for this interval. The height at its END
// can be on the opposite side of the ceiling for one tick in each direction.
function observe(bands,q,h){
  const rho=q.airDensity;
  assert.ok(Number.isFinite(rho)&&rho>=0);
  assert.equal(rho===0,h>=AIR_TOP_M);
  const band=!rho?'vacuum':rho<.2?'thin':rho<.9?'middle':'dense';
  if(bands.at(-1)?.band!==band)bands.push({band,heightM:round(h),rhoKgM3:Number(rho.toPrecision(6))});
}

function run(count){
  core.reset();start(core,8,strength);
  const depot=mountSurface17(core),traffic15=new Traffic15(true);
  const f=depot.freight=new Freight18({core,traffic15},{d:depot});
  const epoch=core.s.t,playerProp=core.s.prop;
  for(const kind of ['tanker','cargo'].slice(0,count))assert.ok(f.offer(kind,epoch));
  const q=f.actor('tanker'),descent=[],ascent=[],first=[],down=[],up=[],transfer=[];
  // Time only the callback the real Core.step invokes after each accepted tick.
  // The Wasm pilot and Depot17.after run outside this interval. Station traffic
  // is uncached at entry when active. Idle Freight18 returns before sampling it.
  const step=f.step.bind(f);
  let us,calls=0;
  f.step=c=>{
    const begin=performance.now();
    step(c);
    us=1000*(performance.now()-begin);
    calls++;
  };
  // Stop on the FIRST exit, before a repeat manifest changes the workload.
  for(let i=0;i<(count?10000:windowTicks)&&!f.fleet.handoffs.length;i++){
    const h=q?.h;
    core.step(1);
    assert.equal(calls,i+1);
    assert.equal(f.actors.length,count);
    if(i<windowTicks)first.push(us);
    if(!count)continue;
    const inbound=f.actors.every(a=>a.visible&&!a.contact&&!a.departure);
    if(i<windowTicks)assert.ok(inbound);
    if(inbound)down.push(us);
    if(f.actors.every(a=>a.phase==='climb'))up.push(us);
    if(f.actors.every(a=>a.phase==='transfer'))transfer.push(us);
    if(!q.departure&&!q.contact)observe(descent,q,h);
    if(q.phase==='climb')observe(ascent,q,h);
  }
  close(core.s.t-epoch,calls*DT);
  assert.ok(!core.s.crashed&&core.deck.onDeck);
  close(core.s.prop,playerProp);
  const result={boosters:count,firstWindow:stats(first)};
  close(depot.stock,START17+(count?STANDS18.tanker.payload:0));
  close(depot.cargo,count===2?STANDS18.cargo.payload:0);
  if(!count)return result;
  assert.equal(f.fleet.handoffs.length,1);
  assert.deepEqual(descent.map(x=>x.band),['vacuum','thin','middle','dense']);
  assert.deepEqual(ascent.map(x=>x.band),['dense','middle','thin','vacuum']);
  const exit=f.fleet.handoffs[0],a=f.actor(exit.kind),d=a.departure;
  assert.ok(d.initialContact.locked&&d.initialContact.sink<1&&!a.damage&&a.starts===2);
  assert.ok(d.liftTime>=d.earliestTick*DT&&d.cutTime>d.liftTime&&exit.time>d.cutTime);
  assert.ok(exit.ascentFuel>0&&exit.prop>0&&exit.clearance>0&&!a.thrust&&!a.visible);
  close(exit.prop+exit.burned,STANDS18[a.kind].prop);
  close(exit.ascentFuel,d.initialProp-exit.prop);
  close(a.prop,d.cutProp);
  close(exit.delivered,STANDS18[a.kind].payload);
  close(depot.reservations.get(a.kind+'/'+a.manifest),exit.delivered);
  return {...result,allInbound:stats(down),allTransferring:stats(transfer),allClimbing:stats(up),
    receivedKg:{propellant:round(depot.received),cargo:round(depot.cargo)},
    tankerAir:{descent,ascent},firstExit:{kind:a.kind,elapsedS:round(exit.time-epoch),
      sinkMps:round(d.initialContact.sink),deliveredKg:exit.delivered,ascentFuelKg:round(exit.ascentFuel),
      remainingKg:round(exit.prop),clearanceM:round(exit.clearance)}};
}

run(2); // Discard a complete two-craft warmup including both engine starts.
console.log(JSON.stringify({
  node:process.version,platform:process.platform,core:basename(built),tickHz:1/DT,
  wind:{seed:WIND_SEED,strength},windowTicks,
  densityBands:'First observation in each band in kg/m³. Vacuum = 0, thin below 0.2, middle below 0.9, dense from 0.9.',
  units:'Wall microseconds per Freight18.step call, including timer overhead. First window starts at dispatch or idle Pad 2.',
  includes:'Live booster simulation, station guests when active, clearance checks, Ring air and wind, depot receipts.',
  excludes:'Pilot tick, general surface update, external collision queries, recorder, walker, UI, audio, graphics and XR. No headset estimate.',
  cases:[0,1,2].map(run)
},null,2));
