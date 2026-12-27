// Long-range guidance for late or off-course arrivals at the Ring. All values
// come from the readouts. Never request a control, switch a mode or step time.
// The transfer aims short of the port and reaches it still moving. MIT.
import { AUTO, DT, RING, SAS } from './core.js';
import { RE, add, sub, dot, scale, unit, length, cross, bodyAxes } from './frames.js';

import { MU, elements, kepler } from './map-math.js';
import { GOAL } from './fd-goal.js';

const G = 9.80665;
const MAX_THRUST = 1.2 * 60000 * G, EXHAUST = 2000 * G;
const FLOOR = RE + 170000, RESERVE = 1500+700; // orbit_fd.h's allowance for a pad
const clip = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const slew = (old, value, change) => old + clip(value - old, -change, change);
const step = (p, v, dt) => add(p, scale(v, dt));
const component = (s, prefix) => [s[prefix+'E'],s[prefix+'N'],s[prefix+'U']];
const xyz = (s, prefix) => add(component(s,prefix),[0,0,RE]);

// One instantaneous inertial frame, expressed in the current site's axes.
// placeRing() sets ref0 to the orbit normal. Undo ONLY the station's spin.
// The vrel readout co-rotates with the orbit, not with the station or Earth.
export function transferFrame07(s) {
  const axis = component(s,'ringAx'), ref = component(s,'ringRef'), angle = s.t*RING.spin;
  const normal = unit(sub(scale(ref,Math.cos(angle)),scale(cross(axis,ref),Math.sin(angle))));
  const R = xyz(s,'ring'), r = xyz(s,'site'), p = sub(r,R);
  const n = Math.sqrt(MU / length(R)**3), omega = scale(normal,n);
  const vr = component(s,'vrel'), vel = add(vr,cross(omega,p)), V = cross(omega,R);
  const deck = [normal,axis,cross(normal,axis)];
  const P = deck.map(a=>dot(a,p)), U = deck.map(a=>dot(a,vel));
  return {axis,normal,n,omega,R,V,r,v:add(V,vel),p,vel,vr,c:P[1],cd:U[1],P,U,
    range:length(p), speed:length(vel), orbitSpeed:length(vr)};
}

function ringAfter(f, seconds) {
  const sn = Math.sin(f.n*seconds), cs = Math.cos(f.n*seconds);
  return {R: add(scale(f.R,cs),scale(f.V,sn/f.n)), V:sub(scale(f.V,cs),scale(f.R,f.n*sn))};
}

// A short direct elliptic Lambert arc. Bisect the eccentric anomaly difference
// on the prograde branch under a half turn. The zero-revolution solution has
// time increasing with u. Compute 1-cos(u) using the half-angle at short range.
function arc(f, point, time) {
  if (!(time > 10 && time < 2300)) return null;
  const a = f.r, end = ringAfter(f,time), b = add(end.R,point);
  if (dot(cross(a,b),f.normal) <= 0) return null;
  const ra = length(a), rb = length(b), A = Math.sqrt(ra*rb+dot(a,b));
  const root = Math.sqrt(MU), total = ra+rb, k = Math.SQRT2*A;
  let lo=0, hi=Math.PI, y, tof;
  for (let i=0; i<36; ++i) {
    const u = .5*(lo+hi), sh = Math.sin(.5*u);
    y = total-k*Math.cos(.5*u);
    const w = Math.sqrt(.5*y)/sh;
    tof = (w*w*w*(u-Math.sin(u)) + A*Math.sqrt(y))/root;
    if (tof > time) hi=u; else lo=u;
  }
  if (!(Math.abs(time-tof)<.00001)) return null;
  const g = A*Math.sqrt(y)/root;
  const v1 = scale(sub(b,scale(a,1-y/ra)),1/g), v2 = scale(sub(scale(b,1-y/rb),a),1/g);
  const burn = sub(v1,f.v), incoming = sub(v2,end.V);
  return {burn,incoming,v1};
}

// Kepler coast from a proposed burn or the ship's actual current velocity.
function ellipse(f, v) {
  const {a,rp} = elements(f.r,v);
  if (!(a>0 && Number.isFinite(a) && rp>=FLOOR)) return null;
  return t => {
    const [r,end] = kepler(f.r,v,t), ring = ringAfter(f,t);
    return {p:sub(r,ring.R),vel:sub(end,ring.V)};
  };
}

