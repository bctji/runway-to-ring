// Headless boundary tests. The actual planar flight, descent recorder,
// surface world, time gate and site storage run without WebGL or a headset.
// A neutral controls adapter, page events and an in-memory device stand in
// for the browser. The native departure and return have their own suites.
import test from 'node:test';
import assert from 'node:assert/strict';
import {Field21} from '../src/field21.js';
import {Expedition19} from '../src/expedition19.js';
import {planLunar19,startLunar19,advanceLunar19} from '../src/lunar19.js';
import {CAP} from '../src/lunar-dynamics19.js';
import {encode21,decode21} from '../src/site-save21.js';
import {nav21} from '../src/moon21.js';

function page(t) {
  const rows=new Map();
  const storage={
    getItem(k){return rows.get(k)??null;},
    setItem(k,v){rows.set(k,v);}
  };
  const globals={window:new EventTarget(),document:new EventTarget(),localStorage:storage};
  for (const [name,value] of Object.entries(globals)) {
    const old=Object.getOwnPropertyDescriptor(globalThis,name);
    Object.defineProperty(globalThis,name,{configurable:true,value});
    t.after(()=>{
      if (old) Object.defineProperty(globalThis,name,old);
      else delete globalThis[name];
    });
  }
  return storage;
}
function pilot(site) {
  const core={depot17:{open:false},deck:{onDeck:true},ringAir:{open:true},s:{},surface17:{}};
  const ctx={core,state:{warp:2,running:0,debt:0}};
  const m=new Expedition19(ctx);
  m.site=site;
  ctx.moon19={m,interrupt(){m.running=false;},show(){}};
  const field=ctx.moon21=new Field21(ctx);
  let command={}, now=0;
  field.ui={open(){},close(){},reset(){},read(){return command;}};
  const run=(n,input={})=>{
    command=input;
    for (let i=0;i<n;i++) {
      if (!field.active) break;
      field.advance(.1,now+=100);
    }
    command={};
  };
  const press=(id='use')=>assert.ok(field.act(id),id+' → '+field.s?.note);
  return {field,m,run,press};
}
function landing(m,remaining=1800) {
  const plan=planLunar19({site:m.site,route:'land',entryMode:'brake-interface',prop:CAP,departureDv:300});
  assert.ok(plan.ok,plan.reason);
  m.plan=plan;
  m.route='land';
  m.flight=startLunar19(plan);
  m.wait=0;
  m.advance(plan.launchTime-remaining);
  assert.equal(m.result.phase,'surface');
  return m.result;
}
function start(field,practice=false) {
  assert.ok(field.start(practice));
  const t=field.s.elapsed;
  for (let i=0;i<5;i++) field.advance(0,0);
  assert.equal(field.s.elapsed,t);
}
function build({field,run,press}) {
  run(1,{snap:-5*Math.PI/6,forward:1});
  run(32,{forward:1});
  run(7);
  for (const note of ['cache','deploy','drive']) {
    press(); assert.equal(field.s.note,note);
  }
  run(68,{forward:1});
  run(42,{brake:true});
  for (const note of ['park','sample','science','solar','beacon','habitat']) {
    press(); assert.equal(field.s.note,note);
  }
}
for (const site of ['near','far']) {
  test(site+' · landed mission, private replay, survey, reboard and unchanged Earth entry',t=>{
    page(t);
    const p=pilot(site), {m,field:f,run,press}=p;
    const touchdown=landing(m);
    const airplane=m.flight;
    start(f);
    assert.equal(f.s.site,site);
    assert.equal(f.start(true),false);
    assert.ok(f.film?.length>5);
    const tape=JSON.stringify(f.film);
    const before=structuredClone(f.s);
    press('replay');
    assert.deepEqual(f.s,before);
    run(3);
    press('replay');
    assert.equal(JSON.stringify(f.film),tape);
    assert.equal(f.replayTime,null);
    assert.ok(Math.abs(f.s.elapsed-.3)<1e-9);
    assert.equal(f.s.samples,0);
    assert.equal(m.result.phase,'surface');
    press('jump');
    run(4);
    window.dispatchEvent(new Event('blur'));
    assert.ok(f.paused && f.saved);
    const paused=structuredClone(f.s), time=m.result.t;
    run(5,{forward:1});
    assert.deepEqual(f.s,paused);
    assert.equal(m.result.t,time);
    press('resume');
    run(29);
    build(p);
    const record=encode21(f.s);
    assert.deepEqual(decode21(record,site),f.s);
    assert.equal(decode21(record,site==='near'?'far':'near'),null);
    const battery=f.s.power,air=f.s.oxygen,elapsed=f.s.elapsed;
    press('save');
    press('recover');
    press('board');
    assert.ok(!f.active && !m.running);
    assert.equal(m.flight,airplane);
    assert.equal(m.result.phase,'surface');
    assert.equal(m.result.prop,touchdown.prop);
    assert.ok(Math.abs(m.result.t-touchdown.t-elapsed)<1e-6);
    start(f);
    assert.equal(f.s.power,battery);
    assert.equal(f.s.oxygen,air);
    assert.deepEqual(f.s.builds,decode21(record,site).builds);
    assert.equal(nav21(f.s).id,'beacon');
    press('board');
    const entry=m.advance(1000000), direct=advanceLunar19(startLunar19(m.plan),1000000);
    assert.ok(entry.done && entry.success && entry.handoff);
    assert.deepEqual(entry.handoff,direct.handoff);
    assert.equal(entry.prop,direct.prop);
    assert.equal(f.start(),false);
    const later=pilot(site);
    // A later arrival has its own shorter clock and fresh provisions.
    // Site objects survive; the previous pilot pose and elapsed time do not.
    landing(later.m,74.5);
    start(later.field);
    assert.equal(later.field.s.mode,'walk');
    assert.equal(later.field.s.elapsed,0);
    assert.ok(later.field.s.limit>73.5 && later.field.s.limit<=74.5);
    assert.equal(later.field.s.oxygen,1);
    assert.equal(later.field.s.power,1);
    assert.deepEqual(later.field.s.picked,['r1']);
    assert.equal(later.field.s.builds.length,4);
    assert.deepEqual(later.field.s.rover,decode21(record,site).rover);
  });

  test(site+' · short remaining stop recalls the pilot with no autonomous liftoff',t=>{
    page(t);
    const {m,field:f,run,press}=pilot(site);
    const landed=landing(m,12);
    start(f);
    press('jet');
    run(34);
    const spent=f.s.prop;
    assert.ok(spent<1);
    press('recover'); press('board');
    start(f);
    assert.equal(f.s.prop,spent);
    run(100,{forward:1});
    assert.equal(f.s.mode,'boarded');
    assert.equal(f.s.elapsed,f.s.limit);
    assert.ok(!f.active && !m.running);
    assert.equal(m.result.phase,'surface');
    assert.equal(m.result.prop,landed.prop);
    assert.ok(m.result.eta>0 && m.result.eta<1);
    assert.ok(!f.landed);
    assert.ok(m.next());
    assert.equal(m.result.phase,'ascent');
  });
}

