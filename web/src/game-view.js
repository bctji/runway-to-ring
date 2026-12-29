// game-view.js — nerve beside the craft (orbit_nerve.h; game-nerve.js has the words): how many different acts the chain has, its points, the
// line it melts by, and each act as it is called; what was banked, or that the guard broke it. It stands off the craft's right wing and goes
// with it, never over it, and is not there while there is nothing to tell. The core keeps the score; this only shows it. MIT.

import * as THREE from 'three';
import { AUTO } from './core.js';
import { add, dot, scale, sub } from './frames.js';
import { markBoxes } from './game-mark.js';
import { CALLS_OUT, DONE_OUT, END, NERVE, NERVE_OUT, NerveNews, actWords, clearOf, keepBest, loadBest, points } from './game-nerve.js';

const CSS = `
  #nerve { position: absolute; left: 0; top: 0; width: 226px; padding: 8px 14px 9px; border-radius: 9px; background: linear-gradient(to right, rgba(5, 8, 13, 0.62), rgba(5, 8, 13, 0.4) 60%, rgba(5, 8, 13, 0.05)); pointer-events: none; will-change: transform; font-family: var(--sans); color: #fff; opacity: 0; transition: opacity 0.35s; text-shadow: 0 1px 2px rgba(0, 0, 0, 0.8); }
  #nerve.shown { opacity: 1; } #nerve.told { min-height: 89px; }
  #nerve .what { display: block; margin: 0 0 3px; font: 600 10px/1.2 var(--sans); letter-spacing: 0.16em; color: var(--target); }
  #nerve .times { display: flex; align-items: baseline; gap: 10px; }
  #nerve .times b { font: 300 46px/1 var(--sans); letter-spacing: -0.01em; transform-origin: 0 80%; }
  #nerve .times b:empty { display: none; }
  #nerve .times span { font: 500 19px/1 var(--mono); font-variant-numeric: tabular-nums; color: #dfe8f1; }
  #nerve .line { height: 2px; margin: 6px 0 3px; background: rgba(255, 255, 255, 0.22); }
  #nerve .line i { display: block; height: 100%; background: var(--target); transform-origin: 0 0; }
  #nerve .acts:not(:empty) { padding-top: 4px; } #nerve .acts { display: flex; flex-direction: column; gap: 3px; overflow: hidden; }
  #nerve .acts p { transition: opacity 0.4s; } #nerve .acts p.old { opacity: 0 !important; }
  #nerve .acts p { margin: 0; display: flex; gap: 8px; align-items: baseline; font: 600 12px/1.25 var(--sans); letter-spacing: 0.09em; white-space: nowrap; animation: called 0.22s ease-out; }
  #nerve .acts p i { font: 500 12px/1.25 var(--mono); font-style: normal; letter-spacing: 0; color: #cfdae6; }
  #nerve .acts p.again { font-weight: 500; color: #c3ced9; }
  #nerve .acts p:nth-child(2) { opacity: 0.62; } #nerve .acts p:nth-child(3) { opacity: 0.32; } #nerve .acts p:nth-child(n + 4) { display: none; }
  @keyframes called { from { transform: translateX(-14px); opacity: 0; } }
  #nerve.up .times b { animation: up 0.34s ease-out; }
  @keyframes up { 0% { transform: scale(1.65); color: var(--target); } 100% { transform: none; } }
  #nerve .over { position: absolute; left: 14px; top: 23px; font: 300 34px/1.1 var(--sans); opacity: 0; white-space: nowrap; }
  #nerve .over small { display: block; font: 600 12px/1.4 var(--sans); letter-spacing: 0.14em; }
  #nerve .over small.key { margin-top: 5px; font-weight: 500; letter-spacing: 0.02em; color: #dfe8f1 !important; }
  #nerve .over.banked { animation: banked 1.9s ease-out; } #nerve .over.banked small { color: var(--target); }
  @keyframes banked { 0% { opacity: 0; transform: translateY(16px); } 12% { opacity: 1; transform: none; } 70% { opacity: 1; transform: translateY(-8px); } 100% { opacity: 0; transform: translateY(-30px); } }
  #nerve .over.saved { animation: saved 1.9s ease-in; color: #9fb0a5; } #nerve .over.saved small { color: #6fe08a; letter-spacing: 0.04em; text-decoration: none; } #nerve .over.saved small.lost { color: #ff9a7a; letter-spacing: 0.14em; } #nerve .over.saved u { text-decoration: line-through; text-decoration-thickness: 1.5px; }
  @keyframes saved { 0% { opacity: 1; transform: none; } 45% { opacity: 1; transform: translateY(5px) rotate(1.2deg); } 100% { opacity: 0; transform: translateY(74px) rotate(7deg); } }
  @media (max-width: 760px), (max-height: 480px) { #nerve { width: 170px; } #nerve .times b { font-size: 34px; } #nerve .times span { font-size: 15px; } #nerve .acts p { font-size: 10.5px; } #nerve .over { font-size: 25px; } }
  @media (prefers-reduced-motion: reduce) { #nerve .acts p, #nerve.up .times b { animation: none; } }
  body.walking #nerve, body.replaying #nerve { visibility: hidden; }
`;
const LITTLE = 150;                 // points
const COMES = 0.3, GOES = 1.1, NEARER = 0.24, LOWER = 0.35, WIDER = 8;   // the eye while it runs: s to come in and to go back; how much nearer and lower, shares; and degrees of lens
const OFF = 46, WIDE = 9.6;   // CSS px between the wing's tip and the numbers; m from the craft's middle to that tip
const OVER = 150;              // px over the craft's middle, where a narrow screen has no room beside it; and no nearer the top than that
const UNDER = 66;             // px: and so much lower while the guard has the craft
const SMALL = 30, CORNER = 210;   // px: a craft whose wing is shorter than this on the screen is seen from far off, and the numbers stand in the picture's corner, so far over its foot, not in the sky beside a speck
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };

