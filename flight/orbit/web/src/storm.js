// storm.js — the Gulf's storm on the page (handoff/STORM.md): its cloud walked through and laid over the picture (storm-cloud.js), where the core says
// the storm is, lit by the hour's Sun and by its own lightning. Everything drawn is worked out from the core's readouts (orbit_storm.h), its shape
// numbers and its seed: the page has no storm of its own. MIT.

import { RE, dot, three, threeToEcef } from './frames.js';
import { ecefOf } from './sea-level.js';
import { StormCloud, FLASHES, THICK } from './storm-cloud.js';
import { StormRain } from './storm-rain.js';
import { CORE_RATE, SEEN_TO, SHAPE_OUT, STORM_OUT, flashesAt, inLevel, levelAt, placeIn, shapeOf } from './storm-level.js';
import { siteAxes } from './frames.js';

export const storm = {
  name: 'storm',
  cloud: null,

  init(ctx) {
    const m = ctx.core.m;
    for (const n of ['_oc_storm_out', '_oc_storm_shape_out', '_oc_storm_at']) if (typeof m[n] !== 'function') throw new Error(`the flight core has no storm (${n}): rebuild it`);
    this.k = ctx.core.addBlock('storm', '_oc_storm_out', '_oc_storm_out_len', STORM_OUT);
    this.shapeBlock = ctx.core.addBlock('stormShape', '_oc_storm_shape_out', '_oc_storm_shape_out_len', SHAPE_OUT);
    this.site = siteAxes(ctx.START.lat, ctx.START.lon);
    this.axes = threeToEcef(ctx.START.lat, ctx.START.lon);
    this.seen = false;
    this.flashes = [];
    ctx.storm = this;   // for whoever hears it, or flies a job in it
  },

  // The storm's shape as it is now (its bands have turned).
  get shape() { return shapeOf(SHAPE_OUT.map((n) => this.shapeBlock[n])); },

  make(ctx) {
    this.cloud?.dispose();
    this.cloud = new StormCloud(ctx.earth, ctx.quality.name);
    this.rain?.dispose();
    this.rain = new StormRain(ctx.quality.name);
    this.tier = ctx.quality.name;
    ctx.warmer?.also(this.asides(ctx));
  },

  // Made while nobody waits for it (features.js, ahead), wherever the craft is: so that whoever flies to the storm finds its shaders made.
  ahead(ctx) {
    const made = () => this.cloud && this.tier === ctx.quality.name;
    return !this.k || !(this.k.on > 0) || made() ? null : (function* () { if (!made()) this.make(ctx); }).call(this);
  },
  asides(ctx) { const screen = !ctx.pipeline.target; return this.cloud ? [...this.cloud.asides(ctx.camera, ctx.craft, screen), ...this.rain.asides(ctx.camera, screen)] : []; },

  update(ctx) {
    const k = this.k;
    this.seen = false;
    if (this.rain) this.rain.shown = 0;
    if (!(k.on > 0)) return;
    const L = this.level = levelAt(k.midLat, k.midLon), eye = ecefOf(ctx.cam, this.site), high = Math.hypot(...eye) - RE;
    const P = inLevel(L, eye), off = Math.acos(Math.min(1, P[2] / (RE + high))) * RE;
    // within sight: not over the eye's horizon by more than the storm is wide and tall
    const horizon = Math.sqrt(Math.max(0, high) * (2 * RE + high)) + Math.sqrt(16000 * (2 * RE + 16000));
    if (off > SEEN_TO || off > horizon + 262000) return;
    if (!this.cloud || this.tier !== ctx.quality.name) this.make(ctx);
    this.seen = true;
    const u = this.cloud.uniforms, S = this.S = this.shape, A = this.axes, t = ctx.s.t;
    u.uToStorm.value.set(dot(L.e, A.x), dot(L.e, A.y), dot(L.e, A.z), dot(L.n, A.x), dot(L.n, A.y), dot(L.n, A.z), dot(L.u, A.x), dot(L.u, A.y), dot(L.u, A.z));
    u.uEyeS.value.set(...P);
    const s3 = ctx.sunSite, sun = [0, 1, 2].map((i) => this.site.east[i] * s3[0] + this.site.north[i] * s3[1] + this.site.up[i] * s3[2]);
    u.uSunS.value.set(...inLevel(L, sun)).normalize();
    u.uStormA.value.set(S.rmax0, S.lean, S.top, S.wallIn);
    u.uStormB.value.set(S.wallWide, S.wallFlare, S.end, S.bands);
    u.uStormC.value.set(S.bandTan, S.bandWide, S.bandFrom, S.bandTo);
    u.uStormD.value.set(S.canopyWhole, S.canopyArm, S.moatIn, S.moatOut);
    u.uStormT.value.set(S.bandTurn, CORE_RATE * t, t);
    // lightning: the two that are brightest from where the eye is
    const all = this.flashes = [...(off < 400000 ? flashesAt(S, t, 0) : []), ...(this.staged || [])];   // staged: flashes put there for a picture (tools/storm.mjs)
    const lit = all.filter((f) => f.bright > 0).map((f) => { const at = placeIn(f.r, f.th, f.h), far = Math.hypot(at[0] - P[0], at[1] - P[1], at[2] - P[2]); return { at, far, w: 7 * f.bright, seen: f.bright / (1 + (far / 6000) ** 2) }; })
      .sort((a, b) => b.seen - a.seen).slice(0, FLASHES);
    u.uFlash.value.forEach((v, i) => { const f = lit[i]; if (f) v.set(f.at[0], f.at[1], f.at[2], f.w); else v.set(0, 0, 0, 0); });
    this.lit = lit;
    // the air about the eye, for what stands between it and the craft: as thick as the core says it is where the craft is
    const near = k.near > 0 && ctx.alt < 17000 ? THICK.cloud * k.cloud + THICK.rain * k.rain : 0;
    this.nearBy = near > 1e-5 ? { thick: near, light: [0.2, 0.22, 0.24].map((x) => x * ctx.earth.uniforms.uSunE.value) } : null;
    // the rain about the eye: as hard as the core says it rains where the craft is; it shines with what light there is in the murk, and with the lightning
    const s = ctx.s, D = Math.PI / 180, dim = (0.1 + 0.22 * Math.exp(-near * 250)) * (ctx.pipeline.target ? 1 : 0.45),   // (drawn straight to the canvas, at low, a line is its whole brightness)
       flash = lit.reduce((a, f) => a + f.w / (1 + (f.far / 2500) ** 2), 0) * 0.06;
    this.rain.update({ rain: k.near > 0 && off < 262000 ? k.rain : 0, t, fwd: three(ctx.axes.fwd), right: three(ctx.axes.right), down: three(ctx.axes.down), up: three(ctx.up), craft: ctx.rel(ctx.P), tas: s.tas, slip: [s.alpha * D, s.beta * D],
      light: [dim + 0.72 * flash, dim * 1.05 + 0.8 * flash, dim * 1.12 + flash], camera: ctx.camera, inside: ctx.VIEWS[ctx.state.view] === 'cockpit' });
  },

  // Over the finished picture, the frame's own target still bound.
  over(ctx) {
    if (!this.seen || !this.cloud) return;
    if (ctx.ready && !this.cloud.materials.every((m) => ctx.ready(m))) return;   // not waited for: left out until it is made
    this.cloud.draw(ctx.renderer, ctx.camera, this.nearBy, ctx.VIEWS[ctx.state.view] === 'cockpit' ? null : ctx.craft);
    if (!ctx.ready || this.rain.materials.every((m) => ctx.ready(m))) this.rain.draw(ctx.renderer, ctx.camera);
  },
};
