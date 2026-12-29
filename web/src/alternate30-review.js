// A passive local film and a separate reference clock. The only audible
// actor is Pass24 on the selected trajectory. A reference overlay never
// opens a second audio field. No method has a link to live controls.
import * as T from 'three';
import {District24} from './district24.js';
import {createRiviera24} from './riviera24-plan.js';
import {frame24} from './district24-horizon.js';
import {angleMount30,viewAxes30} from './alternate30-render.js';
import {inSeat} from './xr-seat.js';
import {DT} from './core.js';

const {abs,max,min}=Math;
const validTime=(t,d)=>Number.isFinite(t)&&t>=-1e-6&&t<=d+1e-6;
const cameras=['photo','pool','home','gateway','chase','cockpit'];
const detached=k=>k==='gateway'||k==='chase'||k==='cockpit';
function reference30(q,track,full){
 const start=full?q.shot*DT-full.first*DT-track.duration:0;
 if(!full||start<-.00001||start+track.duration>full.duration+.00001){
   return {id:q.source,duration:track.duration,touch:null,
     read:t=>validTime(t,track.duration)?track.read(t):null}
 }
 const duration=full.duration-start;
 return {id:q.source,duration,touch:full.touch===null?null:full.touch-start,
   read:t=>validTime(t,duration)?full.read(t+start):null}
}
function airborne(o,d,then){
 if(!o&&d.view!=='gateway')return null;
 const mount=angleMount30(d.view,d.frame,o,d.yaw,d.pitch,d.hd);
 if(mount&&then&&d.hd){
   // XR drawing offsets this eye again using the actual pose. Sound
   // tracks the centre of the headset at the selected aircraft mount.
   const x=d.room.ctx.xr;
   if(x?.pose?.transform&&x.origin){
     const pos=inSeat(x.pose.transform,x.origin);
     const n=mount.dir.clone().cross(mount.up).normalize();
     const base=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(n,mount.up,mount.dir.clone().negate()));
     const ear=mount.eye.clone().add(new T.Vector3(...pos.pos).applyQuaternion(base));
     const right=new T.Vector3(1,0,0).applyQuaternion(new T.Quaternion(...pos.quat)).applyQuaternion(base);
     mount.eyes={ear:d.frame.ring(ear),right:d.frame.vector(right)}
   }
 }
 return mount
}
export class Comparison30{
 constructor(room,pilot,track,full){
   this.room=room;this.pilot=pilot;
   this.original=reference30(room.m.alternate30,track,full);
   this.view='photo';this.mode='pilot';this.frame=frame24(room.m.site);
   this.yaw=this.pitch=0;this.covered=!!this.original.read(room.mark);
   this.pose=pilot.read(room.mark);
   this.last=null;this.mount=null;
   room.duration=max(pilot.tail,this.original.duration);
   room.base=0;
   this.select('pilot')
 }
 get hd(){return !!this.room.ctx.xr?.active}
 get stay(){return this.view==='photo'}
 select(mode){
   if(!['pilot','original','both'].includes(mode))return false;
   const r=this.room,track=mode==='original'?this.original:this.pilot;
   this.mode=mode;
   if(track!==r.track){
     r.quiet();r.past.stop();
     r.track=track;this.last=null;
     const ear=this.frame.ring(r.area.view);
     r.hasTrack=!!(track.duration>0&&r.past.play({mode:'original',location:this.frame.location,ear,favorite:track}))
   }
   return true
 }
 angle(view){
   if(!cameras.includes(view))return false;
   const r=this.room,site=r.m.site,loc=view==='home'?'homestead':view==='pool'?'riviera':site;
   const carrier=detached(view)&&view!=='gateway';
   const pose=r.track.read(this.last?.at??r.mark);
   if(carrier&&!pose)return false;
   let spot=null;
   if(loc!==site||view==='pool'||view==='home'){
     const alt=new District24(r.home.area.world,()=>null);
     alt.s=structuredClone(r.m.rows.at(-1).s);
     if(!alt.goto(view==='home'?'window':'pool',true))return false;
     spot={...alt.p}
   }
   if(this.view==='photo')this.photoPos={...r.pos};
   if(spot)r.pos=spot;
   else if(this.photoPos)r.pos={...this.photoPos};
   this.view=view;
   this.yaw=this.pitch=0;this.frame=frame24(loc);this.mount=null;
   this.last=null;r.quiet();
   return true
 }
 turn(dt,cmd){
   if(!detached(this.view))return false;
   this.yaw+=dt*1.8*(cmd.turn||0)+(cmd.snap||0);
   this.pitch=max(-1.45,min(1.45,this.pitch+dt*1.5*(cmd.look||0)+(cmd.tilt||0)));
   return true
 }
 render(v,dt,row){
   const r=this.room,{area,adapter,home,m}=r,then=!!v.then,t=v.at;
   const state=then?row.s:this.stay?r.present:r.home.area.s;
   area.s={...state,location:this.frame.location,p:{...r.pos}};
   if(this.view==='pool')area.s.hotel={...createRiviera24('roof'),lights:state.hotel.lights};
   if(then)area.s.historyPrint29=this.frame.location===m.site?r.art||null:null;
   const clock=t<=r.mark?row.clock:this.pilot.sky(t);
   if(t>r.mark&&then)area.s.time+=min(t,this.pilot.duration)-r.mark;
   adapter.record29=then?{clock,ships:row.ships,wall:area.s.historyPrint29}:null;
   adapter.lastAdvance=dt;
   adapter.lens29=this.stay?m.lens:null;
   const ref=this.original.read(t),pilot=this.pilot.read(t);
   this.covered=!!ref;
   const chosen=this.pose=this.mode==='original'?ref:pilot;
   if(detached(this.view)){
     const mount=airborne(chosen,this,then);
     if(mount)this.mount=mount
   }
   adapter.mount30=this.mount;
   adapter.airframe30=then?(this.mode==='original'?{profiles:m.profile30?[m.profile30]:[]}:m.alternate30):null;
   const {ear,right,frame}=adapter.observer();
   const at=this.mount?.eyes??(this.mount&&viewAxes30(this.mount,this.frame));
   if(r.hasTrack){
     const delta=this.last?t-this.last.at:0;
     const seek=!this.last||this.last.then!==then||delta<0||abs(delta)>max(.31,dt*5)||
       (delta>0&&!v.playing&&t<r.duration);
     if(seek&&then)r.past.begin(t,false);
     const hold=!then||seek||!delta||v.suspended;
     const span=max(0,t-r.past.at);
     r.past.frame(hold?0:span,{ear:at?.ear??frame.ring(ear),right:at?.right??frame.vector(right),
       inside:this.mount?!!this.mount.cockpit:area.sheltered,paused:hold})
   }
   // Only the data available at this tick draws an aircraft. At the cut
   // give the observer an acoustic tail without freezing a flying plane.
   const visible=then?chosen:r.presentCraft;
   adapter.pass=visible?{playing:true,pose:visible,at:then?clock.t:r.ctx.core.s.t}:r.silent;
   adapter.trace30=then&&this.mode==='both'?ref:null;
   this.last={at:t,then};
   home.audio?.update(area,dt,{ear,right,paused:v.suspended||!dt||!!this.mount});
   return adapter
 }
}
