// game-reel.js — what is seen again behind a job's ending, without a browser: which moments of the tape (replay.js) are worth it, and the cameras they
// are seen by. Each stands where the craft itself has been or is about to be, so that no wall is between it and the craft: over the way as it comes by,
// ahead of its nose looking back at it, off a wing. A landing or a docking has the shots it always has (replay.js). MIT.

import { RE, add, bodyAxes, cross, dot, length, scale, sub, unit } from './frames.js';
import { Clip, camera as touchCamera, markOf, placeOf, shotsOf } from './replay.js';

const upAt = (p) => unit(add(p, [0, 0, RE]));
// Which way is up at a place, and how high over the ground it is, m: over the Earth. Inside the Ring a job gives its own (game-log.js): there up is the way
// to the wheel's axis, and the ground its floor. s: the readouts at that moment.
// And where an eye that stands still stands: over the Earth, where it was put; in the Ring it has to go round with the floor, which is under way at seven
// kilometres a second, so there it is kept by the floor's own measures (hold, with the readouts of that moment) and asked for again at each frame (place).
export const EARTH = { up: (p) => upAt(p), over: (p) => Math.hypot(p[0], p[1], p[2] + RE) - RE, level: true, hold: null, place: null };
const LEAD = 0.7;     // s before the moment itself, and
const TAKES = { by: [1.7, 1.2, 0.6], nose: [1.6, 1.6, 0.7], wing: [1.8, 1.4, 0.5] };   // each camera's s before and after it, and how fast it is shown
const ORDER = ['by', 'nose', 'wing'];
const STANDS = { moves: 40, aside: 36, back: 24, over: 9 };   // m: a craft that goes less far than this in a shot stands; and where the eye that goes by is put then, from it

// The moments: the acts that were worth most, no two within three seconds of each other, in the order they came; or, with none, how it ended.
export function moments(acts, over, from, most = 3) {
  const best = [];
  for (const a of [...acts].filter((x) => x.t > from + 2 && x.t < over + 0.1).sort((x, y) => y.worth - x.worth)) if (best.length < most && best.every((b) => Math.abs(b - a.t) > 3)) best.push(a.t);
  if (!best.length) best.push(over - 1);
  return best.sort((a, b) => a - b);
}

// A job's own, before any other: the great wave going by under the craft, from beside them both; and the people running for the ladder. boards: from the
// readouts at a moment, how long they have been at it, or null; way: the wave's, in the site's axes, or null. into: somewhere to read the tape into (scratchFor).
export function ownShots(clip, over, into, { boards = null, way = null }) {
  const out = way ? [{ cam: 'wave', at: over, from: Math.max(clip.from, over - 9), to: Math.min(clip.to, over + 0.8), speed: 0.9, way }] : [];
  for (let t = clip.from; boards && t < clip.to; t += 0.25)
    if (boards(clip.at(t, into)) > 3) { out.push({ cam: 'people', at: t, from: t, to: Math.min(clip.to, t + 9), speed: 1 }); break; }
  return out;
}
// Two pieces of one tape, the earlier first, as one: nothing may be shown of what lay between them.
export const joined = (early, late) => (early && late && early.from < late.from ? new Clip(late.parts, [...early.marks.filter((m) => m.t < late.from), ...late.marks]) : late);

// The shots, in turn: { cam, from, to, speed, at, touch }. clip: the tape cut; touch: { kind, t } if the job ended in one.
export function reelOf(clip, acts, over, touch = null) {
  if (touch && touch.t > clip.from + 2 && touch.t < clip.to) return shotsOf(touch.kind, touch.t, clip).map((s) => ({ ...s, at: touch.t, touch: touch.kind }));
  return moments(acts, over, clip.from).map((at, i) => {
    const cam = ORDER[i % ORDER.length], [before, after, speed] = TAKES[cam];
    return { cam, at, from: Math.max(clip.from, at - LEAD - before), to: Math.min(clip.to, at - LEAD + before + after), speed };
  }).filter((s) => s.to - s.from > 0.5);
}

// Somewhere to read the tape into besides the core.
export const scratchFor = (clip) => ({ s: {}, ...Object.fromEntries(clip.parts.filter((p) => p.key).map((p) => [p.key, {}])) });

