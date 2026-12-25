// The people for any place (src/folk-pose.js, folk-clothes.js, folk-shape.js): the foot that bears stays where it was put, nobody's feet are in the ground,
// a runner is off it twice a stride and a walker never; hands are where they are said to be, on a rung, before the brow, on the rock; the head follows what it
// follows; one thing goes over into the next without a jump; and a dozen of them cost what they may. No browser. MIT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clothes, DYES } from '../src/folk-clothes.js';
import { BONES, CAN, J, REST, WITH, bones, carried, climbing, gait, poseOf, posed, rest, skin } from '../src/folk-pose.js';
import { BONE, DYE, KINDS, person } from '../src/folk-shape.js';

const far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), right = (p) => p, left = (p) => [p[0], p[1], -p[2]], OWN = [0.03, 0.31, 0.47, 0.62, 0.88];
const shape = (kind, fine = 1) => { const s = person(kind, fine); return { s, w: skin(s) }; };
const MOVES = [...CAN.map((does) => ({ does })), ...[0.9, 1.4, 2.2].map((pace) => ({ does: 'walk', pace })), ...[3, 4.6, 6].map((pace) => ({ does: 'run', pace })), ...WITH.map((arm) => ({ does: 'run', arm })), { does: 'hold', wind: [18, 0, 5] }, { does: 'stand', wind: [-17, 0, 6] }, { does: 'walk', wind: [12, 0, -9] }];

test('the shape stands as it was made when its bones are as they were', () => {
  const P = { ...rest(), hips: [0, 0, 0], feet: [-1, 1].map((g) => ({ at: [0, 0, g * REST.ankle[2]], toes: 0, out: 0 })), hands: [-1, 1].map((g) => ({ at: [REST.grip[0], REST.grip[1], g * REST.grip[2]], elbow: [-1, 0, 0], on: 'chest' })) };   // a hair short of straight, a knee and an elbow are two or three centimetres out of the line
  const M = bones(P), { s, w } = shape(KINDS.suit), at = posed(s, w, M);
  let most = 0;
  for (let i = 0; i < s.kit.nv; i++) most = Math.max(most, far(at.subarray(i * 3, i * 3 + 3), s.kit.pos.subarray(i * 3, i * 3 + 3)));
  assert.ok(most < 0.045, `a corner ${(1000 * most).toFixed(1)} mm off`);
  assert.equal(M.length, BONES * 12);
});

test('the foot that bears stays where it was put down; no foot is in the ground, nor short of where it belongs', () => {
  for (const kind of [KINDS.suit, KINDS.shirt]) {
    const { s, w } = shape(kind, 0.42), soles = [...Array(s.kit.nv).keys()].filter((i) => s.dyes[i] === DYE.shoes && s.kit.pos[i * 3 + 1] < 0.03);
    for (const q of MOVES) {
      if (q.does === 'climb') continue;
      for (const own of OWN) for (let t = 0.5; t < 2.1; t += 0.043) {
        const M = bones(poseOf({ ...q, since: t, own })), at = posed(s, w, M);
        assert.ok(M.short < 0.05, `${JSON.stringify(q)} at ${t.toFixed(2)} s, ${own}: short by ${(1000 * M.short).toFixed(0)} mm`);
        const low = Math.min(...soles.map((i) => at[i * 3 + 1]));
        assert.ok(low > -0.045, `${JSON.stringify(q)} at ${t.toFixed(2)} s, ${own}: ${(1000 * low).toFixed(0)} mm into the ground`);
      }
    }
  }
  for (const [does, pace] of [['walk', 0.9], ['walk', 1.4], ['walk', 2.2], ['run', 3], ['run', 4.6], ['run', 6]]) for (const i of [0, 1]) {
    let put = null, most = 0, times = 0;
    for (let t = 0; t < 3; t += 1 / 240) {
      const F = poseOf({ does, pace, since: t, own: 0.2 }).feet[i], x = F.at[0] + pace * t;
      if (!F.bears) { put = null; continue; }
      if (put === null) { put = x; times++; }
      most = Math.max(most, Math.abs(x - put));
    }
    assert.ok(times > 1 && most < 1e-9, `${does} at ${pace} m/s: a foot slid ${(1000 * most).toFixed(2)} mm`);
  }
});

