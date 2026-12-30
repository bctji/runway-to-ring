// boom-view.js — the sound barrier on the page (orbit_boom.h): what is seen, felt and heard of Mach 1. The core says when the
// craft goes through it, how the air shakes it and when a listener on the ground hears it; boom-math.js has the moment's sums;
// boom-draw.js draws it; boom-sound.js plays it. This file is the event: it moves the eye, shakes it, and gives each blow its hour.
//
// Every passage up through Mach 1 is the whole of it. From Mach 0.94 the air tears white off the wings and the canopy, thickens to a
// collar and then to a disc wider than the craft is long, and the picture shakes harder and harder. At Mach 1 it goes off: a flash in
// the cloud, the cloud torn off and left behind, and two shells thrown out from where the nose went through and then the tail; each goes
// over the eye with a blow. Then the calm, the shocks standing on the craft like glass, and no shake at all. The first
// time the clock is held at one to one all the way, the eye is a chase plane's off the craft's flank, and the words are put up.
// Down through Mach 1 the shocks let go and run on ahead: one softer blow.
//
// The chase plane draws level as Mach 1 nears, and at Mach 1 it brakes: it is slower than sound, and the craft is not. So the craft
// leaves it, and the shells do not. Then it catches up. Low down there is a second shot:
// the rays that went down have a few seconds' way, and when the first of them lands the eye is beside the path, low, with the craft,
// its shocks and the field they strike in one picture: their foot opens on the ground a little behind the craft and runs on with
// it, wider and wider, and the dust stands up behind; and then they go over the eye. A person who drags the view, or flies from
// the cockpit, keeps their own.
//
// From the ground: someone standing beside the runway, or under the path where the boom will come down, or to the side of a low
// pass. They see the craft go over without a sound; the core has queued the hour the shock will be there. MIT.

import * as THREE from 'three';
import { BOOM_OUT, EARS, KIND, ears } from './boom-hud.js';
import {
  BLOW, EYE, Flown, LET_GO, SHOCKS, SHOULDER, across, airOf, blowOf, boomLines, clamp, clingOf, condense, discOf, draw, eyeOf, flashOf, floorUnder, footOf, gone, grownBy, heightOver, indexStep, machWords, nearShocks, shake, shellOf, shudder, smooth, spread, lampsOf, letGoIn, until,
} from './boom-math.js';
import { Blow, FrameCopy, Fronts, Glass, Ground, GroundLine, LINE_N, Shells, Stream, Struck, Vapour } from './boom-draw.js';
import { BoomSound } from './boom-sound.js';
import { fmtDistance } from './hud.js';
import { inSteps } from './warm.js';
import { RE, add, cross, dot, heightOf, latLonOf, length, scale, siteAxes, sub, three, unit } from './frames.js';

const GROUND_VIEW = 'from the ground';
const SEED = 1947;                       // everything random here is drawn from it
const HOLD_FROM = 0.90, HOLD_FOR = 6;    // the first passage at one to one: from this Mach number, to so many seconds after
const AGAIN_FROM = 0.985, AGAIN_FOR = 2.2;   // and every later one, however fast the time was running
const WORDS_AT = 0.62;   // s after Mach 1: with the second blow
// Low down there is a second shot. The rays that go down have a few seconds' way, so the ground is struck some six seconds after
// Mach 1 by a craft at 300 m; then, for a little over three seconds, the eye hangs in the air beside the path, so many of the
// craft's heights out and so many up. The front widens as the time to the power of three halves (boom-math.js, reach), or a little
// slower as the craft's push falls off: one that is as wide as the craft is high at T has 1.15 times that, the way to this eye, by
// about 1.12 T. So the eye is where the craft will be at T and `on` of T more, well inside the front's rim, and the shocks go over
// it a moment after the craft has. Only where the first ray lands within `wait` s.
const BESIDE = { out: 0.95, high: 0.35, on: 0.22, before: 1.1, after: 2.6, wait: 8.4, fov: 62 };
// The way home. In still air the craft's boom is bent up and away short of the field; with the west wind that an autumn day has over
// Texas it comes down to it (chosen; orbit_boom.h, oc_boom_air: the listeners', and nothing that flies feels it).
const WEST = 35;   // m/s, 11 km up
const THROWN = { land: [0.74, 0.65, 0.50], sea: [0.80, 0.84, 0.86], cloud: [0.95, 0.96, 0.98] };   // what a shock shakes loose, in the Sun: dust, spray, mist

const CSS = `
#mach { position: absolute; left: 6%; bottom: 9%; text-align: left; transform-origin: 0 100%; pointer-events: none; opacity: 0; color: #f6f9ff; text-shadow: 0 0 22px rgba(110, 165, 255, 0.45), 0 1px 4px rgba(0, 0, 0, 0.85); white-space: nowrap; }
#mach.right { left: auto; right: 6%; text-align: right; transform-origin: 100% 100%; }
#mach b { display: block; font: 800 min(12vw, 96px)/0.95 var(--sans); letter-spacing: -0.01em; font-variant-numeric: tabular-nums; }
#mach.count b { font-size: min(7vw, 52px); font-weight: 700; letter-spacing: 0; }
#mach.later b { font-size: min(6vw, 34px); font-weight: 700; }
#mach.boom b { font-size: min(9vw, 68px); }
#mach.faint b { font-size: min(6vw, 38px); font-weight: 700; }
#mach.struck b { font-size: min(4.4vw, 28px); font-weight: 700; }
#mach span { display: block; min-height: 1.5em; margin-top: 8px; font: 300 min(3.6vw, 21px)/1.4 var(--sans); letter-spacing: 0.02em; font-variant-numeric: tabular-nums; }
@media (pointer: fine) { #mach.aboard { bottom: 50%; right: 236px; } #mach.aboard b { font-size: min(8vw, 60px); } #mach.count.aboard b { font-size: min(5vw, 36px); } #hud.field > #mach { bottom: calc(9% + 66px); } }   /* aboard, on the glass, not on the instruments nor the buttons; on the ground, over the caption there */
@media (pointer: coarse) { #mach, #mach.right { left: auto; right: calc(var(--edge-r) + 60px); bottom: auto; top: calc(var(--edge-t) + 62px); text-align: right; transform-origin: 100% 0; } #mach b { font-size: min(9vw, 52px); } #mach span { font-size: min(3.4vw, 15px); } }
#hud > * { transition: opacity 0.9s; }
#hud.hush > :where(:not(#mach, #ground-note, #tour-caption, #say, #guard-sign, #task, #task-mark, #job, #job-mark, #radio, #nerve, #scenes, #sticks, #help, #score, #ending, #replay)) { opacity: 0; }
#hud.hush.flown > #fpm, #hud.hush.flown > #touch, #hud.hush.cabin > #readouts, #hud.hush.cabin > #top, #hud.hush.cabin > #fpm { opacity: 0.6; }
#hud > #mach { transition: none; }
#hud.field > #readouts, #hud.field > #fpm, #hud.field > #target { opacity: 0; }
#ground-note { position: absolute; left: 6%; bottom: 9%; text-align: left; font: 300 min(3.4vw, 17px)/1.5 var(--sans); color: #f6f9ff; text-shadow: 0 1px 4px rgba(0, 0, 0, 0.85), 0 0 16px rgba(0, 0, 0, 0.4); white-space: pre; pointer-events: none; font-variant-numeric: tabular-nums; }
#ground-note b { display: block; font: 700 min(6vw, 40px)/1.2 var(--sans); }
@media (pointer: coarse) { #ground-note { left: auto; right: calc(var(--edge-r) + 60px); bottom: auto; top: calc(var(--edge-t) + 62px); text-align: right; } }
#ground-note:empty { display: none; }
`;

// A place on the ground in the site frame, from its latitude and longitude, and back up by h.
export function siteOf(lat, lon, h, start) {
  const o = siteAxes(start.lat, start.lon), u = siteAxes(lat, lon).up, p = sub(scale(u, RE + h), scale(o.up, RE));
  return [dot(p, o.east), dot(p, o.north), dot(p, o.up)];
}

