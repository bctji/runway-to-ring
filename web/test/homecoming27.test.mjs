import test from 'node:test';
import assert from 'node:assert/strict';
import {resolve,dirname} from 'node:path';
import {built,vessel,start} from './city-guard-flight.mjs';
import {SCENE} from '../src/scenes-cards.js';
import {WalkCore,PLACE} from '../src/walk-core.js';
import {District24} from '../src/district24.js';
import {Ledger27,stamp27,matches27,ticket27,identity27} from '../src/registry27.js';
import {Homecoming27} from '../src/homecoming27.js';
import {Dispatch27,route27} from '../src/dispatch27.js';
import {keys27,speech27} from '../src/words27.js';
import {model27,menu27} from '../src/board27.js';

function storage(){
  let s=null;
  return ()=>({getItem:()=>s,setItem:(_,v)=>{s=v}})
}
function swimmer(){
  const a=new District24();
  assert.ok(a.goto('pool',true));
  assert.ok(a.swimming>.75);
  return a;
}
function record(){
  return {id:identity27(),engine:'wasm',route:'scenic',retain:true,visitor:swimmer().s,
    status:'flying',state:{tick:35211,hash:123456789,prop:12345.67,phase:1,gear:1,auto:2,guard:1,hull:1,stock:3},
    events:[{kind:'roll',tick:1001,prop:30000,reason:''}]}
}

test('two tabs, cancellation, replacement, and an already boarded ship',()=>{
 const disk=storage(),a=new Ledger27(disk),b=new Ledger27(disk),x=record(),y=record();
 assert.ok(a.write(x));
 assert.ok(!a.write(y));assert.equal(a.open.id,x.id);
 assert.ok(!b.write(y,true));assert.equal(b.issue,'otherTab');
 assert.equal(b.read().id,x.id);assert.equal(b.open.state.tick,35211);
 assert.ok(b.write(y,true));
 assert.ok(!a.write(x));assert.equal(a.issue,'otherTab');
 assert.ok(b.write({...y,status:'ended'}));assert.equal(b.saved.serial,2);
 assert.equal(b.open,null);
 const fresh=new Ledger27(disk);
 assert.equal(fresh.open,null);assert.equal(fresh.saved.status,'ended')
});

test('invalid history is never resumed and failed storage does not substitute a saved flight',()=>{
 const a=new Ledger27(storage()),bad=new Ledger27(()=>{throw Error('blocked')});
 assert.equal(bad.issue,'storage');assert.equal(bad.write(record()),false);
 assert.ok(a.write(record()));
 const parse=o=>ticket27(JSON.stringify(o));
 for(const bad of [{schema:26},{id:'x'},{route:'unknown'},{engine:'cuda'},{visitor:null},
    {serial:0},{status:'depart'},{events:[{tick:35212,kind:'launch',prop:15000}]}])
    assert.equal(parse({...a.saved,...bad}),null);
 assert.equal(ticket27('incomplete'),null);
 const x=structuredClone(a.saved);x.visitor.p.z=1e7;
 assert.equal(parse(x),null);
});

function sample(route='scenic'){
 const ctx={state:{},core:{s:{t:0,prop:30000,phase:1,gear:1,auto:2,ringRange:40000,alt:80},guard:{on:1},
    m:{_oc_systems_hash:()=>54},hash:()=>42,depot17:{stock:8,generation:99}},
    walk:{v:{on:false}},xr:{active:false},home24:{active:true,area:swimmer()}};
 const f=ctx.ferry27=new Homecoming27(ctx);f.ledger=new Ledger27(storage());
 const d=f.d=Object.assign(Object.create(Dispatch27.prototype),{
  id:identity27(),engine:'wasm',ctx,core:ctx.core,route,generation:99,closed:false,
  plan:route27(route),ready:false,tick:0,events:[],tower:{},issue:'',pilot:{phase:'transfer'},parked:false});
 ctx.home24.ctx=ctx;f.beacon={shocks:[]};
 return {ctx,c:ctx.core,d,f}
}

