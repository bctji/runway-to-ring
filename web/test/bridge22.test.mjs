// One live Wasm aircraft. Only the browser, storage and physical sticks are stubs.
import test from 'node:test';
import assert from 'node:assert/strict';
import {vessel,start} from './city-guard-flight.mjs';
import {AUTO,DT} from '../src/core.js';
import {SKY} from '../src/sky-model.js';
import {RET_OUT,RET_PH} from '../src/return-view.js';
import {mountSurface17,TANK17} from '../src/surface17.js';
import {Expedition19,nativeReceipt19} from '../src/expedition19.js';
import {Landing22} from '../src/landing22.js';
import {DRY,EXHAUST,MAX,ENTRY} from '../src/lunar-dynamics19.js';
import {GATE22,LIMIT22} from '../src/pilot22.js';

const near=(a,b,tol=1e-6)=>assert.ok(Math.abs(a-b)<tol,`${a} vs ${b} ±${tol}`);
const clamp=(n,k)=>Math.max(-k,Math.min(k,n));

// A stale command sent straight to the expedition must not complete the
// scheduled flight behind an active cockpit, even after a terminal loss.
function frozen(m,l){
  const before=structuredClone({flight:m.flight,result:m.result,pilot:l.s,log:m.log});
  assert.equal(m.next(),false);
  m.advance(710000);
  assert.deepEqual({flight:m.flight,result:m.result,pilot:l.s,log:m.log},before);
  assert.equal(m.transfer(),false);
}

async function outbound(t,guard){
  const store=new Map();
  for(const [key,value] of Object.entries({
    document:{hidden:false,querySelector(){return null}},
    localStorage:{setItem(k,v){store.set(k,v)}},
  })){
    const old=Object.getOwnPropertyDescriptor(globalThis,key);
    Object.defineProperty(globalThis,key,{configurable:true,value});
    t.after(()=>{if(old)Object.defineProperty(globalThis,key,old);else delete globalThis[key]});
  }
  const c=await vessel();
  c.addBlock('sky','_oc_sky_out','_oc_sky_out_len',SKY);
  c.addBlock('ret','_oc_return_out','_oc_return_out_len',RET_OUT);
  start(c,8,1,guard);
  const d=mountSurface17(c);
  const ctx={core:c,s:c.s,state:{warp:1,running:0,debt:0,whole:true},
    input:{hands:{gear:true,brake:1},held:new Set(),commands:[]},moon21:{active:false}};
  const m=new Expedition19(ctx);
  ctx.moon19={m,interrupt(){m.running=false},show(){},fresh(){}};
  const l=ctx.pilot22=new Landing22(ctx);
  let read,ms=0;
  l.ui={open(){},reset(){},close(){},read(s){return read(s)}};
  function fly(sticks){
    read=sticks;
    assert.ok(l.act('manual'));
    for(let i=0;i<600&&l.s.mode==='flying';i++)l.advance(.1,ms+=100);
    assert.equal(l.s.pilot,'manual');
    assert.ok(!l.s.taken&&!l.s.guardProof);
    near(l.s.mainImpulse+l.s.jetImpulse,l.s.spent*EXHAUST,1e-4);
    near(l.s.prop+l.s.spent,m.result.prop);
    return l.s;
  }
  assert.ok(m.select({route:'land'}));
  assert.ok(l.arm());
  assert.equal(m.launch(),false,'Insufficient fuel before service');
  const initial=c.s.prop;
  assert.equal(d.accept('tanker',16000,221,c.s.t),16000);
  assert.ok(d.setTarget(TANK17)&&d.start(c));
  for(let i=0;i<5000&&d.open;i++)c.step(1);
  assert.equal(d.open,false);
  near(c.s.prop,TANK17);near(c.s.prop-initial,d.pumped);
  near(d.initial+d.received-d.stock,d.pumped);
  const stock=d.stock;
  assert.ok(m.launch(),m.message);
  for(let i=0;i<5000&&m.departing;i++){c.step(5);m.afterNative()}
  assert.ok(m.owns&&m.liftSpent>0,m.message);
  const dispatch=nativeReceipt19(c);
  assert.deepEqual(dispatch.slice(0,2),[1,2]); // outbound, released at hold
  near(dispatch[3]+m.liftSpent,TANK17);
  assert.equal(c.s.prop,0);
  assert.ok(m.next());
  assert.equal(m.result.phase,'injection');
  // Advance through the public expedition API. It must stop at the accepted
  // handoff without the test manually calling limit(), detect() or detach22().
  m.advance(710000);
  assert.ok(l.active&&l.paused&&!l.practice&&l.kind==='final');
  assert.equal(m.result.phase,'descent');
  near(m.flight.at,m.flight.s.t);
  near(l.s.prop,m.result.prop);
  assert.equal(l.s.guard,!!guard);
  assert.equal(c.guard.on,guard);
  assert.deepEqual(nativeReceipt19(c),dispatch);
  frozen(m,l);
  return {c,d,m,l,fly,dispatch,stock,store};
}

