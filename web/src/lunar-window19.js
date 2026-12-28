// The next idealized launch opportunity for a coplanar mission. A read-only
// adapter from the core's simultaneous site-frame station and sky readouts.
// Returned basis vectors are inertial directions resolved in the site axes
// at the time of the read. No station advance, release or fuel debit. MIT.
import { PARK, VC, RE, RATE } from './lunar-dynamics19.js';

export const INJECTION_PHASE19 = 2.45358128954283;
const TAU = 2*Math.PI, RING_SPIN = .0443;
const norm = v => Math.hypot(...v);
const dot = (a,b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const add = (a,b) => a.map((x,i)=>x+b[i]);
const times = (a,k) => a.map(x=>x*k);
const unit = a => times(a,1/norm(a));
const axes = (s,name) => [s[name+'E'],s[name+'N'],s[name+'U']];
const invalid = reason => ({ok:false, reason});
function angle(a) {
  const x = (a%TAU + TAU)%TAU;
  return x > TAU-1e-12 || x < 1e-12 ? 0 : x;
}

// lunarWindow19(s,sky,earliestSeconds) or, for the ideal two-dimensional
// initial condition, lunarWindow19({epoch,moonPhase,earliest}). Phase angles
// are from Ring radial toward prograde, in radians. The leading station arc
// and the lunar motion are BOTH accrued during the preparation interval.
export function lunarWindow19(s,sky,earliest = s?.earliest ?? 0) {
  const epoch = s?.t ?? s?.epoch ?? 0;
  if (!Number.isFinite(epoch) || !Number.isFinite(earliest) || earliest<0)
    return invalid('Invalid release time');
  let moonPhase = s?.moonPhase, offset = 0, basis = null;
  if (sky && s) {
    if (!Number.isFinite(s.t)) return invalid('Missing station clock');
    const r = add(axes(s,'ring'),[0,0,RE]), axis = axes(s,'ringAx'), ref = axes(s,'ringRef');
    const moon = axes(sky,'moon');
    if (![...r,...axis,...ref,...moon].every(Number.isFinite) ||
        Math.abs(norm(r)-PARK)>100 || norm(axis)<.9 || norm(ref)<.9 || norm(moon)<.9)
      return invalid('Missing Ring or Moon frame');
    // The instantaneous spin axis is not the prograde direction except at
    // the arrival reference. Undo only the rotating housing, then form N × R.
    const a = unit(axis), q = RING_SPIN*epoch, c = Math.cos(q), u = unit(ref);
    const n = unit(add(add(times(u,c),times(cross(a,u),-Math.sin(q))),times(a,dot(a,u)*(1-c))));
    const radial = unit(r);
    if (Math.abs(dot(a,u))>.0001 || Math.abs(dot(n,radial))>.0001)
      return invalid('Inconsistent Ring frame');
    const along = unit(cross(n,radial)), normal = cross(radial,along), m = unit(moon);
    const x = dot(m,radial), y = dot(m,along);
    if (Math.hypot(x,y)<1e-6) return invalid('Lunar projection undefined');
    moonPhase = Math.atan2(y,x);
    offset = Math.atan2(dot(m,normal),Math.hypot(x,y));
    basis = {radial,along,normal};
  }
  if (!Number.isFinite(moonPhase)) return invalid('Missing lunar phase');
  const orbital = VC/PARK, closing = orbital-RATE;
  const wait = earliest + angle(moonPhase-INJECTION_PHASE19-closing*earliest)/closing;
  const travel = orbital*wait, arc = angle(travel);
  if (basis) {
    const {radial,along} = basis;
    basis.radial = add(times(radial,Math.cos(arc)),times(along,Math.sin(arc)));
    basis.prograde = add(times(radial,-Math.sin(arc)),times(along,Math.cos(arc)));
    delete basis.along;
  }
  return { ok:true, reason:'', epoch:epoch+wait, wait, earliest, waitAfterClear:wait-earliest,
    moonPhase:angle(moonPhase), targetPhase:INJECTION_PHASE19, planeOffset:offset, arc,
    orbitPeriod:TAU/orbital, synodicPeriod:TAU/closing, basis };
}
