// Flight Film. Uses both supplied simulation factories. No rendering or live controls. MIT.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { ANGLES_OF_VIEW, Player, Recorder } from '../src/cinema.js';
import { AUTO, DT, OUT, SAS } from '../src/core.js';
import { CRAFT_OUT } from '../src/craft-motion.js';
import { DOCK_OUT } from '../src/dock-hud.js';
import { dot, length, sub, unit } from '../src/frames.js';
import { lastTouch, placeOf, ringOf } from '../src/replay.js';
import { SCENE, handsFor } from '../src/scenes-cards.js';
import { built, start, vessel } from './city-guard-flight.mjs';

const sample = () => ({
  s: { ...Object.fromEntries(OUT.map(n => [n, 0])), qw: 1, ringRefE: 1, ringAxN: 1 },
  blocks: [{ key: 'deck', names: ['height', 'onDeck'] }],
  deck: { height: 20, onDeck: 0 },
});
const plain = fileURLToPath(new URL('../../build-web-core/orbit_core_plain.js', import.meta.url));
const quat = s => [s.qw, s.qx, s.qy, s.qz];
const exact = (a,b,epsilon=1e-7) => assert.ok(Math.abs(a-b) < epsilon, a + ' vs ' + b);

test('samples hold exact marks, turn by the short arc and never synthesize a high warp', () => {
  const c = sample(), r = new Recorder(c), h = { roll: 0.7 };
  r.keep(c,h);
  h.roll = -0.3;
  Object.assign(c.s, { t: .04, siteE: 80, qw: -Math.SQRT1_2, qz: -Math.SQRT1_2, gear: 1 });
  c.deck.height = 18;
  r.keep(c,h);
  Object.assign(c.s, { t: 30, siteE: 40000, crashed: 1 });
  r.keep(c,h,{ impact: true });
  c.s.t = 300;
  r.keep(c,h);
  const f = r.film(), scratch = f.scratch();
  assert.equal(f.marks.length,3);
  assert(f.jumps && f.impact && f.duration < 0.25);
  assert.equal(f.read(-1,scratch).pilot.roll,.7);
  assert.equal(f.read(.02,scratch).s.siteE,40);
  exact(scratch.s.qw,Math.cos(Math.PI / 8));
  exact(scratch.s.qz,Math.sin(Math.PI / 8));
  assert.equal(scratch.s.gear,0);
  assert.equal(scratch.deck.height,19);
  assert.equal(f.read(.04,scratch).s.gear,1);
  assert.equal(f.read(.20,scratch).s.siteE,80);
  assert.equal(f.read(1000,scratch).s.siteE,40000);
  assert.equal(scratch.s.t,30);
  assert.equal(scratch.s.crashed,1);
  assert.equal(scratch.pilot.roll,-.3);
  assert.equal(c.s.t,300);
  c.s.t = 1;
  r.keep(c,h);
  assert.equal(r.impact,null);
  assert.equal(r.film(),null);
});

test('forty thousand frames thin older history within a small buffer budget, keep launch and tail, and freeze on impact', () => {
  const c = sample(), budget = 64 * 1024, r = new Recorder(c,budget);
  const all = new Set();
  for (let i = 0; i < 40000; i++) {
    c.s.siteN = i;
    c.s.t = i * DT;
    r.keep(c,{}, { impact: i === 39999 });
    all.add(r.last.data);
  }
  const f = r.film(), marks = f.marks;
  assert.equal(marks[0].t,0);
  assert.equal(marks.at(-1).t,39999 * DT);
  assert.equal(marks.at(-2).t,39998 * DT);
  assert.equal(new Set(marks).size,marks.length);
  assert(r.stride >= 128);
  assert(all.size * r.width * Float64Array.BYTES_PER_ELEMENT <= budget);
  const out = f.scratch();
  marks.forEach((m,i) => {
    if (i > 0) assert(m.at > marks[i-1].at);
    exact(f.read(m.at,out).s.siteN,Math.round(m.t / DT));
  });
  const p = new Player(f);
  p.rate = 4;
  p.advance(9999);
  p.seek(f.duration);
  assert(p.paused);
  p.toggle();
  assert(!p.paused && p.at === p.start);
  p.toggle();
  p.advance(.1);
  assert(p.paused && p.at === p.start);
  r.reset();
  assert.equal(r.film(),null);
  assert.equal(r.impact,null);
});

function frameOK(cam, s) {
  for (const x of [...cam.eye,...cam.target,...cam.up,cam.fov]) assert(Number.isFinite(x));
  const to = sub(cam.target,cam.eye);
  assert(length(to) >= 23.99);
  assert(length(sub(cam.target,placeOf(s))) < .00001);
  exact(length(cam.up),1);
  exact(dot(unit(to),cam.up),0);
  assert(cam.fov > 1 && cam.fov < 90);
}