// Pilot feedback every 100 ms. Level the ship, aim the gimbal at the apron,
// then flare. On departure hold a 12 m/s climb. No pose or fuel writes.
function approach(s){
  const h=Math.max(0,s.y-3),d=Math.abs(s.x);
  const vx=-Math.sign(s.x)*Math.min(.42*d,Math.sqrt(1.3*d));
  const vy=-Math.min(.24*h+.36,Math.sqrt(1.9*h+.13));
  const ax=clamp(vx-s.vx,1.1),ay=Math.max(.6,1.624+1.3*(vy-s.vy));
  return {pitch:clamp(-2*s.pitch,1),forward:clamp((s.pitch+s.nozzle-Math.atan2(ay,ax))/.43,1),
    throttle:Math.min(1,Math.hypot(ax,ay)*(DRY+s.prop)/MAX)};
}
function climb(s){
  return {throttle:(1.624+clamp(12-s.vy,3))*(DRY+s.prop)/MAX};
}

test('Wasm Zero-One · paid hand landing and hand launch → orbital join → native 17C stop',async t=>{
  const {c,d,m,l,fly,dispatch,stock}=await outbound(t,1);
  const flight=m.flight,cut=m.flight.at;
  assert.ok(l.act('guard')); // pilot disarms during final
  assert.equal(l.s.guard,false);
  const down=fly(approach);
  assert.equal(down.mode,'landed',JSON.stringify(down.contact));
  assert.ok(down.onSupport&&down.spent>0&&down.contact.throttle>0&&l.canEVA);
  assert.ok(down.contact.sink<LIMIT22.sink&&down.contact.horizontal<LIMIT22.drift);
  near(m.flight.at,cut);
  assert.ok(l.act('continue'));
  assert.equal(c.guard.on,0);
  const arrival=m.log.at(-1);
  assert.equal(arrival.event,'touchdown');
  near(arrival.spent,down.spent);
  near(arrival.evidence.hit,cut+down.elapsed);
  assert.equal(m.result.phase,'surface');
  near(m.result.prop,down.prop);
  assert.ok(l.open('depart'));
  assert.equal(l.s.guard,false);
  near(l.s.prop,down.prop);
  assert.ok(l.act('launch'));
  const up=fly(climb);
  assert.equal(up.mode,'departed');
  assert.ok(up.spent>0&&up.gate.vy>0&&l.canContinue);
  near(up.gate.y-3,GATE22);
  near(m.flight.at,m.plan.launchTime);
  frozen(m,l);
  assert.ok(l.act('continue'),l.tip);
  const join=m.log.at(-1);
  assert.equal(join.event,'orbit join');
  assert.ok(join.evidence.spent>0&&join.evidence.peak<1);
  near(join.spent,up.spent+join.evidence.spent);
  near(join.t,m.plan.launchTime+up.elapsed+join.evidence.duration);
  near(m.result.prop,down.prop-join.spent);
  for(const leg of [arrival,join]){
    assert.equal(leg.control,'manual');
    assert.equal(leg.armed,false);
  }
  assert.equal(m.flight,flight);
  const r=m.advance(710000),h=r.handoff;
  assert.ok(r.done&&r.success&&h,r.reason);
  near(h.prop,(DRY+dispatch[3])*Math.exp(-r.dv/EXHAUST)-DRY);
  near(h.prop,join.projected);
  assert.ok(h.prop>=flight.minimumReserve);
  // Otherwise valid, but credit one extra kilogram. The native rejection
  // must leave the paid flight and its original receipt usable exactly once.
  const elapsed=r.epoch-dispatch[2]+h.t;
  assert.equal(c.m._oc_lunar19_return(3,elapsed,h.x,h.y,h.vx,h.vy,h.prop+1,r.dv,
    h.alpha,h.bank,h.distanceToGo,h.heatLoad,h.peakHeat,h.peakLoad,h.peakQ),-3);
  c.step(5);
  assert.deepEqual(nativeReceipt19(c),dispatch);
  near(c.s.t,dispatch[2]);assert.equal(c.s.prop,0);
  assert.ok(m.transfer(),m.message);
  assert.equal(m.transfer(),false);
  const receipt=nativeReceipt19(c);
  assert.equal(receipt[0],3);
  near(receipt[4],elapsed);near(c.s.t,r.epoch+h.t,DT/2+1e-8);
  near(receipt[7],h.prop);near(c.s.prop,h.prop);near(receipt[8],r.dv);
  near(receipt[9],ENTRY,1e-3);near(receipt[16],receipt[17],1e-4);
  assert.equal(c.guard.on,0);
  assert.equal(c.s.auto,AUTO.return);
  for(let i=0;i<9400&&m.returning;i++){c.step(25);m.afterNative()}
  const end=m.log.at(-1);
  assert.ok(end.terminal&&end.stopped&&end.touched&&!c.s.crashed,JSON.stringify(end));
  assert.equal(c.ret.phase,RET_PH.stopped);
  assert.ok(c.s.onGround&&c.s.tas<1&&c.ret.stopAlong>0&&c.ret.stopAlong<4100);
  assert.ok(Math.abs(c.ret.tdOff)<30&&c.s.prop>0&&c.s.prop<=h.prop);
  assert.equal(d.stock,stock);assert.equal(c.guard.on,0);
  t.diagnostic(JSON.stringify({liftKg:m.liftSpent,descentKg:down.spent,sink:down.contact.sink,
    drift:down.contact.horizontal,gateSeconds:up.elapsed,gateVy:up.gate.vy,ascentKg:up.spent,
    connectorKg:join.evidence.spent,entryKg:h.prop,runwaySink:c.ret.tdSink,off:c.ret.tdOff,
    stopped:c.ret.stopAlong,leftKg:c.s.prop}));
});

