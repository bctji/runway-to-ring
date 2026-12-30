import { words20 } from './i18n/canvas20.js';
// fd-view.js — the flight director on the page (orbit_fd.h): the crew's guidance, flown by hand. While a
// person flies, the core runs the crew's guidance in the shadow and reads out what it would command; this
// draws it, airliner style, on the HUD's own canvas:
//   - a primary flight display: the attitude, a pitch bar and a bank bar to fly the aircraft symbol onto
//     (above the air the bar is the heading's), the bank scale with the director's bank on it (the entry's
//     bank command among them), the throttle with its cue, and the ILS's localizer and glide slope to KDFW
//     17C when they are received, from the runway's own geometry;
//   - in the view, chase or cockpit, a single cue where the director wants the nose, and the nose's own
//     mark, beside the velocity vector the HUD draws: fly the one onto the other;
//   - on an approach to 17C, the path to follow in the world: gates down the glide slope, a kilometre apart.
// 8 says the goal (fd-goal.js): none said, orbit, the dock, a pad, home, or only flying, when all of this is put away.
// The goal's name and one line of what comes next stand under the status line, where the eye is for words. Near the
// Ring, where the cue is the small thrusters', the ball gives way to a box of which way to push (in the cockpit the
// docking reticle carries the same arrow: dock-view.js), so two instruments never say one thing.
// Shift-8 cycles when it shows: while you fly (the default), while the crew flies too, off. The numbers are
// fd-hud.js's and fd-goal.js's. MIT.

import * as THREE from 'three';
import { validateAirport } from '../../vendor/flight-web/src/airport-layout.js';
import KDFW from '../../vendor/flight-web/data/kdfw.json' with { type: 'json' };
import { AUTO } from './core.js';
import {
  FD_MODES, FD_MODE_WORDS, FD_PH, SOFT, directionAt, fdCues, fdLabel, fdLines, fdShown, fdWanted, fmtBank, fmtHdg, glidePathGates, ilsDeviation, ilsGeometry, ilsShown, stunt, CALM_S } from './fd-hud.js';
import { FDO, GOAL, GOAL_SAID, goalLine, nextGoal, phaseLabel, thrusterCue } from './fd-goal.js';
import { BAND, PilotGuide } from './fd-guide.js';
import { add, cross, scale, three } from './frames.js';
import { fixed } from './hud.js';
import { scenes } from './scenes.js';
import { cardOf } from './scenes-cards.js';

const D2R = Math.PI / 180;
const MAGENTA = '#ff6ad5', INK = 'rgba(236, 242, 248, 0.92)', FAINT = 'rgba(236, 242, 248, 0.35)', AMBER = '#ffb35c', CYAN = '#7cc7ff';
const SKY = 'rgba(38, 104, 168, 0.62)', GROUND = 'rgba(122, 82, 44, 0.62)', MONO = 'ui-monospace, "SF Mono", Menlo, Consolas, "Liberation Mono", monospace';
const SAVED = 'runway-to-ring.fd';
const PX_PER_DEG = 1 / 22;   // of R: the ball shows 22 degrees of pitch from its middle to its edge

function loadMode() { try { const m = window.localStorage.getItem(SAVED); return FD_MODES.includes(m) ? m : 'hand'; } catch { return 'hand'; } }
function saveMode(m) { try { window.localStorage.setItem(SAVED, m); } catch { /* nowhere to keep it */ } }

// The attitude ball remains the core's command. The small scales below the goal show the pilot's
// current input (cyan) against a suggested hand position (magenta). Positive is pull, right or open.
function handScales(parent) {
  const box = document.createElement('div');
  box.id = 'fd-hands';
  box.hidden = true;
  const scales = Object.keys(BAND).map((key) => {
    const row = document.createElement('div');
    const scale = document.createElement('span'), hand = document.createElement('i'), aim = document.createElement('b');
    scale.append(hand, aim);
    row.append({ pitch: 'PITCH', roll: 'ROLL', yaw: 'YAW', throttle: 'THR' }[key], scale);
    box.append(row);
    return { key, scale, hand, aim };
  });
  const legend = document.createElement('small');
  legend.innerHTML = '<i>● YOU</i>  <b>│ AIM</b>';
  box.append(legend);
  parent.append(box);
  return (cue) => {
    if (!cue) { if (!box.hidden) box.hidden = true; return; }
    if (box.hidden) box.hidden = false;
    for (const { key, scale, hand, aim } of scales) {
      const percent = (v) => `${Math.round(key === 'throttle' ? v * 100 : 50 + v * 50)}%`;
      const a = percent(cue.aim[key]), h = percent(cue.hand[key]);
      if (hand.style.left !== h) hand.style.left = h;
      if (aim.style.left !== a) aim.style.left = a;
      scale.classList.toggle('aligned', Math.abs(cue.aim[key] - cue.hand[key]) <= BAND[key]);
    }
  };
}

