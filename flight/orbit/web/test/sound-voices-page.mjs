// Each voice of the instrument alone, rendered on a blank page by its ordinary way to the ear and measured: what holds
// the instrument's trims (sound-engine.js, TRIM) to one loudness. Bundled by sound-lab.mjs. MIT.

import { CRAFT_DB, CUES, Engine, REF_LUFS, TRIM } from '../src/sound-engine.js';
import { LEVEL, mix, newInputs, newMix } from '../src/sound-mix.js';
import { FS, measure } from './loudness.mjs';

const KEY = { crackle: 'crack', plasmaCrackle: 'plasCrack' };
export const VOICES = Object.keys(LEVEL).filter((k) => k !== 'joint').map((k) => KEY[k] || k);
// Where each is judged: the drive's by the chase view; the open Ring's by an ear in its air; the rooms' in the band or a
// car; the rest aboard. Its notes are those of the state it is loudest in.
const RIVER = ['river', 'cataract'], GULF = ['swash', 'drain', 'dread', 'growl', 'hill'], OUT = ['roar', 'tear', 'crack', 'wash', 'eyeWind'], PLACE = ['leaves', 'water', 'falls', 'town', 'tram', 'launch', 'crickets'], RING = ['room', 'airy', 'canal', 'draught'], CAR = ['rush', 'lift'];
const stateOf = (k) => ({
  ...(OUT.includes(k) ? { thr: 1, onGround: 0, outside: 1, delay: 0.2, path: 70, range: 70 } : PLACE.includes(k) ? { onGround: 0, open: 1, outside: 1, delay: 0.2, path: 70 }
    : RING.includes(k) ? { scene: 1 } : CAR.includes(k) ? { scene: 3, car: 1, lift: 1 } : { thr: 1, onGround: 0, tas: 270, mach: 0.8, qbar: 36600, nozzle: 90 }),
  ...(RIVER.includes(k) ? { river: 1, cataract: 1, thr: 0, onGround: 0, outside: 1, delay: 0.2, path: 70 } : GULF.includes(k) ? { sea: 1, thr: 0, onGround: 0, outside: 1, delay: 0.2, path: 70, dreadHz: 27, hillOpen: 0.8 } : k === 'by' ? { byGap: 6, byPast: 150, tas: 150, mach: 0.45, qbar: 13800, outside: 1, delay: 0.2, path: 70 } : k === 'hands' ? { hands: 1, handsLow: 294, handsHigh: 294 } : k === 'edge' ? { open: 1, tas: 60, mach: 0.18, qbar: 650, thr: 0 } : k === 'buffet' ? { tas: 100, mach: 0.3, qbar: 8000, alpha: 40, thr: 0.5 } : k === 'plasma' || k === 'plasCrack' ? { thr: 0, heat: 1, rho: 3e-4, tas: 6500, mach: 22 } : k === 'roll' || k === 'brake' ? { thr: 0, onGround: 1, tas: 90, nozzle: 0 } : k === 'wheel' ? { thr: 0, onRing: 1, nozzle: 0 } : {}),
});

async function play(seconds, set, extra = null, fine = true) {
  const ac = new OfflineAudioContext(2, Math.round(seconds * FS), FS), e = new Engine(ac, { fine });
  set(e);
  if (extra) extra(e);
  const buf = await ac.startRendering();
  return [buf.getChannelData(0), buf.getChannelData(1)];
}

// What a voice asked for 1 is to come out at: REF_LUFS, and the craft's own CRAFT_DB under it.
export const refOf = (k) => REF_LUFS + (PLACE.includes(k) || RING.includes(k) || CAR.includes(k) || k === 'eyeWind' || k === 'hands' || GULF.includes(k) || RIVER.includes(k) ? 0 : CRAFT_DB);

// The voice `k` alone at `level` (1), at the master's full: its measures, and the gain it lacks to come out where it should.
export async function voice(k, level = 1, fine = true) {
  const ch = await play(6, (e) => {
    const i = Object.assign(newInputs(), stateOf(k), { volume: 1 }), m = mix(i, newMix());
    if (i.open || i.onRing) e.openAir();
    if (i.sea) e.openSea();
    if (i.river) { e.openRiver(); e.openFalls(); }
    if (i.valley) e.openValley();
    if (i.scene > 0.5) e.roomFor(i.scene, i.open > 0.5);
    for (const other of VOICES) m[other] = 0;
    for (const w of ['floorOut', 'skyOut', 'hall', 'verbBand', 'verbHub', 'verbCar']) m[w] = 0;   // the straight way alone
    if (OUT.includes(k)) m.out = 1;
    m.place = PLACE.includes(k) ? 1 : 0;
    m[k] = level;
    e.apply(m, 0, true);
  }, null, fine);
  const r = measure(ch.map((x) => x.subarray(FS / 2)));
  return { ...r, ref: refOf(k), off: refOf(k) + 20 * Math.log10(level) - r.lufs };
}
// The drive's roar at 1 through the cabin's wall: what TRIM.wall makes up for.
export async function wall() {
  const ch = await play(6, (e) => { const m = mix(Object.assign(newInputs(), { thr: 1, onGround: 0, volume: 1 }), newMix()); for (const k of VOICES) m[k] = 0; m.roar = 1; m.jetAboard = 1; e.apply(m, 0, true); });
  const r = measure(ch.map((x) => x.subarray(FS / 2)));
  return { ...r, ref: refOf('roar'), off: refOf('roar') - r.lufs };
}

