// sea.js — the Gulf on the page: the water that moves (sea-water.js), made when the eye first comes near it, and laid under the eye each frame
// from the core's own waves; the platform that stands in it (rig-view.js); and the eye kept out of both. MIT.

import * as THREE from 'three';
import { RE, add, dot, scale, siteAxes, sub, three, unit } from './frames.js';
import { FANS, GREAT, LEVEL, REACH, SEA_OUT, TO_SHORE, alongShore, crestAhead, ecefOf, fanFor, frameAt, greatAt, onLevel, phasesAt, ripples, toSite, waveAsked } from './sea-level.js';
import { KIND, RIG_OUT, boxesOf } from './rig-shape.js';
import { Nine, boatAt, ladder } from './rig-crew.js';
import { SHIP_OUT } from './ship-shape.js';
import { Rig } from './rig-view.js';
import { seeded } from './fx-math.js';
import { jetsNow } from './fx-now.js';
import { jetOn, pressOn, raised, standsBehind } from './sea-blown.js';
import { Spindrift, Spray, Walls } from './sea-spray.js';
import { Water, heightsDrawn, streaksDrawn } from './sea-water.js';

const MARGIN = 65000;          // m past where the waves are gone: the water is made when the eye comes so near, for that is as far out as it is laid
const SEEN = [3200, 5200];    // m up: over the first the globe's own sea begins to stand for it, and over the second does
const RIG_SEEN = 45000;       // m: the platform is made when the eye comes so near
const SMALL = { low: 128, medium: 256, high: 256, ultra: 512 }, FOAMS = { low: 0, medium: 384, high: 768, ultra: 1024 };   // texels a side: the small waves' tiles (sea-small.js), the foam's maps (sea-foam.js)
const THRUST = 706e3;            // N, the drive's at full (orbit_core's T_MAX)
const LONG = { low: 1, medium: 2, high: 8, ultra: 8 };   // how far along a pixel's foot the small waves are filtered, in its widths: at medium, 8 was half of the whole frame
const EYE_OVER = 1.6;         // m: the eye is kept so far over the water under it

// The platform's foot, the still sea at the middle of the Gulf's level, in the site's axes.
const rigFoot = (site) => { const p = toSite(scale(LEVEL.up, RE), site); return [p[0], p[1], p[2] - RE]; };

