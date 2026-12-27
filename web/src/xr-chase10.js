// Stabilized base for the live XR view. Head tracking and projection are
// applied separately, on top of this mount. Positions are site-space metres.
// No absolute eye position is filtered. At orbital speed even one stale frame
// could put the eye a hundred metres behind its intended place. MIT.
import {add, sub, scale, dot, cross, length, unit, heightOf} from './frames.js';
import {RING} from './core.js';

const BACK=47, LIFT=12, FOCUS=2;
const clamp=(x,lo,hi)=>Math.min(hi,Math.max(lo,x));
const ease=x=>{const t=clamp(x,0,1);return t*t*(3-2*t);};
const reject=(v,n)=>sub(v,scale(n,dot(v,n)));
const about=(v,n,a)=>{
  const c=Math.cos(a);
  return add(add(scale(v,c),scale(cross(n,v),Math.sin(a))),scale(n,dot(n,v)*(1-c)));
};
const tangent=n=>unit(reject(Math.abs(n[1])<.85?[0,1,0]:[1,0,0],n));
const mix=(a,b,t)=>add(scale(a,1-t),scale(b,t));

// A point in the wheel's nonspinning cylinder. The deck normal is
// undefined on the axis, so Earth owns the horizon through the hub.
function cylinder(s,P){
  const center=[s.ringE,s.ringN,s.ringU],axis=[s.ringAxE,s.ringAxN,s.ringAxU];
  if(!(length(axis)>.99))return null;
  const delta=sub(P,center),c=dot(delta,axis);
  if(!(Math.abs(c)<9000))return null;
  const radius=reject(delta,axis),r=length(radius);
  if(!(r>650&&r<13000))return null;
  const weight=ease((r-650)/1850)*ease((9000-Math.abs(c))/6300)*ease((13000-r)/6500);
  return {center,axis,c,h:RING.floor-r,up:scale(radius,-1/r),weight};
}

function localUp(earth,ring,last){
  if(!ring)return earth;
  const {up,weight}=ring;
  if(weight>=1)return up;
  const d=clamp(dot(earth,up),-1,1);
  if(d>.99995)return unit(mix(earth,up,weight));
  // On opposite sides of the sky the normalized average can vanish.
  // Use the previous tangent, or a fixed meridian on a fresh approach.
  if(d<-.99){
    const old=last&&reject(last,earth);
    const mid=old&&length(old)>.01?unit(old):tangent(earth);
    const m=weight*2;
    return unit(m<1?mix(earth,mid,m):mix(mid,up,m-1));
  }
  return about(earth,unit(cross(earth,up)),Math.acos(d)*weight);
}

// Guide the boom back inside the wall before it reaches the terraces.
// Trade lost reach for lift, never a sideways flip at an axial approach.
function wall(eye,P,f,previous,dt){
  if(!f)return eye;
  const apply=ease((596-Math.abs(f.c))/96)*ease((445-f.h)/85)*ease((f.h+104)/100);
  if(!apply)return eye;
  const start=eye,side=dot(sub(eye,f.center),f.axis);
  const limit=Math.max(464,Math.abs(f.c));
  const shift=clamp(side,-limit,limit)-side;
  eye=add(eye,scale(f.axis,shift));
  if(shift){
    const delta=sub(eye,P),across=length(reject(delta,f.up));
    const rise=Math.sqrt(Math.max(0,30*30-across*across));
    eye=add(eye,scale(f.up,Math.max(0,rise-dot(delta,f.up))));
  }
  const at=sub(eye,f.center);
  const h=RING.floor-length(reject(at,f.axis));
  // The three 8 m steps start 434 m out. Start climbing a little sooner
  // than each edge so the eye clears them even with head displacement.
  const c=Math.abs(dot(at,f.axis));
  const low=4+8*(ease((c-417)/17)+ease((c-429)/17)+ease((c-441)/17));
  // A ceiling below the rotating yokes, released progressively as the
  // ship itself climbs clear of the band. No cut at the wall plane.
  const high=Math.max(296,f.h+1)+32*ease((f.h-295)/45);
  let bounded=add(eye,scale(f.up,clamp(h,low,high)-h));
  if(f.h>245 && Math.abs(f.c)>385){
    // At the top corner both lift and axial travel can run out. Leave
    // shoulder room along the wheel. Keep the same shoulder through a
    // direct axial heading until the other two axes can carry the eye.
    const spin=cross(f.up,f.axis),v=sub(bounded,P);
    const need=Math.sqrt(Math.max(0,26**2-dot(v,f.up)**2-dot(v,f.axis)**2));
    const want=dot(v,spin),was=previous?dot(previous,spin):want;
    let along=clamp(want,was-48*dt,was+48*dt);
    const side=Math.sign(Math.abs(was)>.02?was:want)||1;
    if(need>0 && side*along<need)along=side*need;
    bounded=add(bounded,scale(spin,along-want));
  }
  return mix(start,bounded,apply);
}

function terrain(ctx,P,eye,earth){
  const d=sub(eye,P);
  let lift=0;
  // Sample the boom, not just its end. A ridge can hide the aircraft
  // even when the mount itself clears the ground.
  for(const f of [.25,.5,.75,1]){
    const at=add(P,scale(d,f)),g=ctx.groundUnder?.(at)??0;
    if(Number.isFinite(g))lift=Math.max(lift,(g+4*f-heightOf(at))/f);
  }
  return add(eye,scale(earth,lift));
}

