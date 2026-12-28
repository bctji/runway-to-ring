// Guidance exercises and native terminal handoff. MIT.
import test from 'node:test';
import assert from 'node:assert/strict';
import { planLunar19 as plan, startLunar19 as start, advanceLunar19 as run,
  chooseLunarCorrection19 as correct, readLunar19 as read } from '../src/lunar19.js';
import { EXHAUST, RE, MAX } from '../src/lunar-dynamics19.js';

const cfg = {prop:30000,entryMode:'brake',departureDv:300};
const near = (a,b,e,msg) => assert.ok(Math.abs(a-b)<e,msg+' '+a+' vs '+b);

test('measured TLI errors produce real misses when corrections are declined', () => {
  assert.equal(plan({...cfg,bias:20}).ok,false);
  assert.equal(plan({...cfg,bias:-1,correct:'true'}).ok,false);
  const low = plan({...cfg,bias:-1,correct:false}), high = plan({...cfg,bias:1,correct:false});
  assert.match(low.warning,/impact/);
  assert.match(high.warning,/braking target/);
  assert.ok(low.ok && high.ok);
  for (const p of [low,high]) {
    const f = start(p), s = run(f,1e6);
    assert.ok(s.done && !s.success);
    assert.equal(s.reason,p.warning);
    assert.equal(s.entry,null);
    assert.equal(s.handoff,null);
    assert.ok(s.events.some(e=>e.kind==='uncorrected'));
    assert.equal(s.correction,null);
    assert.equal(s.phase,'failed');
    near(s.prop,p.reserve,.0001,'debit on failed route');
    if (p.bias<0) near(s.groundAlt,0,.001,'impact crossing');
    else {
      assert.ok(p.periAlt>600000);
      near(s.earthAlt,500000,.001,'failed solver must not move craft');
    }
  }
  for (const entryMode of ['interface','direct']) {
    const rejected = plan({...cfg,bias:1,correct:false,entryMode});
    const end = run(start(rejected),1e6);
    assert.ok(end.entry && end.entry.angle < -50);
    assert.equal(end.phase,'failed');
    assert.equal(end.handoff,null);
    assert.equal(rejected.handoff,null);
  }
});

test('both finite correction pulses consume propellant and recover from either sign of error', () => {
  const nominal = plan(cfg);
  for (const bias of [-1,1]) {
    const p = plan({...cfg,bias,correct:true}), f = start(p);
    assert.ok(p.ok && !p.warning && p.correctionDv>4 && p.correctionDv<4.3);
    const start1 = run(f,p.correctionTime);
    assert.equal(start1.phase,'correction');
    near(start1.dv,nominal.tliDv+bias+cfg.departureDv,1e-6,'applied TLI bias');
    near(start1.correction.drift,2046,.1,'position drift m');
    assert.ok(start1.correction.positionResidual<.0001 && start1.correction.velocityResidual<1e-8);
    const end1 = run(f,1);
    assert.equal(end1.phase,'closing');
    const start2 = run(f,p.trimTime-end1.t);
    assert.equal(start2.phase,'trim');
    assert.equal(start2.prop,end1.prop);
    const end2 = run(f,1);
    assert.equal(end2.phase,'outbound');
    for (const [a,b] of [[start1,end1],[start2,end2]]) {
      assert.ok(a.throttle>0 && a.throttle<=1 && b.throttle===0);
      near(a.acceleration,a.throttle*MAX/a.mass,1e-7,'command thrust');
      near(a.acceleration,b.dv-a.dv,1e-7,'one-second pulse m/s');
      near(a.mass*Math.exp(-a.acceleration/EXHAUST),b.mass,1e-6,'pulse mass');
    }
    const expected = run(start(nominal),end2.t);
    assert.ok(Math.hypot(expected.x-end2.x,expected.y-end2.y)<.001);
    assert.ok(Math.hypot(expected.vx-end2.vx,expected.vy-end2.vy)<1e-6);
    assert.ok(end2.prop<expected.prop);
    const final = run(JSON.parse(JSON.stringify(f)),1e6);
    assert.equal(final.phase,'terminal');
    assert.ok(final.success);
    near(final.prop,p.reserve,1e-6,'actual reserve');
    near(p.periAlt,nominal.periAlt,.01,'perilune');
  }
});

test('arming midcourse guidance is time-limited and cannot manufacture a reserve', () => {
  const p = plan({...cfg,bias:-1,correct:false});
  const f = start(p);
  const unarmed = run(f,1799.99);
  assert.ok(correct(f,true));
  near(read(f).x,unarmed.x,.001,'unchanged state');
  assert.equal(read(f).prop,unarmed.prop);
  const c = run(f,.01);
  assert.equal(c.phase,'correction');
  assert.equal(correct(f,false),false);
  assert.deepEqual(run(f,1e6),run(start(plan({...cfg,bias:-1})),1e6));
  const late = start(p);
  run(late,1800);
  assert.equal(correct(late,true),false);
  const low = start(plan({...cfg,bias:-1,correct:false,prop:7000}));
  assert.ok(low);
  assert.equal(correct(low,true),false);
  assert.equal(correct(start(plan(cfg)),true),false);
});

test('handoff separates inertial speed, rotating ground speed and the terminal path allowance', () => {
  for (const mode of ['brake','brake-interface']) {
    const p = plan({...cfg,entryMode:mode}), f = start(p);
    const s = run(f,1e6), h = s.handoff;
    assert.deepEqual(p.handoff,h);
    assert.equal(h.radius-RE,s.earthAlt);
    near(Math.hypot(h.verticalSpeed,h.groundHorizontal),h.tas,1e-7,'relative TAS');
    near(Math.hypot(h.verticalSpeed,h.horizontalSpeed),s.earthSpeed,1e-7,'inertial speed');
    near(h.horizontalSpeed-h.groundHorizontal,h.radius*7.2921159e-5,1e-8,'Earth rotation');
    near(h.pitch-h.gamma,h.alpha,1e-8,'planar pitch');
    near(h.pitch,Math.atan2(h.y,h.x)+Math.PI/2-h.heading,1e-8,'heading convention');
    assert.ok(h.heatFlux<=h.peakHeat+.01);
    if (mode==='brake') {
      near(h.tas,800,.0001,'terminal TAS');
      assert.equal(h.distanceToGo,200000);
      assert.ok(h.peakHeat>400000 && h.heatLoad>400e6);
    } else {
      near(h.radius-RE,120000,.001,'interface altitude');
      assert.ok(h.distanceToGo>8.9e6 && h.distanceToGo<9.1e6);
    }
  }
});
