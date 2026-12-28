import { t as translate20, fontStack } from './i18n/index.js';
import { words20 } from './i18n/canvas20.js';
// autoland-panel.js — the autoland's instrument: one panel of the page's glass, that answers what is holding the craft up at any moment
// of the way down. From left to right: the scale of the air, black space at its top and one bright atmosphere at the floor, the craft
// sliding down it; the way, the Ring from its side and to scale, the floor curving up, the air over it, and the rest of the way as the
// autoland has solved it, the ones it has given up fading behind; who holds the craft up, the wings, the drive and the small thrusters,
// from the fix to now; and the numbers that change, the speed, the weight, the air. A person flying it has the path to be on in place of
// the way, and in place of the shares the next gate and the craft's own outline at one scale: to keep the one inside the other is to be on
// the path. Over them the phase, the way to go and the time; under them the touch as it is foreseen, the sink, the height and the
// propellant. Once down: for the autoland, what it had foreseen against what came; for a person, how well it was flown. What it reads
// and where it stands are autoland-score.js's. MIT.

import { AL_PH, DOT, STEPS, fmtTime, phaseLabel, stepOf } from './autoland-hud.js';
import { DECIDE_OUT, FIX_OUT, GATE, arcOf, gateList, pathHeight, wheelView } from './autoland-math.js';
import { goText, readings, through } from './autoland-score.js';
import { SV, along, held, heldText, slowed, solvedTimes } from './autoland-way.js';
import { DECK } from './deck-hud.js';

const INK = '#eef3f8', DIM = '#bccad8', LINE = 'rgba(170, 200, 230, 0.16)';
// Each colour means one thing here: pink the path and what the guidance wants, blue what is measured, violet the weight, the pale
// green-blue the way the autoland has solved, green well, and amber only what is not. Who holds the craft up: the wings the air's own
// light, the drive its plume's blue, the small thrusters grey.
const CYAN = '#7cc7ff', PATH = '#ff7ad9', GREEN = '#6fe08a', AMBER = '#ffb35c', WEIGHT = '#bfa8ff', SOLVED = '#8ff5e6';
const HOLDS = { air: '#d3ecff', drive: '#3d7dff', rcs: '#8492a3' };
// The air as dense as it is, from black where there is none to the brightness of a morning where it is whole: sigma is its density over
// the floor's. The same on the scale and in the picture of the way.
const SKY = [[0, [3, 5, 10]], [0.05, [9, 20, 42]], [0.25, [24, 66, 124]], [0.5, [52, 122, 196]], [0.75, [116, 184, 238]], [1, [212, 238, 255]]];
export function airColour(sigma, alpha = 1) {
  let i = 0;
  while (i < SKY.length - 2 && SKY[i + 1][0] < sigma) i++;
  const [a, ca] = SKY[i], [b, cb] = SKY[i + 1], f = Math.min(1, Math.max(0, (sigma - a) / (b - a)));
  return `rgba(${ca.map((v, k) => Math.round(v + (cb[k] - v) * f)).join(', ')}, ${alpha})`;
}
const MONO = 'ui-monospace, "SF Mono", Menlo, Consolas, "Liberation Mono", monospace', SANS = 'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';
const GATES = gateList();

export const PANEL_CSS = `
#autoland-panel { position: absolute; display: none; pointer-events: none; border-radius: 9px; border: 1px solid var(--line, rgba(170, 200, 230, 0.26));
  background: linear-gradient(180deg, rgba(10, 16, 25, 0.78), rgba(5, 8, 13, 0.86)); backdrop-filter: blur(7px); -webkit-backdrop-filter: blur(7px);
  box-shadow: 0 6px 26px rgba(0, 0, 0, 0.35), inset 0 1px 0 rgba(200, 225, 255, 0.07); box-sizing: border-box; }
#autoland-panel canvas { position: absolute; inset: 0; width: 100%; height: 100%; }
body.walking #autoland-panel { display: none !important; }
`;

// ---- strokes and words -----------------------------------------------------------------------------------------------
function text(g, str, x, y, { size = 12, colour = INK, align = 'left', weight = 600, font = MONO, space = 0 } = {}) {
  g.font = `${weight} ${size}px ${font}`;
  if ('letterSpacing' in g) g.letterSpacing = `${space}px`;
  g.textAlign = align;
  g.textBaseline = 'alphabetic';
  g.fillStyle = colour;
  words20(g,'fillText',str, x, y);
  const w = words20(g,'measureText',str).width;
  if ('letterSpacing' in g) g.letterSpacing = '0px';
  return w;
}
const label = (g, str, x, y, o = {}) => text(g, str, x, y, { size: 10, colour: DIM, font: SANS, space: 0.7, ...o });
function poly(g, pts, close = false) {
  g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  if (close) g.closePath();
}
// A sentence in lines no wider than w: from y down, `by` px apart.
function lines(g, str, x, y, w, by, o) {
  const message=translate20(str);
  const out=[''];
  g.font=(o.weight??600)+' '+o.size+'px '+fontStack(o.font??MONO);
  g.textAlign=o.align??'left';g.textBaseline='alphabetic';g.fillStyle=o.colour??INK;
  for(const token of message.match(/[\u3400-\u9fff][。？！，、]?|[^\s\u3400-\u9fff]+|\s+/gu)||[]){
    const i=out.length-1;
    if(g.measureText(out[i]+token).width<=w||!out[i])out[i]+=token;
    else out.push(token.trimStart());
  }
  out.forEach((l,i)=>g.fillText(l.trim(),x,y+i*by,w));
}
function box(g, x, y, w, h, r = 4) { g.beginPath(); if (g.roundRect) g.roundRect(x, y, w, h, r); else g.rect(x, y, w, h); }

// ---- the gate ----------------------------------------------------------------------------------------------------------
// The craft from behind, in metres: x right, y up. Its wings span 18 m, two short of the gate.
const TAIL = [[-9, -0.55], [-2.6, 0.35], [-1.8, 1.6], [0, 2.1], [1.8, 1.6], [2.6, 0.35], [9, -0.55], [2.6, -1.25], [-2.6, -1.25]];
const FINS = [[[-2.9, 0.3], [-4.0, 5.0], [-3.5, 5.0], [-2.1, 1.0]], [[2.9, 0.3], [4.0, 5.0], [3.5, 5.0], [2.1, 1.0]]];

