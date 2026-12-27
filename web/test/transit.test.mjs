import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { RING, Core, DT } from '../src/core.js';
import { PLACE, USE, WalkCore } from '../src/walk-core.js';
import { OpenSolids } from '../src/ground-solid.js';
import { LandTeller, withDeck } from '../src/walk-land.js';
import { withVisit, visit, ladder } from '../src/visit-walk.js';
import { LIFT, OVERLOOK } from '../src/visit-plan.js';
import { OBSTACLES } from '../src/city-plan.js';
import { DISTRICTS, delta, CIRCUIT } from '../src/districts.js';
import { LINE, journey, rideAt, rideEye, dryAndOpen } from '../src/transit-plan.js';
import { RingLine, refusal, transfer } from '../src/transit-run.js';
const corePath = resolve(process.env.ORBIT_CORE || fileURLToPath(new URL('../../build-web-core/orbit_core.js',import.meta.url)));
const skip = !existsSync(corePath) && 'Flight module unavailable';

test('Ring Line clears the district envelopes and passes below the yokes on the positive side', () => {
  for (const b of OBSTACLES) assert.ok(b.c+b.w/2<LINE.c-LINE.halfWidth || b.h<LINE.eye-4,b.id);
  assert.ok(LINE.eye+5<RING.floor-RING.yoke.r1);
  assert.ok(LINE.c+LINE.halfWidth<434);
});

test('eight station routes take the short arc and stop exactly, including the wrap through zero', () => {
  for (const from of DISTRICTS) for (const to of DISTRICTS) {
    const trip=journey(from.s,to.id);
    assert.ok(trip.distance<=CIRCUIT/2);
    const first=rideAt(trip,0), end=rideAt(trip,trip.duration);
    assert.ok(Math.abs(delta(first.s,from.s))<1e-8);
    assert.equal(end.s,to.s);
    assert.ok(first.speed===0 && end.speed===0);
    let previous=first;
    for (let step=1;step<=100;step++) {
      const p=rideAt(trip,step*trip.duration/100), eye=rideEye(p);
      assert.ok(Math.abs(Math.hypot(eye[0],eye[2])-(RING.floor-LINE.eye))<1e-7);
      assert.ok(delta(p.s,previous.s)*trip.direction>=-1e-7);
      assert.ok(Math.abs(p.speed)<=LINE.top+.001);
      previous=p;
    }
  }
});

test('not in a lift, hub, air or viewing gallery',()=> {
  const on = (o) => !refusal({on:true,land:{},core:{o:{s:2607,c:3,where:2,open:1,ground:1,breath:1,h:0,...o}}});
  assert.ok(on({}));
  for (const o of [LIFT,{...OVERLOOK,h:18},{where:0},{where:1},{open:0},{climbing:1},{ground:0}]) assert.ok(!on(o));
});

test('when placement fails the tiles are restored and the native feet stay put',()=> {
  const loaded=[];
  const land={left:0,plan:{groundAt:()=>0,wetAt:()=>-1},round:(s,c)=>loaded.push([s,c])};
  const wc={o:{s:2609,c:3.6},put:()=>false};
  assert.equal(transfer(wc,land,DISTRICTS[2]),null);
  assert.ok(loaded.length>1);
  assert.deepEqual(loaded.at(-1),[2609,3.6]);
});

test('ride and leave at every district on actual land, then return to the same ship and board', {skip}, async (t) => {
  const core=new Core(await createRequire(import.meta.url)(corePath)());
  core.reset(); core.m._oc_world(1); core.m._oc_scene(6); core.read(); core.step(3600);
  const wc = new WalkCore(core.m);
  wc.reset(PLACE.craft);
  const o=wc.o, area=withVisit(withDeck(new OpenSolids())), land=new LandTeller(wc,area);
  land.round(o.s,o.c,Infinity);
  wc.step(0);
  const start = core.s.t, ship=[o.craftS,o.craftC], v={on:true,core:wc,land,look:{heading:o.heading,pitch:0},warp:1};
  const line=new RingLine();
  const step=(how={},n=5)=>{
    const cmd={fwd:0,right:0,...v.look,...how};
    line.controls(v,cmd); visit.controls(wc,land,cmd);
    wc.controls(cmd);
    visit.step(wc,land,n);
    core.step(n);
    line.update(v,n);
    assert.ok(Math.abs(core.s.t-start-o.t)<1e-5);
    assert.deepEqual([o.craftS,o.craftC],ship);
  };
  const original=[o.s,o.c];
  assert.ok(line.board(v,'exchange').ok);
  step({jump:true,fwd:1},20);
  assert.ok(line.view(v,o).h>60 && o.h<1 && line.active);
  line.cancel(v);
  assert.deepEqual([o.s,o.c],original);
  const itinerary=[...DISTRICTS.slice(1),DISTRICTS[0]];
  for(const stop of itinerary) {
    const ready=line.board(v,stop.id);
    assert.ok(ready.ok,ready.message);
    step();
    if(stop.id==='exchange') {
      for(let i=0;i<40 && line.active;i++) step({},50);
    } else assert.ok(line.skip(v).ok,stop.id);
    assert.ok(!line.active && Math.abs(delta(o.s,stop.s))<160,stop.id);
    assert.ok(o.ground && !o.wading && dryAndOpen(area,o.s,o.c));
    const before = [o.s,o.c];
    step({fwd:1},23);
    step({},35);
    assert.ok(Math.hypot(o.s-before[0],o.c-before[1])>.28, 'can walk at '+stop.name);
    t.diagnostic(stop.name+' · '+before.map((a)=>a.toFixed(1)).join(', '));
  }
  const goal=ladder(o);
  for(let i=0;i<160 && Math.hypot(o.s-goal.s,o.c-goal.c)>.26;i++) step({heading:Math.atan2(goal.c-o.c,goal.s-o.s),fwd:1});
  step({},36);
  assert.equal(o.use,USE.board);
  step({use:true});
  assert.ok(o.aboard);
  assert.equal(land.left,0);
});
