// North Texas round the start (earth-country.js, data/country.js) and its lamps (earth-lights.js): Natural Earth's lakes
// and towns where they are, no road over the airfield, the painted field on the runways' own places, and lights that
// stand in towns, on the mile roads, off the field and off the sea. MIT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { why } from './three-here.mjs';

const LAT = 32.91569901, LON = -97.02600098;
const C = why ? null : await import('../src/earth-country.js'), L = why ? null : await import('../src/earth-lights.js');
const DATA = await import('../data/country.js');
const { placesOf } = await import('../src/land.js');
const inside = (line, [x, y]) => { let odd = false; for (let i = 0, j = line.length - 1; i < line.length; j = i++) { const [xi, yi] = line[i], [xj, yj] = line[j]; if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) odd = !odd; } return odd; };
const at = (lat, lon) => C.flat(lon - LON, lat - LAT, LAT);

test('the plane the country is drawn on: true near the start, straight down onto it far off', { skip: why }, () => {
  const [e, n] = at(LAT + 0.1, LON + 0.1);
  assert.ok(Math.abs(n - 11119.5) < 12 && Math.abs(e - 11119.5 * Math.cos(LAT * Math.PI / 180)) < 25, `${e}, ${n}`);
  const [, far] = at(LAT + 2.5, LON);
  assert.ok(Math.abs(far - 6371000 * Math.sin((2.5 * Math.PI) / 180)) < 1);
});

test('real lakes, real towns', { skip: why }, () => {
  const lakes = C.linesOf(DATA.LAKES, LAT), towns = C.linesOf(DATA.TOWNS, LAT);
  for (const [name, lat, lon] of [['Lake Ray Hubbard', 32.898, -96.511], ['Lavon Lake', 33.1, -96.488], ['Lake Texoma', 33.88, -96.62]]) assert.ok(lakes.some((l) => inside(l.line, at(lat, lon))), name);
  for (const [name, lat, lon] of [['Dallas', 32.78, -96.8], ['Fort Worth', 32.75, -97.33], ['Oklahoma City', 35.47, -97.52]]) assert.ok(towns.some((t) => inside(t.line, at(lat, lon))), name);
  assert.ok(!towns.some((t) => inside(t.line, at(33.55, -98.3))), 'the open country north-west is no town');
});

test('the painted airfield lies on the runways: 17C\'s threshold at the start, its length to the south', { skip: why }, () => {
  const f = C.airfield(LAT, LON), boxes = [];
  for (let i = 0; i < f.at.length; i += 6) boxes.push({ tri: [[f.at[i], f.at[i + 1]], [f.at[i + 2], f.at[i + 3]], [f.at[i + 4], f.at[i + 5]]], tone: f.tone.slice(i / 2 * 4, i / 2 * 4 + 3) });
  const paved = (x, y) => boxes.some((b) => inside(b.tri, [x, y]));
  for (const y of [-200, -1500, -3000]) assert.ok(paved(0.5, y), `${-y} m down 17C`);
  assert.ok(!paved(95, -1500), 'grass beside it');
  assert.ok(f.tone.every((c) => c >= 0 && c <= 1));
});

test('no highway runs over the airfield, and each is taken up again on its far side', { skip: why }, () => {
  const all = C.linesOf(DATA.ROADS, LAT), kept = C.offField(all);
  const walk = (lines, f) => { for (const { line } of lines) for (let i = 1; i < line.length; i++) { const [[a, b], [x, y]] = [line[i - 1], line[i]], d = Math.hypot(x - a, y - b), n = Math.max(1, Math.ceil(d / 50)); for (let k = 0; k < n; k++) f(a + ((x - a) * (k + 0.5)) / n, b + ((y - b) * (k + 0.5)) / n, d / n); } };
  const on = (x, y) => Math.abs(x + 900) < 3200 && Math.abs(y + 1150) < 4000;
  let before = 0, over = 0, after = 0;
  walk(all, (x, y, d) => { before += d; if (on(x, y)) over += d; });
  assert.ok(over > 3000, `Natural Earth's own lines do cross it, for ${over.toFixed(0)} m, or this shows nothing`);
  walk(kept, (x, y, d) => { after += d; assert.ok(!on(x, y), `a highway at ${x.toFixed(0)}, ${y.toFixed(0)}`); });
  assert.ok(after > before - 60000 && after < before, `${(before - after).toFixed(0)} m left out of ${before.toFixed(0)}`);
});