// cue: the velocity the director wants less the craft's own, m/s to the right and up.
function drawGate(g, r, R, cue) {
  const cx = r.x + r.w / 2, cy = r.y + r.h / 2, k = r.w / (4 * DOT.loc), d = { x: r.w / 4, y: r.h / 4 };   // px a metre, and a dot
  g.save();
  box(g, r.x, r.y, r.w, r.h, 5);
  g.fillStyle = 'rgba(124, 199, 255, 0.05)'; g.fill();
  g.strokeStyle = LINE; g.lineWidth = 1; g.stroke();
  g.clip();
  g.strokeStyle = LINE;
  poly(g, [[r.x, cy], [r.x + r.w, cy]]); g.stroke();
  poly(g, [[cx, r.y], [cx, r.y + r.h]]); g.stroke();
  g.strokeStyle = 'rgba(200, 220, 240, 0.3)'; g.lineWidth = 1;
  for (const j of [-1, 1]) { poly(g, [[cx + j * d.x, cy - 3], [cx + j * d.x, cy + 3]]); g.stroke(); poly(g, [[cx - 3, cy + j * d.y], [cx + 3, cy + j * d.y]]); g.stroke(); }
  // the gate, where the path is from the craft; held at the edge when it is further than that
  const lim = 1.55, gx = cx + Math.max(-lim, Math.min(lim, R.gate.x)) * d.x, gy = cy - Math.max(-lim, Math.min(lim, R.gate.y)) * d.y;
  const out = Math.abs(R.gate.x) > lim || Math.abs(R.gate.y) > lim, colour = R.gate.ok ? PATH : AMBER;
  g.strokeStyle = colour; g.lineWidth = 2;
  g.shadowColor = colour; g.shadowBlur = 5;
  if (out) g.setLineDash([4, 3]);
  g.strokeRect(gx - d.x, gy - d.y, 2 * d.x, 2 * d.y);
  g.setLineDash([]);
  g.shadowBlur = 0;
  g.fillStyle = R.gate.ok ? 'rgba(255, 122, 217, 0.07)' : 'rgba(255, 179, 92, 0.07)';
  g.fillRect(gx - d.x, gy - d.y, 2 * d.x, 2 * d.y);
  // the craft
  const at = ([x, y]) => [cx + x * k, cy - (y - 0.4) * k];
  g.fillStyle = 'rgba(238, 243, 248, 0.88)';
  poly(g, TAIL.map(at), true); g.fill();
  for (const f of FINS) { poly(g, f.map(at), true); g.fill(); }
  g.fillStyle = '#0a1019';
  for (const x of [-0.95, 0.95]) { g.beginPath(); g.arc(...at([x, 0.1]), 0.72 * k, 0, 7); g.fill(); }
  if (cue) {   // the way to push: a ring at the end of a line from the craft
    const m = Math.hypot(cue.right, cue.up), f = m > 0.05 ? (Math.min(1, m / 6) * r.h * 0.42) / m : 0, x = cx + cue.right * f, y = cy - cue.up * f;
    g.strokeStyle = PATH; g.lineWidth = 1.6;
    poly(g, [[cx, cy], [x, y]]); g.stroke();
    g.beginPath(); g.arc(x, y, 5, 0, 7); g.fillStyle = 'rgba(8, 12, 18, 0.8)'; g.fill(); g.stroke();
  }
  g.restore();
}

// Over the pad: the pad from above, the nose up the picture, the craft's middle the cross, the touchdown's circle the target.
function drawPlan(g, r, s, c, drift) {
  const cx = r.x + r.w / 2, cy = r.y + r.h / 2, k = r.h / 24;   // 24 m of deck top to bottom
  g.save();
  box(g, r.x, r.y, r.w, r.h, 5);
  g.fillStyle = 'rgba(124, 199, 255, 0.05)'; g.fill();
  g.strokeStyle = LINE; g.lineWidth = 1; g.stroke();
  g.clip();
  // the nose is against the spin and the right wing toward -axis: the pad's centre is c to the right and s ahead
  const px = cx + c * k, py = cy - s * k, on = Math.hypot(s, c) <= DECK.tolOff;
  g.strokeStyle = 'rgba(238, 243, 248, 0.4)'; g.lineWidth = 1.2;
  poly(g, [[px - 60, py], [px + 60, py]]); g.stroke();
  poly(g, [[px, py - 60], [px, py + 60]]); g.stroke();
  g.beginPath(); g.arc(px, py, 25 * k, 0, 7); g.stroke();
  g.strokeStyle = on ? GREEN : AMBER; g.lineWidth = 2;
  g.beginPath(); g.arc(px, py, DECK.tolOff * k, 0, 7); g.stroke();
  g.strokeStyle = INK; g.lineWidth = 2;
  poly(g, [[cx - 7, cy], [cx + 7, cy]]); g.stroke();
  poly(g, [[cx, cy - 7], [cx, cy + 7]]); g.stroke();
  if (Math.hypot(drift.right, drift.ahead) > 0.05) { g.strokeStyle = CYAN; g.lineWidth = 2; poly(g, [[cx, cy], [cx + drift.right * 14, cy - drift.ahead * 14]]); g.stroke(); }
  g.restore();
}

// ---- the scale of the air ------------------------------------------------------------------------------------------------------
// Space at its top and the floor at its foot, as high as the air is deep, as bright at each height as the air there is dense; and the craft
// sliding down it, with how much air there is where it is. air: { top, sigmaAt }; up: the craft's wheels over the floor, m; sigma: the
// density at the craft over the floor's; flag: whether there is room for that beside it.
function drawScale(g, r, { top, sigmaAt }, up, sigma, flag) {
  const y = (h) => r.y + r.h * (1 - Math.min(1, Math.max(0, h / top))), n = Math.ceil(r.h);
  g.save();
  box(g, r.x, r.y, r.w, r.h, 4); g.clip();
  for (let i = 0; i < n; i++) { g.fillStyle = airColour(sigmaAt(top * (1 - (i + 0.5) / n))); g.fillRect(r.x, r.y + (r.h * i) / n, r.w, r.h / n + 0.6); }
  if (flag) {
    g.strokeStyle = 'rgba(200, 220, 240, 0.35)'; g.lineWidth = 1;
    for (let h = top / 6; h < top - 1; h += top / 6) { const q = y(h), long = Math.round(h / (top / 6)) % 2 === 0; poly(g, [[r.x + r.w - (long ? 7 : 4), q], [r.x + r.w, q]]); g.stroke(); }
  }
  g.restore();
  g.strokeStyle = 'rgba(190, 215, 240, 0.4)'; g.lineWidth = 1; box(g, r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1, 4); g.stroke();
  const cy = y(up), x = r.x + r.w + 1.5;
  if (flag) {
    if (cy > r.y + 24) label(g, 'SPACE', x + 6, r.y + 8, { size: 8.5, space: 0.4 });
    if (cy < r.y + r.h - 22) label(g, '1 ATM', x + 6, r.y + r.h - 1, { size: 8.5, space: 0.4 });
    const str = sigma <= 0 ? '0' : sigma < 0.0095 ? sigma.toFixed(3) : sigma.toFixed(2), fy = Math.min(r.y + r.h - 8, Math.max(r.y + 8, cy));
    text(g, str, x + 6, fy + 5, { size: 14, colour: airColour(Math.max(0.62, sigma)) });
  }
  // the craft
  g.fillStyle = INK; g.strokeStyle = 'rgba(4, 8, 14, 0.9)'; g.lineWidth = 1;
  g.beginPath(); g.moveTo(x - 6, cy); g.lineTo(x + 3, cy - 5); g.lineTo(x + 3, cy + 5); g.closePath(); g.fill(); g.stroke();
  g.strokeStyle = 'rgba(4, 8, 14, 0.75)'; g.lineWidth = 3.4; poly(g, [[r.x + 1, cy], [x - 5, cy]]); g.stroke();
  g.strokeStyle = INK; g.lineWidth = 1.6; poly(g, [[r.x, cy], [x - 4, cy]]); g.stroke();
}