// ---- the primary flight display --------------------------------------------------------------------------

function line(g, x0, y0, x1, y1) { g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); }
function tri(g, x, y, ang, size, fill) {   // a triangle at x, y pointing along ang (radians from up, clockwise)
  const s = Math.sin(ang), c = -Math.cos(ang);
  g.beginPath();
  g.moveTo(x + s * size, y + c * size);
  g.lineTo(x - c * size * 0.7, y + s * size * 0.7);
  g.lineTo(x + c * size * 0.7, y - s * size * 0.7);
  g.closePath();
  if (fill) g.fill(); else g.stroke();
}

// The attitude ball, centred at cx, cy, R to its edge; the director's bars, its bank index; the ILS's scales.
function drawPfd(g, cx, cy, R, s, cue, ils, opts) {
  g.save();
  g.font = `600 11px ${MONO}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  // the panel behind it all
  const w = R * 2 + 150, top = cy - R - 30, h = R * 2 + (ils ? 86 : 62);
  g.fillStyle = 'rgba(5, 8, 13, 0.62)';
  g.strokeStyle = 'rgba(170, 200, 230, 0.26)';
  g.lineWidth = 1;
  g.beginPath(); g.roundRect(cx - R - 22, top, w, h, 8); g.fill(); g.stroke();
  // the ball: sky and ground about a horizon tilted by the bank and moved by the pitch
  const ppd = R * PX_PER_DEG, roll = s.roll * D2R;
  g.save();
  g.beginPath(); g.arc(cx, cy, R, 0, Math.PI * 2); g.clip();
  g.translate(cx, cy);
  g.rotate(-roll);
  const hy = s.pitch * ppd;   // the horizon, below the middle by the pitch
  g.fillStyle = SKY; g.fillRect(-2 * R, -4 * R + hy, 4 * R, 4 * R);
  g.fillStyle = GROUND; g.fillRect(-2 * R, hy, 4 * R, 4 * R);
  g.strokeStyle = INK; g.lineWidth = 1.5; line(g, -2 * R, hy, 2 * R, hy);
  g.lineWidth = 1;
  g.fillStyle = INK;
  for (let p = -90; p <= 90; p += 5) {   // the pitch ladder: every 5, numbered every 10
    if (p === 0) continue;
    const y = hy - p * ppd;
    if (Math.abs(y) > R * 1.3) continue;
    const half = p % 10 === 0 ? R * 0.28 : R * 0.13;
    g.strokeStyle = p > 0 ? INK : FAINT;
    line(g, -half, y, half, y);
    if (p % 10 === 0) { words20(g,'fillText',String(Math.abs(p)), -half - 12, y); words20(g,'fillText',String(Math.abs(p)), half + 12, y); }
  }
  g.restore();
  // the bank scale, fixed, and its pointers: the craft's (white, with the sky) and the director's (magenta)
  g.strokeStyle = INK; g.lineWidth = 1.5;
  for (const a of [-60, -45, -30, -20, -10, 0, 10, 20, 30, 45, 60]) {
    const t = (a * D2R) - Math.PI / 2, long = a % 30 === 0 ? 10 : 6;
    line(g, cx + Math.cos(t) * R, cy + Math.sin(t) * R, cx + Math.cos(t) * (R + long), cy + Math.sin(t) * (R + long));
  }
  const pointer = (bank, colour, outside) => {
    const t = -bank - Math.PI / 2, r = outside ? R + 15 : R - 9;
    g.fillStyle = colour;
    tri(g, cx + Math.cos(t) * r, cy + Math.sin(t) * r, -bank + (outside ? Math.PI : 0), 7, true);
  };
  if (cue) pointer(cue.cmdBank, MAGENTA, true);
  pointer(roll, INK, false);
  // the director's bars, then the aircraft symbol over them
  if (cue) {
    g.save();
    g.beginPath(); g.arc(cx, cy, R - 2, 0, Math.PI * 2); g.clip();
    g.strokeStyle = 'rgba(0, 0, 0, 0.55)'; g.lineWidth = 6;
    line(g, cx - R * 0.62, cy + cue.pitch, cx + R * 0.62, cy + cue.pitch);
    line(g, cx + cue.lateral, cy - R * 0.62, cx + cue.lateral, cy + R * 0.62);
    // where the pitch bar is going, while it is not let step: a thin dashed bar, short of the ball's edge
    if (cue.toPitch !== undefined && Math.abs(cue.toPitch - cue.pitch) > 3) {
      g.strokeStyle = MAGENTA; g.lineWidth = 1.2; g.setLineDash([3, 4]);
      line(g, cx - R * 0.4, cy + cue.toPitch, cx + R * 0.4, cy + cue.toPitch);
      g.setLineDash([]);
    }
    g.strokeStyle = MAGENTA; g.lineWidth = 3;
    line(g, cx - R * 0.62, cy + cue.pitch, cx + R * 0.62, cy + cue.pitch);
    if (cue.lateralIs === 'heading') g.setLineDash([7, 4]);   // above the air: turn, do not bank
    line(g, cx + cue.lateral, cy - R * 0.62, cx + cue.lateral, cy + R * 0.62);
    g.setLineDash([]);
    g.restore();
  }
  g.fillStyle = '#ffd23f'; g.strokeStyle = 'rgba(0, 0, 0, 0.8)'; g.lineWidth = 1.5;
  for (const sx of [-1, 1]) { g.beginPath(); g.rect(cx + sx * R * 0.18 - (sx > 0 ? 0 : R * 0.3), cy - 2.5, R * 0.3, 5); g.fill(); g.stroke(); }
  g.beginPath(); g.rect(cx - 3, cy - 3, 6, 6); g.fill(); g.stroke();
  // the ILS: the localizer below, the glide slope at the right; a diamond where the course and the path are
  if (ils) {
    const dot = R * 0.32;
    const scaleRow = (horizontal, at, dots, valid) => {
      g.strokeStyle = FAINT; g.lineWidth = 1.2;
      for (const k of [-2, -1, 1, 2]) {
        const x = horizontal ? cx + k * dot : at, y = horizontal ? at : cy + k * dot;
        g.beginPath(); g.arc(x, y, 3, 0, Math.PI * 2); g.stroke();
      }
      g.strokeStyle = INK; g.lineWidth = 2;
      if (horizontal) line(g, cx, at - 7, cx, at + 7); else line(g, at - 7, cy, at + 7, cy);
      if (!valid) return;
      const off = -Math.max(-2.3, Math.min(2.3, dots)) * dot;   // the course or the path that way from the craft
      const x = horizontal ? cx + off : at, y = horizontal ? at : cy + off;
      g.fillStyle = Math.abs(dots) < 0.5 ? '#6fe08a' : MAGENTA; g.strokeStyle = 'rgba(0, 0, 0, 0.7)'; g.lineWidth = 1;
      g.beginPath(); g.moveTo(x, y - 7); g.lineTo(x + 6, y); g.lineTo(x, y + 7); g.lineTo(x - 6, y); g.closePath(); g.fill(); g.stroke();
    };
    scaleRow(true, cy + R + 16, ils.loc.dots, ils.loc.valid);
    scaleRow(false, cx + R + 18, ils.gs.dots, ils.gs.valid);
  }
  // the throttle: its scale, the hand's setting, the engine's thrust, the director's cue
  const tx = cx + R + 48, tTop = cy - R * 0.9, tBot = cy + R * 0.9, ty = (v) => tBot - (tBot - tTop) * v;
  g.fillStyle = 'rgba(124, 199, 255, 0.22)'; g.fillRect(tx - 7, ty(s.throttle), 14, tBot - ty(s.throttle));
  g.strokeStyle = FAINT; g.lineWidth = 1; g.strokeRect(tx - 7, tTop, 14, tBot - tTop);
  g.strokeStyle = CYAN; g.lineWidth = 3; line(g, tx - 9, ty(opts.hand), tx + 9, ty(opts.hand));
  if (cue) { g.fillStyle = MAGENTA; tri(g, tx - 15, ty(cue.throttle), Math.PI / 2, 7, true); }
  g.fillStyle = INK; words20(g,'fillText','THR', tx, tBot + 12);
  // the words: what the director follows, and on the way home its bank about the air and its angle of attack
  g.textAlign = 'left';
  const below = cy + R + (ils ? 38 : 16);
  g.fillStyle = cue ? MAGENTA : FAINT;
  words20(g,'fillText',cue ? `FD · ${fdLabel(s.fdPhase)}` : 'FD', cx - R - 12, top + 13);
  g.fillStyle = INK;
  g.textAlign = 'right';
  if (ils) words20(g,'fillText',`ILS ${opts.ilsId}${ils.loc.valid ? ` · ${(ils.distance / 1000).toFixed(1)} km` : ''}`, cx + R + 118, top + 13);
  g.textAlign = 'left';
  if (cue && opts.air) words20(g,'fillText',`BANK ${fmtBank(s.fdLiftBank)}  α ${s.fdAlpha.toFixed(0)}°`, cx - R - 12, below + 8);
  else if (cue) words20(g,'fillText',`P ${fixed(s.fdPitch)}°  B ${fmtBank(s.fdBank)}${cue.lateralIs === 'heading' ? `  HDG ${fmtHdg(s.fdHdg)}` : ''}`, cx - R - 12, below + 8);
  if (cue && s.fdGear > 0.5 !== s.gear > 0.5) { g.fillStyle = AMBER; g.textAlign = 'right'; words20(g,'fillText',`GEAR ${s.fdGear > 0.5 ? 'DOWN' : 'UP'}`, cx + R + 118, below + 8); }
  g.restore();
}

// ---- the small thrusters' cue ---------------------------------------------------------------------------

// Where the ball stands, near the Ring: which way to push across the craft (an arrow from the middle; the craft seen
// from behind, its right wing to the right, its belly down), a bar at its left for ahead and back, and at its right how
// fast it is closing (cyan) and should be (the magenta caret). Green when there is nothing to make up.
function drawThrusters(g, cx, cy, R, cue, s, f) {
  g.save();
  g.font = `600 11px ${MONO}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const top = cy - R - 30, w = R * 2 + 150, h = R * 2 + 62;
  g.fillStyle = 'rgba(5, 8, 13, 0.62)';
  g.strokeStyle = 'rgba(170, 200, 230, 0.26)';
  g.lineWidth = 1;
  g.beginPath(); g.roundRect(cx - R - 22, top, w, h, 8); g.fill(); g.stroke();
  g.strokeStyle = FAINT;
  g.beginPath(); g.arc(cx, cy, R, 0, Math.PI * 2); g.stroke();
  g.setLineDash([3, 5]); g.beginPath(); g.arc(cx, cy, R * 0.45, 0, Math.PI * 2); g.stroke(); g.setLineDash([]);   // half a metre a second
  g.strokeStyle = INK; g.lineWidth = 1.5;
  line(g, cx - R, cy, cx - 12, cy); line(g, cx + 12, cy, cx + R, cy); line(g, cx, cy - R, cx, cy - 12); line(g, cx, cy + 12, cx, cy + R);
  const [ax, ay] = cue.arrow, len = Math.hypot(ax, ay);
  if (len > 3) {
    g.strokeStyle = 'rgba(0, 0, 0, 0.55)'; g.lineWidth = 7; line(g, cx, cy, cx + ax, cy + ay);
    g.strokeStyle = MAGENTA; g.lineWidth = 3.5; line(g, cx, cy, cx + ax, cy + ay);
    g.fillStyle = MAGENTA; tri(g, cx + ax, cy + ay, Math.atan2(ax, -ay), 9, true);
  } else {
    g.strokeStyle = '#6fe08a'; g.lineWidth = 2.5; g.beginPath(); g.arc(cx, cy, 8, 0, Math.PI * 2); g.stroke();
  }
  // ahead and back: a bar at the left, the caret above the middle for ahead
  const bx = cx - R - 8, half = R * 0.8, e = cue.ahead, by = cy - (half * e) / (Math.abs(e) + 0.5);
  g.strokeStyle = FAINT; g.lineWidth = 1; line(g, bx, cy - half, bx, cy + half); line(g, bx - 4, cy, bx + 4, cy);
  g.fillStyle = Math.abs(e) < 0.02 ? '#6fe08a' : MAGENTA; tri(g, bx + 9, by, -Math.PI / 2, 7, true);
  // closing: had and wanted
  const tx = cx + R + 48, tTop = cy - R * 0.9, tBot = cy + R * 0.9, ty = (v) => tBot - (tBot - tTop) * Math.max(0, v);
  g.fillStyle = 'rgba(124, 199, 255, 0.22)'; g.fillRect(tx - 7, ty(cue.bar.has), 14, tBot - ty(cue.bar.has));
  g.strokeStyle = FAINT; g.lineWidth = 1; g.strokeRect(tx - 7, tTop, 14, tBot - tTop);
  g.strokeStyle = CYAN; g.lineWidth = 3; line(g, tx - 9, ty(cue.bar.has), tx + 9, ty(cue.bar.has));
  g.fillStyle = MAGENTA; tri(g, tx - 15, ty(cue.bar.want), Math.PI / 2, 7, true);
  g.fillStyle = INK; words20(g,'fillText','CLOSING', tx + 6, tBot + 12);
  g.textAlign = 'left';
  g.fillStyle = MAGENTA; words20(g,'fillText',`FD · ${phaseLabel(s.fdPhase)}`, cx - R - 12, top + 13);
  g.fillStyle = INK;
  words20(g,'fillText',`${f.closing.toFixed(2)} of ${f.closeWant.toFixed(2)} m/s`, cx - R - 12, cy + R + 24);
  g.textAlign = 'right';
  words20(g,'fillText','PUSH', cx + R + 118, top + 13);
  g.restore();
}

