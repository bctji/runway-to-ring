// hover-hud.js — the hover on the page, without a browser (orbit_hover.h): its readouts' names, its words, and where the eye looks while it
// has the craft. hover-view.js has the switch, the lever and the mark on the ground. MIT.

import { START } from './core.js';
import { add, cross, length, scale, unit } from './frames.js';

// orbit_hover.h's readouts, in its order; what it is doing, OC_HOVER_*; and why it would not, OC_HOVER_NO_*
export const HOVER_OUT = [
  'on', 'phase', 'why', 'height', 'vertical', 'forward', 'right', 'off', 'spotE', 'spotN', 'spotU', 'spare', 'lasts', 'near', 'lever', 'waits', 'heading', 'bears',
];
export const HOVER = { off: 0, turn: 1, rear: 2, settle: 3, hold: 4, down: 5, away: 6 };
export const HOVER_NO = { none: 0, crew: 1, prop: 2, high: 3, ring: 4, wreck: 5, fast: 6 };

// Little over the weight for climbing, and to stop a sink: over some fifty tonnes. And the tank's last minutes, s.
export const HEAVY = 0.45, SOON_DRY = 60, NEARLY_DRY = 20;
export const MIDDLE = 0.5;   // of the lever: neither up nor down

// ---- the words ----------------------------------------------------------------------------------------------

export const REFUSED = {
  [HOVER_NO.crew]: 'No hover: a crew has the craft',
  [HOVER_NO.prop]: 'No hover: the tank is dry',
  [HOVER_NO.high]: 'No hover over 15 km; close to the Ring it holds over the deck',
  [HOVER_NO.ring]: 'At the Ring its deck has a hold of its own',
  [HOVER_NO.wreck]: 'No hover: the craft is wrecked, or held',
  [HOVER_NO.fast]: 'No hover faster than sound: throttle back first',
};

const m = (v) => (v < 9.95 ? v.toFixed(1) : v.toFixed(0));
const sign = (v) => { const t = v.toFixed(1); return t === '-0.0' ? '+0.0' : v < 0 ? t : `+${t}`; };
const lasts = (s) => (s < 100 ? `${s.toFixed(0)} s` : `${Math.floor(s / 60)} min ${String(Math.floor(s % 60)).padStart(2, '0')}`);
const over = (h) => (h.bears > 0.5 ? 'over the ground' : 'over the water');
export const going = (h) => Math.hypot(h.forward, h.right);

// What it says as it takes the craft.
export function hoverSays(h, onGround = false, touch = false) {
  if (onGround) return touch ? 'Hover: THR up, held, lifts it off, straight up' : 'Hover: =, held, lifts it off, straight up';
  return h.spare < HEAVY ? `Hover: it comes to a stand by itself. Heavy: ${(h.spare * 100).toFixed(0)} % over its weight, so go down gently` : 'Hover: it comes to a stand by itself';
}

// The status line and its hint, one thing at a time; null while it has not the craft.
export function hoverStatus(h, s, touch = false) {
  if (!(h.on > 0.5)) return null;
  const phase = Math.round(h.phase), away = touch ? 'HOVER: fly away' : '6: fly away';
  if (phase === HOVER.away) return { line: 'HOVER · FLYING AWAY', hint: 'hands off: it is yours as soon as the wing carries it' };
  if (phase === HOVER.down) {
    const off = touch ? 'THR up, held: lift off' : '=, held: lift off';
    return Math.round(h.waits) === 2 ? { line: 'HOVER · THE DRIVE SWINGS DOWN', hint: `and then · ${off}` } : { line: 'HOVER · ON ITS WHEELS', hint: h.waits > 0.5 ? 'lever to its middle, and then up: lift off' : off };
  }
  if (phase !== HOVER.hold) {
    const line = phase === HOVER.turn ? 'HOVER · LOSING SPEED' : phase === HOVER.rear ? 'HOVER · BRAKING' : 'HOVER · COMING TO A STAND';
    return { line: `${line} · ${m(going(h))} m/s`, hint: `hands off: it stops by itself · ${away}` };
  }
  if (h.lasts < SOON_DRY) return { line: `HOVER · ${lasts(h.lasts)} LEFT IN THE TANK`, hint: h.bears > 0.5 ? `${touch ? 'THR' : '-'}: down, and land · ${away}` : away };
  if (h.near > 0.5) return { line: 'HOVER · NO NEARER', hint: `it keeps off what is solid · ${over(h)} ${m(Math.max(0, h.height))} m` };
  const fast = going(h), line = fast > 0.5 ? `HOVER · ${m(fast)} m/s · ${m(Math.max(0, h.height))} m UP` : `HOVER · ${m(Math.max(0, h.height))} m UP`;
  if (h.waits > 0.5) return { line, hint: 'lever to its middle: from there it is height' };
  return { line, hint: touch ? `stick: over the ground · THR: up, down · ${away}` : `W A S D: over the ground · = −: up, down · Q E: turn · ${away}` };
}

