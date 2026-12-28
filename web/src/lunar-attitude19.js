// Presentation attitude for an ideal planar thrust director, not a rotational
// flight model. Coast pointing may use predicted ignition geometry; this file
// never writes dynamics or decides whether an engine may fire. MIT.
import { terrain19 } from './lunar-surface19.js';

const HALF_PI = Math.PI/2, WE = 7.2921159e-5;
const wrap = a => Math.atan2(Math.sin(a),Math.cos(a));
function smooth(x) {
  const u = Math.min(1,Math.max(0,x));
  return u*u*(3-2*u);
}
const airAim = s => Math.atan2(s.vy-WE*s.x,s.vx+WE*s.y) - 40*Math.PI/180;
const course = s => Math.atan2(s.vy,s.vx);

// Retrograde orbit over the Moon: level is radial minus a quarter turn.
// Feather the swivel from aft to down through braking, then swivel it back
// during the climb. A downward exhaust means a level nose at wheel contact.
export function drivePose19(s,cmd) {
  let nozzle=0;
  if (s.phase==='descent' || s.phase==='ascent') {
    const rel=wrap(cmd.heading-terrain19(s).angle);
    nozzle=s.phase==='descent' ? HALF_PI*(1-smooth(rel/HALF_PI)) : Math.max(0,Math.min(HALF_PI,HALF_PI+rel));
  }
  return { heading:wrap(cmd.heading-nozzle), nozzle, thrustHeading:wrap(cmd.heading) };
}

export function attitude19(s,cmd,previous,next) {
  if (s.air) return {heading:s.air.heading,nozzle:0,thrustHeading:null};
  if (cmd.a>0) return drivePose19(s,cmd);
  if (s.phase==='surface') return {heading:wrap(terrain19(s).angle-HALF_PI),nozzle:HALF_PI,thrustHeading:null};
  if (s.phase==='entry') return {heading:airAim(s),nozzle:0,thrustHeading:null};
  let heading = course(s);
  // Use the same branch of the angle through each commanded turn. The
  // incoming velocity can cross ±π while the turn is still in progress.
  const span = Math.min(60,Math.max(.001,((next?.t ?? Infinity)-(previous?.t ?? 0))*.5));
  if (previous && s.t-previous.t<span && Number.isFinite(previous.releaseHeading)) {
    const w=smooth((s.t-previous.t)/span), ref=course(previous);
    heading=ref+wrap(previous.releaseHeading-ref)*(1-w)+wrap(heading-ref)*w;
  }
  if (next && next.t-s.t<span && Number.isFinite(next.aim)) {
    const w=smooth((next.t-s.t)/span), ref=course(next);
    heading=ref+wrap(next.aim-ref)*(1-w)+wrap(heading-ref)*w;
  }
  return {heading:wrap(heading),nozzle:0,thrustHeading:null};
}
