// Moon-fixed instrumentation, powered terminal guidance and wheel support.
// Planar, tidally locked Moon, spherical surface. SI. MIT.
import { ME, MM, RE, RM, RATE, DIST, moon19, integrate19 } from './lunar-dynamics19.js';

export const WHEEL = 3, LEG_TIME = 480, STAY = 1800;
const R0 = RM + WHEEL, TOP = RM + 100000, TURN = -Math.sqrt(MM / TOP**3);
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const tide = ME / DIST**3;
export function terrain19(s) {
  const { mx, my, mvx, mvy } = moon19(s);
  const x = s.x - mx, y = s.y - my, vx = s.vx - mvx, vy = s.vy - mvy;
  const r = Math.hypot(x,y), nx = x/r, ny = y/r;
  const radial = vx*nx + vy*ny, tangent = vy*nx - vx*ny, angle = Math.atan2(y,x);
  return { mx, my, r, nx, ny, radial, tangent, angle, spin: tangent/r,
    groundAlt: r-R0, groundSpeed: tangent-RATE*r,
    moonLongitude: wrap(angle - (s.phase0 + RATE*s.t + Math.PI)) };
}

// Apparent geometry from the vehicle rather than the lunar centre. Even at
// low altitude, include the dip of the horizon and the finite Earth limb.
export function horizon19(s,m=terrain19(s)) {
  const earthElevation = Math.atan2(-s.x*m.nx-s.y*m.ny,Math.abs(s.x*m.ny-s.y*m.nx));
  const earthAngularRadius = Math.asin(Math.min(1,RE/Math.hypot(s.x,s.y)));
  const horizonDip = Math.acos(Math.min(1,RM/m.r));
  return {earthElevation,earthAngularRadius,horizonDip,
    earthVisible:earthElevation+earthAngularRadius+horizonDip>0,
    fullEarthVisible:earthElevation-earthAngularRadius+horizonDip>0};
}

// Boundary values are guidance requests. No part of the trajectory is
// interpolated onto the vehicle. A quintic requests a smooth height change,
// with a small linear terminal sink to give a real crossing at the wheels.
// Angular rate is blended independently, from the current orbit to the
// rotating floor or from rest on that floor to a retrograde circular orbit.
function demand(s, limit) {
  const m = terrain19(s), g = s.guide, t = s.t - g.t, T = LEG_TIME;
  const u = Math.min(1,t/T), v = 1-u, climb = s.phase === 'ascent';
  const ease = u*u*u*(10-15*u+6*u*u);
  const rate = 30*u*u*v*v/T, accel = 60*u*v*(1-2*u)/(T*T);
  const sink = climb ? 0 : -.6;
  const h = (climb ? TOP : R0) - g.r;
  const r = g.r + h*ease + sink*T*u*u*u*(u-1);
  const vr = h*rate + sink*u*u*(4*u-3);
  const ar = h*accel + sink*6*u*(2*u-1)/T;
  const dw = (climb ? TURN : RATE) - g.spin;
  const w = g.spin + dw*u*u*(3-2*u), dwDt = dw*6*u*v/T;
  // Track with acceleration feedback. Include centrifugal and Coriolis
  // terms. The Earth accelerates the lunar origin as well as the craft.
  const radial = ar + .032*(r-m.r) + .34*(vr-m.radial) - m.tangent*m.spin;
  const tangential = m.r*dwDt + 2*m.radial*m.spin + .25*(w*m.r - m.tangent);
  const earth = ME / Math.hypot(s.x,s.y)**3;
  const normal = radial + MM/(m.r*m.r);
  const x = normal*m.nx - tangential*m.ny + earth*s.x - tide*m.mx;
  const y = normal*m.ny + tangential*m.nx + earth*s.y - tide*m.my;
  return { a: Math.min(limit, Math.hypot(x,y)), heading: Math.atan2(y,x) };
}

export function guide19(s, refinement, limit) {
  const end = s.guide.t + LEG_TIME;
  const dt = Math.min(.25/refinement, s.t < end ? end-s.t : .25/refinement);
  // Midpoint control approximation. The actual flight integrates the held
  // vector under both gravitational sources and charges its full magnitude.
  const a = demand(s,limit), half = integrate19({ ...s }, dt/2, a.a*Math.cos(a.heading), a.a*Math.sin(a.heading));
  return { ...demand(half,limit), dt };
}

export function beginLeg19(s) {
  const { r, spin } = terrain19(s);
  s.guide = { t: s.t, r, spin };
}

export function support19(s, seconds) {
  const t = s.t + seconds, a = s.support.angle + RATE*(t - s.support.t);
  const { mx, my, mvx, mvy } = moon19({phase0:s.phase0, t});
  const x = R0*Math.cos(a), y = R0*Math.sin(a);
  return { ...s, t, x: mx+x, y: my+y, vx: mvx-RATE*y, vy: mvy+RATE*x };
}
