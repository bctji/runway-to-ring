// Dynamic encounters in the actual hover scene. Only the incoming sphere and optional
// overhang are fixtures. No simulation state is injected into the player's aircraft. MIT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { built, start, vessel } from './city-guard-flight.mjs';
import { CityGuard } from '../src/city-guard.js';
import { makeAirspace } from '../src/airspace.js';
import { OBSTACLES } from '../src/city-plan.js';
import { DECK_S, RF, along } from '../src/ring-land.js';
import { SCENE, handsFor } from '../src/scenes-cards.js';
import { DT, SAS } from '../src/core.js';
import { bodyAxes, dot, cross } from '../src/frames.js';

// All s and c here are relative to Pad 2. A sphere arrives at h=20 m unless specified.
const cases = {
  nose: { s:150, c:0, vs:-25 },
  cross: { s:-8, c:-90, vc:15 },
  roof: { s:120, c:5, vs:-20, roof:true },
  open: { s:120, c:5, vs:-20 },
  parallel: { s:150, c:35, vs:-25, clear:true },
  rear: { s:-150, c:-5, vs:25 },
  openCross: { s:8, c:-120, vc:20 },
  roofCross: { s:8, c:-120, vc:20, roof:true },
  openEast: { s:6, c:-130, vc:22 },
  roofEast: { s:6, c:-130, vc:22, roof:true },
  openOblique: { s:36, c:-120, vs:-5, vc:20 },
  roofOblique: { s:36, c:-120, vs:-5, vc:20, roof:true },
  roofSlow: { s:90, c:4, vs:-15, roof:true },
  roofOffset: { s:-8, c:-90, vc:15, roof:true },
  roofSide: { s:-12, c:-90, vc:15, roof:true },
  roofLateral: { s:120, c:8, vs:-20, roof:true },
  side: {s:200, c:34, vs:-25, roll:.68, roof:true },
  left: {s:200, c:-34, vs:-25, roll:-.68, roof:true },
  clearRun: {s:60,c:-120,vc:20,clear:true},
  clearUp: {s:150,c:0,h:50,vs:-25,clear:true},
  departing: {s:25,c:0,vs:25,clear:true},
};
const span = {id:'blocked-climb',zone:'qa',kind:'bridge',s:DECK_S,c:0,l:80,w:88,bottom:45.8,h:46.4,proxy:true};
const point = (s,c,h) => [(RF-h)*Math.sin(s/RF), c, (RF-h)*Math.cos(s/RF)];
const round = n => +n.toFixed(4);

function intruder({s,c,h=20,vs=0,vc=0,vh=0},t) {
  return [DECK_S+s+vs*t,c+vc*t,h+vh*t,vs,vc,vh,3];
}

// Reuse the geometry from the shipped source. Check closest separation independently
// of the runtime's collision detector and its spatial index, in the turning Ring frame.
const source = readFileSync(new URL('../../core/city_airspace.cpp',import.meta.url),'utf8');
const body = source.match(/Probe\s+hull\s*\[\s*\]\s*=\s*\{([\s\S]*?)\};/);
const probes = [...body[1].matchAll(/\{([^{}]+)\}/g)].map(m => m[1].split(',').map(Number));
assert.equal(probes.length,38);

function separation(core, target, previous) {
  const {s,deck:d} = core;
  const ours = point(DECK_S+d.sectorS,d.c,d.height), theirs = point(...target);
  const x = [s.ringRefE,s.ringRefN,s.ringRefU], y = [s.ringAxE,s.ringAxN,s.ringAxU];
  const axes = bodyAxes([s.qw,s.qx,s.qy,s.qz]);
  const basis = [x,y,cross(x,y)].map(a => [dot(a,axes.fwd),dot(a,axes.right),dot(a,axes.down)]);
  let gap = Infinity;
  for (let j=0; j < probes.length - (s.gear > 0.5 ? 0 : 3); j++) {
    const probe = probes[j], q = basis.map((b,i) => ours[i]-theirs[i]+dot(b,probe));
    const p = previous[j] || q, v = q.map((a,i) => a-p[i]);
    const u = Math.max(0,Math.min(1,-dot(p,v)/Math.max(1e-12,dot(v,v))));
    gap = Math.min(gap, Math.hypot(...p.map((a,i) => a+u*v[i])) - probe[3] - target[6]);
    previous[j] = q;
  }
  return gap;
}

