// The whole flight, by ear: its moments (sound-moments.mjs) played over the core's own flight by the page's own part of the
// sound, rendered and measured. How loud each is, in LUFS, at the volume the page starts with; that none clips; that
// nothing clicks as the ear is moved about; that outside a craft in vacuum there is exactly nothing. Needs Chromium
// through Playwright, the page's esbuild and the core's module; without them it is skipped, and says so. MIT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { blows, hardest, laptop, loudnessCurve, measure } from './loudness.mjs';
import { openLab, whyNot } from './sound-lab.mjs';
import { STREET, STREET_MS } from './sound-moments.mjs';

const skip = whyNot(), timeout = 300000, db = (v) => (v > 0 ? 20 * Math.log10(v) : -Infinity);
async function shared(jobs, pages = 4) {   // several pages at once, each taking the next moment
  const labs = await Promise.all(Array.from({ length: Math.min(pages, jobs.length) }, () => openLab({ timeout: 280000 }))), left = jobs.map((j, k) => [k, j]), out = [];
  try {
    await Promise.all(labs.map(async (lab) => { for (let j; (j = left.shift());) out[j[0]] = await lab.render(j[1]); }));
    assert.deepEqual(labs.flatMap((l) => l.errors), []);
  } finally { await Promise.all(labs.map((l) => l.close())); }
  for (const [k, r] of out.entries()) assert.deepEqual(r.log.filter((l) => /^frame/.test(l)), [], JSON.stringify(jobs[k]));
  return out;
}

// The loudest three seconds of each, LUFS: what was set, and is to stay. The drive at full power on the runway is the
// loudest thing there is; the coast after it the quietest; between them each is where its moment asks for it.
const SET = [
  ['takeoff', 'chase', 30, -19.5], ['takeoff', 'cockpit', 30, -24.5], ['climb', 'cockpit', 15, -26.5], ['vacuum', 'cockpit', 10, -30.5],
  ['cutoff', 'cockpit', 20, -41], ['docking', 'cockpit', 22, -33.5], ['deck', 'cockpit', 25, -31], ['entry', 'cockpit', 12, -26.5],
  // (the open Ring from the chase view was -24.5 while that view's camera stood 66 m from the craft over the pad; it stands 52 m off now (autoland-math.js, EYE.near), and what
  // spreads over less is louder, 2 dB by the distances alone: put back at 66 m it measures -24.4, as it is -22.6. The drive's own level there is as it was: see the other two.)
  ['landing', 'cockpit', 45, -27], ['landing', 'chase', 45, -26], ['openRing', 'chase', 56, -22.5, { from: 52 }], ['openRing', 'cockpit', 56, -29, { from: 52 }],
  ['openRing', 'from the Ring', 56, -24.5, { from: 52 }],   // beside the pad
  ['street', 'chase', 11, -21.5, { acts: 0 }], ['street', 'cockpit', 11, -23.5, { acts: 0 }],
  ['band', 'cockpit', 10, -36], ['openBand', 'cockpit', 10, -33], ['lobby', 'cockpit', 8, -41.5], ['vectoring', 'cockpit', 12, -24],
];

test('each moment of the flight is as loud as it was set to be, and none reaches full scale', { skip, timeout }, async () => {
  const got = await shared(SET.map(([moment, view, seconds, , args]) => ({ moment, view, seconds, args }))), lines = [];
  SET.forEach(([moment, view, , set], k) => {
    const m = got[k].measures;
    lines.push(`${moment} (${view}): ${m.shortTerm.toFixed(1)} LUFS, peak ${db(m.truePeak).toFixed(1)} dBFS`);
    assert.equal(m.bad, 0, `${moment}: not a number`);
    assert.ok(db(m.truePeak) < -3, `${moment}: ${db(m.truePeak).toFixed(1)} dBFS`);
  });
  const off = SET.map(([moment, view, , set], k) => [moment, view, got[k].measures.shortTerm - set]).filter(([, , d]) => !(Math.abs(d) <= 1.5));
  assert.deepEqual(off.map(([m, v, d]) => `${m} (${v}) ${d > 0 ? '+' : ''}${d.toFixed(1)}`), [], lines.join('\n'));
});

