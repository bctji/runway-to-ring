// The same controls a walker, pilot and driver receive. No WebGL or flight
// integration required. Run with node --test web/test/moon21-surface.test.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import {MM,RM} from '../src/lunar-dynamics19.js';
import {action21,closeEnough21,context21,create21,height21,nav21,obstacles21,restore21,sites21,snapshot21,step21}
  from '../src/moon21.js';

const value=(a,b,e=1e-6)=>assert.ok(Math.abs(a-b)<e,a+' ≠ '+b);
function run(s,seconds,input={},hz=10) {
  const frames=Math.round(seconds*hz);
  for(let i=0;i<frames;i++) step21(s,input,1/hz);
}
function use(s,expected) {
  assert.equal(context21(s),expected);
  assert.ok(action21(s,'use'),expected+' → '+s.note);
}
function resume(s) {
  const next=restore21(JSON.parse(JSON.stringify(snapshot21(s))));
  assert.deepEqual(next,s);
  return next;
}
function depart(site,hz=10) {
  const s=create21(site);
  assert.equal(nav21(s).id,'cache');
  assert.equal(closeEnough21(s,'cache'),false);
  assert.equal(closeEnough21(s,'board'),true);
  s.yaw=-Math.PI/3;
  run(s,3.3,{forward:1},hz);
  run(s,.7,{},hz);
  assert.equal(closeEnough21(s,'cache'),true);
  use(s,'cache');
  use(s,'rover');
  assert.equal(s.note,'deploy');
  use(s,'rover');
  assert.equal(s.mode,'rover');
  return s;
}
function survey(site,hz=10) {
  const s=depart(site,hz);
  assert.deepEqual(nav21(s),{id:'sample',x:10,z:-65});
  run(s,6.8,{forward:1},hz);
  assert.ok(s.rover.speed>7.8 && s.rover.power<1);
  assert.equal(action21(s,'rover'),false);
  assert.equal(s.note,'brake');
  run(s,4.2,{brake:true},hz);
  assert.equal(s.rover.speed,0);
  assert.equal(s.note,'brake'); // No impact with outcrop.
  assert.ok(s.rover.travel>47 && s.rover.travel<49);
  value(s.y,height21(s.x,s.z,s.site));
  use(s,'rover');
  assert.equal(s.note,'park');
  use(s,'sample');
  assert.deepEqual(s.picked,['r1']);
  for (const id of ['science','solar','beacon','habitat']) use(s,id);
  return s;
}
for (const site of ['near','far']) {
  test(site+' · one complete excursion, reverse lane stays open, persistence isolated',()=>{
    const s=survey(site);
    value(s.elapsed,15);
    assert.equal(s.samples,1);
    assert.equal(nav21(s).id,'board');
    assert.ok(s.tracks.some(t=>t.id==='wheel') && s.tracks.some(t=>t.id==='left'));
    assert.ok(s.power<1 && s.oxygen<1);
    for (const b of s.builds) {
      value(b.y,height21(b.x,b.z,s.site));
      assert.ok(Math.hypot(b.x,b.z)>24);
    }
    const pack=resume(s);
    assert.equal(action21(pack,'solar'),false);
    assert.equal(pack.note,'used');
    assert.equal(action21(pack,'sample'),false);
    assert.equal(pack.samples,1);
    use(pack,'rover');
    run(pack,16.6,{forward:-1});
    run(pack,2,{brake:true});
    value(pack.rover.z,-13.4,.18);
    use(pack,'rover');
    pack.yaw=Math.PI/2;
    run(pack,4.3,{forward:1});
    run(pack,1);
    use(pack,'board');
    value(pack.elapsed,38.9);
    assert.equal(pack.mode,'boarded');
    assert.equal(nav21(pack),null);
    assert.equal(pack.tracks.length,320);
    const frozen=resume(pack);
    run(pack,2,{jump:true,forward:1});
    assert.equal(action21(pack,'recover'),false);
    assert.deepEqual(pack,frozen);
    const next=create21(site,frozen);
    assert.deepEqual(next.builds,pack.builds);
    assert.deepEqual(next.rover,pack.rover);
    assert.deepEqual(next.picked,pack.picked);
    assert.deepEqual(next.tracks,pack.tracks);
    assert.equal(next.elapsed,0);
    assert.equal(next.oxygen,1);
    next.builds[0].x+=7;
    next.rover.power=0;
    assert.notDeepEqual(next.builds,frozen.builds);
    assert.notDeepEqual(next.rover,frozen.rover);
    const other=create21(site==='near'?'far':'near',frozen);
    assert.equal(other.rover,null);
    assert.equal(other.samples,0);
    assert.deepEqual(other.builds,[]);
  });
}