test('A practice save reopens mid-flight without conferring samples or buildings on a flown mission',t=>{
  page(t);
  const p=pilot('near');
  start(p.field,true);
  build(p);
  p.press('jet');p.run(7,{vertical:1});p.press('save');
  const stage=structuredClone(p.field.s);
  assert.ok(!stage.grounded && stage.samples===1);
  const reload=pilot('near');
  start(reload.field,true);
  assert.deepEqual(reload.field.s,stage);
  const live=pilot('near');
  landing(live.m);
  start(live.field);
  assert.equal(live.field.s.samples,0);
  assert.deepEqual(live.field.s.builds,[]);
  assert.equal(live.field.s.rover,null);
  const other=pilot('far');
  start(other.field,true);
  assert.equal(other.field.s.samples,0);
});

test('A denied write preserves a playable suit, a portable backup and an escape back aboard',t=>{
  const disk=page(t);
  disk.setItem=()=>{throw new Error('quota');};
  const {m,field:f,run,press}=pilot('near');
  landing(m);
  start(f);
  press('jet');run(5);
  assert.equal(f.act('save'),false);
  assert.ok(f.saveError);
  const backup=encode21(f.s);
  assert.deepEqual(decode21(backup,'near'),f.s);
  assert.equal(decode21(backup.slice(0,-8),'near'),null);
  press('recover');press('board');
  assert.ok(!f.active);
  assert.equal(m.result.phase,'surface');
});

test('A same-stop re-entry may not overwrite a survey another tab completed while aboard',t=>{
  page(t);
  const a=pilot('near');
  landing(a.m);
  start(a.field);
  a.press('jet'); a.run(10); a.press('recover'); a.press('board');
  const firstPack=a.field.s.prop;
  const b=pilot('near');
  landing(b.m);
  start(b.field);
  build(b); b.press('recover'); b.press('board');
  const newer=structuredClone(b.field.s);
  start(a.field);
  assert.equal(a.field.s.prop,firstPack);
  a.press('board');
  const check=pilot('near');
  landing(check.m);
  start(check.field);
  assert.deepEqual(check.field.s.builds,newer.builds);
  assert.deepEqual(check.field.s.picked,newer.picked);
  assert.deepEqual(check.field.s.rover,newer.rover);
});

test('Hiding the page freezes both clocks and keeps the pause latched through visibility recovery',t=>{
  page(t);
  const {m,field:f,run,press}=pilot('far');
  landing(m,55);
  start(f);
  press('jet'); run(4,{vertical:1});
  const snapshot=structuredClone(f.s), vehicle=structuredClone(m.result);
  document.hidden=true;
  document.dispatchEvent(new Event('visibilitychange'));
  assert.ok(f.paused && f.saved);
  run(5,{forward:1,vertical:-1});
  document.hidden=false;
  document.dispatchEvent(new Event('visibilitychange'));
  run(6,{forward:1,vertical:-1});
  assert.deepEqual(f.s,snapshot);
  assert.deepEqual(m.result,vehicle);
  press('resume'); run(2);
  assert.ok(f.s.elapsed>snapshot.elapsed && m.result.t>vehicle.t);
  assert.ok(Math.abs((m.result.t-vehicle.t)-(f.s.elapsed-snapshot.elapsed))<1e-6);
});
