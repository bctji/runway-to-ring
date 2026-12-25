// The open Ring's air, heard: a craft comes down out of a vacuum into three hundred metres of it, thicker all the way. Stated as physics or as what the
// ear should meet, against made-up readouts and against the core's own air (the WebAssembly build's; ORBIT_CORE names
// another). handoff/RING_AIR_SPEC.md, 3.4 and 5.2, is the design. MIT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { AUTO, Core, PH, RING } from '../src/core.js';
import { AIR_TOP_M, airAt, airTable, sigmaIn } from '../src/ring-air.js';
import { LEVEL, newMix, newInputs, mix, OUTSIDE } from '../src/sound-mix.js';
import { BELLS, BELL_WAYS, C_OPEN, GIVES_BACK, SKY_HZ, TOP_M, arcTo, bellArc, bellsStruck, carry, inBand, inRing, mirrors, plumeNote, plumeWidth, sunSpoke, throughRing, washAt } from '../src/sound-ring.js';
import { fft } from '../src/sound-beds.js';
import { OCTAVES, ROOMS, SKY_DB, airAbsorption, roomIR, sheetImages } from '../src/sound-rooms.js';
import { Engine } from '../src/sound.js';
import { fakeAudio, reach, voice } from './fake-audio.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const built = resolve(process.env.ORBIT_CORE || join(here, '..', '..', 'build-wasm', 'orbit_core.js'));
const skip = !existsSync(built) && `no module at ${built}: build it first`;
const near = (a, b, tol, what = '') => assert.ok(Math.abs(a - b) <= tol, `${what} ${a} is not ${b} within ${tol}`);
const db = (v) => 20 * Math.log10(v);
const run = (over = {}) => mix(Object.assign(newInputs(), over), newMix());
const make = async () => new Core(await createRequire(import.meta.url)(built)());
// the craft jet-borne on its way down, seen from 70 m behind, by the air at its plume and at the camera
const DOWN = { thr: 0.4, nozzle: 88, onGround: 0, gear: 1, open: 1, outside: 1, heard: 1, delay: 0.2, path: 70, range: 70, rho: 0 };

test('the air\'s top and how fast a sound goes in it are the core\'s, and nothing in the sound works the air out for itself', { skip }, async () => {
  assert.equal(TOP_M, AIR_TOP_M);
  near(C_OPEN, airAt(await make(), 0).sound, 1e-3);
  for (const f of ['sound.js', 'sound-mix.js', 'sound-ring.js', 'sound-land.js', 'sound-rooms.js', 'sound-engine.js']) {
    const src = readFileSync(join(here, '..', 'src', f), 'utf8');
    assert.ok(!/\bskin\s*=\s*7\b|8429|8430|0\.01688/i.test(src), `${f} has numbers of the air's own formula`);
  }
});

test('a sound goes as the square root of the air where it is made and where it is heard; nothing while either is in the vacuum', () => {
  near(carry(1, 1), 1, 1e-12); near(carry(0.25, 1), 0.5, 1e-12); near(carry(0.3, 0.3), 0.3, 1e-12, 'in one air, as its density');
  assert.equal(carry(0, 1), 0); assert.equal(carry(1, 0), 0); assert.equal(carry(NaN, 1), 0);
});

