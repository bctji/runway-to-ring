// What stands round the start (earth-standing.js): sheds, houses and trees laid out from the same whole numbers as the
// country's painter, none of it on a highway, in a lake or on the airfield's ground, the copses by the fence out of every
// runway's way, and all of it the same twice. That they stand on the painter's own roofs is earth-page.test.mjs's to
// show, on the graphics card. MIT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { noiseBlocks } from '../src/earth-noise.js';
import { why } from './three-here.mjs';

const LAT = 32.91569901, S = why ? null : await import('../src/earth-standing.js'), blocks = noiseBlocks(64);
const place = why ? null : S.placeOf(LAT), HALF = 1609.344 / 2, tracts = [];
if (!why) for (let i = -10; i < 10; i++) for (let j = -10; j < 10; j++) tracts.push(S.tractAt(place, i, j));
const of = (kind) => tracts.filter((t) => t.kind === kind);

test('the tracts round the field are works, open ground and homes, and none is the airfield\'s', { skip: why }, () => {
  const [w, o, h] = ['works', 'open', 'homes'].map((k) => of(k).length);
  assert.ok(w > 25 && o > 10 && h > 90, `${w} of works, ${o} open, ${h} of homes`);
  for (const t of tracts) if (t.kind) assert.ok(Math.max(Math.abs(t.x + 900) - 3500, Math.abs(t.y + 1150) - 4300) >= 700);
  // works crowd to the highways, as the painter has them
  const by = (k) => of(k).reduce((a, t) => a + place.margin(t.x, t.y), 0) / of(k).length;
  assert.ok(by('works') > 1.5 * by('homes'), `${by('works').toFixed(2)} against ${by('homes').toFixed(2)}`);
});

test('sheds keep to their tracts, off the roads and out of the lakes', { skip: why }, () => {
  const all = of('works').flatMap((t) => S.shedsOf(place, t).map((b) => ({ ...b, t })));
  assert.ok(all.length > 250, `${all.length} sheds`);
  for (const b of all) {
    assert.ok(b.x - b.w >= b.t.i * HALF && b.x + b.w <= (b.t.i + 1) * HALF && b.y - b.d >= b.t.j * HALF && b.y + b.d <= (b.t.j + 1) * HALF);
    assert.ok(!place.taken(b.x, b.y, Math.max(b.w, b.d)) && b.h >= 6 && b.h <= 12);
  }
});

test('houses stand in rows that do not run into each other, and are the same twice', { skip: why }, () => {
  const soft = S.smaller(blocks, 16), t = of('homes')[7], all = S.homesOf(place, t, soft);
  assert.ok(all.length > 350 && all.length < 900, `${all.length} houses in a tract`);
  assert.deepEqual(S.homesOf(place, t, soft), all);
  const near = all.map((a) => Math.min(...all.filter((b) => b !== a).map((b) => Math.hypot(a.x - b.x, a.y - b.y))));
  assert.ok(near.filter((d) => d < 13).length < 0.02 * all.length, `${near.filter((d) => d < 13).length} of ${all.length} within 13 m of the next`);
  for (const b of all) assert.ok(b.x > t.i * HALF && b.x < (t.i + 1) * HALF && b.y > t.j * HALF && b.y < (t.j + 1) * HALF && !place.taken(b.x, b.y, 10));
  // a person's size: eaves a floor up on most, two floors on the rest, and none the 4.8 m of a toy's
  const low = all.filter((b) => b.h === 3.1).length, two = all.filter((b) => b.h === 5.8).length;
  assert.ok(low + two === all.length && low > 0.55 * all.length && two > 0.15 * all.length, `${low} of one floor and ${two} of two in ${all.length}`);
});

test('the copses keep 240 m from every runway\'s line, and stand along the fence', { skip: why }, () => {
  const all = S.fence(blocks, 12000);
  assert.ok(all.length > 600, `${all.length} trees`);
  for (const b of all) {
    assert.ok(S.offRunways(b.x, b.y) >= 240, `${b.x.toFixed(0)}, ${b.y.toFixed(0)}`);
    assert.ok(Math.max(Math.abs(b.x + 900) - 3500, Math.abs(b.y + 1150) - 4300) > -800);
  }
  assert.ok(Math.abs(S.offRunways(100, -2000) - 100) < 1 && S.offRunways(1515, -9000) < 1, 'a runway\'s line runs on past its ends');
});

