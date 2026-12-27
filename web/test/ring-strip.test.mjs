// CPU checks for the strip's actual lamp positions and the shared near/distant shaders.
// No WebGL context, flight or browser required. MIT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FLUSH, HALF_S, MASTS, PADS, PAD_R, WAY, flush, lamps } from '../src/ring-deck-plan.js';
import { why } from './three-here.mjs';

test('the four inbound pairs on every pad use existing, opposing lamps', { skip: why }, async () => {
  const { LEAD, LEAD_LENGTH, lampPoints } = await import('../src/ring-deck-lamps.js');
  const plan = flush(), edges = plan.filter((l) => l.kind === FLUSH.edge);
  assert.equal(LEAD.count, 4);
  assert.ok(LEAD.spacing > PAD_R && LEAD_LENGTH < (PADS[1] - PADS[0]) / 2);
  for (const pad of PADS) {
    for (let step = 1; step <= LEAD.count; step++) {
      const target = pad + LEAD.spacing * step;
      const pair = edges.filter((l) => l.at === target && l.s === target);
      assert.deepEqual(pair.map((l) => l.c), [-WAY, WAY]);
    }
  }
  const lights = lampPoints({}, {}, {});
  assert.equal(lights.geometry.getAttribute('aLamp').count, plan.length + MASTS.length + lamps().filter((l) => l.post).length);
  lights.geometry.dispose();
  lights.material.dispose();
});

test('the centre sweep reaches the far pad past its first cycle and stops short of each rim', { skip: why }, async () => {
  const { RUN, BEAT, LAMP_LEVELS } = await import('../src/ring-deck-lamps.js');
  const cycle = RUN.speed * RUN.every;
  assert.ok(HALF_S - PADS[0] - RUN.stop > cycle, 'the run to pad 1 is longer than a single sweep');
  assert.ok(Number.isInteger(BEAT / RUN.every));
  assert.ok(RUN.stop > PAD_R && RUN.stop < 40);
  assert.match(LAMP_LEVELS, /behind = mod\(phase - \(750\.0 - s\) \+ 8\.0, cycle\) - 8\.0/);
  const mod = (x, m) => x - m * Math.floor(x / m);
  for (const pad of PADS) {
    const run = flush().filter((l) => l.kind === FLUSH.thread && l.s >= pad + RUN.stop);
    assert.ok(Math.min(...run.map((l) => l.s)) < pad + 50);
    for (const l of run) {
      const d = HALF_S - l.s;
      const phase = mod((d / RUN.speed) / RUN.every, 1) * cycle;
      const behind = mod(phase - d + RUN.rise, cycle) - RUN.rise;
      assert.ok(Math.abs(behind) < 1e-8, 'the lens lights when the train arrives');
    }
  }
});

test('near and distant edge lights use one colour rule and all tiers use the same strip', { skip: why }, async () => {
  const { LAMP_LEVELS, lampPoints } = await import('../src/ring-deck-lamps.js');
  const { floorMesh, platesPass } = await import('../src/ring-deck-floor.js');
  const points = lampPoints({}, {}, {});
  assert.ok(points.material.vertexShader.includes(LAMP_LEVELS));
  const baked = platesPass({ uWet: { value: 1 } });
  for (const tier of [0, 1, 2]) {
    const floor = floorMesh({}, tier, true);
    const shader = floor.material.fragmentShader;
    assert.ok(shader.includes(LAMP_LEVELS));
    assert.match(shader, /lampLevel\(4\.0, k, t\)/);
    assert.equal(floor.geometry.getAttribute('aAt').count, 129 * (tier ? 2 : 17) + 8);
    for (const source of [shader, baked.material.fragmentShader]) {
      assert.match(source, /float fastener =/);
      assert.match(source, /float backing =/);
      assert.match(source, /float station =/);
      assert.doesNotMatch(source.replace(/\/\/[^\n]*/g, ''), /\b(?:undefined|NaN)\b/);
    }
    floor.geometry.dispose();
    floor.material.dispose();
  }
  baked.dispose();
  points.geometry.dispose();
  points.material.dispose();
});
