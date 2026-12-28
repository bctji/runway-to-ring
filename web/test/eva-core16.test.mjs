// Host-facing Web 16 controls on the actual compiled walker. No renderer.
// ORBIT_CORE can select the plain JavaScript build of the same sources. MIT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { Core } from '../src/core.js';
import { PLACE, WalkCore } from '../src/walk-core.js';
import { EvaCore16 } from '../src/eva-core16.js';

const require = createRequire(import.meta.url);
const factory = require(resolve(process.env.ORBIT_CORE || resolve(import.meta.dirname, '../generated/orbit_core.js')));
const c = new Core(await factory()), wc = new WalkCore(c.m);
const close = (a, b, eps=1e-8) => assert.ok(Math.abs(a-b) <= eps, a + ' != ' + b);
const dot = (a, b) => a.reduce((s, x, i) => s + x*b[i], 0);
const along = (v, u, k) => v.map((x, i) => x + k*u[i]);
function setup(law=0, ladder=false) {
  c.reset();
  assert.equal(c.m._oc_world(1), 1);
  assert.equal(c.m._oc_scene(8), 1);
  c.m._oc_ring_wind(123, 0);
  c.read();
  wc.reset(PLACE.craft);
  if (!ladder) assert.ok(wc.put(2500, 130));
  const pack = new EvaCore16(wc);
  assert.equal(pack.o.canArm, true);
  assert.ok(pack.arm(0, law));
  return pack;
}
function run(pack, n, cmd={}) {
  for (let i=0; i<n; ++i) pack.step(cmd);
  return pack.o;
}

test('EVA 16 • the standing pilot owns the pack and the ship owns its own clock', () => {
  const pack = setup(0, true);
  const ship = c.hash(), still = wc.hash(), p = pack.o.p;
  for (let i=0; i<10; ++i) pack.read();
  assert.equal(wc.hash(), still);
  assert.equal(wc.o.t, 0);
  const held = run(pack, 50);
  assert.deepEqual(held.p, p);
  assert.equal(held.fuel, 18);
  assert.equal(held.thrust, 0);
  close(held.air, 1199);
  close(wc.o.t, 1);
  assert.equal(held.grounded, true);
  assert.equal(wc.put(2500, 130), false);
  const rise = run(pack, 40, {lift:1});
  assert.ok(rise.h > held.h + 1.8 && !rise.grounded);
  assert.ok(rise.fuel < 18 && rise.charge < held.charge && rise.heat > held.heat);
  assert.equal(rise.pressure, wc.o.pressure);
  assert.equal(pack.stow(), false);
  assert.equal(c.hash(), ship);
});

test('EVA 16 • descend, settle for 18 complete ticks, stow, walk, rearm without a refill', () => {
  const pack = setup();
  run(pack, 40, {lift:.7});
  run(pack, 85);
  assert.ok(pack.o.h > 3 && Math.hypot(...pack.o.v) < .1);
  let i=0;
  while (!pack.o.supported && i++ < 400) pack.step({lift:-.35});
  assert.ok(pack.o.supported && !pack.o.grounded);
  assert.equal(pack.o.settled, 0);
  assert.equal(pack.stow(), false);
  run(pack, 17);
  assert.equal(pack.stow(), false);
  const landed = pack.step({});
  assert.ok(landed.grounded && landed.canStow);
  assert.ok(pack.stow());
  wc.controls({heading:0,pitch:0,fwd:1,right:0});
  wc.step(50);
  assert.ok(wc.o.s > landed.s+.5);
  wc.controls({heading:0,pitch:0,fwd:0,right:0});
  wc.step(80);
  assert.ok(pack.arm(0, 1));
  for (const k of ['fuel', 'air', 'charge']) close(pack.o[k], landed[k]);
});

test('EVA 16 • force and rotation draw on one thruster budget, Direct coasts without flow', () => {
  const pack = setup(2);
  const aa = pack.o.up.map(x => 100*x);
  const o = run(pack, 40, {accel:aa, protect:false});
  close(o.thrust, 3200, 1e-6);
  close(o.fuel, 18 - .8*3200/19613, 1e-7);
  const spin = run(pack, 10, {yaw:.5,pitch:.15,roll:.08,protect:false});
  assert.ok(Math.hypot(...spin.omega) > .1 && spin.fuel < o.fuel);
  const coast = run(pack, 10, {protect:false});
  close(coast.fuel, spin.fuel);
  assert.equal(coast.thrust, 0);
  close(Math.hypot(...coast.q), 1);
  close(dot(coast.fwd, coast.up), 0);
  close(dot(coast.fwd, coast.right), 0);
  assert.ok(dot(coast.fwd, o.right) > .01);
  assert.ok(dot(coast.fwd, o.up) > .005);
  assert.ok(dot(coast.right, o.up) < -.001);
});

