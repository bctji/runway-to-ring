// shore.js — the island on the page (core/orbit_shore.h, handoff/OCEAN.md): made in steps while nobody waits for it, from the core's own ground; laid
// where the core has it each frame; and the eye kept out of its sand. MIT.

import { RE, add, dot, scale, siteAxes, sub, three } from './frames.js';
import { ecefOf, onLevel, toSite } from './sea-level.js';
import { TO_SHORE } from './sea-level.js';
import { SHORE, SHORE_OUT } from './shore-level.js';
import { builtBoxes } from './shore-built.js';
import { frame, latticeOf, meshOf } from './shore-land.js';
import { ShoreView } from './shore-view.js';

const SIGHT = 60000;             // m from its foot: nearer than this it is drawn
const AT_ONCE = 7000;            // and nearer than this it is made whole before the next picture, for whoever is put down there
const A_FRAME = 3;               // ms of a frame for its making
const HIGH = 5200;               // m up: over this the globe's own sea stands for the Gulf (sea.js), and its island is not seen
const EYE_OVER = 1.6;            // m: the eye is kept so far over the sand

export const shore = {
  name: 'shore',
  view: null,

  init(ctx) {
    const m = ctx.core.m;
    for (const n of ['_oc_shore_by', '_oc_shore_at', '_oc_shore_out', '_oc_shore_boxes_out']) if (typeof m[n] !== 'function') throw new Error(`the flight core has no island (${n}): rebuild it`);
    this.k = ctx.core.addBlock('shore', '_oc_shore_out', '_oc_shore_out_len', SHORE_OUT);
    const b = m._oc_shore_boxes_out() / 8;
    this.boxes = builtBoxes(Array.from(m.HEAPF64.subarray(b, b + m._oc_shore_boxes_out_len())));
    this.site = siteAxes(ctx.START.lat, ctx.START.lon);
    const F = this.F = frame(), foot = toSite(F.foot, this.site);
    this.foot = [foot[0], foot[1], foot[2] - RE];
    this.ways = [F.x, F.y, F.z].map((v) => three(toSite(v, this.site)));
    ctx.shore = this;
  },

  // The lattice once, and the mesh for the tier: in steps.
  *making(ctx) {
    if (!this.lattice) this.lattice = yield* latticeOf((a, b) => ctx.core.m._oc_shore_by(a, b));
    const tier = ctx.quality.name, mesh = yield* meshOf(this.lattice, tier), water = ctx.sea.water.uniforms;
    this.view?.dispose();
    this.view = new ShoreView(ctx.earth.uniforms, water, mesh, tier, this.lattice, this.boxes);
    this.view.group.visible = false;
    ctx.near.add(this.view.group);
  },
  // So many milliseconds more of that; all of it, for who stands there now. True once it is made for this tier and this water.
  make(ctx, ms = Infinity) {
    if (this.failed || !ctx.sea || !ctx.sea.water) return false;
    if (this.view && this.view.tier === ctx.quality.name && this.view.water === ctx.sea.water.uniforms) return true;
    const began = performance.now();
    try {
      this.maker ||= this.making(ctx);
      do if (this.maker.next().done) { this.maker = null; return true; } while (performance.now() - began < ms);
    } catch (e) { this.maker = null; this.failed = `The island cannot be drawn: ${e.message || e}`; }
    return false;
  },
  // Made while nobody waits for it, a step a frame (features.js, ahead), wherever the craft is.
  ahead(ctx) { const done = () => this.failed || (this.view && this.view.tier === ctx.quality.name && ctx.sea.water && this.view.water === ctx.sea.water.uniforms); return done() || this.maker || !ctx.sea.water ? null : (function* () { while (!this.make(ctx, A_FRAME) && !this.failed) yield; }).call(this); },
  status() { return this.failed ? { line: this.failed, hint: '' } : null; },

  // The ground under a point of the site frame, as the core has it, m over the sphere; far under where the island is not.
  groundUnder(ctx, p) { return ctx.core.m._oc_shore_at(...onLevel(ecefOf(p, this.site))); },

  // The eye over the sand, whoever placed it.
  pose(ctx, base, { up }) {
    const off = sub(base.eye, this.foot);
    if (Math.hypot(...off) > 12000) return null;
    const e = ecefOf(base.eye, this.site), high = Math.hypot(...e) - RE, low = this.groundUnder(ctx, base.eye) + EYE_OVER;
    if (high >= low) return null;
    return { ...base, eye: add(base.eye, scale(up, low - high)) };
  },

  update(ctx) {
    const rel = sub(this.foot, ctx.cam), far = Math.hypot(...rel), seen = far < SIGHT && ctx.alt < HIGH && dot(ecefOf(ctx.cam, this.site), this.site.up) > 0;
    if (!seen) { if (this.view) this.view.group.visible = false; return; }
    const made = this.make(ctx, far < AT_ONCE ? Infinity : A_FRAME);
    if (!this.view) return;
    this.view.group.visible = made && ctx.sea.water.mesh.visible;
    if (!this.view.group.visible) return;
    const [x, y, z] = this.ways;
    this.view.place(x, y, z, three(rel), three(ctx.sunSite), ((ctx.camera.fov * Math.PI) / 180) / ctx.renderer.domElement.height);
    const m = ctx.core.m, t = ctx.s.t, level = (a, b) => { const al = SHORE.at + a; return m._oc_sea_level_at(al * TO_SHORE[0] + b * TO_SHORE[1], al * TO_SHORE[1] - b * TO_SHORE[0], t); };
    this.view.live(t, level, ctx.renderer.domElement.height / (2 * Math.tan((ctx.camera.fov * Math.PI) / 360)), ctx.renderer.getPixelRatio());
  },
};
