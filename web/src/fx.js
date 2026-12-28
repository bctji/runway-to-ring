import { Rubber17 } from './rubber17.js';
// fx.js — what the flight does to the air and the light about the craft, and to the craft itself: its parts moving as
// they are told, the exhaust and what it lights, mist off a wing pulled hard, a trail in the cold, smoke and dust, the
// small thrusters, the fire of an entry and the skin that glows from it. Everything shown comes from the core's
// readouts and from seeds, by the flight's own clock; nothing here flies. The sums are fx-math.js's and fx-now.js's,
// without a browser; how much of it is drawn is the tier's (quality.js). MIT.

import * as THREE from 'three';
import { CRAFT_OUT, Motion } from './craft-motion.js';
import { PanelScreens } from './craft-panel.js';
import { LAMPS } from './craft-shape.js';
import { START } from './core.js';
import { add, dot, inSight, length, scale, sub, three } from './frames.js';
import { shake } from './boom-math.js';
import { Flyby, Weight, jolt, roughness } from './fx-camera.js';
import { FLOOD, floodLight } from './craft-flood.js';
import { Beam } from './fx-beam.js';
import { Crash } from './fx-crash.js';
import { Sheath } from './fx-entry.js';
import { Haze } from './fx-haze.js';
import { Pool } from './fx-light.js';
import { load13, station13 } from './fx-load13.js';
import { SAMPLES13, Wake13 } from './fx-load13-wake.js';
import {
  brakeTemp, contrail, exhaust, follow, hotLight, humidity, leeMist, plumeLamp, portsFor, RING_MIST, ringDamp, seeded, sheath, splash, stopDown, transonic, tyreSmoke, valve,
  KEEP, keepMuch, mistSeen, waterLight,
} from './fx-math.js';
import { Mist } from './fx-mist.js';
import { alongCraft, atCraft, floorUnder, flowPast, jetsNow, paintAirframe12 } from './fx-now.js';
import { Plumes } from './fx-plume.js';
import { Ports } from './fx-ports.js';
import { Puffs, setKeep } from './fx-puffs.js';
import { Ribbons, Track } from './fx-ribbons.js';
import { CraftDepth } from './fx-volume.js';

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const D2R = Math.PI / 180, THRUST = 706e3;   // N, the drive's at full (orbit_core's T_MAX)
const FLOOD_SHAFT = [120, 0.36];   // the floods' shaft in the air (craft-flood.js): m long, and the tangent of half its spread
const PLUME_LIGHT = [120, 160, 240], LAMP_LIGHT = [9000, 8600, 7700], RUNWAY = [0.21, 0.205, 0.19], DECK = [0.085, 0.09, 0.10];

const FLYBY_VIEW = 'flyby';

