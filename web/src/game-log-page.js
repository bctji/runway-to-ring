// game-log-page.js — the log as one reads it: a page of the menu (scenes.js), a line for each job with its marks, and beside them the one the
// eye is on, told whole: its picture, what the dispatcher says, what is asked and what one may, and the best there has been of it. MIT.

import { JOBS, MARKS, clock, nerveOf, numberOf } from './game-jobs.js';
import { nextPlayable } from './welcome.js';
import { points } from './game-nerve.js';
import { drawArt } from './scenes-art.js';

export const LOG_CSS = `
  #scenes .log { display: grid; grid-template-columns: minmax(0, 1.05fr) minmax(0, 1fr); gap: 0 26px; align-items: start; }
  #scenes .log[hidden] { display: none; }
  #scenes .log ol { list-style: none; margin: 0; padding: 0; }
  #scenes .log .line { display: grid; grid-template-columns: 34px minmax(0, 1fr) auto; gap: 0 10px; align-items: center; width: 100%; box-sizing: border-box; text-align: left; padding: 9px 10px 9px 6px; cursor: pointer; color: var(--ink); background: none; border: 0; border-top: 1px solid rgba(200, 214, 230, 0.17); font: 13px/1.35 var(--sans); }
  #scenes .log li:last-child .line { border-bottom: 1px solid rgba(200, 214, 230, 0.17); }
  #scenes .log .line i { font: 300 21px/1 var(--sans); font-style: normal; color: #8e9cab; text-align: right; font-variant-numeric: tabular-nums; }
  #scenes .log .line b { display: block; font: 500 16.5px/1.25 var(--sans); color: #fff; }
  #scenes .log .line small { font: 12.5px/1.35 var(--sans); color: var(--dim); }
  #scenes .log .line:hover, #scenes .log .line.on { background: linear-gradient(to right, rgba(255, 179, 92, 0.13), rgba(255, 179, 92, 0)); }
  #scenes .log .line.on i { color: var(--target); }
  #scenes .log .line:focus-visible { outline: none; box-shadow: inset 2px 0 0 var(--target); }
  #scenes .marks { display: flex; gap: 6px; }
  #scenes .marks u { width: 11px; height: 11px; border-radius: 50%; border: 1.4px solid rgba(255, 255, 255, 0.4); box-sizing: border-box; }
  #scenes .marks u.on { background: var(--target); border-color: var(--target); }
  #scenes .log .one { background: rgba(9, 13, 20, 0.72); border-radius: 8px; overflow: hidden; }
  #scenes .log .one canvas { display: block; width: 100%; aspect-ratio: 16 / 6.4; background: #05080d; }
  #scenes .log .one > div { padding: 13px 18px 16px; }
  #scenes .log .one h3 { margin: 0; font: 300 27px/1.15 var(--sans); color: #fff; }
  #scenes .log .one h4 { margin: 2px 0 9px; font: 12.5px/1.4 var(--mono); color: var(--target); }
  #scenes .log .one p { margin: 0 0 11px; font: 14px/1.5 var(--sans); color: #dbe3ec; text-wrap: pretty; }
  #scenes .log .one ul { list-style: none; margin: 0 0 13px; padding: 0; display: grid; gap: 3px; font: 13px/1.4 var(--sans); color: #c6d0db; }
  #scenes .log .one li { display: grid; grid-template-columns: 62px 1fr; gap: 8px; } #scenes .log .one li em { font-style: normal; color: var(--dim); }
  #scenes .log .one .go { display: flex; align-items: center; gap: 14px; }
  #scenes .log .one .go button { font: 600 14.5px/1.2 var(--sans); color: #1a1206; background: var(--target); border: 0; border-radius: 6px; padding: 10px 16px; cursor: pointer; }
  #scenes .log .one .go button:focus-visible { outline: 2px solid #fff; outline-offset: 2px; }
  #scenes .log .one .go kbd { font: 600 11px/1.2 var(--mono); margin-left: 8px; opacity: 0.7; }
  #scenes .log .one .go span { font: 12.5px/1.4 var(--sans); color: var(--dim); }
  .caps { display: flex; flex-wrap: wrap; gap: 5px 16px; font: 13px/1.4 var(--sans); color: #c6d0db; } .caps span { white-space: nowrap; }
  .caps kbd { display: inline-block; min-width: 11px; margin-right: 4px; padding: 2px 5px; text-align: center; font: 600 11.5px/1.25 var(--mono); color: #fff; border: 1px solid rgba(255, 255, 255, 0.42); border-radius: 4px; }
  #scenes .log .one .caps { margin: 0 0 14px; } #scenes .log .one p.how { margin: -6px 0 12px; font-size: 13px; color: var(--target); }
  @media (max-width: 860px) { #scenes .log { grid-template-columns: minmax(0, 1fr); gap: 14px; } #scenes .log .one { order: -1; } }
  @media (max-height: 720px) { #scenes .log .one canvas { aspect-ratio: 16 / 3.7; } #scenes .log .one > div { padding: 10px 18px 12px; } #scenes .log .one p { margin-bottom: 8px; } #scenes .log .one ul { margin-bottom: 9px; } #scenes .log .one .caps { margin-bottom: 11px; } }
  @media (max-height: 560px) { #scenes .log .one canvas { display: none; } #scenes .log .line { padding: 5px 8px 5px 4px; } }
`;
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
// What it is flown by: its keys, or on a phone a sentence; and there, that it cannot be.
export const NO_TOUCH = 'This one wants a keyboard or a pad.';
export const capsOf = (job, touch) => (touch ? el('div', { className: 'caps', textContent: job.touch || NO_TOUCH })
  : el('div', { className: 'caps' }, ...job.keys.map(([keys, does]) => el('span', {}, ...keys.split(' ').map((k) => el('kbd', { textContent: k })), ` ${does}`))));
