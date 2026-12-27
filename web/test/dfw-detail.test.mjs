// Static checks for the optional 17C finish, with no browser or rendering.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { why } from './three-here.mjs';
import { START } from '../src/core.js';
import { FAA, Y, toWorld } from '../../vendor/flight-web/src/airport-layout.js';

test('DFW follows the real 17C threshold, layout lights, taxi stop rows and five terminal footprints', { skip:why }, async (t) => {
  const { fieldPlan, DFWDetail } = await import('../src/dfw-detail.js');
  const THREE = await import('three');
  const plan=fieldPlan(START);
  assert.ok(Math.hypot(plan.frame.x,plan.frame.z)<.1);
  assert.equal(plan.frame.headingDeg,START.hdg);
  assert.ok(plan.lamps.length>300);
  assert.equal(plan.buildings.terminals.length,5);
  assert.ok(plan.links.length>4);
  for (const b of plan.links) {
    const x=plan.side*(plan.extent.half+FAA.taxiway.holdShort);
    assert.ok(b.x0<x && b.x1>x);
  }
  const ctx={START,airport:{group:new THREE.Group()},cam:[-67,76,2.3],alt:2.3,s:{sunU:.026,sunE:.93}};
  const detail = new DFWDetail(ctx);
  detail.update(ctx);
  assert.equal(detail.field.visible,true);
  assert.ok(detail.wet.value>.8);
  assert.ok(detail.day.value<.2);
  const p=toWorld(plan.frame,detail.local.x,detail.local.y,detail.local.z);
  assert.ok(Math.abs(p.x+67)<1e-5 && Math.abs(p.z+76)<1e-5);
  let n = 0;
  for (const mesh of [detail.surface,detail.pools,detail.faces]) {
    for (const a of Object.values(mesh.geometry.attributes)) assert.ok(a.array.every(Number.isFinite));
    assert.equal(mesh.material.depthWrite,false);
    assert.equal(mesh.castShadow,false);
    n+=mesh.geometry.index.count/3;
  }
  assert.equal(detail.pools.geometry.attributes.position.count,plan.lamps.length*4);
  for (const mesh of [detail.surface,detail.pools]) {
    const p=mesh.geometry.attributes.position;
    for (let i=0;i<p.count;i++) assert.ok(p.getY(i) < Y.paint+.02);
  }
  const stands=detail.faces.geometry.attributes.aSeed.array.filter((x)=>x<0).length/4;
  assert.ok(stands>0);
  t.diagnostic(plan.lamps.length+' fixtures, '+stands+' apron markings, '+n+' triangles, three material batches');
  ctx.alt=10000; detail.update(ctx); assert.equal(detail.group.visible,false);
  detail.dispose(); assert.equal(ctx.airport.group.children.length,0);
});