test('a runner is off the ground twice a stride, a walker never, and somebody in a hurry leans into it', () => {
  const air = (does, pace) => { let n = 0, up = 0; for (let t = 0; t < 4; t += 1 / 480) { const F = poseOf({ does, pace, since: t, own: 0 }).feet; n++; if (!F[0].bears && !F[1].bears) up++; } return up / n; };
  assert.equal(air('walk', 1.4), 0);
  assert.ok(air('run', 4.6) > 0.25 && air('run', 4.6) < 0.6, `${air('run', 4.6)} of the time in the air`);
  assert.ok(air('run', 6) > air('run', 3), 'and more, the faster');
  const ahead = (q) => { const M = bones(poseOf(q)); return carried(M, J.head, [0, 1.6, 0])[0] - carried(M, J.hips, REST.hips)[0]; };
  for (const since of [0.1, 0.4, 0.7]) assert.ok(ahead({ does: 'run', pace: 5.5, since }) > 0.1 && ahead({ does: 'run', pace: 5.5, since }) > ahead({ does: 'walk', since }), 'a runner\'s head is before the hips');
  assert.ok(gait(4.6).run && !gait(1.4).run);
});

test('a limb is whole at its joints and as long as it is, whatever it does', () => {
  for (const q of MOVES) for (const own of OWN) for (let t = 0; t < 1.5; t += 0.11) {
    const M = bones(poseOf({ ...q, since: t, own }));
    for (const v of M) assert.ok(Number.isFinite(v), JSON.stringify(q));
    for (const [a, b, p] of [[J.thighR, J.shinR, right(REST.knee)], [J.thighL, J.shinL, left(REST.knee)], [J.hips, J.thighR, right(REST.hip)], [J.shinR, J.footR, right(REST.ankle)], [J.armR, J.foreR, right(REST.elbow)], [J.armL, J.foreL, left(REST.elbow)], [J.chest, J.armR, right(REST.shoulder)], [J.hips, J.chest, REST.waist], [J.chest, J.head, REST.neck]]) assert.ok(far(carried(M, a, p), carried(M, b, p)) < 1e-6, `${JSON.stringify(q)}: bones ${a} and ${b} come apart by ${far(carried(M, a, p), carried(M, b, p))}`);
  }
});

test('a hand is where it is said to be: before the brow, over the head, on the helmet, on the ground', () => {
  for (const own of OWN) for (const does of ['stand', 'run']) for (let since = 1; since < 2; since += 0.13) {
    const M = (arm) => bones(poseOf({ does, arm, since, own })), at = (m, j, p) => carried(m, j, p), s = M('shield'), h = M('helmet'), w = M('wave');
    const brow = at(s, J.head, [0.1, 1.63, 0]), hand = at(s, J.foreR, right(REST.grip));
    assert.ok(far(hand, brow) < 0.17 && hand[0] > at(s, J.head, [0.08, 1.63, 0])[0], `${does}: the hand is ${far(hand, brow).toFixed(2)} m from the brow`);
    assert.ok(far(at(h, J.foreL, left(REST.grip)), at(h, J.head, [0.02, 1.76, -0.05])) < 0.13, 'on the helmet');
    assert.ok(at(w, J.foreR, right(REST.grip))[1] > at(w, J.head, [0, 1.75, 0])[1] - 0.02, 'as high as the head, waving');
  }
  const M = bones(poseOf({ does: 'hold', since: 1, own: 0.4, wind: [15, 0, 0] })), down = carried(M, J.foreL, left(REST.grip));
  assert.ok(down[1] < 0.14, `the hand is ${down[1].toFixed(2)} m over the ground`);
  const M2 = bones(poseOf({ does: 'hold', since: 1, own: 0.4, grip: [0.35, 0.3, -0.2] }));
  assert.ok(far(carried(M2, J.foreL, left(REST.grip)), [0.35, 0.3, -0.2]) < 0.02, 'and on what there is to hold on to');
  assert.ok(carried(M, J.head, [0, 1.75, 0])[1] < 1.25, 'small, down there');
});

