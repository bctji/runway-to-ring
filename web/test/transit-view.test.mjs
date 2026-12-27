import { test } from 'node:test';
import assert from 'node:assert/strict';
import { why } from './three-here.mjs';
import { journey, rideEye, rideAt, sideWindow } from '../src/transit-plan.js';

test('ride through both orientations in one shared scene and keep the main window clear', {skip:why}, async () => {
  const THREE = await import('three');
  const { RingCar } = await import('../src/transit-view.js');
  const scene = new THREE.Scene();
  for(const trip of [journey(2543,'exchange'),journey(2543,'homestead')]) {
    const carriage = new RingCar({ stage:{ scene } },trip);
    assert.ok(scene.getObjectByName('ring-line.cabin'));
    for (const at of [0,.25,.5,.85,1]) {
      const p = rideAt(trip,at*trip.duration);
      carriage.place(p);
      scene.updateMatrixWorld(true);
      const centre = new THREE.Vector3().setFromMatrixPosition(carriage.group.matrixWorld);
      assert.ok(centre.distanceTo(new THREE.Vector3(...rideEye(p)))<1e-6);
      const heading=sideWindow(trip.direction);
      const dir = new THREE.Vector3(Math.cos(heading),-.12,Math.sin(heading)).transformDirection(carriage.group.matrixWorld);
      const ray = new THREE.Raycaster(centre,dir,0,40);
      assert.equal(ray.intersectObject(scene,true).length,0);
      assert.ok(Math.abs(carriage.group.matrixWorld.determinant()-1)<1e-7);
      assert.ok(carriage.guide.geometry.getAttribute('position').array.every(Number.isFinite));
    }
    carriage.dispose();
    assert.equal(scene.children.length,0);
  }
});
