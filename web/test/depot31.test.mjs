// Accepted engine fuel and paid stock must agree between world snapshots.
// Fixtures use the real 50 Hz vehicle and the ordinary collision controllers.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {built,start} from './city-guard-flight.mjs';
import {ready} from '../../tools/launch07.mjs';
import {SCENE,handsFor} from '../src/scenes-cards.js';
import {SAS} from '../src/core.js';
import {FlightStore08} from '../src/flight-store08.js';
import {Archive31,attach31} from '../src/history31.js';
import {Traffic15} from '../src/traffic15.js';
import {CityGuard} from '../src/city-guard.js';
import {Tower27} from '../src/clear27.js';
import {world31,releaseWorld31,state31,applyWorld31,sampleWorld31} from '../src/world31.js';
import {mountSurface17} from '../src/surface17.js';
import {rebuild31,Take31,trial31} from '../src/lab31.js';
import {restoreDepot31} from '../src/depot31.js';

const work={cancel:()=>false,progress:()=>{}};
const account=d=>({stock:d.stock,received:d.received,pumped:d.pumped,cargo:d.cargo,
  flow:d.flow,open:d.open,receipt:structuredClone(d.receipt),reservations:new Map(d.reservations)});
const policy=b=>{
  const {previous,accel,low,lastPitch}=b.world.history31(),d=b.dfw;
  return structuredClone({previous,accel,low,lastPitch,active:b.active,takes:b.takes,centred:b.centred,
    braking:d.braking,rotation:d.rotation,departure:d.departure,until:d.until})
};
async function recording(name){
  const {core:c,city}=await ready();
  mountSurface17(c);attach31(c);
  c.reset();start(c,SCENE[name]);c.enableSurface17();city.reset();
  if(name==='runway')c.auto(0);
  const h=handsFor(c.s,c.deck,SAS);
  if(name==='runway')Object.assign(h,{pitch:1,throttle:1,brake:0});
  if(name==='floor')Object.assign(h,{pitch:.61,roll:.08});
  const s={core:c,cityGuard:city,traffic15:city.traffic15,input:{hands:h},earth:{standing:city.dfw.standing}};
  const box=s.blackbox=new FlightStore08(s,{mode:'30',storage:()=>Promise.reject(Error('test-only'))});
  const archive=new Archive31(s);s.box31={archive};
  const d=c.depot17;
  const t=Math.round(c.s.t*50)+24;
  let expected;
  for(let j=0;j<38;j++){
    if(name==='deck'){
      if(j===3)assert(d.start(c));
      if(j===7)assert.equal(d.accept('cargo',251,'delivery',c.s.t),251);
      if(j===14)assert.equal(d.accept('tanker',182,'transfer',c.s.t),182);
      if(j===27)d.stop(c)
    }
    c.controls(h);city.step(c,h,1);
    if(j===23)expected={hash:c.hash(),ledger:account(d),policy:policy(city)}
  }
  box.bookmark();await box.requests;await archive.queue;
  const row=await archive.resolve(box.list()[0]);
  assert(row&&row.data.depot?.length);assert.equal(row.data.worlds.length,1);
  const world=await world31(s);
  try{
    await rebuild31(world,row,t,work);
    assert.equal(world.core.hash(),expected.hash);
    assert.deepEqual(account(world.core.depot17),expected.ledger);
    assert.deepEqual(policy(world.cityGuard),expected.policy);
    restoreDepot31(world.core,t,row.data.depot,world);
    assert.deepEqual(account(world.core.depot17),expected.ledger);
    if(name==='deck'){
      assert(expected.ledger.open&&expected.ledger.pumped>130);
      assert.equal(expected.ledger.cargo,251);assert.equal(expected.ledger.received,182);
      assert.equal(d.open,false);
      await rebuild31(world,row,row.last,work);
      assert.deepEqual(account(world.core.depot17),account(d))
    }else if(name==='runway')assert(expected.policy.rotation>.47);
    else assert(expected.policy.previous?.v);
    assert.equal(c.hash(),row.summary.hash)
  }finally{releaseWorld31(world);archive.vault.close()}
}

