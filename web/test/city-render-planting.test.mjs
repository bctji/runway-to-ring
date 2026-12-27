// The physical and visual planting use this same ground plan. MIT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BUILDINGS, lotAt } from '../src/city-plan.js';
import { crossStreets, onStreet, streetAt } from '../src/city-lanes.js';
import { DECK_S, ROUND } from '../src/ring-land.js';
import { CELL, STRIDE, treesIn } from '../src/ring-wood.js';

test('both banks, the wall routes and the cross streets are in the same floor survey', () => {
  assert.equal(crossStreets().length,BUILDINGS.length);
  for (const b of crossStreets()) {
    assert.ok(onStreet(b.s, (b.lo+b.hi)*0.5));
    const road = streetAt(b.s,Math.sign(b.lo+b.hi));
    assert.ok(road && onStreet(b.s,road.bank) && onStreet(b.s,road.wall));
    assert.ok(onStreet(b.s+ROUND,road.bank) && onStreet(b.s-ROUND,road.wall));
  }
  assert.equal(onStreet(DECK_S,0),false);
  assert.equal(streetAt(DECK_S,1),null);
});

test('no trunk in the cruise opening or on the landing run stands on a street or in a building', (t) => {
  let total = 0;
  for (const [lo,hi] of [[3870,6080],[9510,10550]]) {
    for (let i=Math.floor(lo/CELL);i<=Math.floor(hi/CELL);i++) {
      const { data,count } = treesIn(i);
      for (let j=0;j<count;j++) {
        const s=data[j*STRIDE], c=data[j*STRIDE+1];
        if (onStreet(s,c,2.5) || lotAt(s,c,5.9)) assert.fail(`Trunk at ${s}, ${c}`);
        total++;
      }
    }
  }
  assert.ok(total>50);
  t.diagnostic(`${total} planted trees and shrubs, by the same register used for collisions`);
});
