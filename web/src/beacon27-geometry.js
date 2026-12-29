// One physical observation in the turning Ring. Site and Ring coordinates
// are metres. Transform the difference in doubles before sending it to GL.
import {RING} from './core.js';
import {dot,sub,length,unit,scale,bodyAxes} from './frames.js';
import {ringFrame,siteDirToRing,wrapPi} from './walk-math.js';
import {C_OPEN,TOP_M,arcTo} from './sound-ring.js';
import {EDGE,HALF} from './ring-sun.js';
import {OBSTACLES} from './city-plan.js';
import {walkSolids26} from './line26-plan.js';

const {PI,abs,min,max,sin,cos,hypot,atan2}=Math;
const R=RING.floor,deg=180/PI;
export const RANGE27=12500; // district depth pass ends at 15.4 km
const finite=Number.isFinite;
const vec=a=>a?.length===3&&finite(a[0])&&finite(a[1])&&finite(a[2]);

// deck.cpp overOf() accounts for the hub and the actual spin at this
// radius. vrel instead describes a frame turning with the orbit.
// The speed through wind is for Mach, the turning-frame velocity for sound.
export function pose27(core){
  const s=core?.s;
  if(!s||!(core.ringAir?.open>.5)||!finite(s.t))return null;
  const F=ringFrame(s),P=[s.siteE,s.siteN,s.siteU],q=[s.qw,s.qx,s.qy,s.qz];
  if(!vec(P)||!vec(F.centre)||!vec(F.x)||!vec(F.y)||!q.every(finite)||
     abs(length(F.x)-1)>1e-5||abs(length(F.y)-1)>1e-5||
     abs(dot(F.x,F.y))>1e-5||abs(hypot(...q)-1)>1e-5)return null;
  const transform=v=>siteDirToRing(F,v);
  const at=transform(sub(P,F.centre)),body=bodyAxes(q);
  const [x,y,z]=at,r=hypot(x,z),height=R-r;
  const a=core.ringAir,d=core.deck,c=core.craft;
  if(!d||![d.along,d.across,d.vertical].every(finite))return null;
  const velocity=r>1e-6?[(d.along*z-d.vertical*x)/r,d.across,(-d.along*x-d.vertical*z)/r]:[d.along,d.across,-d.vertical];
  const inAir=!!(a.inside>.5&&a.sigma>0&&height>=0&&height<TOP_M&&abs(y)<=HALF&&
    finite(a.airspeed)&&a.airspeed>=0);
  const speed=inAir?a.airspeed:length(velocity);
  const sound=inAir?C_OPEN:null;
  const throttle=s.crashed||s.prop===0?0:s.throttle;
  return {at,t:s.t,fwd:transform(body.fwd),up:scale(transform(body.down),-1),right:transform(body.right),
    velocity,height,vertical:r>0?[-x/r,0,-z/r]:[0,0,-1],crashed:!!s.crashed,
    inAir,speed,sound,mach:inAir?speed/sound:null,density:inAir?a.sigma:0,
    qbar:inAir?a.qbar:0,pressure:inAir?a.pressure:0,nozzlePressure:a.nozzlePressure||0,
    onDeck:!!d?.onDeck,nozzle:d?.nozzle||0,gear:s.gear,throttle,
    pushX:c?.pushX||0,pushY:c?.pushY||0,pushZ:c?.pushZ||0,turnX:c?.turnX||0,
    turnY:c?.turnY||0,turnZ:c?.turnZ||0};
}

function airPoint(p){
  const h=R-hypot(p[0],p[2]);
  return h>=0&&h<TOP_M&&abs(p[1])<=HALF?{s:R*atan2(p[0],p[2]),c:p[1],h}:null;
}
export function acousticRange27(a,b){
  const source=airPoint(a),ear=airPoint(b);
  return ear&&source?hypot(arcTo(ear.s,source.s),source.c-ear.c,source.h-ear.h):null;
}

// Intersect the finite eye-to-aircraft segment with an annular sleeve.
// The radial quadratic has a minimum inside or at an end, and maxima at
// the ends of the clipped interval. A ray above the rim can pass outside.
function sleeve(a,v,y0,y1,inner,outer){
  let lo=0,hi=1;
  if(abs(v[1])<1e-10){
    if(a[1]<y0||a[1]>y1)return false;
  }else{
    const p=(y0-a[1])/v[1],q=(y1-a[1])/v[1];
    lo=max(lo,min(p,q));hi=min(hi,max(p,q));
    if(lo>hi)return false;
  }
  const r2=t=>(a[0]+v[0]*t)**2+(a[2]+v[2]*t)**2;
  const vv=v[0]*v[0]+v[2]*v[2];
  const t=vv?max(lo,min(hi,-(a[0]*v[0]+a[2]*v[2])/vv)):lo;
  return r2(t)<=outer*outer&&max(r2(lo),r2(hi))>=inner*inner;
}

