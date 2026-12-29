// Aircraft-local view basis. The world renderer converts this basis once and
// applies the headset's two tracked eyes. The worker sees the same midpoint.
import {inSeat} from './xr-seat.js';
import {tracked} from './xr-pilot08.js';
import {walkView11} from './xr-walk-render11.js';

const identity={eye:[0,0,0],fwd:[0,0,-1],lean:[0,1,0]};
const valid=v=>v?.length===3&&v.every(Number.isFinite);
const add=(a,b,k=1)=>a.map((x,i)=>x+k*b[i]);
const rotate=(root,v)=>root.front.map((x,i)=>root.right[i]*v[0]+root.lean[i]*v[1]-x*v[2]);

// Use the existing walker's positional restraint and projection validation.
// A missing eye is a lost frame, never a substitute simulated view.
export function trackedService25(xr){
  const o=xr?.origin,h=xr?.pose;
  if(!xr?.active||xr.exiting||!o||!tracked(h?.transform)||h.emulatedPosition||
     xr.session?.visibilityState&&xr.session.visibilityState!=='visible'||
     ![o.x,o.y,o.z,o.c,o.s].every(Number.isFinite)||Math.abs(Math.hypot(o.c,o.s)-1)>.02||
     !h.views?.length)return null;
  const local=inSeat(h.transform,o),v=walkView11(xr,identity);
  if(v.eyes?.length!==h.views.length||!valid(v.eye)||!valid(v.fwd)||!valid(local.pos))return null;
  return {center:v.eye,raw:local.pos,direction:v.fwd,overlay:add(v.eye,local.pos,-1)};
}

function basis(p){
  const {sin,cos}=Math,a=p.yaw,b=p.pitch;
  const front=[sin(a)*cos(b),sin(b),-cos(a)*cos(b)];
  return {eye:[p.x,p.y,p.z],front,fwd:front,right:[cos(a),0,sin(a)],lean:[-sin(a)*sin(b),cos(b),cos(a)*sin(b)]};
}

// The observer follows from outboard and above the carrier. It never has
// authority to operate a tool, even if the carrier is perfectly aligned.
function chase(p){
  const dx=1.15,dy=.72,dz=2.3;
  return {x:p.x+dx,y:p.y+dy,z:p.z+dz,yaw:Math.atan2(-dx,dz),pitch:Math.atan2(-dy,Math.hypot(dx,dz))};
}
export function servicePose25(tech,camera,head){
  const observer=tech.actor===1&&camera==='external';
  const root=basis(observer?chase(tech.eye):tech.eye);
  if(head&&tech.actor===1&&camera==='drone'){
    // Undo only the optical midpoint translation which walkView11 will add
    // in the world. Preserve eye separation and the measured head rotation.
    root.eye=add(root.eye,rotate(root,head.center),-1);
  }
  return root;
}

export function serviceSight25(tech,camera,immersive,head){
  if(!tech.actor)return null;
  if(camera==='external')return {};
  if(!immersive)return null;
  if(!head||tech.actor===2&&Math.hypot(...head.raw)>.25)return {};
  const root=servicePose25(tech,camera,head);
  const [x,y,z]=add(root.eye,rotate(root,head.center));
  const [fx,fy,fz]=rotate(root,head.direction);
  return {x,y,z,yaw:Math.atan2(fx,-fz),pitch:Math.atan2(fy,Math.hypot(fx,fz))};
}
