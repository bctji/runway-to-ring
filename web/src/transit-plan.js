// The Ring Line. This is the express line, separate from the existing local
// street shuttles. Distances throughout are metres along the rotating floor.
import { WALK } from './walk-core.js';
import { RING } from './core.js';
import { DISTRICTS, CIRCUIT, delta, districtAt } from './districts.js';
import { lotAt, parcelAt24 } from './city-plan.js';
import { WORLD_GATE } from './transit-sites.js';

export const LINE = { c:411, eye:63, top:125, ease:6, radius:RING.floor, halfWidth:3.3 };
const wrap = (s) => s - CIRCUIT*Math.floor(s/CIRCUIT);
const clamp = (x,a,b) => Math.max(a,Math.min(b,x));
const PI = Math.PI;

// A finite start and stop; exact time reversal for the last six seconds.
// Small trips use a triangular speed profile without a constant-speed leg.
export function journey(s, id) {
  const to = DISTRICTS.find((d) => d.id === id);
  if (!Number.isFinite(s) || !to) return null;
  const from = districtAt(s), length = delta(to.s,from.s);
  const distance = Math.abs(length);
  const ease = Math.min(LINE.ease, Math.sqrt(distance*LINE.ease/LINE.top));
  const peak = LINE.top * ease / LINE.ease;
  const duration = distance ? distance/peak + ease : 0;
  return { from, to, length, direction:Math.sign(length) || 1, distance, ease, peak, duration };
}
export function rideAt(trip, elapsed) {
  const { from, to, direction, distance, ease, peak, duration } = trip;
  const time = clamp(elapsed,0,duration), end = duration - time;
  const t = Math.min(time,end), u = ease > 0 ? Math.min(t/ease,1) : 0;
  const accel = peak*ease*u*u*u*(1-.5*u);
  const d = t < ease ? accel : peak*(t-.5*ease);
  const travelled = time < end ? d : distance - d;
  const speed = peak*u*u*(3-2*u);
  const s = end <= 0 ? to.s : wrap(from.s + direction*travelled);
  return { s, theta:s/LINE.radius, c:LINE.c, speed:speed*direction, left:distance-travelled, remaining:end };
}

// Pick a plaza with a useful first view. The arrival is an explicit station
// transfer, so the native walker is only placed here at disembarkation.
export function stopFor(station, walk) {
  if (station.id === 'gateway' && walk.craft > .5) {
    const co = Math.cos(walk.craftTurn), sn = Math.sin(walk.craftTurn);
    const front = WALK.ladderX, left = WALK.ladderY + .7;
    const x = walk.craftS + front*co + left*sn;
    const z = walk.craftC + front*sn - left*co;
    // An open patch facing the player's actual ladder, whichever way Zero-One parked.
    return { s:wrap(x+4.8*co+6.8*sn), c:z+4.8*sn-6.8*co, face:[x,z], pitch:-.025 };
  }
  const [ds,c,dx,z,pitch] = WORLD_GATE[station.id];
  return { s:wrap(station.s + ds), c, face:[station.s+dx,z], pitch };
}

export function* candidates(station, o) {
  const stop = stopFor(station,o);
  const offsets = [[0,0],[4,0],[-4,0],[0,4],[0,-4],[8,3],[-8,3],[10,-5],[-10,-5],[16,0],[-16,0],[21,5],[-21,5]];
  for (const [x,z] of offsets) {
    const s = wrap(stop.s+x), c = stop.c+z;
    yield {s,c,heading:Math.atan2(stop.face[1]-c,delta(stop.face[0],s)),pitch:stop.pitch};
  }
  // A reserve along the wall promenade; at Gateway the safe floor leads
  // to the entrance, close enough to recognize the aircraft and its ladder.
  for (const x of [0,10,-10,22,-22,48,-48,80,-80]) {
    const s = wrap(station.s+x), c = station.id === 'gateway' ? 46 : LINE.c;
    yield {s,c,heading:Math.atan2(stop.face[1]-c,delta(stop.face[0],s)),pitch:stop.pitch};
  }
}

export function dryAndOpen(plan,s,c) {
  return !parcelAt24(s,c,2.5)&&dryFloor26(plan,s,c);
}
// Property thresholds are surveyed *inside* the exclusion for a blind
// express transfer. They still have to pass every ground check.
export function dryFloor26(plan,s,c){
  if (Math.abs(c) > 430 || lotAt(s,c,2.5)) return false;
  for (const [x,z] of [[0,0],[1.5,0],[-1.5,0],[0,1.5],[0,-1.5]]) {
    const h = plan.groundAt(wrap(s+x),c+z);
    if (!Number.isFinite(h) || h < -.1 || h > 6 || !(plan.wetAt(wrap(s+x),c+z) < -.45)) return false;
  }
  return true;
}

export function rideEye(p) {
  const r = LINE.radius-LINE.eye;
  return [r*Math.sin(p.theta),LINE.c,r*Math.cos(p.theta)];
}
export const sideWindow = (direction) => -PI/2 + direction * .365;