// Station boxes use the tangent at their own centre. Build these frames
// once. Avoid airspace.sweep here, which can page in trees and change a
// flight prediction's internal state merely by moving the observer's head.
function box(kind,angle,c,l,w,r0,r1,turn=0){
  const x=sin(angle),z=cos(angle),p=cos(turn),q=sin(turn);
  return {kind,v:[z*p,q,-x*p],u:[-z*q,p,x*q],r:[x,0,z],
    centre:[x*(r0+r1)/2,c,z*(r0+r1)/2],sizes:[l/2,w/2,(r1-r0)/2]};
}
const structure=[];
for(let i=0;i<RING.spokes;i++){
  const angle=2*PI*i/RING.spokes,{yoke:y,spoke:s,radiators:d}=RING;
  structure.push(box('spoke',angle,0,s,s,RING.collar.r,y.r0),
    box('yoke',angle,0,2*y.half,RING.width,y.r0,y.r1),
    box('radiator',angle+PI/RING.spokes,(d.y0+d.y1)/2,d.thick,d.y1-d.y0,d.r0,d.r1));
}
const lots=OBSTACLES.map(b=>box('building',b.s/R,b.c,b.l,b.w,R-b.h,R-(b.bottom??-4),b.angle));
for(const b of walkSolids26)lots.push(box('station',b.s/R,b.c,b.l,b.w,R-b.h1,R-b.h0));
function intersects(ear,ray,b){
  const a=sub(ear,b.centre);
  let lo=0,hi=1;
  for(let i=0;i<3;i++){
    const axis=i===0?b.v:i===1?b.u:b.r;
    const p=dot(a,axis),v=dot(ray,axis),h=b.sizes[i];
    if(abs(v)<1e-10){
      if(abs(p)>h)return false;
    }else{
      const t=-p/v,half=h/abs(v);
      lo=max(lo,t-half);hi=min(hi,t+half);
      if(lo>hi)return false;
    }
  }
  // A gallery, a suite and the pool all contain an observer *within*
  // the building envelope. Their real walls and windows depth-test in
  // the near pass. Never treat the occupied interior as an opaque box.
  return lo>0;
}

export function blocked27(ear,at){
  const v=sub(at,ear);
  if(sleeve(ear,v,-HALF,HALF,R,RING.hull))return 'floor';
  if(sleeve(ear,v,EDGE,HALF,RING.rim,RING.hull)||
     sleeve(ear,v,-HALF,-EDGE,RING.rim,RING.hull))return 'rim';
  const {collar,port,hub,mast}=RING;
  if(sleeve(ear,v,-port,port,0,hub)||sleeve(ear,v,-collar.half,collar.half,0,collar.r)||
     sleeve(ear,v,port,port+mast.length,0,mast.r)||
     sleeve(ear,v,port,port+mast.foot,0,mast.footR))return 'hub';
  for(const b of structure)if(intersects(ear,v,b))return b.kind;
  for(const b of lots)if(intersects(ear,v,b))return b.kind;
  return '';
}

// The district frame has +X across the band, +Y up and -Z spinward.
// Bearing is clockwise from spinward. Turn and tilt are relative to the
// observer's head, in degrees. "Visible" is line of sight, not gaze.
export function track27(pose,{ear,frame,heading=0,pitch=0,velocity=[0,0,0]}={}){
  if(!pose||!frame||!ear||!finite(heading)||!finite(pitch))return null;
  const at=pose.at,head=frame.ring(ear);
  if(!vec(at)||!vec(head))return null;
  const ray=sub(at,head),local=frame.local(ray),[x,y,z]=local;
  const range=length(ray),horizontal=hypot(x,z);
  const yaw=horizontal<1e-6?heading:atan2(x,-z),elevation=atan2(y,horizontal)*deg;
  const reason=range>RANGE27?'far':blocked27(head,at);
  const path=pose.inAir?acousticRange27(at,head):null;
  return {at,local,t:pose.t,range,bearing:(yaw*deg+360)%360,elevation,pitch:pitch*deg,
    turn:wrapPi(yaw-heading)*deg,tilt:elevation-pitch*deg,visible:!reason,reason,
    blocked:!!reason&&reason!=='far',delay:path==null||!pose.sound?null:path/pose.sound,
    closing:vec(pose.velocity)?dot(sub(velocity,pose.velocity),unit(ray)):null};
}
