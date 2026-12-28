import { sourceText } from './i18n/dom20.js';
// The flight menu stays open over dawn until a flight is chosen. Its controls and the pilot's
// panels share the same command path. The held runway and help never advance the simulation. MIT.

import { autoland } from './autoland-view.js';
import { AUTO } from './core.js';
import { fd } from './fd-view.js';
import { KEYS, SHOWS, lit, offers, thumbs } from './front.js';
import { log } from './game-log.js';
import { JOBS } from './game-jobs.js';
import { coach } from './hud.js';
import { HELP_PAGES, HELP_TOUCH, HELP_TOUCH_PAGES, helpHtml } from './input.js';
import { RET_PH, canReturn } from './return-view.js';
import { PANELS as GROUPS, MENU_KEY, bindFlightControls, menuSpeed, nextPlayable, needsSoundGesture } from './welcome.js';
import { HAND_KEYS, tour } from './tour.js';

const SHORT = { 'Shift-0': '⇧0', Backspace: '⌫', 'Shift-C': '⇧C', 'Shift-G': '⇧G', 'Shift-T': '⇧T', 'Shift-Y': '⇧Y', Enter: '↵' };   // a key's name, where it must fit on a button
const QUIET_S = 6;                                               // so long with no hand on anything, a crew flying, and the readouts step back
const EVERY_MS = 150;                                            // how often what is shown is looked at again

