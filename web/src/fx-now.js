// What the effects need to know this frame, worked out from the core's readouts without a browser: what floor is under
// the craft and how it moves against it, which way the air comes at it, what air that is, and which jets are lit, how
// strongly and where they point. fx.js draws from it; the tests read it. MIT.

import { RING } from './core.js';
import { bodyAxes, add, cross, dot, length, scale, sub, unit } from './frames.js';
import { ENGINES, mouth } from './craft-shape.js';

const D2R = Math.PI / 180;

// The way the air goes past the craft, a unit vector in the craft's drawing axes (forward, up, right): dead astern at
// no attack; from the belly up through it at 90 degrees.
export function flowPast(alphaDeg, betaDeg) {
  const a = alphaDeg * D2R, b = betaDeg * D2R;
  return [-Math.cos(a) * Math.cos(b), Math.sin(a) * Math.cos(b), -Math.sin(b)];
}

// The floor under the craft, or null when there is none within 400 m: { kind: 'earth' | 'deck', up (site axes),
// height (the centre of mass over it, m), speed (m/s along it) }. P: the craft's place and up, the Earth's up there,
// site frame; deck and ringAir: the core's blocks. The Ring's floor is its flight deck, and in the open world all of it.
export function floorUnder({ s, P, up, deck, ringAir, sea }) {
  if (sea && sea.near > 0) return null;   // over the Gulf the floor is water that moves: its shadows, its spray and its dish are the sea's own (sea.js)
  if (s.alt < 400) return { kind: 'earth', up, height: s.alt, speed: Math.sqrt(Math.max(0, s.tas * s.tas - s.vs * s.vs)) };
  if (!deck || !(s.ringRange < RING.hull + 800)) return null;
  const R = [s.ringE, s.ringN, s.ringU], axis = [s.ringAxE, s.ringAxN, s.ringAxU], rel = sub(P, R), along = dot(rel, axis);
  const out = sub(rel, scale(axis, along)), r = length(out), height = RING.floor - r;
  if (!(height > -1 && height < 400) || Math.abs(along) > RING.width / 2 - 5) return null;
  const open = ringAir && ringAir.open > 0.5;
  if (!open && Math.abs(deck.sectorS) > RING.deck.arc / 2 - 5) return null;
  return { kind: 'deck', up: scale(out, -1 / r), height, speed: Math.hypot(deck.along, deck.across), axis, spinward: unit(cross(axis, out)) };
}

// The jets that are lit: [{ p, d, size, power }] in the craft's drawing frame. The two ducts, always; and jet-borne the
// lift jet under the nose and a roll post under each wing, which share out what the ducts bleed. How bright those burn
// is chosen for the picture; how the posts trade with each other is the roll the step asked for.
export function paintAirframe12(u,sys) {
  if(!u?.uSkin12)return;
  if(sys?.heat?.length===8&&sys.hurt?.length===8){
    u.uSkin12.value.set(sys.heat);
    u.uWear12.value.set(sys.hurt);
  }else{
    u.uSkin12.value.fill(0);
    u.uWear12.value.fill(0);
  }
  u.uBias12.value=sys?.bias??0;
}
export function jetsNow({ throttle, swivel, bias=0, gimbalPitch = 0, gimbalYaw = 0, gimbalRoll = 0, jet = 0, turnX = 0 }) {
  if (!(throttle > 0.004)) return [];
  const pose = { swivel, gimbalPitch, gimbalYaw, gimbalRoll }, out = ENGINES.map((e) => ({ ...mouth(Math.sign(e.z), pose), size: 1, power: 1+Math.sign(e.z)*bias }));
  const down = Math.sin(swivel) * jet;
  if (down > 0.05) {
    out.push({ p: [6.48, -1.0, 0], d: [0, -1, 0], size: 0.42, power: 0.75 * down });
    for (const s of [-1, 1]) out.push({ p: [-6.1, -0.98, s * 4.5], d: [0, -1, 0], size: 0.2, power: down * Math.min(1, Math.max(0.12, 0.35 - 0.65 * s * turnX)) });
  }
  return out;
}

// A point of the craft's drawing frame in the site's: axes are frames.js's bodyAxes (forward, right, down).
export function atCraft(P, axes, p) {
  return add(P, add(add(scale(axes.fwd, p[0]), scale(axes.down, -p[1])), scale(axes.right, p[2])));
}
export const alongCraft = (axes, v) => [dot(v, axes.fwd), -dot(v, axes.down), dot(v, axes.right)];

// Both the flight renderer and a first visit directly on the floor
// use this single mapping from the active flight to the real skeleton.
export function sampleCraft26(core,motion,floor,upCraft,swivel){
  const {s,deck,ringAir,tv}=core,t=s.t;
  const onDeck=floor?.kind==='deck',inRing=onDeck&&ringAir&&ringAir.open>.5;
  const gimballed=tv&&tv.flying>.5;
  const spaceborne = s.qbar < 5 && s.alt > 9e4 && !(onDeck && deck.onDeck > 0.5 && inRing);
  const pose = motion.step({
    t, legs:core.systems?.legs, gear: s.gear > 0.5 ? 1 : 0, alpha: s.alpha, qbar: s.qbar, onFloor: s.onGround > 0.5 || (onDeck && deck.onDeck > 0.5), height: floor && floor.height < 12 ? floor.height : null, up: upCraft,
    speed: floor ? floor.speed : 0, throttle: s.throttle, swivel, turnX: core.craft.turnX, turnY: core.craft.turnY, turnZ: core.craft.turnZ,
    gimbalPitch: gimballed ? tv.gimbalPitch * D2R : null, gimbalYaw: gimballed ? tv.gimbalYaw * D2R : null, gimbalRoll: gimballed ? (tv.gimbalRoll || 0) * D2R : null, brake: core.craft.brake, steer: core.craft.steer * D2R, probe: spaceborne ? 1 : 0,
  });
  if(core.ground17?.wheels)pose.spin=core.ground17.wheels.map(w=>-w.spin);
  return pose;
}

export function parkedCraft26(ctx){
  const {core,craft,fx}=ctx,{s,deck,ringAir}=core;
  if(!fx?.motion||!core.craft||!deck?.onDeck||s.crashed||!craft?.move)return;
  const floor=floorUnder({s,P:[s.siteE,s.siteN,s.siteU],deck,ringAir});
  if(floor?.kind!=='deck')return;
  const up=alongCraft(bodyAxes([s.qw,s.qx,s.qy,s.qz]),floor.up);
  const swivel=(Number.isFinite(deck.nozzle)?deck.nozzle:0)*D2R;
  const pose=sampleCraft26(core,fx.motion,floor,up,swivel);
  craft.move(pose);
  paintAirframe12(craft.uniforms,core.systems);
  return pose;
}
