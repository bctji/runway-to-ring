// game-jobs.js — the log's jobs, without a browser: web/data/jobs.json read and held to what the core can judge (orbit_job.h), each as the rows
// of numbers it is given; how a row's progress reads; what is said when it is over; and the best mark of each, kept in the browser. A job
// that asks for what there is not is an error as the page starts, not something to find in play. game-log.js flies them. MIT.

import LOG from '../data/jobs.json' with { type: 'json' };
import { RING, START } from './core.js';
import { RE, cross, dot, sub, unit } from './frames.js';
import { ACT, points } from './game-nerve.js';
import { People } from './game-people.js';
import { HOVER, going, headed } from './hover-hud.js';
import { SCENE } from './scenes-cards.js';

// orbit_job.h's: the kinds of asking in its order, each with the names of its numbers A to F; the ways a row counts; the readouts.
export const ASKS = {
  up: ['over'], pass: ['e', 'n', 'u', 'within', 'lean', 'fast'], gate: ['e', 'n', 'u', 'way', 'wide', 'high'], act: ['act', 'times', 'under', 'among'], bank: ['points'], chain: ['points'], mach: ['mach', 'under'], orbit: ['over'],
  dock: ['speed', 'off'], land: ['from', 'to', 'sink', 'off'], pad: ['pad', 'sink', 'off'], time: ['within'], load: ['most'], hand: [], unsaved: [], left: ['least'],
  below: ['over', 'secs'], hold: ['e', 'n', 'u', 'within', 'secs', 'fast'], lap: ['times', 'under'], crest: ['under'], aboard: ['many'], stones: ['clear'], inside: ['secs'],
};
export const WAYS = ['must', 'may', 'keep', 'kept'];
const RULES = new Set(['time', 'load', 'hand', 'unsaved', 'left', 'below', 'inside']);
export const ROWS = 12, FIELDS = 9;   // OC_JOB_ROWS, OC_JOB_FIELDS
export const STONES_MOST = 4;         // OC_STONES
export const JOB = { none: 0, on: 1, done: 2, lost: 3 };
export const JOB_OUT = ['now', 't', 'stage', 'mark', 'why', 'next', 'banked', 'saved', 'overT', 'settled'];
export const JOB_ROWS_OUT = Array.from({ length: ROWS }, (_, i) => [`stands${i}`, `got${i}`, `at${i}`]).flat();

// ---- the data, held to that ---------------------------------------------------------------------------------------