test('replaying a journal requires the same flight, engine, fuel, hull and event trail',()=>{
 const {ctx,c,d}=sample();
 d.events.push({kind:'launch',tick:0,reason:'',prop:c.s.prop});
 const x=d.snapshot(ctx.home24.area.s);
 assert.ok(d.restored(x));assert.ok(matches27(c,stamp27(c)));
 for(const key of Object.keys(x.state))assert.ok(!d.restored({...x,state:{...x.state,[key]:x.state[key]+1}}),key);
 for(const a of [{engine:'js'},{id:identity27()},{route:'direct'},{status:'parked'},
   {events:[]},{events:[{...x.events[0],kind:'contact'}]}])assert.ok(!d.restored({...x,...a}));
 d.parked=true;d.abort('checkpoint');assert.ok(d.failed);assert.ok(!d.supports()&&!d.authority);
});

test('a second call and an external core reset cannot commandeer a flight',()=>{
 const {d,f,c}=sample();
 assert.equal(f.call(),false);assert.equal(f.switchPlan('direct'),false);
 assert.equal(f.safeStart,false);
 assert.equal(d.valid,true);c.depot17.generation++;
 assert.equal(d.step(),false);assert.equal(d.issue,'clock');
 assert.ok(f.gate&&!f.settled&&!f.airborne);
});

test('no manufactured booms, a normal-speed listening window and time to watch landing',()=>{
 const {c,d,f}=sample('sonic'),{plan}=d;
 f.setRate(64);assert.equal(f.target,plan.look);
 c.s.t=plan.look;assert.equal(f.rate,1);
 d.pilot.passed=true;d.events.push({kind:'pass',tick:86533});
 c.s.t=plan.end+1;f.setRate(64);
 assert.equal(f.target,86533/50+76);assert.equal(f.rate,64);
 c.s.t=f.target;f.setRate(1);
 assert.ok(f.returns.listening);
 assert.equal(model27(f).impact,'');
 f.beacon.shocks.push({at:c.s.t,kind:'nose'});assert.ok(model27(f).impact);
 c.s.t+=4;assert.equal(model27(f).impact,'');
 c.s.t+=19;assert.equal(f.returns,null);
 f.setRate(64);assert.equal(f.target,plan.touch-12);
 for(const route of ['direct','scenic'])assert.equal(sample(route).f.returns,null);
});

test('translation, lens selection, saved record pagination and live view leave the core alone',()=>{
 const {ctx,c,d,f}=sample(),a=stamp27(c);
 for(const k of keys27)for(const lang of ['en','zh-Hans','es'])assert.ok(speech27(k,lang),k);
 ctx.state={};f.beacon.hide=()=>{};
 f.toggleFeed();assert.ok(f.feed);f.toggleFeed();assert.ok(!f.feed);
 const h=ctx.home24;h.tab='log27';h.paused=true;
 const entries=['ready','launch','climb','ascent','airborne','hold','final','contact','loaded','shutdown','parked','atc-park'];
 d.events=entries.map((kind,i)=>({kind,tick:50*i,prop:c.s.prop-i}));
 const read=()=>menu27(h,{buttons:Array.from({length:5},()=>({id:'tab'}))}).buttons;
 assert.equal(read().length,17);
 assert.ok(read().some(b=>b.title===speech27('shutdown')));
 f.command(h,'older27');assert.ok(read().some(b=>b.title===speech27('launch')));
 f.command(h,'newer27');assert.ok(read().some(b=>b.title===speech27('parked')));
 assert.deepEqual(stamp27(c),a);
});

test('a long parked visit, torn save, invalid history and restored authority',()=>{
 const a=new Ledger27(storage()),x=record();
 x.status='parked';x.state.tick=360010;
 assert.ok(a.write(x));
 x.visitor.p.z=1e7;assert.equal(a.write(x),false);
 assert.equal(a.retire('other'),false);assert.ok(a.retire(x.id));
 assert.equal(a.open,null);assert.equal(a.read().status,'ended');
 const {f,d}=sample();d.parked=true;d.supports=()=>true;
 f.rebuilding=true;assert.ok(!f.settled&&f.gate);
 f.rebuilding=false;f.retired=true;assert.ok(!f.settled&&f.gate);
 f.retired=false;assert.ok(f.settled);
 for(const cmd of ['crew','guard','flaps','reset','return','tv','scene-runway','task-dock','hover','equipment'])
  assert.equal(f.acceptWalkCommand(cmd),false);
 for(const cmd of ['walk','sound','faster','slower','quality'])assert.ok(f.acceptWalkCommand(cmd))
});

