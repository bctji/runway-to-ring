// Read-only transfer-window projection and ideal director pose. MIT.
import test from 'node:test';
import assert from 'node:assert/strict';
import { lunarWindow19, planLunar19, startLunar19, advanceLunar19,
  chooseLunar19, chooseLunarSite19, readLunar19 } from '../src/lunar19.js';
import { RE, PARK, VC, RATE } from '../src/lunar-dynamics19.js';

const TAU=2*Math.PI;
const wrap = a=>Math.atan2(Math.sin(a),Math.cos(a));
const dot = (a,b)=>a.reduce((n,x,i)=>n+x*b[i],0);
const near = (v,w,e=1e-8)=>assert.ok(Math.abs(v-w)<e,v+' vs '+w);
function fixture(t,station,phase,elevation) {
  // Orbit in the site E/N plane for this fixture. A fixed housing axis
  // points north. The radial is in general neither east nor north.
  const s = {t,ringE:PARK*Math.cos(station),ringN:PARK*Math.sin(station),ringU:-RE,
    ringAxE:0,ringAxN:1,ringAxU:0,ringRefE:Math.sin(.0443*t),ringRefN:0,ringRefU:Math.cos(.0443*t)};
  const k = {moonE:Math.cos(phase+station)*Math.cos(elevation),
    moonN:Math.sin(phase+station)*Math.cos(elevation),moonU:Math.sin(elevation)};
  return {s,k};
}

test('Ring spin and orbital rate are distinct in a projected lunar launch window', () => {
  const {s,k} = fixture(5162.1,1.713,3.7,-.31);
  const clone = JSON.stringify({s,k});
  for (const earliest of [0,300,1200,2600,12345]) {
    const w = lunarWindow19(s,k,earliest);
    assert.ok(w.ok && w.wait>=earliest && w.wait<earliest+w.synodicPeriod);
    near(w.epoch,s.t+w.wait);
    near(w.moonPhase,3.7);
    near(w.planeOffset,-.31);
    near(w.synodicPeriod,TAU/(VC/PARK-RATE));
    near(wrap(w.moonPhase+(RATE-VC/PARK)*w.wait-w.targetPhase),0);
    near(dot(w.basis.normal,w.basis.radial),0);
    near(dot(w.basis.prograde,w.basis.radial),0);
    near(w.basis.radial[0],Math.cos(1.713+w.wait*VC/PARK));
    near(w.basis.prograde[0],-Math.sin(1.713+w.wait*VC/PARK));
    const p = planLunar19({prop:30000,epoch:w.epoch,route:'free'});
    near(Math.atan2(p.path[0].my,p.path[0].mx),w.targetPhase);
    near(p.epoch,w.epoch);
  }
  assert.equal(JSON.stringify({s,k}),clone);
});
test('a missed readiness window waits for the next moving opportunity', () => {
  const w = lunarWindow19({epoch:42,moonPhase:Math.PI,earliest:600});
  near(w.wait,622.16006063,.00001);
  near(w.waitAfterClear,22.16006063,.00001);
  const next = lunarWindow19({epoch:42,moonPhase:Math.PI,earliest:630});
  near(next.wait,w.wait+w.synodicPeriod);
  near(lunarWindow19({moonPhase:w.targetPhase}).wait,0);
  assert.equal(lunarWindow19({moonPhase:NaN}).ok,false);
  const {s,k} = fixture(300,1,2,.1);
  assert.equal(lunarWindow19(s,k,-1).ok,false);
  assert.equal(lunarWindow19({...s,ringU:0},k).ok,false);
  assert.equal(lunarWindow19(s,{moonE:0,moonN:0,moonU:1}).ok,false);
  assert.equal(lunarWindow19(s,{}).ok,false);
  assert.equal(lunarWindow19(null).ok,false);
});

test('presentation preturns precede ignition, the swivel and wheels support a level lunar stop', () => {
  const p = planLunar19({prop:30000,route:'land',entryMode:'brake',bias:-1});
  const f = startLunar19(p);
  for (const e of p.events.slice(1)) {
    const a=advanceLunar19(f,e.t-.01-f.at);
    const b=advanceLunar19(f,e.t-f.at);
    near(wrap(b.heading-a.heading),0,.005);
    assert.ok(b.gear>=0 && b.gear<=1 && b.nozzle>=0 && b.nozzle<=Math.PI/2);
    if (b.throttle) near(wrap(b.heading+b.nozzle-b.thrustHeading),0);
    else assert.equal(b.thrustHeading,null);
    if (e.kind==='touchdown') {
      assert.equal(b.gear,1);
      near(b.nozzle,Math.PI/2);
      const up = Math.atan2(b.y-b.my,b.x-b.mx);
      near(wrap(b.heading+Math.PI/2-up),0);
    }
  }
  assert.equal(f.success,true);
});

