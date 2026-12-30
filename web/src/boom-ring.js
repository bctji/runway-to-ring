// boom-ring.js — the sound barrier inside the wheel, on the page (boom-wheel.js has what it is): the two blows through the picture and the ear as the craft
// goes through Mach 1 in the Ring's air, by the Earth's own blows (boom-view.js, struckBy); the rings its shells run over the floor, which the land draws
// (ring-ground.js); and the boom that has been round the wheel the other way, met again. A word of each in the status line. MIT.

import { airOf } from './boom-math.js';
import { boom } from './boom-view.js';
import { ROUND, WheelBoom } from './boom-wheel.js';
import { scale, sub, unit } from './frames.js';
import { floorOf } from './ring-fly.js';
import { ringView } from './ring-view.js';

export const RINGS = 4;   // drawn at once (ring-ground.js)

export const boomRing = {
  name: 'boomRing',
  init() { this.wheel = new WheelBoom(); this.travel = 0; this.was = null; this.rings = []; },

  borrowView31(ctx) {
    const {wheel,travel,was,rings}=this,previous=ctx.boomRings;
    this.init();ctx.boomRings=this.rings;
    return ()=>{Object.assign(this,{wheel,travel,was,rings});ctx.boomRings=previous};
  },

  update(ctx) {
    const s = ctx.s, b = ctx.core.boom, ra = ctx.core.ringAir, d = ctx.core.deck;
    if (!b || !ra || !d) return;
    const inside = ra.open > 0.5 && ra.inside > 0.5;
    // the way flown along the floor, from the deck's measure of where the craft is round it
    if (this.was !== null && inside) { let by = d.sectorS - this.was; if (by > ROUND / 2) by -= ROUND; if (by < -ROUND / 2) by += ROUND; this.travel += by; }
    this.was = inside ? d.sectorS : null;
    const at = ringView.craft.at, things = this.wheel.step({ t: s.t, crossings: b.crossings, crossUp: b.crossUp > 0.5, sound: b.sound, inside, travel: this.travel, going: d.along, src: [at.x, at.y, at.z], air: airOf(b.crossQbar, d.height) });
    for (const e of things) {
      if (e.kind === 'said') ctx.say(e.words);
      else if (ctx.state.warp <= 2 && !ctx.state.skipping) {
        // from the craft, where its shocks stand; or from along the floor, the way the craft goes or the other
        const f = ctx.P ? floorOf(s, ctx.P) : null, way = f ? scale(f.spin, Math.sign(d.along) || 1) : [1, 0, 0];
        const from = e.from === 'here' ? sub(ctx.P, ctx.cam) : scale(unit(way), e.from === 'ahead' ? 400 : -400);
        boom.struckBy(ctx, { t: s.t, k: e.k, which: e.which, from, aboard: ctx.VIEWS[ctx.state.view] === 'cockpit' });
      }
    }
    this.rings = this.wheel.rings(s.t).slice(0, RINGS);
    ctx.boomRings = this.rings;   // for the land's picture (ring-view.js hands them on)
  },
};