test('on a ladder a hand and the other foot hold a rung, and go up two at a time', () => {
  const rung = 0.371, rate = 0.62, first = 0.28, out = 0.3;
  let held = 0;
  for (let t = 0; t < 4; t += 1 / 60) {
    const P = poseOf({ does: 'climb', since: t, own: 0, rung, rate, first, out }), M = bones(P), gone = rate * t;
    assert.ok(M.short < 0.02, `short by ${(1000 * M.short).toFixed(0)} mm at ${t.toFixed(2)} s`);
    for (const [i, j, p] of [[0, J.foreL, left(REST.grip)], [1, J.foreR, right(REST.grip)]]) if (P.hands[i].bears) { const y = carried(M, j, p)[1] + gone, n = (y - first) / rung; held++; assert.ok(Math.abs(n - Math.round(n)) * rung < 0.02, `a hand between rungs, ${n.toFixed(2)}`); }
    for (const i of [0, 1]) if (P.feet[i].bears) { const n = (P.feet[i].at[1] + gone - first) / rung; assert.ok(Math.abs(n - Math.round(n)) * rung < 1e-6, `a foot between rungs, ${n.toFixed(2)}`); }
    assert.ok(P.hands[0].bears || P.hands[1].bears, 'never without a hand on it');
  }
  assert.ok(held > 200 && Math.abs(climbing(2 * rung / rate, { rung, rate }) - 1) < 1e-9);
});

test('the head follows what it follows, as far as a neck goes', () => {
  for (const does of ['stand', 'run']) for (const [x, y, z] of [[20, 4, 0], [20, 12, 8], [10, 14, -9], [12, 1, 14], [6, 9, 2]]) {
    const M = bones(poseOf({ does, since: 1.3, own: 0.62, look: [x, y, z] })), eye = carried(M, J.head, [0.08, 1.6, 0]), nose = carried(M, J.head, [1.08, 1.6, 0]), to = [x - eye[0], y - eye[1], z - eye[2]], n = [nose[0] - eye[0], nose[1] - eye[1], nose[2] - eye[2]];
    const off = (Math.acos((to[0] * n[0] + to[1] * n[1] + to[2] * n[2]) / Math.hypot(...to) / Math.hypot(...n)) * 180) / Math.PI;
    assert.ok(off < 12, `${does}: ${off.toFixed(0)} degrees off ${[x, y, z]}`);
  }
  const back = bones(poseOf({ does: 'stand', since: 1, look: [-20, 2, 1] })), n = [0, 1, 2].map((i) => carried(back, J.head, [1, 1.6, 0])[i] - carried(back, J.head, [0, 1.6, 0])[i]);
  assert.ok(n[0] > -0.75, 'nobody\'s head goes right round');
});

