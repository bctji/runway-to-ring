// autoland-hud.js — the autoland on the page, without a browser: orbit_autoland.h's readouts, numbers and names, held
// equal to it by a test, what AUTOLAND does from where the craft is, and its words: the refusals, the phases, the status
// line. autoland-math.js has the path and the eye, autoland-score.js the instrument's numbers and the score;
// autoland-view.js draws. MIT.

import { AUTO, SAS } from './core.js';
import { DECK_NO, WITHIN_M, padName } from './deck-hud.js';
import { fmtDistance } from './hud.js';
import { WORLD_CLEAR_M, worldText } from './ring-air.js';

export const AUTOLAND_OUT = [
  'phase', 'pad', 'toGo', 'time', 'gs', 'loc', 'speed', 'speedRef', 'height', 'sink', 'pull', 'propUsed', 'propNeed', 'refused', 'waved',
  'fdValid', 'fdAlong', 'fdAcross', 'fdVertical',
  'upAir', 'upDrive', 'upRcs', 'backAir', 'backDrive', 'backRcs', 'turnAir',                                        // who holds it up, and slows it, m/s2
  'solveN', 'solveAge', 'solveState', 'solveMoved', 'touchT', 'touchS', 'touchC', 'touchSink', 'touchSpread',      // the way down as last solved (autoland-way.js)
  'noHow', 'noBy',                                                                                                   // which rule of place or speed would refuse a call now, and by how much
];
export const AUTOLAND = { glide: 3, fix: 200, decide: 60, fixSpeed: 80, decideSpeed: 47.6, reserve: 1500 };
export const AL_PH = { none: 0, transfer: 1, depart: 2, capture: 3, final: 4, convert: 5, hover: 6, descend: 7, landed: 8, waveoff: 9, lift: 10, climb: 11, away: 12 };
export const AL_NO = { none: 0, roofed: 12, reserve: 13, built: 14 };   // 1 to 11 are the deck's (deck-hud.js, DECK_NO)
export const AL_WO = { none: 0, path: 1, line: 2, speed: 3, pad: 4 };
export const AL_HOW = { none: 0, past: 1, farOut: 2, aside: 3, high: 4, low: 5, fast: 6, slow: 7, fastOver: 8 };

// The path's instrument: a dot is this many metres above or below the path, and to a side of the pad's line, two dots its
// full scale (RING_AIR_SPEC.md, 5.1). A gate in the sky is a dot each way (autoland-math.js, GATE).
export const DOT = { gs: 5, loc: 10, full: 2 };

// The craft's height as a person reads it, everywhere on the page: from its wheels, which stand this far under its middle.
export const WHEELS_M = 3;
export const wheelsUp = (al) => Math.max(0, al.height - WHEELS_M);

const round = Math.round;
const LABELS = ['', 'TO THE HOLD POINT', 'OUT', 'CAPTURE', 'FINAL', 'CONVERT', 'HOVER', 'DOWN', 'LANDED', 'WAVE-OFF'];
export const phaseLabel = (phase) => LABELS[round(phase)] || '';
// The same for whoever has never flown: what the craft is doing, large, and where to.
const PLAIN = ['', ['TO THE HOLD POINT', 'off the hub'], ['OUT FROM THE HUB', 'into the wheel'], ['LINING UP', 'with the way in'], ['GLIDING IN', 'to'], ['SLOWING', 'for'], ['HOVERING', 'over'],
  ['SETTING DOWN', 'on'], ['LANDED', 'on'], ['WAVED OFF', 'a hover first, then']];
export function phaseWords(phase, pad) {
  const [what, where] = PLAIN[round(phase)] || ['', ''], named = [AL_PH.final, AL_PH.convert, AL_PH.hover, AL_PH.descend, AL_PH.landed, AL_PH.waveoff].includes(round(phase));
  return { what, where: named ? `${where} ${pad}` : where };
}
// The phases a watcher sees go by, in the order they are flown, for the instrument's row of them. A hover over the pad, a person's or after
// a wave-off, is the beginning of the way down; the autoland makes none.
export const STEPS = [AL_PH.capture, AL_PH.final, AL_PH.convert, AL_PH.descend, AL_PH.landed];
export const stepOf = (phase) => STEPS.indexOf(phase === AL_PH.hover ? AL_PH.descend : phase);

const DOING = ['', 'on its way to the hold point', 'on its way out into the wheel', 'coasting to the path, weightless', 'on the final approach', 'slowing for the pad',
  'hovering over the pad', 'descending', 'down', 'waved off, and going round to the pad from the hover'];

