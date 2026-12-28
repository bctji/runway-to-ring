import { words20 } from './i18n/canvas20.js';
// The hub's hall, furnished: what stands in it, and who. walk-world.js builds the drum, the lifts and the wells
// (walk-hub-plan.js) and asks here for the rest: ribs up the end walls to a boss on the axis, a gallery round each wall
// and rails wherever a hand wants one at three hundredths of a g, hoops of light along the axis, the port's arch round
// the hatch, lockers, a desk, benches, and the signs that say which country of the wheel is under which well. Then the
// people who work here (folk.js), a few, each doing something. Nothing here is solid to the walker but the lifts'
// housings, which the core has: so what is added stands against a wall, overhead, or is a rail. MIT.

import { RING } from './core.js';
import { Folk } from './folk.js';
import { REACHES } from './ring-land.js';
import { DIAL, GLASS_WAY, HALL, HALL_MOST, WELLS, WELL_HALF, hallPeople, hallSun } from './walk-hub-plan.js';

const TAU = 2 * Math.PI, SECTOR = TAU / RING.spokes, RL = HALL.r, ROUND = TAU * RL, C0 = HALL.c0, C1 = HALL.c1;
const STEEL = [0.2, 0.21, 0.23], RIB = [0.26, 0.255, 0.25], BRASS = [0.46, 0.37, 0.22], WOOD = [0.3, 0.2, 0.12], WARM = [1, 0.74, 0.42], PORT = [0.62, 0.9, 1.0];
const WALLS = [[C0, 1], [C1, -1]];   // an end wall: where it is along the axis, and which way the hall is from it
const GALLERY = 14;                  // m up the wall

// A ring round the drum (or part of one), all four of its faces: s0..s1 round the floor, c0..c1, h0..h1 above it.
function ring(m, B, s0, s1, c0, c1, h0, h1, colour, kind) {
  // (as many pieces as its own length wants, which near the axis is a few)
  const n = Math.max(1, Math.ceil(Math.max(((s1 - s0) * (RL - h0)) / RL / 6, (s1 - s0) / ROUND * 32)));
  for (let i = 0; i < n; i++) {
    const a = s0 + ((s1 - s0) * i) / n, b = s0 + ((s1 - s0) * (i + 1)) / n, up = B.up((a + b) / 2), down = up.map((x) => -x);
    m.quad(B.at(a, c0, h1), B.at(b, c0, h1), B.at(b, c1, h1), B.at(a, c1, h1), up, colour, kind);
    m.quad(B.at(a, c0, h0), B.at(b, c0, h0), B.at(b, c1, h0), B.at(a, c1, h0), down, colour, kind);
    m.quad(B.at(a, c0, h0), B.at(b, c0, h0), B.at(b, c0, h1), B.at(a, c0, h1), [0, -1, 0], colour, kind);
    m.quad(B.at(a, c1, h0), B.at(b, c1, h0), B.at(b, c1, h1), B.at(a, c1, h1), [0, 1, 0], colour, kind);
  }
}
// An arch on an end wall about (s, h), from a0 to a1 rad round it (0 spinward, a quarter turn up): R to its middle, w wide,
// standing `deep` out of the wall at c toward dir.
function arch(m, B, s, c, dir, h, R, w, deep, a0, a1, colour, kind, n = 20) {
  const P = (r, t, d) => B.at(s + r * Math.cos(t), c + dir * d, h + r * Math.sin(t)), sp = B.spin(s), up = B.up(s);
  for (let i = 0; i < n; i++) {
    const t0 = a0 + ((a1 - a0) * i) / n, t1 = a0 + ((a1 - a0) * (i + 1)) / n, tm = (t0 + t1) / 2, out = [0, 1, 2].map((k) => sp[k] * Math.cos(tm) + up[k] * Math.sin(tm));
    m.quad(P(R - w / 2, t0, deep), P(R + w / 2, t0, deep), P(R + w / 2, t1, deep), P(R - w / 2, t1, deep), [0, dir, 0], colour, kind);
    m.quad(P(R + w / 2, t0, 0), P(R + w / 2, t1, 0), P(R + w / 2, t1, deep), P(R + w / 2, t0, deep), out, colour, kind);
    m.quad(P(R - w / 2, t0, 0), P(R - w / 2, t1, 0), P(R - w / 2, t1, deep), P(R - w / 2, t0, deep), out.map((x) => -x), colour, kind);
  }
}
const slab = (c, dir, a, b) => (dir > 0 ? [c + a, c + b] : [c - b, c - a]);   // from a to b m off a wall, as c0, c1