test('the slice the country takes of the noise block is true to size and does not come round again in rows', { skip: why }, () => {
  const m = /const mat2x3 TILT = mat2x3\(([^)]+)\)/.exec(C.COUNTRY_GLSL)[1].split(',').map(Number), u = m.slice(0, 3), v = m.slice(3), dot = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0);
  for (const [a, b, want] of [[u, u, 1], [v, v, 1], [u, v, 0]]) assert.ok(Math.abs(dot(a, b) - want) < 2e-3);
  // a level slice would be the same again one block along
  for (const axis of [u, v]) for (let k = 0.5; k <= 80; k += 0.02) assert.ok(Math.max(...axis.map((c) => Math.abs(c * k - Math.round(c * k)))) > 0.05, `${k.toFixed(2)} blocks along`);
});

test('hashes in the country\'s shader are of whole numbers, so every card draws the same fields', { skip: why }, () => {
  assert.ok(/uint/.test(C.HASH_GLSL) && !/sin\(/.test(C.HASH_GLSL));
});

test('the lamps round the start stand in the towns, along the miles, and never on the field', { skip: why }, () => {
  const h = L.homeLights(LAT, 0.5), town = L.townMask(LAT);
  assert.ok(h.count > 40000 && h.count < 160000, `${h.count}`);
  let inTown = 0, onMile = 0, still = 0, moving = 0;
  for (let i = 0; i < h.count; i++) {
    const x = h.at[i * 3], y = h.at[i * 3 + 1], up = h.at[i * 3 + 2];
    assert.ok(!(Math.abs(x + 900) < 3200 && Math.abs(y + 1150) < 4000), `a lamp on the field at ${x}, ${y}`);
    assert.ok(up >= 0 && up < 20 && h.light[i * 4] > 0);
    if (h.light[i * 4 + 2] !== 0) { moving++; assert.ok(Math.abs(Math.hypot(h.way[i * 2], h.way[i * 2 + 1]) - 1) < 1e-4); continue; }
    still++;
    if (town.at(x, y)) inTown++;
    const m = Math.min(Math.abs(((x / 1609.344 + 0.5) % 1 + 1) % 1 - 0.5), Math.abs(((y / 1609.344 + 0.5) % 1 + 1) % 1 - 0.5)) * 1609.344;
    if (m < 15) onMile++;
  }
  assert.ok(inTown / still > 0.9, `${(100 * inTown / still).toFixed(0)} % in the towns`);
  assert.ok(onMile > 15000 && moving > 2000, `${onMile} on the miles, ${moving} moving`);
  assert.deepEqual(L.homeLights(LAT, 0.2).at, L.homeLights(LAT, 0.2).at);
});

test('the world\'s lamps are where its people are, off the sea, more of them where the tier asks for more', { skip: why }, () => {
  const places = placesOf(), w = L.worldLights(places, 0.5), more = L.worldLights(places, 1);
  assert.ok(more.count > 1.6 * w.count && more.count < 700000, `${w.count}, ${more.count}`);
  const near = (lat, lon, deg) => { const c = Math.cos(lat * Math.PI / 180), e = [c * Math.cos(lon * Math.PI / 180), c * Math.sin(lon * Math.PI / 180), Math.sin(lat * Math.PI / 180)], k = Math.cos(deg * Math.PI / 180); let n = 0; for (let i = 0; i < w.count; i++) if (w.dir[i * 3] * e[0] + w.dir[i * 3 + 1] * e[1] + w.dir[i * 3 + 2] * e[2] > k) n++; return n; };
  const tokyo = near(35.69, 139.75, 1), dallas = near(32.78, -96.8, 1), outback = near(-25, 130, 1), ocean = near(0, -140, 6);
  assert.ok(tokyo > dallas && dallas > 60 && outback < 12 && ocean === 0, `Tokyo ${tokyo}, Dallas ${dallas}, the outback ${outback}, the Pacific ${ocean}`);
  assert.ok(near(25.5, 32.7, 1.2) > 25 && near(24, 28, 1.2) < 4, 'a string along the Nile, nothing in the desert beside it');
  for (let i = 0; i < w.count; i += 97) assert.ok(Math.abs(Math.hypot(w.dir[i * 3], w.dir[i * 3 + 1], w.dir[i * 3 + 2]) - 1) < 1e-5);
});

test('of the world\'s lamps, those are sent that the horizon reaches: every one, and few beside', { skip: why }, () => {
  const w = L.worldLights(placesOf(), 0.2), place = (lat, lon) => [Math.cos(lat * Math.PI / 180) * Math.cos(lon * Math.PI / 180), Math.cos(lat * Math.PI / 180) * Math.sin(lon * Math.PI / 180), Math.sin(lat * Math.PI / 180)];
  assert.equal(w.from[w.from.length - 1], w.count, 'every lamp is in a cell');
  const into = new Uint32Array(w.count);
  let inReach = 0, sent = 0;
  for (const alt of [100, 30000, 400000, 3e7]) for (const [lat, lon] of [[LAT, LON], [51.5, -0.1], [35, 179.9], [-37.8, 145], [68, 33], [89.5, 10]]) {
    const up = place(lat, lon), reach = Math.acos(6371000 / (6371000 + alt)), got = L.lampsInSight(w.from, up, reach, into), there = new Uint8Array(w.count);
    for (let k = 0; k < got; k++) { assert.ok(!there[into[k]], 'none twice'); there[into[k]] = 1; }
    for (let i = 0; i < w.count; i++) if (w.dir[3 * i] * up[0] + w.dir[3 * i + 1] * up[1] + w.dir[3 * i + 2] * up[2] >= Math.cos(reach)) { inReach++; assert.ok(there[i], `the lamp ${i} from ${alt} m over ${lat}, ${lon}`); }
    sent += got;
    if (alt === 30000 && lat === LAT) assert.ok(got < 0.06 * w.count, `${got} of ${w.count} from 30 km over the field`);
  }
  assert.ok(sent < 1.5 * inReach, `${sent} sent for ${inReach}`);
});

test('the downtowns stand where they are, their tallest in the middle', { skip: why }, () => {
  for (const d of L.DOWNTOWNS) {
    const t = L.towers({ ...d, lat0: LAT, lon0: LON }), [x, y] = at(d.lat, d.lon);
    assert.equal(t.length, d.count);
    assert.ok(t.every((b) => Math.hypot(b.x - x, b.y - y) < d.wide * 1.3 + 60 && b.h >= 20 && b.h <= d.tall), d.name);
    const mid = t.filter((b) => Math.hypot(b.x - x, b.y - y) < d.wide * 0.4), out = t.filter((b) => Math.hypot(b.x - x, b.y - y) > d.wide * 0.7), avg = (a) => a.reduce((s, b) => s + b.h, 0) / a.length;
    if (mid.length && out.length) assert.ok(avg(mid) > avg(out), d.name);
  }
});

test('the country\'s maps are drawn one a frame while the old ones reach round the eye, and all together after a jump', { skip: why }, () => {
  const country = new C.Country(32.9, -97.04), none = () => {}, into = [];
  const renderer = { autoClear: true, getRenderTarget: () => null, getActiveCubeFace: () => 0, getActiveMipmapLevel: () => 0, setClearColor: none, clear: none, render: none, setRenderTarget: none };
  country.setSize(1024);
  const frame = (x, y, alt) => { const was = country.redraws; country.look(x, y, alt, [0.3, 0.2, Math.sqrt(0.87)]); country.draw(renderer, { value: null }, { value: 1 }); into.push(country.redraws - was); return into.at(-1); };
  const off = (x, y) => Math.max(...C.LEVELS.map((side, k) => (k && country.wanted[k] ? Math.max(Math.abs(x - country.drawn[k].x), Math.abs(y - country.drawn[k].y)) / side : 0)));
  assert.equal(frame(0, 0, 300), C.LEVELS.length, 'the first picture has them all');
  // low and fast, a thousand frames of six metres and more: never two in one frame, and never one left behind
  let x = 0, most = 0, far = 0;
  for (let i = 0; i < 6000; i++) { x += 9; most = Math.max(most, frame(x, 0.6 * x, 300)); far = Math.max(far, off(x, 0.6 * x)); }
  assert.equal(most, 1);
  assert.ok(into.filter((n) => n === 1).length > 100, 'and many were drawn');
  assert.ok(far < 0.08, `the eye ${far.toFixed(3)} of a side from a map's middle at the most`);
  assert.ok(frame(x + 60000, 0, 300) > 1, 'somewhere else at once: all that no longer reach');
  assert.equal(frame(x + 60000, 0, 300), 0, 'and nothing is left to do');
});

test('a river bends: its sharpest corner is eased by a fifth and more of what the points give, its ends where they were, and it strays no more than its bed is wide', { skip: why }, () => {
  const turn = (l) => { let most = 0; for (let i = 1; i + 1 < l.length; i++) { const a = Math.atan2(l[i][1] - l[i - 1][1], l[i][0] - l[i - 1][0]), b = Math.atan2(l[i + 1][1] - l[i][1], l[i + 1][0] - l[i][0]); most = Math.max(most, Math.abs(Math.atan2(Math.sin(b - a), Math.cos(b - a)))); } return most; };
  const off = (l, [x, y]) => { let d = 1e9; for (let i = 0; i + 1 < l.length; i++) { const [ax, ay] = l[i], [bx, by] = l[i + 1], u = bx - ax, v = by - ay, t = Math.min(1, Math.max(0, ((x - ax) * u + (y - ay) * v) / (u * u + v * v || 1))); d = Math.min(d, Math.hypot(x - ax - u * t, y - ay - v * t)); } return d; };
  let seen = 0;
  for (const { line } of C.linesOf(DATA.RIVERS, LAT)) {
    if (line.length < 4 || turn(line) < 0.5 || turn(line) > 2) continue;   // (a line that doubles back on itself is the data's slip, and stays one)
    const e = C.eased(line);
    seen++;
    assert.deepEqual([e[0], e[e.length - 1]], [line[0], line[line.length - 1]]);
    assert.ok(turn(e) < 0.8 * turn(line), `${turn(line).toFixed(2)} eased to ${turn(e).toFixed(2)}`);
  }
  assert.ok(seen > 5, `${seen} rivers with a corner`);
  assert.deepEqual(C.eased([[0, 0], [10, 0]]), [[0, 0], [10, 0]]);
  // a right angle with arms of a kilometre: cut no deeper than a third of an arm
  const e = C.eased([[0, 0], [1000, 0], [1000, 1000]]);
  assert.ok(Math.max(...e.map((p) => off([[0, 0], [1000, 0], [1000, 1000]], p))) < 180 && off(e, [1000, 0]) < 180 && off(e, [1000, 0]) > 50, `the corner is cut by ${off(e, [1000, 0]).toFixed(0)} m`);
});

test('no highway runs under a downtown\'s towers, and the downtowns are where the towers are laid', { skip: why }, () => {
  const cores = C.coresOf(LAT, LON), all = C.linesOf(DATA.ROADS, LAT), cut = C.offCores(all, cores);
  assert.equal(cores.length, L.DOWNTOWNS.length);
  L.DOWNTOWNS.forEach((d, i) => {
    const ts = L.towers({ ...d, lat0: LAT, lon0: LON });
    assert.equal(cores[i][3], ts[0].turn);
    for (const t of ts) assert.ok(Math.hypot(t.x - cores[i][0], t.y - cores[i][1]) < cores[i][2] - 200, `${d.name}: a tower ${Math.hypot(t.x - cores[i][0], t.y - cores[i][1]).toFixed(0)} m from the middle`);
  });
  const within = (lines) => { let n = 0; for (const { line } of lines) for (let i = 1; i < line.length; i++) for (let k = 0; k <= 20; k++) { const x = line[i - 1][0] + (line[i][0] - line[i - 1][0]) * k / 20, y = line[i - 1][1] + (line[i][1] - line[i - 1][1]) * k / 20; if (cores.some((c) => Math.hypot(x - c[0], y - c[1]) < 0.8 * c[2])) n++; } return n; };
  const len = (lines) => lines.reduce((a, { line }) => a + line.slice(1).reduce((b, q, i) => b + Math.hypot(q[0] - line[i][0], q[1] - line[i][1]), 0), 0);
  assert.ok(within(all) > 0, 'Natural Earth has a highway through a downtown');
  assert.equal(within(cut), 0);
  assert.ok(len(cut) > 0.98 * len(all), `${(len(cut) / 1000).toFixed(0)} km of ${(len(all) / 1000).toFixed(0)} kept`);
});
