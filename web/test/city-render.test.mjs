// Survey the built surfaces in floor coordinates at the same levels as flight.
// These tests use no canvas or browser. MIT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { why } from './three-here.mjs';
import { RING } from '../src/core.js';
import { DECK_S, ROUND, WALL_LANE, land, waterAt } from '../src/ring-land.js';
import { onStreet } from '../src/city-lanes.js';
import { BUILDINGS, lotAt } from '../src/city-plan.js';
import { Block, SKIN, WHEEL_SPEED } from '../src/city-render-mesh.js';
import { buildSite } from '../src/city-render-sites.js';

const R = RING.floor;
function check(g, b) {
  const n = g.seed.length;
  assert.ok(n > 0 && g.position.length === n*3 && g.normal.length === n*3 && g.rect.length === n*4 && g.paint.length === n*4);
  let peak = -Infinity, foot = Infinity;
  for (let i = 0; i < n; i++) {
    const x = g.position[3*i], y = g.position[3*i+1], z = g.position[3*i+2];
    const a = Math.atan2(x,z)-b.s/R, along = R*Math.atan2(Math.sin(a),Math.cos(a)), high = R-Math.hypot(x,z);
    const d = Math.max(Math.abs(along) - b.l/2, Math.abs(y-b.c) - b.w/2, high - b.h, -4 - high);
    if (!(d < 0.003)) assert.fail(`${b.id} ${b.kind} outside lot by ${d} m at ${along},${y-b.c},${high}`);
    peak = Math.max(high,peak);
    foot = Math.min(high,foot);
    const length = Math.hypot(g.normal[3*i],g.normal[3*i+1],g.normal[3*i+2]);
    if (!(Math.abs(length - 1) < 1e-6)) assert.fail(`${b.id} normal ${length}`);
  }
  assert.ok(peak > b.h * 0.86 && foot < 0,`${b.id} peak ${peak} m, foundation ${foot} m`);
  assert.ok(g.index.every((j) => j >= 0 && j < n));
  assert.ok(g.rect.every(Number.isFinite) && g.paint.every((x) => x >= 0 && x <= 255));
}

test('all districts have grounded buildings and vertices inside their registered flight envelopes', (t) => {
  assert.equal(new Set(BUILDINGS.map((b) => b.zone)).size,8);
  for (const tier of [0,2]) {
    let triangles = 0;
    for (const b of BUILDINGS) {
      const g = new Block(tier);
      buildSite(g,b);
      check(g,b);
      triangles += g.index.length / 3;
    }
    t.diagnostic(`${BUILDINGS.length} buildings, tier ${tier}, ${triangles} triangles before culling`);
    assert.ok(triangles < 180000);
  }
});

test('the observation wheel carries the cabins in a full turn inside the plot', () => {
  const b = BUILDINGS.find((site) => site.kind === 'wheel'), g = new Block(1);
  buildSite(g,b);
  const moving = g.seed.flatMap((x,i) => x > 1.5 ? [i] : []);
  assert.ok(moving.some((i) => g.seed[i] > 9));
  assert.ok(moving.some((i) => g.paint[i*4+3] === SKIN.lamp));
  assert.ok(moving.every((i) => g.paint[i*4+3] !== SKIN.pool));
  assert.ok(Math.abs(WHEEL_SPEED*88-2*Math.PI)<1e-10);
  for (const i of moving) {
    const x = g.position[3*i], c = g.position[3*i+1] - b.c, z = g.position[3*i+2];
    const up = R-x*g.sn-z*g.cs, s = x*g.cs-z*g.sn;
    const u = g.rect[4*i+2], v = g.rect[4*i+3], r = Math.hypot(u,v);
    const highest = up-u+r, lowest = up-u-r;
    assert.ok(Math.abs(c-v)+r < b.w/2 && lowest > 0 && highest < b.h);
    assert.ok(Math.abs(R*Math.atan2(s,R-highest)) < b.l/2);
  }
});

