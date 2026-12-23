// What stands on the flight deck's aprons, as its plan has it (ring-yard-plan.js): plain numbers, asked in Node. MIT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DECK_S0, DECK_S1 } from '../src/ring-land.js';
import { halfSpan } from '../src/craft-shape.js';
import { APRON_IN, APRON_OUT, BAYS, BAY_LONG, HAULS, hauls, yard } from '../src/ring-yard-plan.js';

// a thing's corners on the deck
const corners = ({ s, c, turn, l, w }) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => [s + (i * l / 2) * Math.cos(turn) - (j * w / 2) * Math.sin(turn), c + (i * l / 2) * Math.sin(turn) + (j * w / 2) * Math.cos(turn)]);
// whether two of them overlap: no line along a side of either parts them
function meet(a, b) {
  const A = corners(a), B = corners(b);
  for (const t of [a.turn, a.turn + Math.PI / 2, b.turn, b.turn + Math.PI / 2]) {
    const d = (p) => p[0] * Math.cos(t) + p[1] * Math.sin(t), x = A.map(d), y = B.map(d);
    if (Math.max(...x) < Math.min(...y) || Math.max(...y) < Math.min(...x)) return false;
  }
  // a craft is not a box: whether any of the other lies under its own outline
  for (const [k, o] of [[a, b], [b, a]]) if (k.kind === 'craft') {
    for (let i = -20; i <= 20; i++) for (let j = -20; j <= 20; j++) {
      const x = (i / 20) * (o.l / 2), y = (j / 20) * (o.w / 2), s = o.s + x * Math.cos(o.turn) - y * Math.sin(o.turn) - k.s, c = o.c + x * Math.sin(o.turn) + y * Math.cos(o.turn) - k.c;
      const u = s * Math.cos(k.turn) + c * Math.sin(k.turn), v = Math.abs(c * Math.cos(k.turn) - s * Math.sin(k.turn));
      if (u < 16 && u > -18 && v < halfSpan(Math.max(u, -15))) return true;
    }
    return false;
  }
  return true;
}

test('what stands on the deck stands on its aprons, clear of the landing lane, the pads and the ways from them', () => {
  const all = yard();
  for (const kind of ['craft', 'pod', 'tank', 'mast', 'screen', 'tug']) assert.ok(all.some((o) => o.kind === kind), `there is a ${kind}`);
  for (const o of all) for (const [s, c] of corners(o)) {
    assert.ok(Math.abs(c) > APRON_IN - 0.01 && Math.abs(c) < APRON_OUT + 3, `a ${o.kind}'s corner ${c.toFixed(1)} m from the plane`);
    assert.ok(s > DECK_S0 + 12 && s < DECK_S1 - 12, `a ${o.kind} off the deck's end at ${s.toFixed(0)}`);
  }
});

test('a way in is kept to every hangar, and no two things stand in one place', () => {
  const all = yard();
  for (const side of [-1, 1]) for (let id = 0; id < BAYS; id++) {
    const way = { kind: 'way', s: DECK_S0 + (id + 0.5) * BAY_LONG, c: side * (APRON_IN + APRON_OUT) / 2, turn: Math.PI / 2, l: APRON_OUT - APRON_IN, w: 24 };
    for (const o of all) assert.ok(!meet(way, o), `a ${o.kind} at ${o.s.toFixed(0)}, ${o.c.toFixed(0)} stands in hangar ${id}'s way`);
  }
  for (let i = 0; i < all.length; i++) for (let j = 0; j < i; j++) {
    const a = all[i], b = all[j];
    if (a.kind === 'pod' && b.kind === 'pod' && a.s === b.s && a.c === b.c) { assert.ok(Math.abs(a.h - b.h) > 2.5, 'pods stacked, not one in another'); continue; }
    assert.ok(!meet(a, b), `a ${a.kind} in a ${b.kind} at ${a.s.toFixed(0)}, ${a.c.toFixed(0)}`);
  }
});

test('the tugs keep their lane, clear of what stands there and of each other, at one speed', () => {
  const all = yard();
  for (let t = 0; t < 900; t += 3.7) {
    const H = hauls(t), G = hauls(t + 0.5);
    assert.equal(H.length, 2 * HAULS);
    H.forEach((h, i) => {
      const train = { kind: 'train', s: h.s - h.way * 7.3, c: h.c, turn: 0, l: 22, w: 2.6 };
      for (const o of all) assert.ok(!meet(train, o), `a tug through a ${o.kind} at ${h.s.toFixed(0)}`);
      for (let j = 0; j < i; j++) assert.ok(!meet(train, { s: H[j].s - H[j].way * 7.3, c: H[j].c, turn: 0, l: 22, w: 2.6 }), 'two tugs in one place');
      assert.ok(h.s > DECK_S0 + 20 && h.s < DECK_S1 - 20);
      const v = Math.abs(G[i].s - h.s) / 0.5;
      assert.ok(v < 5.51, `${v.toFixed(2)} m/s`);
    });
  }
});