// m: the mesher of the hall's solid things, and fine: of its rails and their posts, which the lowest tier leaves out; B: the bender of its
// floor; bentBox, KIND, sign: walk-world.js's; add: takes a sign.
export function furnishHall(m, fine, B, { bentBox, KIND, sign, add }) {
  const K = KIND.plain, L = KIND.lamp;
  for (const [c, dir] of WALLS) {
    // ribs up the wall to a boss about the axis
    for (let k = 0; k < 12; k++) { const s = ((k + 0.5) / 12) * ROUND; bentBox(m, B, s - 0.8, s + 0.8, ...slab(c, dir, 0, 1.4), GALLERY + 0.3, 127, RIB, K); }
    ring(m, B, 0, ROUND, ...slab(c, dir, 0, 1.8), 126, 130, STEEL, K);
    // the gallery: its deck, a line of light under it, its rail
    ring(m, B, 0, ROUND, ...slab(c, dir, 0, 2.6), GALLERY, GALLERY + 0.3, [0.3, 0.3, 0.31], K);
    ring(m, B, 0, ROUND, ...slab(c, dir, 1.3, 1.6), GALLERY - 0.06, GALLERY, WARM, L);
    for (const h of [0.55, 1.05]) ring(fine, B, 0, ROUND, ...slab(c, dir, 2.5, 2.56), GALLERY + 0.3 + h - 0.03, GALLERY + 0.3 + h + 0.03, BRASS, K);
    for (let i = 0; i < 236; i++) { const s = (i / 236) * ROUND; bentBox(fine, B, s - 0.025, s + 0.025, ...slab(c, dir, 2.5, 2.56), GALLERY + 0.3, GALLERY + 1.35, BRASS, K); }
    // a rail along the wall at a hand's height, all the way round (but for the hatch)
    const from = dir > 0 ? 2.2 : 0, to = dir > 0 ? ROUND - 2.2 : ROUND;
    ring(fine, B, from, to, ...slab(c, dir, 0.1, 0.15), 1.0, 1.05, BRASS, K);
  }
  // hoops of light along the axis, round the lamp there
  for (let c = C0 + 8; c < C1 - 4; c += 8) ring(m, B, 0, ROUND, c - 0.2, c + 0.2, RL - 7, RL - 6.4, WARM, L);
  // the wells' rails: across each end and along the far side; the near side is the way onto the glass
  for (const mid of WELLS) {
    const s0 = mid * RL - WELL_HALF - 0.5, s1 = mid * RL + WELL_HALF + 0.5, c0 = HALL.wellC0, c1 = HALL.wellC1 + 0.5;
    for (const s of [s0, s1]) {
      for (const h of [0.55, 1.05]) bentBox(fine, B, s - 0.03, s + 0.03, c0, c1, h - 0.03, h + 0.03, BRASS, K);
      for (let c = c0; c <= c1 + 0.01; c += (c1 - c0) / 13) bentBox(fine, B, s - 0.03, s + 0.03, c - 0.03, c + 0.03, 0, 1.05, BRASS, K);
    }
    for (const h of [0.55, 1.05]) bentBox(fine, B, s0, s1, c1 - 0.03, c1 + 0.03, h - 0.03, h + 0.03, BRASS, K, false);
    for (let i = 1; i < 28; i++) { const s = s0 + ((s1 - s0) * i) / 28; bentBox(fine, B, s - 0.03, s + 0.03, c1 - 0.03, c1 + 0.03, 0, 1.05, BRASS, K); }
  }
  // from the hatch toward the lift: a rail beside the way
  for (const h of [0.55, 1.05]) bentBox(fine, B, 2.18, 2.22, C0 + 6, GLASS_WAY.c - 2, h - 0.02, h + 0.02, BRASS, K);
  for (let c = C0 + 6; c <= GLASS_WAY.c - 2; c += 2) bentBox(fine, B, 2.18, 2.22, c - 0.02, c + 0.02, 0, 1.05, BRASS, K);
  // the port's arch round the hatch, and its light
  arch(m, B, 0, C0, 1, 1.25, 2.35, 0.5, 0.4, -0.35, Math.PI + 0.35, STEEL, K);
  arch(m, B, 0, C0, 1, 1.25, 2.02, 0.07, 0.42, -0.35, Math.PI + 0.35, PORT, L);
  // the frame of the port's board, beside the hatch (walk-world.js hangs the board in it)
  bentBox(m, B, PORT_BOARD.s - PORT_BOARD.w / 2 - 0.08, PORT_BOARD.s + PORT_BOARD.w / 2 + 0.08, C0, C0 + 0.07, PORT_BOARD.h - PORT_BOARD.tall / 2 - 0.08, PORT_BOARD.h + PORT_BOARD.tall / 2 + 0.08, [0.12, 0.125, 0.135], K);
  // lockers, spinward of the hatch; a desk before them
  for (let i = 0; i < 20; i++) bentBox(m, B, 4.02 + i * 0.6, 4.58 + i * 0.6, C0, C0 + 0.55, 0.06, 2.0, i % 5 === 2 ? [0.5, 0.3, 0.1] : [0.07 + 0.02 * (i % 3), 0.2, 0.22], K);
  bentBox(m, B, 4, 16, C0, C0 + 0.5, 0, 0.06, STEEL, K);
  bentBox(m, B, 6.5, 11.5, C0 + 2.2, C0 + 2.9, 0, 1.02, WOOD, K);
  bentBox(m, B, 6.4, 11.6, C0 + 2.1, C0 + 3.0, 1.02, 1.07, [0.55, 0.52, 0.47], K);
  bentBox(m, B, 8.3, 8.9, C0 + 2.3, C0 + 2.33, 1.07, 1.45, [0.45, 0.75, 1.0], L);
  bentBox(m, B, 10.2, 10.5, C0 + 2.4, C0 + 2.7, 1.07, 1.3, WARM, L);
  // benches and what came up in the last lift, the other way
  bentBox(m, B, -15, -5, C0 + 0.15, C0 + 0.65, 0.4, 0.46, WOOD, K);
  bentBox(m, B, -15, -5, C0, C0 + 0.08, 0.46, 0.95, WOOD, K);
  for (let s = -14.8; s < -5; s += 2.4) bentBox(m, B, s, s + 0.06, C0 + 0.15, C0 + 0.65, 0, 0.4, STEEL, K);
  for (const [s, c, w, h, col] of [[-20, 0.2, 1.2, 1.1, [0.5, 0.33, 0.1]], [-21.4, 0.2, 1.2, 0.8, [0.2, 0.3, 0.42]], [-20.1, 1.5, 1.0, 0.7, [0.42, 0.42, 0.4]], [-22.9, 0.3, 1.5, 1.5, [0.3, 0.32, 0.3]]]) bentBox(m, B, s, s + w, C0 + c, C0 + c + w * 0.8, 0, h, col, K);
  // the dial on the far wall, before whoever comes in: a screen in a frame (walk-hub-plan.js has what it shows)
  // (round, in metres: on the wall's own lines, which draw together toward the axis, it would be an egg. It hangs on spoke 1's line,
  // where across the wall is the frame's x and up the wall is toward the axis)
  const onWall = (r, t, out) => [r * Math.cos(t), C1 - out, -(DIAL.h + r * Math.sin(t))];
  for (let i = 0; i < 48; i++) {
    const t0 = (i / 48) * TAU, t1 = ((i + 1) / 48) * TAU, tm = (t0 + t1) / 2, R0 = DIAL.r, R1 = DIAL.r + 0.9, away = [Math.cos(tm), 0, -Math.sin(tm)];
    m.tri(onWall(0, 0, 0.3), onWall(R0, t0, 0.3), onWall(R0, t1, 0.3), [0, -1, 0], [1, 1, 1], KIND.dial);
    m.quad(onWall(R0, t0, 0.55), onWall(R1, t0, 0.55), onWall(R1, t1, 0.55), onWall(R0, t1, 0.55), [0, -1, 0], STEEL, K);
    m.quad(onWall(R1, t0, 0), onWall(R1, t1, 0), onWall(R1, t1, 0.55), onWall(R1, t0, 0.55), away, STEEL, K);
    m.quad(onWall(R0, t0, 0.3), onWall(R0, t1, 0.3), onWall(R0, t1, 0.55), onWall(R0, t0, 0.55), away.map((x) => -x), STEEL, K);
  }
  add(sign('THE WHEEL NOW', B, DIAL.s, C1 - 0.07, DIAL.h - DIAL.r - 1.35, 7, -1));
  // the signs: over the lockers; and on the far wall which country is under each pair of wells, and which lift is whose
  add(sign('ARRIVALS  \u00b7  RING TIME', B, 10, C0 + 0.07, 2.75, 5));
  add(sign('STOW WHAT FLOATS', B, -10, C0 + 0.07, 2.2, 4));
  for (let k = 0; k < RING.spokes; k++) {
    add(sign(`\u2193  ${REACHES[k].name.toUpperCase()}`, B, (k + 0.5) * SECTOR * RL, C1 - 0.07, 4.75, 11, -1));
    add(sign(`${k + 1}`, B, k * SECTOR * RL, C1 - 0.07, 4.75, 5, -1));
  }
}