test('coming down: exactly nothing outside until the plume is in the air, and then the roar out of nothing over a minute and more, never a step and never falling back', { skip }, async () => {
  const core = await make(), at = (h, cam) => run({ ...DOWN, rho: 1.225 * airAt(core, h).sigma, jetAir: airAt(core, h).sigma, earAir: airAt(core, cam).sigma });
  // someone on the deck, the craft over them: its drive full on in the vacuum
  for (const h of [2000, 400, 300.01, 300]) { const m = at(h, 1.7); assert.equal((m.roar + m.tear + m.crack + m.wash + m.hullAir + m.cabinAir + m.knocksAir) * m.out + m.hallOut * m.roar, 0, `${h} m up`); assert.ok(m.out > 0, 'and the listener is in the air'); }
  const level = [], loud = (h) => { const m = at(h, 1.7); return m.roar * m.out; }, floor = loud(1);
  let last = 0;
  for (let h = 299; h >= 1; h -= 1) { const v = loud(h); assert.ok(v >= last, `at ${h} m`); if (h < 260) assert.ok(db(v / last) < 1, `a step of ${db(v / last).toFixed(1)} dB at ${h} m`); last = v; level.push([h, db(v / floor)]); }
  const down = (h) => level.find(([x]) => x <= h)[1];
  near(down(200), db(Math.sqrt(airAt(core, 200).sigma / airAt(core, 1).sigma)), 0.3, 'at the fix, by the density there');
  assert.ok(down(200) < -12 && down(100) < -5 && down(50) > -4, `${down(200).toFixed(1)} dB at the fix, ${down(100).toFixed(1)} at 100 m, ${down(50).toFixed(1)} at 50`);
  // it is the plume's air that counts, not the craft's: the bells hang under it, or stand over it with the nose down
  const hung = (craft, plume) => run({ ...DOWN, rho: 1.225 * airAt(core, craft).sigma, jetAir: airAt(core, plume).sigma, earAir: 1 }).roar;
  assert.ok(hung(301, 290) > 0 && hung(299, 301) === 0);
  // the other way round, a camera left up in the vacuum hears nothing of a craft in the air under it
  assert.equal(at(20, 310).out, 0);
});

test('the roar comes in deep and climbs as the air closes round the plume', { skip }, async () => {
  near(plumeWidth(1), 1, 1e-12);
  // a perfect gas let out from a hundred atmospheres into a tenth of one, against the area ratio worked out by hand: M 4.65, 2.45 wide
  near(plumeWidth(0.1), 2.45, 0.03);
  assert.equal(plumeWidth(0), Infinity);
  const core = await make();
  let last = 0;
  for (let h = 299; h >= 0; h -= 1) { const n = plumeNote(airAt(core, h).sigma); assert.ok(n >= last - 1e-12 && n <= 1 + 1e-3); last = n; }
  assert.ok(plumeNote(airAt(core, 250).sigma) < 0.2 && plumeNote(airAt(core, 200).sigma) < 0.35 && last > 0.999, 'from two octaves and a half under its note to all of it');
});

test('the wind comes out of nothing: next to none under the top of the air, a thread at the fix, a rush where the wings carry; and its thin note is the speed\'s, a fifth of it over the edge\'s width', { skip }, async () => {
  const core = await make(), at = (h, v, more = {}) => { const s = airAt(core, h).sigma; return run({ ...DOWN, outside: 0, rho: 1.225 * s, jetAir: s, tas: v, mach: v / C_OPEN, qbar: 0.5 * 1.225 * s * v * v, alpha: 10, ...more }); };
  assert.equal(at(300, 80).wind + at(300, 80).edge + at(300, 80).windLow, 0);
  let last = 0;
  for (let h = 299; h >= 60; h -= 1) { const w = at(h, 80).wind; assert.ok(w > last && (last < 0.01 || w < 1.13 * last), `at ${h} m`); last = w; }   // at 4 m/s down: never faster than 4 dB a second
  const loud = (h, v) => db(at(h, v).wind / LEVEL.wind);
  // (at the speeds of the way down as it is solved now: 94 m/s at the fix, 66 where the rush is greatest, 68 m up)
  assert.ok(loud(290, 94) < -36 && loud(200, 94) > -16 && loud(200, 94) < -12 && loud(68, 66) > loud(200, 94) + 4, `${loud(290, 94).toFixed(1)}, ${loud(200, 94).toFixed(1)}, ${loud(68, 66).toFixed(1)} dB`);
  for (const v of [20, 40, 80]) near(at(100, v).edgeHz, (0.2 * v) / 0.012, 1e-9);
  assert.equal(at(100, 80, { open: 0 }).edge, 0, 'over the Earth it is lost in the rest');
});

