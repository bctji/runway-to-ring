// Headless integration through the actual flight, terminal controls and join.
// Only page/input hardware and native authority are stand-ins. No disk state.
import test from 'node:test';
import assert from 'node:assert/strict';
import {Expedition19} from '../src/expedition19.js';
import {planLunar19,startLunar19,readLunar19,advanceLunar19} from '../src/lunar19.js';
import {DRY,EXHAUST,RM} from '../src/lunar-dynamics19.js';
import {Landing22} from '../src/landing22.js';
import {detach22,park22,commit22,climb22,atApron22} from '../src/flight-join22.js';
import {create22,action22,predict22} from '../src/pilot22.js';
import {Engine} from '../src/sound-engine.js';
import {mix,newInputs,newMix} from '../src/sound-mix.js';
import {fakeAudio} from './fake-audio.mjs';

const near=(a,b,t=1e-6)=>assert.ok(Math.abs(a-b)<t,`${a} vs ${b} ±${t}`);
function page(t) {
  const document=new EventTarget();
  document.hidden=false;
  document.querySelector=()=>null;
  const storage=new Map();
  const localStorage={setItem(k,v){storage.set(k,v)},getItem(k){return storage.get(k)??null}};
  for(const [name,value] of Object.entries({document,window:new EventTarget(),localStorage})){
    const old=Object.getOwnPropertyDescriptor(globalThis,name);
    Object.defineProperty(globalThis,name,{configurable:true,value});
    t.after(()=>{if(old)Object.defineProperty(globalThis,name,old);else delete globalThis[name]});
  }
}

function terminal(site='near',guard=false,prop=28483.29413553496) {
  const core={s:{gear:1},guard:{on:guard},read(){},
    m:{_oc_guard(v){core.guard.on=!!v},_oc_lunar19_forfeit(){return 1}}};
  const ctx={core,state:{warp:2,running:0,debt:0,whole:true},
    moon21:{active:false,canPractice:true}};
  const m=new Expedition19(ctx);
  m.plan=planLunar19({site,route:'land',prop,entryMode:'brake-interface',minimumReserve:500});
  assert.equal(m.plan.ok,true,m.plan.reason);
  m.site=site;m.route='land';m.flight=startLunar19(m.plan);m.wait=0;m.result=m.read();
  ctx.moon19={m,show(){},interrupt(){m.running=false},fresh(){}};
  const l=new Landing22(ctx);
  let command={},now=0;
  l.ui={open(){},reset(){},close(){},read(){return command}};
  function run(seconds=60,input={}){
    command=input;
    for(let i=0;i<Math.round(seconds*10)&&l.active&&!l.paused&&l.s.mode==='flying';i++)
      l.advance(.1,now+=100);
    command={};
  }
  function press(id){assert.ok(l.act(id),id+' failed at '+l.s.phase+' / '+l.s.note)}
  function arm(){
    assert.ok(l.arm());
    const dt=l.limit(m,800000);
    m.advance(dt);
    assert.equal(m.result.phase,'descent');
    assert.ok(m.plan.landingTime-m.result.t>=22-1e-6);
    assert.ok(m.plan.landingTime-m.result.t<22.25+1e-6);
    near(m.flight.at,m.flight.s.t,1e-7);
    l.detect(m);
    assert.ok(l.active&&l.paused&&!l.practice);
    assert.equal(l.open('final'),false);
    const r=readLunar19(m.flight),d=m.plan.siteLongitude-r.moonLongitude;
    near(l.s.prop,r.prop);near(l.s.nozzle,r.nozzle);near(l.s.throttle,r.throttle);
    near(l.s.x,(RM+r.moonAlt)*Math.sin(d));near(l.s.y,(RM+r.moonAlt)*Math.cos(d)-RM);
    near(l.s.vx,r.moonRadial*Math.sin(d)-r.groundSpeed*Math.cos(d));
    near(l.s.vy,r.moonRadial*Math.cos(d)+r.groundSpeed*Math.sin(d));
    assert.equal(l.s.z,0);assert.equal(l.s.vz,0);
  }
  return {l,m,ctx,run,press,arm};
}