// ---- the way down ------------------------------------------------------------------------------------------------------------
// The Ring from its side, to scale: the floor curving up behind the craft, the air over it, the weight that grows as it slows; and for the
// autoland the way it has solved from here to the touch, the ones it has given up fading behind it, for a person the path and its gates.
// air: { top, sigmaAt }; hand: whether a person flies it; flown: how each gate was flown (0 ahead, 1 through, 2 outside); pitch: the
// nose's angle up from level with the floor, rad; ways: autoland-way.js's; t: the flight's clock.
function drawWay(g, r, al, R, { air, hand, flown, pitch, ways, t }) {
  const v = wheelView(R.left, al.height, r.w, r.h, { edge: r.h > 70 ? 13 : 9 }), at = (s, h) => { const p = v.at(s, h); return [r.x + p[0], r.y + p[1]]; };
  const line = (a, b, h, n) => arcOf(v, a, b, h, n).map(([x, y]) => [r.x + x, r.y + y]);
  g.save();
  box(g, r.x, r.y, r.w, r.h, 5);
  g.fillStyle = 'rgba(2, 4, 8, 0.72)'; g.fill();
  g.strokeStyle = LINE; g.lineWidth = 1; g.stroke();
  g.clip();
  const from = v.from, to = v.to, floor = line(from, to, 0);
  // the air, layer on layer: as many as there is room to tell apart
  const high = Math.min(air.top, (1.4 * r.h) / v.k), N = Math.max(3, Math.min(44, Math.round((v.k * high) / 2.2)));
  for (let i = 0; i < N; i++) {
    const h0 = (high * i) / N, h1 = (high * (i + 1)) / N + 0.4 / v.k, a = air.sigmaAt((h0 + h1) / 2);
    if (a < 0.004) continue;
    poly(g, [...line(from, to, h0, 30), ...line(from, to, h1, 30).reverse()], true);
    g.fillStyle = airColour(a, (0.3 + 0.6 * a).toFixed(3)); g.fill();
  }
  // what is outside the wheel, below its floor; the whole wheel is a ring of it
  const under = g.createLinearGradient(0, r.y + r.h * 0.2, 0, r.y + r.h);
  under.addColorStop(0, 'rgb(38, 47, 58)'); under.addColorStop(1, 'rgb(22, 28, 36)');
  g.fillStyle = v.whole ? 'rgba(120, 142, 166, 0.55)' : under;
  poly(g, [...floor, ...line(from, to, v.whole ? -5 / v.k : -90 / v.k).reverse()], true); g.fill();
  g.strokeStyle = 'rgba(226, 238, 250, 0.85)'; g.lineWidth = 1.4;
  poly(g, floor); g.stroke();
  // the pad
  g.strokeStyle = GREEN; g.lineWidth = Math.max(2.5, 2.2 * v.k);
  poly(g, line(-Math.max(25, 5 / v.k), Math.max(25, 5 / v.k), 0, 6)); g.stroke();
  // the path, a person's: what is flown of it dim
  const s = Math.max(0, Math.min(al.toGo, FIX_OUT)), way = ways && ways.way;
  if (hand) {
    g.strokeStyle = 'rgba(255, 122, 217, 0.30)'; g.lineWidth = 1.2;
    if (s < FIX_OUT - 5) { poly(g, line(s, FIX_OUT, null)); g.stroke(); }
    g.strokeStyle = PATH; g.lineWidth = 1.6;
    if (s > 2) { poly(g, line(0, s, null)); g.stroke(); }
  }
  if (hand) GATES.forEach((q, i) => {
    const [x, y] = at(q.s, q.h), [x1, y1] = at(q.s, q.h + 10), n = Math.hypot(x1 - x, y1 - y) || 1, half = Math.max(q.kind === 'gate' ? 3 : 5, (GATE.h / 2) * v.k);
    g.strokeStyle = flown[i] === 1 ? 'rgba(111, 224, 138, 0.9)' : flown[i] === 2 ? AMBER : q.kind === 'gate' ? 'rgba(255, 122, 217, 0.75)' : INK;
    g.lineWidth = q.kind === 'gate' ? 1 : 1.4;
    poly(g, [[x - ((x1 - x) / n) * half, y - ((y1 - y) / n) * half], [x + ((x1 - x) / n) * half, y + ((y1 - y) / n) * half]]); g.stroke();
  });
  // the ways solved: given up, fading; and the one flown now, bright, brighter for a moment when it is new
  if (way) {
    const draw = (w, n = 44) => poly(g, along(w, t, n).map((p) => at(p.s, p.h)));
    for (const old of ways.ghosts(t)) { g.strokeStyle = SOLVED; g.globalAlpha = 0.34 * old.share; g.lineWidth = 1; draw(old.way, 24); g.stroke(); }
    const fresh = Math.max(0, 1 - (t - way.taken) / 0.35), end = way.rows[way.rows.length - 1], [ex, ey] = at(end.s, 0);
    g.globalAlpha = 1; g.strokeStyle = SOLVED; g.lineWidth = 2 + 0.9 * fresh; g.shadowColor = SOLVED; g.shadowBlur = 3 + 6 * fresh;
    draw(way); g.stroke();
    g.shadowBlur = 0;
    g.lineWidth = 1.5; poly(g, [[ex, ey - 9], [ex, ey]]); g.stroke();                        // where it comes down
    g.fillStyle = SOLVED; poly(g, [[ex, ey - 1], [ex - 3.2, ey - 7], [ex + 3.2, ey - 7]], true); g.fill();
  }
  // the craft, where it is and as it is pitched, and its weight
  const [cx, cy] = at(al.toGo, al.height), [ux, uy] = at(al.toGo, al.height + 10), un = Math.hypot(ux - cx, uy - cy) || 1, up = [(ux - cx) / un, (uy - cy) / un], fore = [-up[1], up[0]];
  const len = R.pull.value * 26;
  if (len > 2) {
    const tip = [cx - up[0] * (len + 5), cy - up[1] * (len + 5)];
    g.strokeStyle = WEIGHT; g.fillStyle = WEIGHT; g.lineWidth = 2;
    poly(g, [[cx, cy], [cx - up[0] * len, cy - up[1] * len]]); g.stroke();
    poly(g, [tip, [cx - up[0] * (len - 2) + fore[0] * 3.6, cy - up[1] * (len - 2) + fore[1] * 3.6], [cx - up[0] * (len - 2) - fore[0] * 3.6, cy - up[1] * (len - 2) - fore[1] * 3.6]], true); g.fill();
  }
  const size = Math.max(9, 18 * v.k), cp = Math.cos(pitch), sp = Math.sin(pitch);
  const craft = (a, b) => { const f = a * cp - b * sp, q = a * sp + b * cp; return [cx + (fore[0] * f + up[0] * q) * size, cy + (fore[1] * f + up[1] * q) * size]; };
  g.fillStyle = INK; g.strokeStyle = 'rgba(4, 8, 14, 0.9)'; g.lineWidth = 1.2;
  poly(g, [craft(1, 0.02), craft(0.35, 0.15), craft(-0.45, 0.16), craft(-0.85, 0.42), craft(-0.98, 0.42), craft(-0.9, 0.0), craft(-0.9, -0.1), craft(0.5, -0.11)], true);
  g.fill(); g.stroke();
  // where the air begins, while that is in the picture; the decision point by name; and the scale, which changes on the way in: a length
  // of floor in round metres
  if (air.top * v.k > 15 && !v.whole) {
    g.strokeStyle = 'rgba(150, 210, 255, 0.4)'; g.lineWidth = 1; g.setLineDash([3, 3]);
    poly(g, line(from, to, air.top)); g.stroke(); g.setLineDash([]);
  }
  if (hand && s > DECIDE_OUT + 60 && s < 2600) { const [x, y] = at(DECIDE_OUT, pathHeight(DECIDE_OUT)); label(g, 'DECIDE', x + 5, y - 9, { size: 8.5, colour: 'rgba(226, 236, 246, 0.85)' }); }
  if (!v.whole) {
    const m = [10, 20, 50, 100, 200, 500, 1000, 2000].filter((q) => q * v.k < r.w * 0.22).pop() || 10, x1 = r.x + r.w - 8, x0 = x1 - m * v.k, y = r.y + 8;
    g.strokeStyle = 'rgba(226, 236, 246, 0.7)'; g.lineWidth = 1;
    poly(g, [[x0, y - 3], [x0, y], [x1, y], [x1, y - 3]]); g.stroke();
    label(g, m < 1000 ? `${m} m` : `${m / 1000} km`, x0 - 5, y + 2, { size: 9, font: MONO, space: 0, weight: 500, align: 'right' });
  } else label(g, 'THE WHEEL,', r.x + 9, r.y + 16, { size: 8.5 }) && label(g, 'FROM ITS SIDE', r.x + 9, r.y + 28, { size: 8.5 });
  if (v.whole) { const [hx, hy] = at(0, 5000); g.strokeStyle = 'rgba(200, 220, 240, 0.5)'; g.lineWidth = 1; g.beginPath(); g.arc(hx, hy, 2.2, 0, 7); g.stroke(); }   // the hub
  g.restore();
}