test('the deck and the top of the air each send it back: longer ways by the images\' geometry, the sky\'s upside down', () => {
  const w = new Float64Array(4);
  // 20 m up, the ear 34 up and 70 off across the deck: by the deck, the straight line to the source's image under it
  const range = Math.hypot(70, 14);
  mirrors(range, 20, 34, TOP_M, GIVES_BACK.deck, w);
  near(w[0], Math.hypot(70, 54) - range, 1e-9, 'the deck\'s way');
  near(w[2], Math.hypot(70, 2 * TOP_M - 54) - range, 1e-9, 'the sky\'s: up to the top of the air and down');
  assert.ok(w[1] > 0 && w[3] < 0, 'the one as it came, the other upside down');
  near(w[1], GIVES_BACK.deck * (range / Math.hypot(70, 54)), 1e-12, 'thinned by its longer way');
  // just under the top of the air the sky's echo comes at once and cancels: a source at a mirror that turns sound over is hardly heard
  mirrors(70, TOP_M - 0.1, TOP_M - 0.1, TOP_M, GIVES_BACK.deck, w);
  assert.ok(w[2] < 0.001 && w[3] < -0.85);
  // over the Earth there is no such top, and above the Ring's there is none either
  mirrors(70, 5, 10, 0, GIVES_BACK.ground, w); assert.equal(w[3], 0);
  mirrors(70, TOP_M + 10, 10, TOP_M, GIVES_BACK.deck, w); assert.equal(w[3], 0);
  // on the way to the ear: later, and in the mix as shares of the straight sound
  const m = run({ ...DOWN, rho: 1.225, jetAir: 1, earAir: 1, floorM: 17, floorGives: 0.7, skyM: 13, skyGives: -0.8 });
  near(m.floorDelay - m.outDelay, 17 / 340.294, 1e-9); near(m.skyOut / m.out, -0.8, 1e-12);
  assert.equal(run({ ...DOWN, open: 0, rho: 1.225, skyGives: -0.8 }).skyOut, 0);
});

test('in the instrument the deck\'s echo comes whole and the sky\'s through a filter that leaves the deepest notes; a bell far round the band comes also off the two rim walls', () => {
  const { ac } = fakeAudio(), e = new Engine(ac);
  const before = (key) => { const d = e.params.find((p, i) => e.keys[i] === key).owner; return ac.nodes.filter((n) => n.to.includes(d)); };
  const corner = (key) => Math.min(...before(key).map((n) => (n.kind === 'filter' && n.type === 'lowpass' ? n.frequency.value : Infinity)));
  assert.equal(corner('skyDelay'), SKY_HZ); assert.ok(corner('floorDelay') > 2 * SKY_HZ);
  // a bell 2 km off: struck once, heard three times, each later and weaker by its longer way
  const n = ac.nodes.length;
  e.bell(1, 1, 2000, 0, 1);
  const struck = ac.nodes.slice(n).filter((x) => x.kind === 'source' && x.buffer && x.buffer === e.buffers.get('bell')).map((x) => x.at).sort((x, y) => x - y), walls = BELL_WAYS.slice(1).map((x) => (Math.hypot(2000, x) - 2000) / C_OPEN);
  assert.equal(struck.length, 3); near(struck[0], 1 + 2000 / C_OPEN, 1e-9, 'straight');
  walls.forEach((w, k) => near(struck[k + 1] - struck[0], w, 1e-9, 'off a wall'));
  assert.ok(walls[0] > 0.4 && walls[1] < 1, 'half a second and nearly one behind it');
});

test('a sound in the open band falls as a point\'s does anywhere, for what goes up does not come back', () => {
  near(inBand(9, 9), 1, 1e-12); near(inBand(3, 9), 1, 1e-12, 'no louder than at its nearest');
  for (const d of [20, 300, 2600]) near(db(inBand(d, 9) / inBand(2 * d, 9)), 6.02, 0.01);
});