test('nothing jumps: neither within what they do nor from one thing to the next', () => {
  const { s, w } = shape(KINDS.climber, 0.42), dt = 1 / 120, step = (a, b) => { let m = 0; for (let i = 0; i < a.length; i += 3) m = Math.max(m, Math.hypot(a[i] - b[i], a[i + 1] - b[i + 1], a[i + 2] - b[i + 2])); return m / dt; };
  for (const q of [...MOVES, { does: 'hold', was: 'run', before: 3.2 }, { does: 'climb', was: 'run', before: 1.7 }, { does: 'stand', was: 'run', before: 2 }, { does: 'run', was: 'hold', before: 4, wind: [14, 0, 0] }, { does: 'sit', was: 'stand', before: 9 }, { does: 'wave', was: 'look', before: 1 }]) {
    let was = null, most = 0, when = 0;
    for (let t = 0; t < 2.4; t += dt) { const at = posed(s, w, bones(poseOf({ ...q, since: t, own: 0.3 }))); if (was && step(at, was) > most) { most = step(at, was); when = t; } was = at; }
    assert.ok(most < 17, `${JSON.stringify(q)}: ${most.toFixed(0)} m/s at ${when.toFixed(2)} s`);
  }
  assert.deepEqual(poseOf({ does: 'run', since: 2.2, own: 0.4 }), poseOf({ does: 'run', since: 2.2, own: 0.4 }), 'and it is a function of what it is given');
});

test('every kind has its clothes, a number of one\'s own chooses them, and what nobody can do or be is said', () => {
  assert.ok(DYES > Math.max(...Object.values(DYE)));
  for (const kind of Object.values(KINDS)) {
    const s = person(kind, 0.42), seen = new Set();
    for (const own of OWN) { const c = clothes(kind, own); seen.add(JSON.stringify(c)); assert.deepEqual(c, clothes(kind, own)); for (const d of new Set(s.dyes)) assert.ok(c[d] && c[d].length === 4 && c[d].every((v) => v >= 0 && v <= 4), `kind ${kind}: no colour for dye ${d}`); }
    assert.ok(seen.size > 3, 'they are not all alike');
  }
  const [r, g, b] = clothes(KINDS.suit, 0.3)[DYE.top];
  assert.ok(r > 3 * g && g > 5 * b, 'a suit to be seen in the sea is orange');
  assert.throws(() => poseOf({ does: 'fly' }), /nobody can fly: stand/);
  assert.throws(() => poseOf({ does: 'stand', arm: 'juggle' }), /no arm can juggle/);
});

