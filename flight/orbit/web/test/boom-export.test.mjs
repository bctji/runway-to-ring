// The boom as files (unreal/tools/boom-export.mjs) is the boom of the page: the same numbers from the same modules, the bangs where the lists say they
// are, and as loud as boom-sound.test.mjs has them in the page. No browser. The ground's part wants the core built (build-wasm). MIT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as M from '../src/boom-math.js';
import * as T from '../src/boom-tone.js';
import { strikes, write } from '../../unreal/tools/boom-export.mjs';

const CORE = fileURLToPath(new URL('../../build-wasm/orbit_core.js', import.meta.url)), db = (v) => 20 * Math.log10(Math.max(1e-9, v));
function read(file) {   // a WAV of 24 bits: its rate and its channels
  const b = readFileSync(file), c = b.readUInt16LE(22), n = b.readUInt32LE(40) / 3 / c;
  assert.deepEqual([b.toString('latin1', 0, 4), b.toString('latin1', 8, 16), b.readUInt16LE(20), b.readUInt16LE(34), b.length], ['RIFF', 'WAVEfmt ', 1, 24, 44 + 3 * c * n], file);
  return { rate: b.readUInt32LE(24), x: Array.from({ length: c }, (_, k) => Float64Array.from({ length: n }, (_, i) => b.readIntLE(44 + 3 * (i * c + k), 3) / 8388607)) };
}
const table = (file) => { const [head, ...rows] = readFileSync(file, 'utf8').trim().split('\n').map((l) => l.split(',')); return rows.map((q) => Object.fromEntries(head.map((h, i) => [h, Number(q[i])]))); };

test('the boom as files is the page\'s: its curves to the last figure, its bangs where it says, as loud as in the page', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'boom-'));
  try {
    const core = existsSync(CORE), got = await write(dir, CORE), list = JSON.parse(readFileSync(join(dir, 'sounds/sounds.json'), 'utf8')), time = JSON.parse(readFileSync(join(dir, 'curves/timeline.json'), 'utf8'));
    assert.equal(list.files.length, got.sounds);
    assert.deepEqual(list.levels, T.PLAYED, 'played at other levels than the page\'s');
    for (const f of list.files) {
      const { rate, x } = read(join(dir, 'sounds', f.file)), whole = f.file.startsWith('whole/'), most = Math.max(...x.map((c) => c.reduce((m, v) => Math.max(m, Math.abs(v)), 0)));
      assert.ok(rate === 48000 && x.length === f.channels && Math.abs(x[0].length / rate - f.seconds) < 0.001 && most > 0.05 && most <= (whole ? T.PLAYED.ceiling : 1) + 1e-6, `${f.file}: ${rate} Hz, ${x.length}, ${x[0].length / rate} s, ${most}`);
      const level = (a, b) => { let q = 0; for (let i = Math.round(a * rate); i < Math.round(b * rate); i++) q += x[0][i] ** 2; return Math.sqrt(q / ((b - a) * rate)); };
      for (const at of f.bangs_at_s || [f.bang_at_s, f.second_bang_at_s].filter((t) => t > 0)) assert.ok(level(at, at + 0.008) > 1.6 * level(Math.max(0, at - 0.010), at - 0.002), `${f.file}: no bang at ${at} s`);
      if (f.file === 'whole/beside-the-craft.wav') {   // boom-sound.test.mjs: in the page, over the same tenth of a second, -6.4 dBFS each
        const loud = f.bangs_at_s.map((t) => db(level(t + 0.01, t + 0.11)));
        console.log(`  beside the craft: ${loud.map((v) => v.toFixed(1)).join(' and ')} dBFS, ${(f.bangs_at_s[1] - f.bangs_at_s[0]).toFixed(2)} s apart`);
        assert.ok(loud.every((v) => Math.abs(v + 6.4) < 1) && Math.abs(f.bangs_at_s[1] - f.bangs_at_s[0] - M.GAP) < 1e-9, `not as loud as in the page: ${loud}`);
      }
    }
    // every row of every curve, against the function the page draws with
    const same = (name, key, of) => { const rows = table(join(dir, 'curves', `${name}.csv`)); assert.ok(rows.length > 10, name); for (const q of rows) for (const [k, v] of Object.entries(of(q[key]))) if (k in q) assert.ok(Math.abs(q[k] - v) < 1e-5 * Math.max(1, Math.abs(v)), `${name}, ${key} ${q[key]}: ${k} ${q[k]}, not ${v}`); return rows; };
    same('cloud-before-by-mach', 'mach', (m) => M.discOf(Math.min(m, 1)));
    same('disc-let-go-by-seconds', 'since_s', (t) => M.discOf(1, t));
    same('cloud-that-clings-by-seconds', 'since_s', (t) => M.clingOf(t));
    same('shells-by-seconds', 'age_s', (t) => { const { r, ...o } = M.shellOf(t, 340); return { radius_m_at_340_m_s: r, ...o }; });
    same('flash-by-seconds', 'since_s', (t) => ({ light: M.flashOf(t) }));
    same('eye-by-seconds', 'since_s', (t) => { const e = M.eyeOf(1, t); return { along_m: e.along, out_m: e.out, up_m: e.up }; });
    const blows = M.LET_GO.map((l, i) => ({ t: i * M.GAP, g: M.BLOW * l.k })), shaken = same('camera-shake-by-seconds', 'since_s', (t) => { const s = M.shake(t, { blows }); return { pitch_rad: s.pitch, y_m: s.y }; });
    assert.ok(Math.max(...shaken.map((q) => Math.abs(q.pitch_rad))) > 0.005, 'a shake that is none');
    // the times: the two at the camera of the first passage, as boom-page.test.mjs finds them in the page (0.21 s, and GAP after)
    const e = time.for_the_eye_of_the_first_passage, s = strikes(340);
    console.log(`  over the first passage's eye ${e.nose_over_it_s} and ${e.tail_over_it_s} s after Mach 1, the tail's let go at ${e.tail_let_go_s}`);
    assert.ok(Math.abs(s.nose - 0.21) < 0.03 && Math.abs(s.tail - s.nose - M.GAP) < 1e-6 && Math.abs(e.tail_let_go_s - s.go) < 1e-3, JSON.stringify(e));
    assert.deepEqual(time.events.map((q) => q.at_s), [...time.events.map((q) => q.at_s)].sort((a, b) => a - b), 'the timeline is not in order');
    if (core) {
      const air = table(join(dir, 'curves/air.csv')), ground = table(join(dir, 'curves/ground.csv'));
      assert.ok(Math.abs(air[0].speed_of_sound_m_s - 340.3) < 0.5 && Math.abs(air.find((q) => q.height_m === 11000).speed_of_sound_m_s - 295.1) < 0.5, 'the air');
      const low = ground.find((q) => q.height_m === 300 && q.mach === 1.15), high = ground.find((q) => q.height_m === 20000 && q.mach === 2);
      assert.ok(low.pascals > 1200 && low.pascals < 2600 && high.pascals > 20 && high.pascals < 80 && high.seconds_between_the_two > low.seconds_between_the_two && high.seconds_until_it_is_heard > 50, JSON.stringify([low, high]));
    }
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