test('in vacuum the camera outside is given exactly nothing: over the roofed Ring\'s deck, in orbit under the drive, and on the way down to the open Ring until the air', { skip, timeout }, async () => {
  const [deck, vacuum, cutoff, down] = await shared([{ moment: 'deck', view: 'chase', seconds: 25 }, { moment: 'vacuum', view: 'chase', seconds: 4 }, { moment: 'cutoff', view: 'chase', seconds: 10 }, { moment: 'overTop', view: 'chase', seconds: 20, samples: true }]);
  for (const [name, r] of Object.entries({ deck, vacuum, cutoff })) assert.equal(r.measures.peak, 0, name);
  // down with the deck's crew from over the top of the air: silence, and then the roar, rising out of nothing
  const [l] = down.channels, first = l.findIndex((v) => v !== 0) / 48000, [, into, height] = down.log.find((x) => x.startsWith('air ')).split(' ').map(Number);
  assert.ok(height > 280 && height <= 310 && into > 1, `in the air ${height} m up, ${into} s on`);
  assert.ok(first >= into && first < into + 0.8, `the first sound at ${first.toFixed(2)} s, the first air at ${into.toFixed(2)}`);
  const at = (t) => down.curve.find((c) => c.t >= t).lufs;
  assert.ok(at(first + 1.5) < at(first + 6) - 8 && at(first + 6) < at(first + 13) - 8, `${at(first + 1.5).toFixed(0)}, then ${at(first + 6).toFixed(0)}, then ${at(first + 13).toFixed(0)} LUFS`);
});

test('nothing clicks: the ear moved from the cockpit to outside and back, the sound put off and on, the throttle stepped', { skip, timeout }, async () => {
  // (the throttle in the cockpit alone: outside, the drive's crackle is made of steps)
  const jobs = [{ moment: 'about', view: 'cockpit', samples: true }, { moment: 'about', view: 'cockpit', args: { orbit: true }, samples: true }, { moment: 'steps', view: 'cockpit', samples: true }];
  const got = await shared(jobs);
  got.forEach((r, k) => { const h = hardest(r.channels.map((x) => x.subarray(4800))); assert.ok(h.ratio < 7, `${JSON.stringify(jobs[k])}: ${h.ratio.toFixed(1)} times its own roughness at ${(h.at + 0.1).toFixed(2)} s`); });
});

test('the same flight sounds the same: two renders, sample for sample', { skip, timeout }, async () => {
  const [a, b] = await shared([{ moment: 'takeoff', view: 'chase', seconds: 9, samples: true }, { moment: 'takeoff', view: 'chase', seconds: 9, samples: true }]);
  let most = 0;
  a.channels.forEach((x, c) => x.forEach((v, i) => { most = Math.max(most, Math.abs(v - b.channels[c][i])); }));
  assert.ok(most < 1e-5, `they part by ${most}`);
});

test('the sound only listens: heard or not, the flight ends in the same state, to the last bit', { skip, timeout }, async () => {
  const jobs = [['takeoff', 'chase', 12], ['docking', 'cockpit', 12], ['deck', 'cockpit', 8], ['landing', 'chase', 8]].flatMap(([moment, view, seconds]) => [false, true].map((deaf) => ({ moment, view, seconds, deaf })));
  const got = await shared(jobs);
  for (let k = 0; k < jobs.length; k += 2) {
    assert.ok(got[k].measures.peak > 0 && got[k + 1].measures.peak === 0, `${jobs[k].moment}: heard, and then not`);
    assert.equal(got[k].hash, got[k + 1].hash, `${jobs[k].moment}: the flight's hash`);
  }
});

test('the score is a quiet one: heard in a coasting cabin, never near the drive\'s level', { skip, timeout }, async () => {
  const [coast, climb] = await shared([{ moment: 'coast', view: 'cockpit', seconds: 30, music: true }, { moment: 'thinning', view: 'cockpit', seconds: 60, warp: 6, music: true }]);
  assert.ok(Math.abs(coast.measures.shortTerm + 32) < 2, `in orbit ${coast.measures.shortTerm.toFixed(1)} LUFS`);
  assert.ok(Math.abs(climb.measures.shortTerm + 27.5) < 2, `at the top of the climb ${climb.measures.shortTerm.toFixed(1)}`);
});