test('the open band answers a landing drive as its shape says: the sky the deepest notes alone, 1.8 s up and back, then the far walls, nearly three seconds late and once more', () => {
  const { sheet, seconds } = ROOMS.hall, leave = () => false, list = sheetImages({ ...sheet, leave }, seconds), at = (walls) => list.filter((i) => i.walls === walls).map((i) => i.at);
  near(Math.min(...at(0)), (2 * TOP_M - sheet.from - sheet.ear) / C_OPEN, 1e-9, 'the sky, up from the drive and down to the ear');
  near(Math.min(...at(1)), 940 / C_OPEN, 0.03, 'the nearer wall'); near(Math.min(...at(2)), 1880 / C_OPEN, 0.05, 'and both');
  // each as weak as its way is long and as what it meets leaves it: the first off the sky, by hand at 63 Hz; and at 500 there is none of it
  const first = list.reduce((a, b) => (b.at < a.at ? b : a)), L = first.at * C_OPEN;
  near(10 * Math.log10(first.energy[0] * L * L), -(SKY_DB[0] + airAbsorption(63) * L), 0.01);
  assert.ok(first.energy[3] < 1e-15 * first.energy[0], 'the sky keeps a voice');
  // a step at the foot would come back from the nearer wall sixty decibels down: outdoors one is dry, and no room is made for it
  const wall = sheetImages({ ...sheet, walls: 1, leave }, 3).filter((i) => i.walls === 1).reduce((a, b) => (b.at < a.at ? b : a));
  assert.ok(10 * Math.log10(wall.energy[4]) < -60, `${(10 * Math.log10(wall.energy[4])).toFixed(0)} dB at 1 kHz`);
  assert.ok(sheetImages(sheet, seconds).every((i) => !(i.walls === 0 && i.sky === 1 && i.floor === 0)), 'the first echo from the sky is left to the way that follows the drive down (mirrors)');
});

test('and the answer that is played has just that energy, the sky\'s part of it upside down, and rises when the walls\' comes', () => {
  const fs = 48000, power = (x, a, b) => { let e = 0; for (let i = Math.floor(a * fs); i < b * fs; i++) e += x[i] * x[i]; return e / (b - a); };
  for (const leave of [ROOMS.hall.sheet.leave, () => false]) {
    const room = { ...ROOMS.hall, sheet: { ...ROOMS.hall.sheet, leave } }, n = Math.floor(room.seconds * fs), l = new Float32Array(n), r = new Float32Array(n), list = sheetImages(room.sheet, room.seconds);
    roomIR(l, r, fs, room);
    // the octave about 500 Hz, by the transform, against the list's
    const size = 1 << 19, re = new Float64Array(size), im = new Float64Array(size);
    let got = 0;
    for (const x of [l, r]) { re.fill(0); im.fill(0); re.set(x); fft(re, im); for (let k = Math.floor((354 / fs) * size); k < (707 / fs) * size; k++) got += (re[k] ** 2 + im[k] ** 2) / 2 / ((353 / fs) * size); }
    near(10 * Math.log10(got / list.reduce((a, i) => a + i.energy[3], 0)), 0, 1, 'its energy at 500 Hz, dB off the list\'s');
    assert.equal(power(l, 0, 1.68) + power(r, 0, 1.68), 0, 'nothing comes back before the sky\'s');
    assert.ok(power(l, 2.6, 3.1) > 4 * power(l, 2.2, 2.6), 'the walls');
    let at = 0;                                            // the sky's: a dull push the wrong way
    for (let k = Math.floor(1.68 * fs); k < 1.85 * fs; k++) if (Math.abs(l[k]) > Math.abs(l[at])) at = k;
    near(at / fs, 1.76, 0.06); assert.ok(l[at] < 0 && r[at] < 0, 'turned over by the sky');
  }
});

test('what the top of the air takes of each octave is what the core\'s own air takes, thinning, on the way to where the note is turned back', { skip }, async () => {
  const core = await make(), S = (h) => airAt(core, h).sigma;
  OCTAVES.forEach((f, k) => {
    // turned back where the height over which the air thins by e has come down to c / 4 pi f, the acoustic cut-off
    let lo = 0, hi = TOP_M;
    for (let j = 0; j < 50; j++) { const h = (lo + hi) / 2, e = Math.min(0.01, (TOP_M - h) / 50); if ((S(h) * 2 * e) / Math.max(1e-300, S(h - e) - S(h + e)) > C_OPEN / (4 * Math.PI * f)) lo = h; else hi = h; }
    const from = Math.log(TOP_M - lo), to = Math.log(TOP_M), n = 4000;
    let dB = 0;
    for (let i = 0; i < n; i++) { const z = Math.exp(from + ((i + 0.5) / n) * (to - from)); dB += 2 * (airAbsorption(f, 293.15, 50, 101.325 * S(TOP_M - z)) - airAbsorption(f)) * z * ((to - from) / n); }
    if (dB < 60) near(SKY_DB[k], dB, 0.05 + 0.05 * dB, `${f} Hz`); else assert.ok(SKY_DB[k] > 60, `${f} Hz: nothing of it comes back`);
  });
  assert.ok(SKY_HZ > 63 && SKY_HZ < 250 && SKY_DB[1] - SKY_DB[0] > 2.5 && SKY_DB[1] - SKY_DB[0] < 4, 'by half at the octave of SKY_HZ');
});