// ---- who holds it up ------------------------------------------------------------------------------------------------------------
// The shares of what holds the craft up, by the clock from the fix to the touch: the drive's from the foot, the small thrusters' over it, the
// wings' from the top, so that the wings come down into the picture as they take the craft and go up out of it again. What is to come is
// blank. at: autoland-way.js's HeldBy's; X: a moment's place across the box.
const held1 = (p) => ({ t: p.t, air: p.air, drive: p.drive, rcs: p.rcs });
function drawBands(g, r, pts, X) {
  const Y = (f) => r.y + r.h * (1 - f);
  const band = (lo, hi, colour) => { if (pts.length < 2) return; g.fillStyle = colour; poly(g, [...pts.map((p) => [X(p.t), Y(lo(p))]), ...pts.map((p) => [X(p.t), Y(hi(p))]).reverse()], true); g.fill(); };
  band(() => 0, (p) => p.drive, HOLDS.drive);
  band((p) => p.drive, (p) => p.drive + p.rcs, HOLDS.rcs);
  band((p) => p.drive + p.rcs, () => 1, HOLDS.air);
  g.strokeStyle = 'rgba(200, 220, 240, 0.14)'; g.lineWidth = 1;
  for (const f of [0.25, 0.5, 0.75]) { poly(g, [[r.x, Y(f)], [r.x + r.w, Y(f)]]); g.stroke(); }
}
function heldBox(g, r) {
  box(g, r.x, r.y, r.w, r.h, 5);
  g.fillStyle = 'rgba(124, 199, 255, 0.05)'; g.fill();
  g.strokeStyle = LINE; g.lineWidth = 1; g.stroke();
}
// now: held()'s; t: the flight's clock; end: when it is to touch; felt: what is felt aboard, for as long as there is no way down yet to tell of.
function drawHeld(g, r, at, now, t, end, felt) {
  const t0 = at.length ? at[0].t : t, X = (q) => r.x + r.w * Math.min(1, Math.max(0, (q - t0) / Math.max(end - t0, 1))), Y = (f) => r.y + r.h * (1 - f), x = X(t);
  g.save();
  heldBox(g, r);
  g.clip();
  if (!at.length) { label(g, felt, r.x + r.w / 2, r.y + r.h / 2 + 4, { size: 10, font: MONO, space: 0, weight: 500, align: 'center' }); g.restore(); return; }
  drawBands(g, r, now ? [...at.map(held1), { t, ...now }] : at, X);
  if (now) {
    g.strokeStyle = INK; g.lineWidth = 1.5; poly(g, [[x, r.y], [x, r.y + r.h]]); g.stroke();
    // the names and the shares, on the side with room, each by its own band; close together, moved apart; over the bands, on a plate of
    // their own, or white would stand on what the wings had a moment ago
    const right = x < r.x + r.w * 0.5, tx = right ? x + 6 : x - 6, align = right ? 'left' : 'right', rows = [];
    if (now.air > 0.04) rows.push([Y(1 - now.air / 2), 'WINGS', now.air, HOLDS.air]);
    if (now.drive > 0.04) rows.push([Y(now.drive / 2), 'DRIVE', now.drive, '#8db4ff']);
    rows.forEach((q) => { q[0] = Math.min(r.y + r.h - 4, Math.max(r.y + 11, q[0] + 4)); });
    if (rows.length === 2 && rows[1][0] - rows[0][0] < 12) { const mid = (rows[0][0] + rows[1][0]) / 2; rows[0][0] = Math.max(r.y + 11, mid - 6); rows[1][0] = rows[0][0] + 12; }
    for (const [y, name, f, colour] of rows) {
      const pc = `${Math.round(f * 100)}`;
      if (right) { const w = text(g, pc, tx, y, { size: 11, colour }); label(g, name, tx + w + 4, y, { size: 8.5, colour, space: 0.4 }); continue; }
      const wide = 40 + 7 * pc.length;
      g.fillStyle = 'rgba(6, 11, 18, 0.74)'; box(g, x - 3 - wide, y - 10, wide, 13, 3); g.fill();
      const w = label(g, name, tx, y, { size: 8.5, colour, align, space: 0.4 }); text(g, pc, tx - w - 4, y, { size: 11, colour, align });
    }
  }
  g.restore();
}
// The same in one bar, for a line: what holds it up, or slows it.
function drawShares(g, x, y, w, name, of) {
  const bx = x + 60, bw = w - 60;
  label(g, name, x, y, { size: 8.5, space: 0.4 });
  g.save(); box(g, bx, y - 6.5, bw, 6, 2); g.clip();
  g.fillStyle = 'rgba(170, 200, 230, 0.16)'; g.fillRect(bx, y - 6.5, bw, 6);
  if (of) { let at = bx; for (const [k, colour] of [['drive', HOLDS.drive], ['rcs', HOLDS.rcs], ['air', HOLDS.air]]) { g.fillStyle = colour; g.fillRect(at, y - 6.5, bw * of[k], 6); at += bw * of[k]; } }
  g.restore();
}