test('the LED sphere, lamps and hotel pools select their own shader effects', { skip: why }, async () => {
  const { CITY_FRAGMENT } = await import('../src/city-render-light.js');
  assert.equal(new Set(Object.values(SKIN)).size,Object.keys(SKIN).length);
  const branch = (kind) => CITY_FRAGMENT.split(`else if (kind == ${kind}`)[1].split('} else')[0];
  assert.match(branch(SKIN.orb), /festival\(/);
  assert.match(branch(SKIN.lamp), /glow = pigment/);
  assert.match(branch(SKIN.pool), /vnoise\(uv/);
});

test('the turning floor has the correct winding on its roof, forward face and side', () => {
  const g = new Block(0);
  g.begin({s:0,c:0,l:20,w:20,h:30,seed:0.5});
  g.mass(0,0,9,9,-1,25,SKIN.office,[0.3,0.2,0.1]);
  assert.ok(g.normal[1] > 0.99);
  assert.ok(g.normal[12] > 0.99);
  assert.ok(g.normal[50] < -0.99);
});

test('cruise renders one mesh per visible section, shares the clock and releases the batch', { skip: why }, async (t) => {
  const { RingCity } = await import('../src/city-render.js');
  const { openLight } = await import('../src/ring-light.js');
  const { Vector3 } = await import('three');
  const light = openLight(), start = performance.now();
  light.uLots = { value: {} };
  const city = new RingCity(light,0);
  const elapsed = performance.now()-start;
  city.refresh(new Vector3(Math.sin(10472/R)*(R-55),0,Math.cos(10472/R)*(R-55)),67);
  assert.equal(city.material.uniforms.uTime.value,67);
  assert.equal(city.material.uniforms.uLots,light.uLots);
  assert.equal(city.material.defines.PLOT_SHADOWS,1);
  for (const model of city.group.children) {
    const g = model.geometry;
    assert.equal(g.getAttribute('aLot').count,g.getAttribute('position').count);
    assert.ok(g.boundingSphere.radius > 0 && g.boundingSphere.radius < 1500);
  }
  const visible = city.group.children.filter((m) => m.visible);
  const tris = visible.reduce((n,m) => n+m.geometry.index.count/3*(m.isInstancedMesh ? m.count : 1),0);
  assert.ok(visible.length > 0 && visible.length <= 19 && tris < 38000);
  assert.ok(city.traffic.mesh.count>0);
  assert.ok(visible.some((m) => m.name === 'city.street') && visible.some((m) => m.name === 'city.distant'));
  t.diagnostic(`Initial low build ${elapsed.toFixed(1)} ms. ${visible.length} batches with ${tris} triangles before view culling.`);
  city.refresh(new Vector3(500000,0,0),1);
  assert.ok(!city.group.children.some((m) => m.visible));
  let disposed = 0;
  for (const m of city.group.children) m.geometry.addEventListener('dispose',() => disposed++);
  city.dispose();
  assert.equal(disposed,city.group.children.length);
});

test('both runs and turnarounds stay on open streets, clear of lots and water', { skip: why }, async (t) => {
  const { shuttleRoutes, shuttleAt } = await import('../src/city-render-transit.js');
  const routes = shuttleRoutes();
  assert.ok(routes.length>=3);
  for (const q of routes) {
    let last = shuttleAt(q,0);
    for (let d=0; d<=q.length; d+=2) {
      const p = shuttleAt(q,d);
      if (!onStreet(p.s,p.c) || lotAt(p.s,p.c,3) || waterAt(p.s,p.c)>-1) assert.fail(`Shuttle off route at ${JSON.stringify(p)}`);
      assert.ok(Math.hypot(last.s-p.s,last.c-p.c)<4);
      last = p;
    }
    assert.deepEqual(shuttleAt(q,q.length),shuttleAt(q,0));
  }
  t.diagnostic(`${routes.length} routes, ${routes.reduce((n,q) => n+q.count,0)} shuttles on the Ring`);
});

test('the street texture links both Exchange banks, leaves the pad clear and retains the surveyed heights', { skip: why }, async (t) => {
  const { blockTexture } = await import('../src/city-ground.js');
  const { walkAt } = land();
  for (const w of [4096,8192]) {
    const start = performance.now(), tex = blockTexture(w);
    const { data, width, height } = tex.image;
    assert.equal(width,w);
    assert.equal(height,w/32);
    const read = (s,c) => {
      const at = 4*(Math.floor(s*width/ROUND) + width * Math.floor((0.5+c/940)*height));
      return data.subarray(at,at+4);
    };
    assert.equal(read(DECK_S,0)[1],0);
    for (const b of BUILDINGS) {
      const [roof,paving] = read(b.s,b.c);
      assert.ok(roof >= b.h*0.91 && roof <= b.h, `${b.id} has ${roof} m`);
      assert.equal(paving,255);
    }
    for (const side of [-1,1]) {
      let lit = 0;
      for (let s=4500; s<5920; s+=5) {
        for (const c of [walkAt(s,side)+side*3.2, side*(WALL_LANE-12)]) {
          const [roof,cover,,road] = read(s,c);
          if (roof || (cover > 182 && road > 95)) lit++;
        }
      }
      assert.ok(lit > 550,`${lit} of 568 sections along side ${side}`);
    }
    t.diagnostic(`${w}-wide streets, ${Math.round(performance.now()-start)} ms`);
    tex.dispose();
  }
});