// What to change so that the autoland takes the craft, for one that turns with the Ring and was refused: the rule of place or speed that stands in the
// way now (OC_AL_HOW_*, live: it is another as the craft is flown), and by how much. One thing at a time; '' where the core names none.
const upTo = (v, step) => Math.max(step, Math.ceil(v / step) * step);
export function howText(al) {
  if (!al) return '';
  const by = al.noBy || 0;
  switch (round(al.noHow || 0)) {
    case AL_HOW.past: return 'It is taken on the way in to a pad, from 40 m to 4.4 km short of it against the spin, or over the deck: fly there';
    case AL_HOW.farOut: return `The way in begins 4.4 km short of the pad: ${fmtDistance(upTo(by, 100))} nearer, and ask again`;
    case AL_HOW.aside: return `Too far to a side of the way in: ${upTo(by, 10)} m nearer the pad's line, and ask again`;
    case AL_HOW.high: return `Too high over the way in: ${upTo(by, 10)} m lower, and ask again`;
    case AL_HOW.low: return `Too low for the way in: ${upTo(by, 10)} m higher, and ask again`;
    case AL_HOW.fast: return `Too fast for the way in: ${upTo(by, 5)} m/s slower, and ask again`;
    case AL_HOW.slow: return `Too slow for the way in: ${upTo(by, 5)} m/s faster toward the pad, and ask again`;
    case AL_HOW.fastOver: return `Too fast over the deck: ${upTo(by, 5)} m/s slower, and ask again`;
    default: return '';
  }
}

// Why the core refused the autoland (OC_AL_NO_*, and the deck's OC_DECK_NO_* for the same reasons), said to a person. s: the
// readouts, for the propellant there is; al: the autoland's own, for what it reckoned it would need.
export function refusedText(refused, { s = null, al = null, touch = false } = {}) {
  const let_go = touch ? 'DOCK' : 'P';
  switch (round(refused)) {
    case AL_NO.none: return '';
    case DECK_NO.docked: return `The autoland cannot start docked at the hub: let go of the port first (${let_go})`;
    case DECK_NO.crashed: return `The craft has crashed: ${touch ? 'RESTART' : 'Backspace'} starts again`;
    case DECK_NO.low: return 'The autoland starts in orbit: the bottom of this path is in the air';
    case DECK_NO.far: return 'The autoland starts within 50 km of the Ring: it is further off than that';
    case DECK_NO.fast: return 'The autoland starts from under 50 m/s past the Ring: the craft is passing it faster';
    case DECK_NO.landed: return `On the deck already. The approach is flown from outside: take off first (${touch ? 'TAKE OFF' : '7'})`;
    case DECK_NO.prop: return 'Too little propellant for a landing on the Ring';
    case DECK_NO.riding: return howText(al) || 'The craft turns with the Ring but is not over the deck: fly over it first, or out to the hold point';
    case DECK_NO.stop: return howText(al) || 'The craft is too far over, or going too fast, to be steadied over the deck from here: level it and slow it first';
    case DECK_NO.notDown: return 'That is for a craft on the deck, or hovering low over it';
    case DECK_NO.plan: return howText(al) || 'No way onto the glide path was found from here: from the hold point there is one';
    case AL_NO.roofed: return 'The autoland needs the open Ring: this one has a roof over the way in';
    case AL_NO.reserve: {
      const need = al && al.propNeed > 0 && s ? ` It has ${kg(s.prop)} and would use ${kg(al.propNeed)}.` : '';
      return `Too little propellant: the autoland would land with under ${kg(AUTOLAND.reserve)}, what it takes to lift off and fly home.${need}`;
    }
    case AL_NO.built: return 'The autoland is not built yet';
    default: return 'The autoland cannot start here';
  }
}
const kg = (v) => `${round(v).toLocaleString('en')} kg`;

export function wavedText(waved) {
  switch (round(waved)) {
    case AL_WO.path: return 'too far off the glide path, up or down';
    case AL_WO.line: return 'too far to one side of the pad\'s line';
    case AL_WO.speed: return 'too fast, or too slow, for the place';
    case AL_WO.pad: return 'called off';   // the core sees no other craft: this one is asked for (oc_autoland_waveoff)
    default: return '';
  }
}