// ---- the numbers -----------------------------------------------------------------------------------------------------------
// The size a figure of so many characters is drawn at so as to take no more than `room` px: its own, or as much smaller as it must be, and never under
// 10 px. The page's mono is six tenths of its size wide.
export const fitSize = (size, chars, room) => Math.max(10, Math.min(size, room / (0.6 * Math.max(1, chars))));
function drawNumber(g, r, name, value, unit, share, { ref = null, colour = CYAN, ok = true, dim = false, under = '', ticks = 0, big = 16 } = {}) {
  const y = r.y + r.h - 7;
  const lw = label(g, name, r.x, y - 9);
  const uw = text(g, unit, r.x + r.w, y - 8, { size: 10.5, colour: DIM, align: 'right', weight: 500 });
  // in a narrow place (a phone on its side: a third of 290 px) the figure is as large as the room between its name and its unit, and no larger:
  // at its full size it ran into the name, "SPEED70.9"
  text(g, value, r.x + r.w - uw - 5, y - 8, { size: fitSize(big, value.length, r.w - lw - uw - 11), colour: !ok ? AMBER : dim ? DIM : INK, align: 'right' });
  if (under) label(g, under, r.x + 32, y - 9, { size: 9.5, font: MONO, space: 0, weight: 500 });
  g.fillStyle = 'rgba(170, 200, 230, 0.16)'; box(g, r.x, y - 2, r.w, 4, 2); g.fill();
  if (share > 0.004) { g.fillStyle = ok ? colour : AMBER; box(g, r.x, y - 2, Math.max(3, r.w * share), 4, 2); g.fill(); }
  g.fillStyle = 'rgba(5, 8, 13, 0.85)';
  for (let k = 1; k < ticks; k++) g.fillRect(r.x + (r.w * k) / ticks - 0.5, y - 2, 1, 4);
  if (ref !== null) {   // the schedule's mark, under the bar and pointing at it: over it, it would stand among the figures
    const x = r.x + r.w * ref;
    g.fillStyle = PATH;
    poly(g, [[x, y + 2.5], [x - 4, y + 8], [x + 4, y + 8]], true); g.fill();
    g.fillRect(x - 0.75, y - 3, 1.5, 6);
  }
}

// ---- the head and the foot ------------------------------------------------------------------------------------------------
// What the craft is doing, large and in plain words, and where to; how far and how long; and under that the phases by the names
// a pilot has for them, a line each that fills as it is flown. tight: a phone's.
function drawHead(g, w, R, al, { hand, flash, warp, tight = false, names = true }) {
  const who = hand ? 'BY HAND' : 'AUTOLAND', big = tight ? 14 : 15.5, base = tight ? 20 : 22;
  let x = 14 + (tight && !hand ? 0 : label(g, who, 14, base - 1, { colour: hand ? CYAN : DIM }) + 9);
  const waved = R.phase === AL_PH.waveoff, right = w - 14;
  const pw = text(g, R.what, x, base, { size: big, colour: waved ? AMBER : INK, space: 0.5, font: SANS, weight: 700 });
  if (flash > 0) { g.globalAlpha = flash; g.strokeStyle = waved ? AMBER : GREEN; g.lineWidth = 1.4; box(g, x - 5, base - big + 1, pw + 9, big + 4, 4); g.stroke(); g.globalAlpha = 1; }
  x += pw + 9;
  let rx = right;
  if (R.time) rx -= text(g, R.time, rx, base, { size: big, align: 'right' }) + 12;
  if (R.toGo) rx -= text(g, R.toGo, rx, base, { size: big, align: 'right', colour: CYAN }) + 12;
  if (warp) rx -= label(g, warp, rx, base - 1, { align: 'right', colour: AMBER }) + 10;
  g.font = `600 11px ${SANS}`;
  if (words20(g,'measureText',R.where).width < rx - x) text(g, R.where, x, base, { size: 11.5, font: SANS, weight: 500, colour: DIM });
  const gap = 4, n = STEPS.length, sw = (w - 28 - gap * (n - 1)) / n, now = stepOf(R.phase), y = tight ? 27 : 31;
  STEPS.forEach((p, i) => {
    const sx = 14 + i * (sw + gap);
    g.fillStyle = 'rgba(170, 200, 230, 0.18)'; box(g, sx, y, sw, 2.5, 1.2); g.fill();
    const f = now < 0 ? 0 : i < now ? 1 : i === now ? through(R.phase, al) : 0;
    if (f > 0) { g.fillStyle = i === now ? CYAN : 'rgba(124, 199, 255, 0.5)'; box(g, sx, y, Math.max(2.5, sw * f), 2.5, 1.2); g.fill(); }
    if (names) label(g, phaseLabel(p), sx, y + (tight ? 11.5 : 13), { size: tight ? 7.5 : 8.5, space: 0.6, colour: i === now ? CYAN : i < now ? 'rgba(188, 202, 216, 0.75)' : 'rgba(188, 202, 216, 0.45)' });
  });
}