// A long wall going by, alone (sound-mix.js, by): how fast its noise beats, and how strongly; and how late the copy of itself in it is: { beat: Hz, deep, late: s, alike,
// told: { beat, late } as the mix asked for them }.
export async function wallBy(over) {
  let asked;
  const [x0] = await play(5, (e) => {
    const m = mix(Object.assign(newInputs(), { volume: 1, thr: 0.5, onGround: 0, tas: 150, mach: 0.45, qbar: 13800, outside: 1, delay: 0.2, path: 70, byGap: 8, byPast: 150 }, over), newMix());
    asked = { beat: m.byBeat, late: m.byLate };
    for (const k of VOICES) if (k !== 'by') m[k] = 0;
    m.out = m.floorOut = m.skyOut = 0;
    e.apply(m, 0, true);
  });
  const x = x0.subarray(FS / 2), every = 192, env = [];
  let low = 0;
  for (let i = 0, s = 0; i < x.length; i++) { low += 0.08 * (x[i] - low); s += (x[i] - low) ** 2; if (i % every === every - 1) { env.push(Math.sqrt(s / every)); s = 0; } }   // its envelope over 600 Hz, 4 ms at a time
  const mean = env.reduce((a, v) => a + v, 0) / env.length, at = (hz) => { let c = 0, q = 0; env.forEach((v, k) => { const w = (2 * Math.PI * hz * k * every) / FS; c += (v / mean - 1) * Math.cos(w); q += (v / mean - 1) * Math.sin(w); }); return (2 * Math.hypot(c, q)) / env.length; };
  const like = (d) => { let a = 0, p = 0; for (let i = d; i < x.length; i++) { a += x[i] * x[i - d]; p += x[i] * x[i]; } return a / p; }, out = { beat: 0, deep: 0, late: 0, alike: 0, told: asked };
  for (let hz = 6; hz < 70; hz += 0.25) { const v = at(hz); if (v > out.deep) { out.deep = v; out.beat = hz; } }
  for (let d = 96; d < 0.2 * FS; d += 4) { const v = like(d); if (v > out.alike) { out.alike = v; out.late = d / FS; } }
  return out;
}

// A scene by its inputs, 5 s of it: { over, fine, only: one voice kept, moments: the deck's played in it }.
export async function scene({ over, fine = true, only = '', moments = false }) {
  const ch = await play(5, (e) => {
    const i = Object.assign(newInputs(), { volume: 0.7 }, over), m = mix(i, newMix());
    if (i.open || i.onRing) e.openAir();
    if (i.sea) e.openSea();
    if (i.river) { e.openRiver(); e.openFalls(); }
    if (i.valley) e.openValley();
    if (i.scene > 0.5) e.roomFor(i.scene, i.open > 0.5);
    if (only) for (const k of VOICES) if (k !== only) m[k] = 0;
    e.apply(m, 0, true);
    if (moments) { e.pad(0.6, 1, 2); e.puff(0.8, 1, -1); e.swivelStop(1, 1); e.tick(1.2, 1); e.creak(1.4, 1); }
  }, null, fine);
  return measure(ch);
}

// A cue alone, in the quiet of its own place.
export async function cue(name) {
  const ring = ['step', 'land', 'ball', 'door', 'brake', 'hatch', 'bubble', 'breathe', 'heart'].includes(name), far = ['bell', 'sing', 'cry', 'bleat'].includes(name);
  const over = ring ? { scene: 1 } : far ? { open: 1, onGround: 0, outside: 1, delay: 0.2, path: 70 } : name === 'nwave' ? { outside: 1, heard: 0, onGround: 0 } : {};
  return measure(await play(far ? 6 : 2.5, (e) => {
    const i = Object.assign(newInputs(), { volume: 0.7 }, over), m = mix(i, newMix());
    if (i.open) e.openAir();
    if (i.scene) e.roomFor(i.scene);
    for (const k of VOICES) m[k] = 0;
    e.apply(m, 0, true);
    CUES[name](e, 0.3, {});
  }));
}

export async function steps(surface) {
  const [l, r] = await play(1.5, (e) => { const m = mix(Object.assign(newInputs(), { volume: 0.7, scene: 1 }), newMix()); e.roomFor(1); for (const k of VOICES) m[k] = 0; e.apply(m, 0, true); for (let k = 0; k < 3; k++) e.step(0.2 + 0.4 * k, surface, 1, 1); });
  let d2 = 0, e2 = 0;   // the share of the energy in its highest notes, by a first difference
  for (let i = 1; i < l.length; i++) { d2 += (l[i] - l[i - 1]) ** 2; e2 += l[i] * l[i]; }
  return { ...measure([l, r]), bright: d2 / e2 };
}

// The cockpit at full power, everything drawn down by `depth` dB from the start and held there.
export async function ducked(depth) {
  const ch = await play(5, (e) => { e.apply(mix(Object.assign(newInputs(), { volume: 0.35, thr: 0.5, onGround: 0, rho: 0 }), newMix()), 0, true); if (depth > 0) e.duck({ t: 0, depth, attack: 0.01, hold: 10, release: 0.1 }); });
  return measure(ch.map((x) => x.subarray(2 * FS)));
}
export { CUES, LEVEL, REF_LUFS, TRIM };