const landing = {prop:30000,route:'land',entryMode:'brake-interface',departureDv:300,minimumReserve:500};
test('two real descent windows give different terrain, Moon motion and Earth visibility', () => {
  const far = planLunar19(landing), nearSide = planLunar19({...landing,site:'near'});
  assert.ok(far.ok && nearSide.ok && far.assessment.safe && nearSide.assessment.safe);
  assert.equal(far.site,'far');
  assert.equal(planLunar19({...landing,site:'north'}).ok,false);
  near(nearSide.descentTime-far.descentTime,1200);
  near(nearSide.landingTime-far.landingTime,1200,.001);
  near(nearSide.siteLongitude*180/Math.PI,43.29845,.0001);
  near(far.siteLongitude*180/Math.PI,104.60718,.0001);
  near(nearSide.earthElevation*180/Math.PI,46.52337,.0001);
  near(far.earthElevation*180/Math.PI,-14.85749,.0001);
  assert.ok(nearSide.required>far.required && nearSide.required-far.required<2);
  assert.ok(nearSide.reserve>1200 && nearSide.reserve<far.reserve);
  near(far.entrySpeed,nearSide.entrySpeed,.00001);
  near(far.entryAngle,nearSide.entryAngle,.00001);
  assert.ok(far.entryTime-nearSide.entryTime>2 && far.entryTime-nearSide.entryTime<4);
  for (const p of [nearSide,far]) {
    const f=startLunar19(p);
    const s=advanceLunar19(f,p.landingTime);
    const expected=p.site==='near';
    assert.equal(s.phase,'surface');
    assert.equal(s.earthVisible,expected);
    assert.equal(s.fullEarthVisible,expected);
    assert.equal(s.earthElevation>0,expected);
    assert.equal(p.earthVisible,expected);
    near(s.earthAngularRadius,Math.asin(RE/s.radius));
    near(s.moonLongitude,p.siteLongitude);
    near(s.earthElevation,p.earthElevation);
    near(s.events.at(-1).sink,.6,.001);
    near(s.events.at(-1).slip,0,.001);
    const vv=advanceLunar19(f,1200);
    near(vv.moonLongitude,s.moonLongitude);
    near(vv.earthElevation,s.earthElevation);
    assert.equal(vv.prop,s.prop);
    const end=advanceLunar19(f,1e6);
    assert.ok(end.success);
    assert.deepEqual(end.events,p.events);
    assert.deepEqual(end.handoff,p.handoff);
  }
});

test('changing lunar site cannot replay, double-charge or retrospectively recover a missed burn', () => {
  const far = planLunar19(landing), nearSide = planLunar19({...landing,site:'near'});
  for (const [a,b] of [[far,nearSide],[nearSide,far]]) {
    const f=startLunar19(a), s=advanceLunar19(f,far.descentTime-1);
    assert.ok(chooseLunarSite19(f,b.site));
    const q=readLunar19(f);
    assert.deepEqual(q.events,s.events);
    for (const k of ['x','y','vx','vy','prop','dv','t']) assert.equal(q[k],s[k]);
    advanceLunar19(f,2);
    assert.equal(chooseLunarSite19(f,a.site),false);
    const end=advanceLunar19(f,1e6);
    assert.equal(end.site,b.site);
    assert.deepEqual(end.events,b.events);
    assert.deepEqual(end.handoff,b.handoff);
  }
  const orbit=startLunar19(planLunar19({...landing,route:'orbit'}));
  advanceLunar19(orbit,far.descentTime+1);
  assert.equal(chooseLunar19(orbit,'land'),false);
  assert.equal(chooseLunar19(orbit,'land','brake-interface',true,'near'),true);
  assert.deepEqual(advanceLunar19(orbit,1e6).handoff,nearSide.handoff);
  const lean=startLunar19(planLunar19({...landing,prop:far.required+.25}));
  assert.equal(chooseLunarSite19(lean,'near'),false);
});

test('near-side atmospheric flight converges, including corrected errors', () => {
  const cfg={...landing,entryMode:'brake',site:'near'};
  for (const bias of [0,-1,1]) {
    const p=planLunar19({...cfg,bias}), f=startLunar19(p);
    const end=advanceLunar19(f,1e6);
    assert.ok(end.success && end.phase==='terminal' && end.prop>1200);
    near(end.tas,800,.001);
    assert.ok(end.air.peakHeat<410000 && end.air.peakLoad<1.8 && end.air.peakQ<4900);
    assert.deepEqual(p.handoff,end.handoff);
    if (bias===0) {
      const r=planLunar19({...cfg,refinement:2});
      near(p.entryTime,r.entryTime,.1);
      near(p.reserve,r.reserve,.1);
      near(p.earthElevation,r.earthElevation,.0001);
      near(p.assessment.peakHeat,r.assessment.peakHeat,2);
    }
  }
});