async function campaign(plain) {
  const c = await vessel(), city = new CityGuard(), worlds = new Map();
  const apply = c.controls.bind(c);
  let job, epoch, sent, first, samples, pilot;
  c.controls = h => {
    if (city.active) {
      first ??= { t: round(c.s.t-epoch), id: city.avoid.id, path: city.world.lastPrediction?.path,
        candidate: city.world.lastEvasion?.candidate, pitch: h.pitch, roll: h.roll, lever: h.throttle };
      sent++;
    } else {
      assert.equal(h, pilot, 'no hidden intervention');
    }
    apply(h);
  };
  function traffic(s,crossTrack,h,t,reach,visit) {
    assert.ok(Number.isFinite(t) && t <= c.s.t + 1e-7, 'no request for a future observation');
    const a = intruder(job, t-epoch);
    if (Math.hypot(along(a[0],s),a[1]-crossTrack,a[2]-h) > reach+a[6]) return 0;
    visit(500,...a);
    samples++;
    return 1;
  }
  return function fly(name, guard) {
    job = cases[name];
    start(c,SCENE.hover,1,guard);
    epoch = c.s.t;
    sent = samples = 0;
    first = null;
    pilot = Object.freeze({ ...handsFor(c.s,c.deck,SAS), roll: job.roll || 0 });
    const covered = !!job.roof;
    if (!worlds.has(covered)) worlds.set(covered, makeAirspace({
      traffic, plain, sites: covered ? [...OBSTACLES, span] : OBSTACLES,
    }));
    city.world = worlds.get(covered);
    city.reset();
    assert.equal(city.world.native, !plain);
    const previous = [];
    let gap = separation(c,intruder(job,0),previous), top = c.deck.height;
    for (let i=0; i<13/DT && !city.hit && !c.s.crashed; i++) {
      city.step(c,pilot,1);
      gap = Math.min(gap, separation(c,intruder(job,c.s.t-epoch),previous));
      top = Math.max(top,c.deck.height);
    }
    assert.equal(c.guard.on,guard);
    assert.equal(c.guard.saves,0);
    assert.equal(c.s.crashed,0);
    if (city.hit) {
      const stopped = c.s.t;
      city.step(c,pilot,5);
      assert.equal(c.s.t,stopped);
    }
    return { seconds: round(c.s.t-epoch), hit: city.hit, first, gap: round(gap), top: round(top),
      samples, active: round(sent*DT), takes: city.takes, stillActive: city.active,
      final: [c.deck.sectorS,c.deck.c,c.deck.height].map(round) };
  };
}

for (const plain of [false,true]) {
  const label = plain ? 'JS traffic fallback' : 'WASM traffic';
  test(label + ' sees moving bodies and checks static clearance during recovery', { skip: !existsSync(built) }, async t => {
    const fly = await campaign(plain);
    const names = plain ? ['open','roof','parallel'] : Object.keys(cases);
    for (const name of names) await t.test(name, sub => {
      const off = fly(name,0), on = fly(name,1);
      sub.diagnostic(JSON.stringify({ name, off, on }));
      assert.equal(off.takes,0);
      assert.equal(off.active,0);
      assert.ok(on.samples > 0, 'traffic was actually observed');
      assert.equal(on.hit,null);
      assert.ok(on.gap > 0, 'independent relative segment test');
      assert.equal(on.seconds,13);
      assert.equal(on.stillActive,false, 'guard handed control back');
      if (cases[name].clear) {
        assert.equal(off.hit,null);
        assert.ok(off.gap > 0);
        assert.equal(on.takes,0);
        assert.deepEqual(on.final,off.final);
        return;
      }
      assert.equal(off.hit?.id,'traffic-500');
      assert.equal(off.hit.object,'vehicle');
      assert.equal(off.hit.kind,'sweep');
      assert.ok(off.gap <= 0 && off.samples > 0);
      assert.ok(on.takes > 0 && on.first.t > 0 && on.first.t < off.seconds);
      assert.equal(on.first.path,'traffic');
      assert.equal(on.first.id,'traffic-500');
      if (name === 'open') {
        assert.ok(on.first.lever > 0.9 && on.top > span.bottom, 'open climb would cross the overhead slab');
      } else if (name === 'roof') {
        assert.ok(on.first.roll < -0.5 && on.top < 22 && on.final[1] < -10, 'the same approach under the slab needs a sideways exit');
      }
    });
  });
}
