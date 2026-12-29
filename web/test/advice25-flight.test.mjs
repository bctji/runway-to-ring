// Separate, disposable CPU flights. No browser, controller, storage or network.
import test from 'node:test';
import assert from 'node:assert/strict';
import {vessel,start} from './city-guard-flight.mjs';
import {SCENE} from '../src/scenes-cards.js';
import {RET_OUT} from '../src/return-view.js';
import {SKY} from '../src/sky-model.js';
import {mountSurface17} from '../src/surface17.js';
import {Expedition19} from '../src/expedition19.js';
import {snapshot25,advise25,goals25} from '../src/advice25.js';

async function rig(scene=SCENE.deck){
 const core=await vessel();
 core.addBlock('ret','_oc_return_out','_oc_return_out_len',RET_OUT);
 core.addBlock('sky','_oc_sky_out','_oc_sky_out_len',SKY);
 start(core,scene);
 const depot=mountSurface17(core);
 const ctx={core,s:core.s,input:{hands:{gear:true,brake:1},held:new Set(),commands:[]}};
 const m=new Expedition19(ctx);
 ctx.moon19={m,get wanted(){return {free:14000,orbit:18000,land:30000}[m.route]}};
 return {ctx,core,depot,m};
}
function read(ctx){
 const {core,moon19:{m}}=ctx;
 const before=()=>{
   const d=core.depot17;
   return {hash:core.hash(),sys:core.m._oc_systems_hash(),t:core.s.t,prop:core.s.prop,
    fuel:[d.stock,d.open,d.flow,d.pumped,d.receipt.length],hands:{...ctx.input.hands},commands:[...ctx.input.commands],
    phase:m.result?.phase,missionTime:m.flight?.at,paid:m.paid,route:m.route,log:m.log.length};
 };
 const prior=before(),memo=m.memo;
 const s=snapshot25(ctx),json=JSON.stringify(s);
 assert.equal(m.memo,memo);
 for(const {id} of goals25()){
   const cards=['en','zh-Hans','es'].map(lang=>advise25(s,id,lang));
   for(const c of cards){
     assert.equal(c.code,cards[0].code);assert.equal(c.level,cards[0].level);
     assert.deepEqual(c.related,cards[0].related);assert.deepEqual(c.evidence.length,cards[0].evidence.length);
     assert.doesNotMatch(JSON.stringify(c),/NaN|undefined|\||Infinity/);
   }
 }
 assert.equal(JSON.stringify(s),json);
 assert.deepEqual(before(),prior);
 return s;
}
const ask=(snapshot,id)=>advise25(snapshot,id);
test('Pad 2 instruments show switch intent, delayed cooling, invalid indications and retained support',async()=>{
 const {ctx,core:c}=await rig();
 assert.equal(ask(read(ctx),'gear').level,'unknown');
 assert(c.equip(1));c.step(2);
 const start=read(ctx);
 assert(start.gear.legs.every(g=>g.locked&&g.force>0));
 assert(ask(start,'brief').related.includes('service'));
 assert.equal(ask(start,'return').code,'return.deck');
 assert(c.equipmentAction('pumpOff'));
 const command=read(ctx);
 assert.equal(command.power.cooling,1);assert.equal(ask(command,'heat').code,'heat.switch');
 c.step(1);assert.equal(read(ctx).power.cooling,0);
 assert(c.equipmentAction('pumpOn'));assert.equal(ask(read(ctx),'heat').code,'heat.low');
 c.step(1);assert.equal(ask(read(ctx),'heat').code,'heat.read');
 assert(c.equipmentAction('dataOff'));c.step(1);const blind=read(ctx);
 assert(blind.gear.legs.every(g=>g===null));assert(!blind.crew.cabin);
 assert(c.equipmentAction('dataOn'));c.step(100);
 assert(c.equipmentAction('shortL'));c.step(10);const fault=read(ctx);
 assert.equal(fault.power.feed[0],0);assert(fault.power.feed[1]>0);
 assert.equal(ask(fault,'power').code,'power.short');assert.equal(ask(fault,'gear').code,'gear.down');
 assert.equal(ask(start,'power').code,'power.feed');
});
test('same crew approach with healthy, tripped and shorted left feed distinguishes delivered gear motion',async()=>{
 const {ctx,core:c}=await rig(SCENE.approach);
 for(const [profile,gear,bus] of [[5,'down','feed'],[3,'down','source'],[4,'motor','short']]){
   start(c,SCENE.approach);assert(c.equip(profile));c.step(250);
   const a=read(ctx);
   assert.equal(ask(a,'gear').code,'gear.'+gear);
   assert.equal(ask(a,'power').code,'power.'+bus);
   assert.equal(ask(a,'crew').code,'crew.crew');
 }
});
test('flight plan freshness, isolated tank handover and accepted entry use the actual owner',async t=>{
 const {ctx,core:c,depot:d,m}=await rig();
 assert.equal(m.memo,null);assert.equal(ask(read(ctx),'moon').code,'depart.preview');assert.equal(m.memo,null);
 m.preview();const pad=read(ctx);
 assert.equal(ask(pad,'moon').code,'depart.short');
 assert(d.setTarget(14000));assert(d.start(c));c.step(1);
 const filling=read(ctx);assert.equal(filling.moon.plan,null);assert.equal(ask(filling,'moon').code,'depart.load');
 while(d.open)c.step(1);
 assert.equal(ask(read(ctx),'moon').code,'depart.preview');m.preview();
 const loaded=read(ctx);
 assert.equal(ask(loaded,'moon').code,'depart.review');assert.equal(loaded.fuel.prop,14000);
 assert.equal(loaded.moon.plan.minimumReserve,500);
 assert(m.select({entryMode:'direct'}));m.preview();
 assert.equal(ask(read(ctx),'moon').code,'depart.exercise');
 assert(m.select({entryMode:'brake-interface'}));m.preview();assert(m.launch());
 assert.equal(ask(read(ctx),'moon').code,'depart.lift');
 for(let i=0;i<5000&&m.departing;i++){c.step(5);m.afterNative()}
 assert(m.owns);const window=read(ctx);
 assert.equal(window.mode,'lunar');assert(window.t<0);assert.equal(window.t,-m.wait);
 assert.equal(c.s.prop,0);assert.equal(window.fuel.prop,m.result.prop);
 assert(window.fuel.prop<loaded.fuel.prop&&window.fuel.prop>0);
 assert.equal(ask(window,'guard').code,'guard.planar');
 assert.equal(ask(window,'power').level,'unknown');
 const real=m.result;
 m.result={...real,phase:'entry',success:true,done:true,handoff:m.plan.handoff,distanceToGo:m.plan.handoff.distanceToGo};
 assert.equal(ask(read(ctx),'return').level,'hold');
 m.result=real;
 assert(m.next());assert.equal(ask(read(ctx),'trajectory').code,'lunar.injection');
 m.advance(710000);const arrived=read(ctx);
 assert(m.result.done&&m.result.success);assert(arrived.fuel.prop>=500);
 assert.equal(ask(arrived,'return').level,'watch');
 assert(m.transfer());const back=read(ctx);
 assert.equal(back.mode,'flight');assert.equal(ask(back,'return').code,'return.flying');
 assert(Math.abs(back.fuel.prop-arrived.fuel.prop)<.001);
 t.diagnostic(JSON.stringify({pad:pad.fuel.prop,loaded:loaded.fuel.prop,lift:window.fuel.prop,entry:arrived.fuel.prop,native:back.fuel.prop}));
});