export const front = {
  name: 'front',
  first: null,      // the title, while it stands
  waiting: null,    // the time as it ran before the help was opened: { warp }
  count: 0,         // the buttons arranged so far
  shownAt: -1e9,
  told: 0,

  init(ctx) {
    this.touch = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
    this.buttons = document.getElementById('buttons');
    if (!this.touch) bindFlightControls(document.getElementById('btn-controls'), document.body);
    this.help = document.getElementById('help');
    this.help.innerHTML = helpHtml(this.touch ? HELP_TOUCH_PAGES : HELP_PAGES, 'CONTROLS',
      this.touch ? 'Tap to close. MORE has the flight menu.' : 'Click Flight controls to open or close the panel. ] hides and restores the instruments. Home returns to the menu. H or Esc closes help.');
    this.help.addEventListener('click', () => this.help.classList.remove('shown'));
    document.getElementById('readouts').addEventListener('click', () => ctx.input.commands.push('numbers'));
    window.addEventListener('keydown', (e) => this.key(ctx, e), true);
    this.touchedAt = 0;
    for (const what of ['pointermove', 'pointerdown', 'keydown', 'wheel', 'focusin']) window.addEventListener(what, () => { this.touchedAt = performance.now(); this.quiet(false); }, { capture: true, passive: true });
    this.ctx = ctx;
    ctx.front = this;
    this.pressed(ctx.renderer.domElement);
    this.setup(ctx);
    queueMicrotask(() => this.show(ctx));   // the parts after this one add their buttons as they start
  },

  // ---- the title ---------------------------------------------------------------------------------------------------

  setup(ctx) {
    const title = this.title = document.getElementById('first');
    this.loading = title.querySelector('.wait');
    const params = new URLSearchParams(location.search);
    this.directSetup = params.has('sticks') && !['at', 'scene', 'challenge', 'job', 'tour', 'walk', 'bare'].some((k) => params.has(k));
    title.addEventListener('click', (e) => {
      const way = e.target.closest('[data-first]');
      if (!this.first || !way) return;
      e.stopPropagation();
      if (e.detail) way.blur();
      ctx.input.commands.push(way.dataset.first);
    });
    const sound = this.sound = document.getElementById('welcome-sound');
    const invite = this.invite = document.getElementById('sound-invite');
    // Window-level gestures normally wake sound before click. Use the state the player saw
    // at pointer-down so an initial click on Sound off cannot start it and instantly mute it.
    let mute = null;
    sound.addEventListener('pointerdown', () => { mute = ctx.sound.on; });
    sound.addEventListener('pointercancel', () => { mute = null; });
    sound.addEventListener('click', (e) => {
      ctx.sound.mute(e.detail && mute !== null ? mute : sound.getAttribute('aria-pressed') === 'true');
      mute = null;
      if (e.detail) sound.blur();
      this.sounds(ctx);
    });
    invite.addEventListener('click', () => {
      if (!ctx.sound.on) ctx.sound.mute(false);
      invite.blur();
      this.sounds(ctx);
    });
    this.bare = params.has('bare');
    title.dataset.ready = '1';
    if (document.body.classList.contains('first')) this.open(ctx);
    if (title.dataset.asked) {
      ctx.input.commands.push(title.dataset.asked);
      delete title.dataset.asked;
      title.querySelectorAll('.asked').forEach((b) => b.classList.remove('asked'));
    }
  },

  sounds(ctx) {
    if (!ctx.sound) return;
    const state = ctx.sound.state;
    if (this.first) {
      const on = ctx.sound.on, unavailable = state.startsWith('failed');
      const label = unavailable ? 'No audio' : on ? 'Sound on' : needsSoundGesture(state) ? 'Enable sound' : 'Sound off';
      const span = this.sound.querySelector('span');
      if (sourceText(span) !== label) span.textContent = label;
      if (this.sound.disabled !== unavailable) this.sound.disabled = unavailable;
      if (this.sound.getAttribute('aria-pressed') !== String(on)) this.sound.setAttribute('aria-pressed', String(on));
    }
    const invite = !this.first && !this.bare && needsSoundGesture(state);
    if (this.invite.hidden === invite) this.invite.hidden = !invite;
  },

  open(ctx) {
    const title = this.first = this.title;
    clearTimeout(this.fade);
    title.inert = false;
    title.classList.remove('going');
    document.body.classList.add('first');
    this.mine = this.teaching = false;
    this.touchedAt = performance.now();
    queueMicrotask(() => {   // once the log and sound have read this browser's choices
      this.sounds(ctx);
      const next = nextPlayable(JOBS, log.done, this.touch);
      const done = JOBS.filter((j) => log.done[j.id] && (!this.touch || j.touch)).length;
      if (!Object.keys(log.done).length || !next) return;
      const way = title.querySelector('[data-first="log"]');
      way.querySelector('b').textContent = 'Flight log';
      way.querySelector('span').textContent = done + ' flown · ' + (log.done[next.id] ? 'Retry ' : 'Next ') + next.name;
    });
  },

  // Use the normal scene change so a return from a job, an approach or a tour also
  // resets its replay, clocks and controls. Nothing reloads the page or its devices.
  home(ctx) {
    if (this.first || ctx.renderer.xr?.isPresenting) return;
    this.clear(false);
    this.help.classList.remove('shown');
    this.waiting = null;
    ctx.input.held.clear();
    if (ctx.walk?.v.on) ctx.walk.stop(null);
    ctx.command('scene-runway');
    if (ctx.opening) ctx.opening.last = -1;
    ctx.say('');
    this.open(ctx);
  },

  slow(ctx) {
    return menuSpeed(!!this.first, this.help.classList.contains('shown'), ctx.s.window);
  },

  // A tap on the runway dismisses the menu. A drag looks around as before.
  pressed(view) {
    let from = null;
    view.addEventListener('pointerdown', (e) => { from = [e.clientX, e.clientY]; });
    view.addEventListener('pointercancel', () => { from = null; });
    view.addEventListener('pointerup', (e) => {
      if (from && Math.hypot(e.clientX - from[0], e.clientY - from[1]) < 6) { this.leave(); this.clear(false); }
      from = null;
    });
  },

  // Keep actual flight notices available, but avoid covering the clean view with a restore announcement.
  // The same key, a tap on the view or opening another page brings the instruments back.
  clear(on) {
    if (on === document.body.classList.contains('clear')) return;
    document.body.classList.toggle('clear', on);
    // and the gates drawn in the air for a pilot to fly through, on a layer the camera does not see
    const path = autoland.path || {};
    for (const aid of [fd.gates, path.lines, path.pad]) if (aid) aid.layers.set(on ? 1 : 0);
  },

  leave() {
    const title = this.first;
    if (!title) return;
    this.first = null;
    document.body.classList.remove('first');
    if (title.contains(document.activeElement)) document.activeElement.blur();
    title.inert = true;
    title.classList.add('going');
    this.fade = setTimeout(() => title.classList.remove('going'), 340);
    this.touchedAt = performance.now();
  },

  // An open panel owns its keys. Otherwise the arrows choose a flight; Enter without
  // a selection remains the original First Light shortcut. Space still takes the stick.
  key(ctx, e) {
    if(ctx.atlas?.box.open||ctx.equipment?.dialog.open)return;
    if (e.ctrlKey || e.metaKey || e.altKey || ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) return;
    if (ctx.input.pads.quiet || document.getElementById('scenes')?.classList.contains('shown') || ctx.replay?.playing || ctx.autoland?.film?.on) return;
    if (e.key === MENU_KEY && !this.first && !ctx.renderer.xr?.isPresenting) {
      e.preventDefault();
      e.stopImmediatePropagation();
      if (!e.repeat) ctx.input.commands.push('menu');
      return;
    }
    if (e.key === 'Escape') {
      if (this.help.classList.contains('shown')) this.help.classList.remove('shown');
      else if (this.first) this.leave();
      else this.clear(false);
      return;
    }
    if (!this.first || this.help.classList.contains('shown')) return;
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (step) {
      e.preventDefault();
      e.stopImmediatePropagation();
      const ways = [...this.first.querySelectorAll('.landing, .practice-row button, .ways button, .tools button')].filter((b) => !b.disabled && b.getClientRects().length);
      const primary = this.first.querySelector('.landing');
      const at = ways.indexOf(document.activeElement);
      if (ways.length) (at < 0 ? primary : ways[(at + step + ways.length) % ways.length]).focus();
    } else if (e.key === 'Enter' && !this.first.contains(document.activeElement)) {
      e.preventDefault();
      e.stopImmediatePropagation();
      if (!e.repeat) {
        if (ctx.sound && needsSoundGesture(ctx.sound.state)) ctx.sound.mute(false);
        ctx.input.commands.push('log');
      }
    }
  },

  command(c, ctx) {
    if (c === 'menu') { this.home(ctx); return true; }
    if (c === 'pads' && this.directSetup && ctx.input.pads.quiet) {
      this.directSetup = false;
      this.open(ctx);   // Close from ?sticks also returns to the choices
    }
    if (this.first) {
      const browsing = document.getElementById('scenes')?.classList.contains('shown');
      // Moving a connected throttle during discovery is not a launch. The setup panel
      // reads the device itself, so its motion and buttons stay out of the flight.
      if (c === 'hand-throttle' || (ctx.input.pads.quiet && c !== 'pads')) return true;
      if (c === 'scenes' && !browsing) { ctx.input.commands.push('places'); return true; }
      if (c === 'log' && !Object.keys(log.done).length && !browsing) {
        ctx.input.commands.push(`job-${JOBS[0].id}`);
        return true;
      }
      const panel = ['help', 'pads', 'places', 'log', 'scenes', 'challenges', 'quality', 'sound', 'music'].includes(c);
      if (!panel) {
        this.mine = c === 'crew';
        this.leave();
        if (c === 'scene-approach') ctx.command('world-open');
      }
    }
    if (c !== 'help') this.help.classList.remove('shown');   // what was read is being done
    if (['scenes', 'challenges', 'tour', 'tour-landing', 'show'].includes(c) || c.startsWith('scene-') || c.startsWith('job-')) this.teaching = false;
    if (c === 'clear') { this.clear(!document.body.classList.contains('clear')); return true; }
    if (c === 'numbers') { this.clear(false); this.ctx.say(this.ctx.hud.numbers()); return true; }
    if (['help', 'scenes', 'log', 'places', 'challenges', 'pads', 'map', 'reset'].includes(c)) this.clear(false);
    return false;
  },

  // Secondary readouts and guidance can fade while watching the crew. This never
  // changes the visibility of the controls, the pilot's status or the guard.
  quiet(on, dt = 0) {
    const c = this.ctx, k = c.quiet || 0;
    c.quiet = on ? Math.min(1, k + dt / 1.4) : Math.max(0, k - dt / 0.3);
    const away = on && !this.touch;
    if (away !== document.body.classList.contains('quiet')) document.body.classList.toggle('quiet', away);
  },

  update(ctx) {
    const s = ctx.s, hands = ctx.input.hands, byHand = Math.round(s.auto) === AUTO.off;
    this.quiet(!byHand && !this.first && s.crashed === 0 && !this.help.classList.contains('shown') && performance.now() - this.touchedAt > QUIET_S * 1000, ctx.dt);
    if (this.loading) { this.loading.remove(); this.loading = null; }
    // Taken from the title, the craft is ready to go: it stands without the brakes, so that power is all it needs. And the
    // hint under the status line (hud.js, coach) is said aloud as it changes, until the craft is on its way up.
    if (this.mine && byHand) {
      if (s.onGround > 0.5) hands.brake = 0;
      this.teaching = true;
      this.taught = '';
    }
    this.mine = false;
    if (this.teaching) {
      const line = byHand && s.crashed === 0 ? coach(s, hands, this.touch) : '';
      if (line && line !== this.taught) ctx.say(this.taught ? line : `Your controls: ${line}`);
      this.taught = line || this.taught;
      if (!byHand || s.crashed > 0 || s.alt > 1500) this.teaching = false;
    }
    // The flight waits while the help is read.
    const reading = this.help.classList.contains('shown');
    if (reading && !this.waiting) {
      this.waiting = { warp: ctx.state.warp };
      ctx.state.warp = 0;
    } else if (!reading && this.waiting) {
      if (ctx.state.warp === 0) ctx.state.warp = this.waiting.warp;
      ctx.state.debt = 0;
      this.waiting = null;
    }
    // Hands on the flying keys, or on the screen's stick, while the crew flies: nothing comes of it, so say why. (A stick's
    // are answered by pads-view.js; the tour ends at a touch, and says so itself.)
    const pushing = [...ctx.input.held].some((k) => HAND_KEYS.has(k)) || ctx.input.touch.active || ctx.input.throttleDrag;
    if (this.toured && !tour.on) this.told = ctx.now + 6000;
    this.toured = tour.on;
    if (pushing && !this.first && !byHand && s.crashed === 0 && !tour.on && !reading && !(ctx.now < this.told) && !(ctx.core.dock && ctx.core.dock.docked > 0.5)) {
      ctx.say(`The crew has the controls: ${this.touch ? 'CREW' : 'Space'} takes them`);
      this.told = ctx.now + 12000;
    }
    if (ctx.now - this.shownAt >= EVERY_MS) this.show(ctx);
  },

  // ---- the buttons -------------------------------------------------------------------------------------------------

  // Each into its group, in the group's order; one no group names, at the end of the last, before MORE.
  arrange(all) {
    const named = new Set(Object.values(GROUPS).flat()), by = {};
    for (const b of all) (by[b.dataset.cmd] ||= []).push(b);
    const strays = [...all].filter((b) => !named.has(b.dataset.cmd));
    for (const [name, commands] of Object.entries(GROUPS)) {
      const group = this.buttons.querySelector(`[data-group="${name}"]`);
      for (const c of commands) {
        if (c === 'more') group.append(...strays);
        group.append(...(by[c] || []));
      }
    }
    for (const b of all) {
      const key = b.dataset.cmd === 'menu' ? MENU_KEY : KEYS[b.dataset.cmd];
      if (key && !this.touch) b.dataset.key = SHORT[key] || key;
      if (!b.title) b.title = this.words(sourceText(b), key);
    }
    this.count = all.length;
    this.there = new Set(all.map((b) => b.dataset.cmd));
  },

  // What a button does, in the help's words: over it, for a mouse that rests there.
  words(label, key) {
    const row = HELP_TOUCH.find(([k]) => k === label) || HELP_TOUCH.find(([k]) => k.split(' ')[0] === label.split(' ')[0]);
    return row ? `${row[1][0].toUpperCase()}${row[1].slice(1)}${key && !this.touch ? ` · ${key}` : ''}` : '';
  },

  show(ctx) {
    if (!this.buttons) return;
    this.shownAt = ctx.now;
    this.sounds(ctx);
    const all = this.buttons.getElementsByTagName('button');
    if (all.length !== this.count) this.arrange([...all]);
    const { s, dock, deck, ret } = ctx.core, hands = ctx.input.hands, skipping = ctx.state.skipping;
    const waits = Math.round(s.auto) === AUTO.return && ret && [RET_PH.wait, RET_PH.depart].includes(Math.round(ret.phase));
    const offered = offers(s, { dock, deck, home: !!ret && canReturn(s, ret, deck).ok, skips: !!waits,
      stepOut: !!deck && deck.onDeck > 0.5 && Math.round(s.auto) === AUTO.off && !!ctx.core.ringAir && ctx.core.ringAir.open > 0.5, walking: !!(ctx.walk && ctx.walk.v.on) });
    const on = lit(s, hands, { dock, skipping }), five = thumbs(s, offered, { deck, hands, there: (c) => this.there.has(c), again: !!(ctx.replay && ctx.replay.button && !ctx.replay.button.hidden) });
    for (const b of all) {
      const c = b.dataset.cmd, at = c === 'more' ? five.length : five.indexOf(c);
      if (GROUPS.crew.includes(c) && b.hidden === offered.has(c)) b.hidden = !offered.has(c);   // the others are their own parts' to hide
      if (SHOWS.includes(c) && b.getAttribute('aria-pressed') !== String(on.has(c))) b.setAttribute('aria-pressed', String(on.has(c)));
      if (b.classList.contains('quick') !== at >= 0) b.classList.toggle('quick', at >= 0);
      if (at >= 0 && b.dataset.at !== String(at)) { b.dataset.at = String(at); b.style.setProperty('--at', at); }
    }
    for (const group of this.buttons.children) {
      const bare = ![...group.children].some((b) => !b.hidden && b.dataset.cmd !== 'more');
      if (group.classList.contains('bare') !== bare) group.classList.toggle('bare', bare);
    }
    const time = this.buttons.querySelector('[data-group="view"]'), warp = ctx.state.warp;
    const name = skipping ? 'VIEW, TIME · SKIPPING' : this.waiting || warp === 1 ? 'VIEW AND TIME' : warp === 0 ? 'VIEW, TIME · STOPPED' : `VIEW, TIME · ${warp}×`;
    if (time && time.dataset.name !== name) time.dataset.name = name;
  },
};
