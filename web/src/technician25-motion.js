// Deck-relative gait and electromagnetic carrier guidance. The host calls
// us once per accepted 20 ms parked-flight interval. No render clock. MIT.
import {PATCH25,LADDER25,DOCK25,STAND25,LENS25,clear25,distance25,route25} from './technician25-route.js';

export const DT25=.02;
export const clamp25=(v,a,b)=>Math.min(b,Math.max(a,v));
export const wrap25=a=>Math.atan2(Math.sin(a),Math.cos(a));
const finite=a=>Number.isFinite(a)?a:0;
const axis=a=>clamp25(finite(a),-1,1);
const length=v=>Math.hypot(v.x,v.y,v.z);
const diff=(a,b)=>({x:a.x-b.x,y:a.y-b.y,z:a.z-b.z});
const scale=(v,k)=>({x:k*v.x,y:k*v.y,z:k*v.z});
const sum=(a,b)=>({x:a.x+b.x,y:a.y+b.y,z:a.z+b.z});
const zero=()=>({x:0,y:0,z:0});
export function look25(eye,goal){
  const {x,y,z}=diff(goal,eye);
  return {yaw:Math.atan2(x,-z),pitch:Math.atan2(y,Math.hypot(x,z))};
}
export const atLadder25=s=>s.actor===2&&s.speed===0&&distance25(s.eye,LADDER25)<.6;
export const target25=s=>s.actor===1?LENS25:STAND25;
export const travel25=s=>s.mode==='guide'||s.mode==='home'||s.mode==='reserve';

export function start25(s,actor){
  const p=actor===2?LADDER25:DOCK25;
  const heading=actor===2?{yaw:Math.PI/2,pitch:0}:look25(p,PATCH25);
  s.actor=actor;
  s.eye={...p,...heading};
  s.v=zero();s.speed=0;
  s.lamp=actor===1||s.kit&&s.kitJ>0;
  steer25(s,'guide');
}
export function aboard25(s){
  const p={x:14.5,y:5.4,z:19.4};
  s.eye={...p,...look25(p,{x:-1,y:0,z:0})};
  s.actor=0;s.lamp=false;s.speed=0;s.v=zero();
  steer25(s,'aboard');
}
export function steer25(s,mode){
  s.mode=mode;s.path=null;s.aiming=false;s.blocked=false;
}

// Trapezoidal integration gives the current speed half a tick of weight.
// Each intermediate speed gets one full tick. Solve for the largest
// next speed whose subsequent steps can brake to rest at the waypoint.
function stoppingSpeed(d,a){
  const n=Math.max(1,Math.ceil((Math.sqrt(1+8*d/(a*DT25*DT25))-1)/2));
  return d/(n*DT25)+(n-1)*a*DT25/2;
}
function approach(v,w,a){
  const delta=diff(w,v),d=length(delta);
  return d<=a*DT25?w:sum(v,scale(delta,a*DT25/d));
}
function rotate(eye,goal){
  const look=look25(eye,goal),rate=DT25*2.5;
  eye.yaw=wrap25(eye.yaw+clamp25(wrap25(look.yaw-eye.yaw),-rate,rate));
  eye.pitch+=clamp25(look.pitch-eye.pitch,-rate,rate);
}

// Full sweep first. A manual impact may still slide along a safe axis.
// A guide never slides through the corner it was meant to go around.
function move(s,v){
  const q=sum(s.eye,scale(sum(s.v,v),DT25/2));
  if(clear25(s.eye,q))Object.assign(s.eye,q);
  else{
    s.blocked=true;
    const start={...s.eye};
    for(const key of ['x','z','y']){
      if(clear25(start,{...s.eye,[key]:q[key]}))s.eye[key]=q[key];
      else v[key]=0;
    }
  }
  s.v=v;s.speed=length(v);
}
function follow(s,a){
  const home=s.mode!=='guide',goal=home?(s.actor===1?DOCK25:LADDER25):target25(s);
  // Stop the previous manual or auto motion before planning from rest.
  if(!s.path){
    if(s.speed>0){move(s,approach(s.v,zero(),a));return null;}
    s.path=route25(s.eye,goal);
    if(!s.path.length){s.blocked=true;s.path=null;return null;}
  }
  const p=s.path[0],d=distance25(p,s.eye);
  const remaining=d-s.speed*DT25/2;
  if(remaining<=1e-10){
    if(!clear25(s.eye,p)){s.blocked=true;s.path=null;return null;}
    Object.assign(s.eye,p);s.v=zero();s.speed=0;
    s.path.shift();
    if(!s.path.length){
      if(home){aboard25(s);return null;}
      steer25(s,'hold');s.aiming=true;
      return PATCH25;
    }
  }else{
    const speed=Math.min(s.actor===1?3.2:2.35,s.speed+a*DT25,stoppingSpeed(remaining,a));
    move(s,scale(diff(p,s.eye),speed/d));
  }
  if(s.blocked){s.path=null;return null;}
  return !home&&distance25(s.eye,goal)<3?PATCH25:s.path[0];
}

export function motion25(s,input,viewYaw){
  const drone=s.actor===1,a=drone?4:3.4;
  const f=axis(input.forward),r=axis(input.right),u=drone?axis(input.up??input.vertical):0;
  const dx=finite(input.snap)+finite(input.heading)+axis(input.turn)*DT25*2.2;
  const dy=finite(input.lookPitch)+axis(input.tilt??input.pitch)*DT25*1.6;
  const looking=!!(dx||dy),moving=!!(f||r||u);
  s.blocked=false;
  if(s.mode!=='reserve'){
    if(input.brake)steer25(s,'hold');
    else if(moving)steer25(s,'manual');
  }
  if(looking){
    s.aiming=false;
    s.eye.yaw=wrap25(s.eye.yaw+dx);
    s.eye.pitch=clamp25(s.eye.pitch+dy,-1.53,1.53);
  }
  let look=null;
  if(travel25(s))look=follow(s,a);
  else{
    const yaw=viewYaw??s.eye.yaw,sy=Math.sin(yaw),cy=Math.cos(yaw);
    const fast=input.run||input.fast,v=drone?(fast?3.2:1.65):(fast?3:1.4);
    const requested=scale({x:sy*f+cy*r,y:u,z:-cy*f+sy*r},v/Math.max(1,Math.hypot(f,r,u)));
    move(s,approach(s.v,input.brake?zero():requested,a));
    if(!moving&&!s.speed&&s.mode==='manual')s.mode='hold';
  }
  if(!s.actor||looking)return;
  if(s.aiming)look=PATCH25;
  if(look)rotate(s.eye,look);
}
