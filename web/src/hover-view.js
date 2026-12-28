// hover-view.js — the hover on the page (orbit_hover.h): by 6, wherever that is not the Ring's deck's hold, and by the HOVER button. The same
// again, and it flies away. While it has the craft a lever let go goes back to its middle, where neither up nor down is asked; and
// a ring on the ground shows where it stands, or will stand were the stick let go now, amber where something solid has the last word. hover-hud.js
// has the words. MIT.

import * as THREE from 'three';
import { transferLever12 } from './systems12.js';
import { AUTO, SAS } from './core.js';
import { deckHoldMakesSense } from './deck-hud.js';
import { HOVER, HOVER_NO, HOVER_OUT, MIDDLE, REFUSED, hoverChanges, hoverLines, hoverSays, hoverStatus, overGround } from './hover-hud.js';
import { leverBack } from './ring-fly.js';

const RINGS = { r: 7, wide: 0.55, high: 0.35 };   // m: the mark, its line, and how far over the ground it lies
const LOOKS = { free: 0x9fe0c4, near: 0xffb45e };

function mark() {
  const paint = (opacity) => new THREE.MeshBasicMaterial({ color: LOOKS.free, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide, fog: false, toneMapped: false });
  const group = new THREE.Group(), ring = new THREE.Mesh(new THREE.RingGeometry(RINGS.r - RINGS.wide, RINGS.r, 48).rotateX(-Math.PI / 2), paint(0.75));
  const dot = new THREE.Mesh(new THREE.CircleGeometry(0.7, 20).rotateX(-Math.PI / 2), paint(0.75));
  const line = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1, 6, 1, true).translate(0, 0.5, 0), paint(0.28));
  group.add(ring, dot, line);
  group.renderOrder = 6;
  group.visible = false;
  group.frustumCulled = false;
  return { group, ring, dot, line };
}

export const hover = {
  name: 'hover',

  init(ctx) {
    this.h = ctx.core.addBlock('hover', '_oc_hover_out', '_oc_hover_out_len', HOVER_OUT);
    this.touch = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
    this.was = { on: false, phase: 0, lasts: 0, why: 0 };
    this.mark = mark();
    ctx.near.add(this.mark.group);
    const buttons = document.getElementById('buttons'), beside = document.getElementById('btn-hands') || document.getElementById('btn-tv') || document.getElementById('btn-sas');
    if (!buttons) return;
    const style = document.createElement('style');
    style.textContent = '#buttons button[data-cmd="hover"][aria-pressed="true"] { border-color: #9fe0c4; color: #9fe0c4; }';
    document.head.append(style);
    const b = document.createElement('button');
    b.type = 'button';
    b.id = 'btn-hover';
    b.dataset.cmd = 'hover';
    b.textContent = 'HOVER';
    b.title = 'Hover: it comes to a stand by itself, and holds; again, and it flies away (6)';
    b.setAttribute('aria-pressed', 'false');
    b.addEventListener('click', (e) => { ctx.command('hover'); e.stopPropagation(); });
    (beside ? beside.parentNode : buttons).insertBefore(b, beside ? beside.nextSibling : null);
    this.button = b;
  },

  // 6 is a hold wherever the craft is: the deck's at the Ring (deck-view.js), and this one everywhere else.
  command(c, ctx) {
    if (c !== 'hover' && c !== 'sas5') return false;
    const s = ctx.core.read(), h = this.h;
    if (deckHoldMakesSense(s, ctx.core.dock)) { if (c === 'hover') ctx.command('sas5'); return c === 'hover'; }
    if (h.on > 0.5 && Math.round(h.phase) !== HOVER.away) {
      const down = Math.round(h.phase) === HOVER.down;
      ctx.core.m._oc_hover(0);
      if (!down) ctx.input.hands.gear = false;
      ctx.core.read();
      ctx.say(down ? 'The hover is off: on its wheels' : 'Flying away');
      return true;
    }
    const hands = ctx.input.hands, was = { throttle: hands.throttle, gear: hands.gear };
    if (!(s.onGround > 0.5)) hands.gear = false;   // the hover puts the wheels out itself
    const asks = () => { ctx.core.controls(hands); const has = ctx.core.m._oc_hover(1) > 0; ctx.core.read(); return has; };
    let has = asks();
    if (!has && Math.round(h.why) === HOVER_NO.crew) {   // one touch, whoever flies; and the crew is let go only for a hover there will be
      ctx.core.auto(AUTO.off);
      ctx.core.sas(SAS.hold);
      has = asks();
    }
    if (!has) {
      Object.assign(hands, was);
      ctx.say(REFUSED[Math.round(h.why)] || REFUSED[HOVER_NO.wreck]);
      return true;
    }
    if (ctx.input.throttleBy !== 'lever') hands.throttle = MIDDLE;
    ctx.say(hoverSays(h, s.onGround > 0.5, this.touch));
    return true;
  },

  update(ctx) {
    const h = this.h, s = ctx.core.s, input = ctx.input, phase = Math.round(h.phase), now = { on: h.on > 0.5, phase, lasts: h.lasts, why: Math.round(h.why) };
    const word = hoverChanges(this.was, now, h, s, this.touch);
    if (word) ctx.say(word);
    if (now.on) {
      if (!input.throttleBy && input.hands.throttle !== MIDDLE && phase !== HOVER.away) input.throttleBy = 'keys';   // whatever set it before the hover had it
      leverBack(input, ctx.dt, { onDeck: phase === HOVER.down });
      if (phase === HOVER.down) input.hands.gear = true;   // it stands on them, whoever has it next
      else if (this.was.phase === HOVER.down) input.hands.gear = false;
    } else if (this.was.on && Math.round(s.auto) === AUTO.off && input.throttleBy !== 'lever') {
      input.hands.throttle = s.onGround > 0.5 ? 0 : s.equipment12 ? transferLever12(s) : Math.max(0.3, Math.min(1, s.throttle));
      input.throttleBy = null;
    }
    this.was = now;
    ctx.heightOver = now.on && phase >= HOVER.settle && phase !== HOVER.away ? Math.max(0, h.height) : null;   // HEIGHT among the readouts is the hover's while it has the craft (hud.js, few)
    const lamp = String(now.on && phase !== HOVER.away);
    if (this.button && this.button.getAttribute('aria-pressed') !== lamp) this.button.setAttribute('aria-pressed', lamp);
    this.marks(ctx, now.on && phase >= HOVER.settle && phase !== HOVER.down && phase !== HOVER.away && s.crashed < 0.5);
  },

  marks(ctx, shown) {
    const { group, ring, dot, line } = this.mark, h = this.h;
    group.visible = shown && ctx.VIEWS[ctx.state.view] !== 'cockpit';
    if (!group.visible) return;
    const at = ctx.rel([h.spotE, h.spotN, h.spotU + RINGS.high]), up = Math.max(0.1, ctx.P[2] - h.spotU - 3);
    group.position.set(...at);
    line.scale.set(1, up, 1);
    const far = Math.max(1, Math.hypot(...at) / 160);   // far off it is drawn larger, so that it is seen
    ring.scale.setScalar(far);
    dot.scale.setScalar(far);
    const color = h.near > 0.5 ? LOOKS.near : LOOKS.free;
    for (const o of [ring, dot, line]) o.material.color.setHex(color);
  },

  going(ctx) { return this.h.on > 0.5 ? overGround(this.h, ctx.up) : null; },   // standing, it goes nowhere, and there is no mark
  hud() { return hoverLines(this.h, window.innerWidth < 560); },
  status(ctx) { return hoverStatus(this.h, ctx.core.s, this.touch); },
};
