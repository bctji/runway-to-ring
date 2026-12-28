// Earth arrival from the Moon. Spherical, planar entry predictor for the
// sketch's delta, without crossrange, winds, ablation or runway steering. MIT.
import { RE, ME, PARK, gravity19, integrate19 } from './lunar-dynamics19.js';

const WE = 7.2921159e-5, G = 9.80665, S = 150, RAD = Math.PI / 180;
const LOW = RE + 60000, HIGH = PARK;
const clip = (v, a, b) => Math.min(b, Math.max(a, v));
export const ENTRY_LIMITS19 = Object.freeze({ heat: 600000, load: 2.5, pressure: 20000, tas: 800 });

// At the measured inbound 500 km crossing, target descending radial and
// tangential speeds on the return crew's 60 km vacuum perigee ellipse. Solve
// on disposable copies. A bad target cannot edit the real speed or altitude.
export function brakePlan19(s, acceleration) {
  const base = Math.atan2(s.y, s.x) - Math.PI/2;
  const H = Math.sqrt(2 * ME * LOW * HIGH / (LOW + HIGH));
  function miss(angle, duration) {
    const b = { ...s }, count = Math.ceil(duration / 5);
    const ax = acceleration*Math.cos(base+angle), ay = acceleration*Math.sin(base+angle);
    for (let j=0; j<count; j++) integrate19(b, duration/count, ax, ay);
    const r = Math.hypot(b.x,b.y), vt = H/r;
    const vr = -Math.sqrt(Math.max(0, 2*ME*(1/r - 1/(LOW+HIGH)) - vt*vt));
    return [(b.x*b.vx + b.y*b.vy)/r - vr, (b.x*b.vy - b.y*b.vx)/r - vt, r-RE];
  }
  let angle = .65, duration = 3300/acceleration;
  for (let iter=0; iter<6; iter++) {
    const [x,y,h] = miss(angle,duration);
    if (Math.hypot(x,y) < .0001 && h > 140000 && h < 250000)
      return { start: s.t, stop: s.t+duration, duration, dv: duration*acceleration,
        heading: base+angle, cutoffAlt: h, residual: Math.hypot(x,y) };
    const [a,b] = miss(angle+.00001,duration), [c,d] = miss(angle,duration+.001);
    const det = (a-x)*(d-y) - (c-x)*(b-y);
    if (!(Math.abs(det) > 1e-8)) return null;
    angle -= .00001*((d-y)*x - (c-x)*y)/det;
    duration -= .001*((a-x)*y - (b-y)*x)/det;
    if (!(duration > 250 && duration < 340 && angle > .4 && angle < .9)) return null;
  }
  return null;
}

// Same layers and one-metre nose as core/orbit_core.cpp and core/return.cpp.
const R = 287.05287, EARTH = 6356766;
const levels = [0,11000,20000,32000,47000,51000,71000,84852];
const gradients = [-.0065,0,.001,.0028,0,-.0028,-.002];
const temp = [288.15], pressure = [101325];
function layer(i,h) {
  const dh = h-levels[i], b = temp[i], rate = gradients[i], T = b+rate*dh;
  const p = pressure[i]*(rate===0 ? Math.exp(-G*dh/(R*b)) : (b/T)**(G/(R*rate)));
  return { T,p };
}
for (let i=0; i<gradients.length; i++) {
  const {T,p} = layer(i,levels[i+1]);
  temp.push(T);
  pressure.push(p);
}
export function air19(alt) {
  if (alt > 86000) {
    // The root finder can finish a few micrometres below the interface.
    // Keep the core's upper branch for this boundary sample.
    const rho = alt < 119999.9999 ? 6.958e-6*Math.exp(-(alt-86000)/5910) :
      alt < 200000 ? 2.2e-8*Math.exp(-(alt-120000)/17870) : 2.5e-10*Math.exp(-(alt-200000)/48300);
    return {rho, sound:Math.sqrt(1.4*R*186.87)};
  }
  const z = Math.max(-500,alt), h = EARTH*z/(EARTH+z);
  let i=6;
  while (i>0 && h < levels[i]) i--;
  const {T,p} = layer(i,h);
  return {rho:p/(R*T), sound:Math.sqrt(1.4*R*T)};
}
export const flux19 = (rho, tas) => 1.7415e-4 * Math.sqrt(rho) * tas**3;