const discs = (mark) => {
  const box = el('span', { className: 'marks' }, ...[1, 2, 3].map((k) => el('u', { className: mark >= k ? 'on' : '' })));
  box.setAttribute('role', 'img');
  box.setAttribute('aria-label', mark ? MARKS[mark].toLowerCase() : 'not done yet');
  return box;
};

export class LogPage {
  // push: a command given, as a button would (input.commands)
  constructor(push, touch) {
    this.push = push;
    this.touch = touch;
    this.lines = JOBS.map((job) => {
      const marks = el('span');
      const button = el('button', { type: 'button', className: 'line' }, el('i', { textContent: String(numberOf(job)) }), el('span', {}, el('b', { textContent: job.name }), el('small', { textContent: job.where })), marks);
      button.dataset.job = job.id;
      const barred = this.touch && !job.touch;
      if (barred) button.querySelector('small').textContent = 'Requires a keyboard or gamepad';
      button.addEventListener('focus', () => this.tell(job));
      button.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') this.tell(job); });
      // a tap on a phone first tells of it, and the button there begins it; a click with a mouse, which has read it, begins
      button.addEventListener('click', (e) => { e.stopPropagation(); if (barred || (this.touch && this.told !== job)) this.tell(job); else this.push(`job-${job.id}`); });
      return { button, marks, job };
    });
    this.one = el('div', { className: 'one' });
    this.el = el('div', { className: 'log' }, el('ol', {}, ...this.lines.map((l) => el('li', {}, l.button))), this.one);
  }

  // The marks as they stand, and the job to go on with told.
  refresh(done, at = null) {
    this.done = done;
    for (const l of this.lines) l.marks.replaceChildren(discs(done[l.job.id] ? done[l.job.id].mark : 0));
    this.told = null;
    this.tell(at || nextPlayable(JOBS, done, this.touch));
    return this.lines.find((l) => l.job === this.told);
  }

  tell(job) {
    if (this.told === job) return;
    this.told = job;
    for (const l of this.lines) l.button.classList.toggle('on', l.job === job);
    const best = this.done && this.done[job.id], canvas = el('canvas', { width: 1, height: 1 });
    canvas.setAttribute('aria-hidden', 'true');
    const asked = job.asks.filter((q) => q.must !== undefined || q.keep).map((q) => q.words), may = job.asks.filter((q) => q.may || q.kept).map((q) => q.words);
    const begin = el('button', { type: 'button' }, best ? 'Fly it again' : 'Fly it', ...(this.touch ? [] : [el('kbd', { textContent: 'Enter' })]));
    begin.addEventListener('click', (e) => { e.stopPropagation(); this.push(`job-${job.id}`); });
    this.one.replaceChildren(canvas, el('div', {}, el('h3', { textContent: job.name }), el('h4', { textContent: `${job.where} · ${job.minutes} minutes` }), el('p', { textContent: job.text.join(' ') }),
      el('ul', {}, el('li', {}, el('em', { textContent: 'to do' }), asked.join(', ')), ...may.map((w, i) => el('li', {}, el('em', { textContent: i ? '' : 'if you like' }), w))), ...(nerveOf(job) ? [el('p', { className: 'how', textContent: nerveOf(job) })] : []), capsOf(job, this.touch),
      el('div', { className: 'go' }, ...(this.touch && !job.touch ? [] : [begin]), el('span', { textContent: best ? `${MARKS[best.mark]} · best ${clock(best.t)}${best.nerve > 0 ? ` · nerve ${points(best.nerve)}` : ''}` : '' }))));
    this.canvas = canvas;
    this.draw();
  }

  draw() {
    const c = this.canvas, dpr = Math.min(2, window.devicePixelRatio || 1), w = Math.round(c.clientWidth * dpr), h = Math.round(c.clientHeight * dpr);
    if (w < 8 || h < 8 || (c.width === w && c.height === h)) return;
    c.width = w;
    c.height = h;
    const g = c.getContext('2d');
    if (g) drawArt(this.told.art || this.told.scene, g, w, h);
  }
}