// ---- the cue in the view ----------------------------------------------------------------------------------

// A point at infinity along dir (site frame), on the screen: CSS pixels, or null behind or far off it.
function onScreen(camera, dir, w, h) {
  const v = new THREE.Vector3(...three(scale(dir, 1e4)));
  const ahead = v.clone().applyQuaternion(camera.quaternion.clone().invert());
  if (ahead.z > -1) return null;
  v.project(camera);
  if (Math.abs(v.x) > 1.05 || Math.abs(v.y) > 1.05) return null;
  return [((v.x + 1) / 2) * w, ((1 - v.y) / 2) * h];
}

// The wings' slope on the screen, for a nose along fwd with its right wing along right.
function wingsAngle(camera, fwd, right, w, h) {
  const a = onScreen(camera, fwd, w, h), b = onScreen(camera, add(fwd, scale(right, 0.02)), w, h);
  return a && b ? Math.atan2(b[1] - a[1], b[0] - a[0]) : 0;
}

function drawViewCue(g, at, angle, colour, kind) {
  g.save();
  g.translate(at[0], at[1]);
  g.rotate(angle);
  g.strokeStyle = 'rgba(0, 0, 0, 0.6)'; g.lineWidth = 5;
  const draw = () => {
    if (kind === 'cue') {   // the director: a ring with wings
      g.beginPath(); g.arc(0, 0, 10, 0, Math.PI * 2); g.stroke();
      line(g, -34, 0, -10, 0); line(g, 10, 0, 34, 0);
    } else {   // the nose: a W, the waterline mark
      g.beginPath(); g.moveTo(-26, 0); g.lineTo(-13, 0); g.lineTo(-6.5, 9); g.lineTo(0, 0); g.lineTo(6.5, 9); g.lineTo(13, 0); g.lineTo(26, 0); g.stroke();
    }
  };
  draw();
  g.strokeStyle = colour; g.lineWidth = 2.5; draw();
  g.restore();
}