test('live and recorded views never share the swimmer’s audio',()=>{
 const {f,c,ctx,d}=sample(),h=ctx.home24;
 d.parked=true;d.supports=()=>true;ctx.state={};
 h.pass={playing:true,stop(){this.playing=false}};f.beacon.hide=()=>{};
 f.toggleFeed();assert.ok(f.feed&&!h.pass.playing);
 assert.equal(f.command(h,'show'),false);assert.ok(!f.feed);
 assert.equal(c.s.t,0)
});

test('only the newest owner of a shared journal can open the boarding rail',()=>{
 const s=sample(),a=s.f,disk=storage();
 a.ledger=new Ledger27(disk);
 s.ctx.home24.interrupt=()=>{s.ctx.home24.paused=true};
 assert.ok(a.keep());
 const b=new Ledger27(disk);
 assert.ok(b.write({...b.open,status:'parked'}));
 assert.equal(a.recover(),false);
 assert.notEqual(a.ledger.text,b.text);
 s.d.parked=true;s.d.supports=()=>true;s.ctx.walk.v={on:true,core:{o:{aboard:1,craft:1}}};
 a.release(true);assert.ok(!a.boarded&&a.retired&&a.gate);
 assert.ok(s.ctx.home24.area.bad&&s.ctx.home24.paused);
 assert.equal(b.read().status,'parked');
});

test('two short frames preserve exactly one XR snap or pointer delta',()=>{
 const {f,ctx,d}=sample(),h=ctx.home24;d.ready=true;
 const p=h.area.p,y=p.yaw,u=p.pitch;
 f.runArea(h,.011,{snap:Math.PI/6,tilt:.11},false);assert.equal(p.yaw,y);
 f.runArea(h,.011,{},false);f.runArea(h,.02,{},false);
 assert.ok(Math.abs(p.yaw-y-Math.PI/6)<1e-8&&Math.abs(p.pitch-u-.11)<1e-8);
 f.runArea(h,.009,{snap:.6},false);f.runArea(h,0,{},true);
 f.runArea(h,.02,{},false);assert.ok(Math.abs(p.yaw-y-Math.PI/6)<1e-8)
});

test('camera action takes priority over a nearby elevator, while restore has no boarding cue',()=>{
 const {f,ctx,d}=sample(),h=ctx.home24;
 h.area.actions=()=>['suite','lobby'];h.resume=()=>{};f.feed=true;
 assert.ok(f.command(h,'use'));assert.equal(f.rate,64);
 f.rebuilding=true;f.rebuild={state:{tick:90022}};d.parked=true;d.supports=()=>true;
 const m=model27(f);assert.ok(!m.parked&&f.gate&&m.label===speech27('rebuilding'));
});

test('closing a remote visit cannot board a ship from the swimming pool',()=>{
 const {ctx,d,f}=sample();
 d.parked=true;d.supports=()=>true;
 const h=ctx.home24;h.foot=false;h.interrupt=()=>{h.paused=true};
 assert.ok(f.settled);assert.ok(f.command(h,'exit'));
 assert.equal(h.tab,'end27');assert.ok(h.paused);
 f.release(true);assert.ok(f.active&&!f.boarded);
 h.foot=true;assert.equal(f.command(h,'exit'),false);
 assert.ok(f.active&&!f.boarded)
});

for(const [kind,file] of [['WASM',built],['portable',resolve(dirname(built),'orbit_core_plain.js')]]){
 test(kind+' cannot install a DFW aircraft on the Ring, then binds the deck pose once without resetting the walker',async()=>{
  const c=await vessel(file),w=new WalkCore(c.m);
  c.m._oc_world(1);c.read();w.reset(PLACE.floor);
  assert.ok(w.o.open&&!w.o.craft);assert.equal(c.m._oc_walk_accept27(),0);
  w.controls({heading:1,pitch:-.13,fwd:1,right:0});w.step(17);
  const before={...w.o};
  start(c,SCENE.deck);c.step(3600);
  assert.ok(c.deck.onDeck&&c.deck.pad===1);
  const fuel=c.s.prop,flight=c.hash();
  assert.equal(c.m._oc_walk_accept27(),1);w.read();
  assert.ok(w.o.craft&&!w.o.aboard);
  for(const k of ['s','c','heading','pitch','h','ground','t'])assert.equal(w.o[k],before[k],k);
  assert.equal(c.m._oc_walk_accept27(),0);
  c.read();assert.equal(c.s.prop,fuel);assert.equal(c.hash(),flight);
 })
}