test('Controller-rate substeps let the same route brake and build at 60, 72 and 90 Hz',()=>{
  for (const hz of [60,72,90]) {
    const s=survey('far',hz);
    assert.equal(s.builds.length,4);
    assert.ok(Math.abs(s.z+61.84)<.4);
    resume(s);
  }
});

test('Gravity and edge-triggered jump, no mid-flight steering or repeat from held button',()=>{
  const s=create21(), g=MM/(RM*RM);
  run(s,1,{jump:true});
  value(s.vy,2.2-g);
  value(s.y,2.2-g/2);
  assert.ok(!s.grounded);
  assert.equal(action21(s,'jump'),false);
  assert.equal(action21(s,'board'),false);
  const saved=resume(s);
  run(s,2.4,{jump:true,forward:1});
  run(saved,2.4,{jump:true,forward:1});
  assert.deepEqual(saved,s);
  assert.ok(s.grounded && s.vy===0);
  run(s,.1);
  run(s,.1,{jump:true});
  assert.ok(!s.grounded && s.vy>1);
});

test('Level hold, powered climb, dry coast, hard landing and safe ladder retrieval',()=>{
  const s=create21();
  assert.ok(action21(s,'jet'));
  run(s,4);
  assert.ok(s.y>=1.3 && s.y<=2 && Math.abs(s.vy)<.1);
  assert.ok(s.prop<.96 && s.thrust>0);
  run(s,2,{vertical:1});
  assert.ok(s.y>7);
  s.prop=.0001;
  run(s,.1,{vertical:1});
  assert.equal(s.mode,'walk');
  assert.equal(s.note,'dry');
  assert.equal(s.prop,0);
  assert.equal(s.thrust,0);
  assert.equal(action21(s,'jet'),false);
  const hot=s.heat;
  run(s,9);
  assert.ok(s.grounded && s.heat>hot);
  assert.equal(s.note,'impact');
  const air=s.oxygen;
  assert.ok(action21(s,'recover'));
  assert.equal(s.oxygen,air);
  assert.equal(s.prop,0);
  use(s,'board');
  resume(s);
});

test('A charged pack can cross a boulder. Walking hits its footprint, descending finds its top',()=>{
  const s=create21(), rock=obstacles21('near')[0];
  Object.assign(s,{x:rock.x-rock.r-2,z:rock.z,yaw:0});
  s.y=height21(s.x,s.z);
  run(s,2,{forward:1});
  assert.ok(s.x<rock.x-rock.r);
  assert.ok(action21(s,'jet'));
  run(s,1.7,{vertical:1});
  run(s,.78,{forward:.35},100);
  run(s,2,{brake:true});
  assert.ok(s.y>height21(rock.x,rock.z)+rock.h);
  assert.ok(Math.hypot(s.x-rock.x,s.z-rock.z)<rock.r);
  assert.ok(action21(s,'jet'));
  run(s,5);
  assert.ok(s.grounded);
  value(s.y,height21(rock.x,rock.z)+rock.h);
  run(s,2,{forward:1});
  run(s,2);
  assert.ok(s.grounded && s.x>rock.x+rock.r);
  value(s.y,height21(s.x,s.z));
  resume(s);
});

