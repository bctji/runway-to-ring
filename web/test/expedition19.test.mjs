import {test} from 'node:test';
import assert from 'node:assert/strict';
import {vessel,start} from './city-guard-flight.mjs';
import {mountSurface17} from '../src/surface17.js';
import {Expedition19,nativeReceipt19} from '../src/expedition19.js';
import {SKY} from '../src/sky-model.js';
import {RET_OUT,RET_PH} from '../src/return-view.js';
import {fileURLToPath} from 'node:url';
async function rig(plain=process.env.LUNAR19_PLAIN==='1'){
 const f=plain?'orbit_core_plain':'orbit_core';
 const c=await vessel(fileURLToPath(new URL('../../build-web-core/'+f+'.js',import.meta.url)));
 c.addBlock('sky','_oc_sky_out','_oc_sky_out_len',SKY);c.addBlock('ret','_oc_return_out','_oc_return_out_len',RET_OUT);
 start(c,8,1,1);const d=mountSurface17(c);
 const ctx={core:c,s:c.s,input:{hands:{gear:true,brake:1},held:new Set(),commands:[]}};
 const m=new Expedition19(ctx);return {m,c,d};
}
for(const [route,target,bias] of [['free',14000,0],['orbit',18000,0],['land',30000,-1]]){
 test('Shared native tank → real deck release → '+route+' → energy-preserving entry → 17C',async t=>{
  const {m,c,d}=await rig();const launch=c.s.t;
  assert(m.select({route,bias}));assert(!m.launch());
  if(target>16000)d.accept('tanker',16000,181,c.s.t);
  assert(d.setTarget(target));
  assert(d.start(c));while(d.open)c.step(1);
  const stock=d.stock;
  assert(m.launch(),m.message);
  while(m.departing&&c.s.t-launch<550){c.step(5);m.afterNative();}
  assert(m.owns,JSON.stringify([c.s.auto,c.s.portRange,c.s.prop,c.s.t,m.message]));
  assert.equal(c.s.prop,0);assert.equal(c.m._oc_lunar19_begin(),0);
  assert.equal(c.m._oc_service17(100),0);const h=c.hash();c.step(10);assert.equal(c.hash(),h);
  assert.equal(nativeReceipt19(c)[0],1);assert(m.liftSpent>0);
  const now=m.result;assert.equal(now.phase,'window');assert.equal(now.throttle,0);assert.equal(now.fuelRate,0);
  assert(Math.abs(now.absoluteTime-m.started)<.0001);
  // A forecast and a UI selection cannot substitute for a flown receipt.
  m.result={...m.plan,done:true,success:true};
  assert(!m.transfer());assert.equal(nativeReceipt19(c)[0],1);m.result=now;
  assert(m.next());assert.equal(m.result.phase,'injection');assert(m.result.throttle>0);
  const outcome=m.advance(700000);
  assert(outcome.done&&outcome.success,outcome.reason);assert(outcome.handoff);
  assert(m.transfer(),m.message);assert(!m.transfer());
  const a=nativeReceipt19(c);
  assert.equal(a[0],3);assert(Math.abs(a[16]-a[17])<1e-4);assert(Math.abs(a[6])<=.010001);
  const flightStart=c.s.t;
  while(c.s.t-flightStart<4700&&!c.s.crashed&&!c.ret.stopped&&c.s.auto===3)c.step(25);
  t.diagnostic(JSON.stringify({route,wait:m.window.wait,lift:m.liftSpent,epoch:m.started,entry:a[7],speed:a[17],alt:c.s.alt,
    status:c.ret.phase,touched:c.ret.touched,sink:c.ret.tdSink,stop:c.ret.stopAlong,miss:c.ret.tdOff,left:c.s.prop,seconds:c.s.t-flightStart}));
  assert(!c.s.crashed&&c.ret.touched&&c.ret.stopped);assert(c.s.prop>0&&c.s.prop<=a[7]);
  assert.equal(d.stock,stock);
 });
}