// What stands still through a shot, worked out as it begins.
export function setUp(shot, clip, into, frame = EARTH) {
  if (shot.touch) {
    clip.at(shot.at - 0.2, into);
    const before = { ...into.s };
    return markOf(shot.touch, clip.at(shot.at, into).s, before);
  }
  const at = (t) => placeOf(clip.at(Math.min(clip.to, Math.max(clip.from, t)), into).s);
  if (shot.cam === 'people') return {};
  if (shot.cam === 'wave') {   // before it and to the side, low, so that it stands over the eye as it comes; and over the first of its water
    const P = at(shot.at), up = upAt(P), out = add(P, add(scale(shot.way, 330), scale(unit(cross(shot.way, up)), 150))), sky = upAt(out);
    return { eye: scale(sky, RE + 58).map((v, i) => (i === 2 ? v - RE : v)), up: sky, high: length(add(P, [0, 0, RE])) - RE };
  }
  const s0 = clip.at(Math.min(clip.to, Math.max(clip.from, shot.at - LEAD)), into).s, here = placeOf(s0), up = frame.up(here, s0), low = frame.over(here, s0) < 16;   // close over the ground there is no room under it
  const next = at(shot.at - LEAD + 0.1), way = unit(sub(next, here)), side = frame.level ? unit([way[1], -way[0], 0]) : unit(cross(way, up));
  // A craft that stands in the air through the shot, on the hover, does not go by: an eye put under its way looks up at its black underside for as long as the shot
  // lasts (a stranger's ending of Twenty Seconds was that). It is looked at from behind its right wing and above, where the light is on it.
  const stands = length(sub(at(shot.to), at(shot.from))) < STANDS.moves, a0 = bodyAxes([s0.qw, s0.qx, s0.qy, s0.qz]);
  const eye = stands ? add(here, add(add(scale(a0.right, STANDS.aside), scale(a0.fwd, -STANDS.back)), scale(up, STANDS.over))) : add(here, add(scale(side, 5), scale(up, low ? 10 : -6.5)));
  return frame.hold ? { held: frame.hold(eye, clip.at(Math.min(clip.to, Math.max(clip.from, shot.at - LEAD)), into)), up } : { eye, up };   // by the readouts of that moment, once more
}

// The eye of a shot, the craft as it is now: { eye, target, up, fov }. t: the tape's time.
export function reelCamera(shot, set, s, t, frame = EARTH) {
  if (shot.touch) return touchCamera(shot.cam, s, set, t - shot.at);
  if (shot.cam === 'wave') { const P = placeOf(s); return { eye: set.eye, target: add(P, scale(set.up, 0.42 * (70 - set.high))), up: set.up, fov: 48 }; }   // the craft and the crest under it, both
  const P = placeOf(s), a = bodyAxes([s.qw, s.qx, s.qy, s.qz]), up = scale(a.down, -1), sky = frame.up(P, s);
  if (shot.cam === 'by') { const eye = set.held ? frame.place(set.held, P, s) : set.eye; return { eye, target: length(sub(P, eye)) < 1 ? add(P, a.fwd) : P, up: set.held ? frame.up(eye, s) : set.up, fov: 58 }; }
  if (shot.cam === 'nose') return { eye: add(P, add(scale(a.fwd, 31), add(scale(up, 3.4), scale(a.right, 6)))), target: add(P, scale(a.fwd, -6)), up: unit(add(scale(sky, 0.6), scale(up, 0.4))), fov: 52 };
  return { eye: add(P, add(scale(a.right, 13.5), add(scale(a.fwd, -9), scale(up, 3.2)))), target: add(P, scale(a.fwd, 10)), up: unit(add(scale(sky, 0.35), scale(up, 0.65))), fov: 56 };
}

// The same eye turned so that what it looks at stands to the right in the picture, by a share of half its width: beside what is written.
export function aside({ eye, target, up, fov }, aspect, share = 0.3) {
  const way = sub(target, eye), right = unit(cross(unit(way), up)), k = Math.tan((fov * Math.PI) / 360) * aspect;
  return { eye, target: add(target, scale(right, -length(way) * k * share)), up, fov };
}