export const game = {
  name: 'game',

  init(ctx) {
    this.ctx = ctx;
    this.n = ctx.core.addBlock('nerve', '_oc_nerve_out', '_oc_nerve_out_len', NERVE_OUT);
    this.calls = ctx.core.addBlock('nerveCalls', '_oc_nerve_calls_out', '_oc_nerve_calls_out_len', CALLS_OUT);
    this.done = ctx.core.addBlock('nerveActs', '_oc_nerve_acts_out', '_oc_nerve_acts_out_len', DONE_OUT);
    this.news = new NerveNews();
    this.best = loadBest(() => window.localStorage);
    ctx.game = { on: false, near: 0, chain: 0, job: null };   // for whoever draws or sounds by it: whether it counts now, 0 to 1 how much it runs, and the chain's different acts; and the job being flown (game-log.js)
    document.head.append(el('style', { textContent: CSS }));
    this.box = el('div', { id: 'nerve' },
      (this.what = el('small', { className: 'what', textContent: 'NERVE' })), el('div', { className: 'times' }, (this.links = el('b')), (this.sum = el('span'))),
      el('div', { className: 'line' }, (this.line = el('i'))),
      (this.acts = el('div', { className: 'acts' })), (this.gone = el('div', { className: 'over' })));
    this.box.setAttribute('aria-hidden', 'true');
    this.still = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.keys = !(typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches);
    // What a chain came to has been read once its words have run out: the box goes with them, at once, and does not wait for the next picture to be told
    // so. Where a picture takes a second to draw, it stood there dark and empty for as long.
    this.gone.addEventListener('animationend', () => { this.until = 0; if (!this.chain) this.box.classList.remove('shown', 'told'); });
    document.getElementById('hud').append(this.box);
    this.ask(ctx);
  },

  // The core starts every flight with it off, so that a flight that never asks is what it always was. Asked here for each.
  ask(ctx) {
    const where = ctx.game && ctx.game.job && ctx.game.job.nerve === 'ring' ? NERVE.ring : NERVE.earth;   // about the Ring only in a job that asks for it (jobs.json): off in the approach to it otherwise
    if (Math.round(this.n.on) === where) return;
    ctx.core.m._oc_nerve(where);
    ctx.core.read();
    this.news.reset();
    this.clear();
  },
  slow(ctx) { this.ask(ctx); return Infinity; },   // before the core steps, each frame; it holds no time back

  command(c) { if (c === 'reset') this.again = (this.again || 0) + 1; return false; },   // whoever has begun again twice knows the key

  // While it runs the chase camera comes in behind the craft, lower, and its lens opens: walls go by faster at the edge of the picture. It goes back slowly.
  pose(ctx, base) {
    const hot = this.still || ctx.VIEWS[ctx.state.view] !== 'chase' || Math.round(ctx.s.auto) !== AUTO.off || document.body.classList.contains('ended') ? 0 : this.n.hot, dt = Math.min(0.1, ctx.dt || 0) * Math.min(1, ctx.state.warp);
    this.in = ctx.state.cut ? 0 : (this.in || 0) + (hot - (this.in || 0)) * (1 - Math.exp(-dt / (hot > (this.in || 0) ? COMES : GOES)));
    if (this.in < 0.004) { this.in = 0; return null; }
    const off = sub(base.eye, base.target), high = dot(off, base.up), fov = (base.fov || 60) + WIDER * this.in;
    this.lens = fov;
    ctx.camera.fov = fov;
    ctx.camera.updateProjectionMatrix();
    return { ...base, fov, eye: add(base.target, scale(add(off, scale(base.up, -high * LOWER * this.in)), 1 - NEARER * this.in)) };
  },

  clear() { this.acts.replaceChildren(); this.gone.className = 'over'; this.at = null; },

  update(ctx) {
    const n = this.n, byHand = Math.round(ctx.s.auto) === AUTO.off;
    for (const e of this.news.look(n, this.calls)) {
      if (ctx.ferry27?.branch?.active) continue;
      if (e.act) this.called(e);
      else this.ended(e);
    }
    for (const p of this.acts.children) if (ctx.now > Number(p.dataset.until)) { if (p.classList.contains('old')) p.remove(); else { p.classList.add('old'); p.dataset.until = ctx.now + 400; } }
    const links = Math.round(n.links), chain = n.sum > 0 && (links > 0 || !(ctx.now < (this.until || 0))), worth = links > 1 ? `×${links}` : '';   // what the last one came to is read first, unless the next has an act already
    if (this.links.textContent !== worth) this.links.textContent = worth;
    this.chain = chain;
    const sum = chain ? points(n.sum) : '';
    if (this.sum.textContent !== sum) this.sum.textContent = sum;
    this.line.style.transform = `scaleX(${chain ? Math.max(0, Math.min(1, n.left)).toFixed(3) : 0})`;
    this.line.parentNode.style.visibility = this.what.style.visibility = this.box.querySelector('.times').style.visibility = chain ? '' : 'hidden';
    if (!chain && this.acts.childElementCount && ctx.now > this.until) this.acts.replaceChildren();
    const on = byHand && (chain || ctx.now < (this.until || 0));
    if (this.box.classList.contains('shown') !== on) this.box.classList.toggle('shown', on);
    const told = ctx.now < (this.until || 0);
    if (this.box.classList.contains('told') !== told) this.box.classList.toggle('told', told);
    Object.assign(ctx.game, { on: Math.round(n.why) === 0 && n.on > 0.5, near: n.hot, chain: links });
    if (this.in > 0 && ctx.camera.fov !== this.lens) { ctx.camera.fov = this.lens; ctx.camera.updateProjectionMatrix(); }   // the sky's telescope has put its own back
    this.place(ctx);
  },

  // Where the dispatcher's words stand while they are said (game-log.js), for the numbers to keep clear of as they do of a mark: on a phone they are
  // put over the picture, where the numbers may be.
  said() {
    const e = this.radio ||= document.getElementById('radio');
    if (!e || !e.classList.contains('shown')) return [];
    const r = e.getBoundingClientRect();
    return r.width > 0 ? [[r.left, r.top, r.right, r.bottom]] : [];
  },

  called(e) {
    if (this.ctx.now < (this.until || 0)) { this.until = 0; this.gone.className = 'over'; }
    const p = el('p', { className: e.nth > 1 ? 'again' : '' }, actWords(e), el('i', { textContent: `+${points(e.worth)}` }));
    p.dataset.until = this.ctx.now + 3600;
    this.acts.prepend(p);
    while (this.acts.childElementCount > 4) this.acts.lastElementChild.remove();
    if (e.nth === 1) { this.box.classList.remove('up'); void this.box.offsetWidth; this.box.classList.add('up'); }
  },

  ended(e) {
    if (e.end === END.banked && e.worth < LITTLE) return;   // some seconds low over a field: it is in the bank, and not worth a word
    this.until = this.ctx.now + 1900;
    if (e.end === END.saved && this.at) this.at[1] += UNDER;   // the guard's own sign stands there now
    this.acts.replaceChildren();
    const saved = e.end !== END.banked, worth = points(e.worth);
    this.gone.className = 'over';
    this.gone.replaceChildren(...(saved ? [el('small', { className: 'lost', textContent: 'CHAIN LOST' }), el('u', { textContent: worth }), ...(e.end === END.saved ? [el('small', { textContent: 'the guard saved you' })] : [])]
      : [el('small', { textContent: e.worth > this.best ? 'BANKED · YOUR BEST' : 'BANKED' }), `+${worth}`]),
      ...((this.again || 0) < 2 && this.keys && e.worth >= 500 ? [el('small', { className: 'key', textContent: 'Backspace: again from the start' })] : []));
    void this.gone.offsetWidth;
    this.gone.classList.add(saved ? 'saved' : 'banked');
    if (!saved && e.worth > this.best) { this.best = e.worth; keepBest(this.best, () => window.localStorage); }
  },

  // Off the right wing's tip on the screen, whichever way the craft lies, or off the left one's where a small window has no room there; and inside the
  // picture. It follows a little late, so that it does not shake with the craft.
  place(ctx) {
    const { camera } = ctx, w = window.innerWidth, h = window.innerHeight, v = new THREE.Vector3(...ctx.rel(ctx.P));
    const far = v.length(), ahead = v.clone().applyQuaternion(camera.quaternion.clone().invert());
    if (ahead.z > -1) return;
    v.project(camera);
    const x = ((v.x + 1) / 2) * w, y = ((1 - v.y) / 2) * h, tip = (WIDE / far) * (h / 2) / Math.tan((camera.fov * Math.PI) / 360), box = this.box.offsetWidth || 230;
    const inside = ctx.VIEWS[ctx.state.view] === 'cockpit', { classList: on } = document.body, side = !this.keys || on.contains('clear') || on.contains('alone') ? 16 : 236;   // the buttons' panels stand at the right, where there is a mouse for them: a phone has none there, and the box hung half off its left edge
    const off = Math.max(tip, 84) + OFF, right = Math.min(x + off, w - side - box), left = x - off - box;
    const tight = !this.keys && right < x + off - OFF && !(left > 12);   // a phone held upright: no room beside the wing on either side, so over the nose, and under the numbers that stand at the top there
    const afar = tip < SMALL && this.keys && !inside;   // seen from the ground, or from the Ring
    const want = inside ? [w * 0.62, h * 0.3] : afar ? [w - side - box, h - CORNER] : [right < x + off - OFF && left > 12 ? left : right, Math.min(h - 210, Math.max(tight ? OVER : 70, y - (tight ? OVER : 62))) + (ctx.core.guard && ctx.core.guard.flying > 0.5 ? UNDER : 0)];
    const size = [box, this.box.offsetHeight || 74], marks = [...markBoxes(), ...this.said()], room = [70, h - 110], to = clearOf(want, size, marks, room);
    const k = this.at ? 1 - Math.exp(-Math.min(0.1, ctx.dt) / 0.09) : 1;
    this.at = clearOf(this.at && !ctx.state.cut ? this.at.map((p, i) => p + (to[i] - p) * k) : to, size, marks, room);   // and on its way there it goes round a mark, not through it
    this.box.style.transform = `translate(${this.at[0].toFixed(1)}px, ${this.at[1].toFixed(1)}px)`;
  },
};
