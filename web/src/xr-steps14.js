// Local movement in the rotating frame. The controller supplies direction,
// never an absolute destination. The native walker samples every step. MIT.
import * as T from 'three';
import {RF,wrapPi,spinward,viewAxes,ringFrame,siteDirToRing} from './walk-math.js';
import {dot} from './frames.js';
import {WHERE} from './walk-core.js';
import {recoveryCell14} from './xr-earth14-cell.js';

const round=2*Math.PI*RF;
const norm=s=>((s%round)+round)%round;
const valid=h=>Number.isFinite(h)&&h>-10&&h<500;
export function move14(v,visit,gait,ds,dc,commit=false){
  const wc=v.core,o=wc?.o,yaw=v.look?.heading;
  const len=Math.hypot(ds,dc);
  if(!v.on||!o?.open||o.where!==WHERE.floor||!o.ground||o.climbing||o.aboard||
     o.speed>.10||v.down||v.readingOn||visit?.trip||!v.land?.plan||
     ![ds,dc,yaw,len].every(Number.isFinite)||len<.5||len>4.000001)return null;
  // A destination must be supported by the same loaded tiles as the walk.
  // The nearest 3x3 are loaded on walk entry and before every live step.
  const h=wc.m._oc_step_target14?.(ds,dc,yaw,+!!commit);
  if(!valid(h))return null;
  if(!commit)return {s:norm(o.s+ds),c:o.c+dc,h};
  wc.read();
  v.prev={...o};v.cur={...o};v.debt=0;v.lean=null;
  gait?.reset();v.world?.jump?.();
  return {s:o.s,c:o.c,h:o.h};
}

export function ringSite14(ctx,e){
  if(!e?.terminal||e.phase!==5||!e.clear||e.region!==1||!ctx.core?.ringAir?.open||
     !e.local?.every(Number.isFinite)||!e.forward?.every(Number.isFinite))return null;
  const [x,c,z]=e.local;
  if(Math.abs(RF-Math.hypot(x,z)-1.2)>.1||Math.abs(c)>500)return null;
  const th=Math.atan2(x,z),dir=siteDirToRing(ringFrame(ctx.core.s),e.forward);
  return {s:norm(th*RF),c,angle:Math.atan2(dir[1],dot(dir,spinward(th)))};
}

export function besideCell14(v,site){
  const {s,c,angle}=site;
  if(!v.land?.plan||!Number.isFinite(angle))return null;
  v.land.round(s,c,Infinity);
  // Keep the landing point. Prefer the opening, then try both sides.
  for(const side of [0,1,-1,2,-2,3,-3,4]){
    const heading=wrapPi(angle+side*Math.PI/4);
    const h=v.core.m._oc_step_out14?.(heading);
    if(!valid(h))continue;
    v.core.read();
    return {s,c,h,heading};
  }
  return null;
}

export function placeCell14(v,cell){
  const site=v.rescue14,theta=site.s/RF;
  const {right,up,fwd}=viewAxes(theta,site.heading,0);
  const model=recoveryCell14(cell);
  model.group.position.set((RF-site.h)*Math.sin(theta),site.c,(RF-site.h)*Math.cos(theta));
  model.group.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(
      new T.Vector3(...right),new T.Vector3(...up),new T.Vector3(...fwd).negate()));
  v.stage.scene.add(model.group);
  return model;
}