export const sea = {
  name: 'sea',
  water: null,

  init(ctx) {
    const m = ctx.core.m;
    for (const n of ['_oc_sea_waves_out', '_oc_sea_at', '_oc_wave', '_oc_rig_boxes_out']) if (typeof m[n] !== 'function') throw new Error(`the flight core has no sea (${n}): rebuild it`);
    this.k = ctx.core.addBlock('sea', '_oc_sea_out', '_oc_sea_out_len', SEA_OUT);
    const at = m._oc_sea_waves_out() / 8, n = m._oc_sea_waves_out_len();
    this.waves = Float64Array.from(m.HEAPF64.subarray(at, at + n));
    this.ripples = ripples();
    this.r = ctx.core.addBlock('rig', '_oc_rig_out', '_oc_rig_out_len', RIG_OUT);
    const b = m._oc_rig_boxes_out() / 8;
    this.boxes = boxesOf(Array.from(m.HEAPF64.subarray(b, b + m._oc_rig_boxes_out_len())));
    this.h = ctx.core.addBlock('ship', '_oc_ship_out', '_oc_ship_out_len', SHIP_OUT);
    const q = m._oc_ship_boxes_out() / 8;
    this.hulls = boxesOf(Array.from(m.HEAPF64.subarray(q, q + m._oc_ship_boxes_out_len())));
    this.site = siteAxes(ctx.START.lat, ctx.START.lon);
    this.at = [1e9, 1e9];
    ctx.sea = this;   // for whatever must stand clear of the water, or on it
    const first = typeof document === 'undefined' ? null : document.querySelector('#buttons .group') || document.getElementById('buttons');
    if (first) {
      const b = this.button = Object.assign(document.createElement('button'), { type: 'button', id: 'btn-wave', textContent: 'WAVE', title: 'The great wave, two minutes from the platform; again: gone (Shift-T)' });
      b.dataset.cmd = 'wave';
      b.style.display = 'none';   // there only where there is a sea
      b.addEventListener('click', (e) => { ctx.input.commands.push('wave'); e.stopPropagation(); });
      first.append(b);
    }
  },

  command(c, ctx) {
    if (c !== 'wave') return false;
    waveAsked(this.k, (seconds) => this.letGo(ctx, seconds), ctx.say, ctx.s.hdg);
    return true;
  },

  // Lets the great wave go, to be at the platform in so many seconds; 0 takes it away. Whether the core took it.
  letGo(ctx, seconds) {
    const did = ctx.core.m._oc_wave(seconds) === 1;
    ctx.core.read();
    return did;
  },

  // The water's height under a point of the site frame, as the core has it, m over the sphere: at the moment that is seen, which in a replay is not the core's own.
  waterUnder(ctx, p) { return ctx.core.m._oc_sea_level_at(...onLevel(ecefOf(p, this.site)), ctx.s.t); },

  // The eye over the waves, whoever placed it, and never in one.
  pose(ctx, base, { up }) {
    if (ctx.s.alt > 400 || !(this.k.near > 0)) return null;
    const e = ecefOf(base.eye, this.site), high = Math.hypot(...e) - 6371000, low = this.waterUnder(ctx, base.eye) + EYE_OVER;
    if (high >= low) return null;
    return { ...base, eye: add(base.eye, scale(up, low - high)) };
  },

  update(ctx) {
    // low over it by hand there is nowhere for the flight director to show the way to, and its instrument would cover the water (fd-view.js)
    if (this.button) { const there = this.k.near > 0 ? '' : 'none'; if (this.button.style.display !== there) this.button.style.display = there; }
    ctx.atSea = this.k.near > 0 && ctx.s.alt < 3000 && Math.round(ctx.s.auto) === ctx.AUTO.off;
    const at = this.at = onLevel(ecefOf(ctx.cam, this.site)), near = ctx.alt < SEEN[1] && dot(ecefOf(ctx.cam, this.site), this.site.up) > 0 && Math.hypot(...at) < REACH.gone + MARGIN && at[1] < REACH.north + MARGIN && at[0] > REACH.west - MARGIN;
    if (!near) { if (this.water) this.water.mesh.visible = false; if (this.rig) this.rig.group.visible = this.rig.flame.visible = false; if (this.spray) this.walls.mesh.visible = this.spray.mesh.visible = this.drift.mesh.visible = false; return; }
    if (!this.water || this.tier !== ctx.quality.name) this.make(ctx);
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
    this.stand(ctx, F);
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
    this.craft(ctx, F, u);
    this.drift.update(t, k);
    this.spray.update(t, three(ctx.cam));
    this.walls.update(t, three(ctx.cam));
    // the small waves and the foam, which lie on the water and not on the ground: the shaders count from the eye's place on the level, and what they
    // look up is taken back by what the great wave has carried on, there and not here
    const fwd = this.v.set(0, 0, -1).applyQuaternion(ctx.camera.quaternion).toArray(), e = dot(fwd, three(F.east)), n = dot(fwd, three(F.north)), flat = Math.hypot(e, n) || 1;
    // its own passes are not drawn before their shaders are there (they would be waited for), nor the water before its maps are
    this.fed ||= !ctx.ready || this.water.passes.every((m) => ctx.ready(m));
    this.water.shown(this.fed);
    if (this.fed) this.water.before(ctx.renderer, t, F.at, [(300 * e) / flat, (300 * n) / flat], this.stirs(ctx, F), F.high);
  },

  // The water and what is raised from it, at the tier's size: when the eye first comes near, or before (ahead).
  make(ctx) {
    const tier = ctx.quality.name;
    this.water?.dispose();
    this.rig?.dispose();
    this.rig = null;
    const [around, out] = FANS[tier] || FANS.medium;
    this.water = new Water(ctx.renderer, ctx.earth.uniforms, this.waves, { around, out, small: SMALL[tier] ?? 256, foam: FOAMS[tier] ?? 512, bytes: tier === 'low' || tier === 'medium', anisotropy: Math.min(LONG[tier] ?? 4, ctx.renderer.capabilities.getMaxAnisotropy()) });
    this.tier = tier;
    this.fed = false;
    for (const m of [this.water.level, this.water.ridge]) m.userData.needs = this.water.passes;
    ctx.near.add(this.water.mesh);
    this.spray?.dispose();
    this.drift?.dispose();
    this.walls?.dispose();
    this.walls = new Walls(ctx.earth.uniforms, this.water.uniforms, tier === 'low' ? 1 : 2);
    this.spray = new Spray(ctx.earth.uniforms, this.water.uniforms, { low: 260, medium: 900 }[tier] ?? 1500);
    this.drift = new Spindrift(ctx.earth.uniforms, this.water.uniforms, { low: [220, 160, 160], medium: [620, 340, 260] }[tier] ?? [1100, 520, 360]);
    ctx.near.add(this.walls.mesh, this.spray.mesh, this.drift.mesh);
    this.water.mesh.visible = this.walls.mesh.visible = this.spray.mesh.visible = this.drift.mesh.visible = false;   // until the eye is near (update)
    ctx.warmer?.also(this.water.asides());
  },

  // Made while nobody waits for it (features.js, ahead), wherever the craft is: so that who goes to the Gulf finds its shaders made.
  ahead(ctx) {
    const made = () => this.water && this.tier === ctx.quality.name;
    return made() ? null : (function* () { if (!made()) this.make(ctx); }).call(this);   // (its turn may come after the eye has gone there, and update has made it)
  },
  // The passes the water draws of its own: the first picture there waits for their shaders with its own.
  asides() { return this.water ? this.water.asides() : []; },

  // The craft over the water: its shadow, the dish its jets dig, and the spray it raises, by the core's readouts.
  craft(ctx, F, u) {
    const s = ctx.s, k = this.k, over = k.over, low = over < 400 && s.crashed < 0.5, c = ctx.craft;
    const fwd = three(ctx.axes.fwd), right = three(ctx.axes.right), down = three(ctx.axes.down), up = three(F.up), P = three(ctx.P), cam = three(ctx.cam), from = sub(P, cam);
    // the sheet the craft's shade is drawn on elsewhere lies flat, and the water does not
    const sheet = c && c.contact;
    if (sheet) { sheet.visible = false; u.uPlan.value = sheet.material.uniforms.uPlan.value; }
    u.uCraft.value.set(...from, low && sheet ? 1 : 0);
    u.uCraftX.value.set(...fwd);
    u.uCraftY.value.set(...down.map((v) => -v));
    u.uCraftZ.value.set(...right);
    const dt = this.t === undefined ? 0 : s.t - this.t;
    this.t = s.t;
    this.wake = [];
    for (const v of u.uDish.value) v.w = 0;
    if (!low) return;
    // the jets that are lit (fx-now.js), each from its own mouth: where it strikes the water, how wide it is by then and how hard
    const swivel = ((ctx.core.deck && Number.isFinite(ctx.core.deck.nozzle) ? ctx.core.deck.nozzle : 0) * Math.PI) / 180, lit = jetsNow({ throttle: s.throttle, swivel, jet: Math.min(1, Math.max(0, swivel * 1.6 - 0.8)) });
    const all = lit.reduce((a, j) => a + j.size * j.size * j.power, 0) || 1, turned = (v) => [0, 1, 2].map((i) => fwd[i] * v[0] - down[i] * v[1] + right[i] * v[2]), jets = [];
    for (const j of lit) {
      const p = add(P, turned(j.p)), way = turned(j.d), J = jetOn({ over: over + dot(sub(p, P), up), down: -dot(way, up), thrust: (s.throttle * THRUST * j.size * j.size * j.power) / all });
      if (!(J.push > 150 && J.way < 160)) continue;
      const at = add(p, scale(way, J.way)), near = jets.find((o) => Math.hypot(...sub(o.at, at)) < o.wide + J.wide);
      if (near) { const f = J.force / (J.force + near.force); near.at = near.at.map((v, i) => v + (at[i] - v) * f); near.force += J.force; near.wide = Math.max(near.wide, J.wide) * 1.12; near.push = near.force / (Math.PI * near.wide * near.wide); } else jets.push({ ...J, at });
    }
    jets.sort((a, b) => b.force - a.force);
    const foot = P.map((v, i) => v - up[i] * over);
    const spin = this.pace(ctx, P, up), fast = Math.hypot(...spin), side = unit([spin[1] * up[2] - spin[2] * up[1], spin[2] * up[0] - spin[0] * up[2], spin[0] * up[1] - spin[1] * up[0]].map((v) => v || 1e-9));
    const press = pressOn({ over, load: s.mass * 9.8 * Math.min(3, Math.max(0, s.g)), mach: s.mach });
    const [E, N] = [three(F.east), three(F.north)], there = (p) => { const r = sub(p, cam); return [dot(r, E), dot(r, N)]; };
    u.uDishTime.value = s.t % 1000;
    u.uDish.value.forEach((v, i) => {   // each presses a dish in the water, as deep as the weight of what it pushes aside
      const j = jets[i];
      if (!j) { v.w = 0; return; }
      const at = there(j.at);
      v.set(at[0], at[1], Math.max(1, j.wide * 1.25), Math.min(2.2, (1.5 * j.push) / 9800));
    });
    for (const j of jets) {   // and the foam of it is left on the water as it goes on
      const white = raised(j.push), at = there(j.at), n = 3;
      if (white > 0.05) for (let i = 0; i < n; i++) { const a = (i / n) * 2 * Math.PI + 1.7 * s.t; this.wake.push([at[0] + Math.cos(a) * j.wide * 1.3, at[1] + Math.sin(a) * j.wide * 1.3, j.wide * 1.2, 0.8 * white]); }
    }
    // what it drives up as it goes over: from under its nose on, or, past Mach 1, from where the nose's shock comes down
    const stands = standsBehind({ press, fast, over, mach: s.mach }), way = fast > 1 ? spin.map((v) => v / fast) : fwd, ahead = 12 - over * Math.sqrt(Math.max(0, s.mach * s.mach - 1)), off = 3.5 + 0.16 * over;
    if (dt > 0) this.walls.pass(s.t, add(foot, scale(way, ahead)), side, up, stands, off);
    if (stands.much > 0.02 && fast > 40) {   // foam along the track, as far as it went in this frame
      const steps = Math.min(8, Math.max(1, Math.ceil((fast * Math.max(dt, 0.001)) / 7))), at = there(foot), d = [dot(way, E), dot(way, N)], w = off + 3;   // churned here more and there less, so that it is a track and not a road
      for (let i = 0; i < steps; i++) { const b = -ahead + (fast * dt * i) / steps, n = Math.floor((s.t - (dt * i) / steps) * 9), side_ = (seeded(n, 61) - 0.5) * 0.9 * w; this.wake.push([at[0] - d[0] * b - d[1] * side_, at[1] - d[1] * b + d[0] * side_, w * (0.55 + 0.6 * seeded(n, 62)), (0.35 + 0.5 * seeded(n, 63)) * stands.much]); }
    }
    this.spray.raise({ t: s.t, dt, up, over, jets, foot, stands, fast, way: spin, side, off, ahead, slip: spin.map((v) => v * 0.15), along: E, aside: N }, ctx.quality.name === 'low' ? 0.4 : 1);
  },

  // The craft's velocity over the water, three.js's axes, m/s: by where it was a moment ago, for the core gives its place.
  pace(ctx, P, up) {
    const s = ctx.s, was = this.was;
    if (was && s.t > was.t && s.t - was.t < 0.6) this.speed = P.map((v, i) => (v - was.P[i]) / (s.t - was.t));
    else if (!was || s.t !== was.t || !this.speed) { const f = three(ctx.axes.fwd), v = Math.sqrt(Math.max(0, s.tas * s.tas - s.vs * s.vs)), flat = unit(f.map((x, i) => x - up[i] * dot(f, up))); this.speed = flat.map((x) => x * v); }
    if (!was || s.t !== was.t) this.was = { t: s.t, P };
    return this.speed;
  },

  // What stirs the water, m from the eye's place: the platform's legs, where the waves run past them.
  stirs(ctx, F) {
    const out = [];
    if (Math.hypot(...F.at) < 3000 && this.r.gone < 1) for (const b of this.boxes) {
      if (b.kind !== KIND.leg) continue;
      const along = (b.x0 + b.x1) / 2, aside = (b.z0 + b.z1) / 2, carried = greatAt(this.k, along, aside)[1], s = along - carried;
      const x = s * TO_SHORE[0] + aside * TO_SHORE[1], y = s * TO_SHORE[1] - aside * TO_SHORE[0];
      out.push([x - F.at[0], y - F.at[1], 3.6, 0.95]);
    }
    const b = this.afloat, h = this.h, by = (al, as, wide, much) => { const s = al - greatAt(this.k, al, as)[1]; out.push([s * TO_SHORE[0] + as * TO_SHORE[1] - F.at[0], s * TO_SHORE[1] - as * TO_SHORE[0] - F.at[1], wide, much]); };
    if (b) by(b.p[0], b.p[2], b.wet < 1.5 ? 6 : 2.4, b.wet < 1.5 ? 1 : 0.7);   // and the lifeboat, where it goes; and the ship, at its bow and under its stern
    if (h.along !== 0 && Math.hypot(...F.at) < 6000) { const go = Math.min(1, h.speed / 7); for (const g of [-1, 1]) by(h.along - 31, h.aside + g * 6, 2.6 + 2 * go, 0.35 + 0.6 * go); by(h.along + 38, h.aside, 4 + 2 * go, 0.25 + 0.75 * go); }
    return [...out, ...(this.wake || [])];
  },

  // The platform, from the eye: made when it first comes into sight.
  stand(ctx, F) {
    const u = this.water.uniforms, seen = Math.hypot(...F.at) < RIG_SEEN;
    if (!seen) { u.uBoxes.value = 0; if (this.rig) this.rig.group.visible = this.rig.flame.visible = false; return; }
    if (!this.rig) {
      this.rig = new Rig(ctx.earth.uniforms, u, this.boxes, { low: 0, medium: 1 }[ctx.quality.name] ?? 2, this.hulls);
      ctx.near.add(this.rig.group, this.rig.flame);
    }
    const R = this.rig, gone = this.r.gone > 0;
    R.group.visible = true;
    R.stand(gone);
    // its own ways in three.js's axes, and its foot from the eye
    const way = (e, n) => three(F.east.map((v, i) => v * e + F.north[i] * n)), x = way(...TO_SHORE), z = way(TO_SHORE[1], -TO_SHORE[0]), y = three(F.upward);
    const foot = sub(rigFoot(this.site), ctx.cam), at = three(foot);
    R.group.matrix.set(x[0], y[0], z[0], at[0], x[1], y[1], z[1], at[1], x[2], y[2], z[2], at[2], 0, 0, 0, 1);
    R.group.matrixWorldNeedsUpdate = true;
    const inRig = (v) => [dot(v, x), dot(v, y), dot(v, z)], sun = three(ctx.sunSite), U = R.uniforms, k = this.k;
    const D = Math.PI / 180, h = this.h;
    u.uBoxes.value = R.casts + R.sail({ along: h.along, aside: h.aside, up: h.up, pitch: h.pitch * D, roll: h.roll * D });
    u.uRigSun.value.set(...inRig(sun));
    U.uRigEye.value.set(...inRig(at).map((v) => -v));
    U.uCrest.value.set(k.wave > 0 ? -k.waveCrest : 1e6, 0);
    U.uPixel.value = ((ctx.camera.fov * Math.PI) / 180) / ctx.renderer.domElement.height;
    const high = Math.asin(Math.max(-1, Math.min(1, dot(sun, three(F.up))))), dark = U.uDark.value = 1 - Math.min(1, Math.max(0, (high + 0.05) / 0.2));
    if (k.wave > 0 && this.spray) {   // where the great wave meets it
      const eta = k.waveEta, C = three(ctx.cam), dt = this.burstAt === undefined ? 0 : ctx.s.t - this.burstAt;
      this.burstAt = ctx.s.t;
      this.spray.burst(ctx.s.t, dt, eta, (al, h, as) => [0, 1, 2].map((i) => C[i] + at[i] + x[i] * al + y[i] * h + z[i] * as), x, y);
    }
    this.boat(ctx, R);
    if (gone) { R.climb(null); return; }
    this.people(ctx, R, at, [x, y, z]);
    const t = ctx.s.t, flicker = 0.85 + 0.1 * Math.sin(t * 9.1) + 0.08 * Math.sin(t * 23.7 + 1);
    U.uFlame.value.w = flicker;
    R.flame.visible = true;
    const fx = R.fireUniforms, p = R.fire.at, w = R.fire.way, to = (v) => [0, 1, 2].map((i) => x[i] * v[0] + y[i] * v[1] + z[i] * v[2]);
    fx.uTime.value = t % 1000;
    fx.uFireAt.value.set(...add(to(p), at));
    fx.uFireWay.value.set(...to(w.toArray()));
    fx.uFire.value = (3.2 + 3.5 * dark) * flicker;
    R.lamps.update(ctx, t, 0.05 + 0.95 * dark);
    if (R.shipLamps) R.shipLamps.update(ctx, t, 0.05 + 0.95 * dark);
  },

  // The part of the picture anything beyond the water shows in, parts of it from its left and its bottom edges: over the horizon, and a little under it, for
  // the globe drawn beneath the water is not seen. null where the water does not hide it. For whoever draws the far scene (main.js).
  skySeen(ctx) {
    if (!this.water || !this.water.mesh.visible || this.water.uniforms.uShown.value < 1) return null;
    const c = ctx.camera, high = this.water.uniforms.uEyeHigh.value, up = this.water.uniforms.uEyeUp.value, least = -Math.sin(Math.acos(RE / (RE + Math.max(0, high))) + 0.004), e = c.matrixWorld.elements, tall = Math.tan((c.fov * Math.PI) / 360), wide = tall * c.aspect;
    const across = up.x * e[0] + up.y * e[1] + up.z * e[2], over = up.x * e[4] + up.y * e[5] + up.z * e[6], back = up.x * e[8] + up.y * e[9] + up.z * e[10], N = 48;
    let y0 = 2, y1 = -1;
    for (let j = 0; j <= N; j++) for (let i = 0; i <= 12; i++) {
      const x = ((i / 12) * 2 - 1) * wide, y = ((j / N) * 2 - 1) * tall;
      if ((across * x + over * y - back) / Math.sqrt(1 + x * x + y * y) > least) { y0 = Math.min(y0, j / N); y1 = Math.max(y1, j / N); }
    }
    return y1 < 0 ? { x0: 0, x1: 0, y0: 0, y1: 0 } : { x0: 0, x1: 1, y0: Math.max(0, y0 - 1.5 / N), y1: Math.min(1, y1 + 1.5 / N) };
  },

  // The nine on the platform, where the core's count of them has them (rig-crew.js).
  people(ctx, R, foot, [x, y, z]) {
    const s = ctx.s, r = this.r, k = this.k, crew = this.nine || (this.nine = new Nine());
    if (Math.hypot(...foot) > 2500) { R.man([], s.t); return; }
    const inRig = (v) => [dot(v, x), dot(v, y), dot(v, z)], at = inRig(sub(sub(three(ctx.P), three(ctx.cam)), foot)), fwd = inRig(three(ctx.axes.fwd)), craft = { at, turn: Math.atan2(fwd[2], fwd[0]) };
    R.climb(r.onDeck > 0 && s.crashed < 0.5 && s.throttle < 0.2 ? ladder(craft) : null);
    const lands = s.crashed < 0.5 && Math.hypot(at[0] + 46, at[2]) < 500 && at[1] < 220 && at[1] > 36 && s.tas < 90, comes = k.wave > 0 && k.waveEta < 170 && k.waveEta > 0;
    R.man(crew.at(s.t, r, lands || comes || r.onDeck > 0, r.onDeck > 0 ? craft : null, lands || r.onDeck > 0 ? at : comes ? [-2000, 60, 0] : null), s.t);
  },

  // The lifeboat, once it has gone with whoever was left, and on the water as the core has it.
  boat(ctx, R) {
    const k = this.k, r = this.r, t = ctx.s.t;
    this.afloat = null;
    R.boat(0, null);
    if (!(r.boat > 0)) { R.boat(1, null); return; }
    const m = ctx.core.m, level = (al, as) => [al * TO_SHORE[0] + as * TO_SHORE[1], al * TO_SHORE[1] - as * TO_SHORE[0]];
    const b = boatAt(r.went, R.boats[1].hangs, (al, as) => m._oc_sea_level_at(...level(al, as), t), (al, as) => greatAt(k, al, as)[1]);
    R.boat(1, b);
    if (b.wet > 0) this.afloat = b;
  },

  // The heights the shader gives at places, m from the eye's own on the Gulf's level: for a test.
  drawn(ctx, at, apart = 0) { return heightsDrawn(ctx.renderer, this.water.uniforms, at, apart); },
  // And how white the great wave's lines of foam make the water there, with how far ahead of its crest that is, in its lengths, and how high: for a test.
  streaks(ctx, at, foot = 0) { return streaksDrawn(ctx.renderer, this.water.uniforms, at, foot); },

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