test('what is worn under something stays under it: no wind gets at it, and what is over it is wider', () => {
  const rowsAt = (s, dye, y0, y1) => [...Array(s.kit.nv).keys()].filter((i) => s.dyes[i] === dye && s.kit.pos[i * 3 + 1] >= y0 && s.kit.pos[i * 3 + 1] <= y1), boots = { suit: DYE.shoes, hut: DYE.shoes, climber: DYE.cuff };
  for (const fine of [1, 0.42, 0.2]) {
    for (const [kind, over] of Object.entries(boots)) {
      const { s, w } = shape(KINDS[kind], fine), top = Math.max(...rowsAt(s, over, 0.2, 0.6).map((i) => s.kit.pos[i * 3 + 1])), legs = rowsAt(s, DYE.legs, 0, 0.7);
      assert.ok(top > 0.25 && legs.length > 5 && legs.every((i) => w.flies[i] === 0), `${kind} at ${fine}: trousers that fly inside a boot`);
      const hem = Math.min(...legs.map((i) => s.kit.pos[i * 3 + 1]));
      assert.ok(hem < top - 0.01 && hem > top - 0.04, `${kind} at ${fine}: trousers that end at ${hem.toFixed(3)}, in a boot up to ${top.toFixed(3)}`);
    }
    for (const kind of ['suit', 'crew']) { const { s, w } = shape(KINDS[kind], fine); for (let i = 0; i < s.kit.nv; i++) if ([BONE.armL, BONE.armR, BONE.legL, BONE.legR].includes(Math.floor(s.bones[i] + 0.005))) assert.equal(w.flies[i], 0, `${kind} at ${fine}: cloth that flies out from under its tape`); }
    const free = shape(KINDS.shirt, fine);
    assert.ok(rowsAt(free.s, DYE.legs, 0, 0.3).some((i) => free.w.flies[i] > 0.1), 'and trousers that nothing holds do fly');
    const { s, w } = shape(KINDS.doctor, fine), shirt = rowsAt(s, DYE.top, 0.5, 1.4), coat = rowsAt(s, DYE.coat, 0.5, 0.7);
    assert.ok(shirt.length > 8 && shirt.every((i) => w.flies[i] === 0) && coat.some((i) => w.flies[i] > 0.5), `the doctor at ${fine}: a shirt that flies under the coat`);
  }
  // a belt is seen all the way round, and the waistcoat but for under the arms: straight ahead, behind and to the sides it is out past what it holds, whichever way they are turned
  const reach = (at, tris, dir, y) => {   // how far out it goes that way from the middle, at a height
    let far = -1;
    for (const c of tris) {
      const cut = [];
      for (let k = 0; k < 3; k++) { const u = at.subarray(c[k] * 3, c[k] * 3 + 3), v = at.subarray(c[(k + 1) % 3] * 3, c[(k + 1) % 3] * 3 + 3); if (u[1] > y !== v[1] > y) { const q = (y - u[1]) / (v[1] - u[1]); cut.push([u[0] + q * (v[0] - u[0]), u[2] + q * (v[2] - u[2])]); } }
      if (cut.length < 2) continue;
      const [a, b] = cut, off = (p) => p[0] * dir[1] - p[1] * dir[0], q = off(a) / (off(a) - off(b));
      if (off(a) > 0 !== off(b) > 0) far = Math.max(far, (a[0] + q * (b[0] - a[0])) * dir[0] + (a[1] + q * (b[1] - a[1])) * dir[1]);
    }
    return far;
  };
  for (const [kind, under, y, over = DYE.strap] of [['suit', DYE.vest, 1.118], ['suit', DYE.top, 1.118], ['climber', DYE.top, 1.008], ...[1.09, 1.2, 1.3, 1.34].map((y) => ['suit', DYE.top, y, DYE.vest])]) {
    const { s, w } = shape(KINDS[kind]), of = (dye) => { const t = []; for (let i = 0; i < s.kit.ni; i += 3) { const c = [0, 1, 2].map((j) => s.kit.idx[i + j]); if (s.dyes[c[0]] === dye && Math.floor(s.bones[c[0]] + 0.005) === BONE.body) t.push(c); } return t; }, belt = of(over), held = of(under), at = posed(s, w, bones({ ...rest(), chest: [0, 0, 0] }));
    for (const dir of [[1, 0], [-1, 0], [0.8, 0.6], [0.8, -0.6], ...(over === DYE.vest ? [[-0.8, 0.6], [-0.8, -0.6]] : [[0, 1], [0, -1]])]) { const b = reach(at, belt, dir, y), h = reach(at, held, dir, y); assert.ok(b > h + 0.003, `${kind}, toward ${dir} at ${y}: what goes round it ${(1000 * (b - h)).toFixed(1)} mm out past what it holds`); }
  }
});

test('a skin\'s shares are shares, and a dozen at fifty metres are few enough triangles', () => {
  let dozen = 0;
  for (const kind of Object.values(KINDS)) for (const fine of [1, 0.42, 0.2]) {
    const { s, w } = shape(kind, fine);
    for (let i = 0; i < s.kit.nv; i++) { const a = w.share[i * 2], b = w.share[i * 2 + 1]; assert.ok(a >= 0 && b >= 0 && a + b < 1.0001 && w.flies[i] >= 0 && w.flies[i] <= 1 && w.on[i * 3] < BONES && w.on[i * 3 + 1] < BONES && w.on[i * 3 + 2] < BONES); }
    if (fine < 0.3) dozen = Math.max(dozen, 12 * s.kit.triangles);
    else assert.ok(s.kit.triangles < (fine < 1 ? 1700 : 4200), `kind ${kind} at ${fine}: ${s.kit.triangles}`);
  }
  assert.ok(dozen < 8000, `${dozen}`);   // and as many again for their shadows
});