test('a noise block made smaller keeps its mean, as the graphics card\'s own does', { skip: why }, () => {
  const mean = (g) => { let s = 0; for (let i = 0; i < g.length; i += 4) s += g[i]; return s / (g.length / 4); }, small = S.smaller(blocks, 16);
  assert.equal(small.n, 16);
  assert.equal(small.grain.length, 16 ** 3 * 4);
  assert.ok(Math.abs(mean(small.grain) - mean(blocks.grain)) < 0.3);
});

// Dallas stands 25.9 km from the runway. The houses were kept to 22 km from the start, so on the first job's way they stood 5 km
// short of the towers and were gone at 3: what stands round a low eye goes with it.
const LON = -97.02600098, DALLAS = [21160, -14920];
test('houses and sheds stand round a low eye all the way to Dallas and past it, and none on a downtown\'s own streets', { skip: why }, async () => {
  const { DOWNTOWNS } = await import('../src/earth-lights.js');
  const st = new S.Standing({}, [LAT, LON]), unit = DALLAS.map((v) => v / Math.hypot(...DALLAS));
  st.set(blocks, 0.6, 1900);
  const counts = {};
  for (const km of [5, 3, 1, -2.5]) {
    st.update(DALLAS[0] - unit[0] * km * 1000, DALLAS[1] - unit[1] * km * 1000, 150);
    const homes = st.group.children.find((c) => c.name === 'homes'), trees = st.group.children.find((c) => c.name === 'trees');
    assert.ok(st.group.visible && homes.visible && trees.visible, `${km} km from Dallas the houses are drawn`);
    counts[km] = homes.userData.count;
    assert.ok(homes.userData.count > 1500 && trees.userData.count > 300, `${km} km from Dallas: ${homes.userData.count} houses and sheds, ${trees.userData.count} trees`);
  }
  // high up they are not asked for, and far beyond the towns' outlines neither
  st.update(DALLAS[0], DALLAS[1], 1600);
  assert.ok(!st.group.children.find((c) => c.name === 'homes').visible);
  // the downtowns' discs are bare of them, and the ground just outside is not
  const here = S.placeOf(LAT, LON), soft = S.smaller(blocks, 16), softer = S.smaller(blocks, 16);
  for (const d of DOWNTOWNS) {
    const mid = [(d.lon - LON) * 111195 * Math.cos(LAT * Math.PI / 180), (d.lat - LAT) * 111195], I = Math.floor(mid[0] / HALF), J = Math.floor(mid[1] / HALF);
    let inside = 0, outside = 0;
    for (let i = I - 3; i <= I + 3; i++) for (let j = J - 3; j <= J + 3; j++) {
      const t = S.tractAt(here, i, j);
      const all = [...(t.kind === 'homes' ? S.homesOf(here, t, softer) : []), ...(t.kind === 'works' ? S.shedsOf(here, t) : []), ...(t.kind === 'homes' || t.kind === 'open' ? S.treesOf(here, t, blocks, soft, 300) : [])];
      for (const b of all) if (Math.hypot(b.x - mid[0], b.y - mid[1]) < d.wide + 260) inside++; else outside++;
    }
    assert.equal(inside, 0, `${d.name}: ${inside} things on its streets`);
    assert.ok(outside > 500, `${d.name}: ${outside} things round it`);
  }
  // a tract of works past the belt has its sheds with the houses
  let sheds = 0;
  for (let i = 20; i < 30; i++) for (let j = -22; j < -12; j++) if (S.tractAt(here, i, j).kind === 'works') sheds += st.tract(i, j).sheds.n;
  assert.ok(sheds > 20, `${sheds} sheds in the tracts of works near Dallas`);
  assert.equal(st.tract(0, 4).sheds.n, 0, 'and none twice within the belt');
});

