// Walk-on Ring Line. The host alone advances the walking and orbital cores.
// One accepted native tick drives both cars. No camera, renderer or clock
// callback can grant a second interval of motion.
import {RING, DT} from './core.js';
import {CIRCUIT,delta} from './districts.js';
import {WALK, WHERE} from './walk-core.js';
import {TILE_S, solidsOf, tileOf} from './walk-land.js';
import {gait} from './visit-gait.js';
import {visit} from './visit-walk.js';
import {GUIDE26,stops26,stopAt26,walkSolids26,journey26,ride26} from './line26-plan.js';
import {clock26,lineWords26} from './line26-words.js';

const {floor:R,spin}=RING;
const {platform}=GUIDE26;
const parts=new Set(walkSolids26);
const result=(ok,message)=>({ok,message});
const stepNumber=v=>Math.round(v.core.o.t/DT);
const zeros={fwd:0,right:0,use:false,jump:false,run:false,drop:false,toss:0};
function resetHands(v){
  gait.reset();
  v.pressed?.clear();
  Object.assign(v,{useHeld:false,usePulse:false,jumpTap:false,touchBall:false,touchJump:false,
    wind:null,throwAt:0,hudNext:0});
  v.core.controls({...zeros,heading:v.look.heading,pitch:v.look.pitch});
  v.prev={...v.core.o};v.cur={...v.core.o};
}

function occupied(v){
  const c=v?.ctx26;
  return !v?.on||!v.land||!v.core?.o||v.down||v.readingOn||v.reading||visit.trip||
    v.eva?.active||v.rescue14||v.arrival?.clock?.playing||v.arrival?.pose||
    c?.walk?.ringLine?.active||c?.home24?.active||c?.service25?.active||c?.pilot22?.active||
    c?.moon21?.active||c?.xr?.review?.active||c?.xr?.review?.player||
    c?.direct07?.active&&!c.direct07.j?.finished||c?.cruise?.active||c?.sonic?.active;
}
function ready(v){
  if(occupied(v))return null;
  const o=v.core.o;
  return o.open>.5&&o.where===WHERE.floor&&o.ground>.5&&!o.climbing&&!o.wading&&!o.aboard&&
    o.breath>=.85&&Math.abs(o.h-platform)<.026&&
    [v.look?.heading,v.look?.pitch,o.speed,o.t].every(Number.isFinite)?stopAt26(o):null;
}

// A closed segment versus a post or a rotated box, expanded by a walking
// radius. Check the whole exit lane, including the paving beyond the doors.
function obstructs(b,s,c,u,v){
  if(parts.has(b)||b.h1<-.01||b.h0>platform+WALK.tall+.07)return false;
  const r=WALK.radius+.04,x=delta(s,b.s),z=c-b.c,dx=delta(u,s),dz=v-c;
  if(b.r){
    const t=Math.min(1,Math.max(0,-(x*dx+z*dz)/(dx*dx+dz*dz||1)));
    return Math.hypot(x+dx*t,z+dz*t)<b.r+r;
  }
  const a=Math.cos(b.turn||0),d=Math.sin(b.turn||0);
  let lo=0,hi=1;
  for(const [p,m,k] of [[a*x+d*z,a*dx+d*dz,b.l/2+r],[a*z-d*x,a*dz-d*dx,b.w/2+r]]){
    if(Math.abs(m)<1e-10){if(Math.abs(p)>k)return false;continue;}
    const t=(-k-p)/m,q=(k-p)/m;
    lo=Math.max(lo,Math.min(t,q));hi=Math.min(hi,Math.max(t,q));
    if(hi<lo)return false;
  }
  return true;
}
export function clearLanding26(v,b,ds=0,dc=0){
  const p=v.land?.plan;
  if(!p?.solids||!p.groundAt||!p.wetAt||!Number.isFinite(ds+dc))return false;
  const s=b.s+ds,c=b.c+dc,tiles=new Map();
  const place=v.world?.near?.place??v.world?.plan?.place;
  function clear(x,z){
    const [i,j]=tileOf(x,z),key=i*WALK.tilesAcross+j;
    if(!tiles.has(key)){
      const all=p.solids(i*TILE_S-1,(i+1)*TILE_S+1);
      if(solidsOf(all,i,j).left||all.some(q=>obstructs(q,s,c,b.s,b.c)||
        obstructs(q,b.s,b.c,b.approach.s,b.approach.c)))return false;
      tiles.set(key,true);
    }
    return Math.abs(p.groundAt(x,z))<.09&&p.wetAt(x,z)<-.45&&
      !place?.treesNear?.(x,z,.62).length&&!place?.atHouse?.(x,z,.42);
  }
  if(!clear(s,c))return false;
  for(let i=0;i<=7;i++)if(!clear(b.s,b.c+b.face*i))return false;
  return true;
}