export const fx = {
  name: 'fx',

  init(ctx) {
    ctx.core.addBlock('craft', '_oc_craft_out', '_oc_craft_out_len', CRAFT_OUT);
    this.motion = new Motion();
    this.group = new THREE.Group();      // the craft's own frame again, seen from the cockpit too, where the craft is not drawn
    this.group.name = 'fx';
    this.skin = [300, 300, 300];         // K: the nose's carbon, the edges', the belly's tiles
    this.trails = [new Track({ every: 0.3, apart: 70, life: 75, most: 260 }), new Track({ every: 0.3, apart: 70, life: 75, most: 260 })];
    this.tips = [0, 1].map(() => new Track({ every: 0.04, apart: 4, life: 1.6, most: SAMPLES13 }));
    this.ropes = [0, 1].map(() => new Track({ every: 0.04, apart: 4, life: 1.4, most: SAMPLES13 }));
    this.fire = new Track({ every: 0.4, apart: 700, life: 42, most: 120 });
    this.exposure = ctx.renderer.toneMappingExposure;   // the page's own, which an entry's fire closes down
    this.airAt = this.airReader(ctx.core);
    this.crash = null;
    ctx.fx = this;   // for whoever wants the craft's depth or the mist's numbers, and for the tests
    this.last = { t: null, compress: [0, 0, 0], shed: 0, dust: 0, wash: 0 };
    this.panel = typeof document === 'undefined' ? null : new PanelScreens(ctx.quality.craft.detail > 0 ? 1200 : 600);
    this.build(ctx);
    if (!ctx.VIEWS.includes(FLYBY_VIEW)) ctx.VIEWS.push(FLYBY_VIEW);
    this.weight = new Weight();
    this.flyby = new Flyby();
    this.jolts = [];
  },

  // The eye (main.js asks every feature in turn): the chase camera with a little weight, and the flyby. The sound barrier's
  // own moves come first and are left alone (boom-view.js).
  pose(ctx, base, { axes, P, up }) {
    const s = ctx.s, view = ctx.VIEWS[ctx.state.view], calm = Boolean(ctx.boom && ctx.boom.calm);
    if (view === 'chase' && s.crashed < 0.5) {
      const x = this.weight.step(s.t, P);
      if (calm || (ctx.boom && ctx.boom.eye)) return null;
      return { ...base, eye: this.above(add(base.eye, x), up) };
    }
    this.weight.clear();
    if (this.crash && s.crashed > 0.5 && !(calm && view === 'cockpit')) {
      const site = (d) => add(add(scale(axes.fwd, d[0]), scale(axes.down, -d[1])), scale(axes.right, d[2]));
      if (view === 'chase') { const f = this.crash.follow(ctx.dt); return { ...base, eye: this.above(add(base.eye, site(f.eye)), up), target: add(base.target, site(f.target)) }; }
      if (view === 'cockpit') {   // strapped in: the cabin is whole, and goes where it goes
        const n = this.crash.seat(ctx.dt), as = (d) => site(new THREE.Vector3(dot(d, axes.fwd), -dot(d, axes.down), dot(d, axes.right)).applyQuaternion(n.turn).toArray()), eye = add(P, site(n.p));
        return { ...base, eye, target: add(eye, as(sub(base.target, base.eye))), up: as(base.up) };
      }
    }
    if (view !== FLYBY_VIEW) { this.flew = null; return null; }
    const from = this.flew && s.t >= this.flew.t && s.t - this.flew.t < 60 ? this.flew : null, gone = from ? s.t - from.t : 0;
    const moved = from && gone > 0 ? scale(sub(P, from.P), 1 / gone) : null, speed = moved ? length(moved) : from ? from.speed : 0;
    const dir = speed > 3 && moved ? moved : from && from.speed > 3 ? from.dir : axes.fwd;
    this.flew = { t: s.t, P: [...P], speed, dir };
    // by the flight's clock, but no faster than the page's own when time is speeded up: it is someone's eye
    const f = this.flyby.step(Math.min(gone, ctx.dt * 1.25), { P, dir, up, speed, wide: ctx.input.look.dist / 70, clear: (p) => this.above(p, up) });
    if (ctx.camera.fov !== f.fov) { ctx.camera.fov = f.fov; ctx.camera.updateProjectionMatrix(); }
    return { eye: f.eye, target: P, up, fov: f.fov };
  },
  // Struck too hard: a wreck, from how the craft was going against what it struck (fx-crash.js). The core stops the craft where
  // it is, and its time goes on.
  struck(ctx, s, t) {
    if (this.crash && (s.crashed < 0.5 || t < this.crash.at)) { this.crash.dispose(ctx.craft); this.crash = null; }
    if (s.crashed < 0.5 || this.crash) return;
    const { deck, ringAir } = ctx.core, nearRing = s.ringRange < 12000, was = ctx.craft.state;
    const floor = floorUnder({ s, P: ctx.P, up: ctx.up, deck, ringAir }), v = this.went && this.went.t > t - 2 ? this.went.v : [0, 0, 0];
    // high over the floor it is something that stands which it struck, a tower or the Ring's own hub: that stops it with the whole
    // of its speed for a blow, and what is left of it falls to the street, or where there is nothing to fall to drifts back a little
    const aloft = !floor || floor.height > 25, share = !floor ? -0.15 : aloft ? 0.12 : 1;
    const how = {
      v: v.map((x) => share * x), blow: aloft ? Math.hypot(...v) : null, up: floor ? alongCraft(ctx.axes, floor.up) : [0, 1, 0], height: floor ? Math.max(0.3, floor.height) : null, g: floor ? 9.81 : 0,
      air: nearRing ? (ringAir && ringAir.open > 0.5 ? ringAir.nozzleSigma : 0) : this.airAt(s.alt).rho / 1.225, soft: !nearRing && !this.paved(ctx.P), gear: was.gear > 0.5, swivel: was.swivel, seed: 1 + (Math.round(t * 50) % 997),
    };
    this.crash = new Crash({ at: t, how, prop: s.prop / 1000, group: this.group, detail: this.tier.craft.detail });
  },
  // On the runway it took off from: hard, and no earth to plough.
  paved(P) { const h = START.hdg * D2R, along = P[0] * Math.sin(h) + P[1] * Math.cos(h), across = P[0] * Math.cos(h) - P[1] * Math.sin(h); return along > -120 && along < 4080 && Math.abs(across) < 24; },
  // How it goes against what it might strike, the craft's axes, kept for when it does: the floor under it, or the Ring.
  watch(ctx, onDeck, t, dt) {
    const s = ctx.core.s;
    if (s.crashed > 0.5) return;
    if (!onDeck && s.ringRange < 12000) { this.stood = null; this.went = { t, v: alongCraft(ctx.axes, [s.vrelE, s.vrelN, s.vrelU]) }; return; }
    const f = this.frameOf(ctx, onDeck), here = f.place(ctx.craft.group.position), was = this.stood;
    this.stood = { p: here, onDeck };
    if (!(dt > 0) || dt > 0.5 || !was || was.onDeck !== onDeck) return;
    const v = f.back(new THREE.Vector3(...here.map((x, k) => (x - was.p[k]) / dt))).applyQuaternion(ctx.craft.group.quaternion.clone().invert());
    this.went = { t, v: v.toArray().map((x) => Math.round(x * 4) / 4) };   // to a quarter of a metre a second: the same crash, whatever the frames it was seen in
  },
  above(p, up, least = 1.8) { const h = Math.hypot(p[0], p[1], p[2] + 6371000) - 6371000; return h < least ? add(p, scale(up, least - h)) : p; },

  // The ride: the eye shaken as the seat is, as much in the cockpit as it is, a third of it from behind (boom-math.js, shake).
  ride(ctx, { t, floor, dense, strength }) {
    const s = ctx.s, view = ctx.VIEWS[ctx.state.view], share = view === 'cockpit' ? 1 : view === 'chase' ? 0.33 : 0;
    this.jolts = this.jolts.filter((j) => t >= j.t && t - j.t < 6);
    if (ctx.xr?.active || share === 0 || s.crashed > 0.5) return;
    const g = roughness({ rolling: floor && this.motion.state.compress.some((c) => c > 0) ? floor.speed : 0, throttle: s.throttle, dense, attack: s.alpha, qbar: s.qbar, fire: strength });
    if (!(g > 0.002) && !this.jolts.length) return;
    const k = shake(t, { rms: g * share, blows: this.jolts.map((j) => ({ t: j.t, g: j.g * share })), calm: Boolean(ctx.boom && ctx.boom.calm), seed: 71 }), c = ctx.camera;
    c.quaternion.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(k.pitch, k.yaw, k.roll)));
    c.updateMatrixWorld();
  },

  // The Earth's air at a height, the core's own (orbit_core.h, oc_atmosphere).
  airReader(core) {
    const m = core.m, at = m._malloc(32), read = { rho: 0, p: 0, T: 288, sound: 340 };
    return (alt) => {
      m._oc_atmosphere(alt, at, at + 8, at + 16, at + 24);
      const h = m.HEAPF64, k = at / 8;
      read.rho = h[k]; read.p = h[k + 1]; read.T = h[k + 2]; read.sound = h[k + 3];
      return read;
    };
  },

  build(ctx) {
    this.clear();
    const q = ctx.quality.craft, steps = q.plumeSteps;
    this.tier = ctx.quality;
    this.depth = new CraftDepth();
    this.parts = {
      plumes: new Plumes(steps, this.depth), sheath: new Sheath(steps, this.depth), ports: new Ports(), pool: new Pool(),
      ribbons: new Ribbons(), smoke: new Puffs(q.detail > 1 ? 320 : 200, q.detail === 0), spray: new Puffs(q.detail > 1 ? 320 : 200, q.detail === 0), haze: new Haze(), beam: q.detail > 0 ? new Beam() : null, flood: q.detail > 0 ? new Beam(...FLOOD_SHAFT) : null,   // a phone does without the landing lights' shaft
      mist: new Mist(Math.round(steps * 1.6), this.depth),
      wake13: new Wake13(this.depth), rubber17: new Rubber17(ctx),
    };
    const p = this.parts;
    this.group.add(p.plumes.mesh, p.sheath.mesh, p.ports.mesh);
    if (p.beam) this.group.add(p.beam.mesh);
    if (p.flood) this.group.add(p.flood.mesh);
    this.group.add(p.mist.mesh);
    ctx.near.add(this.group, p.pool.mesh, p.ribbons.mesh, p.smoke.mesh, p.wake13.mesh);
    ctx.ring.spin.add(p.spray.mesh);
    ctx.pipeline.bend.add(p.haze.mesh);
  },

  clear() {
    if (!this.parts) return;
    for (const p of Object.values(this.parts)) p?.dispose();
    this.depth.dispose();
    this.parts = null;
  },

  // What is looked through asks for the craft's depth first, which is a pass of its own. (At every tier: low draws it too, for an entry.)
  asides(ctx) { return this.depth ? this.depth.asides(ctx.craft) : []; },

  update(ctx) {
    if (this.tier !== ctx.quality) this.build(ctx);
    const { core, craft } = ctx, s = core.s, t = s.t, p = this.parts, lt = this.last;
    const dt = lt.t === null ? 0 : t - lt.t, jumped = lt.t === null || dt < 0 || dt > 5, lived = jumped ? 0 : dt;
    const P = ctx.P, axes = ctx.axes, deck = core.deck, ringAir = core.ringAir, tv = core.tv, ret = core.ret;

    this.struck(ctx, s, t);
    // where the craft is and what is round it
    const floor = floorUnder({ s, P, up: ctx.up, deck, ringAir, sea: core.sea }), onDeck = floor?.kind === 'deck', air = this.airAt(s.alt);
    const inRing = onDeck && ringAir && ringAir.open > 0.5, pressure = inRing ? Math.max(ringAir.nozzlePressure, air.p) : air.p;
    const dense = inRing ? ringAir.nozzleSigma : air.rho / 1.225, damp = inRing ? ringDamp(ringAir.height) : humidity(s.alt);
    // the air that meets the wing, the Earth's or the Ring's
    const wind = inRing ? { q: ringAir.qbar || 0, v: ringAir.airspeed || 0, p: ringAir.pressure, rho: (ringAir.sigma || 0) * 1.225 } : { q: s.qbar, v: s.tas, p: air.p, rho: air.rho };
    const sunSite = ctx.sunSite, lit = inSight(add(P, scale(sunSite, 2e7)), P, 0);
    // how far it is night for the craft's own lamps: they come up as the Sun goes down, and none is left on in its light
    const night = lit ? clamp01((0.055 - dot(sunSite, ctx.up)) / 0.06) * clamp01((30000 - s.alt) / 12000) : 1;
    const swivel = (deck && Number.isFinite(deck.nozzle) ? deck.nozzle : 0) * D2R, gimballed = tv && tv.flying > 0.5;
    const flow = flowPast(s.alpha, s.beta), upCraft = floor ? alongCraft(axes, floor.up) : [0, 1, 0];

    // its parts, moved
    const spaceborne = s.qbar < 5 && s.alt > 9e4 && !(onDeck && deck.onDeck > 0.5 && inRing);
    const pose = this.motion.step({
      t, legs:core.systems?.legs, gear: s.gear > 0.5 ? 1 : 0, alpha: s.alpha, qbar: s.qbar, onFloor: s.onGround > 0.5 || (onDeck && deck.onDeck > 0.5), height: floor && floor.height < 12 ? floor.height : null, up: upCraft,
      speed: floor ? floor.speed : 0, throttle: s.throttle, swivel, turnX: core.craft.turnX, turnY: core.craft.turnY, turnZ: core.craft.turnZ,
      gimbalPitch: gimballed ? tv.gimbalPitch * D2R : null, gimbalYaw: gimballed ? tv.gimbalYaw * D2R : null, gimbalRoll: gimballed ? (tv.gimbalRoll || 0) * D2R : null, brake: core.craft.brake, steer: core.craft.steer * D2R, probe: spaceborne ? 1 : 0,
    });
    if(core.ground17?.wheels)pose.spin=core.ground17.wheels.map(w=>-w.spin);
    p.rubber17.display(ctx);
    craft.move(pose);
    this.group.position.copy(craft.group.position);
    this.group.quaternion.copy(craft.group.quaternion);
    this.group.updateMatrixWorld(true);
    // from the cockpit the craft is drawn too, all but the pilot whose eye it is; main.js has put it out of sight, so that
    // the depth is shared out as if it were not there, and nothing after this asks. Not through the telescope.
    const inside = ctx.VIEWS[ctx.state.view] === 'cockpit', drawn = !inside || ((s.crashed < 0.5 || this.crash) && (ctx.xr?.active || (!ctx.windshield?.mode && ctx.camera.fov > 30)));
    if (inside && drawn) craft.group.visible = true;
    const pilot = Math.round(s.auto) === ctx.AUTO.off, h = ctx.input.hands;
    const separated = core.separated13 || (ctx.xr?.escape?.active && !ctx.cinema?.playing && (!ctx.xr?.review?.active || ctx.core===ctx.xr.ctx?.core));
    craft.move({ aboard: inside || separated ? 1 : 0, lever: s.throttle, stick: pilot ? [h.pitch, h.roll] : [core.craft.turnY, core.craft.turnX] });
    craft.glass.visible = !separated;
    this.depth.uniforms.uClear.value = inside ? 2.6 : 0;
    const eye = this.group.worldToLocal(new THREE.Vector3(0, 0, 0)).toArray();
    const slab = floor ? { up: upCraft, w: -floor.height } : null, near = s.ringRange < 12000 ? 24 : 1.5;   // by the Ring the picture starts further off (slices.js)

    // the exhaust, and the light of it
    // The E-01 landing observer sees the hull's last position. Do not
    // draw an active exhaust jet on an aircraft whose clock has stopped.
    const jets = this.crash || ctx.xr?.foot?.v?.earth14 ? [] : jetsNow({ throttle: s.throttle, bias:core.systems?.bias, swivel, gimbalPitch: pose.gimbalPitch, gimbalYaw: pose.gimbalYaw, gimbalRoll: pose.gimbalRoll, jet: pose.jet, turnX: core.craft.turnX });
    // Effects live in a sibling of the craft. Hiding its hull in the
    // windshield or telescope cannot hide the sibling automatically.
    const hasHull = drawn && craft.group.visible && craft.body.visible && craft.mesh.visible && craft.mesh.material.visible;
    const outsideJets = !inside && hasHull ? jets : [];
    p.plumes.update(outsideJets, s.throttle, pressure, t, eye, slab, near);
    const lamp = plumeLamp(exhaust(s.throttle, pressure)), flicker = 1 + 0.07 * (seeded(Math.floor(t * 50), 3) - 0.5);
    for (let i = 0; i < 2; i++) {
      const j = jets[i], l = craft.lamps[i];
      l.colour.set(...PLUME_LIGHT).multiplyScalar(j ? lamp.power * j.power * flicker : 0);
      l.size = lamp.size;
      if (j) l.p.set(j.p[0] + j.d[0] * lamp.back, j.p[1] + j.d[1] * lamp.back, j.p[2] + j.d[2] * lamp.back);
    }

    // the entry: how the air round the craft shines, and the skin heating and cooling under it
    const heat = ret ? ret.heat : 0, glow = sheath(heat, s.tas), hot = ret && ret.temp > 0 ? ret.temp : air.T, want = [hot, 200 + 0.80 * hot, 200 + 0.62 * hot];
    for (let i = 0; i < 3; i++) this.skin[i] = jumped ? want[i] : follow(this.skin[i], Math.max(want[i], 200), lived);
    craft.uniforms.uHot.value.set(...this.skin);
    paintAirframe12(craft.uniforms,core.systems);
    p.sheath.update(this.tier.hdr ? glow : { ...glow, strength: 0.62 * glow.strength, full: glow.strength }, flow, t, eye, near, inside);   // where each thing is tone-mapped by itself, light on light comes out too bright
    craft.flow.set(-flow[0], -flow[1], -flow[2]);
    craft.uniforms.uFlowColour.value.set(...glow.core).multiplyScalar(6 * glow.strength * glow.strength * flicker);
    ctx.renderer.toneMappingExposure = this.exposure * stopDown(glow.strength);
    // the Sun and the sky on the craft: the Earth's own exposure (earth.js), and its scale; less of the scene's plain sky
    // light where the craft has the real one to reflect
    const gain = 1 + ((ctx.earth.uniforms.uGain ? Math.min(2.2, Math.max(0.85, ctx.earth.uniforms.uGain.value)) : 1) - 1) * (lit ? 1 : 0) * clamp01((ctx.alt - 20000) / 60000);   // in the air the scene's lights have the exposure in them (main.js)
    craft.uniforms.uPrint.value.x = gain;
    craft.uniforms.uSky.value = craft.envMap ? 0.35 : 1;
    craft.uniforms.uSky2.value = 1 / (gain * 1.45);
    craft.shared.uDaylight.value = 1 - night;

    // mist over the wing, and what of it streams on behind; threads off the tips
    const sunT = three(sunSite), day = this.daylight(ctx), burst = tv && tv.burst > 0 ? tv.burst : null;
    const moist = { T: inRing ? 288.15 : air.T, p: wind.p, damp };
    const mach = inRing ? 0 : core.boom?.mach ?? s.mach ?? 0, sonic = transonic(mach), flash = this.flash;
    const mist = !this.crash && wind.q > 60 && wind.p > 500 ? leeMist(s.alpha, wind.q, moist, burst, mach) : { core: 0, sheet: 0, wake: 0, burst: 0 };
    if (inRing) for (const k of ['core', 'sheet', 'wake']) mist[k] *= RING_MIST;
    this.mistNow = mist;
    const load = this.load13 = load13(s, wind, moist, mist, sonic, inRing);
    // what flashes at Mach 1 (boom-view.js sets it, for one frame): on the craft, in the mist, and on the floor (floorWork)
    this.flash = null;
    if (flash || this.flashed) { const l = craft.lamps[3]; l.colour.set(...(flash ? flash.colour : [0, 0, 0])); if (flash) { l.p.set(...flash.p); l.size = flash.size; } }
    this.flashed = Boolean(flash);
    const sunCraft = this.group.worldToLocal(new THREE.Vector3(...sunT).add(this.group.position)).normalize().toArray();
    const seen = mistSeen(Math.hypot(...eye));   // an eye on the wing looks along the whole of it
    p.mist.update(mist, seen, flow, wind.v, t, eye, sunCraft, waterLight(day.sun.map((v) => v * 0.31)), waterLight(day.sky.map((v) => v * 0.31)), slab, near, { barrier: [sonic.shock, sonic.formed, sonic.on], flash, load });
    if (!hasHull || !load.air) p.mist.mesh.visible = false;

    // the small thrusters, valve by valve; in thick air the surfaces have the work
    const free = s.qbar < 900 && s.onGround < 0.5 && !(core.dock && core.dock.docked > 0.5) && s.crashed < 0.5, c = core.craft;
    if (free) {
      const share = portsFor([c.pushX, -c.pushZ, c.pushY], [c.turnX, -c.turnZ, c.turnY]);
      p.ports.update(Array.from(share, (v, i) => valve(v, t, i)), 1, t, day.sun.map((v, k) => 0.55 * v + [0.35, 0.42, 0.6][k]));
    } else p.ports.update(new Uint8Array(20), 0, t, [0, 0, 0]);
    // Keep valve timing current as the view changes, including a closing
    // valve's last puff. Suppress the mesh itself whenever its source is hidden.
    if (!hasHull) p.ports.mesh.visible = false;

    this.ride(ctx, { t, floor, dense, strength: glow.strength });
    this.strands(ctx, { t, air, moist, wind, mist, glow, day, inRing, hasHull });

    // Clip hot gas against the opaque skin. Even the lowest tier needs
    // depth when the lift jet or either wing post is firing underneath.
    const water = p.mist.mesh.visible || p.wake13.mesh.visible;
    const through = p.plumes.mesh.visible || p.sheath.mesh.visible || water;
    const lifting = p.plumes.mesh.visible && p.plumes.geometry.instanceCount>2;
    this.eyeDepth = !!(ctx.xr?.active && hasHull && (through || ctx.boom?.vapour?.mesh?.visible));
    this.depth.uniforms.uCraftOn.value=0;
    if(!ctx.xr?.active && through && hasHull && (this.tier.craft.detail>0 || lifting || p.sheath.mesh.visible || water)){
      if(ctx.ready(this.depth.material)){
        this.depth.draw(ctx.renderer,craft,ctx.camera,ctx.renderer.domElement.width,ctx.renderer.domElement.height);
      }else{
        // Don't show a sheet through the skin while its depth pass warms.
        if (lifting) p.plumes.geometry.instanceCount=2;
        p.mist.mesh.visible = p.wake13.mesh.visible = false;
      }
    }

    this.floorWork(ctx, { flash, t, dt: lived, floor, onDeck, inRing, jets, pressure, pose, lamp, day, night, flicker, swivel });

    // the glows, and the pipeline's bent light
    const g = craft.uniforms.uGlow.value, tint = craft.uniforms.uGlowTint.value, thr = Math.pow(s.throttle, 0.75), jet = Math.sin(swivel) * thr, brakes = hotLight(brakeTemp(Math.max(...this.motion.heat)));
    g[1] = 7.5 * thr; tint[1].set(1.0, 0.72, 0.52);
    g[2] = 5 * jet; tint[2].set(1.0, 0.66, 0.42);
    g[3] = 4 * jet; tint[3].set(1.0, 0.6, 0.35);
    g[4] = 1; tint[4].set(...brakes);
    g[5] = 1.5 - 0.6 * night;   // turned down in the dark, as a pilot would
    g[6] = (pose.legs ? pose.legs[0].locked && (core.systems?.feed?.[0]??280)>140 : s.gear > 0.5 && pose.gear > 0.9) && s.crashed < 0.5 ? 9 : 0; tint[6].set(1, 0.95, 0.86);
    g[7] = 0.9 * night; tint[7].set(0.62, 1.0, 0.55);
    craft.uniforms.uNight.value = night;
    // the landing lights' shaft, by what air there is to see it by; dark is the sky's, or the Ring's own night
    const dark = inRing ? 1 - Math.min(1, craft.uniforms.uSunIn.value) : night;
    p.beam?.update((pose.legs ? pose.legs[0].locked && (core.systems?.feed?.[0]??280)>140 : s.gear > 0.5 && pose.gear > 0.9) && s.crashed < 0.5 && !inside ? dark : 0, dense, LAMPS[0].p, [0.985, -0.174, 0], floor && floor.height < 200 ? three(floor.up) : null, floor ? new THREE.Vector3(...three(floor.up)).dot(craft.group.position) - floor.height : 0);
    // and the floods' own, down to the floor: its way in the craft's axes, from the floor's up there
    const turnedDown = inRing && floor && floor.height < FLOOD.from && (pose.legs ? pose.legs[0].locked && (core.systems?.feed?.[0]??280)>140 : s.gear > 0.5 && pose.gear > 0.9) && s.crashed < 0.5 && !inside ? dark : 0;
    if (p.flood && turnedDown > 0) { const k = upCraft[0], n = Math.hypot(1 - k * k, k * upCraft[1], k * upCraft[2]) || 1, c = Math.cos(FLOOD.ahead), sn = Math.sin(FLOOD.ahead) / n; p.flood.update(0.8 * turnedDown, dense, FLOOD.at, [-upCraft[0] * c + (1 - k * k) * sn, -upCraft[1] * c - k * upCraft[1] * sn, -upCraft[2] * c - k * upCraft[2] * sn], three(floor.up), new THREE.Vector3(...three(floor.up)).dot(craft.group.position) - floor.height); } else p.flood?.update(0, 0, FLOOD.at, [0, -1, 0]);
    this.watch(ctx, onDeck, t, jumped ? 0 : dt);
    const lampsUp = onDeck && floor.height < 120 ? 1 - floor.height / 120 : 0;
    if (ctx.deckBounce) craft.uniforms.uFill.value.set(...ctx.deckBounce);                     // what the Ring's lit plating gives back (ring-deck-view.js)
    else craft.uniforms.uFill.value.set(0.34, 0.37, 0.42).multiplyScalar(lampsUp * (inRing || !lit ? 1 : 0.8));
    craft.uniforms.uSunAt.value.set(...sunCraft);
    craft.uniforms.uCabin.value.set(0.10, 0.16, 0.19).multiplyScalar(0.35 + 0.65 * night);
    if (this.panel) {   // painted ten times a second for a pilot, twice for whoever looks in from near by, else not at all
      const far = craft.group.position.length();
      this.panel.brake = core.craft.brake;
      if (inside || far < 60) this.panel.update(ctx.now / 1000, inside ? 0.1 : 0.5, s, { systems:core.systems,deck, ret, dock: core.dock, ground: ctx.groundUnder ? ctx.groundUnder(ctx.P) : 0 });
      craft.uniforms.uPanel.value = this.panel.texture;
    }
    p.haze.update(outsideJets, s.throttle, dense, t, craft.group);
    ctx.pipeline.eye = ctx.camera;
    lt.t = t;
  },

  // The Sun's light and the sky's as the scene has them now, for what is lit but is not a three.js material.
  daylight(ctx) {
    let sun = [0, 0, 0], sky = [0, 0, 0];
    for (const o of ctx.near.children) {
      if (o.isDirectionalLight) sun = [o.color.r * o.intensity, o.color.g * o.intensity, o.color.b * o.intensity];
      if (o.isHemisphereLight) sky = [o.color.r * o.intensity, o.color.g * o.intensity, o.color.b * o.intensity];
    }
    return { sun, sky };
  },

  // What is left in the sky: the trail in cold air, the wing's vortices streaming on, the tips' threads, an entry's fire.
  strands(ctx, { t, air, moist, wind, mist, glow, day, inRing, hasHull }) {
    const s = ctx.core.s, P = ctx.P, axes = ctx.axes, R = this.parts.ribbons, white = waterLight([0, 1, 2].map((k) => 0.27 * day.sun[k] + 0.32 * day.sky[k]));
    const cold = inRing ? { forms: 0, lasts: 0 } : contrail(air.T, air.p, moist.damp), thread = this.load13.thread * (inRing ? RING_MIST : 1);
    const flow = flowPast(s.alpha, s.beta), away = add(add(scale(axes.fwd, flow[0]), scale(axes.down, -flow[1])), scale(axes.right, flow[2]));
    // the air they lie in keeps still with the Earth, or turns with the Ring
    const ring = inRing ? this.frameOf(ctx, true) : null, g = ctx.craft.group, v = new THREE.Vector3();
    const load = this.load13, wake = this.parts.wake13, prior = this.shed13;
    const dt = prior ? t - prior.t : 0;
    // The flight, not the camera, owns the track. A seek, a reset or a
    // change of air frame must not connect two flights with a long tube.
    if (!load.air || !prior || prior.inRing !== inRing || prior.core !== ctx.core || dt < 0 || dt > 0.28
      || length(sub(P, prior.P)) > 10 + dt * (Math.max(wind.v, prior.v) + (inRing ? 9000 : 80))) {
      for (const k of [...this.tips, ...this.ropes]) k.clear();
    }
    this.shed13 = { core: ctx.core, P: [...P], t, v: wind.v, inRing };
    const at = ring ? (p) => ring.place(v.set(...p).applyQuaternion(g.quaternion).add(g.position)) : (p) => atCraft(P, axes, p), far = ring ? (q) => ring.out(q.p) : (q) => ctx.rel(q.p);
    // lay each strand's newest point and take its points to draw; `make` turns one, by its age, into what is drawn
    const strand = (track, p, strength, extra, how, make) => {
      track.add(t, p, strength, extra);
      const q = track.live(t, p, strength, extra);
      if (q.length > 1) R.strand(q.map((x) => ({ p: far(x), along: q[0].along - x.along, ...make(x, t - x.t) })), how);
    };
    const upAt = inRing ? ring.way(new THREE.Vector3(0, 1, 0).applyQuaternion(g.quaternion)) : scale(axes.down, -1);
    const toScene = inRing ? (u) => ring.back(new THREE.Vector3(...u)).toArray() : three;
    const stream = (track, side, outer, old, power) => {
      if (!load.air) return;
      const angle = ctx.craft.state.elevon[side < 0 ? 0 : 3];
      const p = at(station13(side, outer, angle)), strength = Math.max(old, power);
      const extra = { up: upAt, power, old, blend: load.blend };
      if (strength > 0.004 && t - track.points[0]?.t > 0.28) track.clear();
      track.add(t, p, strength, extra);
      if (!hasHull || !track.points.length || t - track.points[0].t > track.life) return;
      const q = track.live(t, p, strength, extra);
      const points = q.map((x) => ({ p: far(x), age: t - x.t, up: toScene(x.extra.up), power: x.extra.power, along: x.along }));
      if (points.some((x) => x.power > 0.005)) wake.strand(points, side, outer);
      // Retain the older fine threads at light loads. Under a heavy pull
      // they give way to the volume, with just a little fray as it decays.
      R.strand(points.map(({p, age}, j) => {
        const f = Math.max(0, 1 - age / (outer ? 1.5 : 1.3)), x = q[j];
        const carry = x.extra.old * (1 - x.extra.blend * (1 - 0.12 * clamp01((age - 0.55) / 0.5)));
        return {
          p, along: q[0].along - x.along, tint: white,
          wide: outer ? 0.16 + 0.95 * (1 - f) : 0.45 + 1.3 * age,
          a: outer ? 0.42 * carry * f * f * Math.min(1, 0.2 + age * 9) : 0.8 * carry * f * Math.min(1, 0.25 + age * 14),
        };
      }), { ragged: 0.8 });
    };
    R.begin();
    wake.begin(white);
    for (const [i, side] of [[0, -1], [1, 1]]) {
      if (!inRing) strand(this.trails[i], at([-46, 0, 1.35 * side]), cold.forms * Math.min(1, s.throttle * 1.5), cold.lasts, { ragged: 1 }, (q, age) => {
        const f = Math.max(0, 1 - age / Math.max(q.extra || 0, 2));
        return { wide: 1.2 + 3.4 * Math.sqrt(age) + 0.35 * age, tint: white, a: (0.62 * q.strength * Math.pow(f, 0.8) * Math.min(1, age * 5)) / (1 + age * 0.03) };   // faint at first, then swelling and thinning
      });
      stream(this.tips[i], side, true, Math.min(1, thread * 0.5), load.vortex);
      stream(this.ropes[i], side, false, Math.min(1, mist.core * 0.35) * (1 - mist.burst), load.cloud);
    }
    wake.end();
    if (!inRing) strand(this.fire, add(P, scale(away, 34)), glow.strength, glow, { light: 1, ragged: 0.7 }, (q, age) => {
      const f = Math.max(0, 1 - age / 42), g = q.extra, cool = Math.min(1, age / 9), clear = Math.min(1, Math.max(0, (length(sub(q.p, ctx.cam)) - 60) / 240));
      return { wide: 5 + 5.5 * Math.sqrt(age), tint: [0, 1, 2].map((k) => 1.5 * (g.core[k] * (1 - cool) + g.edge[k] * cool)), a: 0.85 * q.strength * Math.pow(f, 1.8) * clear * Math.min(1, age * 6) };
    });
    if (this.crash) { const g = ctx.craft.group, v = new THREE.Vector3(); this.crash.sparks(t, (pts, how) => R.strand(pts, how), (c) => v.set(...c).applyQuaternion(g.quaternion).add(g.position).toArray()); }
    R.end(t);
  },

  // What happens on the floor under it: its shade, the light it throws there, the dust it blows up, a wheel's smoke.
  floorWork(ctx, { flash, t, dt, floor, onDeck, inRing, jets, pressure, pose, lamp, day, night, flicker, swivel }) {
    const { craft, core } = ctx, s = core.s, p = this.parts, lt = this.last, pool = onDeck ? p.spray : p.smoke;
    const sunT = three(ctx.sunSite), was = lt.compress;
    lt.compress = [...pose.compress];
    if (!floor) {
      ctx.flood = null;
      setKeep(null);
      craft.contact.visible = false;
      p.pool.update(null, null, [], RUNWAY);
      const open = this.lightFor(ctx, [0, 1, 0], -1e6, day), ring = this.crash && s.ringRange < 12000;
      if (this.crash) this.crash.update({ t, dt, craft, puff: ring ? this.puffer(ctx, p.spray, true, t, dt) : null, turned: craft.group.quaternion, up: new THREE.Vector3(0, 0, 0), light: [0, 0, 0] });
      p.smoke.update(t, open);
      p.spray.update(t, open);
      if (ring && p.spray.mesh.visible) p.spray.mesh.position.set(...p.spray.anchor);
      return;
    }
    const up = three(floor.up), U = new THREE.Vector3(...up), q = craft.group.quaternion, at = craft.group.position;
    const sunny = day.sun[0] > 0.05 && dot(ctx.sunSite, floor.up) > 0.02 ? 1 : 0;
    craft.shade(up, floor.height, sunT, sunny * (onDeck ? 0.85 : 1));
    const fwd = new THREE.Vector3(1, 0, 0).applyQuaternion(q);
    fwd.addScaledVector(U, -fwd.dot(U)).normalize();
    const side = new THREE.Vector3().crossVectors(fwd, U), foot = at.clone().addScaledVector(U, -floor.height), v = new THREE.Vector3();
    const onFloor = (c) => { v.set(...c).applyQuaternion(q); return [v.dot(fwd), v.dot(U) + floor.height, v.dot(side)]; };
    const turned = (c) => { v.set(...c).applyQuaternion(q); return [v.dot(fwd), v.dot(U), v.dot(side)]; };

    // the light on the floor
    const lamps = [];
    if (floor.height < 90) {
      const strong = PLUME_LIGHT.map((x) => x * lamp.power * flicker);
      if (jets.length) for (const [k, share] of pressure > 2000 ? [[1.6, 0.9], [5.5, 0.9], [11, 0.6]] : [[lamp.back * 0.6, 1.24], [lamp.back * 2.4 + 3, 0.76]]) {   // a flame is long: a row of lamps, the two ducts' as one, 2.7 m apart as they are
        const c = onFloor([0, 1, 2].map((n) => (jets[0].p[n]*jets[0].power + jets[1].p[n]*jets[1].power) / 2 + jets[0].d[n] * k));
        c[1] = Math.max(c[1], 1.5);
        lamps.push({ p: c, size: lamp.size, colour: strong.map((x) => x * share) });
      }
      if ((pose.legs ? pose.legs[0].locked && (core.systems?.feed?.[0]??280)>140 : pose.gear > 0.9) && s.crashed < 0.5 && (night || onDeck)) {
        const beam = turned([0.985, -0.174, 0]), n = Math.hypot(...beam);
        lamps.push({ p: onFloor(LAMPS[0].p).map((x, k) => (k === 2 ? 0 : x)), size: 0.3, colour: LAMP_LIGHT.map((x) => x * (0.25 + 0.75 * night)), beam: [...beam.map((x) => x / n), 0.93] });
      }
      if (night && (t % 1.2) / 1.2 < 0.06) lamps.push({ p: onFloor([-15, 5.2, 0]), size: 2, colour: [160, 165, 175] });
      else if (night) lamps.push({ p: onFloor([2, -1.2, 0]), size: 0.5, colour: [(t % 1) > 0.25 && (t % 1) < 0.4 ? 9 : 0, 0.3, 0.2] });
    }
    // the floods, turned to the floor (craft-flood.js): the two as one, from their own height, first of the lamps so that none of the others has their place.
    // The Ring's land draws their pool itself (ctx.flood; ring-view.js hands it on); this one is the deck's plating's
    const lit = onFloor(FLOOD.at), flood = inRing ? floodLight(lit[1], 1 - Math.min(1, craft.uniforms.uSunIn.value), (pose.legs ? pose.legs[0].locked && (core.systems?.feed?.[0]??280)>140 : s.gear > 0.5 && pose.gear > 0.9) && s.crashed < 0.5) : null;
    ctx.flood = flood;
    if (flood) lamps.unshift({ p: [lit[0], Math.max(lit[1], 1.2), 0], size: 0.6, colour: flood, beam: [Math.sin(FLOOD.ahead), -Math.cos(FLOOD.ahead), 0, FLOOD.edge], flood: FLOOD.wide });
    if (flash) lamps.push({ p: onFloor(flash.p), size: flash.size, colour: flash.colour });
    const puff = this.puffer(ctx, pool, onDeck, t, dt);
    if (this.crash) {
      craft.contact.visible = false;
      this.crash.update({ t, dt, craft, puff, turned: q, up: U, light: [0, 1, 2].map((k) => 0.3183 * (day.sun[k] * sunny * Math.max(0, dot(ctx.sunSite, floor.up)) + day.sky[k])) });
      const heart = new THREE.Vector3(...this.crash.heart).applyQuaternion(q), l = this.crash.lamp(), c = l && onFloor(l.p);
      for (const o of ctx.near.children) if (o.isDirectionalLight) { o.position.add(heart); o.target.position.add(heart); }   // the shadows are looked at where the wreck has got to
      lamps.length = 0;
      if (l) { foot.addScaledVector(fwd, c[0]).addScaledVector(side, c[2]); lamps.push({ ...l, p: [0, Math.max(c[1], 2.4), 0] }); }
    }
    p.pool.update(foot, new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(fwd, U, side)), lamps, onDeck ? DECK : RUNWAY, Math.max(...day.sun) * sunny + Math.max(...day.sky));

    // dust, and a wheel's smoke, left behind in the floor's own frame
    const breathes = pressure > 4000 && !this.crash;
    if (dt > 0 && dt < 0.6 && breathes) {
      const tint = onDeck ? [0.66, 0.69, 0.73] : [0.60, 0.55, 0.47], thrust = s.throttle * THRUST;
      if(core.ground17)p.rubber17.update(ctx,this.frameOf(ctx,onDeck),dt,onDeck,puff,foot,side,U,fwd,pose,tint);
      else jets.forEach((j, i) => {   // a jet that strikes the floor blows outward along it, all round
        const down = -turned(j.d)[1], c = onFloor(j.p);
        if (down < 0.5 || j.size < 0.3) return;
        const way = c[1] / down, power = splash(exhaust(s.throttle, pressure), thrust * 0.5 * j.size, way, pressure) * Math.min(1, j.power);
        this.last.dust += power * dt * 46;
        for (; this.last.dust > 1; this.last.dust -= 1) {
          const n = ++this.count, a = seeded(n, 1) * Math.PI * 2, r = 1.6 + 2.4 * seeded(n, 2), speed = 13 + 15 * seeded(n, 3), out = new THREE.Vector3().addScaledVector(fwd, Math.cos(a)).addScaledVector(side, Math.sin(a));
          const hit = [0, 1, 2].map((k) => j.p[k] + j.d[k] * way), local = out.clone().applyQuaternion(q.clone().invert());
          puff([hit[0] + local.x * r, hit[1] + local.y * r + 0.3 * upCraftY(U, q), hit[2] + local.z * r], out.clone().multiplyScalar(speed).addScaledVector(U, 1.2 + 2 * seeded(n, 4)), { drag: 1.5, size: 1.1, grow: 3.4, life: 1.6 + 1.9 * seeded(n, 6), rise: 0.7, tint, hide: (onDeck ? 0.085 : 0.24) * power }, n);
        }
      });
      if (!onDeck && floor.height < 6 && s.throttle > 0.35 && swivel < 0.3) {   // the take-off's wash along the ground behind
        this.last.wash += (s.throttle - 0.3) * dt * (this.tier.craft.detail > 0 ? 60 : 20);
        for (; this.last.wash > 1; this.last.wash -= 1) {
          const n = ++this.count, back = 9 + 20 * seeded(n, 2), z = (seeded(n, 3) - 0.5) * 8;
          puff([-18 - back, -floor.height + 0.5, z], fwd.clone().multiplyScalar(-(5 + 12 * seeded(n, 4))).addScaledVector(side, z * 1.3).addScaledVector(U, 0.9), { drag: 0.8, size: 1.3, grow: 3.0, life: 2.6 + 3.0 * seeded(n, 6), rise: 0.5, tint, hide: 0.30 }, n);
        }
      }
      for (const k of [1, 2]) {   // a wheel spun up from rest
        if (!core.ground17 && pose.compress[k] > 0 && !(was[k] > 0) && floor.speed > 20) { this.last.shed = t + 0.5; this.sink = Math.max(0.2, -s.vs); }
        if (pose.compress[k] > 0 && !(was[k] > 0) && dt > 0 && t - (this.jolts.at(-1)?.t ?? -9) > 0.3) this.jolts.push({ t, g: jolt(onDeck ? Math.abs(core.deck.vertical || 0) : -s.vs) });
        if (!core.ground17 && pose.compress[k] > 0 && t < this.last.shed) {
          const strong = tyreSmoke(floor.speed, this.sink || 0.5), many = Math.max(1, Math.round(dt * 70));
          for (let m = 0; m < many; m++) {
            const n = ++this.count, x = -3 - floor.speed * dt * seeded(n, 7);
            puff([x - 0.4, -floor.height + 0.35, (k === 1 ? -3.5 : 3.5) + (seeded(n, 3) - 0.5) * 0.9], fwd.clone().multiplyScalar(floor.speed * 0.14).addScaledVector(U, 0.9).addScaledVector(side, (seeded(n, 4) - 0.5) * 3), { drag: 1.6, size: 0.6, grow: 2.5, life: 1.5 + 2.0 * seeded(n, 6), rise: 0.8, tint: [0.74, 0.76, 0.80], hide: 0.5 * strong }, n);
          }
        }
      }
    }
    // what burns near by lights it: a wreck's fire, or the drive's flame where it meets the floor
    const plane = foot.dot(U), shines = [], shine = (c, size, colour) => { v.set(...c).applyQuaternion(q).add(at); shines.push({ p: v.toArray(), size, colour }); };
    if (this.crash) { const l = this.crash.lamp(); if (l) shine(l.p, 4, l.colour); }
    else if (jets.length && floor.height < 60) for (const k of [2.5, 9]) shine([0, 1, 2].map((n) => (jets[0].p[n]*jets[0].power + jets[1].p[n]*jets[1].power) / 2 + jets[0].d[n] * k), 1.5 + lamp.size, PLUME_LIGHT.map((x) => x * lamp.power * flicker * (k < 5 ? 0.9 : 0.6)));
    // and the craft is kept in sight through what its own jets blow up as it sets down (fx-math.js, KEEP)
    setKeep({ at: at.toArray(), along: new THREE.Vector3(KEEP.along, 0, 0).applyQuaternion(q).toArray(), much: this.crash ? 0 : keepMuch(floor.height, Math.max(0, ...jets.map((j) => -turned(j.d)[1]))) });
    p.smoke.update(t, { ...this.lightFor(ctx, onDeck ? [0, 1, 0] : up, onDeck ? -1e6 : plane, day), lamps: shines });
    p.spray.update(t, { ...this.lightFor(ctx, up, plane, day), lamps: shines });
    if (p.smoke.mesh.visible) { const c = three(ctx.cam); p.smoke.mesh.position.set(...p.smoke.anchor.map((x, k) => x - c[k])); }
    if (p.spray.mesh.visible) p.spray.mesh.position.set(...p.spray.anchor);
  },
  count: 0,

  // One puff laid at c, the craft's frame, going `go`, the picture's axes: put into the frame the floor keeps still in.
  puffer(ctx, pool, onDeck, t, dt) {
    const f = this.frameOf(ctx, onDeck), q = ctx.craft.group.quaternion, at = ctx.craft.group.position, v = new THREE.Vector3();
    return (c, go, look, n) => { const w = f.place(v.set(...c).applyQuaternion(q).add(at)); if (!(pool.ends > t)) pool.hold(w.map((x) => Math.round(x))); pool.add(t - dt * seeded(n, 5), w, f.way(go), look); };
  },

  lightFor(ctx, up, floorAt, day) {
    return { up, floorAt, sun: new THREE.Vector3(...three(ctx.sunSite)).applyQuaternion(ctx.camera.quaternion.clone().invert()), sunLight: day.sun.map((x) => x * 0.30), skyLight: day.sky.map((x) => x * 0.30 + 0.01) };
  },

  // From the picture's axes at the eye to the frame the floor keeps still in, in those same axes from the start point on
  // the Earth, or the turning Ring's own.
  frameOf(ctx, onDeck) {
    if (!onDeck) { const c = three(ctx.cam); return { place: (w) => [w.x + c[0], w.y + c[1], w.z + c[2]], way: (d) => [d.x, d.y, d.z], back: (d) => d, out: (p) => [p[0] - c[0], p[1] - c[1], p[2] - c[2]] }; }
    const spin = ctx.ring.spin;
    spin.updateWorldMatrix(true, false);
    const inv = spin.matrixWorld.clone().invert();
    return { place: (w) => w.clone().applyMatrix4(inv).toArray(), way: (d) => d.clone().transformDirection(inv).multiplyScalar(d.length()).toArray(), back: (d) => d.clone().transformDirection(spin.matrixWorld).multiplyScalar(d.length()), out: (p) => new THREE.Vector3(...p).applyMatrix4(spin.matrixWorld).toArray() };
  },
};

const upCraftY = (U, q) => new THREE.Vector3(0, 1, 0).applyQuaternion(q).dot(U);