test('Wasm Zero-One · unguarded idle impact forfeits the transfer without a refund',async t=>{
  const {c,d,m,l,fly,dispatch,stock,store}=await outbound(t,0);
  const {epoch,t:cut}=m.result;
  const loss=fly(()=>({throttle:0}));
  assert.equal(loss.mode,'crashed');
  assert.ok(loss.contact.sink>LIMIT22.sink);
  frozen(m,l);
  for(const id of ['retry','continue','eva','exit'])assert.equal(l.act(id),false,id);
  assert.ok(m.owns);
  assert.deepEqual(nativeReceipt19(c),dispatch);
  assert.ok(l.act('exit'));
  assert.ok(!l.active&&!m.owns&&!m.transfer());
  assert.equal(c.m._oc_lunar19_forfeit(),0);
  assert.equal(c.m._oc_lunar19_begin(),0);
  assert.equal(c.m._oc_service17(100),0);
  c.read();
  assert.equal(nativeReceipt19(c)[0],4); // lost
  assert.equal(c.s.prop,0);assert.equal(d.stock,stock);
  const record=JSON.parse(store.get('runway-to-ring.terminal.last-loss.v22'));
  assert.deepEqual(record.contact,loss.contact);
  near(record.epoch,epoch);near(record.t,cut+loss.elapsed);
  near(record.prop,loss.prop);
  near(m.log.at(-1).t,record.t);near(m.log.at(-1).remaining,record.prop);
  t.diagnostic(JSON.stringify({impact:loss.elapsed,sink:loss.contact.sink,forfeitedKg:loss.prop}));
});