// What AUTOLAND does from here, and what the page says: 'engage'; 'open', the Ring to be opened first and then engage; asked
// again while it flies, 'pad', the next pad, or on the final 'waveoff'; or nothing ('none'), saying why. The core judges the
// same things and refuses on its own as well.
// ra: the open Ring's readouts (ring-air.js); dock, deck: docking's and the deck's; touch: a phone's words, its buttons for keys.
export function autolandCommand(s, al, ra, dock, deck, touch = false) {
  const none = (no, extra = '') => ({ action: 'none', say: refusedText(no, { s, al, touch }) + extra });
  if (s.crashed > 0) return none(DECK_NO.crashed);
  if (dock && dock.docked > 0.5) return none(DECK_NO.docked);
  if (round(s.auto) === AUTO.autoland) {   // asked again: another pad while it is on its way, and on the approach the wave-off
    const phase = round(al.phase);
    if (phase >= AL_PH.transfer && phase <= AL_PH.capture) return { action: 'pad', say: '' };
    if (phase === AL_PH.final || phase === AL_PH.convert) return { action: 'waveoff', say: '' };
    return { action: 'none', say: `The autoland has it: ${DOING[phase] || 'on its way'}` };
  }
  if (deck && deck.onDeck > 0.5) return none(DECK_NO.landed);
  const within = s.ringRange < WITHIN_M;   // near enough to fly with the Ring: the craft's own orbit says little there (deck-hud.js)
  if (!within && s.peri < 150000) return none(DECK_NO.low);
  if (s.ringRange > 50000) return { action: 'none', say: `The Ring is ${fmtDistance(s.ringRange)} away: the autoland starts from within 50 km` };
  const passing = Math.hypot(s.vrelE, s.vrelN, s.vrelU);
  if (!within && passing > 50) return { action: 'none', say: `Passing the Ring at ${passing.toFixed(0)} m/s: the autoland starts from under 50 m/s` };
  if (!(ra && ra.open > 0.5)) {
    if (s.ringRange >= WORLD_CLEAR_M) return { action: 'open', say: '' };
    return { action: 'none', say: `${refusedText(AL_NO.roofed)}. ${worldText(true, false, s)}` };
  }
  return { action: 'engage', say: '' };
}

// What the page says once the autoland has been asked for: what it does first, or why the core refused it. opened: the
// Ring was opened for it just now.
export function engagedText(s, al, { opened = false, touch = false } = {}) {
  if (round(s.auto) !== AUTO.autoland) return refusedText(al.refused, { s, al, touch }) || 'The core did not take the autoland, and gave no reason';
  const pad = round(al.pad) >= 0 ? padName(round(al.pad)) : 'the deck', open = opened ? 'The Ring is open. ' : '';
  switch (round(al.phase)) {
    case AL_PH.transfer: return `${open}Autoland to ${pad}: first to the hold point, ${fmtDistance(s.portRange)} away`;
    case AL_PH.final: case AL_PH.convert: return `${open}Autoland to ${pad}: on the path from here`;
    case AL_PH.hover: case AL_PH.descend: return `${open}Autoland to ${pad}: from the hover`;
    default: return `${open}Autoland to ${pad}: out into the wheel, onto the glide path, and down it to a hover`;
  }
}

// What the page says of a change of pad: got is the pad the core flies to now, asked the one asked for.
export const padText = (asked, got) => (got === asked ? `Autoland to ${padName(got)}` : `It stays with ${padName(got)}: the push onto the path is too near to change it now`);

// A person's place on the approach, in the autoland's phases, for the instrument: the core gives a pilot no phase.
export function phaseOf(s, al) {
  if (!byHand(s, al)) return round(al.phase);
  if (aboutTheDeck(s, al)) return al.height < 17 && Math.abs(al.toGo) < 30 ? AL_PH.descend : AL_PH.hover;
  if (Math.abs(al.toGo) < 30 && Math.abs(al.speed) < 6) return al.height < 17 ? AL_PH.descend : AL_PH.hover;
  return al.height > AUTOLAND.decide || al.toGo > 800 ? AL_PH.final : AL_PH.convert;
}

// Whether the approach is what matters on the page now: the autoland flying it, or a person flying it on its cues, or the
// moments on the pad after. s, al, ra as above. The deck's own display and view give way to the autoland's while it is.
export function onApproach(s, al) {
  if (s.crashed > 0) return false;
  const auto = round(s.auto), phase = round(al.phase);
  if (auto === AUTO.autoland) return phase >= AL_PH.depart;
  return byHand(s, al);
}
// A person's approach. The core has the director's velocity for the deck's hold anywhere near the pads (fdValid), for a craft just
// lifted off one too, so that does not tell an approach. Coming in does: toward the pad, on the path or near it. And having come in it
// stays one, over the pad as well, until the craft is down or well away; since a hover over a pad looks the same however it was come
// to, the page keeps that beside the readouts (al.hand, by keepHand each frame).
const cued = (s, al) => round(s.auto) === AUTO.off && round(s.sas) === SAS.deck && al.fdValid > 0.5;
export const comingIn = (al) => al.toGo > 60 && al.toGo < 3900 && al.speed > 5 && Math.abs(al.gs) < 45 && Math.abs(al.loc) < 70;
export const byHand = (s, al) => cued(s, al) && (al.hand === undefined ? comingIn(al) || Math.abs(al.toGo) <= 60 : al.hand > 0);
export function keepHand(was, s, al, onDeck = false) {
  if (!cued(s, al) || onDeck) return 0;
  return comingIn(al) || (was > 0 && al.toGo > -150 && al.toGo < 4200 && Math.abs(al.gs) < 90 && Math.abs(al.loc) < 140) ? 1 : 0;
}
// A person flying about over the deck, and not down the path to it: near the pad, or no faster toward it than the path's last
// sixty metres are flown (the core's schedule, 14 m/s there). The keys are the hover's then, W the way the nose points, so the
// eye stands behind the nose (ring-fly.js) and the words are the hover's (deck-hud.js): a play-test found W going to the right
// of the screen and D toward whoever looked, under a line that said to fly the blue ring into the pink one. So it is for somebody
// who came down the path and for somebody who lifted off; the instrument stays with the first (byHand).
export const ABOUT = { m: 60, speed: 12 };
export const aboutTheDeck = (s, al) => cued(s, al) && !(al.toGo > ABOUT.m && al.speed > ABOUT.speed);