test('31 branches restore the depot once, DFW rotation time, and the Ring avoidance filter',async()=>{
  const save=globalThis.createOrbitCore;
  try{
    globalThis.createOrbitCore=createRequire(import.meta.url)(built);
    for(const name of ['deck','runway','floor'])await recording(name)
  }finally{
    if(save===undefined)delete globalThis.createOrbitCore;else globalThis.createOrbitCore=save
  }
});

test('tower corridor holds survive a station replay for exactly the observed step',()=>{
  function context(){
    const traffic15=new Traffic15(),cityGuard=new CityGuard();
    const core={s:{t:1125,ringRange:11800},deck:{height:850,sectorS:1200,c:0}};
    cityGuard.traffic15=traffic15;
    // Only traffic matters: this test is well outside any collision volume.
    cityGuard.world={reset(){},continue31(){}};
    return {core,cityGuard,traffic15}
  }
  const a=context(),b=context();
  a.traffic15.stationStep(a.core);
  const tower=new Tower27(a);
  tower.roster=tower.station.flights;tower.station.reserve27=tower.reserve;tower.protected=true;
  applyWorld31(b,state31(a));
  let calls=0;
  a.traffic15.observed31=mask=>{calls=mask};
  a.core.s.t=b.core.s.t=1125.02;
  a.traffic15.stationStep(a.core);
  sampleWorld31(b,56251,calls);
  assert(calls&4);
  assert.equal(a.traffic15.station.flights[0].wait,'holding');
  assert.deepEqual(b.traffic15.station.flights,a.traffic15.station.flights);
  assert.equal(b.traffic15.station.reserve27,null);
  b.core.s.t=1125.04;b.traffic15.stationStep(b.core);
  assert.equal(b.traffic15.station.flights[0].wait,null);
  assert.equal(a.traffic15.station.flights[0].wait,'holding');
  assert.equal(a.traffic15.station.reserve27,tower.reserve)
});

test('Guard replay honors a later left drive cut without disarming or spending parent fuel',async()=>{
  const prior=globalThis.createOrbitCore;
  let world,vault;
  try{
    globalThis.createOrbitCore=createRequire(import.meta.url)(built);
    const {core:c,city}=await ready();
    mountSurface17(c);attach31(c);c.reset();start(c,SCENE.aerobatics);
    c.enableSurface17();assert(c.equip(1));c.m._oc_guard(0);c.read();city.reset();
    const h={...handsFor(c.s,c.deck,SAS),throttle:.8};
    const s={core:c,input:{hands:h},cityGuard:city,traffic15:city.traffic15,earth:{standing:city.dfw.standing}};
    world=await world31(s);
    s.blackbox=new FlightStore08(s,{mode:'30',storage:()=>Promise.reject(Error('test-only'))});
    const archive=new Archive31(s);s.box31={archive};vault=archive.vault;
    for(let k=0;k<52;k++){
      if(k===14)assert(c.equipmentAction('cutL'));
      if(k===32)c.m._oc_guard(0);
      c.controls(h);c.step(1)
    }
    const before=c.hash(),row=await archive.resolve(archive.current()),at=row.first+4;
    const expected={serial:c.systems.serial,command:c.systems.command,fault:c.systems.fault};
    assert.equal(expected.serial,1);assert(expected.fault);
    const verify=()=>{
      const a=world.core;
      assert.equal(a.systems.serial,expected.serial,'recorded equipment action must run exactly once');
      assert.equal(a.systems.command,expected.command);assert.equal(a.systems.fault,expected.fault);
      assert.equal(a.s.prop,c.s.prop);assert.equal(a.guard.on,1);
      assert.equal(c.hash(),before);assert.equal(c.guard.on,0)
    };
    const result=await trial31(world,row,at,work);
    assert.equal(result.step,row.last);assert.equal(result.used,false);
    verify();
    const session=await rebuild31(world,row,at,work);
    const pilot=new Take31({c:world},world,row,session,'guard','Replay cut');
    assert(pilot.play());
    while(pilot.tick<row.last)assert(pilot.step(pilot.hands));
    verify();pilot.leave()
  }finally{
    releaseWorld31(world);vault?.close();
    if(prior===undefined)delete globalThis.createOrbitCore;else globalThis.createOrbitCore=prior
  }
});