// The box's shader turns a thing by `turn` (BOX_VERTEX): its long side then runs (cos, -sin) east and north, and its front looks
// (-sin, -cos). The painter's lots run (cos th, -sin th) along their street. Houses were turned by -th, askew to their own streets
// by twice the tract's turn (up to 54 degrees).
test('a house is square to its street and fronts it; its drive runs from the front to the kerb, its fence along the back', { skip: why }, () => {
  const soft = S.smaller(blocks, 16), turned = of('homes').filter((t) => t.a > 0.8);
  assert.ok(turned.length > 3, `${turned.length} tracts whose streets are turned`);
  let n = 0, cars = 0, fences = 0;
  for (const t of turned.slice(0, 4)) for (const b of S.homesOf(place, t, soft)) {
    const th = (t.a - 0.72) * 1.7, along = [Math.cos(b.turn), -Math.sin(b.turn)], front = [-Math.sin(b.turn), -Math.cos(b.turn)], street = [Math.sin(th) * b.face, Math.cos(th) * b.face];
    assert.ok(Math.abs(along[0] * Math.cos(th) - along[1] * Math.sin(th)) > 0.9999, 'its long side runs along the street');
    assert.ok(front[0] * street[0] + front[1] * street[1] > 0.9999, 'its front looks to the street');
    const yard = S.yardOf(b), drive = yard.find((y) => y.code === 3), toDrive = [drive.x - b.x, drive.y - b.y];
    const out = toDrive[0] * street[0] + toDrive[1] * street[1];
    assert.ok(out > b.d && out + drive.d < 14.6 && out - drive.d > b.d - 0.01, `the drive lies ${out.toFixed(1)} m out from the house's middle, between its wall and the kerb`);
    for (const y of yard) {
      if (y.code === 1) { cars++; assert.ok(Math.hypot(y.x - drive.x, y.y - drive.y) <= drive.d && y.h < 1.6, 'a car stands on the drive'); }
      if (y.code === 2) { fences++; assert.ok(Math.abs((y.x - b.x) * street[0] + (y.y - b.y) * street[1] + 16.4) < 0.01, 'the fence is behind the house'); }
    }
    n++;
  }
  assert.ok(n > 800 && cars > 0.5 * n && cars < 0.75 * n && fences > 0.6 * n, `${n} houses, ${cars} cars, ${fences} fences`);
});

test('no house stands in a river: every one is clear of the river\'s eased line by its bed and more', { skip: why }, async () => {
  const C = await import('../src/earth-country.js'), DATA = await import('../data/country.js');
  const here = S.placeOf(LAT, LON), soft = S.smaller(blocks, 16);
  const off = (l, x, y) => { let d = 1e9; for (let i = 0; i + 1 < l.length; i++) { const [ax, ay] = l[i], [bx, by] = l[i + 1], u = bx - ax, v = by - ay, t = Math.min(1, Math.max(0, ((x - ax) * u + (y - ay) * v) / (u * u + v * v || 1))); d = Math.min(d, Math.hypot(x - ax - u * t, y - ay - v * t)); } return d; };
  const rivers = C.linesOf(DATA.RIVERS, LAT).map((r) => C.eased(r.line)).filter((l) => l.some((p) => Math.hypot(p[0] - 19500, p[1] + 15200) < 3000));
  assert.ok(rivers.length > 0, 'a river passes south-west of Dallas');
  let n = 0, nearest = 1e9, refused = 0;
  for (let i = 21; i <= 26; i++) for (let j = -22; j <= -16; j++) {
    const t = S.tractAt(here, i, j);
    if (t.kind !== 'homes') continue;
    for (const b of S.homesOf(here, t, soft)) { n++; nearest = Math.min(nearest, ...rivers.map((l) => off(l, b.x, b.y))); }
    for (let k = 0; k < 200; k++) { const x = (i + S.rnd(k, i, 77)) * HALF, y = (j + S.rnd(k, j, 78)) * HALF; if (rivers.some((l) => off(l, x, y) < 40) && here.taken(x, y, 10)) refused++; }
  }
  assert.ok(n > 2000 && refused > 10, `${n} houses round the river, ${refused} places in it refused`);
  assert.ok(nearest > 46, `the nearest house is ${nearest.toFixed(0)} m from the river's line`);
});