test('the plume on the deck: from thirty metres down it tears at it, most at the touch, and only in the open Ring\'s air', () => {
  assert.equal(washAt(30), 0); assert.equal(washAt(1e9), 0); assert.equal(washAt(2), 1);
  assert.ok(washAt(15) > 0.2 && washAt(15) < washAt(6));
  assert.ok(run({ ...DOWN, rho: 1.225, nozzleHeight: 4 }).wash > 0.2);
  assert.equal(run({ ...DOWN, rho: 1.225, nozzleHeight: 4, nozzle: 0 }).wash, 0, 'blowing aft, it does not strike it');
  assert.equal(run({ ...DOWN, rho: 0, jetAir: 0, nozzleHeight: 4 }).wash, 0, 'in the roofed Ring\'s vacuum, nothing');
  assert.equal(run({ ...DOWN, open: 0, rho: 1.225, nozzleHeight: 4 }).wash, 0, 'and none from a height that is not over the open Ring\'s deck');
});

test('where a place is in the Ring, and how fast a craft goes through its air, are what the core\'s own readouts say', { skip }, async () => {
  const core = await make();
  core.reset();
  while (core.s.phase !== PH.orbit) core.step(500);
  const s = core.s, axis = [s.ringAxE, s.ringAxN, s.ringAxU], ref = [s.ringRefE, s.ringRefN, s.ringRefU], out = {};
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], third = cross(ref, axis), C = [s.ringE, s.ringN, s.ringU];
  for (const [deg, h, y] of [[0, 0, 0], [30, 20, -120], [200, 48, 400], [359, 1.7, 30]]) {
    const a = (deg * Math.PI) / 180, r = RING.floor - h, p = [0, 1, 2].map((k) => C[k] + r * (Math.sin(a) * ref[k] + Math.cos(a) * third[k]) + y * axis[k]);
    inRing(p, s, out);
    near(out.h, h, 1e-6, 'height'); near(out.y, y, 1e-6, 'across'); near(arcTo(out.arc, a * RING.floor), 0, 1e-5, 'round the floor, as the walk counts it');
    // at rest among the stars there, the floor sweeps by at the spin's speed; carried round with it, not at all
    const still = throughRing(p, { ...s, vrelE: 0, vrelN: 0, vrelU: 0 }, []);
    near(Math.hypot(...still), RING.spin * r, 1e-6);
    const w = cross(axis.map((v) => v * RING.spin), [0, 1, 2].map((k) => p[k] - C[k]));
    near(Math.hypot(...throughRing(p, { ...s, vrelE: w[0], vrelN: w[1], vrelU: w[2] }, [])), 0, 1e-9, 'riding with it');
  }
});

test('the place comes back when the drive is quiet, slowly, and only where there is air to hear it in', () => {
  const land = { leaves: 0.5, water: 0.5, falls: 0.3, town: 0.5 }, parked = { ...DOWN, ...land, thr: 0, rho: 1.225, jetAir: 1, earAir: 1, onRing: 1 };
  assert.ok(run(parked).place > 0.95 && run(parked).leaves > 0, 'the drive stopped');
  assert.ok(run({ ...parked, thr: 0.46, nozzleHeight: 5 }).place < 0.15, 'under it');
  assert.equal(run({ ...parked, earAir: 0, rho: 0, jetAir: 0 }).place, 0, 'in the vacuum');
  const inside = run({ ...parked, outside: 0 });
  assert.ok(inside.place === 0 && inside.placeAboard > 0.2 && inside.placeAboard < 0.6, 'aboard, through the wall');
  assert.equal(run({ ...parked, open: 0 }).place, 0, 'the roofed Ring\'s deck is a vacuum');
  // the wheel's own turning is felt by whatever stands on it, air or none
  assert.ok(run({ onRing: 1, rho: 0, onGround: 0 }).wheel > 0 && run({ onRing: 0, rho: 0, onGround: 0 }).wheel === 0);
  const { ac } = fakeAudio(), e = new Engine(ac);
  e.openAir();
  const at = e.keys.indexOf('place');
  assert.ok(e.up[at] > 2 && e.down[at] < 0.5, 'it goes at once and comes back over seconds, as ears do');
  e.apply(run(parked), 0, true);
  assert.ok(reach(voice(e, 'leaves'), ac.destination) > 0);
});

