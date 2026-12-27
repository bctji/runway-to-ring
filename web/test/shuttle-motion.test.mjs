// The shuttle instances use the same station frame as the traffic sampler. MIT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { why } from './three-here.mjs';
import { DT } from '../src/core.js';
import { RF, ROUND, along } from '../src/ring-land.js';
import { shuttleRoutes, nearbyShuttles } from '../src/shuttle-motion.js';

const xyz = ({ s, c, h }) => [(RF-h)*Math.sin(s/RF), c, (RF-h)*Math.cos(s/RF)];
const distance = (a, b) => Math.hypot(a[0]-b[0], a[1]-b[1], a[2]-b[2]);
function sample(t, s=0, c=0, h=0, reach=12000) {
  const out = new Map();
  const n = nearbyShuttles(s, c, h, t, reach, (id, s, c, h, vs, vc, vh, radius) => {
    assert.ok(Number.isInteger(id) && id >= 0 && id < 100000 && !out.has(id));
    assert.ok(s >= 0 && s < ROUND && [s,c,h,vs,vc,vh,radius].every(Number.isFinite));
    out.set(id, { s, c, h, vs, vc, vh, radius });
  });
  assert.equal(n, out.size);
  return out;
}

test('off-camera traffic has fixed IDs, clock and range on either side of the seam', t => {
  const source = readFileSync(new URL('../src/shuttle-motion.js', import.meta.url), 'utf8');
  assert.doesNotMatch(source, /from\s+['"]three(?:['"]|\/)/);
  const time = 1230.02, all = sample(time), routes = shuttleRoutes();
  const count = routes.reduce((n, q) => n + q.count, 0);
  assert.equal(all.size, count * 3);
  assert.equal(all.size, 357);
  for (const id of [1, 43, 151, 235, 355]) {
    const p = all.get(id);
    for (const reach of [0, 4, 175, 1300]) {
      const wanted = [...all].filter(([,q]) => distance(xyz(p), xyz(q)) <= reach + q.radius);
      const nearby = sample(time, p.s - 3*ROUND, p.c, p.h, reach);
      assert.deepEqual([...nearby], wanted);
      assert.deepEqual(sample(time, p.s + ROUND, p.c, p.h, reach), nearby);
    }
  }
  assert.equal(sample(time, 0, 0, 400, 30).size, 0);
  assert.deepEqual(sample(time), all, 'replaying the same clock after arbitrary queries must not alter traffic');
  t.diagnostic(`${routes.length} routes, ${count} vehicles, ${all.size} spheres`);
});

test('both turnarounds and the loop boundary use the last tick of each moving body part', () => {
  const q = shuttleRoutes()[0], turn = q.length/2 - q.span;
  const epoch = Math.ceil(q.lo / q.length) * q.length;
  const phases = [0, q.span/2, q.span+turn/2, (q.length+q.span)/2, q.length-turn/2, q.length];
  const centres = phases.map(phase => {
    const t = (epoch + phase - q.lo) / q.speed;
    const now = sample(t), prior = sample(t - DT);
    for (const [id, p] of now) {
      const last = prior.get(id);
      assert.ok(Math.abs(p.vs - along(p.s, last.s)/DT) < 1e-7);
      assert.ok(Math.abs(p.vc - (p.c-last.c)/DT) < 1e-7);
      assert.ok(Math.abs(p.vh - (p.h-last.h)/DT) < 1e-7);
    }
    return now.get(1);
  });
  assert.ok(centres[1].vs > 10 && centres[3].vs < -10);
  assert.ok(centres[2].vc > 9 && centres[4].vc < -9);
  assert.ok(distance(xyz(centres[0]), xyz(centres[5])) < 1e-7);
  assert.ok(Math.abs(centres[0].vs - centres[5].vs) < 1e-7);
});

test('moving street instances and collision spheres agree at both detail ranges', { skip: why }, async t => {
  const { ShuttleLine } = await import('../src/city-render-transit.js');
  const { BufferGeometry, Vector3, Matrix4, MeshBasicMaterial } = await import('three');
  for (const tier of [0, 2]) {
    let vertices;
    const line = new ShuttleLine(new MeshBasicMaterial(), block => {
      vertices = block.position;
      return new BufferGeometry();
    }, tier);
    const hash = createHash('sha256');
    const matrix = new Matrix4(), v = new Vector3();
    let n = 0, error = 0;
    for (const [i, route] of line.paths.entries()) {
      const a = (route.lo + route.span / 2) / RF;
      const eye = new Vector3((RF - 24) * Math.sin(a), 20, (RF - 24) * Math.cos(a));
      for (const seconds of [0, 1125.02, 873.1 + i, 9840.94]) {
        line.refresh(eye, seconds);
        assert.ok(line.mesh.visible);
        const traffic = sample(seconds, a * RF, 20, 24, line.range + 6);
        const centres = [...traffic].filter(([id]) => id % 3 === 1).map(([id,p]) => [id, xyz(p)]);
        for (let k = 0; k < line.mesh.count; k++) {
          line.mesh.getMatrixAt(k, matrix);
          const middle = v.set(0, 1.52, 0).applyMatrix4(matrix).toArray();
          const match = centres.find(([,p]) => distance(middle, p) < 0.001);
          assert.ok(match, 'every rendered body must have a live traffic record');
          for (const j of [-1,0,1]) {
            const p = traffic.get(match[0] + j);
            const drawn = v.set(j*8/3, 1.52, 0).applyMatrix4(matrix).toArray();
            error = Math.max(error, distance(xyz(p), drawn));
            assert.equal(p.radius, 2.33);
          }
        }
        hash.update(line.mesh.instanceMatrix.array.subarray(0, 16 * line.mesh.count));
        n += line.mesh.count;
      }
    }
    assert.ok(error < 0.001, 'submillimetre agreement with the float draw matrices');
    for (let i = 0; i < vertices.length; i += 3) {
      const p = vertices.slice(i, i + 3);
      assert.ok([-1,0,1].some(j => distance(p, [j*8/3, 1.52, 0]) <= 2.33), 'mesh vertex outside traffic volumes');
    }
    t.diagnostic(JSON.stringify({ tier, n, error, digest: hash.digest('hex') }));
    line.mesh.geometry.dispose();
    line.mesh.material.dispose();
    line.mesh.dispose();
  }
});