const kg = (v) => Math.round(v).toLocaleString('en'), metres = (h) => `${h < 100 ? h.toFixed(1) : h.toFixed(0)} m`;
// Which way a wind blows, by the craft's own nose, up the panel.
function drawAim(g, x, y, way) {
  const at = (f, r) => [x + f * Math.sin(way) + r * Math.cos(way), y - f * Math.cos(way) + r * Math.sin(way)];
  g.strokeStyle = CYAN; g.fillStyle = CYAN; g.lineWidth = 1.5;
  poly(g, [at(-5.5, 0), at(2, 0)]); g.stroke();
  poly(g, [at(6, 0), at(0.5, 3.2), at(0.5, -3.2)], true); g.fill();
}
function drawFoot(g, w, y, R) {
  let x = 14;
  const put = (name, value) => { x += label(g, name, x, y, { size: 9.5 }) + 5; x += text(g, value, x, y, { size: 11, weight: 500 }) + 14; };
  put('HEIGHT', metres(R.height));
  put('SINK', `${Math.abs(R.sink).toFixed(1)} m/s`);
  if (R.wind) { const at = x; put('WIND', `  ${R.wind.text}`); drawAim(g, at + 40, y - 4, R.wind.way); }
  const left = R.prop.left > 0 ? `${kg(R.prop.used)} kg used, ${kg(R.prop.left)} left once down` : `${kg(R.prop.used)} kg used: not enough to get down`;
  const vw = text(g, left, w - 14, y, { size: 11, align: 'right', weight: 500, colour: R.prop.ok ? INK : AMBER });
  label(g, 'PROPELLANT', w - 14 - vw - 6, y, { size: 9.5, align: 'right' });
}

// ---- once down -----------------------------------------------------------------------------------------------------------------
// The autoland's: who held the craft up all the way, and what was foreseen at the start of the way beside what came. res: Foretold's.
function drawLanding(g, w, h, res, kind) {
  const wide = kind === 'wide', tall = kind === 'tall', { first, came, at } = res;
  label(g, 'THE AUTOLAND\'S LANDING', 14, 22, { colour: DIM });
  const tw = wide ? 268 : 0, r = { x: 14, y: 32, w: w - 28 - (wide ? tw + 22 : 0), h: h - (wide ? 32 + 58 : tall ? 32 + 80 : 32 + 40) };
  const t0 = at.length ? at[0].t : first.t, X = (q) => r.x + r.w * Math.min(1, Math.max(0, (q - t0) / Math.max(res.end - t0, 1)));
  g.save();
  heldBox(g, r);
  g.clip();
  drawBands(g, r, at.map(held1), X);
  // each by its name, where it has the most of the craft
  for (const [name, of, colour, up] of [['WINGS', 'air', '#0b1a2c', true], ['DRIVE', 'drive', '#ffffff', false]]) {
    const had = at.filter((p) => p[of] > 0.7);
    if (had.length * 0.25 < 5) continue;
    const mid = had[had.length >> 1], x = X(mid.t);
    label(g, name, x, r.y + r.h * (up ? mid.air / 2 : 1 - mid.drive / 2) + 4, { size: wide ? 11 : 9.5, colour, align: 'center', space: 1 });
  }
  g.restore();
  if (wide) {
    label(g, first.s > FIX_OUT - 200 ? 'THE FIX' : fmtDistance(first.s).toUpperCase(), r.x, r.y + r.h + 13, { size: 8.5, space: 0.4 });
    label(g, 'THE TOUCH', r.x + r.w, r.y + r.h + 13, { size: 8.5, align: 'right', space: 0.4 });
    label(g, 'WHO HELD IT UP', r.x + r.w / 2, r.y + r.h + 13, { size: 8.5, align: 'center', space: 0.4 });
    // the table
    const x0 = w - 14 - tw, c1 = x0 + 180, c2 = w - 14, rows = [['TOUCH IN', fmtTime(first.in), fmtTime(came.in)], ['SINKING', `${first.sink.toFixed(2)} m/s`, `${came.sink.toFixed(2)} m/s`], ['OFF THE MIDDLE', `${first.off.toFixed(1)} m`, `${came.off.toFixed(1)} m`]];
    label(g, 'FORESEEN', c1, 38, { size: 9, align: 'right', colour: SOLVED }); label(g, 'CAME', c2, 38, { size: 9, align: 'right', colour: GREEN });
    rows.forEach(([name, a, b], i) => { const y = 57 + i * 18; label(g, name, x0, y, { size: 9 }); text(g, a, c1, y, { size: 12, align: 'right', weight: 500 }); text(g, b, c2, y, { size: 12, align: 'right' }); });
    label(g, 'SOLVED', x0, 114, { size: 9 }); text(g, `${res.n} times on the way`, x0 + 52, 114, { size: 11, weight: 500 });
    label(g, 'USED', x0, 131, { size: 9 }); text(g, `${kg(res.used)} kg`, x0 + 52, 131, { size: 11, weight: 500 });
    g.strokeStyle = LINE; g.lineWidth = 1; poly(g, [[14, h - 37], [w - 14, h - 37]]); g.stroke();
  } else {
    const y = r.y + r.h + 15, line = (name, colour, v, q) => { label(g, name, 14, q, { size: 8.5, colour, space: 0.4 }); text(g, `${fmtTime(v.in)}, ${v.sink.toFixed(2)} m/s${w < 340 ? '' : `, ${v.off.toFixed(1)} m off`}`, 72, q, { size: 10.5, weight: 500 }); };   // a narrow card has REPLAY standing where the last of the line would be
    line('FORESEEN', SOLVED, first, y); line('CAME', GREEN, came, y + 14);
    text(g, `solved ${res.n} times`, w - 14, 22, { size: 10, align: 'right', weight: 500, colour: DIM });
  }
  // beside REPLAY; and on a phone on its side there is no room for it
  if (wide) text(g, res.say, 14, h - 15, { size: 13, font: SANS, weight: 500, colour: INK });
  else if (tall) lines(g, res.say, 14, h - 29, w - 14 - 104, 14, { size: 11, font: SANS, weight: 500, colour: INK });
}