// Sample the ellipse against the moving station before offering a plan.
// Over each 12 s interval even opposed 10 m/s² accelerations bend the
// relative path by < 361 m from its secant.
function clear(f, path, point, time) {
  const coast = ellipse(f,path.v1);
  if (!coast) return false;
  let previous = f.p;
  const count = Math.ceil(time/12);
  for (let j=1; j<=count; ++j) {
    const p = coast(time*j/count).p, d = sub(p,previous);
    const close = step(previous,d,clip(-dot(previous,d)/Math.max(1,dot(d,d)),0,1));
    if (!(length(close)>13500)) return false;
    previous=p;
  }
  return length(sub(previous,point))<1;
}

function inbound(f, point) {
  // Keep moving inward. Split the velocity difference between inertial and
  // orbit-rate frames so that neither frame sees a fast crossing.
  return add(scale(unit(point),-23),scale(cross(f.omega,point),.35));
}
function left(s, dv) {
  // Keep room to trim an imperfect burn before spending the approach budget.
  return s.mass*Math.exp(-(1.09*dv+40)/EXHAUST) - (s.mass-s.prop);
}
function choose(f,s) {
  const lateral = sub(f.p,scale(f.axis,f.c));
  const side = length(lateral)>1500 ? unit(lateral) : f.normal;
  const points = [[-30500,0],[-27000,16000],[-21500,28500]];
  for (const [along,off] of points) {
    const point = add(scale(f.axis,along),scale(side,off));
    const dist = length(sub(point,f.p)), goal = inbound(f,point);
    const nominal = 100+dist/215;
    for (const ratio of [1,1.25,1.6,2,2.6,3.5,.85,.7]) {
      const time = nominal*ratio;
      const path = arc(f,point,time);
      if (!path) continue;
      const d1 = length(path.burn), d2 = length(sub(goal,path.incoming));
      if (left(s,d1+d2)<RESERVE || (d1+d2)/5+74>time || !clear(f,path,point,time)) continue;
      // Store only coordinates fixed in the Ring's non-spinning frame. Site
      // axes turn with Earth, so a copied world direction would slowly drift.
      return {along, alongNormal:dot(point,f.normal), across:dot(point,cross(f.axis,f.normal)), at:s.t+time};
    }
  }
  return null;
}

function pointOf(f, plan) {
  return add(scale(f.axis,plan.along),add(scale(f.normal,plan.alongNormal),
    scale(cross(f.axis,f.normal),plan.across)));
}

function face(s, direction, lag) {
  const b = bodyAxes([s.qw,s.qx,s.qy,s.qz]), d = unit(direction);
  const p = -dot(d,b.down), y = dot(d,b.right), side = Math.hypot(p,y);
  const error = Math.atan2(side,dot(d,b.fwd));
  // At 0.25 rad/s per stick unit the law ignores the middle 2%. Ask for
  // neutral rather than sub-threshold corrections through the long coast.
  const rate = error<.026 ? 0 : Math.min(.20,(error-.005)/(1.75+1.55*lag));
  const gain = 4*rate/Math.max(1e-7,side);
  return {error,pitch:p*gain,yaw:side<1e-7 && error>1 ? .55 : y*gain};
}

// Exported separately so the caller can also check a nominal transfer on the
// same terms. No automatic change of control or compulsory pause at the gate.
export function transferReady07(f) {
  return f.c < -10000 && f.range<44500 && Math.hypot(f.P[0],f.P[2])<12000 &&
    f.speed<43 && f.orbitSpeed<58 &&
    Math.hypot(f.U[0],f.U[2])<35 && f.cd>1;
}

// Fixed gains for keyboard steering in space. No target, flight readout
// or hidden directional correction enters the pilot's control path.
export function shapeTransferKeys(hands, held) {
  const h = {...hands};
  if (!held) return h;
  const pressed = (plus,minus) => Number(held.has(plus))-Number(held.has(minus));
  const wide = pressed('s','w'), fine = pressed('ArrowDown','ArrowUp');
  if (wide && Math.sign(h.pitch)===wide) h.pitch *= .48;
  else if (fine && Math.sign(h.pitch)===fine) h.pitch *= .065;
  if (h.yaw && Math.sign(h.yaw)===pressed('e','q')) h.yaw *= .16;
  return h;
}

