// game-mark.js — a mark in the sky on the screen: a ring about a place that is asked for, with how far it is, and at the picture's edge an arrow while
// it is out of sight. The challenges' next ring has it and a job's next place. MIT.

import * as THREE from 'three';
import { fmtDistance } from './hud.js';

const CSS = `
  .sky-mark { position: absolute; left: 0; top: 0; display: none; will-change: transform; }
  .sky-mark i { position: absolute; left: -11px; top: -11px; width: 18px; height: 18px; border: 2px solid var(--target); border-radius: 50%; box-shadow: 0 0 3px rgba(0, 0, 0, 0.8); }
  .sky-mark.off i { border-radius: 0; border-color: var(--target) var(--target) transparent transparent; transform: rotate(calc(var(--turn) + 45deg)); box-shadow: none; width: 14px; height: 14px; left: -8px; top: -8px; }
  .sky-mark span { position: absolute; left: 15px; top: -7px; font: 600 11px/1.2 var(--mono); color: var(--target); white-space: nowrap; text-shadow: var(--shadow); }
  .sky-mark.off span { left: 0; top: 14px; transform: translateX(-50%); }
`;
let styled = false;
const shown = new Set();   // those on the screen now
// Where each mark on the screen stands with its words, [left, top, right, bottom] in CSS px, by its place and the length of what it says (11 px of the
// page's mono is 6.7 wide): for whoever else writes into the picture, so as not to write through one (game-view.js). No layout is asked of the page for it.
export const markBoxes = () => [...shown].map((m) => { const wide = m.said.length * 6.7; return m.off ? [m.x - wide / 2 - 2, m.y - 12, m.x + wide / 2 + 2, m.y + 30] : [m.x - 13, m.y - 13, m.x + 17 + wide, m.y + 13]; });

// The panels an arrow at the picture's edge is not written through: the readouts, the line at the top, and what the radio says while it says it. Measured twice a
// second at the most, for a panel moves seldom. (A stranger saw "the deck · 1.09 km" across the readouts' first rows, and across the dispatcher's line.)
const PANELS = ['#readouts', '#top', '#radio'];
let panels = [], measured = -1e9;
function panelBoxes(now) {
  if (now - measured < 450) return panels;
  measured = now;
  panels = PANELS.map((q) => document.querySelector(q)).filter((e) => e && (e.id !== 'radio' || e.classList.contains('shown'))).map((e) => e.getBoundingClientRect()).filter((r) => r.width > 0 && r.height > 0).map((r) => [r.left, r.top, r.right, r.bottom]);
  return panels;
}
// Where an arrow with words `wide` px long, wanted at x, y, stands clear of those: moved up over a panel in the lower half of the picture, and down under one in the upper.
export function clearOfPanels(x, y, wide, boxes, h) {
  for (const [l, t, r, b] of boxes) if (x + wide / 2 + 4 > l && x - wide / 2 - 4 < r && y + 32 > t && y - 14 < b) y = (t + b) / 2 > h / 2 ? t - 34 : b + 16;
  return y;
}

export class SkyMark {
  constructor(root, id = '') {
    if (!styled) { styled = true; document.head.append(Object.assign(document.createElement('style'), { textContent: CSS })); }
    this.box = Object.assign(document.createElement('div'), { className: 'sky-mark', id });
    this.far = document.createElement('span');
    this.box.append(document.createElement('i'), this.far);
    root.append(this.box);
  }

  hide() { this.box.style.display = 'none'; shown.delete(this); }

  // at: the place, site frame, m; words: what stands before the distance, which is the craft's from it and not the eye's.
  show(ctx, at, words = '') {
    const w = window.innerWidth, h = window.innerHeight, v = new THREE.Vector3(...ctx.rel(at)), d = v.length();
    v.applyQuaternion(ctx.camera.quaternion.clone().invert());
    const k = h / 2 / Math.tan((ctx.camera.fov * Math.PI) / 360), z = Math.max(1, Math.abs(v.z));
    let x = (v.x * k) / z, y = (-v.y * k) / z;
    const far = Math.max(Math.abs(x) / (w / 2 - 88), Math.abs(y) / (h / 2 - 70)), off = v.z > -1 || far > 1;
    if (off) { const f = Math.max(far, 1e-6); x /= f; y /= f; }
    const said = `${words ? `${words} · ` : ''}${fmtDistance(ctx.P ? Math.hypot(ctx.P[0] - at[0], ctx.P[1] - at[1], ctx.P[2] - at[2]) : d)}`;
    this.box.style.display = 'block';
    this.box.classList.toggle('off', off);
    if (off) y = clearOfPanels(w / 2 + x, h / 2 + y, said.length * 6.7, panelBoxes(ctx.now || 0), h) - h / 2;
    if (off) this.box.style.setProperty('--turn', `${(Math.atan2(y, x) * 180) / Math.PI}deg`);
    this.box.style.transform = `translate(${(w / 2 + x).toFixed(1)}px, ${(h / 2 + y).toFixed(1)}px)`;
    Object.assign(this, { x: w / 2 + x, y: h / 2 + y, off, said });
    shown.add(this);
    if (this.far.textContent !== said) this.far.textContent = said;
  }
}