// Guard both lifts, their cross guides and the short circumferential arc.
// The live hull and supply flights are observations only. A recording or
// camera has no authority to move a ship or clear a route.
function blocked(m,s,c,h,r){
  if(![s,c,h].every(Number.isFinite))return true;
  if(h>66+r||h< -r)return false;
  const reach=r+5;
  for(const stop of [m.from,m.to]){
    if(Math.abs(delta(s,stop.s))>reach)continue;
    if(Math.abs(c-stop.c)<r+7)return true;
    if(h>54-r&&c>stop.c-reach&&c<GUIDE26.c+reach)return true;
  }
  const mid=m.from.s+m.along/2;
  return h>54-r&&Math.abs(c-GUIDE26.c)<reach&&Math.abs(delta(s,mid))<m.distance/2+reach;
}
export function trafficBlocked26(v,m){
  const o=v.core.o,c=v.ctx26;
  if(o.craft>.5&&blocked(m,o.craftS,o.craftC,0,24))return true;
  const freight=c?.port17?.freight??c?.traffic15?.freight;
  for(const q of freight?.actors??[])if((q.visible||q.contact)&&blocked(m,q.s,q.c,q.h,15))return true;
  if(c?.traffic15?.enabled!==false)for(const q of c?.traffic15?.ships??[])
    if(blocked(m,q.s,q.c,q.h,34))return true;
  return false;
}

function pointView(o,m,p){
  // Hold the passenger's actual two coordinates in the cabin. A point on
  // the rotating Ring uses the local radius, not the floor's linear speed.
  const base=R-platform-WALK.eye,x=base*Math.sin(m.ds/R);
  const z=base*Math.cos(m.ds/R)-(p.h-platform),eye=Math.hypot(x,z);
  const arc=p.s+R*Math.atan2(x,z),s=arc-CIRCUIT*Math.floor(arc/CIRCUIT);
  const c=p.c+m.dc,theta=s/R,r=R-p.h-WALK.cm;
  const omega=p.ds/R,vs=r*omega,vc=p.dc,vh=p.dh;
  const feltS=2*(spin+omega)*vh-r*p.as/R,feltC=-p.ac,feltH=-r*(spin+omega)**2-p.ah;
  return {...o,s,c,theta,upTheta:theta,h:p.h,r,eyeX:eye*Math.sin(theta),eyeY:c,eyeZ:eye*Math.cos(theta),
    vs,vc,vh,speed:Math.hypot(vs,vc),feltS,feltC,feltH,centrifugal:spin*spin*r,
    corS:2*spin*vh,corC:0,corH:-2*spin*vs,g:Math.hypot(feltS,feltC,feltH)/9.80665,
    ground:1,use:0,windS:0,windC:0};
}