// Display and test only. A key that is already held has a lower release
// threshold. A pilot can rest both hands throughout an uneventful coast.
export function transferKeys(aim, hand) {
  if (!aim) return [];
  const keys=[];
  const pitch=Math.abs(aim.pitch);
  if (pitch>.23) keys.push(aim.pitch>0?'s':'w');
  else if (pitch>(aim.pitch*hand.pitch>0 ? .016 : .031))
    keys.push(aim.pitch>0?'ArrowDown':'ArrowUp');
  if (Math.abs(aim.yaw)>(aim.yaw*hand.yaw>0 ? .025 : .065)) keys.push(aim.yaw>0?'e':'q');
  if (!aim.throttle && hand.throttle>0) keys.push('x');
  else if (Math.abs(aim.throttle-hand.throttle)>.032) keys.push(aim.throttle>hand.throttle?'=':'-');
  if (!!aim.gear!==!!hand.gear) keys.push('g');
  if (!!aim.brake!==!!hand.brake) keys.push('b');
  return keys;
}

export class Transfer07 {
  constructor() { this.reset(); }
  reset() { this.last = this.out = this.plan = this.mode = null; this.tries = 0; this.settle = false; this.review = 0; }
  read(core,hand,lead=.6) {
    const {s,guard} = core;
    const stop = status => {
      this.reset();
      return {valid:false,ready:false,status,phase:'Unavailable'};
    };
    if (guard?.flying || s.auto!==AUTO.off || s.crashed || !s.fdOn || s.sas!==SAS.hold ||
        s.onGround || s.airLaw || core.deck?.onDeck || core.tv?.on || core.m?._oc_form_active?.() ||
        (core.fdo && ![GOAL.orbit,GOAL.pad].includes(core.fdo.goal)))
      return stop('Transfer needs pilot control and inertial hold');
    const f = transferFrame07(s);
    if (![s.t,s.throttle,s.mass,s.prop,s.peri,s.qw,s.qx,s.qy,s.qz,
          ...f.r,...f.v,...f.axis,...component(s,'ringRef'),lead,hand?.throttle].every(Number.isFinite) ||
        Math.abs(length(f.axis)-1)>.001 || !(length(f.R)>RE))
      return stop('Transfer data unavailable');
    if (f.range<10200 || f.range>650000 || s.peri<170000 || s.prop<RESERVE)
      return stop('Outside transfer limits · check orbit and fuel');
    const idle = s.throttle===0 && hand.throttle===0;
    const ready = transferReady07(f) && idle;
    const dt = this.last===null ? DT : s.t-this.last;
    if (dt<0) return stop('Transfer time reset');
    if (!dt && this.out.ready && !ready) return stop('Entry changed · check speed and power');
    if (!dt) return this.out;
    if (dt>.5) this.reset();
    this.last = s.t;
    const lag = clip(lead,.3,1.2), accel = MAX_THRUST/s.mass;
    if (!ready && !this.mode) {
      if (f.range<45500 && f.c<-10000 && Math.hypot(f.P[0],f.P[2])<12000) this.mode = 'brake';
      else {
        this.plan = choose(f,s);
        if (!this.plan) return stop('No clear transfer with fuel for arrival');
        this.mode = 'depart';
      }
    }
    // Recheck the arc during a departure burn, after a pilot correction or
    // when a departure is missed. Keep a clear appointment while it fits.
    if (!ready && this.mode==='depart' && s.t>=this.review) {
      this.review = s.t+1;
      const remaining = this.plan.at-s.t, to = pointOf(f,this.plan);
      const check = arc(f,to,remaining);
      if (!check || !clear(f,check,to,remaining) ||
          (length(check.burn)+length(sub(inbound(f,to),check.incoming)))/5+35 > remaining) {
        this.plan = ++this.tries<=2 && choose(f,s);
        if (!this.plan) return stop('Transfer missed · retry from orbit');
      }
    }
    const time = this.plan ? this.plan.at-s.t : 0;
    const point = this.plan ? pointOf(f,this.plan) : f.p;
    const target = inbound(f,point), brake = sub(target,f.vel);
    const path = this.plan && this.mode!=='brake' && !ready ? arc(f,point,time) : null;
    const burn = path ? path.burn : [0,0,0], dv1 = length(burn), dv2 = length(brake);
    const coast = this.mode==='coast' && path ? ellipse(f,f.v)?.(time) : null;
    const incoming = coast?.vel || path?.incoming || f.vel;
    const match = length(sub(target,incoming));
    const margin = left(s,(coast ? 0 : dv1)+match) - RESERVE;
    if (!ready && margin<0) return stop('Transfer would use arrival fuel');
    const beforeBrake = time - match/(2*.30*accel) - 4 - lag;
    if (this.mode!=='brake' && !ready) {
      if (!path || beforeBrake<=0) this.mode='brake';
      else if (this.mode==='depart' && dv1<4) this.mode='coast';
      else if (coast && length(sub(coast.p,point))>5500 && dv1>7 && beforeBrake>75) this.mode='depart';
    }
    const stopping = this.mode==='brake', wait = this.mode==='coast';
    const demand = stopping ? brake : wait ? sub(target,incoming) : burn;
    const dv = stopping ? dv2 : dv1;
    const aimed = face(s,demand,lag);
    // The last tick of drive is already included. Predict the thrust that is
    // still in the engine and in a pilot's response before showing idle.
    const need = dv/accel - (.4-DT)*s.throttle - lag*hand.throttle;
    // Direction is held through final engine rundown. The high setting is
    // reserved for an overspeed arrival already close to the Ring.
    if (stopping && dv<5.5) this.settle = true;
    if (dv>12 || !stopping) this.settle = false;
    const urgent = stopping && !this.plan && f.speed>80;
    if (stopping && !ready) {
      // A late hot arrival has to allow for the turn, reaction, spool and
      // braking run. This is an admission estimate. The real guard stays on.
      const closing = Math.max(0,-dot(f.p,f.vel)/f.range);
      const align = Math.max(0,aimed.error-.09)/.16+lag+2.6;
      const run = closing*(align+closing/(2*accel*(urgent ? .55 : .28)));
      if (closing>55 && f.range<11000+run)
        return stop('Too close to brake · retry from orbit');
    }
    const enabled = !ready && !wait && !this.settle && aimed.error < (this.out?.throttle>0 ? .16 : .095);
    const rise = urgent ? .35 : .135;
    const drive = enabled && need > .14 ? Math.min(urgent ? .57 : .30,need/(2.1+lag)) : 0;
    const prev = this.out;
    const smooth = (name,want,rate) => slew(prev?.[name] || 0,want,rate*Math.min(.1,dt));
    const pitch = ready ? 0 : smooth('pitch',this.settle ? 0 : aimed.pitch,1.15);
    const yaw = ready ? 0 : smooth('yaw',this.settle ? 0 : aimed.yaw,1.15);
    const throttle = ready || aimed.error>.2 ? 0 : smooth('throttle',drive,rise);
    const phase = ready ? 'Approach' : wait ? 'Coast' : stopping ? 'Brake' : 'Transfer';
    const status = ready ? 'Local approach' : wait ? 'Coast · line up to brake' :
      throttle>.001 ? (stopping ? 'Match speed' : 'Transfer burn') : this.settle || need<=.14 ? 'Idle' : 'Align · idle';
    const aim = {pitch,roll:0,yaw,throttle,tx:0,ty:0,tz:0,gear:false,brake:0};
    const debug = {p:f.p,vel:f.vel,vr:f.vr,P:f.P,U:f.U,error:sub(point,f.p),point,c:f.c,cd:f.cd,
      dv1,dv2,angle:aimed.error,orbitSpeed:f.orbitSpeed,margin,replans:this.tries};
    const out = {valid:true,ready,status,phase,label:status,aim,...aim,t:s.t,range:f.range,speed:f.speed,
      seconds:stopping || ready ? 0 : Math.max(0,beforeBrake),dv,debug};
    if (stopping && idle && dv2<9 && !ready) {
      if (++this.tries>2) return stop('Missed entry · start a new approach');
      this.mode=this.plan=null;
    }
    return this.out = out;
  }
}