// A person's: how well it was flown.
function drawScore(g, w, h, res, kind) {
  const wide = kind === 'wide', tall = kind === 'tall', big = wide ? 40 : 30;
  // the score
  label(g, 'YOUR APPROACH', 14, 22, { colour: CYAN });
  const cx = wide ? 62 : w - 40, cy = wide ? 82 : 36, rad = wide ? 36 : 24, a0 = -Math.PI * 1.25, a1 = Math.PI * 0.25, f = res.score / 100;
  g.lineCap = 'round'; g.lineWidth = wide ? 5 : 3.5;
  g.strokeStyle = 'rgba(170, 200, 230, 0.18)'; g.beginPath(); g.arc(cx, cy, rad, a0, a1); g.stroke();
  g.strokeStyle = res.score >= 85 ? GREEN : res.score >= 60 ? CYAN : AMBER; g.beginPath(); g.arc(cx, cy, rad, a0, a0 + (a1 - a0) * Math.max(0.02, f)); g.stroke();
  g.lineCap = 'butt';
  text(g, String(res.score), cx, cy + big * 0.27, { size: big * 0.78, align: 'center', font: SANS, weight: 600 });
  label(g, 'OF 100', cx, cy + rad + 2, { size: wide ? 8.5 : 7.5, align: 'center' });
  // the way down: how far off the path (up and down) and the line (side to side), from where it was judged to the pad, a dot of
  // each shaded; and under them a light for each gate, green for one flown through
  const tr = wide ? { x: 128, y: 28, w: w - 128 - 228, h: 74 } : tall ? { x: 14, y: 32, w: w - 100, h: 62 } : { x: 14, y: 32, w: w - 100, h: h - 92 };
  const X = (s) => tr.x + tr.w * (1 - Math.min(s, res.from) / res.from), half = (tr.h - 8) / 4;
  [['UP, DOWN', (p) => p.gs / DOT.gs, CYAN], ['TO THE SIDES', (p) => -p.loc / DOT.loc, WEIGHT]].forEach(([name, of, colour], i) => {
    const mid = tr.y + half + i * (2 * half + 8), Y = (v) => mid - Math.max(-2, Math.min(2, v)) * (half / 2);
    g.fillStyle = 'rgba(111, 224, 138, 0.09)'; g.fillRect(tr.x, Y(1), tr.w, Y(-1) - Y(1));
    g.strokeStyle = LINE; g.lineWidth = 1; poly(g, [[tr.x, mid], [tr.x + tr.w, mid]]); g.stroke();
    g.strokeStyle = colour; g.lineWidth = 1.5; poly(g, res.at.map((p) => [X(p.s), Y(of(p))])); g.stroke();
    if (half > 12) label(g, name, tr.x + 4, Y(2) + 8, { size: 8 });
  });
  GATES.forEach((q, i) => { const how = res.gates.each[i]; if (!how) return; g.fillStyle = how === 1 ? GREEN : AMBER; g.beginPath(); g.arc(X(q.s), tr.y + tr.h + 11, 2.4, 0, 7); g.fill(); });
  // the facts, and what to make of them
  const touch = `${res.touch.sink.toFixed(2)} m/s, ${res.touch.off.toFixed(1)} m off`, gates = `${res.gates.clean} of ${res.gates.flown}`, most = (v, unit) => `${Math.abs(v).toFixed(1)} ${unit} at the most`;
  if (wide) {
    [['GATES', gates], ['UP, DOWN', most(res.worst.gs.v, 'm')], ['SIDES', most(res.worst.loc.v, 'm')], ['SPEED', most(res.worst.fast.v, 'm/s')], ['TOUCH', touch]].forEach(([n, v], i) => {
      const y = 38 + i * 18; label(g, n, w - 214, y, { size: 9 }); text(g, v, w - 14, y, { size: 11, align: 'right', weight: 500 });
    });
    g.strokeStyle = LINE; g.lineWidth = 1; poly(g, [[14, h - 37], [w - 14, h - 37]]); g.stroke();
  } else { const y = tall ? h - 38 : h - 33; label(g, 'TOUCH', 14, y, { size: 9 }); text(g, touch, 56, y, { size: 10.5, weight: 500 }); text(g, `${gates} gates`, w - 14, y, { size: 10.5, align: 'right', weight: 500 }); }
  text(g, res.say, 14, h - (wide ? 15 : 14), { size: wide ? 13 : 11.5, font: SANS, weight: 500, colour: INK });
}

// ---- the panel ---------------------------------------------------------------------------------------------------------------
export class Panel {
  constructor(hud) {
    this.el = document.createElement('div');
    this.el.id = 'autoland-panel';
    this.canvas = document.createElement('canvas');
    this.canvas.setAttribute('role', 'img');
    this.canvas.setAttribute('aria-label', 'The autoland\'s instrument');
    this.el.appendChild(this.canvas);
    hud.appendChild(this.el);
    this.g = this.canvas.getContext('2d');
    this.shown = false;
    this.phase = -1;
    this.flash = 0;
  }

  hide() { if (this.shown) { this.el.style.display = 'none'; this.shown = false; this.phase = -1; } }