test('the bells go round with the wheel: each spoke\'s once a turn, a sixth of a turn after the last, and none in time not lived through', { skip }, async () => {
  const core = await make();
  core.reset();
  while (core.s.phase !== PH.orbit) core.step(500);
  const rung = [], struck = [], dt = 0.1;
  let was = NaN;
  for (let t = 0; t < 2 * 141.83; t += dt) {
    core.step(Math.round(dt * 50));
    const now = sunSpoke(core.s);
    for (const k of bellsStruck(was, now, struck)) rung.push([core.s.t, k]);
    was = now;
  }
  assert.ok(rung.length === 12 || rung.length === 13, `${rung.length} in two turns`);
  const sixth = (2 * Math.PI) / RING.spin / RING.spokes;
  for (let i = 1; i < rung.length; i++) {
    near(rung[i][0] - rung[i - 1][0], sixth, 0.25, 'a sixth of a turn apart');
    assert.equal((((rung[i][1] - rung[i - 1][1]) % 6) + 6) % 6, (((rung[1][1] - rung[0][1]) % 6) + 6) % 6, 'always the next spoke the same way round');
  }
  assert.equal(new Set(rung.slice(0, 6).map(([, k]) => k)).size, 6, 'all six in a turn');
  assert.deepEqual(bellsStruck(0.1, 2.9, []), [], 'a jump in time strikes none');
  assert.deepEqual(bellsStruck(NaN, 1, []), []);
  // the way to one: the short way round, and from the deck's middle the two nearest stand alike, 2,618 m each way: 7.6 s
  near(arcTo(2618, bellArc(0)), -2618, 1, 'back'); near(arcTo(2618, bellArc(1)), 2618, 1, 'and on');
  near(arcTo(100, bellArc(5)), -5336, 1, 'over the seam');
  assert.equal(BELLS.length, RING.spokes);
  assert.ok(OUTSIDE > 0 && OUTSIDE < 1);
});

test('the table the sound reads the ear\'s air from is the core\'s', { skip }, async () => {
  const core = await make(), table = airTable(core);
  for (let h = 0; h < 55; h += 0.37) near(sigmaIn(table, h), airAt(core, h).sigma, 3e-4);
  assert.ok(AUTO.autoland === 7);
});

test('after a crash nothing that lasts is heard, whichever voice it is, aboard or outside, in the field\'s air or the Ring\'s', () => {
  const { ac } = fakeAudio(), e = new Engine(ac);
  e.openAir();
  // everything going at once, the wind on the camera and the breeze with it
  const all = { thr: 1, tas: 200, mach: 0.6, qbar: 24000, alpha: 25, heat: 1, rcs: 1, gimbalRate: 90, burst: 1, earSpeed: 200, breeze: 2, leaves: 1, water: 1, falls: 1, town: 1, onRing: 1, delay: 0.2, path: 70, rho: 1.225, jetAir: 1, earAir: 1 };
  let t = 0;
  for (const outside of [0, 1]) for (const open of [0, 1]) for (const crashed of [0, 1]) {
    e.apply(run({ ...all, outside, open, onGround: 0, crashed }), (t += 60), true);
    const loud = [...new Set(e.keys)].filter((k) => { const g = voice(e, k); return g && k !== 'ui' && k !== 'master' && reach(g, ac.destination) > 0; });
    if (crashed) assert.deepEqual(loud, [], `outside ${outside}, open ${open}`);
    else assert.ok(loud.length > 10 && loud.includes('eyeWind') === Boolean(outside), `${loud.length} voices before it`);
  }
});