// Whether a line names a key of the keyboard: a letter or a sign standing by itself (W, =, −, 6), or Space, Enter and their like. A touch screen has none
// of them, and a line that does this wants another for it (thumb, hoverThumb), which names what the thumb does: the stick, and the buttons by their names.
export const namesKey = (line) => /(^|[\s(])([A-Z]|[0-9]|[=−\-,.\\\[\]'`])(?=$|[\s,:;)])|\b(Space|Enter|Backspace|Shift|Esc)\b/.test(line.replace(/\b(17C|Mach \d|\d+ (m|s|km|of)\b)/g, ''));

// One row of the core's for one asking; or an Error that says what is wrong with it.
export function rowOf(q, where) {
  const wrong = (why) => new Error(`jobs.json, ${where}: ${why}`);
  if (!Object.hasOwn(ASKS, q.ask)) throw wrong(`there is no asking for "${q.ask}"`);
  const way = WAYS.filter((w) => q[w] !== undefined);
  if (way.length !== 1) throw wrong(`one of ${WAYS.join(', ')}, and not ${way.length}`);
  if (RULES.has(q.ask) !== way[0].startsWith('ke')) throw wrong(`"${q.ask}" is ${RULES.has(q.ask) ? 'a rule: keep or kept' : 'a thing to do: must or may'}`);
  const numbers = ASKS[q.ask].map((name) => {
    if (name === 'act') { if (!(ACT[q.act] > 0)) throw wrong(`nerve has no act "${q.act}"`); return ACT[q.act]; }
    const v = q[name] ?? 0;
    if (typeof v !== 'number' || !Number.isFinite(v)) throw wrong(`${name} is no number`);
    return v;
  });
  if (q.tell && !['sink', 'off'].includes(q.tell)) throw wrong(`it cannot tell of its ${q.tell}`);
  if (q.at && !(q.at.length === 3 && q.at.every(Number.isFinite))) throw wrong('where its mark stands is three numbers');
  if (q.until !== undefined && !(way[0].startsWith('ke') && Number.isInteger(q.until) && q.until > 0)) throw wrong('until: the stage up to which a rule holds, 1 or later');
  if (q.once !== undefined && !(way[0] === 'may' && Number.isInteger(q.once) && q.once > 0)) throw wrong('once: the stage from which a thing one may counts, 1 or later');
  if (q.during && !((q.ask === 'hold' || q.ask === 'aboard' || q.ask === 'stones') && q.during.every((d) => d.length === 2 && d[0] > 0 && d[0] < (q.secs ?? q.many ?? STONES_MOST) && d[1]))) throw wrong('during: words for so many seconds of holding, so many aboard, or so many stones seen to');
  if (q.air !== undefined && !(q.ask === 'up' && way[0] === 'must' && typeof q.air === 'string' && q.air)) throw wrong('air: the line of a taking off once the wheels have left the ground');
  for (const [k, of] of [['thumb', 'line'], ['hoverThumb', 'hover'], ['closeThumb', 'closeLine']]) if (q[k] !== undefined && !(q[of] && typeof q[k] === 'string' && q[k] && !namesKey(q[k]))) throw wrong(`${k}: the ${of} for a touch screen, which has no keys to name`);
  if (q.hover !== undefined && !(way[0] === 'must' && typeof q.hover === 'string' && q.hover)) throw wrong('hover: the line to fly it by once the hover holds the craft');
  if (q.close !== undefined && !(q.hover && q.at && q.close > 0 && q.closeLine)) throw wrong('close: m from its place within which, flying at it or past it, it is too late to ask for the hover, with a line that says so (closeLine)');
  if (q.enough !== undefined && !(way[0] === 'must' && q.ask === 'crest' && q.enough > 0 && q.enoughLine && !namesKey(q.enoughLine))) throw wrong('enough: m over the deck from which the craft is high enough for the crest, with a line that says so and names no key (enoughLine)');
  const known = new Set(['ask', 'line', 'missed', 'words', 'mark', 'at', 'lost', 'tell', 'said', 'until', 'during', 'doing', 'hover', 'thumb', 'hoverThumb', 'air', 'close', 'closeLine', 'closeThumb', 'once', 'enough', 'enoughLine', ...WAYS, ...ASKS[q.ask]]);
  for (const k of Object.keys(q)) if (!known.has(k)) throw wrong(`"${q.ask}" has no "${k}"`);
  if (!q.words) throw wrong('no words for it');
  if (way[0] === 'must' && !q.line) throw wrong('no line to fly it by');
  if ((way[0] === 'keep' || (way[0] === 'must' && (q.ask === 'land' || q.ask === 'aboard' || q.ask === 'stones'))) && !q.lost) throw wrong('nothing to say when it is broken');
  return [Object.keys(ASKS).indexOf(q.ask) + 1, WAYS.indexOf(way[0]), typeof q.must === 'number' ? q.must : q.until ?? q.once ?? 0, ...numbers, ...Array(6 - numbers.length).fill(0)];
}

const KNOWN = new Set(['id', 'no', 'name', 'where', 'minutes', 'scene', 'ready', 'art', 'text', 'keys', 'touch', 'asks', 'count', 'left', 'after', 'done', 'gone', 'goneWith', 'wave', 'people', 'eye', 'ghost', 'dark', 'stones', 'view', 'nerve', 'firstLap']);
export function readLog(log) {
  const seen = new Set();
  return log.jobs.map((job) => {
    const where = job.id || job.name || 'a job with no name';
    for (const k of ['id', 'no', 'name', 'where', 'minutes', 'scene', 'text', 'keys', 'touch', 'asks']) if (job[k] === undefined) throw new Error(`jobs.json, ${where}: no ${k}`);
    if (seen.has(job.id)) throw new Error(`jobs.json: ${job.id} twice`);
    seen.add(job.id);
    if (!Object.hasOwn(SCENE, job.scene)) throw new Error(`jobs.json, ${where}: no start point called ${job.scene}`);
    if (job.text.length !== 2) throw new Error(`jobs.json, ${where}: the dispatcher says two sentences`);
    if (!job.keys.length || job.keys.some((k) => k.length !== 2 || k.some((w) => typeof w !== 'string' || !w))) throw new Error(`jobs.json, ${where}: its keys, each with what it does`);
    if (job.asks.length > ROWS) throw new Error(`jobs.json, ${where}: ${job.asks.length} askings, and there is room for ${ROWS}`);
    const rows = job.asks.map((q, i) => rowOf(q, `${where}, asking ${i + 1}`));
    if (!rows.some((r) => r[1] === 0)) throw new Error(`jobs.json, ${where}: nothing to do`);
    if (rows.filter((r) => r[1] === 1 || r[1] === 3).length !== 2) throw new Error(`jobs.json, ${where}: two things one may, for the marks`);
    for (const k of Object.keys(job)) if (!KNOWN.has(k)) throw new Error(`jobs.json, ${where}: a job has no "${k}"`);
    if (!(job.done && job.done.length === 3)) throw new Error(`jobs.json, ${where}: three last words, one for each mark`);
    if (job.count && job.count.length !== rows.filter((r) => r[1] === 0).length) throw new Error(`jobs.json, ${where}: ${job.count.length} words for the things to do, and not one for each`);
    if (job.left && !job.wave && !job.asks.some((q) => q.ask === 'time')) throw new Error(`jobs.json, ${where}: words for the time left, and no time to be left`);
    if (job.goneWith !== undefined && !(job.gone && typeof job.goneWith === 'string' && job.goneWith.includes('%') && job.asks.some((q) => q.ask === 'aboard'))) throw new Error(`jobs.json, ${where}: goneWith: the last words of a job lost with some aboard, % being how many, beside those for none (gone)`);
    if (job.wave !== undefined && !(job.scene === 'gulf' && job.wave >= 30 && job.wave <= 3600)) throw new Error(`jobs.json, ${where}: the great wave is the Gulf's, and takes from 30 s to an hour`);
    if (job.stones !== undefined) {
      const k = job.stones;
      if (!(Number.isInteger(k.many) && k.many >= 1 && k.many <= STONES_MOST && k.soon >= 60 && k.soon <= 1800 && k.apart >= 0 && k.apart <= 600 && Number.isInteger(k.seed) && k.seed >= 0)) throw new Error(`jobs.json, ${where}: its stones: so many, 1 to ${STONES_MOST}; the first at the port in 60 to 1800 s; each up to 600 s after the one before; and a seed`);
      if (!job.asks.some((q) => q.ask === 'stones' && q.must !== undefined)) throw new Error(`jobs.json, ${where}: stones, and nothing to do about them`);
    } else if (job.asks.some((q) => q.ask === 'stones')) throw new Error(`jobs.json, ${where}: it asks about stones, and none come`);
    if (job.view !== undefined && !['chase', 'cockpit'].includes(job.view)) throw new Error(`jobs.json, ${where}: its view is the chase or the cockpit`);
    if (job.eye && !(job.eye.length === 3 && job.eye.every(Number.isFinite))) throw new Error(`jobs.json, ${where}: the eye while people come aboard is a place`);
    if (job.ghost !== undefined && !(job.ghost === true && job.asks.some((q) => q.must !== undefined && q.ask === 'lap'))) throw new Error(`jobs.json, ${where}: a ghost is the best lap flown again, and wants a lap to be done`);
    if (job.nerve !== undefined && !(job.nerve === 'ring' && ['floor', 'approach', 'hover', 'deck'].includes(job.scene))) throw new Error(`jobs.json, ${where}: nerve: "ring" is for a job that begins in the Ring; elsewhere it counts without asking`);
    if (job.firstLap !== undefined && !(job.ghost && typeof job.firstLap === 'string' && job.firstLap)) throw new Error(`jobs.json, ${where}: firstLap: what the dispatcher says on a lap that has no ghost yet, in a job that keeps one`);
    if (job.dark !== undefined && !(job.dark === true && job.asks.some((q) => q.must !== undefined && q.ask === 'pad'))) throw new Error(`jobs.json, ${where}: dark is the deck's floods out, for a job that ends on a pad`);
    if (job.people && !(job.asks[job.people.ask]?.ask === 'hold' && job.people.many > 0 && job.people.at?.length === 3 && Number.isFinite(job.people.way) && job.people.kind)) throw new Error(`jobs.json, ${where}: its people: so many of a kind, at a place, facing a way, and the holding they come aboard in`);
    return { ...job, rows };
  });
}
export const JOBS = readLog(LOG);
export const RADIO = LOG.radio;   // what may be said in any of them (game-radio.js)
// How the points are earned, for a job that asks for some; '' for one that does not.
export const nerveOf = (job) => (job.nerve === 'ring' ? LOG.nerveRing : job.asks.some((q) => q.ask === 'bank' || q.ask === 'chain') ? LOG.nerve : '');   // and in the Ring, where nerve counts only when asked, what it is earned by there
// The number a job goes by on the screen: its place in the log as it is, 1 upward with no holes. Its "no" is the design's (THE_GAME.md, thirteen jobs), and
// a log that showed those read 1, 2, 3, 6, 7, 8, 9, 11, 12 to somebody who then wondered where the others had gone.
export const numberOf = (job) => JOBS.indexOf(job) + 1;
export const jobOf = (id) => JOBS.find((j) => j.id === id) || null;

// Begins one in the core, where the craft stands, with the great wave on its way if it has one, and its stones: true if the core took it.
export function beginJob(core, job) {
  if (job.wave && core.m._oc_wave(job.wave) !== 1) return false;
  if (job.stones && core.m._oc_stones(job.stones.many, job.stones.soon, job.stones.apart, job.stones.seed) !== 1) return false;
  const at = core.m._oc_job_rows() / 8;
  job.rows.forEach((r, i) => core.m.HEAPF64.set(r, at + i * FIELDS));
  const ok = core.m._oc_job(job.rows.length) === 1;
  core.read();
  return ok;
}

// A job's people, or null.
export const peopleOf = (job) => (job.people ? new People(job.people, job.asks[job.people.ask].secs) : null);

// ---- how it reads -------------------------------------------------------------------------------------------------

export const MARKS = ['', 'Done', 'Done well', 'Done beautifully'];
export const clock = (s) => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.floor(Math.max(0, s) % 60)).padStart(2, '0')}`;
// To the tenth, for what is flown against the clock: a lap, and one's own best beside it.
export const lapClock = (s) => { const tenths = Math.floor(Math.max(0, s) * 10 + 1e-6); return `${Math.floor(tenths / 600)}:${String(Math.floor(tenths / 10) % 60).padStart(2, '0')}.${tenths % 10}`; };
export const ROUND_KM = (2 * Math.PI * RING.floor) / 1000;   // once round the wheel's floor
// How far ahead of the ghost of one's best lap, or behind it (game-ghost.js): '' with none, or where it never came.
export const aheadWords = (by) => (by === null || by === undefined || !Number.isFinite(by) ? '' : Math.abs(by) < 0.05 ? 'level with your best' : `${Math.abs(by).toFixed(1)} s ${by > 0 ? 'ahead of' : 'behind'} your best`);

// What a row has come to, for the end's card: its measure where it has one worth a word. ret: the last landing's readouts, for a row that tells
// (q.tell) of its sink or of how far off the line it was.
export function gotWords(q, got, ret = null) {
  if (q.tell && ret && got !== 0) return q.tell === 'sink' ? `${ret.tdSink.toFixed(1)} m/s` : `${Math.abs(ret.tdOff).toFixed(1)} m off it`;
  switch (q.ask) {
    case 'mach': return got > 0.1 && got.toFixed(2) !== q.mach.toFixed(2) ? `Mach ${got.toFixed(2)}` : '';   // "Through Mach 1 ... Mach 1.00" told it twice, and the second stood by itself across the card
    case 'bank': case 'chain': return got > 0 ? points(got) : '';
    case 'dock': return got > 0 ? `${got.toFixed(2)} m/s` : '';
    case 'land': return got === 0 ? '' : got < 0 ? `${points(-got)} m short of it` : `${Math.round(got)} m down it`;
    case 'pad': return got > 0 ? `${got.toFixed(1)} m off` : '';
    case 'time': return clock(got);
    case 'load': return `${got.toFixed(1)} g`;
    case 'hold': return got > 0 ? `${got.toFixed(0)} s` : '';
    case 'aboard': return got > 0 ? `${Math.round(got)} of ${q.many}` : '';
    case 'crest': return got > 0 ? `${Math.round(got)} m over it` : '';
    case 'lap': return got > 0 && got < q.times - 1e-6 ? `${(got * ROUND_KM).toFixed(1)} km of it` : '';
    case 'stones': return got > 0 ? `${Math.round(got)}` : '';
    case 'left': return `${(got / 1000).toFixed(1)} t`;
    default: return '';
  }
}

// ---- to a stand over a place ---------------------------------------------------------------------------------------

// A job that has the craft stand somewhere on the hover (a deck, a ledge) says how to get there, one thing at a time, by what the hover's readouts say and
// the ring on the ground, which is where the craft would stand were the stick let go now. The hover stops where its stop ends, which at 200 m/s is a kilometre
// from where it was asked for and with the nose any way round (README, "The hover"); a newcomer was left there twice, and stopped playing. So once it holds, the
// page turns the nose to the place by the pedals, and keeps it there (noseHand), until the pilot's own foot is on them or the craft is nearly there: the place
// is ahead and in the picture, and forward is toward it. Flying there stays the pilot's.
// on: m, level, from the place's middle: the ring that near is on it; over: and a craft that near stands over it, which is a little more, for the craft stands a
// little off its ring and would else wait for ever at the edge of it; slow: m/s, and no faster; turned: degrees off the
// nose within which forward is toward it; eases: m, level: nearer than this the nose is left alone, for the bearing swings as one passes over;
// leads: s: the ring is called on it so long before it is, by how fast it goes, for a hand lets go that much after it is told to.
export const STAND = { on: 7, over: 9, slow: 3, turned: 30, eases: 120, leads: 1 };
// What is to be done next on the way to a stand over the place `at` (site frame, m), or null where the hover has not the craft in the air. H: the hover's
// readouts; P: the craft, site frame. is: 'stops' while it comes to a stand by itself; then 'over' (it stands over the place), 'blocked' (something solid has
// held it back), 'left' and 'right' (the place lies so far off the nose), 'on' (the ring is on it: let go), 'short' and 'past' (the ring is, along the
// nose), 'leftward' and 'rightward' (the ring wants to go there). far: m, level, to the place; off: degrees it lies right of the nose.
export function standOf(at, H, P, lat = START.lat) {
  const phase = Math.round(H.phase);
  if (!at || !(H.on > 0.5) || phase === HOVER.down || phase === HOVER.away || phase === HOVER.off) return null;
  if (phase < HOVER.hold) return { is: 'stops', far: Infinity, off: 0 };
  const up = unit([P[0], P[1], P[2] + RE]), nose = headed(H, up, lat), right = cross(nose, up), to = sub(at, P), ring = sub(at, [H.spotE, H.spotN, H.spotU]);
  const ahead = dot(to, nose), aside = dot(to, right), far = Math.hypot(ahead, aside), off = (Math.atan2(aside, ahead) * 180) / Math.PI, a = dot(ring, nose), b = dot(ring, right);
  // over it, and something solid has stopped it going down (a wall beside the place that its tail would touch): the way to the place's middle, which is where it can
  if (far < STAND.over && going(H) < STAND.slow && H.near > 0.5 && far > 1) return { is: Math.abs(ahead) >= Math.abs(aside) ? (ahead > 0 ? 'short' : 'past') : aside < 0 ? 'leftward' : 'rightward', far, off };
  const is = far < STAND.over && going(H) < STAND.slow ? 'over' : H.near > 0.5 ? 'blocked' : far > STAND.eases && Math.abs(off) > STAND.turned ? (off < 0 ? 'left' : 'right')
    : Math.hypot(a, b) < STAND.on || (Math.abs(b) < STAND.on && a > 0 && a < STAND.on + STAND.leads * H.forward) ? 'on' : Math.abs(a) >= Math.abs(b) ? (a > 0 ? 'short' : 'past') : b < 0 ? 'leftward' : 'rightward';
  return { is, far, off };
}
// How far a place is from the craft, m, and whether it lies behind its nose: s: the flight's readouts.
export function placeFrom(at, s, lat = START.lat) {
  const P = [s.siteE, s.siteN, s.siteU], to = sub(at, P);
  return { far: Math.hypot(...to), past: dot(to, headed({ heading: s.hdg }, unit([P[0], P[1], P[2] + RE]), lat)) < 0 };
}
// The pedals on the way there: the page's foot, which turns the nose to the place and keeps it on it, or the pilot's own, asked (-1 to 1, right positive), which
// has them from its first touch until the hover is asked for anew. m: its notes; m.own says whose they are. As fast as the hover turns (30 degrees a second),
// and no faster than it can stop turning from.
export function noseHand(stand, asked, m) {
  if (!stand || stand.is === 'stops') { m.own = false; return asked; }
  if (asked !== 0) m.own = true;
  if (m.own || stand.is === 'over' || !(stand.far > STAND.eases)) return asked;
  const off = stand.off, rate = Math.min(30, Math.sqrt(20 * Math.abs(off)));
  return Math.abs(off) < 0.6 ? 0 : (Math.sign(off) * rate) / 30;
}
// The line for each of those: with keys, and for a thumb, which is short enough to stand in one row of a phone held on its side with the time left after it. %: the place's name.
export const STAND_LINES = {
  stops: ['Hands off: it stops by itself, and turns to %', 'Hands off: it stops and turns to %'],
  turns: ['Hands off: it turns its nose to %', 'Hands off: it turns its nose to %'],
  left: ['% is to your left: Q turns the nose to it', '% is to your left: turn to it'],
  right: ['% is to your right: E turns the nose to it', '% is to your right: turn to it'],
  behind: ['% is behind you: Q or E turns the nose', '% is behind you: turn the nose round'],
  short: ['W to %: let go when the ring is on it', 'Stick forward until the ring is on %'],
  past: ['S: back, the ring is past %', 'Stick back: the ring is past %'],
  leftward: ['A: left, the ring is beside %', 'Stick left: the ring is beside %'],
  rightward: ['D: right, the ring is beside %', 'Stick right: the ring is beside %'],
  on: ['Hands off: it comes to a stand over %', 'Hands off: it stops over %'],
  blocked: ['Something stands in the way: = up, and over it', 'Something is in the way: THR up, over it'],
};
const standLine = (stand, own, mark, touch) => {
  const is = (stand.is === 'left' || stand.is === 'right') && !own ? 'turns' : (stand.is === 'left' || stand.is === 'right') && Math.abs(stand.off) > 120 ? 'behind' : stand.is, line = STAND_LINES[is][touch ? 1 : 0].replace('%', mark);
  return line[0].toUpperCase() + line.slice(1);
};

// The line to fly by now: what comes next, how many of its kind are left, and the time where it runs out; and with all of it done, that it is. people: the job's, as they run; coming: the platform's
// are, so long; eta: s until the great wave is there; hover: the hover holds the craft, or has set it down, and a thing to do that has a line for that has that one;
// stand: on the way to a stand over the place it is to go to (standOf), and own: with the pilot's own foot on the pedals (noseHand); far: m to that place, and past: it lies behind
// above: m the wheels are over the deck it left, for a crest that says how high is enough (enough);
// the nose, for a thing to do that says how near the hover may still be asked for (close: nearer, or past it and within CLOSE_BY, it is too late); air: the wheels have left the ground, for a taking
// off, whose line would else go on asking for it until the craft is as high as it asks; touch: a touch screen, which has the line that names no key.
const CLOSE_BY = 3000;   // m: farther off than this, one that has flown past is coming round again
export function lineOf(job, j, rows, { people = peopleOf(job), coming = 0, eta = 0, hover = false, stand = null, own = false, far = Infinity, past = false, above = 0, air = false, touch = false } = {}) {
  const next = Math.round(j.next);
  if (j.settled > 0) return `That is the job, in ${clock(j.t)}. Finish what you are at`;
  if (!(next > 0)) return '';
  const q = job.asks[next - 1], stage = job.asks.map((x, i) => [x, i]).filter(([x]) => x.must === q.must);
  const left = stage.filter(([, i]) => Math.round(rows[`stands${i}`]) === 0).length, limit = job.asks.find((x) => x.keep && x.ask === 'time' && !(x.until <= j.stage));
  const held = q.ask === 'hold' ? rows[`got${next - 1}`] : 0, way = stand && q.at && q.mark && q.hover && stand.is !== 'over' ? standLine(stand, own, q.mark, touch) : '';
  const words = [(held > 0 || coming > 0) && q.doing ? q.doing : way || (q.enough && above >= q.enough ? q.enoughLine : hover && q.hover ? (touch && q.hoverThumb) || q.hover : air && q.air ? q.air : q.close && !stand && (far < q.close || (past && far < CLOSE_BY)) ? (touch && q.closeThumb) || q.closeLine : (touch && q.thumb) || q.line)];
  if (stage.length > 1) words.push(`${stage.length - left} of ${stage.length}`);
  if (held > 0) words.push(people ? `${people.aboard(held)} of ${job.people.many} aboard` : `${Math.ceil(q.secs - held)} s more`);
  if (q.ask === 'stones' && job.stones) words.push(`${Math.round(rows[`got${next - 1}`])} of ${job.stones.many}`);
  if (q.ask === 'aboard' && (coming > 0 || rows[`got${next - 1}`] > 0)) words.push(`${Math.round(rows[`got${next - 1}`])} of ${q.many} aboard`);
  if (q.ask === 'lap') words.push(`${Math.max(0, (q.times - rows[`got${next - 1}`]) * ROUND_KM).toFixed(1)} km to go`);
  if (limit) words.push(`${clock(Math.max(0, limit.within - j.t))} left`);
  if (job.wave && eta > 0) words.push(`the wave in ${clock(eta)}`);
  return words.join(' · ');
}

// Down to a pad in the deck's hold (Night Shift): what to do with the hands now, said under the job's line, and above all when to let go of the stick. In the
// hold the stick held forward at its stop winds the speed up, at 1.5 m/s2, and let go the speed runs down, at 2 (deck.cpp, A_STICK, A_HOLD), to a stop: so the
// craft is always either stopping short of the pad, which is the time to hold the stick, or about to stop over it, which is the time to let go, or going past.
// How far it takes to stop is measured, not reckoned: from 94 m/s, as the job begins, 2,462 m, a ninth more than v2 / 4; from 116 m/s, 4,374 m, for the hold is
// slower to shed what a long push has wound up (stopsIn). d: the deck's readouts; pad: which, 0 to 2; touch: on a screen. And on the floor anywhere but on a
// pad, the line itself: that it is not one, how far the pad is, and how to be off again.
export const HOLD_BRAKES = 2, PAD_M = RING.deck.padRadius;
export const stopsIn = (v) => (v > 0 ? ((v * v) / (2 * HOLD_BRAKES)) * (1.11 + 0.018 * Math.max(0, v - 103)) : 0);
export function padWay(d, pad, { touch = false } = {}) {
  const to = d.sectorS - (pad - 1) * RING.deck.padSpacing, far = Math.hypot(to, d.c), v = -d.along * (Math.sign(to) || 1), short = far - stopsIn(v), name = `pad ${pad + 1}`;
  const fwd = touch ? 'the stick up' : 'W', back = touch ? 'the stick down' : 'S', down = touch ? 'THR down' : '−', up = touch ? 'THR up' : '=', m = (x) => (x >= 950 ? `${(x / 1000).toFixed(1)} km` : `${Math.round(x / 10) * 10} m`);
  if (d.onDeck > 0.5) return far > PAD_M ? { line: `Down, but ${m(far)} from ${name}: ${up} lifts off again`, hint: `${name} is the ring of lights ${to > 0 ? 'ahead' : 'behind'}: up, ${to > 0 ? fwd : back} to it, and ${down} over its cross` } : { line: null, hint: '' };
  const sink = d.height > 40 + 0.09 * far ? ` · ${down}: sink` : '';
  if (v > 3) {
    if (short > 1.5 * v + 30) return { line: null, hint: `Hold ${fwd}: as it goes it would stop ${m(short)} short of ${name}${sink}` };
    if (short > -v - 20) return { line: null, hint: `Let go now: it stops over ${name} by itself${sink}` };
    return { line: null, hint: `Let go: it will stop ${m(-short)} past ${name}, and ${back} brings it back${sink}` };
  }
  if (far > PAD_M) return { line: null, hint: `Stopped ${m(far)} ${to > 0 ? 'short of' : 'past'} ${name}: ${to > 0 ? fwd : back}, a little${sink}` };
  return { line: null, hint: `Over ${name}: hold ${down}, and it sets itself down` };
}

// What happened, in a sentence.
export function saidOf(job, j) {
  if (Math.round(j.now) === JOB.done) return `${MARKS[Math.round(j.mark)]}, in ${clock(j.t)}`;
  const why = Math.round(j.why);
  return why > 0 ? job.asks[why - 1].lost : 'The craft is lost. Nobody else is, and there is another one';
}

// ---- the best of each, kept ----------------------------------------------------------------------------------------

export const KEPT = 'runway-to-ring.log';
// { id: { mark, t, nerve } }: the best mark, and the best time and nerve there have been at any mark
export function loadLog(storage) {
  try {
    const kept = JSON.parse(storage().getItem(KEPT) || '{}');
    return Object.fromEntries(JOBS.filter(({ id }) => kept[id] && [1, 2, 3].includes(kept[id].mark) && kept[id].t >= 0 && kept[id].nerve >= 0).map(({ id }) => [id, { mark: kept[id].mark, t: Number(kept[id].t), nerve: Number(kept[id].nerve) }]));
  } catch { return {}; }
}
// Takes a job done in: what of it is new, { mark, t, nerve } each true or false; first: the first time.
export function keepDone(log, id, { mark, t, nerve }, storage) {
  const was = log[id], better = { first: !was, mark: !was || mark > was.mark, t: !was || t < was.t, nerve: !was || nerve > was.nerve };
  log[id] = { mark: Math.max(mark, was?.mark ?? 0), t: Math.min(t, was?.t ?? Infinity), nerve: Math.max(nerve, was?.nerve ?? 0) };
  try { storage().setItem(KEPT, JSON.stringify(log)); } catch { /* nothing to keep it in: it stands while the page is open */ }
  return better;
}
// The one to go on with: the first not done yet, or else the first that could be done better.
export const nextJob = (log) => JOBS.find((j) => !log[j.id]) || JOBS.find((j) => log[j.id].mark < 3) || JOBS[0];
