import { test } from 'node:test';
import assert from 'node:assert/strict';
import { why } from './three-here.mjs';
import { GATEWAY as G, HALL, VIEW, ENTRY, LIFT, OVERLOOK, PAD, setLift } from '../src/visit-plan.js';

test('the aircraft sees the same terminal, the lift moves, and all the masonry fits its aircraft envelope', { skip: why }, async (t) => {
  const THREE = await import('three');
  const { Gateway } = await import('../src/visit-render.js');
  const { openLight } = await import('../src/ring-light.js');
  const scene = new Gateway(openLight(), 1);
  const centre = new THREE.Vector3().setFromMatrixPosition(scene.group.matrix);
  scene.group.updateMatrixWorld(true);
  scene.refresh(centre, 1);
  assert.ok(scene.group.visible && scene.detail.visible && scene.folk.n > 0);
  assert.ok(scene.folk.data.every(Number.isFinite));
  let count = 0;
  for (const m of [scene.structure,scene.glazing,scene.detail]) {
    const { position:p, aMove:a, normal:n } = m.geometry.attributes;
    assert.ok(n.array.every(Number.isFinite));
    count += m.geometry.index.count / 3;
    for (let i = 0; i < p.count; i++) {
      for (const [y, ground, upper] of [[HALL.floor,1,0],[VIEW.floor,0,1]]) {
        const point = new THREE.Vector3(p.getX(i) + a.getY(i)*ground + a.getZ(i)*upper,p.getY(i)+a.getX(i)*y,p.getZ(i));
        point.applyMatrix4(scene.group.matrix);
        assert.ok(Math.abs(Math.atan2(point.x,point.z)*5000-G.s) <= G.l/2, 'along the floor');
        assert.ok(Math.abs(point.y-G.c) <= G.w/2, 'across the floor');
        assert.ok(5000-Math.hypot(point.x,point.z) <= G.h, 'height');
      }
    }
  }
  t.diagnostic(count+' static triangles');
  assert.ok(count < 11000);
  setLift(8,0,0);
  scene.refresh(centre, 2);
  assert.deepEqual(scene.car.toArray(), [8,0,0]);
  setLift(HALL.floor,1,0);
  scene.refresh(centre.clone().addScalar(800),3);
  assert.ok(scene.group.visible && !scene.detail.visible && !scene.visitors.visible);
  scene.dispose();
});

test('the doorway, lift and ship view have a physical line of sight past the static geometry', { skip: why }, async () => {
  const THREE = await import('three');
  const { Gateway } = await import('../src/visit-render.js');
  const { openLight } = await import('../src/ring-light.js');
  const scene = new Gateway(openLight(), 1);
  scene.group.updateMatrixWorld(true);
  // Only fixed, opaque surfaces block a view. Moving doors slide clear on their floor.
  const meshes = [scene.structure,scene.detail];
  const xyz = (q,h) => new THREE.Vector3((5000-h)*Math.sin(q.s/5000),q.c,(5000-h)*Math.cos(q.s/5000));
  const check = (a,b) => {
    const d = b.clone().sub(a), ray = new THREE.Raycaster(a,d.clone().normalize(),0,d.length());
    const hits = ray.intersectObjects(meshes).filter((x) => {
      const move = x.object.geometry.attributes.aMove;
      return move.getX(x.face.a)===0 && move.getY(x.face.a)===0 && move.getZ(x.face.a)===0;
    });
    assert.equal(hits.length,0,hits.map((h) => h.point.clone().applyMatrix4(scene.group.matrix.clone().invert()).toArray().join(',')).join(' | '));
  };
  check(xyz(ENTRY,1.7),xyz(LIFT,1.7));
  // The first low-tier capture settled 18 cm away from the requested position.
  // Exercise the full aircraft outline, either side of the mark, and that exact spot.
  const positions = [{s:2553.67307,c:51.340974}];
  for (const ds of [-1.3,0,1.3]) for (const dc of [-.4,.5,1.7]) positions.push({s:OVERLOOK.s+ds,c:OVERLOOK.c+dc});
  for (const from of positions) {
    for (const [dx,z,h] of [[0,0,3.5],[17,0,2],[-17,0,3],[0,8,2],[0,-8,2],[12,0,7]]) {
      check(xyz(from,VIEW.floor+1.7),xyz({s:PAD+dx,c:z},h));
    }
  }
  scene.dispose();
});