export const boom = {
  name: 'boom',

  init(ctx) {
    ctx.core.addBlock('boom', '_oc_boom_out', '_oc_boom_out_len', BOOM_OUT);
    if (ctx.core.m._oc_boom_ears_out_len() !== EARS * 26) throw new Error('the core\'s ears are not boom-hud.js\'s');
    if (!ctx.VIEWS.includes(GROUND_VIEW)) ctx.VIEWS.push(GROUND_VIEW);
    this.calmQuery = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;
    ctx.boom = this;   // for the page's other parts and its tests
    this.flown = new Flown();
    this.sound = new BoomSound(ctx);
    this.making = inSteps((c) => this.make(c));
    this.forget();
    const style = document.createElement('style');
    style.textContent = CSS;
    document.head.appendChild(style);
    const box = (id) => { const e = document.createElement('div'); e.id = id; document.getElementById('hud').appendChild(e); return e; };
    this.words = box('mach');
    this.hushed = this.afield = false;
    this.note = box('ground-note');
  },

  get calm() { return Boolean(this.calmQuery && this.calmQuery.matches); },

  // Keep pending arrivals and the listener's movement on their own flight.
  // Only transient display resources and the live audio device are shared.
  borrowView31() {
    if (!this.flown) return;
    const state = {}, audio = {};
    for (const k of 'flown last seen event blows hits over_ shells least lastFull home west field eye letGo rate step under1 beside spot heard near eyeWas run gauge shown glare allEars holding fov'.split(' ')) state[k] = this[k];
    if (this.sound) for (const k of ['log','played','heldTo','last','ready']) audio[k] = this.sound[k];
    this.flown = new Flown();
    this.forget();
    this.allEars = null;
    this.holding = false;
    return () => {
      this.ground?.clear();
      Object.assign(this, state);
      if (this.sound) Object.assign(this.sound, audio);
    };
  },

  // A new flight, or time gone back: nothing of the last one is on its way.
  forget() {
    this.flown.clear();
    Object.assign(this, {
      last: null, seen: null, event: null, blows: [], hits: [], over_: {}, shells: [], least: 0, lastFull: -1e9, home: false, west: 0, field: null, eye: null, letGo: false, rate: 0, step: 0, under1: -1, beside: null, spot: null, heard: null, near: null, eyeWas: null, run: 0, gauge: 0, shown: '', glare: [1, 1, 1],
    });
    this.ground?.clear();
    this.sound?.forget();
  },

  // Three.js's things: made while there is time, a step a frame (features.js, ahead), or the first time they are wanted, so that the
  // page starts no slower for them, and Mach 1 has nothing left to make.
  ahead(ctx) { return this.making.ahead(ctx); },
  things(ctx) { this.making.now(ctx); },
  *make(ctx) {
    const steps = { low: 14, medium: 24, high: 40, ultra: 60 }[ctx.quality.name] || 16, small = ctx.quality.name === 'low';
    const copy = new FrameCopy(), fronts = new Fronts(small ? { rings: 34, around: 41 } : {});
    yield;
    const blow = new Blow(small ? 8 : 14);
    yield;
    const vapour = new Vapour(steps);
    yield;
    const torn = new Vapour(Math.round(0.66 * steps), vapour.depth);   // what is left behind in the air
    yield;
    const stream = new Stream(), shellsDrawn = new Shells(!small), glass = new Glass();
    yield;
    const ground = new Ground();
    yield;
    const line = new GroundLine(), struck = new Struck();
    Object.assign(this, { copy, fronts, blow, vapour, torn, stream, shellsDrawn, glass, ground, line, struck });   // all of them or none, for whoever looks
    ctx.near.add(vapour.mesh, torn.mesh, stream.mesh, shellsDrawn.group, ground.mesh, line.mesh, struck.group);
    yield* this.asking(ctx);
  },

  // The passes of its own that the moment is drawn in (features.js, asides): the copy of the picture, the craft's depth for the cloud, and
  // over the finished picture the fronts, the glass and the blow: [thing, camera, whether it is drawn to the screen]. None until its
  // things are made.
  asides(ctx) {
    if (!this.fronts) return [];
    const screen = !ctx.pipeline.target;
    return [...this.copy.asides(ctx.pipeline), ...this.vapour.depth.asides(ctx.craft), [this.fronts.scene, ctx.camera, screen], [this.glass.scene, ctx.camera, screen], [this.blow.scene, this.blow.eye, screen]];
  },

  // Every shader of the moment asked for while there is time, through the page's own way of it (warm.js), so that none is waited for and
  // none compiled twice: on a real card the first frame of the moment would be late by all of them. Asked for here, one in a step, and
  // not left to be found in the near scene: where the page makes nothing ahead (the processor draws) nobody would look, and whatever
  // comes into sight unasked for is left out of its first frame, of which the moment has none to spare. A cloud is looked into by one
  // shader and out of, from inside it, by another, which it wears only then: both. The passes of their own are asked for in their turn.
  // Again, and at once, at another tier: nearly every shader is another there, and the picture may have another kind of target.
  warm(ctx) { if (this.warmed !== ctx.quality) for (const step of this.asking(ctx)) void step; },
  *asking(ctx) {
    const w = ctx.warmer;
    if (!w || this.warmed === ctx.quality) return;
    this.warmed = ctx.quality;
    w.also(this.asides(ctx));
    const ask = (thing) => w.ask({ thing, scene: ctx.near, camera: ctx.camera });
    for (const thing of [this.stream.mesh, ...this.shellsDrawn.group.children, this.ground.mesh, this.line.mesh, ...this.struck.group.children]) { ask(thing); yield; }
    for (const v of [this.vapour, this.torn]) for (const m of [v.volume.inside, v.volume.outside]) {
      const was = v.mesh.material;
      v.mesh.material = m;
      try { ask(v.mesh); } finally { v.mesh.material = was; }
      yield;
    }
  },

  command(c, ctx) {
    if (c === 'faster' && this.holding) { this.letGo = true; return false; }   // asked for by hand, time runs on
    if (c === 'reset') this.forget();
    if (c === 'view') { this.eye = null; this.spot = null; this.over_ = {}; this.blows = []; this.hits = []; }   // another's eyes: what shook the last ones has not shaken these
    return false;
  },

  // The most the time may run at now (main.js asks each frame): one to one from Mach 0.9 to some seconds past the first
  // crossing, and through the moment itself of every later one, coming down to it as it nears, so that no frame jumps the barrier; and one to one while a shock is about to
  // reach whoever is watching from the ground.
  slow(ctx) {
    const s = ctx.s, b = ctx.core.boom;
    this.holding = false;
    if (!b || ctx.state.skipping || s.crashed > 0) return Infinity;
    if (ctx.VIEWS[ctx.state.view] === GROUND_VIEW && this.heard) {
      const n = this.heard.nextT;
      if (n > 0 && n - s.t < 60) return n - s.t < 2.5 ? 1 : Math.max(1, (n - s.t - 2) / (2.5 * Math.max(ctx.dt, 1 / 60)));
      if (this.heard.lastT > 0 && s.t - this.heard.lastT < 5) return 1;
    }
    if (this.letGo || s.onGround > 0.5 || s.alt > 60000) return Infinity;
    if (b.crossings > 0) {
      if (b.crossings === 1 && b.crossUp > 0.5 && this.event && this.event.first && s.t < Math.max(b.crossT + HOLD_FOR, this.lands(s) ? this.event.lands + BESIDE.after + 0.4 : 0)) { this.holding = true; return 1; }
      if (this.event && this.event.up && s.t < this.event.t + AGAIN_FOR) { this.holding = true; return 1; }
      if (b.mach < 1 && this.rate > 1e-4 && b.mach > 0.9) return b.mach >= AGAIN_FROM ? 1 : Math.max(1, (AGAIN_FROM - b.mach) / this.rate / (3 * Math.max(ctx.dt, 1 / 60)));
      return Infinity;
    }
    if (!(this.rate > 1e-4) || b.mach < 0.5) return Infinity;
    if (b.mach >= HOLD_FROM) { this.holding = true; return 1; }
    return Math.max(1, (HOLD_FROM - b.mach) / this.rate / (3 * Math.max(ctx.dt, 1 / 60)));
  },

  // The seconds of the moment, which are drawn whatever they cost and are soon over: the frame rate's governor does not judge the
  // picture's size by them (main.js).
  busy(ctx) { const e = this.event; return Boolean(this.vapour) && (this.nearly(ctx.core.boom) < 6 || (e && e.up && ctx.s.t - e.t < 2)); },

  // ---- the eye ----

  pose(ctx, base, { axes, P, up }) {
    const view = ctx.VIEWS[ctx.state.view], c = ctx.camera;
    if(ctx.xr?.active){this.fov=ctx.xr.viewFov;return null;}
    this.fov = base.fov || 60;   // another feature's lens, where it has placed the eye (features.js, pose)
    const eye = view === GROUND_VIEW ? this.fromTheGround(ctx, P) : view === 'chase' ? this.fromTheFlank(ctx, base, axes, P, up) || this.fromBeside(ctx, P, up) : null;
    if (c.fov !== this.fov) { c.fov = this.fov; c.updateProjectionMatrix(); }
    return eye;
  },

  // The chase camera's part in the first crossing; null while it is its own.
  fromTheFlank(ctx, base, axes, P, up) {
    const s = ctx.s, t = s.t, b = ctx.core.boom, look = ctx.input.look, e = this.eye;
    if (this.calm || ctx.state.skipping) return null;
    const at = `${look.az.toFixed(3)} ${look.el.toFixed(3)} ${look.dist.toFixed(1)}`;
    if (!e) {
      // from Mach 0.95 up, the first time; and not where a pilot is close to the ground or turning hard
      const wanted = b.crossings === 0 && b.mach > 0.95 && b.mach < 1 && this.rate > 1e-3 && s.onGround < 0.5 && s.crashed < 0.5 && !this.letGo && s.alt < 1e5;   // and in the Earth's sky: in the open Ring's air the craft is thirty metres over a floor, and by hand
      if (!wanted || Math.abs(s.roll) > 45 || s.alt + 4 * Math.min(0, s.vs) < 60 || this.refused === at) return null;
      const { r } = across(this.airway(s, axes), up), sun = [s.sunE, s.sunN, s.sunU];
      this.eye = { from: t, side: dot(sun, r) > 0 ? -1 : 1, at, go: null };   // on the side away from the Sun: the vapour glows
      return null;
    }
    if (e.at !== at && t > e.from + 0.1) { this.refused = at; if (!e.back) e.back = t; }   // a hand on the view: it is theirs
    const ev = this.event && this.event.first ? this.event : null, dir = this.airway(s, axes), { u, r } = across(dir, up);
    if (!e.back && !ev && (b.mach < 0.94 || t - e.from > 25)) e.back = t;       // it did not come to it
    if (ev && e.go === null) { [ev.side, ev.look] = [e.side, at]; e.go = ev.t; }
    // it draws out as the disc opens, so that the disc fills the same half of the picture; and at Mach 1 it brakes
    const x = e.go === null ? -1 : t - e.go;
    if (!e.back && x > EYE.back) e.back = t;
    const { along, out, up: high, back, k } = this.flank(e, t, b.mach, ev ? e.go : null);
    if (back >= 1) { this.eye = null; this.refused = at; return null; }
    const eye = add(add(add(P, scale(dir, along)), scale(r, out * e.side)), scale(u, high));
    // where it looks: at the craft while it keeps up; as it falls behind it turns after it by less than half, so that the craft
    // goes across the picture; and then after it all the way. The craft a little over the middle: the words are under it.
    const turn = Math.atan2(-along, out), after = 1 - 0.42 * smooth(0, 0.12, x) * (1 - smooth(0.25, 0.75, x)), a = turn * after + 0.05;   // the nose a little away from the words' corner
    const way = add(add(scale(dir, Math.sin(a)), scale(r, -e.side * Math.cos(a))), scale(u, -0.92 * (high / Math.hypot(out, along)) - 0.05));
    const target = add(scale(base.target, 1 - k), scale(add(eye, scale(unit(way), Math.hypot(out, along))), k));
    let where = add(scale(base.eye, 1 - k), scale(eye, k));
    const h = heightOf(where);
    if (h < 2) where = add(where, scale(up, 2 - h));
    e.here = { t, at: sub(where, P), base: sub(base.eye, P), dir, r, u };   // for thrown(), which looks ahead: where this frame has the eye from the craft, and what its law goes by
    return { eye: where, target, up: base.up };
  },

  // The chase plane's law at the hour t: how far along the craft's way, out and up its eye is from the craft's middle, how much of the picture's eye is its own (k),
  // and how far it has gone back to the chase camera's (back). mach opens it out before Mach 1; go is Mach 1's hour, null before it. fromTheFlank goes by it for the
  // frame it is in, and onward() for the half second to come.
  flank(e, t, mach, go) {
    const since = go === null ? -1 : Math.max(0, t - go), from = e.back || (since > EYE.back ? go + EYE.back : 0), back = from ? smooth(0, 1.9, t - from) : 0;
    return { ...eyeOf(mach, since), back, k: smooth(0, 2.4, t - e.from) * (1 - back) };
  },

  // How the eye goes on from here, for thrown() to look ahead by. Any eye is taken to go on as it went in the last frame (eyed, m/s) but the chase plane's own, which
  // does not: at Mach 1 it brakes, a frame after the event and so with a start, and it is up to speed again before the tail's shell has come. That one by its way: how
  // far it will have gone x s from now (m), with the craft and by its own law, from where this frame has it.
  onward(ev, eyed, t) {
    const e = this.eye, here = e && ev.first && e.here && e.here.t === t ? e.here : null, v = this.last.v;
    if (!here) return eyed;
    return (x) => {
      if (!(x > 0)) return [0, 0, 0];
      const f = this.flank(e, t + x, 1, ev.t), own = add(add(scale(here.dir, f.along), scale(here.r, f.out * e.side)), scale(here.u, f.up));
      return add(scale(v, x), sub(add(scale(here.base, 1 - f.k), scale(own, f.k)), here.at));
    };
  },

  // The cloud's light, from the lights the near things have this frame.
  lamps(ctx, up) {
    const all = ctx.near.children, sun = all.find((l) => l.isDirectionalLight), sky = all.find((l) => l.isHemisphereLight), of = (c, k) => [c.r * k, c.g * k, c.b * k];
    const l = sun && sky ? lampsOf(of(sun.color, sun.intensity), of(sky.color, sky.intensity), of(sky.groundColor, sky.intensity), dot(ctx.sunSite, up)) : { light: [2.4, 2.4, 2.3], sky: [0.3, 0.35, 0.45], glare: [1, 1, 1] };
    this.glare = l.glare;
    return [l.light, l.sky];
  },

  // Whether the craft is on its way home; and the listeners' wind, blowing while it is, on a day that has none of its own.
  homeward(ctx) {
    const r = ctx.core.ret, want = r && r.phase > 0 && this.calmDay(ctx) ? WEST : 0;
    this.home = Boolean(r && r.phase > 0);
    if (!ctx.box31?.reviewing && this.west !== want && ctx.core.m._oc_boom_air) { ctx.core.m._oc_boom_air(want); this.west = want; }
  },
  calmDay(ctx) { const m = ctx.core.m, w = m._oc_wind_out ? m._oc_wind_out() >> 3 : 0; return !(w && m.HEAPF64[w] > 0); },

  // How long to Mach 1, as the Mach number goes: for a craft on its way through it, and not for one that hangs on it.
  nearly(b) { return b.mach < 1 && this.rate > 2e-3 && 1 - this.least > 0.010 ? (1 - b.mach) / this.rate : Infinity; },

  // Whether this first crossing is one whose shocks come down soon and hard enough for the second shot.
  lands(s) { const ev = this.event; return Boolean(ev && ev.first && ev.lands && ev.lands - ev.t < BESIDE.wait && s.alt < 700 && s.onGround < 0.5 && s.crashed < 0.5 && this.refused === ev.look); },

  // The second shot: from the air beside the path, low, where the craft, its shocks and the ground they are about to strike are
  // in one picture. A cut there, and a cut back. The eye hangs still: the craft goes by it, and then its shocks go over it.
  fromBeside(ctx, P, up) {
    const s = ctx.s, t = s.t, ev = this.event;
    if (this.calm || !ev || !ev.first || ctx.state.skipping) return null;
    const on = !this.eye && this.last && this.lands(s) && t > ev.lands - BESIDE.before && t < ev.lands + BESIDE.after && (this.beside || t < ev.lands - 0.5);   // in time for it, or not at all
    if (!on) { if (this.beside) { this.beside = null; this.over_ = {}; } return null; }
    if (!this.beside) {
      const v = this.last.v, at = add(P, scale(v, ev.lands + BESIDE.on * (ev.lands - ev.t) - t)), f = unit(sub(v, scale(up, dot(v, up)))), side = scale(cross(f, up), ev.side || 1), h = heightOver(at);
      this.beside = { eye: add(add(at, scale(side, BESIDE.out * h)), scale(up, (BESIDE.high - 1) * h)) };
      this.over_ = {};
    }
    this.fov = BESIDE.fov;
    return this.aimed(ctx, this.beside.eye, P, up, 0.36);
  },

  // Toward a craft going by: with the horizon a share `low` of the way up the picture, for as long as the craft is not too high for
  // that; and as it goes by more toward where it is nearest, so that it goes across the picture and does not hang in the middle
  // of it: never so far that it leaves it.
  aimed(ctx, eye, P, up, low) {
    const deg = 180 / Math.PI, to = sub(P, eye), dist = length(to), V = this.last ? this.last.v : [0, 0, 0], v = length(V), look = ctx.input.look;
    const level = (x) => { const h = sub(x, scale(up, dot(x, up))); return length(h) > 1e-3 ? unit(h) : [0, 1, 0]; }, el = Math.asin(clamp(dot(unit(to), up), -1, 1)) * deg;
    let flat = level(to);
    if (v > 60 && dist < 4000) {
      const f = scale(V, 1 / v), s0 = dot(to, f), near = level(sub(to, scale(f, s0))), tca = -s0 / v, w = tca > 0 ? 0.62 * smooth(4.2, 1.4, tca) : 0.62 * (1 - smooth(1.5, 3.4, -tca));
      const half = Math.atan(Math.tan(this.fov / deg / 2) * ctx.camera.aspect), off = Math.atan2(dot(cross(flat, near), up), dot(flat, near)), turn = clamp(w * off, -0.42 * half, 0.42 * half);
      flat = add(scale(flat, Math.cos(turn)), scale(cross(up, flat), Math.sin(turn)));
    }
    const aim = (Math.max((0.5 - low) * this.fov, el - 0.38 * this.fov) / deg) * (el < 0 ? 0.5 : 1);
    const a = look.az * 0.6, side = cross(up, flat), d = add(add(scale(flat, Math.cos(aim) * Math.cos(a)), scale(side, Math.cos(aim) * Math.sin(a))), scale(up, Math.sin(aim)));
    return { eye, target: add(eye, d), up };
  },

  // Where the craft is going through the air, in the site's axes.
  airway(s, axes) {
    if (!(s.tas > 1)) return axes.fwd;
    const a = (s.alpha * Math.PI) / 180, b = (s.beta * Math.PI) / 180;
    return unit(add(add(scale(axes.fwd, Math.cos(a) * Math.cos(b)), scale(axes.right, Math.sin(b))), scale(axes.down, Math.sin(a) * Math.cos(b))));
  },

  // ---- someone on the ground ----

  // Where they stand: by the runway while the craft is near it and slow; ahead of a low pass, a little off the track; else
  // where the shocks that leave the craft a few seconds from now will come down. { p, name, own }: site frame, 1.7 m up.
  seat(ctx, P) {
    const s = ctx.s, b = ctx.core.boom, start = ctx.START, field = length([P[0], P[1], 0]);
    const V = this.last ? this.last.v : [0, 0, 0], vh = Math.hypot(V[0], V[1]);
    const place = (x, y, name, off) => {
      const [lat, lon] = latLonOf([x, y, -(x * x + y * y) / (2 * RE)], start.lat, start.lon);
      if (!ctx.box31?.reviewing) {
        ctx.core.m._oc_boom_ear(1, lat, lon, 1.7);
        ctx.core.read();
      }
      return { p: siteOf(lat, lon, 1.7, start), name, own: 1, t: s.t, off };
    };
    // coming home they stand by the runway, where the boom comes before the craft does
    if (!this.home && s.alt < 3000 && b.mach > 0.6 && vh > 150 && field > 2500) {
      // low and fast: seven seconds ahead, and off to the side by half as much again as it is high, so that the craft, the field
      // and the shocks' foot on it are in one picture; on the Sun's side, with the light on what they watch
      const f = [V[0] / vh, V[1] / vh], way = clamp(vh * 7, 1500, 4000), side = clamp(1.6 * s.alt, 170, 700) * (f[1] * s.sunE - f[0] * s.sunN > 0 ? 1 : -1);
      return place(P[0] + f[0] * way + f[1] * side, P[1] + f[1] * way - f[0] * side, 'under the path');
    }
    if (!this.home && b.reaches > 0.5 && field > 30000) {
      const g = siteOf(b.groundLat, b.groundLon, 0, start), f = vh > 1 ? [V[0] / vh, V[1] / vh] : [0, 0];
      return place(g[0] + f[0] * vh * 6 - f[1] * 400, g[1] + f[1] * vh * 6 + f[0] * 400, 'under the path');
    }
    const e = ears(ctx.core)[0];
    return { p: siteOf(e.lat, e.lon, e.height, start), name: 'beside runway 17C', own: 0, t: s.t };
  },

  fromTheGround(ctx, P) {
    const s = ctx.s, b = ctx.core.boom;
    // a new place when there is none, or when this one has had its boom and the craft has gone on, or has none to come
    if (!this.spot || s.t < this.spot.t || (this.home && this.spot.own !== 0)) this.spot = this.seat(ctx, P);
    else if (this.home) this.spot.t = s.t;
    else {
      const h = this.heard, far = length(sub(P, this.spot.p));
      const done = h && h.waiting < 0.5 && (h.lastT > 0 ? s.t - h.lastT > 9 : true) && far > Math.max(9000, 1.5 * s.alt);
      if (done && s.t - this.spot.t > 6 && (this.spot.own === 0 ? b.reaches > 0.5 && far > 30000 : h.lastT > 0 || h.lit > 0.5 && h.closing > 0.05 || h.lit < 0.5)) {
        const next = this.seat(ctx, P);
        if (length(sub(next.p, this.spot.p)) > 3000) { this.spot = next; this.over_ = {}; } else this.spot.t = s.t;
      }
    }
    const eye = this.spot.p, look = ctx.input.look, to = sub(P, eye), dist = length(to), up = unit(add(eye, [0, 0, RE])), deg = 180 / Math.PI, el = Math.asin(clamp(dot(unit(to), up), -1, 1)) * deg;
    // The lens is as long as leaves the horizon in the picture with the craft, for as long as the craft is not too high for both, and as
    // wide as three of its lengths: so it grows as it comes, and is seen to cross. High and far off it is a long one, to have the craft
    // at all; and wide again before its boom comes down.
    const h = this.heard, due = h && h.waiting > 0 ? h.nextT - s.t : 99, hit = h && h.lastT > 0 ? s.t - h.lastT : 99;
    const wide = clamp(Math.max(1.25 * el + 12, 3 * deg * (34.3 / Math.max(dist, 30)), due < 7 || hit < 6 ? 38 : 0), 18, 60), far = clamp(2 * Math.atan(420 / Math.max(dist, 1)) * deg, 7, wide), open = Math.max(smooth(7, 4.5, due), 1 - smooth(4, 6, hit), 1 - smooth(3500, 11000, dist));
    this.fov = clamp((far + (wide - far) * open) * (look.dist / 70) ** 0.8, 1.2, 75);
    return this.aimed(ctx, eye, P, up, 0.21);
  },

  // ---- each frame ----

  update(ctx) {
    const s = ctx.s, core = ctx.core, b = core.boom, t = s.t, cam = ctx.cam;
    if (this.last && t < this.last.t) this.forget();
    const dir = this.airway(s, ctx.axes), up = ctx.up, view = ctx.VIEWS[ctx.state.view];
    if ((view === GROUND_VIEW || this.beside) && ctx.camera.fov !== this.fov) { ctx.camera.fov = this.fov; ctx.camera.updateProjectionMatrix(); }   // the sky's telescope has just put its own back

    // the way flown, and how fast the Mach number changes
    const dt = this.last ? t - this.last.t : 0;
    this.step = dt;
    if (!this.last || dt > 0) {
      let wind = [0, 0, 0];
      const w = core.m._oc_wind_out ? core.m._oc_wind_out() >> 3 : 0;
      if (w && core.m.HEAPF64[w] > 0) wind = [core.m.HEAPF64[w + 3], core.m.HEAPF64[w + 4], core.m.HEAPF64[w + 5]];
      if (s.alt < 1e5) this.flown.add({ t, P: ctx.P, dir, fwd: ctx.axes.fwd, mach: b.mach, a: b.sound, wind });
      const v = dt > 0 && dt < 30 ? scale(sub(ctx.P, this.last.P), 1 / dt) : [0, 0, 0];
      if (dt > 0) this.rate += ((b.mach - this.last.mach) / dt - this.rate) * Math.min(1, dt / 0.4);
      if (dt > 0 && dt < 1) this.run += s.tas * dt;
      this.last = { t, P: ctx.P, mach: b.mach, v };
    }

    const fast = this.flown.fast(), low = heightOver(ctx.P);
    this.homeward(ctx);
    this.near = b.mach > 1 ? nearShocks(core) : this.near;
    if (this.near) this.near.grown = fast && fast.begun ? grownBy(t - fast.from) : 1;
    this.least = Math.min(this.least, b.mach);
    // The core counts a passage in the step after it. In between the craft is past Mach 1 and the count is what it was under it: that is
    // Mach 1 itself, and has its cloud (it had none, for the one frame that matters most).
    if (b.mach < 1) this.under1 = b.crossings + b.downs;
    const due = b.mach >= 1 && b.crossings + b.downs === this.under1;
    this.crossings(ctx, view);
    this.ears(ctx, view);
    this.thrown(ctx, view, cam, t);
    this.passBy(ctx, view, fast, cam, t);
    this.shaken(ctx, view, t);   // before anything is laid out by the eye: the cloud is thin where the craft is behind it, and has to know where it is seen

    // the cloud: on the craft below Mach 1, and let go of at Mach 1, left where it was in the air
    const ev = this.event && this.event.up && t >= this.event.t ? this.event : null, since = ev ? t - ev.t : -1;
    const air = airOf(s.qbar, low) * (s.onGround < 0.5 && s.crashed < 0.5 ? 1 : 0), near = length(sub(cam, ctx.P)) < 9000 && view !== 'from the Ring';
    // lit as the craft is, by the scene's own Sun and sky (main.js), so that it is gold at dawn; and by a low Sun rather more (chosen)
    const [light, sky] = this.lamps(ctx, up);
    if (b.mach > 0.8 && air > 0 && near) this.things(ctx);
    if (this.vapour) {
      this.vapour.none();
      this.torn.none();
      const cling = ev && since < 1.5, on = cling ? clingOf(since, ev.air * ev.k) : discOf(due ? 1 : b.mach, -1, air * smooth(0, 0.9, t - (b.crossUp < 0.5 && b.downs > 0 ? b.crossT : -1e9))), off = ev && since < 0.7 ? discOf(1, since, ev.air * ev.k) : null;
      if (near && view !== 'cockpit' && (on.thick > 0.004 || (off && off.thick > 0.004))) {
        const press = b.mach > 0.1 ? s.qbar / (0.7 * b.mach * b.mach) : 0, seconds = (SHOULDER - on.shock) / Math.max(s.tas, 100), c = condense(Math.min(low, 9000), clamp(b.mach, 0.97, 1), b.temp, press, seconds);
        // the air is not evenly damp: the cloud beats as the craft runs through it
        on.thick *= clamp(0.86 + 0.20 * Math.sin(t * 9.7 + 3 * draw(SEED, Math.floor(t * 0.7))) + 0.40 * (draw(SEED, Math.floor(t * 9), 3) - 0.5), 0.5, 1.2);
        const mist = { liquid: Math.max(c.liquid, 3e-4), D: spread(c.T, press * 0.67), seconds }, of = (f) => ({ at: ctx.rel(f.P), fwd: three(f.fwd), up: three(scale(f.down, -1)), right: three(f.right) }), rest = { mist, sun: three(ctx.sunSite), light, sky, glare: this.glare };
        if (this.calm) for (const q of [on, off]) if (q) q.flash *= 0.2;   // for who asks for less, hardly a flash
        if (off) this.torn.set(ctx, { ...of({ ...ev.frame, P: add(ev.frame.P, scale(ev.frame.wind, since)) }), ...rest, look: off, alone: true, run: ev.run });
        this.vapour.set(ctx, { ...of({ P: ctx.P, ...ctx.axes }), ...rest, look: on, alone: false, run: this.run });
        if (!this.vapour.mesh.visible) this.vapour.depth.draw(ctx.renderer, ctx.craft, ctx.camera, ctx.renderer.domElement.width, ctx.renderer.domElement.height);
      }
      // from the seat: the same air going by the canopy
      const thick = view !== 'cockpit' ? 0 : cling ? 0.82 * (1 - smooth(0.04, 0.42, since)) * ev.k * ev.air : b.mach < 1 || due ? 0.62 * smooth(0.955, 1, b.mach) ** 1.6 * air : 0;
      this.stream.set(thick * (this.calm ? 0.6 : 1), three(this.airway(s, ctx.axes)), this.run, light, ev ? 0.25 * flashOf(since) * ev.k * ev.air : 0);
    }
    // the torn rings; each thins as it comes over the eye, which is to see the blow and not a fog
    if (this.shellsDrawn) this.shellsDrawn.set(this.shells.map((h) => (h.on && near && view !== 'cockpit' ? { at: three(sub(h.c, cam)), way: three(h.way), r: h.r, w: h.w, k: h.veil * (h.hit ? 0.2 * (1 - smooth(0, 0.08, t - h.hitAt)) : 0.2 + 0.8 * smooth(5, 32, length(sub(h.c, cam)) - h.r)), tear: h.tear, over: heightOver(h.c) } : null)), { up: three(up), sun: three(ctx.sunSite), light, sky });
    // the flash lights the craft too: the sky's light on it, for as long
    const lit = ev ? flashOf(since) * ev.k * ev.air : 0;
    if (lit > 0.05) for (const l of ctx.near.children) if (l.isHemisphereLight) { l.intensity *= 1 + 0.16 * lit; }

    // what lies under a low pass: the land, the sea, or the tops of a cloud
    const floor = fast && this.near ? floorUnder(this.under(ctx), low) : { h: 0, kind: 'land' }, over = low - floor.h;
    this.floor = floor.kind;
    if (fast && this.near && over < 2500) {
      this.things(ctx);
      const colour = THROWN[floor.kind], bright = clamp(dot(ctx.sunSite, up) * 3 + 0.15, 0.03, 1);
      if (dt > 0) this.ground.raise(this.flown, Math.max(fast.from, t - dt), Math.min(fast.to, t), this.near, up, (P) => heightOver(P) - floor.h, SEED, floor.h, floor.kind === 'cloud' ? 1 : 2);
      this.line.set(this.trace(t, up, floor), cam, view === GROUND_VIEW ? 11 : floor.kind === 'cloud' ? 14 : this.beside ? 7 : 3.2, bright * (view === GROUND_VIEW ? 0.8 : 1), floor.h, window.innerHeight / (2 * Math.tan((ctx.camera.fov * Math.PI) / 360)));   // over the grass at one's feet it is a gust, not a line
      this.ground.set({ t, cam, up, colour, light: 1.05 * bright });
    } else if (this.ground) {
      this.line.mesh.visible = false;
      this.ground.set({ t, cam, up, colour: THROWN.land, light: 1 });
    }

    // at the feet of whoever stands on the ground, as the shock comes over the field to them
    const h = view === GROUND_VIEW && this.spot ? this.heard : null, soon = h && h.waiting > 0 && h.nextT - t < 1.2, late = h && h.lastT > 0 && t - h.lastT < 7;
    if (soon || late) {
      this.things(ctx);
      const [age, az, el, dp] = soon ? [t - h.nextT, h.nextAz, h.nextEl, h.nextDp] : [t - h.lastT, h.lastAz, h.lastEl, h.lastDp];
      this.struck.set({
        age, az, el, dp, a: b.sound, at: three(sub(sub(this.spot.p, scale(up, 1.7)), cam)), up: three(up), colour: THROWN[floorUnder(this.under(ctx), 0).kind], light: 1.05 * clamp(dot(ctx.sunSite, up) * 3 + 0.15, 0.03, 1),
        pixels: (0.5 * ctx.renderer.domElement.height) / Math.tan((ctx.camera.fov * Math.PI) / 360),
      });
    } else this.struck?.set(null);

    // through the long lens the field's lamps, each a few pixels whatever the distance, would run together into a bar
    if (view === GROUND_VIEW && this.spot && length(sub(this.spot.p, [0, 0, 0])) > 6000) ctx.airport.group.visible = false;

    this.spark(ctx, view);
    this.sound.update(ctx, { view, ears: this.allEars, spot: this.spot, to: this.nearly(b) });
    this.wordsNow(ctx, view, t);
  },

  // Too far off to have a shape, the craft is a spark to whoever stands on the ground: its drive's light, or the Sun's off its
  // skin, which the haze thins and does not hide.
  spark(ctx, view) {
    if (view !== GROUND_VIEW) { if (this.star) this.star.visible = false; return; }
    if (!this.star) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(3), 3));
      this.star = new THREE.Points(g, new THREE.ShaderMaterial({
        uniforms: { uSize: { value: 6 }, uLight: { value: new THREE.Color() } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
        vertexShader: 'uniform float uSize; void main() { gl_PointSize = uSize; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: `uniform vec3 uLight; void main() { vec2 p = gl_PointCoord * 2.0 - 1.0; float r = dot(p, p); if (r > 1.0) discard;
          gl_FragColor = vec4(uLight * (exp(-r * 22.0) + 0.05 * exp(-r * 4.0)), 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
      }));
      this.star.frustumCulled = false;
      this.star.renderOrder = 7;
      ctx.near.add(this.star);
    }
    const s = ctx.s, far = length(sub(ctx.P, ctx.cam)), high = ctx.renderer.domElement.height, px = (34 / far) * (high / 2) / Math.tan((ctx.camera.fov * Math.PI) / 360);
    const lit = s.throttle > 0.05 ? 1.6 * s.throttle : 0.42 * clamp(dot(ctx.sunSite, ctx.up) * 6 + 0.4, 0, 1), k = clamp(1.35 - px / 9, 0, 1);
    this.star.visible = k > 0 && far < 250000 && far > 300;
    if (!this.star.visible) return;
    this.star.position.set(...ctx.rel(ctx.P));
    this.star.material.uniforms.uSize.value = clamp((9 + 3 * lit) * (high / 720), 6, 26);
    this.star.material.uniforms.uLight.value.setRGB(...(s.throttle > 0.05 ? [2.2, 2.4, 2.9] : [1.9, 1.8, 1.65])).multiplyScalar(0.7 * lit * k);
  },

  // What the Earth has under the craft now, its cloud and all (earth.below); null where the page's Earth cannot say.
  under(ctx) {
    if (typeof ctx.earth?.below !== 'function') return null;
    const [lat, lon] = latLonOf(ctx.P, ctx.START.lat, ctx.START.lon);
    return ctx.earth.below(lat, lon);
  },

  // Where the shocks' foot is on what lies under the craft now: its leading edge and then its trailing one, from side to side: { p, f (the way it runs), k (how hard, 0 to 1) }, or null where it is not.
  trace(t, up, floor) {
    const half = LINE_N / 2, out = new Array(LINE_N).fill(null), h = (P) => heightOver(P) - floor.h, back = floor.kind === 'cloud' ? 1 : 2;
    for (let i = 0; i < half; i++) {
      const around = -1.42 + (2.84 * i) / (half - 1), foot = footOf(this.flown, t, around, up, h);
      for (const [k, at, way] of [[foot.on, i, 1], [foot.back, LINE_N - 1 - i, -1]]) {
        if (!k || k.way > 6000 || Math.abs(k.t - t) > 0.2) continue;
        const pa = back * this.near.at(k.way * Math.sqrt(1 - 1 / (k.s.mach * k.s.mach))).dp;
        out[at] = { p: k.p, f: scale(unit([k.s.dir[0], k.s.dir[1], 0]), way), k: clamp((pa - 60) / 1500, 0, 1) * smooth(1.42, 1.1, Math.abs(around)) };
      }
    }
    return out;
  },

  // Mach 1, up or down, as the core has counted it.
  crossings(ctx, view) {
    const s = ctx.s, b = ctx.core.boom, n = b.crossings + b.downs, ev = this.event;
    if (ev && ev.first && b.reaches > 0.5 && s.t < (ev.lands ?? Infinity)) {   // when the first ray lands, as the core has it; the hardest is there a breath later
      if (!(ev.lands <= b.groundT)) ev.lands = b.groundT;
      ev.hard = Math.max(ev.hard || 0, b.groundDp);
    }
    if (this.seen === null || n < this.seen) { this.seen = n; return; }
    if (n === this.seen) return;
    this.seen = n;
    // Up, it is Mach 1's own hour. Down, the core is sure of it only at Mach 0.98 (so that a craft on Mach 1 is not counted again and again),
    // and a craft that slows gently is seconds getting there: what stood on it lets go then.
    const upward = b.crossUp > 0.5, first = upward && b.crossings === 1, when = upward ? b.crossT : s.t, at = this.flown.at(when) || this.flown.newest;
    if (s.t - when > 1.5 || this.step > 1.5 || ctx.state.skipping) return;   // gone by in a skip, or at a hundredfold: no show for it
    if (!at) return;   // through Mach 1 in the open Ring's air, 500 km up: none of that way is kept (above), and the show is the Earth's sky's
    // A passage is one that comes from under Mach 1: a craft that hangs on it, a thousandth over and a thousandth under, does not
    // boom each time. The whole of it for a hundredth under, and for one that comes some seconds after the last.
    const dip = 1 - this.least, k = (dip > 0.010 ? 1 : 0.45 * smooth(0.001, 0.010, dip)) * (when - this.lastFull < 2 ? 0.4 : 1), air = airOf(b.crossQbar, heightOver(at.P));
    this.least = upward ? 2 : this.least;
    this.event = { t: when, up: upward, first, words: machWords(b), k, air, run: this.run, frame: { P: at.P, fwd: ctx.axes.fwd, down: ctx.axes.down, right: ctx.axes.right, wind: at.wind } };
    if (k * air < 0.05) return;
    if (upward && k > 0.9) this.lastFull = b.crossT;
    this.things(ctx);
    // up: the nose's shell and the tail's. Down: what stood on the craft lets go, once, and softer
    this.shells = (upward ? LET_GO : [{ ...LET_GO[0], k: 0.4 }]).map((l) => ({ ...l, t: when + l.after, hard: l.k * k * air, on: false, c: null, r: 0, wind: at.wind, hit: false }));
  },

  // The two shells: let go each at its hour where its end of the craft then is, going out at the speed of sound in the air, and over
  // the eye with a blow. In the cockpit the hull has them as they leave it. Whoever stands on the ground has the core's own hour, and
  // for them these are only seen, close by the craft.
  thrown(ctx, view, cam, t) {
    const sound = ctx.core.boom.sound, eyed = this.eyeWas && t > this.eyeWas.t && t - this.eyeWas.t < 1 ? scale(sub(cam, this.eyeWas.cam), 1 / (t - this.eyeWas.t)) : this.last.v;
    this.eyeWas = { cam, t };
    for (const h of this.shells) {
      const age = t - h.t;
      if (age < 0) continue;
      if (!h.c) { const q = this.flown.at(h.t) || this.flown.newest; h.c0 = add(q.P, scale(q.fwd, h.at)); h.wind = q.wind; h.a = q.a; h.way = q.dir; h.gap = -length(sub(cam, h.c0)); h.gapAt = h.t; }
      h.c = add(h.c0, scale(h.wind, age));
      const o = shellOf(age, h.a || sound, h.hard), far = length(sub(cam, h.c)), gap = o.r - far, was = { gap: h.gap, at: h.gapAt };
      h.gap = gap; h.gapAt = t;
      Object.assign(h, { r: o.r, w: o.w, tear: o.tear, veil: o.k, bend: o.bend, on: o.k > 1e-5 });
      if (view === GROUND_VIEW) { h.veil *= 1 - smooth(120, 260, o.r); h.bend *= 1 - smooth(120, 260, o.r); h.hit = true; h.hitAt = 1e9; continue; }
      if (h.hit || view === 'from the Ring') continue;
      const aboard = view === 'cockpit';
      if (!aboard && gap <= 0) continue;
      h.hit = true;
      h.hitAt = t;   // once it has gone over the eye there is no more of it to see but what is behind
      if (age > 1.2) continue;
      // when it was there, between the last frame and this one: however few the frames, the two are as far apart as they are
      const back = aboard ? age : was.gap < 0 ? ((t - was.at) * gap) / (gap - was.gap) : 0;
      h.struck = t - back;
      this.struckBy(ctx, { t: t - back, which: h.which, k: h.hard, from: aboard ? scale(ctx.axes.fwd, 1) : sub(h.c, cam), aboard, far });
    }
    // The tail's is let go so that it comes to this eye GAP after the nose's, wherever the eye is: looked ahead for in every frame until it has gone.
    const nose = this.shells.find((h) => h.which === 'nose'), tail = this.shells.find((h) => h.which === 'tail' && !h.c), ev = this.event;
    if (tail && nose && nose.c && ev && view !== 'cockpit' && view !== GROUND_VIEW && view !== 'from the Ring') {
      const a = nose.a || sound, onward = this.onward(ev, eyed, t), first = nose.hit ? nose.struck - t : until(sub(nose.c, cam), nose.r, onward, a);
      tail.t = clamp(t + letGoIn(first, sub(add(ctx.P, scale(ctx.axes.fwd, tail.at)), cam), this.last.v, onward, a), ev.t + 0.10, ev.t + 0.60);   // the tail itself is by a tenth of a second after the nose
    }
    this.shells = this.shells.filter((h) => t - h.t < 2.5);
  },

  // One of the moment's blows: the kick, the streaks and the split of the picture, the hull ringing, the crack.
  struckBy(ctx, h) {
    this.blows.push({ t: h.t, g: BLOW * h.k });
    // it comes from where its end of the craft was; on the picture it is drawn from between there and the craft, for the eye is on that
    const to = h.aboard ? h.from : add(scale(unit(h.from), 0.10), scale(unit(sub(ctx.P, ctx.cam)), 0.90)), at = this.onScreen(ctx, to);
    this.hits.push({ t: h.t, x: at.x, y: at.y, k: h.k });
    if (this.hits.length > 2) this.hits.shift();
    this.sound.blow(ctx, h);
  },

  // Where a direction is on the picture: its half height 1, held within reach of its edges; what is behind the eye is out of it.
  onScreen(ctx, way) {
    const q = new THREE.Vector3(...three(unit(way))).applyQuaternion(ctx.camera.quaternion.clone().invert()), f = 1 / Math.tan((ctx.camera.fov * Math.PI) / 360), z = Math.max(0.2, -q.z);
    return { x: clamp((q.x / z) * f, -3, 3), y: clamp((q.y / z) * f, -3, 3), ahead: q.z < 0 };
  },

  // A1 / SND-001. A camera riding with the aircraft is not a second microphone.
  // Keep the transonic shell pair in thrown() and real ground arrivals in ears().
  // Only a flyby or the detached low-pass camera listens to standing fronts.
  passBy(ctx, view, fast, cam, t) {
    // The low-pass pose may keep its last eye cached after time is skipped,
    // a view change or a fresh crossing. A cached pose is not a live ear.
    const detached = view === 'chase' && this.beside && this.event?.first && !this.calm && !this.eye;
    const ear = view === 'flyby' ? (ctx.fx?.flyby?.pass ?? 'flyby')
      : detached ? this.beside : null;
    const live = ear != null && fast && this.near && !ctx.state.skipping &&
      ctx.state.running !== 0 && !(ctx.state.running > 2) &&
      !(this.event && this.event.up && t - this.event.t < 5 && !this.beside) &&
      Math.hypot(cam[0]-ctx.P[0], cam[1]-ctx.P[1], cam[2]-ctx.P[2]) < 5000;
    // A cut from behind to ahead is a new listener, never a shock crossing.
    const listener = live ? ear : null;
    if (this.passEar !== listener) { this.passEar = listener; this.over_ = {}; }
    if (live && this.step > 0) this.passing(ctx, fast, cam, t);
  },

  // A shock over the eye: it was ahead of it and is behind, or the other way. An eye the front's rim only grazes, now in it and
  // now not, is struck the once.
  passing(ctx, fast, cam, t) {
    for (const which of Object.keys(SHOCKS)) {
      const g = gone(this.flown, cam, t, which, this.near), was = this.over_[which], now = g ? g.ago > 0 : Boolean(was && was.in), dp = g ? g.dp : was ? was.dp : 0;
      this.over_[which] = { in: now, dp, t };
      if (!was || was.in === now || t - was.t > 0.6 || !(dp > 15) || (this.eye && this.eye.back)) continue;   // catching the craft up it is no one's ear
      const hit = now ? t - clamp(g.ago, 0, t - was.t) : (t + was.t) / 2;
      this.strike(ctx, { t: hit, dp, which, from: sub(ctx.P, cam), camera: true });
    }
  },

  // The shocks' coming to the person on the ground, from the core.
  ears(ctx, view) {
    this.allEars = ears(ctx.core);
    // on the way home whoever is aboard, or watches from anywhere else, has it from the field, faintly, as over the radio
    const field = this.allEars[0];
    if (this.home && this.field && field.heard > this.field.heard && ctx.s.t - field.lastT < 1 && view !== GROUND_VIEW && !ctx.state.skipping) {
      this.sound.fromAfar(ctx, field);
      ctx.say(`They have heard you over the field: two booms, ${field.lastDur.toFixed(2)} s apart`);
    }
    this.field = field;
    const own = view === GROUND_VIEW && this.spot ? this.spot.own : -1, e = own >= 0 ? this.allEars[own] : null, before = this.heard;
    this.heard = e;
    if (!e || !before || before.own !== own) { if (e) e.own = own; return; }
    e.own = own;
    if (e.heard > before.heard && ctx.s.t - e.lastT < 1) {
      const az = (e.lastAz * Math.PI) / 180, el = (e.lastEl * Math.PI) / 180, from = [Math.sin(az) * Math.cos(el), Math.cos(az) * Math.cos(el), Math.sin(el)];
      this.strike(ctx, { t: e.lastT, dp: e.lastDp, which: 'bow', from, ground: true });
      this.strike(ctx, { t: e.lastT + e.lastDur, dp: 0.9 * e.lastDp, which: 'tail', from, ground: true, quiet: true });
    }
  },

  // One of the craft's standing shocks goes over the eye, or a boom comes down on it: the shake, the picture's kick, the crack.
  strike(ctx, h) {
    this.things(ctx);
    this.blows.push({ t: h.t, g: blowOf(h.dp) });
    const at = this.onScreen(ctx, h.from);
    this.hits.push({ t: h.t, x: at.x, y: at.y, k: clamp((h.ground ? 1.5 : 1) * blowOf(h.dp) / 2.6, 0.08, 1) });
    if (this.hits.length > 2) this.hits.shift();
    if (h.camera) this.sound.crack(ctx, h);
  },

  shaken(ctx, view, t) {
    this.blows = this.blows.filter((x) => t - x.t < 6);
    // Shock effects and audio still run. Head motion comes from WebXR.
    if(ctx.xr?.active)return;
    const b = ctx.core.boom, inside = view === 'cockpit' ? 1 : view === 'chase' ? 0.5 : 0;
    const blows = this.blows.filter((x) => !x.inside || inside > 0).map((x) => (x.inside ? { t: x.t, g: x.g * inside } : x)), rms = shudder(b.buffetG) * (view === 'cockpit' ? 0.8 : view === 'chase' ? 1 : 0);
    const hud = document.getElementById('hud');
    if (!(rms > 0.002) && blows.length === 0) { if (this.moved) { hud.style.transform = ''; this.moved = false; } return; }
    const k = shake(t, { rms, blows, calm: this.calm, seed: SEED }), c = ctx.camera, narrow = c.fov / 60;   // a long lens shakes no more on the screen
    c.quaternion.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(k.pitch * narrow, k.yaw * narrow, k.roll)));
    c.position.copy(new THREE.Vector3(k.x, k.y, k.z).applyQuaternion(c.quaternion));
    c.updateMatrixWorld();
    // the instruments shake against the eye: they are fixed to the craft, and the eye to a neck
    if (view === GROUND_VIEW) { if (this.moved) { hud.style.transform = ''; this.moved = false; } return; }   // on the ground there are none to shake
    const px = 180 * (view === 'cockpit' ? 1 : 0.5);
    hud.style.transform = `translate(${(-k.yaw * px).toFixed(2)}px, ${(k.pitch * px).toFixed(2)}px) rotate(${(-k.roll * 0.35).toFixed(4)}rad)`;
    this.moved = true;
  },

  // Over the finished scenes, the frame's own target still bound (main.js).
  over(ctx) {
    const t = ctx.s.t, b = ctx.core.boom, fast = this.flown.fast(), view = ctx.VIEWS[ctx.state.view], { renderer, pipeline, camera } = ctx;
    const ev = this.event, since = ev ? t - ev.t : 1e9;
    if (this.fronts) this.warm(ctx);
    // (and the copy of the picture, as large as the picture, is taken once while there is time: its first is work for the card as well.
    // Where there is a target to copy, when the shader it is copied by is there.)
    const kind = pipeline.target ? 'light' : 'canvas';
    if (this.fronts && this.copied !== kind && (!pipeline.target || (this.copy.quad && ctx.ready(this.copy.quad.material)))) { this.copied = kind; this.copy.take(renderer, pipeline); }
    // the shocks as they stand, lines where the eye looks along them: for the second shot, for whoever stands on the ground as they
    // come down the sky, and for as long as a low pass has them strong
    let fade = ctx.s.qbar > 30000 && b.mach > 1 && since > 5 ? 0.8 : 0;
    if (this.beside) fade = 0.9;
    if (view === GROUND_VIEW) fade = this.spot && length(sub(ctx.P, this.spot.p)) < 2500 ? 0.9 : 0;
    const near = this.near && fast && fade > 0.01 && view !== 'from the Ring' && ctx.alt < 30000, linear = Boolean(pipeline.target), white = this.glare.map((x) => (linear ? 3 * x : Math.sqrt(x))), calm = this.calm ? 0.2 : 1;
    const hits = this.hits.map((h) => ({ ...h, age: t - h.t, k: h.k * calm })).filter((h) => h.age >= 0 && h.age < 0.6);
    this.hits = this.hits.filter((h) => t - h.t < 0.6);
    if (near) {
      this.things(ctx);
      // (of each sheet only the cells that can show are sent, boom-draw.js, cells: by the same way, lens and openness as it is drawn with)
      const going = three(fast ? this.flown.newest.dir : [1, 0, 0]), open = view !== GROUND_VIEW && !this.beside;
      if (this.fronts.set(this.flown, t, this.near, ctx.up, ctx.cam, { going, fov: camera.fov, open })) {
        const p = ctx.s.qbar / (0.7 * b.mach * b.mach), rho = (1.4 * p) / (b.sound * b.sound);
        this.fronts.draw(renderer, camera, this.copy.take(renderer, pipeline), { index: indexStep(1, p, rho), fade, white, hard: (view === GROUND_VIEW || this.beside ? 1.5 : 1) * (pipeline.target ? 1.25 : 1), open, going, drift: three(ctx.cam), sun: three(ctx.sunSite) });
      }
    }
    // the calm: two clean cones on the craft, of glass, where the cloud has cleared
    const glass = ev && ev.up && view !== 'cockpit' && view !== 'from the Ring' ? ev.k * ev.air * smooth(0.8, 1.5, since) * (1 - smooth(3.2, 5.2, since)) * (1 - smooth(1.10, 1.22, b.mach)) * smooth(0.995, 1.002, b.mach) : 0;
    if (glass > 0.01 && ctx.craft.group.visible) {
      this.things(ctx);
      this.glass.draw(renderer, camera, this.copy.take(renderer, pipeline), { at: ctx.rel(ctx.P), fwd: three(ctx.axes.fwd), up: three(scale(ctx.axes.down, -1)), right: three(ctx.axes.right), sun: three(ctx.sunSite), k: glass, white });
    }
    // the moment: the shells' bending, the flash, the blows
    const shells = view === 'from the Ring' ? [] : this.shells.filter((h) => h.on && h.bend > 0.01).map((h) => ({ at: ctx.rel(h.c), way: three(h.way), r: h.r, over: heightOver(h.c), k: h.bend * (this.calm ? 0.35 : 1) }));
    let flash = null;
    if (ev && ev.up && since >= 0 && since < 0.8 && view !== 'from the Ring') {
      const at = this.onScreen(ctx, view === 'cockpit' ? this.airway(ctx.s, ctx.axes) : sub(add(ev.frame.P, scale(ev.frame.fwd, -4)), ctx.cam)), share = view === 'cockpit' ? 0.3 : clamp(75 / length(sub(ev.frame.P, ctx.cam)), 0.02, 1.3);   // from the seat it is outside the glass: the cabin is seen by it, and not lost in it
      flash = { x: at.x, y: at.y, k: at.ahead ? 0.17 * flashOf(since) * ev.k * ev.air * calm * share : 0 };
    }
    if (!shells.length && !hits.length && !(flash && flash.k > 0.004)) return;
    this.things(ctx);
    this.blow.draw(renderer, camera, this.copy.take(renderer, pipeline), { hits, shells, up: three(ctx.up), sun: three(ctx.sunSite), flash, white, linear, blind: view === 'cockpit' ? 0.15 : 1 });
  },

  // ---- the words ----

  // One thing at a time: the Mach number counting up as the first crossing nears; the words, that strike with the shock and
  // settle; under them one line and then the next. On the ground, how long until the boom; and then what it was.
  wordsNow(ctx, view, t) {
    const s = ctx.s, b = ctx.core.boom, e = this.event, el = this.words, x = e ? t - e.t : -1, h = this.heard, down = view === GROUND_VIEW && h && h.lastT > 0 ? t - h.lastT : -1;
    let kind = '', title = '', lines = [], on = 0, hit = 9;
    if (down >= 0 && down < 5.5 && h.lastDp > 5) {
      const twice = Math.round(h.lastKind) === KIND.n && h.lastDur > 0.03;
      [kind, title, hit, on] = h.lastDp > 30 ? ['boom', 'SONIC BOOM', down, 1 - smooth(4.2, 5.5, down)] : ['faint', 'Boom, boom', down, 1 - smooth(4.2, 5.5, down)];
      lines = [[0.9, 5.5, `${h.lastDp < 100 ? h.lastDp.toFixed(0) : (h.lastDp / 1000).toFixed(1)} ${h.lastDp < 100 ? 'Pa' : 'kPa'}${twice ? `, twice, ${h.lastDur.toFixed(2)} s apart` : ''}`]];
    } else if (e && x >= WORDS_AT && (e.first || !e.up) && view !== GROUND_VIEW && !(this.beside && t > e.lands)) {
      const stay = !e.first ? 2.2 : this.lands(s) ? 4.0 : 5.2;   // gone before the second shot
      [kind, title, hit, on] = [e.first ? 'one' : 'later', e.words.title, x - WORDS_AT, 1 - smooth(stay, stay + 1.2, x)];
      lines = e.first ? [[0.5, 2.5, e.words.lines[0]], [2.5, 9, e.words.lines[1]]] : [[0, 9, e.words.lines[0]]];
    } else if (e && this.beside && t > e.lands) {   // low down, once the ground has been struck
      const y = t - e.lands;
      [kind, title, on] = ['struck', `${(e.hard / 1000).toFixed(1)} kPa on the ${this.floor === 'sea' ? 'sea' : this.floor === 'cloud' ? 'cloud' : 'ground'}`, smooth(0, 0.2, y)];
    } else if (this.holding && b.crossings === 0 && b.mach > 0.95 && b.mach < 1 && this.rate > 0) {
      [kind, title, on] = ['count', (Math.floor(b.mach * 1000) / 1000).toFixed(3), 0.85 * smooth(0.95, 0.965, b.mach)];
    }
    // the instruments step back for the moment itself, and for whoever stands in a field, who has none
    const soon = view === GROUND_VIEW && h && ((h.waiting > 0 && h.nextT - t < 9) || (down >= 0 && down < 5));
    const hush = !this.calm && (soon || ((view === 'chase' || view === 'cockpit') && (kind === 'count' ? b.mach > 0.965 : e && e.up && e.k * e.air > 0.5 && x >= 0 && x < (e.first ? 5.4 : 1.6) || this.beside || this.nearly(b) < 0.35))), hud = document.getElementById('hud');
    if (this.hushed !== hush) { hud.classList.toggle('hush', hush); this.hushed = hush; }
    if (hush) { hud.classList.toggle('flown', s.auto < 0.5 && !(e && e.up && x >= 0 && x < 1.6)); hud.classList.toggle('cabin', view === 'cockpit'); }   // a hand on the stick keeps its mark, but for the moment itself; aboard they stay, and shake
    if (this.afield !== (view === GROUND_VIEW)) { this.afield = view === GROUND_VIEW; hud.classList.toggle('field', this.afield); }
    if (on > 0) {
      // on the side away from the craft; and the moment's own words stay where they struck, wherever the eye goes then
      let aside = Boolean(this.eye && this.eye.side > 0);
      if (kind === 'one') aside = e.aside = e.aside ?? aside;
      const line = lines.find((q) => hit >= q[0] && hit < q[1]), say = line ? line[2] : '', right = view === 'cockpit' || (view === 'chase' && aside), key = `${kind} ${title} ${say} ${right} ${view === 'cockpit'}`;
      if (this.shown !== key) {
        this.shown = key;
        el.className = `${kind}${right ? ' right' : ''}${view === 'cockpit' ? ' aboard' : ''}`;
        el.replaceChildren(Object.assign(document.createElement('b'), { textContent: title }), Object.assign(document.createElement('span'), { textContent: say }));
      }
      // struck: it comes in wide and bright and is drawn together within a tenth of a second; its line comes up softly
      const k = this.calm || kind === 'count' || kind === 'later' || kind === 'struck' || kind === 'faint' ? 0 : Math.exp(-hit / 0.075), first = el.firstChild, under = el.lastChild;
      first.style.letterSpacing = k > 0.004 ? `${(0.22 * k - 0.01).toFixed(3)}em` : '';
      el.style.transform = k > 0.004 ? `scale(${(1 + 0.40 * k).toFixed(3)})` : '';
      el.style.filter = k > 0.02 ? `brightness(${(1 + 1.5 * k).toFixed(2)})` : '';
      under.style.opacity = line ? (smooth(line[0], line[0] + 0.35, hit) * (1 - smooth(line[1] - 0.3, line[1], hit))).toFixed(2) : '0';
    } else this.shown = '';
    el.style.opacity = on.toFixed(3);

    let place = '', next = '';
    if (view === GROUND_VIEW && this.spot && down < 0) {
      const far = length(sub(ctx.P, this.spot.p)), away = length([this.spot.p[0], this.spot.p[1], 0]);
      if (h && h.waiting > 0) next = h.nextT - t < 90 ? `boom in ${Math.max(0, h.nextT - t).toFixed(1)} s` : `boom in ${Math.floor((h.nextT - t) / 60)} min ${Math.floor((h.nextT - t) % 60)} s`;
      place = this.spot.own === 0 ? 'Beside runway 17C' : `On the ground under the path, ${fmtDistance(away)} from the runway`;
      place += s.onGround > 0.5 ? '' : `\nthe craft ${fmtDistance(far)} away, Mach ${b.mach.toFixed(2)}`;
    }
    if (this.note.dataset.said !== `${next}|${place}`) {
      this.note.dataset.said = `${next}|${place}`;
      this.note.replaceChildren(...(next ? [Object.assign(document.createElement('b'), { textContent: next })] : []), ...(place ? [document.createTextNode(place)] : []));
    }
  },

  hud(ctx) {
    const b = ctx.core.boom;
    return b ? boomLines(b, ctx.s, window.innerWidth < 560) : [];
  },

  status() { return this.sound && this.sound.failed ? { line: `THE BOOM'S SOUND: ${this.sound.failed}`, hint: '' } : null; },
};
