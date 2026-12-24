// opening-view.js — the first shot on the page (opening.js): the eye's place while the craft waits on 17C behind the title,
// and its way round behind the craft when that goes, or when a person takes it. Chase view only, and only at the start:
// whoever drags the view, or asks for another, has their own at once. For a browser that asks for less motion the eye
// keeps still, and then is behind the craft at a cut. MIT.

import { AUTO } from './core.js';
import { between } from './eye.js';
import { front } from './front-view.js';
import { OPENING, REST, eased, lensBetween, openingPose, openingShare } from './opening.js';

const LENS = 60;   // degrees: the page's own (main.js)

export const opening = {
  name: 'opening',
  share: 0,
  start: null,     // where the craft stood as the shot began
  last: -1,        // the flight's time a frame ago

  init(ctx) {
    ctx.opening = this;
    this.calm = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  },

  pose(ctx, base, { P }) {
    const s = ctx.s, look = ctx.input.look, chase = ctx.VIEWS[ctx.state.view] === 'chase';
    const still = s.onGround > 0.5 && s.tas < 0.5, begins = still && s.t < 1 && (s.t < this.last || this.last < 0);
    this.last = s.t;
    if (begins && chase) { this.start = [...P]; this.share = 1; }
    if (!(this.share > 0)) return null;
    const turned = Math.abs(look.az - REST.az) > 1e-3 || Math.abs(look.el - REST.el) > 1e-3 || Math.abs(look.dist - REST.dist) > 0.05;
    const leapt = Math.abs(look.az - REST.az) > 0.15 && !look.dragging;   // set, not dragged: another part's or a tool's, and a cut
    const crew = Math.round(s.auto) === AUTO.crew, titled = Boolean(front.first);
    if (!chase || leapt || s.crashed > 0 || ctx.state.skipping || s.t > 60) { this.share = 0; return null; }
    this.share = openingShare(this.share, ctx.dt * Math.max(1, ctx.state.running || 1), { held: titled || (crew && s.t < OPENING.stays), taken: turned || !crew });
    if (this.calm && this.share < 1) this.share = 0;
    if (!(this.share > 0)) return null;
    const own = openingPose(this.calm ? 0 : s.t, P, ctx.camera.aspect, this.start), k = eased(this.share);
    if (k >= 1) return own;
    return { ...between(base, own, k), fov: lensBetween(base.fov || LENS, own.fov, k) };
  },
};