// Its lines among the readouts. The tank's is in the short list too (hud.js): how long this can go on is what nothing else on the view tells.
export function hoverLines(h, narrow = false) {
  if (!(h.on > 0.5) || Math.round(h.phase) < HOVER.settle || Math.round(h.phase) === HOVER.away) return [];
  const up = m(Math.max(0, h.height));
  if (narrow) return [`HOVER ${up} m ${sign(h.vertical)}  ${lasts(h.lasts)}`];
  return [
    `HOVER   ${up} m ${over(h)}   ${sign(h.vertical)} m/s   ${sign(h.forward)} ahead   ${sign(h.right)} right`,
    `TANK    ${lasts(h.lasts)} of hover   ${(h.spare * 100).toFixed(0)}% over the weight`,
  ];
}

// What the page says as something about it changes, or '' for nothing. was, now: { on, phase, lasts, why }.
export function hoverChanges(was, now, h, s, touch = false) {
  if (was.on && !now.on) {
    if (now.why === HOVER_NO.prop) return 'The tank is dry: the drive is out';
    return now.why === HOVER_NO.none && was.phase === HOVER.away ? 'Flying: the stick is yours' : '';
  }
  if (!now.on) return '';
  for (const t of [NEARLY_DRY, SOON_DRY]) if (was.on && was.lasts >= t && now.lasts < t && now.phase !== HOVER.down) return t === SOON_DRY ? 'A minute of hover left in the tank' : `${t} seconds left in the tank: down, or away`;
  if (now.phase === HOVER.down && was.phase === HOVER.hold) return 'Down';
  if (now.phase === HOVER.hold && was.phase !== HOVER.hold && was.phase !== HOVER.down) return touch ? 'Holding. The stick moves it, THR is height' : 'Holding. The stick moves it, = and − are height';
  return '';
}

// ---- the eye ------------------------------------------------------------------------------------------------

// Its way over the ground and up, site axes, for the page's mark: through the air a craft that stands in a wind seems to go. forward and right are along the
// heading it keeps, from north where the craft is, which far from the start point is not the site's. up: there; lat: the start point's.
export const headed = (h, up, lat = START.lat) => {
  const la = lat * Math.PI / 180, a = h.heading * Math.PI / 180, east = unit(cross([0, Math.cos(la), Math.sin(la)], up));
  return add(scale(cross(up, east), Math.cos(a)), scale(east, Math.sin(a)));
};
export function overGround(h, up, lat = START.lat) {
  const nose = headed(h, up, lat);
  return add(add(scale(nose, h.forward), scale(cross(nose, up), h.right)), scale(up, h.vertical));
}

// The way the eye looks while the hover has the craft: the way it goes while it comes to a stand, however the craft stands up in it; and from then on the way it
// keeps its nose, for a craft that goes backward or aside is not to be looked at from there.
export function hoverWay(h, up, lat = START.lat) {
  const phase = Math.round(h.phase);
  if (phase < HOVER.hold && going(h) > 8) {
    const way = overGround(h, up, lat), rise = Math.max(-0.35, Math.min(0.35, h.vertical / going(h)));
    return unit(add(add(way, scale(up, -h.vertical)), scale(up, rise * going(h))));
  }
  return headed(h, up, lat);
}

// How far the eye is lifted, rad, and what it looks at let down, m, so that with the craft the spot under it is in the picture, and the horizon still: near the
// ground, where the spot is what one flies by; from 150 m up nothing under it is.
export const LIFTS = { most: 0.16, low: 60, high: 150, down: 5 };
export function hoverLifts(h) {
  if (!(h.on > 0.5) || Math.round(h.phase) < HOVER.settle || Math.round(h.phase) === HOVER.away) return 0;
  return LIFTS.most * Math.max(0, Math.min(1, (LIFTS.high - h.height) / (LIFTS.high - LIFTS.low)));
}