export class XRChase10{
  constructor(){this.reset();}
  reset(){
    this.up=this.ahead=this.last=null;
    this.yaw=0;this.steep=false;this.arm=0;this.rise=0;this.avoid=0;
  }

  orient(axes,up,s,dt){
    const nose=axes.fwd;
    if(!this.up){
      this.up=up;
      const q=reject(nose,up);
      this.ahead=length(q)>.20?unit(q):tangent(up);
      this.steep=length(q)<.34;
      return;
    }
    // Parallel transport the horizontal bearing as the horizon curves.
    const turn=cross(this.up,up),n=length(turn);
    if(n>1e-11||dot(this.up,up)<0){
      const axis=n>1e-11?scale(turn,1/n):this.ahead;
      const tilt=Math.min(.30*dt,Math.atan2(n,dot(this.up,up))*(-Math.expm1(-14*dt)));
      this.up=unit(about(this.up,axis,tilt));
      this.ahead=unit(reject(about(this.ahead,axis,tilt),this.up));
    }
    const q=reject(nose,this.up),flat=length(q),x=dot(q,this.ahead);
    const y=dot(q,cross(this.ahead,this.up));
    if(flat<.34)this.steep=true;
    if(flat>.52 && (x>0 || (!s.ringPitch&&dot(axes.down,this.up)<-.25)))this.steep=false;
    // Hold the bearing while flying over the top. The projected nose
    // reverses at the vertical twice without an actual heading change.
    const locked=(this.steep||s.ringPitch)&&x<0;
    let error=Math.atan2(y,x);
    if(Math.abs(error)>Math.PI-.08 && Math.abs(this.yaw)>.02)
      error=Math.sign(this.yaw)*Math.abs(error);
    const goal=locked?0:ease((flat-.24)/.38)*clamp(error*3.6,-.60,.60);
    this.yaw+=(goal-this.yaw)*(-Math.expm1(-8*dt));
    this.ahead=unit(about(this.ahead,this.up,-dt*this.yaw));
  }

  pose(ctx,axes,P,up,dt){
    const step=Number.isFinite(dt)?clamp(dt,0,.1):0;
    if(!step&&this.last)return this.place(P);
    const s=ctx.s||ctx.core.s,ring=cylinder(s,P);
    this.orient(axes,localUp(up,ring,this.up),s,step);
    const base=this.up,back=scale(this.ahead,-1);
    const want=add(P,add(scale(back,BACK),scale(base,LIFT)));
    const low=!ring&&heightOf(P)<12000;
    const extra=low?Math.max(0,dot(sub(terrain(ctx,P,want,up),want),up)):0;
    this.rise=Math.max(extra,this.rise*Math.exp(-step*2.5));
    const focus=scale(base,FOCUS),target=add(P,focus);
    const test=(eye)=>{
      eye=wall(eye,P,ring,this.last?.offset,step);
      const raw=sub(eye,P),r=length(raw);
      if(!ctx.cityGuard?.camera)return {raw,r};
      // Reuse the read-only segment test for the DFW and Ring buildings.
      const hit=ctx.cityGuard.camera(ctx.core,{eye,target,up:base},P);
      return {raw,r:Math.min(r,length(sub(hit.eye,P)))};
    };
    const raised=a=>{
      const eye=add(P,add(scale(back,BACK*(1-a)),scale(base,LIFT+30*a)));
      return test(low?terrain(ctx,P,eye,up):eye);
    };
    let trial=test(add(want,scale(up,this.rise)));
    // A shortened arm at a wall is already clear. Only react to cast
    // occlusion here, or the two corrections would fight each other.
    const obscured=trial.r<length(trial.raw)-1e-5;
    if((obscured&&trial.r<41) || this.avoid>0){
      // Start lifting while the normal ray still has room to retract.
      // If occlusion moves faster, favor a clear view over the slew limit.
      const goal=obscured?ease((41-trial.r)/20):0;
      this.avoid+=clamp(goal-this.avoid,-step*.48,step*.92);
      if(this.avoid>0)trial=raised(this.avoid);
      if(trial.r<24){
        let best=this.avoid;
        for(const a of [.35,.70,1]){
          const other=raised(a);
          if(other.r>trial.r){trial=other;best=a;}
          if(trial.r>=27)break;
        }
        this.avoid=best;
      }
    }
    // Retract immediately for a solid, extend smoothly when it clears.
    // When all rays start inside a solid (e.g. after impact), pulling the
    // camera to zero would leave it inside the ship. Stay above it instead.
    if(trial.r<1){this.avoid=1;trial=raised(1);trial.r=length(trial.raw);}
    this.arm=this.last?Math.min(trial.r,this.arm+step*13):trial.r;
    let offset=scale(unit(trial.raw),this.arm);
    if(low && this.arm<length(trial.raw)-1e-5)offset=sub(terrain(ctx,P,add(P,offset),up),P);
    const aim=scale(focus,Math.min(1,this.arm/30));
    const forward=unit(sub(aim,offset));
    // Even if a wall forces a view straight down, keep the last horizontal
    // right axis. Never inherit aircraft bank or an upside-down cabin.
    const side=cross(this.ahead,base);
    const projected=reject(side,forward),level=cross(forward,base);
    const support=length(projected)>1e-8?unit(projected):tangent(forward);
    const right=unit(mix(support,level,ease((length(level)-.08)/.58)));
    const vertical=unit(cross(right,forward));
    this.last={offset,aim,vertical};
    return this.place(P);
  }

  place(P){
    const {offset,aim,vertical}=this.last;
    return {eye:add(P,offset),target:add(P,aim),up:vertical.slice()};
  }
}