function parked(l,m){
  assert.equal(l.s.mode,'landed',JSON.stringify(l.s.contact));
  assert.ok(l.canContinue&&l.canEVA);
  assert.ok(atApron22(l.s));
  const before=structuredClone(m.flight);
  const preview=park22(m,l.mark,l.s);
  assert.ok(preview.ok&&preview.returnable,preview.reason);
  assert.equal(preview.proof.hit,l.mark.t+l.s.elapsed);
  assert.ok(preview.to>=preview.proof.hit+preview.proof.taxi-1e-6);
  assert.deepEqual(before,m.flight);
  near(preview.prop,l.s.prop);
  assert.ok(l.act('continue'));
  assert.equal(l.act('continue'),false);
  assert.equal(commit22(m,preview,l.s),false);
  assert.ok(!l.active&&m.owns&&!m.running);
  assert.equal(m.result.phase,'surface');
  near(m.result.prop,l.s.prop);
  near(m.result.reserve,preview.budget);near(m.plan.reserve,preview.budget);
  near(m.plan.events.at(-1).prop,preview.budget);
  const arrived=m.result.events.filter(e=>e.kind==='touchdown');
  assert.equal(arrived.length,1);
  near(arrived[0].t,preview.proof.hit);
  near(arrived[0].prop,l.s.prop);
  assert.deepEqual(arrived[0].local,l.s.contact);
  const film=m.landingFilm22;
  assert.ok(film.length>10&&film.length<330);
  near(film.at(-1)[0],0);near(film.at(-1)[1],l.s.x);near(film.at(-1)[7],l.s.z);
  for(let i=1;i<film.length;i++)assert.ok(film[i][0]>film[i-1][0]);
}

function entry(p){
  const {l,m,run,press}=p;
  const origin=m.flight,prop=m.result.prop;
  assert.ok(l.canLaunch&&l.open('depart'));
  near(m.flight.s.t,m.flight.at,1e-8);near(l.mark.t,m.plan.launchTime,1e-8);
  assert.equal(l.s.mode,'landed');near(l.s.prop,prop);
  near(l.s.y,3);near(l.s.vx,0);near(l.s.vy,0);near(l.s.vz,0);
  assert.ok(l.paused&&!l.canContinue);
  press('launch');run(3);
  assert.ok(l.s.mode==='flying'&&l.s.y>15&&l.s.y<60&&l.s.vy>5);
  assert.ok(l.s.launchArmed&&l.s.prop<prop);
  near(m.result.prop,prop);near(m.result.t,m.plan.launchTime,1e-8);
  run();
  assert.equal(l.s.mode,'departed');assert.ok(l.canContinue&&l.s.prop<prop);
  near(l.s.y,123);
  const before=structuredClone(m.flight);
  const r=climb22(m,l.mark,l.s);
  assert.ok(r.ok&&r.returnable,r.reason);
  assert.deepEqual(before,m.flight);
  assert.ok(r.proof.peak<1&&r.proof.lowest>65);
  assert.ok(r.proof.error<1e-4&&r.proof.miss<1e-5&&r.proof.refinement<.01);
  assert.ok(r.proof.spent>0&&r.prop<l.s.prop);
  near(r.proof.spent,l.s.prop-r.prop);
  press('continue');
  assert.equal(commit22(m,r,l.s),false);
  assert.equal(m.flight,origin);assert.equal(m.result.phase,'ascent');
  near(m.flight.s.t,m.flight.at,1e-5);near(m.result.prop,r.prop);
  m.advance(710000);
  const actual=readLunar19(m.flight);
  const reference=advanceLunar19(startLunar19(m.plan),710000);
  assert.ok(actual.done&&actual.success&&!m.lost);
  assert.equal(actual.phase,'entry');
  assert.equal(actual.handoff.phase,'entry');
  near(actual.earthAlt,120000,1e-3);
  near(actual.prop,r.budget);near(actual.prop,actual.handoff.prop);
  near(actual.reserve,r.budget);near(m.plan.reserve,r.budget);near(m.plan.events.at(-1).prop,r.budget);
  near(actual.prop,(DRY+m.plan.prop)*Math.exp(-actual.dv/EXHAUST)-DRY);
  assert.ok(actual.prop>=actual.minimumReserve);
  for(const k of ['heatLoad','heatFlux','peakHeat','peakLoad','peakQ','tas','distanceToGo']){
    assert.ok(Number.isFinite(actual.handoff[k])&&actual.handoff[k]>0,k);
    near(actual.handoff[k],reference.handoff[k],1e-5);
  }
  assert.ok(actual.handoff.verticalSpeed<0);
  assert.equal(m.log.filter(e=>e.event==='touchdown').length,1);
  assert.equal(m.log.filter(e=>e.event==='orbit join').length,1);
  return actual;
}