// The unburst wing at positive incidence. Entry hands over at 800 m/s.
function wing(alpha,mach) {
  const u = Math.sin(alpha), v = Math.cos(alpha), w = clip((mach-1.5)/3.5,0,1);
  const cd0 = mach >= 10 ? .02 : mach >= 5 ? .03-.001*mach :
    mach >= 2 ? .035-(mach-2)*(.01/3) : .035;
  const n = (1-w)*(2.4*u*v+3*u*u) + w*2*u*u;
  return {cl:n*v, cd:cd0+n*u};
}

export function airStepData19(s, mass) {
  const {x,y,vx,vy} = s;
  const r = Math.hypot(x,y), h = r-RE, { rho,sound } = air19(h);
  const u = vx+WE*y, v = vy-WE*x, tas = Math.hypot(u,v), mach = tas/sound;
  const vr = (x*vx+y*vy)/r, vt = (x*vy-y*vx)/r;
  const qbar = .5*rho*tas*tas, push = qbar*S/mass, heatFlux = flux19(rho,tas);
  let alpha = RAD*clip(15 + (mach-2.7)*(25/2.3),15,40);
  let {cl,cd} = wing(alpha,mach);
  if (push*Math.hypot(cl,cd) > 2*G) {
    let lo=4*RAD, hi=alpha;
    for (let j=0; j<12; j++) {
      const a = .5*(lo+hi), k = wing(a,mach);
      if (push*Math.hypot(k.cl,k.cd) > 2*G) hi=a;
      else lo=a;
    }
    alpha=lo;
    ({cl,cd}=wing(alpha,mach));
  }
  const lift = cl*push, drag = cd*push, load = Math.hypot(lift,drag)/G;
  // Project banked lift into the trajectory plane. Count all of the lift
  // against the crew load, including the component lost to lateral steering.
  const down = Math.max(.3,ME/(r*r) - vt*vt/r);
  const H = 1000/Math.log(rho/air19(h+1000).rho);
  const dv = -drag - (ME/(r*r))*vr/tas;
  const sink = clip(2*H*dv*(1/tas+vt/(r*down)),-250,0);
  const trim = .65, damp = 1.4*trim / Math.sqrt(H*down);
  const heatRho = (510000 / (1.7415e-4*tas**3))**2;
  const thermal = 2*mass*down / (tas*tas*S*cl*heatRho);
  const minLift = Math.max(thermal,down*Math.hypot(1,cd/cl)/(2*G),mass*down/(S*cl*16000));
  const upright = clip(Math.max(trim-damp*(vr-sink),minLift),0,1);
  const ax = (-drag*u+lift*upright*v)/tas, ay = (-drag*v-lift*upright*u)/tas;
  return { tas,mach,qbar,load,heatFlux,alpha,bank:Math.acos(upright),ax,ay,
    heading:Math.atan2(v,u)-alpha, sink:-vr };
}

function derivative(s,mass) {
  const {ax,ay} = gravity19(s.t,s.x,s.y,s.phase0), a = airStepData19(s,mass);
  return {dx:s.vx,dy:s.vy,dvx:ax+a.ax,dvy:ay+a.ay,flux:a.heatFlux};
}
function stage(s,k,h) {
  return {t:s.t+h, phase0:s.phase0, x:s.x+k.dx*h, y:s.y+k.dy*h,
    vx:s.vx+k.dvx*h, vy:s.vy+k.dvy*h};
}

export function airStep19(s,dt,mass) {
  const k1 = derivative(s,mass), k2 = derivative(stage(s,k1,dt*.5),mass);
  const k3 = derivative(stage(s,k2,dt*.5),mass), k4 = derivative(stage(s,k3,dt),mass);
  const q = dt/6;
  const next = { ...s, t:s.t+dt, x:s.x+q*(k1.dx+2*(k2.dx+k3.dx)+k4.dx),
    y:s.y+q*(k1.dy+2*(k2.dy+k3.dy)+k4.dy),
    vx:s.vx+q*(k1.dvx+2*(k2.dvx+k3.dvx)+k4.dvx),
    vy:s.vy+q*(k1.dvy+2*(k2.dvy+k3.dvy)+k4.dvy),
    heatLoad:s.heatLoad+q*(k1.flux+2*(k2.flux+k3.flux)+k4.flux) };
  const a = airStepData19(next,mass);
  next.air = { ...a, peakHeat:Math.max(s.air?.peakHeat??0,a.heatFlux),
    peakLoad:Math.max(s.air?.peakLoad??0,a.load), peakQ:Math.max(s.air?.peakQ??0,a.qbar) };
  return next;
}
