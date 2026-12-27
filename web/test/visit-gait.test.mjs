import { test } from 'node:test';
import assert from 'node:assert/strict';
import { WalkGait, Stride, MAX_CONTACTS } from '../src/visit-gait.js';
import { detectWalk, newWalkEvents, newWalkMemory, underfoot } from '../src/sound-walk.js';
import { DT } from '../src/core.js';
import { ENTRY, LIFT, OVERLOOK } from '../src/visit-plan.js';

function walker() {
  const o = { t:0, where:2, theta:.5, s:2500, c:0, open:1, heading:0, r:4999, g:1, h:0, ground:1, speed:1.4 };
  return { o, step(n) {
    assert.equal(n,1);
    o.t = Math.round((o.t + DT)*50)/50;
    const d = o.speed * DT;
    o.theta = ((o.theta + d / 5000) % (Math.PI*2) + Math.PI*2) % (Math.PI*2);
    o.s = o.theta * 5000;
    return o;
  } };
}

test('accepted travel drives the same stride at 10, 50 and 120 Hz with no loss of contacts', () => {
  const run = (hz) => {
    const g = new WalkGait(), wc = walker(), contacts = [];
    let done = 0;
    for (let f=1; f<=hz*20; f++) {
      const want = Math.floor(50*f/hz);
      g.advance(wc,want-done);
      done = want;
      contacts.push(...g.consume());
    }
    return { contacts, head:g.current };
  };
  const reference = run(50);
  assert.equal(reference.contacts.length,38);
  assert.deepEqual(run(10),reference);
  assert.deepEqual(run(120),reference);
  reference.contacts.forEach((c,i) => { assert.equal(c.foot,i%2 ? 1 : -1); assert.ok(Math.abs(c.impact-.56)<1e-9); });
});

test('wall, rest, looking around, jumping and lift travel have no phantom footfalls', () => {
  const g = new WalkGait(), wc = walker(), o = wc.o;
  g.advance(wc,100);
  assert.ok(g.consume().length);
  o.speed = 0;
  for (let i=0; i<100; i++) { o.heading += .063; o.h+=.02; g.advance(wc,1); }
  assert.equal(g.consume().length,0);
  for (const k of ['up','side','ahead','roll','nod']) assert.ok(Math.abs(g.current[k])<1e-8,k);
  o.speed=4; o.ground=0;
  g.advance(wc,100);
  o.ground=1; o.climbing=1;
  g.advance(wc,100);
  assert.equal(g.consume().length,0);
  o.climbing=0;
  g.advance(wc,500);
  assert.equal(g.consume().length,MAX_CONTACTS);
  g.reset();
  assert.equal(g.current.speed,0);
  assert.equal(g.consume().length,0);
});

test('sprint, lateral loading, reversal, teleport rejection and load response', () => {
  const g = new Stride(), hits=[];
  for (let i=0; i<500; i++) {
    const h = g.step(.08,0,1);
    if (h.foot) hits.push(h);
    assert.ok(Math.abs(h.up)<.05 && Math.abs(h.ahead)<.025);
  }
  assert.ok(hits.length >= 29 && hits.length <= 32);
  assert.ok(Math.abs(hits.at(-1).impact-.81)<.001);
  for (let i=0; i<80; i++) assert.ok(Math.abs(g.step(0,-.08).roll)<1);
  for (let i=0; i<80; i++) assert.ok(Math.abs(g.step(-.08,0).nod)<1);
  for (const bad of [NaN,.16,Infinity]) {
    g.step(.04,0); assert.deepEqual(g.step(bad,0),new Stride().step(0,0));
  }
  const event = (load) => {
    const r = new Stride();
    for (let i=0; i<50; i++) { const h = r.step(.028,0,load); if (h.foot) return h; }
  };
  assert.ok(event(.45).impact < event(1).impact && event(1).impact < event(1.5).impact);
});

test('the camera can be quiet without changing the cadence or touching the controls', () => {
  const g = new WalkGait(), wc = walker();
  const p = [10,0,0], view = { fwd:[1,0,0], up:[0,0,-1] };
  g.advance(wc,28);
  const pose = (mode) => { g.mode=mode; return g.pose(p,view,0,0,.4); };
  const a = pose('natural'), b = pose('reduced'), c = pose('steady');
  assert.deepEqual(c, { eye:p,look:view });
  assert.notDeepEqual(a.eye,c.eye);
  for (let i=0; i<3; i++) assert.ok(Math.abs((a.eye[i]-p[i])*.36 - (b.eye[i]-p[i]))<1e-9);
  assert.deepEqual(p,[10,0,0]);
  assert.equal(g.consume().length,1);
  g.advance(wc,50);
  assert.equal(g.consume().length,2);
});

test('one sound per real heel, correct surface and impact, no duplicate speed-based steps', () => {
  const m = newWalkMemory(), e = newWalkEvents(), wc = walker(), g = new WalkGait();
  detectWalk(m,wc.o,e,null,[]);
  for (let i=0;i<60;i++) {
    g.advance(wc,5);
    const contacts = g.consume();
    detectWalk(m,wc.o,e,null,contacts);
    assert.equal(e.steps,contacts.length);
    contacts.forEach((h,k) => {
      assert.ok(e.stepAt[k] > 0 && e.stepAt[k] <= 1);
      assert.equal(e.stepSide[k],h.foot);
      assert.equal(e.stepImpulse[k],h.impact/.56);
    });
  }
  const surface = (p,h) => underfoot(2,p.s,p.c,{...p,open:1,h});
  assert.equal(surface(ENTRY,0),'deck');
  assert.equal(surface(LIFT,.08),'car');
  assert.equal(surface(OVERLOOK,18),'paving');
});