  // at: placePanel's; the readouts s, al, ra, d (the deck's); more: { cue, sigmaAt, flown, pitch, drift, hand, warp, dt, score }.
  draw(at, s, al, ra, d, more) {
    if (!this.shown) { this.el.style.display = 'block'; this.shown = true; }
    const key = `${at.x | 0},${at.y | 0},${at.w | 0},${at.h | 0}`, dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    if (this.key !== key) { this.key = key; Object.assign(this.el.style, { left: `${at.x | 0}px`, top: `${at.y | 0}px`, width: `${at.w | 0}px`, height: `${at.h | 0}px` }); }
    const w = at.w | 0, h = at.h | 0, W = Math.round(w * dpr), H = Math.round(h * dpr);
    if (this.canvas.width !== W || this.canvas.height !== H) { this.canvas.width = W; this.canvas.height = H; }
    const g = this.g, R = readings(s, al, ra, more.wind);
    if (R.phase !== this.phase) { this.flash = this.phase < 0 ? 0 : 1; this.phase = R.phase; }
    this.flash = Math.max(0, this.flash - more.dt / 5);   // a new phase is boxed for five seconds, as an airliner's is
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);
    if (more.score) { (more.score.first ? drawLanding : drawScore)(g, w, h, more.score, at.kind); return; }
    const wide = at.kind === 'wide', tall = at.kind === 'tall';
    drawHead(g, w, R, al, { hand: more.hand, flash: Math.min(1, this.flash * 2), warp: more.warp, tight: !wide, names: wide || tall });
    const over = R.phase >= AL_PH.hover && R.phase <= AL_PH.landed;
    const gate = (r) => (over ? drawPlan(g, r, al.toGo, al.loc, more.drift) : drawGate(g, r, R, more.cue));
    const wheel = (r) => drawWay(g, r, al, R, more);
    // under a person's gate, which way to go to be on the path, or over the pad, how far from its middle
    const off = (x, y, size) => label(g, over ? `${Math.hypot(al.toGo, al.loc).toFixed(1)} m off pad centre` : goText(al), x, y, { font: MONO, size, space: 0, weight: 500, align: 'center', colour: over || goText(al) === 'on the path' ? DIM : R.gate.ok ? PATH : AMBER });
    const speed = (r, big) => drawNumber(g, r, 'SPEED', R.speed.text, 'm/s', R.speed.share, { ref: R.speed.ref, ok: R.speed.ok, big });
    const weight = (r, big) => drawNumber(g, r, 'WEIGHT', R.pull.value.toFixed(2), 'g', R.pull.share, { colour: WEIGHT, ticks: 4, big });
    const air = (r, big, under) => drawNumber(g, r, 'AIR', R.air.text, '%', R.air.sigma, { colour: airColour(Math.max(0.6, R.air.sigma)), under: under ? R.air.under : '', dim: !(R.air.sigma > 0), big });
    // for the autoland, who holds the craft up; for a person, the gate to fly through
    const now = held(al), shares = !more.hand, { air: sky, t } = more, up = R.height, solves = more.ways && more.ways.way, late = Math.round(al.solveState) === SV.held;
    // taken up from somewhere it had no way from, the autoland steadies the craft and looks for a first: up to four seconds of it
    const looking = shares && !solves && R.phase >= AL_PH.final && R.phase <= AL_PH.descend;
    const who = (r) => drawHeld(g, r, more.heldBy.at, now, t, t + (al.time || 4 + (2 * Math.max(0, al.toGo)) / Math.max(al.speed, 10)), R.felt);
    const touch = () => {   // the touch as it is foreseen, and how it is come by
      if (!solves || !(al.touchT > 0)) return null;   // waved off, it is going to a hover first
      return [`${fmtTime(al.touchT)}, ${Math.hypot(al.touchS, al.touchC).toFixed(1)} m off, ${al.touchSink.toFixed(2)} m/s`, solvedTimes(al.solveN)];
    };
    if (wide) {
      const nw = Math.min(160, w * 0.235), cw = Math.min(150, w * 0.215), top = 52, ph = h - top - 42, wx = 86, ww = w - wx - 14 - cw - 14 - nw - 14, cx = wx + ww + 14, nx = w - 14 - nw, base = top + ph + 15;
      drawScale(g, { x: 14, y: top, w: 26, h: ph }, sky, up, R.air.sigma, true);
      wheel({ x: wx, y: top, w: ww, h: ph });
      if (shares) {
        who({ x: cx, y: top, w: cw, h: ph - 20 });
        drawShares(g, cx, top + ph - 1, cw, 'SLOWED BY', slowed(al));
        label(g, 'HELD UP BY', cx, base, { size: 8.5, space: 0.4 });
        text(g, heldText(now), cx + 60, base, { size: 10.5, font: SANS, weight: 500 });
      } else {
        const gw = Math.min(cw, (ph - 26) * 2);
        gate({ x: cx + (cw - gw) / 2, y: top, w: gw, h: gw / 2 });
        off(cx + cw / 2, top + gw / 2 + 15, 10);
        if (now) drawShares(g, cx, base, cw, 'HELD UP BY', now);
      }
      const told = touch();
      if (told) {
        let x = 14 + label(g, 'TOUCH IN', 14, base, { size: 8.5, colour: SOLVED, space: 0.4 }) + 5;
        x += text(g, told[0], x, base, { size: 10.5, weight: 500 }) + 12;
        const sw = text(g, told[1], wx + ww, base, { size: 10.5, weight: 500, align: 'right' });
        // the last try found none that can be flown, and it keeps to the one before: said, for it is not as it should be
        if (wx + ww - sw - 50 > x) label(g, late ? 'KEPT' : 'SOLVED', wx + ww - sw - 5, base, { size: 8.5, colour: late ? AMBER : SOLVED, align: 'right', space: 0.4 });
      } else if (looking) label(g, 'LOOKING FOR A WAY DOWN FROM HERE', 14, base, { size: 8.5, colour: SOLVED, space: 0.4 });
      speed({ x: nx, y: top - 4, w: nw, h: 30 }, 16);
      weight({ x: nx, y: top + 28, w: nw, h: 30 }, 16);
      air({ x: nx, y: top + 60, w: nw, h: 30 }, 16, nw > 150);
      drawFoot(g, w, h - 10, R);
    } else {
      const top = tall ? 44 : 36, y = h - 42, gh = tall ? 53 : Math.min(58, y - top - 4), gw = shares ? Math.min(112, gh * 2) : gh * 2, cols = (w - 28 - (tall ? 24 : 20)) / 3, step = cols + (tall ? 12 : 10), big = tall ? 14 : 12.5;
      drawScale(g, { x: 14, y: top, w: 14, h: gh }, sky, up, R.air.sigma, false);
      wheel({ x: 37, y: top, w: w - 51 - gw - 9, h: gh });
      const cx = w - 14 - gw;
      if (shares) who({ x: cx, y: top, w: gw, h: gh }); else gate({ x: cx, y: top, w: gw, h: gh });
      if (tall) {   // two lines for what a phone's screen has nowhere else: the height and the sink, the wind; and where it is from the path, or the touch to come
        const l1 = top + gh + 12, l2 = l1 + 13;
        let x = 14 + label(g, 'HEIGHT', 14, l1, { size: 9 }) + 5;
        x += text(g, metres(R.height), x, l1, { size: 10.5, weight: 500 }) + 12;
        x += label(g, 'SINK', x, l1, { size: 9 }) + 5;
        x += text(g, `${Math.abs(R.sink).toFixed(1)} m/s`, x, l1, { size: 10.5, weight: 500 }) + 12;
        if (R.wind) { x += label(g, 'WIND', x, l1, { size: 9 }) + 9; drawAim(g, x, l1 - 4, R.wind.way); text(g, R.wind.text.replace(' m/s', ''), x + 9, l1, { size: 10, weight: 500 }); }
        const told = touch();
        if (told) {
          const lw = label(g, 'TOUCH IN', 14, l2, { size: 9, colour: SOLVED }) + 5;
          text(g, told[0], 14 + lw, l2, { size: 10.5, weight: 500 });
          const sw = text(g, told[1], w - 14, l2, { size: 10.5, weight: 500, align: 'right' });
          label(g, late ? 'KEPT' : 'SOLVED', w - 14 - sw - 5, l2, { size: 9, colour: late ? AMBER : SOLVED, align: 'right' });
        } else if (looking) label(g, 'LOOKING FOR A WAY DOWN FROM HERE', 14, l2, { size: 9, colour: SOLVED }); else if (more.hand) off(14 + 60, l2, 9.5);
      }
      speed({ x: 14, y, w: cols, h: 36 }, big);
      weight({ x: 14 + step, y, w: cols, h: 36 }, big);
      air({ x: 14 + 2 * step, y, w: cols, h: 36 }, big, false);
    }
  }
}