for(const site of ['near','far']){
  test(site+' · frozen canonical step, paid hover, crew landing, climb and 120 km interface',t=>{
    page(t);
    const p=terminal(site),{l,m,arm,run,press}=p;
    arm();
    const initial=structuredClone(m.flight);
    press('hover');run(25);
    assert.equal(l.s.phase,'hold');
    assert.ok(l.s.spent>100&&Math.hypot(l.s.vx,l.s.vy,l.s.vz)<.1);
    assert.deepEqual(m.flight,initial);
    press('menu');
    const paused=structuredClone(l.s);
    for(let i=0;i<8;i++)l.advance(.1,30000+i*100);
    assert.deepEqual(l.s,paused);
    press('crew');run();
    assert.ok(!l.s.guard&&!l.s.taken);
    parked(l,m);
    const actual=entry(p);
    assert.ok(actual.prop>800&&actual.prop<900);
  });
  test(site+' · the same cut on a real flight with Guard off and on',t=>{
    page(t);
    const lost=terminal(site,false),saved=terminal(site,true);
    for(const p of [lost,saved]){
      p.arm();
      p.press('manual');p.run(50,{throttle:0});
    }
    assert.deepEqual(lost.l.mark.start,saved.l.mark.start);
    assert.equal(lost.l.s.mode,'crashed');
    assert.equal(lost.l.act('retry'),false);
    assert.equal(lost.l.act('continue'),false);
    assert.equal(lost.l.act('eva'),false);
    assert.equal(park22(lost.m,lost.l.mark,lost.l.s).ok,false);
    assert.equal(lost.m.result.phase,'descent');
    assert.equal(lost.l.act('exit'),false);
    lost.press('exit');
    assert.equal(lost.m.owns,false);
    const evidence=JSON.parse(localStorage.getItem('runway-to-ring.terminal.last-loss.v22'));
    assert.equal(evidence.mode,'crashed');near(evidence.prop,lost.l.s.prop);
    near(evidence.elapsed,lost.l.s.elapsed);near(evidence.contact.sink,lost.l.s.contact.sink);
    assert.equal(saved.l.s.mode,'landed');
    assert.ok(saved.l.s.taken&&!saved.l.s.guardLost);
    assert.ok(saved.l.alerts.some(v=>v.active));
    const proof=saved.l.s.guardProof;
    near(proof.loss.elapsed,lost.l.s.elapsed);
    near(proof.loss.contact.sink,lost.l.s.contact.sink);
    near(proof.recovery.prop,saved.l.s.prop);
    assert.ok(saved.l.s.spent>lost.l.s.spent);
    parked(saved.l,saved.m);
    entry(saved);
  });
}

test('A survey landing can only rejoin after a powered hop back to the marked apron',t=>{
  page(t);
  const {l,m,run,press,arm}=terminal();
  arm();press('next');press('crew');run();
  assert.equal(l.s.mode,'landed');assert.ok(Math.hypot(l.s.x,l.s.z)>50);
  assert.ok(!l.canContinue&&!l.canEVA);
  assert.equal(l.act('continue'),false);
  assert.equal(l.act('launch'),false);
  assert.equal(park22(m,l.mark,l.s).ok,false);
  const fuel=l.s.prop;
  press('lift');run(18);press('home');press('crew');run();
  assert.ok(l.s.prop<fuel-80);
  parked(l,m);
});

