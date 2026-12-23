// autoland-view.js — the autoland on the page (orbit_autoland.h): AUTOLAND (Shift-C), which opens the Ring first where it
// may; the path standing in the sky; the eye behind the craft as it comes down the wheel, or beside the pad, or in the
// cockpit following the pad down; and what it says. The words are autoland-hud.js's, the geometry autoland-math.js's, the
// path's drawing autoland-path.js's. MIT.

import { AUTO } from './core.js';
import { AL_PH, AUTOLAND_OUT, autolandCommand, autolandLines, autolandStatus, byHand, engagedText, onApproach, refusedText, wavedText } from './autoland-hud.js';
import { approachEye, cockpitLook, overPad, ringFrame, smooth, standEye, velocityOver } from './autoland-math.js';
import { SkyPath } from './autoland-path.js';
import { DECK } from './deck-hud.js';
import { moveEye } from './eye.js';
import { add, dot, scale, sub, unit } from './frames.js';
import { WORLD, ringAir } from './ring-air.js';
import { sky } from './sky.js';

const GLIDE_S = 2.4;   // s of the watcher's time for the eye to go from one view's place to the approach's, and back

const CSS = `
body.approach #fpm, body.approach #target { display: none !important; }
`;

export const autoland = {
  name: 'autoland',

  init(ctx) {
    this.o = ctx.core.addBlock('autoland', '_oc_autoland_out', '_oc_autoland_out_len', AUTOLAND_OUT);
    this.touch = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
    this.path = new SkyPath();
    ctx.ring.spin.add(this.path.group);
    const style = document.createElement('style');
    style.textContent = CSS;
    document.head.appendChild(style);
    const land = document.getElementById('btn-deck'), world = document.getElementById('btn-world');
    if (land) {   // AUTOLAND before LAND DECK, and OPEN RING beside it
      const b = document.createElement('button');
      b.type = 'button';
      b.id = 'btn-autoland';
      b.dataset.cmd = 'autoland';
      b.textContent = 'AUTOLAND';
      b.addEventListener('click', (e) => { ctx.input.commands.push('autoland'); e.stopPropagation(); });
      land.parentNode.insertBefore(b, land);
      if (world) land.parentNode.insertBefore(world, land);
    }
    this.seen = { phase: Math.round(this.o.phase), waved: Math.round(this.o.waved), auto: Math.round(ctx.core.s.auto) };
    this.share = 0;      // how far the eye has gone over to the approach's view
    this.shown = 0;      // and how far the path has come up
    this.side = 0;
  },

  command(c, ctx) {
    if (c !== 'autoland') return false;
    const core = ctx.core, s = core.read(), act = autolandCommand(s, this.o, core.ringAir, core.dock, core.deck, this.touch);
    if (act.action === 'none') { ctx.say(act.say); return true; }
    const opened = act.action === 'open' && ringAir.set(ctx, WORLD.open);
    core.auto(AUTO.autoland);
    if (Math.round(core.s.auto) !== AUTO.autoland) {   // refused: the Ring as it was, and why
      const why = refusedText(this.o.refused, { s: core.s, al: this.o, touch: this.touch });
      if (opened) ringAir.set(ctx, WORLD.roofed);
      ctx.say(why || 'The core did not take the autoland, and gave no reason');
      return true;
    }
    ctx.say(engagedText(core.s, this.o, { opened, touch: this.touch }));
    return true;
  },

  // Whether the approach is what is looked at: being flown, or just landed by.
  watching(ctx) {
    const d = ctx.core.deck;
    return onApproach(ctx.s, this.o) || (Math.round(this.o.phase) === AL_PH.landed && !!d && d.onDeck > 0.5 && ctx.s.crashed === 0);
  },

  update(ctx) {
    const s = ctx.s, al = this.o, dt = ctx.dt, phase = Math.round(al.phase), flying = onApproach(s, al), watching = this.watching(ctx);
    if (phase !== this.seen.phase || Math.round(al.waved) !== this.seen.waved) {
      if (phase === AL_PH.waveoff && this.seen.phase !== AL_PH.waveoff) ctx.say(`Waved off: ${wavedText(al.waved) || 'off the approach'}. It stops over the air, and takes the pad from there`);
      this.seen.phase = phase;
      this.seen.waved = Math.round(al.waved);
    }
    // where the craft is over the wheel
    const F = ringFrame(s), place = F.place(ctx.P), pad = al.pad >= 0 ? Math.round(al.pad) : 1;
    if (watching && !this.side) this.side = dot([s.sunE, s.sunN, s.sunU], [s.ringAxE, s.ringAxN, s.ringAxU]) < 0 ? -1 : 1;   // the Sun's side of the approach
    if (!watching && this.share === 0) this.side = 0;
    this.view(ctx, { F, place, pad, watching, dt });
    // the path in the sky
    this.shown = step(this.shown, flying && phase !== AL_PH.waveoff ? 1 : 0, dt / 1.5);
    this.path.aim(pad);
    const down = 1 - smooth(DECK.gate, DECK.hover, al.height), tall = ctx.renderer.domElement.height;
    this.path.update({
      at: al.toGo, shown: this.shown, t: ctx.now / 1000, pixel: (2 * Math.tan((ctx.camera.fov * Math.PI) / 360)) / Math.max(1, tall) * ctx.renderer.getPixelRatio(),
      ratio: ctx.renderer.getPixelRatio(), near: phase >= AL_PH.hover && phase <= AL_PH.landed ? Math.max(0.4, down) : 0,
    });
    document.body.classList.toggle('approach', watching);
  },

  // The eye, by the view asked for (V): behind the craft, in the cockpit, or from the deck beside the pad.
  view(ctx, { F, place, pad, watching, dt }) {
    const s = ctx.s, al = this.o, view = ctx.VIEWS[ctx.state.view], look = ctx.input.look;
    this.share = step(this.share, watching ? 1 : 0, dt / GLIDE_S);
    if (this.share === 0 || sky.telescope || s.crashed > 0) return;
    const share = smooth(0, 1, this.share), at = (e) => [F.point(e.eye), F.point(e.target), F.fromRing(e.up)];
    if (view === 'chase') {
      const e = approachEye({ place, velocity: velocityOver(place, ctx.core.deck), pad, toGo: al.toGo, side: this.side || 1 }, look);
      moveEye(ctx, ...at(e), share);
    } else if (view === 'from the Ring') {
      const e = standEye({ place, pad, side: this.side || 1 }, look);
      moveEye(ctx, ...at(e), 1);
      ctx.camera.fov = e.fov;   // sky.js puts it back each frame before this
      ctx.camera.updateProjectionMatrix();
    } else if (Math.abs(look.az) < 0.02) {   // the cockpit, looking where the pilot has not turned it
      const up = scale(ctx.axes.down, -1), way = cockpitLook(ctx.axes.fwd, up, unit(sub(F.point(overPad(pad, 0, 0)), ctx.cam)), al.toGo);
      moveEye(ctx, ctx.cam, add(ctx.cam, scale(way, 100)), up, share);
    }
  },

  hud(ctx) { return autolandLines(ctx.s, this.o, window.innerWidth < 560); },

  status(ctx) { return ctx.core.deck ? autolandStatus(ctx.s, this.o, ctx.core.deck, this.touch) : null; },
};

// v toward to, by at most d.
function step(v, to, d) { return v < to ? Math.min(to, v + d) : Math.max(to, v - d); }
export { byHand };