// The eye that sees the great wave come, while the flight still goes on (game-log.js, with all aboard): so far shoreward of the craft, aside and above it, m; what it
// looks at, so far out to sea, across the craft's line from the eye, and so much higher than the eye; of what the craft has climbed since, the share the eye stays under it, so that the water stands over the
// eye while the craft goes up before it; and s to go round to it. Chosen, by looking: straight behind the craft the platform's quarters stood in the way.
// And 44 m shoreward and 44 aside its look at the craft grazed their corner (3 m), and the wall stood in a third of the picture with the craft behind its edge: so further aside and higher,
// and looking across the wave's way by thirty-six degrees, which shows the crest by its length.
export const WAVE_EYE = { back: 34, aside: 56, over: 14, ahead: 110, across: 49, lift: 14, under: 0.3, turns: 2.4, rises: 3, risen: 0.5 };   // and from 3 s to half a second before the crest it comes up
/** That eye: P the craft, up there, shore the level way to the shore, all in the site's axes; climbed: m the craft has risen since the eye went there; rise: 0 to 1, how
    far the eye has come up to the craft again, which it does as the crest arrives, for else that would have it. */
export function waveEyeOf(P, up, shore, { climbed = 0, rise = 0 } = {}) {
  const level = unit(sub(shore, scale(up, dot(shore, up)))), side = cross(level, up), high = WAVE_EYE.over - WAVE_EYE.under * Math.max(0, climbed) * (1 - rise);
  return { eye: add(P, add(scale(level, WAVE_EYE.back), add(scale(side, WAVE_EYE.aside), scale(up, high)))), target: add(P, add(scale(level, -WAVE_EYE.ahead), add(scale(side, -WAVE_EYE.across), scale(up, high + WAVE_EYE.lift)))), up };
}

// The eye while the bells are turned to a stone: beyond the craft from it, a little aside and above, looking at the stone over the craft, so that one sees what the drive
// does to it; from behind the tail, where the chase stands, the stone would be behind the eye. So far beyond, aside and above, m; nearer than `from` m, and s to go there.
// (aside and above by enough that the stone stands clear of the tail's fins from a stop forty metres off it, which is where a stop is now)
export const STONE_EYE = { back: 30, aside: 16, over: 9, from: 500, turns: 1.6 };
/** That eye: P the craft, stone the stone's middle, up there, all in the site's axes. */
export function stoneEyeOf(P, stone, up) {
  const away = unit(sub(P, stone)), side = unit(cross(away, up)), over = cross(side, away);
  return { eye: add(P, add(scale(away, STONE_EYE.back), add(scale(side, STONE_EYE.aside), scale(over, STONE_EYE.over)))), target: stone, up: over };
}

// The eye on the way to a stand over a place on the hover (game-jobs.js, standOf): the chase's, lifted about the craft and drawn back, and looking at a point between
// the craft and the ring on the ground, where the craft would stand were the stick let go now. From behind the tail the craft itself covers that ring, which is what
// one flies there by, where it lies close before it; and the place it is flown to is wanted in the picture over the ring. Straight behind, so that forward is up the
// picture (from a side the ring was clearer of the hull, and W went aslant). lifts: rad; back: times as far from the craft; toward: of the level way to the ring, what the
// eye's aim moves by, most: m at the most; down: m lower; turns: s to go there.
export const STAND_EYE = { lifts: 0.4, back: 1.3, toward: 0.45, most: 70, down: 6, turns: 1.4 };
/** That eye: base the chase's { eye, target, up }; P the craft, up there, spot the ring's middle, all in the site's axes; u: 0 to 1, how far it has gone there. */
export function standEyeOf(base, P, up, spot, u = 1) {
  const back = sub(base.eye, P), axis = unit(cross(back, up)), a = STAND_EYE.lifts * u, k = 1 + (STAND_EYE.back - 1) * u;
  const eye = add(P, scale(add(scale(back, Math.cos(a)), scale(cross(axis, back), Math.sin(a))), k));
  const to = sub(spot, P), level = sub(to, scale(up, dot(to, up))), far = length(level), by = Math.min(STAND_EYE.most, STAND_EYE.toward * far) * u;
  return { ...base, eye, target: add(base.target, add(scale(far > 0 ? scale(level, 1 / far) : [0, 0, 0], by), scale(up, -STAND_EYE.down * u))) };
}
