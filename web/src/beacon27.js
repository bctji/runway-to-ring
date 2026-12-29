// Observation only. The pilot owns the flight. No inputs, time source,
// commands or scene cuts are accepted by the observer. MIT.
import {DT} from './core.js';
import {dot,sub,scale,cross,unit,length} from './frames.js';
import {inSeat,pointing} from './xr-seat.js';
import {Motion} from './craft-motion.js';
import {sampleCraft26} from './fx-now.js';
import {pose27,track27} from './beacon27-geometry.js';
import {BeaconSound27} from './beacon27-sound.js';
import {BeaconView27} from './beacon27-view.js';
export {pose27,track27} from './beacon27-geometry.js';

const {min,max,abs,hypot,atan2,round}=Math;
const norm=v=>hypot(v[0],v[1],v[2]);
const pitchOf=([x,y,z])=>atan2(y,hypot(x,z));
const finite=Number.isFinite;
const vec=a=>a?.length===3&&finite(a[0])&&finite(a[1])&&finite(a[2]);
const quiet=()=>({hits:[],voices:[],next:null,delay:null,routed:false,pending:false,tailSeconds:0});

function headPitch(ctx){
  const x=ctx.xr;
  if(x?.active&&x.origin&&x.pose?.transform)return pitchOf(pointing(inSeat(x.pose.transform,x.origin).quat));
  return ctx.home24?.area?.view?.pitch||0;
}

// Collect exactly three seconds of physical jet strikes. Plumes attach to
// the live body. Wash which was shed stays on its moving patch of ground.
function wash27(){
  const rows=new Array(151);
  return {
    take(p,g){
      const hits=g?.zone===2&&p.inAir&&p.height<=63?
        g.jets.filter(j=>j.on&&j.wash>=22&&j.gap<=65&&norm(j.point)<=180):[];
      p.wash17=hits;
      if(hits.length){this.last=p.t;rows[round(p.t/DT)%rows.length]=p}
    },
    read(t){
      const p=rows[round(t/DT)%rows.length];
      return p&&abs(p.t-t)<1e-6?p:null;
    }
  };
}