// ---- the people ---------------------------------------------------------------------------------------------------------

const NEAR = { low: [6, 16], medium: [14, 32], high: [26, 60], ultra: [45, 110] }, FINE = { low: [0.68, 0.42, 0.2], medium: [1, 0.42, 0.2], high: [1, 0.55, 0.3], ultra: [1, 0.68, 0.42] };

// The same, drawn: hung on `parent`, which is in the Ring's frame.
export class HallFolk {
  constructor(parent, tier = 'medium') {
    this.tier = NEAR[tier] ? tier : 'medium';
    this.folk = new Folk(parent, { most: 24, near: NEAR[this.tier], fine: FINE[this.tier], shadows: false });
  }
  // t: the walk's clock, s; eye: the camera, the Ring's frame; light: { sun, sunLight [r, g, b], lamp [r, g, b] }, as the hall's surfaces have it
  update(t, eye, light) {
    const people = hallPeople(t, HALL_MOST[this.tier]).map((q) => {
      const th = q.s / RL, up = [-Math.sin(th), 0, -Math.cos(th)], sp = [Math.cos(th), 0, -Math.sin(th)], at = [RL * Math.sin(th), q.c, RL * Math.cos(th)];
      const way = [sp[0] * Math.cos(q.to), Math.sin(q.to), sp[2] * Math.cos(q.to)], chest = at.map((x, k) => x + 1.3 * up[k]);
      // those at a well look down it; the clerk looks at whoever is in the hall
      const wth = q.well !== undefined ? q.well / RL : 0, look = q.well !== undefined ? [(RL + 60) * Math.sin(wth), (HALL.wellC0 + HALL.wellC1) / 2, (RL + 60) * Math.cos(wth)] : q.looks ? eye : null;
      return { ...q, at, up, way, look, shade: hallSun(chest, light.sun) };
    });
    const k = (c, x) => c.map((v) => v * x);
    this.folk.put(people, { sun: light.sun, sunLight: light.sunLight, sky: k(light.lamp, 0.5), ground: k(light.lamp, 0.16), lamp: k(light.lamp, 0.3), air: [0, 0, 0, 0] }, eye, t);
    return people.length;
  }
  dispose() { this.folk.dispose(); }
}

