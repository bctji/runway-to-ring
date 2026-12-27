// Unit and dynamic checks for the pilot's optional orbital transfer. MIT.
import assert from 'node:assert/strict';
import test from 'node:test';
import {existsSync} from 'node:fs';
import {vessel, start, built} from './city-guard-flight.mjs';
import {AUTO, SAS} from '../src/core.js';
import {GOAL} from '../src/fd-goal.js';
import {SCENE} from '../src/scenes-cards.js';
import {length} from '../src/frames.js';
import {Transfer07, transferFrame07, transferReady07, shapeTransferKeys, transferKeys} from '../src/transfer07.js';

const h = Object.freeze({pitch:0,roll:0,yaw:0,gear:false,brake:0,throttle:0,tx:0,ty:0,tz:0});
const optional = {skip:!existsSync(built) && 'requires the flight core'};

test('transfer keyboard gains depend on the held keys alone',()=>{
  const hands={...h,pitch:-1,yaw:1,throttle:.3};
  const raw={...hands};
  const keys=transferKeys(hands,h);
  assert.deepEqual(keys,['w','e','=']);
  assert.deepEqual(shapeTransferKeys(hands,new Set()),hands);
  assert.deepEqual(shapeTransferKeys(hands,new Set(keys)),{...hands,pitch:-.48,yaw:.16});
  assert.equal(shapeTransferKeys(hands,new Set(['ArrowUp'])).pitch,-.065);
  assert.deepEqual(hands,raw);
  assert.deepEqual(transferKeys(h,hands),['x']);
  assert.deepEqual(transferKeys(null,hands),[]);
});

test('station-relative velocity is inertial and grows out of both actual orbit velocities',optional,async()=>{
  const c=await vessel();
  start(c,SCENE.orbit);
  c.auto(AUTO.off);
  c.sas(SAS.hold);
  c.controls(h);
  for (const ticks of [0,100,1000,3023]) {
    const s=c.step(ticks), hash=c.hash(), f=transferFrame07(s);
    assert(Math.abs(length(f.v)-s.vorb)<1e-6);
    assert(Math.abs(f.c-c.deck.c)<1e-6);
    assert(Math.abs(f.cd-c.deck.across)<1e-7);
    assert(Math.abs(f.range-s.ringRange)<1e-6);
    assert(f.orbitSpeed<1 && f.speed>24);
    assert.equal(c.hash(),hash);
  }
});

test('fresh flight data and pilot control are required even on a repeated tick',optional,async()=>{
  const c=await vessel();
  start(c,SCENE.orbit);
  c.auto(AUTO.off);
  c.sas(SAS.hold);
  const guide=new Transfer07(),hash=c.hash();
  const first=guide.read(c,h);
  assert(first.valid);
  assert.strictEqual(guide.read(c,h),first);
  const stale = [ {guard:{flying:1}}, {s:{...c.s,auto:AUTO.crew}}, {s:{...c.s,sas:SAS.deck}},
    {s:{...c.s,fdOn:0}}, {s:{...c.s,crashed:1}}, {s:{...c.s,ringRefE:NaN}},
    {s:{...c.s,peri:125000}}, {s:{...c.s,prop:1900}}, {fdo:{goal:GOAL.home}},
    {m:{_oc_form_active:()=>1}}, {s:{...c.s,t:c.s.t-.02}} ];
  for (const change of stale) {
    assert(guide.read(c,h).valid);
    const rejected=guide.read({...c,...change},h);
    assert(!rejected.valid && !rejected.ready && !rejected.aim && rejected.status,JSON.stringify(change));
  }
  assert(guide.read(c,h).ready);
  assert(!guide.read(c,{...h,throttle:.25}).ready);
  assert(!guide.read(c,h,NaN).valid);
  assert(!guide.read(c,{...h,throttle:NaN}).valid);
  assert.equal(c.hash(),hash);
});

test('an uncorrected departure cannot be mistaken for a successful approach',optional,async()=>{
  const c=await vessel();
  start(c,SCENE.runway);
  c.auto(AUTO.off);
  c.controls({...h,gear:true,brake:1});
  c.step(35*50);
  c.auto(AUTO.crew); // bench fixture, 15 seconds late
  c.step(760*50);
  c.auto(AUTO.off);
  c.sas(SAS.hold);
  c.controls(h);
  const guide=new Transfer07(), fuel=c.s.prop;
  let directions=0;
  for(let i=0;i<360;i++){
    const cue=guide.read(c,h,.6);
    assert(!cue.ready);
    if(cue.valid && Math.hypot(cue.pitch,cue.yaw)>.1) directions++;
    c.step(10);
  }
  assert(directions>30 && c.s.ringRange>100000);
  assert.equal(c.s.prop,fuel);
  assert.equal(c.guard.saves,0);
  assert(!transferReady07(transferFrame07(c.s)));
});

test('a hot arrival without braking distance is refused before a burn is shown',optional,async()=>{
  const c=await vessel();
  start(c,SCENE.orbit);
  c.auto(AUTO.off);
  c.sas(SAS.hold);
  c.controls({...h,throttle:.64});
  c.step(24*50);
  c.controls(h);
  c.step(150);
  const f=transferFrame07(c.s);
  assert(f.cd>300 && f.range>20000);
  const hash=c.hash(),cue=new Transfer07().read(c,h);
  assert.equal(cue.valid,false);
  assert(!cue.aim);
  assert.match(cue.status,/Too close/);
  assert.equal(c.hash(),hash);
});
