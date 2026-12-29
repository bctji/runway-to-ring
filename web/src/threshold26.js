// Same foot, different basis. Avoid rounding the doorway to an atlas pin.
// Neither site is at the seam, but all arc differences are wrapped. MIT.
import {RING} from './core.js';
import {sites24} from './site24-plan.js';
import {bounds24,court24Ground,court24Blocked} from './court24-plan.js';
import {WALK} from './walk-core.js';
import {tileOf,solidsOf,TILE_S} from './walk-land.js';
import {dryFloor26} from './transit-plan.js';
const {min,max,cos,sin,atan2,hypot,abs}=Math,R=RING.floor;
const angle=q=>atan2(sin(q),cos(q));
export function toFloor26(id,p){
  const a=sites24[id],t=atan2(-p.z,R-p.y);
  const f=cos(p.pitch)*cos(p.yaw),u=sin(p.pitch),c=cos(p.pitch)*sin(p.yaw);
  const forward=cos(t)*f+sin(t)*u,up=cos(t)*u-sin(t)*f;
  return {s:a.s+R*t,c:a.c+p.x,heading:atan2(c,forward),pitch:atan2(up,hypot(c,forward))};
}
export function toLocal26(id,o,look){
  const a=sites24[id],t=angle((o.s-a.s)/R),x=o.c-a.c;
  let z=-R*sin(t),y=id==='homestead'?court24Ground(x,z):0;
  z=-(R-y)*Math.tan(t);
  const f=cos(look.pitch)*cos(look.heading),u=sin(look.pitch),c=cos(look.pitch)*sin(look.heading);
  const forward=cos(t)*f-sin(t)*u,up=cos(t)*u+sin(t)*f;
  return {x,y,z,yaw:atan2(c,forward),pitch:atan2(up,hypot(c,forward))};
}
export function margin26(p){
  const b=bounds24;
  return min(p.x-b.left,b.right-p.x,p.z-b.back,b.front-p.z)
}
// Fade the 1.63 / 1.66 m room eye into the 1.70 m floor eye along
// the last few steps. A rotating floor also falls away from its tangent.
export function approach26(a){
  if(!a||a.pc||a.rc||a.inLift||a.sleeping||!a.home&&a.s.hotel.level!=='lobby')return 0;
  const q=a.home?margin26(a.p):a.p.z+21.1;
  const t=max(0,min(1,(4.65-q)/4));
  return t*t*(3-2*t);
}
export function rimEye26(a,look){
  const u=approach26(a);
  if(!u)return look;
  const theta=atan2(-a.p.z,R-a.p.y);
  const r=R-WALK.eye;
  return {...look,y:look.y+(R-r*cos(theta)-look.y)*u,z:look.z+(-r*sin(theta)-look.z)*u}
}
export function leaving26(a,cmd){
  const input={forward:cmd.forward||0,right:cmd.right||0};
  if(!approach26(a)||!(input.forward||input.right))return false;
  const {x,z,yaw}=a.p,b=bounds24;
  const dx=sin(yaw)*input.forward+cos(yaw)*input.right,dz=-cos(yaw)*input.forward+sin(yaw)*input.right;
  if(!a.home)return z<=-20.65&&dz<-.001;
  return x<=b.left+.45&&dx<-.001||x>=b.right-.45&&dx>.001||
         z<=b.back+.45&&dz<-.001||z>=b.front-.45&&dz>.001;
}
export function arrival26(o,look){
  for(const id of ['homestead','riviera']){
    const a=sites24[id];
    if(abs(o.c-a.c)>57||abs(o.s-a.s)>55)continue;
    const p=toLocal26(id,o,look);
    if(id==='homestead'){
      if(margin26(p)<.60||court24Blocked(p.x,p.z))continue;
    }else if(p.z< -20.56||p.z> -15.45||p.x< -9.35||p.x>7.43)continue;
    return {id,p};
  }
  return null;
}
export function place26(v,p){
  const {core,land}=v;
  if(!land?.plan||!Number.isFinite(p.s+p.c+p.heading+p.pitch)||!dryFloor26(land.plan,p.s,p.c))return false;
  const [i,j]=tileOf(p.s,p.c);
  if(land.plan.solids&&solidsOf(land.plan.solids(i*TILE_S-1,(i+1)*TILE_S+1),i,j).left)return false;
  const {s,c}=core.o;
  land.round(p.s,p.c,Infinity);
  if(!core.put(p.s,p.c)){land.round(s,c,Infinity);return false}
  core.controls({fwd:0,right:0,heading:p.heading,pitch:p.pitch,run:false,jump:false,use:false});
  Object.assign(v.look,{heading:p.heading,pitch:p.pitch});
  v.pressed?.clear();
  Object.assign(v,{prev:{...core.o},cur:{...core.o},debt:0,warp:1,down:null,wind:null,
    lean:null,usePulse:false,useHeld:false,jumpTap:false,throwAt:0,hudNext:0,readingOn:false});
  v.world?.jump?.();
  return true;
}