test('Guard exercise rehearsal and retries preserve the owned expedition and its clocks',t=>{
  page(t);
  const {l,m,run,press}=terminal();
  const before=structuredClone(m.flight);
  assert.ok(l.open('danger'));
  const initial=structuredClone(l.s);
  press('resume');run();
  assert.equal(l.s.mode,'crashed');
  press('retry');assert.deepEqual(l.s,initial);
  press('guard');press('resume');run();
  assert.equal(l.s.mode,'landed');assert.equal(l.act('continue'),false);
  press('exit');assert.deepEqual(m.flight,before);
});

test('Receipts cannot leave their own branch, be reused or supersede an ongoing liftoff',t=>{
  page(t);
  const {l,m,press,run,arm}=terminal();
  arm();press('crew');run();
  const other=terminal();other.arm();
  const receipt=park22(m,l.mark,l.s);
  assert.ok(receipt.ok);
  assert.equal(commit22(other.m,receipt,l.s),false);
  assert.equal(park22(other.m,l.mark,l.s).ok,false);
  assert.equal(park22(m,{...l.mark,open:false},l.s).ok,false);
  const before=structuredClone(m.flight);
  const moving=structuredClone(l.s);
  assert.ok(action22(moving,'lift'));
  assert.equal(commit22(m,receipt,moving),false);
  assert.equal(commit22(m,receipt,{...l.s,prop:l.s.prop-1}),false);
  assert.equal(commit22(m,receipt,{...l.s,elapsed:l.s.elapsed+1}),false);
  assert.equal(commit22(m,receipt,{...l.s,x:1.5}),false);
  assert.deepEqual(before,m.flight);
  assert.ok(commit22(m,receipt,l.s));
  const after=structuredClone(m.flight);
  assert.equal(commit22(m,receipt,l.s),false);
  assert.deepEqual(after,m.flight);
});

test('A dry branch has no supported receipt. Insufficient return reserve cannot be committed',t=>{
  page(t);
  const {l,m,arm,press,run}=terminal('near',false,27630);
  arm();
  const before=structuredClone(m.flight);
  const mark=detach22(m);
  const dry=predict22(create22({...mark.start,prop:0,pilot:'manual',guard:true}));
  assert.equal(dry.mode,'crashed');assert.equal(dry.reason,'dry');assert.equal(dry.prop,0);
  assert.equal(park22(m,mark,dry).ok,false);
  press('hover');run(25);press('crew');run();
  assert.equal(l.s.mode,'landed');
  const insufficient=park22(m,l.mark,l.s);
  assert.ok(!insufficient.returnable&&insufficient.budget<m.flight.minimumReserve);
  assert.equal(l.act('continue'),false);
  assert.equal(commit22(m,insufficient,l.s),false);
  assert.deepEqual(m.flight,before);
});

for(const [hz,danger] of [[50,false],[30,true],[72,true],[90,true]]){
test(hz+' Hz · one cockpit touchdown reaches the cabin mixer and decays while parked',t=>{
  page(t);
  const {ctx,l,press,arm}=terminal();
  const {ac,sent}=fakeAudio();ac.state='running';
  const engine=new Engine(ac,{fine:false,wait:true});
  engine.apply(mix(Object.assign(newInputs(),{volume:.6,warp:1,muted:0}),newMix()),0,true);
  ctx.sound={engine,on:true,volume(){return .6}};
  if(danger)assert.ok(l.open('danger',{guard:true}));
  else arm();
  press('camera');assert.equal(l.camera,'cockpit');
  press(danger?'resume':'crew');
  let before,frame=0;
  const tick=()=>{
    ac.currentTime=++frame/hz;
    l.advance(1/hz,frame*1000/hz);
  };
  for(let j=0;j<hz*40&&l.s.mode==='flying';j++){
    before=sent.length;tick();
  }
  assert.equal(l.s.mode,'landed');assert.ok(l.paused);
  assert.equal(l.s.taken,danger);
  const impacts=()=>sent.slice(before).filter(([op,power])=>op==='ramp'&&power>1);
  assert.ok(l.voice.touch&&l.voice.live);
  assert.equal(impacts().length,1);
  for(let i=0;i<hz*.35;i++)tick();
  assert.equal(impacts().length,1);
  assert.ok(!l.voice.live);
  l.voice.dispose();
});
}