test('the last landing mark survives archive thinning, and large gaps are skipped', () => {
  const c = sample(), r = new Recorder(c,32 * 1024);
  const arrival = { kind:'deck', t:3.57 };
  for (let i=0; i<12000; i++) {
    c.s.t = i * .04;
    if (c.s.t >= arrival.t) c.deck.onDeck = 1;
    r.keep(c,{}, {arrival:c.deck.onDeck ? arrival : null});
  }
  const f = r.film();
  assert(f.jumps && f.duration < 20);
  assert.equal(f.arrival.kind,'deck');
  const into = f.read(f.touch,f.scratch());
  exact(into.s.t,3.60);
  assert(into.deck.onDeck);
  assert.equal(f.read(0,into).s.t,0);
  exact(f.read(f.duration,into).s.t,11999 * .04);
});

for (const [name,module] of [['WebAssembly',built],['plain JavaScript',plain]]) {
  test(name + ' · record an actual manual loop and Pad 2 arrival, scrub all views with the flight untouched', async t => {
    const c = await vessel(module);
    c.addBlock('craft','_oc_craft_out','_oc_craft_out_len',CRAFT_OUT);
    c.addBlock('dock','_oc_dock_out','_oc_dock_out_len',DOCK_OUT);
    const r = new Recorder(c);
    for (const scene of [SCENE.loop,SCENE.approach]) {
      r.reset();
      start(c,scene);
      const h = handsFor(c.s,c.deck,SAS), t0 = c.s.t;
      assert.equal(c.s.auto, scene === SCENE.loop ? AUTO.off : AUTO.autoland);
      const truth = [];
      let down = 0, reversed = false;
      for (let i = 0; i < (scene === SCENE.loop ? 850 : 10000) && down < 3; i++) {
        r.keep(c,h,{ arrival: lastTouch(c) });
        truth.push({ at: c.s.t - t0, pos: placeOf(c.s), q: quat(c.s), pitch: h.pitch });
        h.pitch = +(scene === SCENE.loop && i < 650);
        c.controls(h);
        c.step(1);
        if (c.deck.along > 10) reversed = true;
        if (c.deck.onDeck) down += DT;
        assert(!c.s.crashed);
      }
      r.keep(c,h,{ arrival: lastTouch(c), force: true });
      const before = { s: {...c.s}, guard: {...c.guard}, hands: {...h}, hash: c.hash(), deck: {...c.deck} };
      const f = r.film(), p = new Player(f);
      if (scene === SCENE.loop) {
        assert(reversed);
        assert.equal(f.touch, null);
      } else {
        assert(f.touch > 15);
        assert.equal(f.arrival.kind,'deck');
        assert.equal(c.deck.tdPad,1);
        p.seek(f.touch);
        assert(p.core.deck.onDeck);
      }
      let worst = 0, turn = 0, locked = 0;
      const tripod = new Map();
      // Alternating directions exposes camera and data dependent on seek history.
      for (let i = 0; i < truth.length; i++) {
        const row = truth[i % 2 ? truth.length - Math.ceil(i / 2) : i / 2];
        p.seek(row.at);
        const s = p.core.s;
        worst = Math.max(worst, length(sub(row.pos,placeOf(s))));
        const q = quat(s);
        exact(Math.hypot(...q),1);
        const cosine = Math.abs(q.reduce((acc,x,j) => acc + row.q[j]*x,0));
        turn = Math.max(turn,Math.acos(Math.min(cosine,1))*360/Math.PI);
        if (i % 5) continue;
        for (let j = 0; j < ANGLES_OF_VIEW.length; j++) {
          p.angle = j;
          const cam = p.pose({ aspect: i % 2 ? 1.7 : .56 });
          frameOK(cam,s);
          if (j === 3 && cam.label === 'Ring fly-by') {
            const k = Math.floor((f.duration - p.at) / 30), a = ringOf(s).of(cam.eye);
            if (!tripod.has(k)) tripod.set(k,a);
            const ref = tripod.get(k);
            exact(a.th,ref.th);
            exact(a.c,ref.c);
            exact(a.h,ref.h);
            assert(a.h >= 6.999);
            locked++;
          }
        }
      }
      assert(worst < .1,'position error ' + worst);
      assert(turn < .2,'attitude error ' + turn);
      assert(locked > 40,'locked Ring camera frames ' + locked);
      assert.deepEqual({ s:c.s, guard:c.guard, hands:h, hash:c.hash(), deck:c.deck },before);
      t.diagnostic(JSON.stringify({scene,marks:f.marks.length,seconds:f.duration,worstMetres:worst,worstDegrees:turn,locked,hash:c.hash()}));
    }
  });
}
