// Route cues are observation only. The native walker still has to reach
// each door, station and the aircraft's own USE.board volume. MIT.
import {inspectPage26} from './equipment26.js';
import {point26,words26} from './journey26-words.js';
import {pathFix26,atPad26} from './path26.js';
import {STOPS26,stopAt26} from './line26-plan.js';
import {WHERE,USE} from './walk-core.js';
import {delta} from './districts.js';
const {atan2,hypot,sin,cos,abs,PI}=Math;
const degrees=q=>atan2(sin(q),cos(q))*180/PI;
export const order26=['homestead','riviera','gateway'];
export const destinations26=id=>{
  const i=order26.indexOf(id);
  return i<0?[]:[order26[(i+1)%3],order26[(i+2)%3]]
};
const homePath=[
  [7.214,-31.223,'front'],[5.983,-27.092,'exit'],[3.787,-19.539,'porch'],
  [1.6,-10.5,'street'],[-54.63,-10.5,'west']
];
const hotelPath=[[-1.4,5.92,'lift'],[-1.4,-20.74,'hotel']];
export function direction26(area,inward,head=0){
  if(area.focus!=='walk'||area.inLift||area.sleeping||!area.home&&area.s.hotel.level!=='lobby')return;
  const p=area.p,w=words26(),points=area.home?homePath:hotelPath;
  if(area.home&&(p.y>1.7||p.z< -34.5||p.x>14||p.z>5))return;
  // Aim beyond the nearest projection, keeping the long lead-in straight.
  const j=inward?-1:1;
  let nearest=Infinity,target;
  for(let i=inward?points.length-1:0;points[i+j];i+=j){
    const [a,b]=points[i],[x,z,k]=points[i+j],dx=x-a,dz=z-b;
    const f=Math.min(1,Math.max(0,((p.x-a)*dx+(p.z-b)*dz)/(dx*dx+dz*dz)));
    const distance=hypot(a+dx*f-p.x,b+dz*f-p.z);
    if(distance>=nearest)continue;
    nearest=distance;
    target=hypot(x-p.x,z-p.z)<.84&&points[i+2*j]||[x,z,k];
  }
  if(!target)return;
  const dx=target[0]-p.x,dz=target[1]-p.z,d=hypot(dx,dz);
  if(inward&&d<1)return;
  return point26(w[target[2]],degrees(atan2(dx,-dz)-p.yaw-head),d)
}
export function inspect26(ctx,o,w){
  if(!atPad26(o)||hypot(o.s-o.craftS,o.c-o.craftC)>13)return '';
  return inspectPage26(ctx,o,ctx.journey26?.page||0)
}
export function route26(v,id,outbound,yaw=0){
  const o=v.core.o;
  if(!id||o.where!==WHERE.floor||o.climbing||o.wading||o.h>1||o.aboard||!o.open)return;
  const b=STOPS26[id],w=words26();
  if(!b||hypot(delta(o.s,b.s),o.c-b.c)>158)return;
  const here=stopAt26(o),deck=id==='gateway';
  const fix=pathFix26(id,o,outbound);
  const bearing=degrees(fix.heading-v.look.heading-yaw);
  let label=outbound?w.line:deck?atPad26(o)?w.inspect:w.hold:id==='riviera'?w.hotel:w.house;
  if(!outbound&&here)label=w.out;
  if(outbound&&fix.remaining<6)label=w.steps;
  const board=o.use===USE.board;
  if(!outbound&&deck&&atPad26(o)&&fix.remaining<28)label=w.ladder;
  if(!outbound&&deck&&board)label=w.aboard;
  return {label,bearing,range:fix.remaining,action:board?w.aboard:'',
    line:point26(label,bearing,fix.remaining),
    inspect:deck?inspect26(v.ctx26,o,w):''}
}
