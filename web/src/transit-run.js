// Optional transport while walking. Both normal simulation clocks keep running.
// The native walker waits on valid ground until a checked exit is available.
import { DT } from './core.js';
import { WHERE, WALK } from './walk-core.js';
import { TILE_S, solidsOf, tileOf } from './walk-land.js';
import { OpenPlace } from './ground-plan.js';
import { gait } from './visit-gait.js';
import { visit } from './visit-walk.js';
import { CAR, HALL, VIEW, local } from './visit-plan.js';
import { LINE, journey, rideAt, rideEye, dryAndOpen, candidates, sideWindow } from './transit-plan.js';

const result = (ok,message) => ({ok,message});
const no = (message) => result(false,message);
const inactive = () => no('No Ring Line ride in progress');
const clearHands = (v) => {
  v.pressed?.clear();
  Object.assign(v,{wind:null,throwAt:0,usePulse:false,useHeld:false,jumpTap:false,touchJump:false,touchBall:false,hudNext:0,lean:null,down:null});
  gait.reset();
};
function resume(v, look) {
  clearHands(v);
  Object.assign(v.look,look);
  const wc = v.core;
  wc.controls({fwd:0,right:0,heading:look.heading,pitch:look.pitch,jump:false,run:false,use:false});
  v.prev = {...wc.o};
  v.cur = {...wc.o};
  v.world?.jump?.();
}

export function refusal(v) {
  if(v?.ctx26?.ferry27?.gate&&!v.ctx26.ferry27.visiting)return v.ctx26.ferry27.busyText;
  if(v?.ctx26?.journey26?.busy)return v.ctx26.journey26.busyText;
  if(v?.eva?.active)return 'Stow the EVA pack first';
  const o = v?.core?.o;
  if (!v?.on || !v.land || !o || o.aboard || !o.open || Math.round(o.where) !== WHERE.floor) return 'Step outside onto the Ring floor to ride';
  if (v.readingOn || v.reading || o.climbing || o.wading || !o.ground || o.breath < .85) return 'Stand on dry, open ground to board';
  const {x,z} = local(o);
  const inside = Math.abs(x-CAR.x)<CAR.half+.4 && z>CAR.front-.4 && z<CAR.back+.4;
  if (visit.trip || inside || (Math.abs(x)<VIEW.x+.3 && z>=VIEW.front-.3 && z<=VIEW.back+.3 && o.h>HALL.ceiling)) return 'Exit the lift at ground level first';
  return '';
}

// Ask the very same tile plan, including handrails and other obstacles, used
// by a normal walk. If all proposals are blocked no location change is made.
export function transfer(wc,land,to,place=null) {
  const origin = {s:wc.o.s,c:wc.o.c};
  for (const p of candidates(to,wc.o)) {
    if (!dryAndOpen(land.plan,p.s,p.c)) continue;
    if (place?.treesNear?.(p.s,p.c,2.6).length || place?.atHouse?.(p.s,p.c,1.35)) continue;
    if (land.plan.solids) {
      const [i,j] = tileOf(p.s,p.c);
      const list = land.plan.solids(i*TILE_S - 1, (i+1)*TILE_S + 1);
      if (solidsOf(list,i,j).left) continue;   // never trust a truncated collision tile
    }
    land.round(p.s,p.c,Infinity);
    if (wc.put(p.s,p.c)) return p;
  }
  land.round(origin.s,origin.c,Infinity);
  return null;
}

export class RingLine {
  constructor(makeCar) {
    this.makeCar=makeCar;
    this.trip=null;
  }
  get active() { return this.trip !== null; }
  get destination() { return this.trip?.to.id ?? null; }
  get elapsed() { return this.trip?.elapsed ?? 0; }
  canBoard(v) { return !this.active && !refusal(v); }
  board(v,id) {
    if (this.active) return no('Finish this ride before starting another');
    const why=refusal(v);
    if (why) return no(why);
    const o=v.core.o, trip=journey(o.s,id);
    if (!trip) return no('Unknown Ring Line stop');
    if (o.speed>.01 && !v.core.put(o.s,o.c)) return no('Stand clear of the wall to board');
    // Until arrival, pressing Escape always restores the precise boarding view.
    this.trip={...trip,elapsed:0,look:{...v.look},originalWarp:v.warp};
    clearHands(v);
    if (trip.distance===0) return this.skip(v);
    v.look.heading=sideWindow(trip.direction);
    v.look.pitch=-.073;
    v.warp=1;
    this.car=this.makeCar?.(v,trip);
    v.world?.jump?.();
    return result(true,'Ring Line · '+trip.from.name+' to '+trip.to.name);
  }
  controls(v,c) {
    if (!this.trip) return;
    const getOff = c.use;
    Object.assign(c,{fwd:0,right:0,use:false,run:false,jump:false,drop:false,toss:0});
    v.wind=null;
    if (getOff) {
      const r=this.skip(v);
      Object.assign(c,v.look);
      return r;
    }
  }
  update(v,n) {
    const m=this.trip;
    if (!m) return;
    m.elapsed=Math.min(m.duration,m.elapsed+n*DT);
    if (m.elapsed>=m.duration) return this.skip(v);
  }
  view(v,o,f=1) {
    const m=this.trip;
    if (!m) return o;
    const p=rideAt(m,m.elapsed-DT*(1-f));
    const [eyeX,eyeY,eyeZ]=rideEye(p);
    this.car?.place(p);
    // Only the view is on the train. No flight input, no relocation of the
    // spacecraft, no unscheduled edits to the walking or orbital clocks.
    return {...o, s:p.s,c:p.c,theta:p.theta,upTheta:p.theta,h:LINE.eye-WALK.eye,
      r:LINE.radius-LINE.eye+WALK.eye-WALK.cm,eyeX,eyeY,eyeZ,vs:p.speed,vc:0,vh:0,speed:Math.abs(p.speed),
      feltS:0,feltC:0,feltH:9.8,pressure:101325,sigma:1,breath:1,use:0};
  }
  status(v,touch=false) {
    if (!this.trip) return null;
    const m=this.trip,p=rideAt(m,m.elapsed);
    const km=p.left>999?(p.left/1000).toFixed(1)+' km':Math.ceil(p.left)+' m';
    const speed=v.warp===1?'':' · '+v.warp+'×';
    return {line:'RING LINE · '+m.to.name.toUpperCase()+' · '+km+speed,
      hint:touch ? 'Drag to look · USE to arrive' : 'Drag to look · . faster · Enter to arrive · Esc to return'};
  }
  skip(v) {
    if (!this.trip) return inactive();
    const m=this.trip;
    const trees=v.world?.far?.trees?.planted;
    const place=v.world?.near?.place || (trees ? new OpenPlace(trees) : v.world?.plan?.place);
    const exit=transfer(v.core,v.land,m.to,place);
    const msg=exit ? 'Ring Line · '+m.to.name+' · Street exit' : 'Exit blocked · Back at the boarding point';
    this.reset(v);
    resume(v,exit ? {heading:exit.heading,pitch:exit.pitch} : m.look);
    return result(!!exit,msg);
  }
  cancel(v) {
    if (!this.trip) return inactive();
    const old=this.trip.look;
    this.reset(v);
    resume(v,old);
    return result(true,'Ring Line · Back at the boarding point');
  }
  reset(v) {
    if (this.trip && v) {
      v.warp=this.trip.originalWarp || 1;
      if (v.look) Object.assign(v.look,this.trip.look);
    }
    this.car?.dispose();
    this.trip=this.car=null;
  }
}
