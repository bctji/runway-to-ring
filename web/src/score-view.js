// score-view.js — the score's switch on the page: MUSIC, or Shift-Y. It is off until asked for, for a flight is its own music and not
// everyone wants another; but the tour has it, being a thing to be watched, unless it has been put off. A chain of nerve's figure and the few notes of coming nearer
// (score-near.js) are there without being asked for, until music is put off. What was chosen is
// remembered. score.js composes it, score-play.js plays it, and it sounds through the page's sound (sound-bus.js): with SOUND off
// there is none. MIT.

import { Conductor } from './score-play.js';
import { joinSound } from './sound-bus.js';
import { tour } from './tour.js';

const SAVED = 'orbit.music';

export const score = {
  name: 'score',
  chosen: null,          // true or false once someone has said; null: in the tour alone

  init(ctx) {
    try { const v = localStorage.getItem(SAVED); this.chosen = v === 'on' ? true : v === 'off' ? false : null; } catch { /* a host may refuse storage */ }
    const asked = new URLSearchParams(location.search).get('music');
    if (asked !== null) this.chosen = asked !== 'off' && asked !== '0';
    joinSound({
      name: 'score', always: true,
      build: (bus) => { this.conductor = new Conductor(bus); },
      frame: (bus, c) => this.conductor.frame(c, this.wanted(), this.chosen !== false),
    });
    const grid = document.getElementById('buttons'), beside = document.getElementById('btn-sound') || document.getElementById('btn-help');
    if (grid) {
      const b = document.createElement('button');
      Object.assign(b, { type: 'button', id: 'btn-music', textContent: 'MUSIC', title: 'A quiet score, composed as the flight goes (Shift-Y)' });
      b.dataset.cmd = 'music';
      b.addEventListener('click', (e) => { ctx.input.commands.push('music'); e.stopPropagation(); });
      b.hidden = typeof matchMedia === 'function' && matchMedia('(pointer: coarse) and (max-width: 620px)').matches;   // a phone held up has no room for one more: there the tour has it, and ?music
      (beside ? beside.parentNode : grid).insertBefore(b, beside ? beside.nextSibling : null);
      this.button = b;
    }
    window.addEventListener('keydown', (e) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || !e.shiftKey || (e.target && e.target.tagName === 'INPUT')) return;
      if (e.code === 'KeyY' || e.key === 'Y') this.command('music', ctx);   // at once, as Y is: on foot the flight's commands wait, and the score does not
    });
    this.show();
  },

  wanted() { return this.chosen === null ? tour.on : this.chosen; },

  command(c, ctx) {
    if (c !== 'music') return false;
    this.chosen = !this.wanted();
    try { localStorage.setItem(SAVED, this.chosen ? 'on' : 'off'); } catch { /* nowhere to keep it */ }
    ctx.say(!this.chosen ? 'Music off' : ctx.sound && !ctx.sound.on ? 'Music on, once SOUND is' : 'Music on: a quiet score, where the flight leaves room for one');
    this.show();
    return true;
  },

  update() { this.show(); },

  show() {
    const on = this.wanted();
    if (this.button && this.shown !== on) { this.shown = on; this.button.setAttribute('aria-pressed', on ? 'true' : 'false'); }
  },
};
