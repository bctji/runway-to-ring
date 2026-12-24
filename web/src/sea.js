// sea.js — the Gulf on the page: the water that moves (sea-water.js), made when the eye first comes near it, and laid under the eye each frame
// from the core's own waves; and the eye kept out of it. MIT.

import * as THREE from 'three';
import { add, dot, scale, siteAxes, three, unit } from './frames.js';
import { FANS, GREAT, REACH, SEA_OUT, alongShore, crestAhead, ecefOf, fanFor, frameAt, onLevel, phasesAt, ripples } from './sea-level.js';
import { Water, heightsDrawn } from './sea-water.js';

const MARGIN = 65000;          // m past where the waves are gone: the water is made when the eye comes so near, for that is as far out as it is laid
const SEEN = [3200, 5200];    // m up: over the first the globe's own sea begins to stand for it, and over the second does
const EYE_OVER = 1.6;         // m: the eye is kept so far over the water under it

export const sea = {
  name: 'sea',
  water: null,

  init(ctx) {
    const m = ctx.core.m;
    for (const n of ['_oc_sea_waves_out', '_oc_sea_at', '_oc_wave']) if (typeof m[n] !== 'function') throw new Error(`the flight core has no sea (${n}): rebuild it`);
    this.k = ctx.core.addBlock('sea', '_oc_sea_out', '_oc_sea_out_len', SEA_OUT);
    const at = m._oc_sea_waves_out() / 8, n = m._oc_sea_waves_out_len();
    this.waves = Float64Array.from(m.HEAPF64.subarray(at, at + n));
    this.ripples = ripples();
    this.site = siteAxes(ctx.START.lat, ctx.START.lon);
    this.at = [1e9, 1e9];
    ctx.sea = this;   // for whatever must stand clear of the water, or on it
  },

  // Lets the great wave go, to be at the platform in so many seconds; 0 takes it away. Whether the core took it.
  letGo(ctx, seconds) {
    const did = ctx.core.m._oc_wave(seconds) === 1;
    ctx.core.read();
    return did;
  },

  // The water's height under a point of the site frame now, as the core has it, m over the sphere.
  under(ctx, p) {
    const e = ecefOf(p, this.site), r = Math.hypot(...e);
    return ctx.core.m._oc_sea_at((Math.asin(e[2] / r) * 180) / Math.PI, (Math.atan2(e[1], e[0]) * 180) / Math.PI);
  },

  // The eye over the waves, whoever placed it, and never in one.
  pose(ctx, base, { up }) {
    if (ctx.s.alt > 400 || !(this.k.near > 0)) return null;
    const e = ecefOf(base.eye, this.site), high = Math.hypot(...e) - 6371000, low = this.under(ctx, base.eye) + EYE_OVER;
    if (high >= low) return null;
    return { ...base, eye: add(base.eye, scale(up, low - high)) };
  },

  update(ctx) {
    // low over it by hand there is nowhere for the flight director to show the way to, and its instrument would cover the water (fd-view.js)
    ctx.atSea = this.k.near > 0 && ctx.s.alt < 3000 && Math.round(ctx.s.auto) === ctx.AUTO.off;
    const at = this.at = onLevel(ecefOf(ctx.cam, this.site)), near = ctx.alt < SEEN[1] && dot(ecefOf(ctx.cam, this.site), this.site.up) > 0 && Math.hypot(...at) < REACH.gone + MARGIN && at[1] < REACH.north + MARGIN && at[0] > REACH.west - MARGIN;
    if (!near) { if (this.water) this.water.mesh.visible = false; return; }
    const tier = ctx.quality.name;
    if (!this.water || this.tier !== tier) {
      this.water?.dispose();
      const [around, out] = FANS[tier] || FANS.medium;
      this.water = new Water(ctx.earth.uniforms, { around, out });
      this.tier = tier;
      ctx.near.add(this.water.mesh);
    }
    const F = frameAt(ctx.cam, this.site), u = this.water.uniforms, t = ctx.s.t;
    this.water.mesh.visible = true;
    phasesAt(this.waves, F.at, t, u.uWave.value);
    phasesAt(this.ripples, F.at, t, u.uRipple.value);
    u.uSeaEye.value.set(...F.at);
    u.uEyeUp.value.set(...three(F.up));
    u.uOne.value.set(...three(F.one));
    u.uTwo.value.set(...three(F.two));
    u.uToGulf.value.set(F.turn[0], F.turn[2], F.turn[1], F.turn[3]);   // by rows
    u.uEyeHigh.value = F.high;
    u.uShown.value = 1 - Math.min(1, Math.max(0, (F.high - SEEN[0]) / (SEEN[1] - SEEN[0])));
    // out past the horizon, in as near as what is straight below; as wide as the view is, or all the way round where it looks down
    const [first, last] = fanFor(F.high), [mid, half] = this.sector(ctx, F);
    u.uFan.value.set(first, last, mid, half);
    // the great wave, from the eye
    const k = this.k, [along, aside] = alongShore(...F.at), off = along - k.waveCrest;
    this.water.ridge.visible = k.wave > 0 && k.waveHigh > 0.5;
    u.uGreat.value.set(off, aside, k.wave > 0 ? k.waveHigh : 0, k.waveBreaks);
    if (k.wave > 0) {
      u.uGreatLong.value.set(k.waveFront, k.waveBack, k.waveDraw, k.waveDrawAt);
      u.uDrawLong.value = k.waveDrawLong;
      u.uGulfE.value.set(...three(F.east));
      u.uGulfN.value.set(...three(F.north));
      u.uGulfU.value.set(...three(F.upward));
      const near = Math.max(-GREAT.gone, Math.min(GREAT.gone, aside));
      u.uRidge.value.set(near, Math.max(12, 0.05 * Math.hypot(off - crestAhead(near), aside - near)));
    }
  },

  // The heights the shader gives at places, m from the eye's own on the Gulf's level: for a test.
  drawn(ctx, at, apart = 0) { return heightsDrawn(ctx.renderer, this.water.uniforms, at, apart); },

  // The view's reach round the point under the eye: the middle of it and its half width, rad, from F.one toward F.two.
  sector(ctx, F) {
    const c = ctx.camera, v = this.v || (this.v = new THREE.Vector3()), up = three(F.up), one = three(F.one), two = three(F.two);
    c.updateMatrixWorld();
    const ways = [];
    let down = false;
    const ray = (x, y) => { v.set(x, y, 0.5).unproject(c); return unit(v.toArray()); };
    // whether the point straight below is in the picture, a little beyond its edges too
    v.set(-up[0], -up[1], -up[2]).applyQuaternion(c.quaternion.clone().invert());
    if (v.z < 0) { const tall = Math.tan((c.fov * Math.PI) / 360); down = Math.abs(v.y / -v.z) < tall * 1.35 && Math.abs(v.x / -v.z) < tall * c.aspect * 1.35; }
    if (down) return [0, Math.PI];
    for (const [x, y] of [[-1, -1], [0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0]]) { const d = ray(x, y); ways.push([dot(d, one), dot(d, two)]); }
    const mid = Math.atan2(ways.reduce((a, w) => a + w[1], 0), ways.reduce((a, w) => a + w[0], 0));
    let half = 0;
    for (const w of ways) { let off = Math.atan2(w[1], w[0]) - mid; off -= 2 * Math.PI * Math.round(off / (2 * Math.PI)); half = Math.max(half, Math.abs(off)); }
    return [mid, Math.min(Math.PI, half + 0.06)];
  },
};