// ---- the path in the world ----------------------------------------------------------------------------

// The glide path's gates (fd-hud.js), as lines in the site frame's three.js axes from the start point: the
// mesh is placed from the eye each frame. Magenta, as the director's cues are; the distance shrinks them, so
// the path reads as a tunnel down to the runway.
function gatesMesh(gates) {
  const pos = [];
  for (const gate of gates) {
    for (let k = 0; k < 4; k++) for (const c of [gate.corners[k], gate.corners[(k + 1) % 4]]) pos.push(...three(c));
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  const lines = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: 0xff6ad5, transparent: true, opacity: 0.9, depthWrite: false, fog: false }));
  lines.frustumCulled = false;
  lines.visible = false;
  lines.name = 'glide path';
  return lines;
}

// ---- the feature (features.js) -------------------------------------------------------------------------

export const fd = {
  name: 'fd',
  mode: 'hand',

  init(ctx) {
    this.mode = loadMode();
    this.guide = new PilotGuide();
    ctx.fdAssist = null;
    this.geometry = ilsGeometry(validateAirport(KDFW), '17C', ctx.START);
    const hud = document.getElementById('hud');
    if (!hud) throw new Error('the page has no #hud for the flight director');
    this.canvas = document.createElement('canvas');
    this.canvas.id = 'fd-display';
    this.canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none';
    hud.prepend(this.canvas);
    this.g = this.canvas.getContext('2d');
    this.drawn = false;
    this.touch = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
    this.gates = gatesMesh(glidePathGates(this.geometry));
    ctx.near.add(this.gates);
    this.o = ctx.core.addBlock('fdo', '_oc_fd_out', '_oc_fd_out_len', FDO);
    this.chosen = null;   // the goal the person has said with the key: kept from one flight to the next
    // the goal's line, under the status line and its hint, in their box
    const box = document.getElementById('top');
    if (box) {
      const style = document.createElement('style');
      style.textContent = '#goal { font: 600 12px/1.35 ui-monospace, "SF Mono", Menlo, Consolas, "Liberation Mono", monospace; letter-spacing: 0.03em; text-shadow: var(--shadow); color: #e8eef4; }'
        + '#goal:empty { display: none; } #goal b { color: #ff6ad5; font-weight: 700; } #goal.act i { color: #ffb35c; font-style: normal; } #goal.no i { color: #ffb35c; font-style: normal; }'
        + '#goal.there i { color: #6fe08a; font-style: normal; } #goal i { font-style: normal; } #buttons button[data-cmd="goal"][aria-pressed="true"] { border-color: #ff6ad5; color: #ff6ad5; }'
        + `
          #fd-hands:not([hidden]) { display: flex; align-items: center; gap: 14px; margin: 4px 0 2px; font: 600 11px/1.2 var(--mono); color: #d9e4ed; }
          #fd-hands div { display: flex; align-items: center; gap: 6px; }
          #fd-hands span { position: relative; width: clamp(36px, 5vw, 78px); height: 4px; border-radius: 2px; background: #445062; }
          #fd-hands div:not(:nth-child(4)) span::before { position: absolute; content: ''; height: 8px; width: 1px; top: -2px; left: 50%; background: #98a9b9; }
          #fd-hands span i, #fd-hands span b { position: absolute; top: 50%; transform: translate(-50%,-50%); }
          #fd-hands span b { width: 2px; height: 14px; background: ${MAGENTA}; }
          #fd-hands span i { width: 8px; height: 8px; border-radius: 50%; background: ${CYAN}; box-shadow: 0 0 0 1px #0a111a; }
          #fd-hands .aligned i { box-shadow: 0 0 0 2px #6fe08a; }
          #fd-hands small { font: inherit; white-space: pre; }
          #fd-hands small i { color: ${CYAN}; font-style: normal; }
          #fd-hands small b { color: ${MAGENTA}; }
          @media (max-width: 719px), (pointer: coarse) { #fd-hands:not([hidden]) { display: none; } }
        `;
      document.head.append(style);
      this.line = document.createElement('div');
      this.line.id = 'goal';
      box.append(this.line);
      this.scales = handScales(box);
    }
    this.sync(ctx);
  },

  // The goal the page wants said: the person's, once they have said one; else none said (the director as it always was),
  // but at a start that is a place to fly about in, only flying: nothing of the director is in the way there.
  wanted() { return this.chosen !== null ? this.chosen : cardOf(scenes.current)?.play ? GOAL.none : GOAL.crew; },

  // The core computes the director only while it is wanted (oc_fd), and starts with it on at every reset.
  borrowView31(ctx) {
    const {guide,stunt}=this,fdAssist=ctx.fdAssist;
    this.guide=new PilotGuide();this.stunt=null;ctx.fdAssist=null;
    return ()=>{Object.assign(this,{guide,stunt});ctx.fdAssist=fdAssist};
  },

  sync(ctx) {
    if (ctx.box31?.flying) return; // the active recording owns director mode and goal
    const want = this.mode !== 'off' ? 1 : 0;
    if ((ctx.core.s.fdOn > 0.5 ? 1 : 0) !== want && typeof ctx.core.m._oc_fd === 'function') { ctx.core.m._oc_fd(want); ctx.core.read(); }
    // and it forgets the goal at every reset: said again
    if (this.o && Math.round(this.o.goal) !== this.wanted()) { ctx.core.m._oc_fd_goal(this.wanted()); ctx.core.read(); }
  },

  command(c, ctx) {
    if (c === 'goal') {
      this.chosen = nextGoal(this.wanted());
      this.sync(ctx);
      ctx.say(GOAL_SAID[this.chosen]);
      return true;
    }
    if(c==='fd-toggle13'){
      this.mode=this.mode==='off'?'always':'off';
      saveMode(this.mode);this.sync(ctx);ctx.say(FD_MODE_WORDS[this.mode]);return true;
    }
    if (c !== 'fd') return false;
    this.mode = FD_MODES[(FD_MODES.indexOf(this.mode) + 1) % FD_MODES.length];
    saveMode(this.mode);
    this.sync(ctx);
    ctx.say(FD_MODE_WORDS[this.mode]);
    return true;
  },

  update(ctx) {
    this.sync(ctx);
    const s = ctx.s;
    const v = ctx.core.tv, vectoring = v && v.flying > 0.5 && !(v.free > 0.5 && !(ctx.past > 0));   // its own instrument stands there, and the crew's guidance is for another law; free hands on their wing can follow it
    if (stunt(s)) this.stunt = s.t;
    const playing = this.mode !== 'always' && s.t >= this.stunt && s.t - this.stunt < CALM_S;   // by the flight's clock: a flight begun again has done none
    const hovering = Boolean(ctx.core.hover) && ctx.core.hover.on > 0.5;   // it goes nowhere, and there is nowhere to be shown the way to
    const dev = ilsDeviation(this.geometry, ctx.P, s.alt);
    const flying = Math.round(s.auto) === AUTO.off || (Math.round(s.auto) === AUTO.return && s.alt < 8000) || this.mode === 'always';
    const ils = this.mode !== 'off' && flying && !vectoring && !hovering && ilsShown(s, dev, this.geometry) ? dev : null;
    const o = this.o, goal = Math.round(o.goal), away = goal === GOAL.none && this.mode !== 'always';   // only flying: all of it is put away
    const said = goal !== GOAL.crew && goal !== GOAL.none;
    // the goal's line and its button
    const words = this.mode === 'off' ? null : goalLine(s, o, this.touch, ctx.input.hands);
    if (this.button === undefined) this.button = document.querySelector('#buttons button[data-cmd="goal"]');
    if (this.button && this.pressed !== said) { this.button.setAttribute('aria-pressed', said ? 'true' : 'false'); this.pressed = said; }
    const ilsSeen = away ? null : ils;
    const wanted = said || fdWanted(Boolean(cardOf(scenes.current)?.play), this.mode, ilsSeen);   // a street is no approach; a goal said is wanted anywhere
    // on the way into the Ring the autoland's instrument has the cues (autoland-view.js); and among mountains or low over the Gulf nobody wants the way to orbit, unless they have said so
    const shown = wanted && !away && fdShown(s, this.mode) && (!playing || said) && !vectoring && !hovering && !ctx.onApproach && (said || (!(ctx.range && ctx.range.among) && !ctx.atSea));
    const push = shown ? thrusterCue(s, o, 1) : null;   // near the Ring the cue is the small thrusters'
    // Advisory only. Free flight uses a different stick response and the deck has its own velocity
    // instrument. Never display a stale hand target through a pause, a jump or a guard intervention.
    const guide = ctx.fdAssist = shown && !push && !ctx.cityGuard?.active && !ctx.cityGuard?.hit && !ctx.state.skipping && !ctx.input.pads.quiet && !(ctx.core.deck?.onDeck > 0.5) ?
      this.guide.sample(s, o, ctx.input.hands, { guard: ctx.core.guard, warp: ctx.state.warp, free: !!s.ringRoll || v?.free > 0.5 }) : this.guide.reset();
    const key = guide && !this.touch && !ctx.input.pads.devices.length ?
      (guide.cutNow ? ' · X' : guide.beginRotation ? ' · tap S' : '') : '';
    const free = shown && (s.ringRoll || v?.free > 0.5) && !push && words?.tone === 'cue' && !o.hold && s.fdPhase !== FD_PH.orbit;
    const html = guide ? `<b>${said ? words.name : 'FD'}</b> <i>▸ ${guide.text}${key}</i>` :
      free ? `<b>${words.name}</b> <i>▸ Follow the bars · ${this.touch ? 'FREE off' : 'Shift-F'} for calm controls and hand cues</i>` :
      words ? `<b>GOAL · ${words.name}</b> <i>▸ ${words.next}</i>` : '';
    if (this.line && html !== this.lineHtml) {
      this.line.innerHTML = html;
      this.line.className = guide ? (guide.beginRotation || guide.cutNow ? 'act' : 'cue') : words?.tone || '';
      this.lineHtml = html;
    }
    this.scales?.(said ? guide : null);
    this.state = { shown, ils: ilsSeen };
    // the path in the world, placed from the eye like the field (main.js)
    const lit = 1 - (ctx.quiet || 0);   // for who flies by them, or might: not over the picture of somebody who only watches
    this.gates.visible = !!ilsSeen && lit > 0.02;
    this.gates.material.opacity = 0.9 * lit;
    if (ilsSeen) this.gates.position.set(...ctx.rel([0, 0, 0]));
    const w = window.innerWidth, h = window.innerHeight, dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (!shown && !ilsSeen) {
      if (this.drawn) { this.g.setTransform(1, 0, 0, 1, 0, 0); this.g.clearRect(0, 0, this.canvas.width, this.canvas.height); this.drawn = false; }
      return;
    }
    if (this.canvas.width !== Math.round(w * dpr) || this.canvas.height !== Math.round(h * dpr)) {
      this.canvas.width = Math.round(w * dpr);
      this.canvas.height = Math.round(h * dpr);
    }
    const g = this.g;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);
    // on a desk, at the foot of the screen, clear of the readouts; on a phone not at all: wherever there is room for its box there it
    // stood on the craft, and the director's marks in the view say the same
    const inReticle = push && ctx.VIEWS[ctx.state.view] === 'cockpit' && ctx.core.dock && ctx.core.dock.range < 2000;   // there the reticle carries the arrow
    if (push && !inReticle) {
      // the thrusters' box: on a desk where the ball stands; on a phone small, at the top, clear of the thumbs
      const small = w < 560 || this.touch, R = small ? 40 : Math.max(62, Math.min(92, Math.min(w, h) * 0.1));
      const cx = small ? w - 220 + R : w / 2, cy = small ? R + 100 : h - R - 46;   // on a phone at the right under the status box, off the middle of the view
      drawThrusters(g, cx, cy, R, thrusterCue(s, o, R), s, o);
    } else if (!push && w >= 560 && !this.touch) {
      const R = Math.max(62, Math.min(92, Math.min(w, h) * 0.1)), readouts = document.getElementById('readouts')?.getBoundingClientRect();
      const cy = h - R - (ilsSeen ? 70 : 46), clear = !(readouts && readouts.width > 0 && readouts.right + R + 40 > w / 2 - R - 22);
      const cx = clear ? w / 2 : Math.min(w - R - 150, readouts.right + R + 46), phase = Math.round(s.fdPhase);
      const cues = shown ? fdCues(s, R) : null;
      if (cues && said) cues.toPitch = -(R * (o.toPitch - s.pitch)) / (Math.abs(o.toPitch - s.pitch) + SOFT.pitch);   // as fdCues scales the bar itself
      drawPfd(g, cx, cy, R, s, cues, ilsSeen, { hand: ctx.input.hands.throttle, ilsId: this.geometry.id, air: phase >= FD_PH.coast && phase <= FD_PH.flare });
    }
    // in the view: where the director wants the nose, and the nose (near the Ring a hold flies the nose: no mark for it)
    if (shown && !push && ctx.VIEWS[ctx.state.view] !== 'from the Ring') {
      const want = directionAt(ctx.P, s.fdPitch, s.fdHdg, ctx.START.lat);
      const at = onScreen(ctx.camera, want, w, h), nose = onScreen(ctx.camera, ctx.axes.fwd, w, h);
      if (nose) drawViewCue(g, nose, wingsAngle(ctx.camera, ctx.axes.fwd, ctx.axes.right, w, h), INK, 'nose');
      if (at) {
        // the director's wings, banked as it asks: the right wing level, square to the nose, turned down about
        // the nose by the bank (the craft's top, unbanked, is the level wing crossed with the nose)
        const level = directionAt(ctx.P, 0, s.fdHdg + 90, ctx.START.lat), top = cross(level, want), b = s.fdBank * D2R;
        const right = [0, 1, 2].map((i) => level[i] * Math.cos(b) - top[i] * Math.sin(b));
        drawViewCue(g, at, wingsAngle(ctx.camera, want, right, w, h), MAGENTA, 'cue');
      }
    }
    this.drawn = true;
  },

  hud(ctx) {
    const st = this.state || { shown: false, ils: null };
    return fdLines(ctx.s, st.shown, st.ils, this.geometry ? this.geometry.id : '17C', window.innerWidth < 560);
  },
};