export class Line26{
  constructor(){
    this.trip=null;
    this.cars=Object.fromEntries(stops26.map((b,i)=>[b.id,i]));
  }
  get active(){return !!this.trip;}
  get destination(){return this.trip?.to.id??null;}
  get elapsed(){return this.trip?.elapsed??0;}
  canBoard(v){return !this.active&&!!ready(v);}
  start(v,id){
    const w=lineWords26();
    if(this.active||occupied(v))return result(false,w.occupied);
    const from=ready(v);
    if(!from)return result(false,w.ready);
    const m=journey26(from.id,id);
    if(!m)return result(false,w.invalid);
    const o=v.core.o,ds=delta(o.s,from.s),dc=o.c-from.c;
    if(trafficBlocked26(v,m)||!clearLanding26(v,from,ds,dc)||!clearLanding26(v,m.to,ds,dc))
      return result(false,w.hold);
    // Arrest the native stride at the same point. Moving the player to the
    // centre would shift the horizon just as the doors start to close.
    if(o.speed>0&&!v.core.put(o.s,o.c))return result(false,w.blocked);
    this.trip={...m,tick:0,elapsed:0,ds,dc,at:stepNumber(v),warp:v.warp||1,held:false,
      car:this.cars[from.id],empty:this.cars[id],landed:false};
    v.warp=1;
    resetHands(v);
    this.present(0);
    return result(true,w.line+' · '+w[id]+' · '+w.close);
  }
  controls(v,c){
    if(!this.active)return;
    Object.assign(c,zeros);v.wind=null;
  }
  present(t){
    const m=this.trip;
    this.pose=ride26(m,t);
    this.counter=ride26(m,t,true);
    if(m.held){
      for(const p of [this.pose,this.counter])p.ds=p.dc=p.dh=p.as=p.ac=p.ah=p.speed=0;
    }
  }
  hold(m){
    const notify=!m.held;
    m.held=true;
    this.present(m.elapsed);
    if(notify)return result(false,lineWords26().hold);
  }
  step(v,n){
    const m=this.trip;
    if(!m||!Number.isSafeInteger(n)||n<=0)return;
    const now=stepNumber(v);
    // Ignore duplicate callbacks, restored clocks and unobserved time.
    if(!Number.isSafeInteger(now)||now<=m.at)return;
    const next=Math.min(m.ticks,m.tick+Math.min(n,now-m.at));
    m.at=now;
    if(trafficBlocked26(v,m))return this.hold(m);
    if(next>=m.dockTick){
      const b=m.to;
      if(!m.landed){
        m.tick=m.dockTick;m.elapsed=m.dock;
        if(!clearLanding26(v,b,m.ds,m.dc))return this.hold(m);
        const o=v.core.o,s=b.s+m.ds,c=b.c+m.dc;
        v.land.invalidate18?.();
        v.land.round(s,c,Infinity);
        if(!v.core.put(s,c)){
          v.land.round(o.s,o.c,Infinity);
          return this.hold(m);
        }
        m.landed=true;
        resetHands(v);
      }
      if(next===m.ticks&&!clearLanding26(v,b,m.ds,m.dc))return this.hold(m);
    }
    m.tick=next;m.elapsed=next*DT;m.held=false;
    this.present(m.elapsed);
    if(next<m.ticks)return;
    const w=lineWords26();
    this.cars[m.from.id]=m.empty;
    this.cars[m.to.id]=m.car;
    this.stop(v);
    return result(true,w[m.to.id]+' · '+w.arrived);
  }
  view(v,o,f=1){
    const m=this.trip;
    if(!m)return o;
    const k=Number.isFinite(f)?Math.min(1,Math.max(0,f)):1;
    this.present(m.held?m.elapsed:Math.max(0,m.elapsed-DT*(1-k)));
    return pointView(o,m,this.pose);
  }
  status(v){
    const m=this.trip;
    if(!m)return null;
    const w=lineWords26(),p=this.pose;
    return {line:w.line+' · '+w[m.to.id]+' · '+(m.held?w.hold:w[p.stage]+' · '+clock26(p.remaining))+
      (v.warp>1?' · '+v.warp+'×':''),hint:m.held?w.blocked:w.rest};
  }
  // Called only on completed disembarkation or a full host reset. No instant
  // skip, retry teleport, scene change or flight core operation lives here.
  stop(v){
    if(this.trip&&v){
      v.warp=this.trip.warp;
      resetHands(v);
    }
    this.trip=this.pose=this.counter=null;
  }
}
export const line26=new Line26();