export const fmtTime = (t) => (t >= 0 && Number.isFinite(t) ? `${Math.floor(Math.max(0, round(t)) / 60)}:${String(Math.max(0, round(t)) % 60).padStart(2, '0')}` : '');

// The status line while the autoland flies, or a person flies its path; null leaves the others' lines. d: the deck's readouts.
export function autolandStatus(s, al, d, touch = false) {
  const take = touch ? 'CREW: take the controls' : 'Space: take the controls', again = touch ? 'AUTOLAND' : 'Shift-C';
  if (s.crashed > 0) return null;   // a crash is docking's to say: it keeps the record of what hit what
  const phase = round(al.phase), pad = padName(round(al.pad)), left = al.time > 0 ? ` · ${fmtTime(al.time)}` : '';
  if (aboutTheDeck(s, al)) return null;
  if (byHand(s, al)) {
    return { line: `HAND · ON THE APPROACH · ${pad} ${fmtDistance(Math.abs(al.toGo))}`, hint: touch ? 'Fly the blue ring into the pink one: the stick faster, across · THR up, down · CREW: the autoland' : 'Fly the blue ring into the pink one: W faster · A D across · = up · − down · Space: the autoland' };
  }
  if (round(s.auto) !== AUTO.autoland) return null;
  switch (phase) {
    case AL_PH.transfer: return { line: `AUTOLAND · ${fmtDistance(s.portRange)} to the hold point`, hint: `${take} · ${touch ? 'TIME +' : '.'}: faster` };
    case AL_PH.depart: return { line: `AUTOLAND · OUT INTO THE WHEEL · ${pad}`, hint: `${take} · ${again}: another pad` };
    case AL_PH.capture: return { line: `AUTOLAND · CAPTURE · ${pad} · the floor passing at ${Math.abs(d.along).toFixed(0)} m/s`, hint: `${take} · ${again}: another pad` };
    case AL_PH.final: return { line: `AUTOLAND · FINAL · ${pad} ${fmtDistance(al.toGo)}${left}`, hint: `${take} · ${again}: wave off` };
    case AL_PH.convert: return { line: `AUTOLAND · CONVERT · ${pad} ${fmtDistance(al.toGo)}${left}`, hint: `${take} · ${again}: wave off` };
    case AL_PH.hover: return { line: `AUTOLAND · HOVER over ${pad} · ${wheelsUp(al).toFixed(1)} m`, hint: take };
    case AL_PH.descend: return { line: `AUTOLAND · DOWN · ${pad} · ${wheelsUp(al).toFixed(1)} m · ${Math.abs(al.sink).toFixed(1)} m/s`, hint: take };
    case AL_PH.waveoff: return { line: `AUTOLAND · WAVE-OFF · ${wavedText(al.waved) || 'off the approach'}`, hint: `it stops high over the pad, and goes down from there · ${take}` };
    default: return { line: `AUTOLAND${phaseLabel(phase) ? ` · ${phaseLabel(phase)}` : ''}`, hint: take };
  }
}

// The HUD's one line of it: the instrument has the numbers. Until the instrument is up (on the way to the hold point), and
// on a phone, the same line.
export function autolandLines(s, al, narrow = false) {
  if (s.crashed > 0 || !(round(s.auto) === AUTO.autoland || byHand(s, al))) return [];
  const pad = padName(round(al.pad)), what = byHand(s, al) ? 'BY HAND' : phaseLabel(al.phase);
  if (round(al.phase) === AL_PH.transfer) return [narrow ? `AUTOLAND to hold ${fmtDistance(s.portRange)}` : `ALND ${what.padEnd(18)}${fmtDistance(s.portRange)}`];
  return [narrow ? `ALND ${what} ${pad}` : `ALND ${what.padEnd(10)}${pad}  ${fmtDistance(Math.abs(al.toGo))} to go   propellant used ${kg(al.propUsed)}`];
}
