// Web 16 | All positions here are metres in the rotating Cartesian frame.
// The attachment belongs to the rig. A controller ray can select a socket,
// but moving the controller never accelerates the suit. MIT.
import {RING} from './core.js';
import {add,sub,scale,dot,length,unit} from './frames.js';
import {pointing} from './xr-seat.js';
import {RF,ROUND,DECK_S} from './ring-land.js';
import {standing} from './ring-deck-plan.js';
export const post16=(s,c,h)=>[(RF-h)*Math.sin(s/RF),c,(RF-h)*Math.cos(s/RF)];
export const ARC16=2500+ROUND/2;
const pin=(name,s,c,h=1,mode)=>({name,s,c,h,mode,p:post16(s,c,h)});
export const routes16=[
  pin('Launch terrace',2500,130),
  pin('Across · Scenic',ARC16,130,1,'scenic'),
  pin('Canal bank',ARC16-40,130-Math.sqrt(38400)),pin('Gateway',2543,45),
  pin('Ship ladder',2643,-5),
  pin('Across · Economy',ARC16,130,1,'economy'),pin('Far terrace',ARC16,130)
];
export const far16=o=>Math.cos((o.s-2500)/RF)<0;
export function destination16(index,o,w){
  const d=routes16[index];
  if(d.mode && far16(o.active?o:w))return pin(d.name,2500,130,1,d.mode);
  if(index===4&&w?.craft>.5){
    const a=w.craftTurn;return pin(d.name,w.craftS+24*Math.cos(a)+5*Math.sin(a),w.craftC+24*Math.sin(a)-5*Math.cos(a));
  }
  return d;
}
export function deckBody16(o){
  if(!o?.active)return null;
  const a=o.s/RF,b=Math.cos(a),k=Math.sin(a);
  return {sectorS:RF*Math.atan2(Math.sin(a-DECK_S/RF),Math.cos(a-DECK_S/RF)),
    c:o.c,height:o.h,along:b*o.v[0]-k*o.v[2],across:o.v[1],vertical:-k*o.v[0]-b*o.v[2]};
}
// Cable eyes are seated on actual slats at the tops of the blast screens.
// Their tops extend beyond the static box, and the load path is checked.
const fittings=standing(),posts=fittings.filter(q=>q.what==='fence');
export const sockets16=posts.filter((q,i)=>i%4===3).map((q,i)=>{
 const s=(q.s0+q.s1)/2+DECK_S,c=(q.c0+q.c1)/2;
 return {...pin('Hook '+(i+1),s,c,q.h1+.54),foot:q.h1};
});
// Each lighting gantry has a load socket below its head, on the strip side.
// A pilot approaching from the pad can attach without shooting through steel.
for(const q of fittings.filter(q=>q.what==='mast'&&q.h1>24)){
 const s=(q.s0+q.s1)/2+DECK_S,c=(q.c0+q.c1)/2;
 const socket=pin('Gantry '+(sockets16.length-35),s,c-Math.sign(c)*1.8,q.h0-.75);
 sockets16.push({...socket,foot:q.h0+.04});
}
export function aim16(o,ray,world){
  if(!ray?.quat||!ray.pos||!ray.pos.every(Number.isFinite)||!ray.quat.every(Number.isFinite))return null;
  const map=([x,y,z])=>add(add(scale(o.right,x),scale(o.up,y)),scale(o.fwd,-z));
  const p=add(o.eye,map(ray.pos)),dir=unit(map(pointing(ray.quat)));
  let best=null;
  for(const a of sockets16){
    const delta=sub(a.p,p),d=length(delta);
    if(d<.4||d>40)continue;
    const cos=dot(dir,delta)/d;
    if(cos<.995||best&&cos<=best.cos)continue;
    best={...a,cos,start:p,range:length(sub(a.p,o.harness))};
  }
  if(best)best.blocked=best.range>35||!!world?.cellSweep(p,best.p,.04)||!!world?.cellSweep(o.harness,best.p,.045);
  return best;
}
export function closest16(o,b,world){
  if(!world)return null;
  let chosen=null;
  function sweep(p,q,r){
    const end=b.hit?-.02+.02*b.hitFraction:0;
    const hit=world.cellSweep(p,q,r,-.02,end);
    if(hit&&(!chosen||hit.fraction<chosen.fraction))chosen=hit;
  }
  // Terrain, cabin geometry, whole walls and overhead gantries also have
  // native checks. The Web spatial index knows the city, trees and traffic.
  const low=Math.min(o.h,b.h)<320;
  if(low){
    sweep(o.p,b.p,.34);sweep(o.eye,b.eye,.19);
    sweep(add(o.p,scale(o.fwd,-.27)),add(b.p,scale(b.fwd,-.27)),.235);
    sweep(add(o.p,scale(o.up,-.75)),add(b.p,scale(b.up,-.75)),.21);
  }else if(Math.min(o.h,b.h)<850){
    chosen=world.trafficSweep?.(o.p,b.p,.72,-.02,0)??null;
  }
  return chosen;
}
export function lineBlocked16(o,b,world){
  if(!world||!o.anchor||!b.anchor)return false;
  // Test the full span, then the section swept as the harness moves.
  if(world.cellSweep(b.harness,b.anchor,.045))return true;
  const n=Math.min(80,Math.ceil(b.line/.48));
  for(let j=0;j<n;j++){
    const k=j/n;
    if(world.trafficSweep?.(add(o.harness,scale(sub(o.anchor,o.harness),k)),
      add(b.harness,scale(sub(b.anchor,b.harness),k)),.26,-.02,0))return true;
  }
  return false;
}
export function avoid16(o,world,core,plan=null,epoch=0){
  const speed=length(o.v);
  if(!world||o.grounded||speed<.4||o.fuel<=0)return null;
  // The open interior still contains hardware. Even a high-speed coast
  // approaching the hub needs a braking forecast. The actual contact
  // pass remains in C++ with independent, time-resolved suit probes.
  if(o.h>850){
    const step=Math.min(.2,9/speed),dt=Math.min(13,.23+speed/Math.max(4,o.maxAccel*.65));
    // A powered crossing bends away from the hub. Use the planned
    // thrust path only while the controller owns the jets and tracks
    // that path. Keep the current error and its damped velocity in the
    // forecast. Hand flight and degraded packs get a ballistic check.
    const elapsed=plan?epoch-plan.t:0;
    const ref=plan&&elapsed>=0&&elapsed<plan.duration&&o.charge>0&&!o.limited?plan.path(plan,elapsed):null;
    const dp=ref&&sub(o.p,ref.p),dv=ref&&sub(o.v,ref.v);
    const following=ref&&length(dp)<1&&length(dv)<1;
    const w=RING.spin,wx=w*o.p[2],wz=-w*o.p[0];
    for(let i=1;i<=Math.ceil(dt/step);i++){
      const t=Math.min(dt,i*step),x=o.p[0]+(o.v[0]+wx)*t,z=o.p[2]+(o.v[2]+wz)*t;
      if(following&&elapsed+t<=plan.duration){
        const p=plan.path(plan,elapsed+t).p;
        const decay=Math.exp(-1.5*t);
        for(let k=0;k<3;k++)p[k]+=decay*(dp[k]+(dv[k]+1.5*dp[k])*t);
        if(core.solid(...p,.92))return {seconds:t,id:'Structure'};
        continue;
      }
      const cos=Math.cos(w*t),sin=Math.sin(w*t);
      if(core.solid(x*cos-z*sin,o.p[1]+o.v[1]*t,z*cos+x*sin,.92))return {seconds:t,id:'Structure'};
    }
    return null;
  }
  const seconds=Math.min(4.5,.24+speed/Math.max(3,Math.min(10,o.maxAccel-9.8)));
  const n=Math.max(1,Math.ceil(seconds/.25)),dt=seconds/n;
  let p=o.p;
  for(let i=0;i<n;i++){
    const t=dt*(i+1),u=(i+.5)*dt;
    const q=add(o.p,scale(o.v,t));
    const hit=o.h>320?world.trafficSweep?.(p,q,.91,i*dt,t):world.cellSweep(p,q,.91,i*dt,t);
    if(hit||core.solid(...q,.85))return {seconds:u,id:hit?.object||'Structure'};
    p=q;
  }
  return null;
}