test('Radius, elevation, ship and occupied rover are solid. Only real elapsed time costs supplies',()=>{
  const s=create21(), initial=snapshot21(s);
  for (const dt of [0,-1,NaN,Infinity]) step21(s,{jump:true,forward:1},dt);
  assert.deepEqual(s,initial);
  step21(s,{turn:NaN,forward:Infinity},5);
  value(s.elapsed,.1);
  run(s,6,{forward:1,fast:true});
  assert.ok(s.z<-2.5 && s.z>-3);
  Object.assign(s,{x:599,z:0,yaw:0,y:height21(599,0)});
  run(s,1,{forward:1});
  assert.ok(s.x<=600 && s.x>599.9);
  assert.equal(s.note,'edge');
  action21(s,'jet');
  run(s,18,{vertical:1});
  assert.ok(s.y-height21(s.x,s.z)<=42.00001);
  assert.equal(s.note,'edge');
  resume(s);
  const t=depart();
  run(t,5,{forward:-1});
  assert.ok(t.z<-9 && t.z>-10);
  assert.ok(action21(t,'recover'));
  assert.equal(t.rover.speed,0);
  assert.equal(t.mode,'walk');
  use(t,'board');
});

test('Supply ownership, nearby hand sample, survey dependencies and recharge at the finished base',()=>{
  const s=create21();
  assert.equal(action21(s,'solar'),false);
  assert.equal(s.note,'inspect');
  assert.equal(action21(s,'cache'),false);
  Object.assign(s,{x:18.5,z:-13,yaw:-Math.PI/3});
  assert.ok(action21(s,'cache'));
  assert.equal(action21(s,'science'),false);
  assert.equal(s.note,'rock');
  assert.equal(action21(s,'beacon'),false);
  assert.equal(s.note,'grid');
  run(s,1.7,{forward:1}); run(s,.7);
  use(s,'sample');
  assert.deepEqual(s.picked,['r0']);
  assert.ok(action21(s,'science'));
  assert.ok(action21(s,'solar'));
  assert.equal(action21(s,'habitat'),false);
  assert.equal(s.note,'survey');
  assert.ok(action21(s,'beacon'));
  assert.ok(action21(s,'habitat'));
  resume(s);
  const t=survey('near');
  t.power=.4; t.heat=.7; t.rover.power=.4;
  run(t,4);
  assert.ok(t.power>.45 && t.rover.power>.44 && t.heat<.61);
  assert.ok(t.oxygen<1);
});

test('Empty rover battery, safe return on oxygen or time, partial stay never overshoots',()=>{
  const s=depart('far');
  s.rover.power=1e-7;
  run(s,2,{forward:1});
  assert.equal(s.rover.power,0);
  assert.equal(s.rover.speed,0);
  use(s,'rover');
  assert.equal(action21(s,'rover'),false);
  assert.equal(s.note,'battery');
  s.oxygen=.000001;
  run(s,.1);
  assert.equal(s.mode,'boarded');
  assert.equal(s.note,'reserve');
  resume(s);
  const t=depart();
  t.limit=t.elapsed+.237;
  run(t,1,{forward:1});
  assert.equal(t.note,'timeout');
  assert.equal(t.mode,'boarded');
  assert.equal(t.rover.speed,0);
  assert.equal(t.elapsed,t.limit);
  resume(t);
});

test('Terrain and inventory are deterministic, site-specific and independent of graphics',()=>{
  assert.equal(height21(17,9),0);
  assert.equal(height21(-17,-9,'far'),0);
  assert.notEqual(height21(80,18,'near'),height21(80,18,'far'));
  assert.notDeepEqual(sites21('near').rocks,sites21('far').rocks);
  for (const site of ['near','far']) {
    const rocks=obstacles21(site);
    assert.ok(rocks.length>100 && Object.isFrozen(rocks));
    assert.ok(rocks.every(r=>Math.hypot(r.x,r.z)>24+r.r));
    assert.equal(rocks,obstacles21(site));
  }
});

