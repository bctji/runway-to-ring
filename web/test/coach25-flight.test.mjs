// A disposable flight through the actual service host. No desktop or XR
// renderer, scene reset, outside data or preselected warning on entry.
import test from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {vessel,start} from './city-guard-flight.mjs';
import {SCENE} from '../src/scenes-cards.js';
import {mountSurface17} from '../src/surface17.js';
import {Service25} from '../src/service25-host.js';
import {Coach25} from '../src/coach25.js';

const factory=process.env.ORBIT_CORE||fileURLToPath(new URL('../generated/orbit_core.js',import.meta.url));

async function rig(scene){
  const core=await vessel(factory);
  start(core,scene);
  const d=core.depot17||mountSurface17(core);
  core.enableSurface17();
  const calls=[];
  const ctx={core,port17:{d},walk:{v:{on:false}},state:{warp:2,view:1,whole:true},now:0,
    input:{hands:{throttle:0,brake:1,gear:true},commands:[],held:new Set()},
    equipment:{begin(profile){calls.push('equip');return core.equip(profile);}},
    startService25(){calls.push('mount');ctx.walk.v.on=true;return true;},
    endService25(){calls.push('unmount');ctx.walk.v.on=false;},
    command(){assert.fail('flight control');}};
  const S=ctx.service25=new Service25(ctx),A=ctx.advice25=new Coach25(ctx);
  const evidence=()=>({hash:core.hash(),systems:core.m._oc_systems_hash(),t:core.s.t,
    prop:core.s.prop,hull:S.op.readHull(),events:S.events,power:S.op.tech.droneJ});
  function advance(n){
    S.draw(ctx.now);
    for(let i=0;i<n;){
      const count=Math.min(n-i,5);
      ctx.now+=20*count;assert.equal(S.advance(.02*count,ctx.now),count);i+=count;
    }
  }
  return {A,S,calls,evidence,advance,ctx};
}

test('the real aircraft gate rejects airborne requests and checks the hose again on selection',async()=>{
  const air=await rig(SCENE.approach);
  const before=air.evidence();
  assert(air.A.open('service'));assert(air.A.ui.field.buttons.service.disabled);
  assert(!air.A.act('service'));assert(air.A.close());
  assert.deepEqual(air.evidence(),before);assert.deepEqual(air.calls,[]);
  const {A,ctx,calls}=await rig(SCENE.deck);
  assert(A.open('service'));assert(!A.ui.field.buttons.service.disabled);
  const d=ctx.core.depot17;
  assert(d.start(ctx.core));assert(!A.act('service'));
  assert(d.open&&A.active&&A.ui.field.buttons.service.disabled);
  assert.deepEqual(calls,[]);assert(A.close());
});

test('an explicit handoff mounts only the paused panel, advice interrupts a scan without refund or completion',async()=>{
  const {A,S,calls,evidence,advance,ctx}=await rig(SCENE.deck);
  const start=evidence();
  assert(A.open());A.ui.ask('Send the drone and repair the tile');
  assert.equal(A.ui.goal,'service');assert.deepEqual(calls,[]);assert.deepEqual(evidence(),start);
  assert(A.ui.choose('service'));assert(!A.active&&S.active&&S.paused);
  assert.deepEqual(calls,['mount']);assert.deepEqual(evidence(),start);
  S.draw();assert(S.act('start-2'));assert(S.act('drone'));advance(290);
  assert(S.act('scan'));advance(11);
  const partial=evidence();assert.equal(partial.hull.spentMs,220);
  assert(A.open('service'));assert(S.active&&S.paused&&A.active);
  const stopped=evidence();assert.equal(stopped.hull.spentMs,220);assert.equal(stopped.hull.op,0);
  assert.equal(stopped.power,partial.power);assert.equal(stopped.t,partial.t);
  assert.equal(stopped.hull.tileReport,0);assert.equal(stopped.hull.seals,1);
  assert.equal(A.ui.snapshot.mode,'flight');assert.equal(A.ui.snapshot.service.active,true);
  assert.equal(A.ui.field.card.code,'service.warning');
  assert(A.ui.field.buttons.service.disabled);
  for(const text of ['repair tile','sellar loseta','校准传感器','start-1','crew','gear','return']){
    A.ui.ask(text);A.draw();assert.deepEqual(evidence(),stopped);
  }
  assert(A.close());assert(S.active&&S.paused);assert.deepEqual(evidence(),stopped);
  assert(S.act('scan'));advance(60);assert.equal(S.op.readHull().tileReport,2);
  assert(S.act('home'));advance(290);assert(S.close());
  assert.deepEqual(calls,['mount','equip','unmount']);assert.equal(ctx.state.warp,2);
  const final=evidence();
  assert(A.open('service'));assert.equal(A.ui.snapshot.service.tileReport,2);
  assert.equal(A.ui.snapshot.service.tileTick,final.hull.tileTick);
  assert(A.close());assert.deepEqual(evidence(),final);
});

test('real warning cases stay indistinguishable until an inspection, with independent physical retests',async()=>{
  let baseline,initial;
  for(const which of [1,2]){
    const {A,S,ctx,advance,evidence}=await rig(SCENE.deck);
    assert.equal(S.observation(),null);
    assert(S.open());S.draw();assert(S.act('start-'+which));
    const reading=()=>{
      assert(A.open('service'));
      const field=A.ui.field,report=A.ui.snapshot.service;
      assert.deepEqual(Object.keys(report).sort(),
        ['active','alert','enabled','lastTick','sensorReport','sensorTick','tick','tileReport','tileTick']);
      assert.equal(report.tick,Math.round(50*ctx.core.s.t));
      assert(A.close());assert(S.paused);
      return field.card;
    };
    const sample=S.observation();
    const blind=reading();
    assert.equal(blind.code,'service.warning');
    if(which===1){initial=sample;baseline=blind;}
    else{assert.deepEqual(blind,baseline);assert.deepEqual(sample,initial);}
    assert(S.act('kit'));assert(S.act('walk'));advance(927);
    assert(S.act('scan'));advance(60);
    assert.equal(reading().code,'service.warning');
    assert(S.act('probe'));advance(80);
    const lead=which===1;
    assert.equal(reading().code,lead?'service.loose':'service.gap');
    assert(S.act(lead?'calibrate':'seal'));advance(lead?130:240);
    assert.equal(reading().code,'service.unverified');
    assert(S.act(lead?'probe':'scan'));advance(lead?80:60);
    assert.equal(reading().code,'service.checked');
    const final=evidence().hull;
    assert.equal(final.seals,lead?1:0);assert.equal(final.calKits,lead?0:1);
    ctx.core.depot17.generation++;
    assert.equal(S.observation(),null);assert.deepEqual(S.events,[]);
    S.ui.dispose();A.dispose();
  }
});