test('Mach 1 on the crew\'s climb is the loudest thing in the flight by ten decibels, on a laptop\'s loudspeakers too: a breath held, two blows with quiet between them, and a roll that dies away', { skip, timeout }, async () => {
  const at = { moment: 'mach1', seconds: 16, samples: true }, runs = await shared([{ ...at, view: 'chase' }, { ...at, view: 'cockpit' }, { moment: 'takeoff', view: 'chase', seconds: 16, samples: true }]);
  const [outside, aboard, takeoff] = runs.map((r) => ({ ...r.measures, small: measure(laptop(r.channels)).momentary, curve: r.curve, log: r.log, two: blows(r.channels) }));
  const most = Math.max(...SET.map(([, , , lufs]) => lufs)), seat = Math.max(...SET.filter(([, view]) => view === 'cockpit').map(([, , , lufs]) => lufs));
  assert.ok(outside.momentary > most + 10 && aboard.momentary > seat + 13, `${outside.momentary.toFixed(1)} outside, ${aboard.momentary.toFixed(1)} aboard; the loudest else ${most} and ${seat}`);
  assert.ok(Math.min(outside.small, aboard.small) > takeoff.small + 9, `on a laptop ${outside.small.toFixed(1)} and ${aboard.small.toFixed(1)}, the take-off ${takeoff.small.toFixed(1)}`);
  for (const [name, r] of Object.entries({ outside, aboard })) {
    const through = r.log.map((l) => l.match(/^the nose's at ([\d.]+)/)).find(Boolean), start = r.two.blows[0].at - 0.05, level = (a, b) => r.curve.filter((c) => c.t >= a && c.t < b).map((c) => c.lufs);
    assert.ok(through, `${name}: no passage: ${r.log.join('; ')}`);
    assert.ok(r.two.apart > 0.3 && r.two.apart < 0.7 && r.two.dip > 10, `${name}: ${r.two.apart.toFixed(2)} s apart, ${r.two.dip.toFixed(0)} dB between them`);
    const before = Math.max(...level(start - 4, start - 1)), breath = Math.min(...level(start - 0.35, start + 0.2)), after = [1, 2, 3].map((k) => Math.max(...level(start + k + 0.6, start + k + 1.4)));
    assert.ok(breath < before - 10, `${name}: ${before.toFixed(0)} before it, ${breath.toFixed(0)} as the breath is held`);
    assert.ok(r.momentary > before + 8, `${name}: ${r.momentary.toFixed(1)} over a buffet of ${before.toFixed(1)}`);
    assert.ok(r.truePeak < 10 ** (-0.5 / 20), `${name}: a true peak of ${(20 * Math.log10(r.truePeak)).toFixed(1)} dBFS`);
    assert.ok(after.every((v) => v < r.momentary - 8), `${name}: ${after.map((v) => v.toFixed(0)).join(', ')} after it`);
  }
});

test('down a street at 160 m/s each tower is heard as it goes by, the nearer the more, and on its own side; and the chain\'s music over it all', { skip, timeout }, async () => {
  const at = { moment: 'street', seconds: 11, samples: true }, runs = await shared([...['chase', 'cockpit'].flatMap((view) => [{ ...at, view, args: { acts: 0 } }, { ...at, view, args: { acts: 0 }, level: { by: 1e-6 } }]), { ...at, view: 'chase' }, { ...at, view: 'chase', music: 'chain' }]);
  const power = (x, a, b) => { let e = 0; for (let i = Math.max(0, Math.floor(a * 48000)); i < Math.min(x.length, b * 48000); i++) e += x[i] * x[i]; return e; };
  for (const [k, view] of ['chase', 'cockpit'].entries()) {
    const [walls, none] = [runs[2 * k].channels, runs[2 * k + 1].channels], adds = [];
    for (const [from, long, side, off] of STREET) {
      const a = from / STREET_MS, b = (from + long) / STREET_MS, of = ([l, r]) => power(l, a, b) + power(r, a, b), more = 10 * Math.log10(of(walls) / of(none));
      adds.push([off, more]);
      if (off <= 11) { assert.ok(more > (view === 'chase' ? 2 : 4), `${view}: ${more.toFixed(1)} dB from one ${off} m off`); assert.ok(side * 10 * Math.log10(power(walls[1], a, b) / power(walls[0], a, b)) > 1.5, `${view}: the one ${off} m off is on the ${side > 0 ? 'right' : 'left'}`); }
    }
    const mean = (ok) => { const l = adds.filter(([off]) => ok(off)); return l.reduce((s, [, v]) => s + v, 0) / l.length; };
    assert.ok(mean((o) => o <= 8) > mean((o) => o >= 15) + 1.5, `${view}: ${adds.map(([o, v]) => `${o} m ${v.toFixed(1)}`).join(', ')}`);
  }
  // the chain by itself is what the one has over the other: about as loud as the street at the height of it, no louder
  const chain = runs[5].channels.map((x, c) => x.map((v, i) => v - runs[4].channels[c][i])), by = measure(chain).shortTerm;
  assert.ok(by > -27 && by < -20, `the chain at ${by.toFixed(1)} LUFS`);
});

test('the great wave comes over the platform: the sea falls silent, a note under hearing, the water, the hill; thirty decibels from the least to the most, and on a laptop\'s loudspeakers the note is there by its overtones', { skip, timeout }, async () => {
  const at = { moment: 'greatWave', samples: true, view: 'chase' }, [r, plain] = await shared([{ ...at, seconds: 175, args: { wave: 170, from: 160 } }, { ...at, seconds: 10, args: { wave: 100, from: 60 }, level: { growl: 1e-6 } }]);
  const curve = loudnessCurve(r.channels, 3), T = (s) => curve.reduce((a, c) => (Math.abs(160 - c.t - s) < Math.abs(160 - a.t - s) ? c : a)).lufs;   // by the seconds to its crest
  const most = Math.max(...curve.map((c) => c.lufs));
  assert.ok(T(107) < T(150) - 5 && T(107) < -48, `the swell at ${T(150).toFixed(0)}, and nothing: ${T(107).toFixed(0)}`);
  assert.ok(T(75) > T(107) && T(50) > T(75) + 2 && T(28) > T(50) + 8, `the note, and then the water: ${[75, 50, 28].map((s) => T(s).toFixed(0)).join(', ')}`);
  assert.ok(Math.abs(most + 17.5) < 1.5 && most > T(107) + 30 && Math.abs(curve.find((c) => c.lufs === most).t - 160) < 4, `the hill at ${most.toFixed(1)}`);
  assert.ok(r.measures.truePeak < 0.7);
  // forty-five seconds before it, through a laptop: with the overtones and without
  const small = (x, from) => { const l = laptop(x.map((c) => c.slice(from * 48000, (from + 6) * 48000))); return 10 * Math.log10(l.reduce((s, c) => s + c.reduce((a, v) => a + v * v, 0), 0)); };
  assert.ok(small(r.channels, 160 - 58) > small(plain.channels, 60 - 58) + 5, 'nothing of it on a laptop');
});

test('coming nearer: before the first mark there is not a trace of it; in the quiet above the air a note is some decibels over the cabin, at cruise no louder than it, and the homecoming stands out', { skip, timeout }, async () => {
  const at = { moment: 'nearing', view: 'cockpit', seconds: 66, samples: true }, hills = { ...at, args: { pass: 1, from: 40e3 } };
  const [ring, quiet, pass, cruise] = await shared([{ ...at, music: 'near' }, at, { ...hills, music: 'near' }, hills]);
  const alone = (r, plain) => loudnessCurve(r.channels.map((c, k) => c.map((v, i) => v - plain.channels[k][i])), 3), from = (l, a, b) => Math.max(...l.filter((c) => c.t > a && c.t < b).map((c) => c.lufs)), cabin = (r) => from(r.short, 3, 9);
  const up = alone(ring, quiet), low = alone(pass, cruise);
  assert.ok(from(up, 0, 9) < -100 && from(low, 0, 9) < -100, 'before the first');
  const marks = [[12, 20], [21, 29], [30, 38], [39, 45]].map(([a, b]) => from(up, a, b) - cabin(quiet)); assert.ok(marks.every((v) => v > 3 && v < 10), `over the cabin: ${marks.map((v) => v.toFixed(1)).join(', ')} dB`);
  const by = [[12, 20], [21, 29], [30, 38], [39, 45]].map(([a, b]) => from(low, a, b) - cabin(cruise)); assert.ok(by.every((v) => v > -8 && v < 1.5), `at cruise: ${by.map((v) => v.toFixed(1)).join(', ')} dB`);
  assert.ok(from(up, 52, 66) > Math.max(...marks) + cabin(quiet) + 1.5, `home at ${from(up, 52, 66).toFixed(1)}`);
});
