// hands-view.js — free hands on the page (orbit_tv.h, oc_hands): the switch, by Shift-F, the button or ?hands=calm, remembered
// in this browser; its status line; and the view shaken where the wing begins to let go. A person's hands are free from the
// first second in the air; the core starts every flight with calm ones, so that a flight that never asks is what it always
// was, and they are asked for here for each. hands-hud.js has the words, without a browser. MIT.

import { AUTO } from './core.js';
import { add, cross, length, scale, sub, unit } from './frames.js';
import { challenges } from './challenges-view.js';
import { Chase, HANDS, KEPT, SWITCHED, buffet, handsFor, handsSay, handsStatus, stall, wantedHands } from './hands-hud.js';
import { LIFTS, hoverLifts, hoverWay } from './hover-hud.js';
import { ret } from './return-view.js';
import { wayInBody } from './tv-hud.js';

function kept() { try { return localStorage.getItem(KEPT); } catch { return null; } }
function keep(law) { try { localStorage.setItem(KEPT, law === HANDS.free ? 'free' : 'calm'); } catch { /* private browsing: kept for this visit only */ } }

export const hands = {
  name: 'hands',
  want: HANDS.free,

  init(ctx) {
    if (!ctx.core.tv) throw new Error('free hands before thrust vectoring: its readouts are not there yet');
    const has = (q) => typeof matchMedia === 'function' && matchMedia(q).matches;
    this.touch = has('(pointer: coarse)');
    this.still = has('(prefers-reduced-motion: reduce)');
    this.want = wantedHands(typeof location === 'undefined' ? '' : location.search, kept(), this.touch);
    this.was = { free: false, past: '' };
    this.told = false;
    this.chase = new Chase();
    this.lifted = 0;
    const buttons = document.getElementById('buttons'), beside = document.getElementById('btn-tv') || document.getElementById('btn-sas');
    if (buttons) {
      const style = document.createElement('style');
      style.textContent = '#buttons button[data-cmd="hands"][aria-pressed="true"] { border-color: #ffd9a0; color: #ffd9a0; }';
      document.head.append(style);
      const b = document.createElement('button');
      b.type = 'button';
      b.id = 'btn-hands';
      b.dataset.cmd = 'hands';
      b.textContent = 'FREE';
      b.title = 'Free hands: a fighter\'s stick, with no limit on any angle; off, a calm one (Shift-F)';
      b.setAttribute('aria-pressed', String(this.want === HANDS.free));
      b.addEventListener('click', (e) => { ctx.command('hands'); e.stopPropagation(); });
      (beside ? beside.parentNode : buttons).insertBefore(b, beside ? beside.nextSibling : null);
      this.button = b;
    }
    this.ask(ctx);
  },

  ask(ctx) {
    const task = challenges.task ? challenges.task.id : '';
    if (task !== this.task) { this.task = task; this.asked = false; }
    const law = handsFor(this.want, task, this.asked);
    if (Math.round(ctx.core.tv.hands) === law) return;
    ctx.core.m._oc_hands(law);
    ctx.core.read();
  },
  slow(ctx) { this.ask(ctx); return Infinity; },   // before the core steps, each frame; it holds no time back

  command(c, ctx) {
    if (c === 'reset' || c === 'scenes') this.told = false;
    if (c !== 'hands') return false;
    this.want = Math.round(ctx.core.tv.hands) === HANDS.free ? HANDS.calm : HANDS.free;   // from what they are now, whoever chose it
    this.asked = true;
    keep(this.want);
    this.ask(ctx);
    this.told = true;
    const local=ctx.core.ringAir?.inside>.5;
    ctx.say(local&&this.want===HANDS.free?'Free hands · A / D roll · W / S pitch':SWITCHED[this.want]);
    return true;
  },

  update(ctx) {
    const t = ctx.core.tv, now = { free: t.free > 0.5, past: stall(t, ctx.s) };
    const word = this.told ? '' : handsSay(this.was, now, this.touch);
    if (word) { ctx.say(word); this.told = true; }
    this.was = now;
    const lamp = String(Math.round(t.hands) === HANDS.free);
    if(this.button){
      if(this.button.getAttribute('aria-pressed')!==lamp)this.button.setAttribute('aria-pressed',lamp);
      const active=ctx.s.ringRoll && !ctx.cityGuard?.active && !ctx.cruise?.active;
      const title=active?'Free roll active · A / D roll · W / S pitch · Shift+F for calm':
        ctx.core.ringAir?.inside>.5?'Free hands preference · Free pitch and roll in manual wing flight · Deck hold uses translation':
        'Free hands · Fighter controls in flight (Shift+F)';
      if(this.button.title!==title)this.button.title=title;
    }
  },

  // The chase camera's eye carried along with the craft while free hands have it, and while the guard has it from them; along the hover's
  // way while that has it (hover-hud.js), lifted to see the ground it stands over; and when they let go, brought back to where the page has
  // it. Then the buffet: the picture shaken against the eye.
  pose(ctx, base, { axes, P, up }) {
    const t = ctx.core.tv, s = ctx.core.s, guard = ctx.core.guard, h = ctx.core.hover, hovers = Boolean(h) && h.on > 0.5 && s.crashed < 0.5;
    const mine = hovers || s.crashed < 0.5 && Math.round(s.auto) === AUTO.off && (t.free > 0.5 || (Math.round(t.hands) === HANDS.free && t.on < 0.5 && s.onGround < 0.5 && guard && guard.flying > 0.5 && !!this.chase.dir && s.gear < 0.5));
    const dt = Math.min(0.25, Math.max(0, s.t - (this.at ?? s.t)));   // by the flight's own time: stopped, the picture stands, and slowed it goes slowly
    this.at = s.t;
    let seen = base;
    if (ctx.VIEWS[ctx.state.view] !== 'chase' || s.ringRange < 2e5 || s.crashed > 0 || !ctx.state.heading || (!hovers && Math.round(s.auto) === AUTO.off && t.on > 0.5)) { this.chase.clear(); this.lifted = 0; }
    else if (mine || this.chase.dir) {
      const w = wayInBody(s.alpha, s.beta), way = add(add(scale(axes.fwd, w[0]), scale(axes.right, w[1])), scale(axes.down, w[2]));
      const to = hovers ? hoverWay(h, up) : mine ? (s.tas > 25 ? unit(way) : axes.fwd) : ctx.state.heading;
      this.chase.step(to, mine && !hovers ? scale(axes.down, -1) : up, up, dt, ctx.state.heading);
      this.lifted += ((hovers ? hoverLifts(h) : 0) - this.lifted) * (1 - Math.exp(-dt / 0.9));
      if (!mine && this.lifted < 0.002 && this.chase.level(ctx.state.heading, up)) { this.chase.clear(); this.lifted = 0; }
      else {
        const look = ctx.input.look;
        seen = this.chase.eye(P, { az: look.az, el: look.el + this.lifted, dist: look.dist });
        seen.target = add(seen.target, scale(up, -LIFTS.down * (this.lifted / LIFTS.most)));
        const high = Math.hypot(seen.eye[0], seen.eye[1], seen.eye[2] + 6371000) - 6371000;
        if (high < 2) seen.eye = add(seen.eye, scale(up, 2 - high));   // never under the ground
      }
    }
    const shaken = this.shaken(t, s, seen);
    return shaken || (seen === base ? null : seen);
  },

  shaken(t, s, base) {
    if (this.still || !(t.free > 0.5) || !(t.shake > 0.01) || !base || s.crashed > 0) return null;
    const [across, up] = buffet(s.t, t.shake), to = sub(base.target, base.eye), far = length(to), side = unit(cross(to, base.up));
    return { ...base, target: add(base.target, add(scale(side, across * far), scale(base.up, up * far))) };
  },

  status(ctx) { return handsStatus(ctx.core.tv, ctx.s, ctx.input.hands, { touch: this.touch, home: ret.homeward }); },
};
