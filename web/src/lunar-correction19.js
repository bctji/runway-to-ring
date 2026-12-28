// Two finite outbound corrections. Solve for the delivered acceleration
// vectors from the measured first-burn state. No state-vector replacement.
// The second pulse removes the closing rate left by the first. SI. MIT.
import { PARK, VC, integrate19, step19 } from './lunar-dynamics19.js';

export const FIRST = 1800, SECOND = 3600, PULSE = 1;

function coast(s,end,refinement) {
  while (s.t < end) integrate19(s, Math.min(end-s.t,step19(s)/refinement));
}
function pulse(s,x,y,refinement) {
  for (let j=0; j<refinement; j++) integrate19(s,PULSE/refinement,x,y);
}
function command(ax,ay) {
  const a = Math.hypot(ax,ay);
  return { a, heading:Math.atan2(ay,ax), dv:a*PULSE };
}

export function corrections19(s, duration, acceleration, heading, refinement) {
  const ref = {x:PARK,y:0,vx:0,vy:VC,t:0,phase0:s.phase0};
  while (ref.t < duration) integrate19(ref,Math.min(2/refinement,duration-ref.t),
    acceleration*Math.cos(heading),acceleration*Math.sin(heading));
  coast(ref,FIRST,refinement);
  const drift = Math.hypot(s.x-ref.x,s.y-ref.y);
  const velocityError = Math.hypot(s.vx-ref.vx,s.vy-ref.vy);
  coast(ref,SECOND+PULSE,refinement);
  function residual(ax,ay,bx,by) {
    const k = { ...s };
    pulse(k,ax,ay,refinement);
    coast(k,SECOND,refinement);
    pulse(k,bx,by,refinement);
    const vx = k.vx-ref.vx, vy = k.vy-ref.vy, dx = k.x-ref.x, dy = k.y-ref.y;
    // Subtracting half the last pulse's velocity error makes the target
    // position insensitive to that pulse to first order in its duration.
    return { x:dx-.5*PULSE*vx, y:dy-.5*PULSE*vy, vx,vy,
      r:Math.hypot(dx,dy), v:Math.hypot(vx,vy) };
  }
  let ax=0, ay=0, bx=0, by=0;
  const d=.001;
  for (let iter=0; iter<6; iter++) {
    const m=residual(ax,ay,bx,by);
    if (m.r<.0001 && m.v<1e-8) {
      const first=command(ax,ay), second=command(bx,by);
      if (Math.max(first.a,second.a)>acceleration) return null;
      return { first,second,drift,velocityError,positionResidual:m.r,velocityResidual:m.v,
        dv:first.dv+second.dv };
    }
    const a=residual(ax+d,ay,bx,by), b=residual(ax,ay+d,bx,by);
    const det=(a.x-m.x)*(b.y-m.y)-(a.y-m.y)*(b.x-m.x);
    if (!(Math.abs(det)>1e-6)) return null;
    ax-=d*((b.y-m.y)*m.x-(b.x-m.x)*m.y)/det;
    ay-=d*((a.x-m.x)*m.y-(a.y-m.y)*m.x)/det;
    const vel=residual(ax,ay,bx,by);
    bx-=vel.vx/PULSE;
    by-=vel.vy/PULSE;
  }
  return null;
}