test('Malformed, out-of-range, duplicate, unsupported and impossible snapshots fail closed',()=>{
  const s=survey('far');
  for (const bad of [null,undefined,[],{},'near',true]) assert.equal(restore21(bad),null);
  for (const tamper of [
    t=>t.version++,t=>t.site='near',t=>t.site='dark',t=>t.y+=1,t=>t.x=NaN,t=>t.mode='rover',
    t=>t.grounded=1,t=>t.prop=1.1,t=>t.heat=Infinity,t=>t.limit=1801,t=>t.elapsed=1900,
    t=>t.picked[0]='r9',t=>t.picked.push('r1'),t=>t.samples=2,t=>t.inspected=false,
    t=>t.builds[1].id='science',t=>t.builds[2].id='toString',t=>t.builds[2].y++,
    t=>t.builds.splice(2,1),t=>t.builds[1]={...t.builds[0],id:'solar'},
    t=>t.rover.travel=NaN,t=>t.rover.speed=1,t=>t.rover=null,t=>t.rover.power=-1,t=>t.rover.x=900,
    t=>t.tracks[0].id='foot',t=>t.tracks.length=330,t=>t.tracks[0].x='2',t=>t.note='bogus',
    t=>t.builds[1]=null,t=>t.rover.yaw='0',t=>t.stride=-1,t=>t.injected=true,
  ]) {
    const edit=snapshot21(s);
    tamper(edit);
    assert.equal(restore21(edit),null,String(tamper));
  }
  resume(s);
});

test('Every jet frame, transition edge and moving or parked rover survives an exact JSON round trip',()=>{
  for (const site of ['near','far']) {
    const s=create21(site);
    for (const [id,cmd,n] of [
      ['jump',{},12],
      ['jet',{vertical:1,forward:.5,right:.2},25],
      [null,{vertical:0,turn:.7},22],
      ['jet',{},130],
      ['jet',{brake:true},40],
      [null,{vertical:-1},80],
      ['recover',{},1],
    ]) {
      if (id) {assert.ok(action21(s,id),id); resume(s);}
      for (let i=0;i<n;i++) {step21(s,cmd,.05);resume(s);}
    }
    const r=depart(site);
    for (const [cmd,n] of [[{forward:1},40],[{brake:true},30],[{forward:-1},32],[{brake:true},25]]) {
      for (let i=0;i<n;i++) {step21(r,cmd,.05);resume(r);}
    }
    use(r,'rover'); resume(r);
  }
});

test('Even when plugged in, an exhausted suit or zero stop time returns without one extra step',()=>{
  for (const exhausted of [{power:0},{heat:1},{oxygen:0}]) {
    const s=survey('near');
    Object.assign(s,exhausted);
    const t=s.elapsed;
    step21(s,{jump:true},.1);
    assert.equal(s.elapsed,t);
    assert.equal(s.mode,'boarded');
    assert.equal(s.note,'reserve');
    resume(s);
  }
  const s=create21();
  s.limit=0;
  step21(s,{forward:1},.1);
  assert.equal(s.mode,'boarded');
  assert.equal(s.note,'timeout');
  assert.equal(s.elapsed,0);
  resume(s);
  const full=create21();
  run(full,1800);
  assert.equal(full.elapsed,1800);
  assert.equal(full.mode,'boarded');
  assert.equal(full.note,'timeout');
});

test('A later visit uses the installed beacon to locate the outpost before returning home',()=>{
  const old=survey('far');
  action21(old,'recover'); use(old,'board');
  const s=create21('far',old), beacon=s.builds.find(b=>b.id==='beacon');
  assert.deepEqual(nav21(s),{id:'beacon',x:beacon.x,z:beacon.z});
  resume(s);
  Object.assign(s,{x:12.6,z:-61.84,y:height21(12.6,-61.84,'far')});
  step21(s,{},.1);
  assert.equal(nav21(s).id,'board');
  resume(s);
});