// ---- the port's board -----------------------------------------------------------------------------------------------------

// Beside the hatch: what is at the port, 350 m back along the axis, which cannot be seen from the hall. One has just docked
// there: the board shows the port's cone from the side with the craft's nose in it, or the cone empty. A drawing, not a camera.
export const PORT_BOARD = { s: -3.8, h: 1.75, w: 2.0, tall: 1.25 };
export function drawPortBoard(g, docked, W = 512, H = 320) {
  const ok = '#7fe0a0', idle = '#ffd36b', line = '#9fb4c8';
  g.fillStyle = '#0b1118'; g.fillRect(0, 0, W, H);
  g.strokeStyle = '#22303c'; g.lineWidth = 1;
  for (let x = 32; x < W; x += 32) { g.beginPath(); g.moveTo(x, 54); g.lineTo(x, H - 58); g.stroke(); }
  g.font = '600 26px system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif'; g.textBaseline = 'middle'; g.textAlign = 'left';
  g.fillStyle = line; words20(g,'fillText','THE PORT', 18, 28);
  g.textAlign = 'right'; g.font = '500 18px system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif'; words20(g,'fillText',`${RING.port} m ALONG THE AXIS`, W - 18, 29);
  // the hub's face and the port's cone, from the side: the axis runs across the board, the hub is to the right
  const y = 158, face = 330;
  g.strokeStyle = line; g.lineWidth = 3;
  g.beginPath(); g.moveTo(face, 62); g.lineTo(face, y - 46); g.lineTo(face + 70, y - 9); g.lineTo(face + 96, y - 9); g.moveTo(face, H - 66); g.lineTo(face, y + 46); g.lineTo(face + 70, y + 9); g.lineTo(face + 96, y + 9); g.stroke();
  g.fillStyle = '#16212b'; g.fillRect(face + 2, 62, W - face - 2, y - 46 - 62); g.fillRect(face + 2, y + 46, W - face - 2, H - 66 - y - 46);
  g.setLineDash([6, 8]); g.lineWidth = 1; g.beginPath(); g.moveTo(20, y); g.lineTo(W - 20, y); g.stroke(); g.setLineDash([]);
  if (docked) {   // the craft's nose in the cone, its probe home in the socket
    g.fillStyle = '#d8dde2'; g.strokeStyle = '#d8dde2';
    g.beginPath(); g.moveTo(40, y - 40); g.lineTo(200, y - 36); g.quadraticCurveTo(300, y - 22, face + 44, y - 5); g.lineTo(face + 44, y + 5); g.quadraticCurveTo(300, y + 26, 200, y + 40); g.lineTo(40, y + 46); g.closePath(); g.fill();
    g.fillRect(face + 44, y - 3, 46, 6);
    g.fillStyle = '#1b2a38'; g.beginPath(); g.moveTo(206, y - 33); g.lineTo(262, y - 24); g.lineTo(250, y - 16); g.lineTo(204, y - 20); g.closePath(); g.fill();
    g.fillStyle = '#0b1118'; g.fillRect(40, y + 28, 150, 4);
  }
  g.fillStyle = docked ? ok : idle; g.textAlign = 'left'; g.font = '600 26px system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif';
  words20(g,'fillText',docked ? 'ZERO-ONE  \u00b7  DOCKED  \u00b7  SEALED' : 'PORT CLEAR  \u00b7  NOTHING DOCKED', 18, H - 30);
  g.beginPath(); g.arc(W - 30, H - 30, 9, 0, TAU); g.fill();
}