export class Beacon27 {
  constructor(ctx){
    this.ctx=ctx;
    this.reset();this.step();
  }
  reset(){
    this.hide();
    this.audio?.dispose();
    this.core=this.ctx.core;
    this.audio=new BeaconSound27(this.ctx);
    this.motion=new Motion();
    this.sound=quiet();this.shocks=[];this.wash=wash27();
    this.pose=this.track=this.nearest=this.nearestSonic=this.last=this.body=null;
    this.samples=[];this.pending=0;this.at=null;
  }
  // Called after each accepted native tick. During the long cruise even at
  // 64× there is no need to generate one aircraft skeleton per tick.
  step(){
    if(!this.ctx)return;
    const core=this.ctx.core,t=core.s.t;
    if(this.core!==core||t<this.at)this.reset();
    if(t===this.at)return;
    this.at=t;
    if(core.s.ringRange>20000){
      this.pose=this.body=null;
      if(this.audio.field)this.audio.append(null,t);
      return;
    }
    const p=this.pose=pose27(core);
    if(!p){this.body=null;this.audio.append(null,t);return}
    const floor=p.height>=-1&&p.height<400&&abs(p.at[1])<495?
      {kind:'deck',height:p.height,speed:hypot(core.deck.along,core.deck.across)}:null;
    const up=[dot(p.fwd,p.vertical),dot(p.up,p.vertical),dot(p.right,p.vertical)];
    const c=core.craft?core:{...core,craft:{...p,brake:0,steer:0}};
    const b=this.body=sampleCraft26(c,this.motion,floor,up,p.nozzle*Math.PI/180);
    p.gear=b.gear;p.jet=b.jet;
    if(b.legs?.length===3)p.gear=b.legs.reduce((total,leg)=>total+leg.pos/3,0);
    this.wash.take(p,core.ground17);
    this.audio.append(p,t);
    // Cover one whole accelerated render or recovery batch. Very long
    // disconnected batches carry no known listener trajectory.
    this.samples[this.pending++%720]=p;
  }
  frame(dt,observation={}){
    if(!this.ctx)return this;
    const {frame,ear,heading=0,pitch=headPitch(this.ctx)}=observation;
    const right=observation.right??{x:Math.cos(heading),y:0,z:Math.sin(heading)};
    return this.observe(dt,{...observation,frame,ear,heading,pitch},
      frame&&ear?frame.ring(ear):null,frame?.vector(right),false);
  }
  // The walk and train already supply a physical Ring-frame head pose.
  // Heading still reads clockwise from spinward at the passenger.
  walk(dt,view,{inside=false,paused=false}={}){
    if(!this.ctx)return this;
    const eye=view?.eye;
    if(!vec(eye)||!vec(view.fwd)||!vec(view.lean))return this.observe(0,{},null,null,true);
    const Y=unit([-eye[0],0,-eye[2]]),Z=[Y[2],0,-Y[0]];
    const frame={ring:q=>q,local:v=>[v[1],dot(v,Y),dot(v,Z)]};
    const look=frame.local(view.fwd),heading=atan2(look[0],-look[2]);
    const right=unit(cross(view.fwd,view.lean));
    return this.observe(dt,{ear:eye,heading,pitch:pitchOf(look),frame,inside,paused},eye,right,true);
  }
  observe(dt,o,ear,right,walking){
    this.step();
    if(!vec(ear)||!vec(right)||norm(right)<1e-6||!finite(dt)||dt<0){
      this.quiet();this.track=null;
      return this;
    }
    const at=this.at,last=this.last,span=last?at-last.at:0;
    const delta=span>0?sub(ear,last.ear):null;
    const steady=delta&&length(delta)<=130*span;
    if(steady)o.velocity=scale(delta,1/span);
    const p=this.pose??=pose27(this.core);
    this.track=track27(p,o);
    // A five-tick frame must not skip the nearest point. Interpolate only
    // the short listener motion between measured poses, never a teleport.
    let best=this.nearest?.range??Infinity,closest=null,positionAtBest;
    let fast=this.nearestSonic?.range??Infinity,sonic=null,positionAtSonic;
    for(const sample of this.samples){
      const position=steady&&sample.t>=last.at?
        ear.map((x,i)=>x-delta[i]*(at-sample.t)/span):ear;
      const distance=length(sub(sample.at,position));
      if(distance<best){best=distance;closest=sample;positionAtBest=position}
      if(sample.mach>=1&&distance<fast){fast=distance;sonic=sample;positionAtSonic=position}
    }
    if(closest){
      const obs={...o,frame:{ring:()=>positionAtBest,local:o.frame.local}};
      this.nearest=track27(closest,obs);
    }
    // A second, lower and slower circuit can have the smallest geometric
    // range. Do not replace the observed pressure pass with that crossing.
    if(sonic){
      const q=closest===sonic?this.nearest:
        track27(sonic,{...o,frame:{ring:()=>positionAtSonic,local:o.frame.local}});
      if(q?.visible)this.nearestSonic={...q,mach:sonic.mach};
    }
    this.samples.length=this.pending=0;
    this.last={at,ear};
    this.sound=this.audio.listen({at,ear,right:unit(right),walking,inside:!!o.inside,paused:!!o.paused});
    for(const h of this.sound.hits)if(h.kind==='nose'||h.kind==='tail'){
      this.shocks.push({...h,at,inside:!!o.inside,routed:this.sound.routed});
      if(this.shocks.length>16)this.shocks.shift();
    }
    return this;
  }
  draw(view,eye){
    if(!this.ctx)return false;
    this.visual??=new BeaconView27(this.ctx);
    return this.visual.district(this,view,eye);
  }
  drawWalk(ctx,v,view){
    if(!this.ctx||ctx!==this.ctx)return false;
    this.visual??=new BeaconView27(this.ctx);
    return this.visual.walk(this,v,view);
  }
  beforeWalk(renderer,camera,viewport){
    this.visual?.beforeWalk(renderer,camera,viewport);
  }
  // A disconnected listener has no continuous world line. Keep earlier
  // emissions for sounds still travelling, but never infer that the ear
  // crossed a wave while another scene or a replay owned the mixer.
  quiet(){
    if(!this.ctx)return;
    this.audio.silence();
    this.audio.at=this.at;
    if(this.audio.field)this.audio.field.last=null;
    this.audio.frame=this.sound=quiet();
    this.last=null;
    this.samples.length=this.pending=0;
  }
  hide(){this.visual?.hide()}
  dispose(){
    this.visual?.dispose();this.audio.dispose();
    this.ctx=this.visual=this.core=this.body=this.pose=this.track=this.wash=null;
    this.samples.length=this.pending=0;this.sound=quiet();
  }
}