test('EVA 16 • tether takes up slack, cannot push, respects motor work, cuts and ignores a stale attachment', () => {
  const pack = setup();
  const anchor = along(pack.o.harness, pack.o.up, 12);
  const held = pack.step({anchor});
  close(held.line, 12);
  const out = run(pack, 10, {reel:-1});
  close(out.line, 13.2);
  assert.equal(out.tension, 0);
  const snag = pack.step({reel:1,snag:true});
  close(snag.line, out.line);
  assert.equal(snag.winchW, 0);
  const slack = run(pack, 9, {reel:1});
  assert.ok(slack.line < out.line && slack.tension === 0);
  const loaded = run(pack, 8, {reel:1});
  assert.ok(loaded.tension > 0 && loaded.winchW > 0 && loaded.winchW <= 4000);
  assert.equal(pack.stow(), false);
  assert.equal(pack.step({cut:true,anchor}).line, 0);
  assert.equal(pack.step({anchor:along(pack.o.harness,pack.o.up,37)}).line, 0);
});

test('EVA 16 • external sweep accepts only pre-impact motion, spends once, and does not repeat a global tick', () => {
  const pack = setup(2);
  const last = run(pack, 20, {lift:1,protect:false});
  const next = pack.step({lift:1,protect:false});
  const t = wc.o.t;
  assert.equal(pack.block(.25), true);
  const hit = pack.o;
  assert.equal(wc.o.t, t);
  assert.ok(hit.h > last.h && hit.h < next.h);
  // Direct lift requests 20 m/s² using the live mass. The first 5 ms
  // precede the second substep's (slightly lighter) allocation.
  close(hit.fuel, last.fuel-last.mass*20*.005/19613, 1e-10);
  close(hit.air, next.air);
  close(Math.hypot(...hit.v), 0);
  assert.ok(!hit.failed && hit.hit === 12 && hit.hitFraction === .25);
  assert.equal(pack.block(.8), false);
});

test('EVA 16 • native guard can arrest a descent, disabled protection preserves a hard impact', () => {
  for (const protect of [false, true]) {
    const pack=setup(2);
    run(pack, 50, {lift:1,protect});
    let intervention=false;
    for (let i=0; i<400 && !pack.o.failed && !pack.o.supported; ++i) {
      const o=pack.step({protect});
      intervention ||= o.guard;
    }
    assert.equal(intervention, protect);
    assert.equal(pack.o.failed, !protect);
    if (protect) assert.ok(pack.o.supported && pack.o.impact<.7);
  }
});

test('EVA 16 • a real yoke, the next clear sector, and both sides of the 380 m wall', () => {
  const pack=setup();
  assert.equal(pack.solid(0,130,4680,.3),11);
  const r=4680;
  assert.equal(pack.solid(r*Math.sin(.5),130,r*Math.cos(.5),.3),0);
  assert.equal(pack.solid(r*Math.sin(.5),500,r*Math.cos(.5),.3),3);
  assert.equal(pack.solid(4600*Math.sin(.5),500,4600*Math.cos(.5),.3),0);
});

test('EVA 16 • the helmet samples local pressure and a free vacuum coast keeps inertial velocity', () => {
  const pack=setup(2);
  c.m._oc_ring_wind(123, 1);
  const initial=pack.read();
  assert.ok(Math.hypot(...initial.wind)>0);
  const W=.0443;
  let thin=false;
  for (let i=0; i<700 && pack.o.h<320; ++i) {
    const o=pack.step({lift:1,protect:false});
    const h=5000-Math.hypot(o.eye[0],o.eye[2]);
    if(h>=300) assert.equal(o.pressure,0);
    else {
      close(o.pressure,101325*Math.exp(-h/75)*(1-(h/300)**4)**2,1e-6);
      if(h>290) thin=true;
    }
  }
  const release=pack.o;
  assert.ok(thin && release.h>=320 && release.air>1000 && !release.failed);
  assert.deepEqual(release.wind,[0,0,0]);
  assert.deepEqual(release.drag,[0,0,0]);
  const velocity=({p,v},t)=>{
    const x=v[0]+W*p[2], z=v[2]-W*p[0], a=W*t;
    return [Math.cos(a)*x+Math.sin(a)*z,v[1],Math.cos(a)*z-Math.sin(a)*x];
  };
  const after=run(pack,50,{protect:false});
  const v0=velocity(release,0), v1=velocity(after,1);
  v0.forEach((x,i)=>close(x,v1[i],.0001));
  close(after.air,release.air-1);
  close(after.fuel,release.fuel);
  assert.equal(after.suitPa,release.suitPa);
});
