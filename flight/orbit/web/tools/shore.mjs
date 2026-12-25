// Pictures of the island (src/shore*.js): gulf.mjs's own way of taking them, with the island's shots added to its list. MIT.
//
//   node tools/shore.mjs --out <folder> [--only isle-300,isle-beach] [--q high] [--w 1280] [--h 720] [--list]
//
// Places are the platform's (gulf.mjs, of: 'rig'): m along the way to the shore, to the right of that, and up; the island's beach is 6,000 along.

import { SHOTS, main } from './gulf.mjs';

const MADE = 'if (!o.ctx.sea.water) o.ctx.sea.make(o.ctx); if (o.ctx.shore) o.ctx.shore.make(o.ctx)', AM = '&date=2026-11-12T10:20Z', NOON = '&date=2026-11-12T18:00Z';
const B = 6000, bow = (v) => (v * v) / 60000;
// a craft set down on the beach, 70 m in from the waterline and 900 m to the left of the island's middle, its nose along the sand
const at = (along, aside) => { const w = (320 * Math.PI) / 180; return [along * Math.sin(w) + aside * Math.cos(w), along * Math.cos(w) - aside * Math.sin(w)]; };
const beached = { at: at(B + 70 + bow(900), -900), up: 2.23 + 2.9, course: 50, gear: 1, lever: 0 };
for (const k of Object.keys(SHOTS)) delete SHOTS[k];
Object.assign(SHOTS, {
  'isle-start': { at: 0, do: MADE, eye: { of: 'rig', from: [557, 7981, 50], to: [B, 0, 0] } },
  'isle-start-long': { at: 0, do: MADE, eye: { of: 'rig', from: [557, 7981, 50], to: [B, 0, 0], fov: 12 } },
  'isle-deck': { at: 0, do: MADE, eye: { of: 'rig', from: [-46, 27.9, 44], to: [B, 800, 5] } },
  'isle-deck-long': { at: 0, do: MADE, eye: { of: 'rig', from: [-46, 27.9, 44], to: [B, 800, 5], fov: 12 } },
  'isle-light': { at: 0, do: MADE, eye: { of: 'rig', from: [B + 130, 240, 22], to: [B + 300, 350, 40] } },
  'isle-harbour': { at: 0, do: MADE, eye: { of: 'rig', from: [B + 560, 700, 16], to: [B + 740, 900, 0] } },
  'isle-mole': { at: 0, do: MADE, eye: { of: 'rig', from: [B + 884, 990, 4.5], to: [B + 700, 800, 2] } },
  'isle-300': { at: 0, do: MADE, eye: { of: 'rig', from: [B - 500, -1100, 300], to: [B + 320, 250, 0] } },
  'isle-300-along': { at: 0, do: MADE, eye: { of: 'rig', from: [B - 150, -2600, 300], to: [B + 250, 400, 0] } },
  'isle-beach': { at: 0, do: MADE, stage: beached, eye: { of: 'rig', from: [B + 52 + bow(900), -948, 4.4], to: [B + 75 + bow(900), -880, 5.2] } },
  'isle-beach-sea': { at: 0, do: MADE, stage: beached, eye: { of: 'rig', from: [B + 150 + bow(900), -960, 9], to: [B + 20 + bow(900), -860, 2] } },
  'isle-surf': { at: 0, do: MADE, eye: { of: 'rig', from: [B - 420, -700, 28], to: [B - 250, -400, 0] } },
  'isle-edge': { at: 0, do: MADE, eye: { of: 'rig', from: [B + 14, -400, 1.9], to: [B - 4, -380, 0.2] } },
  'isle-dunes': { at: 0, do: MADE, eye: { of: 'rig', from: [B + 120, 150, 9], to: [B + 300, 350, 16] } },
  'isle-lee': { at: 0, do: MADE, eye: { of: 'rig', from: [B + 1250, 1300, 70], to: [B + 600, 800, 0] } },
  'isle-high': { at: 0, do: MADE, eye: { of: 'rig', from: [B - 4000, -3000, 2500], to: [B + 300, 0, 0] } },
});
for (const [n, c] of Object.entries({ ...SHOTS })) if (!n.includes('start') && !n.includes('deck')) { SHOTS[`${n}-am`] = { ...c, query: AM }; SHOTS[`${n}-noon`] = { ...c, query: NOON }; }
main();
