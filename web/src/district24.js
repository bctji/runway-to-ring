// Homestead and Riviera share the station clock and one visitor. The
// locomotion frame is local to a stop, X right / Y up / -Z along the arc.
import {rimEye26} from './threshold26.js';
import {home24 as lot,court24Anchors as anchors,court24Ground,court24Surface,court24Sweep,court24Blocked} from './court24-plan.js';
import {createHouse24,actHouse24,nearHouse24,stepHouse24,walkHouse24,validFeet24,restoreHouse24,smoothFloor24} from './house24-walk.js';
import {grove24} from './district24-wood.js';
import {sweepHouse24} from './house24-air.js';
import {stations24} from './house24-plan.js';
import {desktop24 as desk} from './house24-computer.js';
import {createModel24,stepModel24,restoreModel24,commandModel24} from './model24.js';
import {createDesktop24,stepDesktop24,restoreDesktop24,commandDesktop24} from './desktop24.js';
import {vacantLift26,actRiviera24,stepRiviera24,walkRiviera24,createRiviera24,restoreRiviera24,validRiviera24,
  nearRiviera24,stationsRiviera24 as hotel,eyeRiviera24,swimRiviera24} from './riviera24-plan.js';
const {sin,cos,hypot,PI,atan2,max,min,abs}=Math;
const wrap=t=>atan2(sin(t),cos(t)),angle=-lot.yaw,c=cos(angle),s=sin(angle);
const axis=v=>Number.isFinite(v)?max(-1,min(1,v)):0;
const gap=(a,q)=>hypot(a.x-q[0],a.z-q[2]);
const at=(dest,yaw=0,pitch=0)=>({x:dest[0],y:dest[1],z:dest[2],yaw,pitch});
export const local24=p=>({x:(p.x-lot.x)*c+(p.z-lot.z)*s,z:-(p.x-lot.x)*s+(p.z-lot.z)*c,
  y:p.y,yaw:wrap((p.yaw||0)-angle),pitch:p.pitch||0});
export const site24=p=>({x:lot.x+p.x*c-p.z*s,z:lot.z+p.x*s+p.z*c,
  y:p.y,yaw:wrap((p.yaw||0)+angle),pitch:p.pitch||0});
export function sweep24(x,y,z,u,v,w,r){
 const a=local24({x,y,z}),b=local24({x:u,y:v,z:w});
 const court=court24Sweep(x,y,z,u,v,w,r),house=sweepHouse24(a.x,a.y,a.z,b.x,b.y,b.z,r);
 const first=!court||house&&house.t<court.t?house:court;
 const tree=grove24().sweep(x,y,z,u,v,w,r);
 return !first||tree&&tree.t<first.t?tree:first
}
export function world24(rho){
 return {ground:court24Ground,surface:court24Surface,sweep:sweep24,lawn:anchors.lawn,rho}
}
const storeKey='runway-to-ring.home.v24';
const safeView=p=>p&&[p.x,p.y,p.z,p.yaw,p.pitch].every(Number.isFinite)&&abs(p.yaw)<2*PI&&abs(p.pitch)<1.56;
export function restoreVisit24(value){
 try{
   const row=typeof value==='string'?JSON.parse(value):value;
   if(row.version!==24||!Number.isFinite(row.time)||row.time<0||row.time>1e9||
      !['homestead','riviera'].includes(row.location)||typeof row.water!=='boolean'||!safeView(row.p))return null;
   const house=restoreHouse24(row.house),model=restoreModel24(row.model),
     desktop=restoreDesktop24(row.desktop),hotel=restoreRiviera24(row.hotel);
   if(!house||!model||!desktop||!hotel)return null;
   const {x,y,z,yaw,pitch}=row.p,p={x,y,z,yaw,pitch};
   if(row.location==='riviera'?!validRiviera24(p,hotel):(!validFeet24(local24(p),house)||court24Blocked(x,z)))return null;
   return {version:24,time:row.time,location:row.location,water:row.water,p,house,model,desktop,hotel}
 }catch{return null}
}
function move(state,dx,dz){
 const p=state.p;
 const q=site24(walkHouse24(local24(p),dx*c+dz*s,-dx*s+dz*c,state.house));
 if(court24Blocked(q.x,q.z))return;
 p.x=q.x;p.z=q.z;p.y=q.y===0?court24Ground(q.x,q.z):q.y;
}
export function makeVisit24(world){
 const p=at(anchors.eye,-.094,.19);p.y=court24Ground(p.x,p.z);
 return {version:24,time:0,water:true,location:'homestead',p,house:createHouse24(),
    model:createModel24('bench',world),desktop:createDesktop24(),hotel:createRiviera24('roof')}
}
export class District24 {
 constructor(world=world24(),storage=()=>globalThis.localStorage){
   this.world=world;this.storage=storage;this.s=makeVisit24(world);
   this.focus='walk';this.speed=0;this.message='';this.lastSave=-5;
 }
 get home(){return this.s.location==='homestead'}
 get p(){return this.s.p}
 get swimming(){return this.home?0:swimRiviera24(this.p,this.s.hotel)}
 get pc(){return this.focus==='pc'}
 get rc(){return this.focus==='rc'}
 get sleeping(){return !this.home&&!!this.s.hotel.asleep}
 get inLift(){const h=this.s.hotel;return !this.home&&h.target!==h.level}
 get sheltered(){
   if(this.home){
     const a=local24(this.p);return a.z>=-10.24&&a.z<1.28&&a.x>=-8.5&&a.x<=8.5&&a.y>=.035
   }
   return this.s.hotel.level!=='roof'||this.inLift
 }
 get view(){
   const p=this.p;
   if(this.pc)return site24(desk.seat);
   if(!this.home)return rimEye26(this,{...p,y:eyeRiviera24(p,this.s.hotel,1.63)});
   const q=local24(p);
   return rimEye26(this,{...p,y:smoothFloor24(q)+1.66})
 }
 read(){
   try{
     this.disk=this.storage().getItem(storeKey);
     if(this.disk===null)return false;
     const s=restoreVisit24(this.disk);
     if(!s){this.bad=true;return false}
     this.s=s;this.hasSaved=true;return true
   }catch{this.bad=true;return false}
 }
 save(){
   if(this.bad)return false;
   try{
     const d=this.storage();
     if(d.getItem(storeKey)!==this.disk){this.bad=true;return false}
     const value=JSON.stringify(this.s);
     if(!restoreVisit24(value))return false;
     d.setItem(storeKey,value);this.disk=value;this.hasSaved=true;this.lastSave=this.s.time;return true
   }catch{return false}
 }
 arrive26({id,p}){
   if(this.inLift||this.sleeping)return false;
   if(id==='homestead'){
     if(court24Blocked(p.x,p.z)||!validFeet24(local24(p),this.s.house))return false;
   }else{
     if(id!=='riviera')return false;
     const h=this.s.hotel,landing=h.level==='lobby'?h:{...createRiviera24('lobby'),lights:h.lights};
     if(!validRiviera24(p,landing))return false;
     this.s.hotel=landing;
   }
   Object.assign(this.s,{p:{...p},location:id});
   this.focus='walk';this.speed=0;
   return true
 }
 goto(id,fresh26=false){
   const state=this.s;
   if(!id||id==='resume')return false;
   if((this.inLift||this.sleeping)&&!((id==='foyer'||id==='pool')&&fresh26))return false;
   const room=['roof','pool','suite','lobby','bed','lift','lounger','hotelLounge'].includes(id);
   let p;
   if(room){
     const floor=id==='lobby'?'lobby':['suite','bed','hotelLounge'].includes(id)?'suite':'roof';
     const lights=state.hotel.lights;
     state.hotel=createRiviera24(floor);state.hotel.lights=lights;
     p={...hotel[id==='hotelLounge'?'lounge':id]}
   }else if(id==='court'||id==='street')p=makeVisit24(this.world).p;
   else if(id==='field')p=at(anchors.pilot,-PI/2,-.085);
   else if(id==='stop')p=at(anchors.transit,PI/2,0);
   else if(Object.hasOwn(stations24,id))p=site24(stations24[id]);
   if(!p)return false;
   if(!room){
     if(!validFeet24(local24(p),state.house)||court24Blocked(p.x,p.z))return false;
     if(p.y===0)p.y=court24Ground(p.x,p.z)
   }
   if(!room&&this.home===false||room&&this.home){
     if(state.model.mode==='air'&&!state.model.auto)commandModel24(state.model,'auto',this.world)
   }
   state.location=room?'riviera':'homestead';state.p=p;
   this.speed=0;this.focus='walk';return true
 }
 actions(){
   if(this.pc)return ['desktop'];
   const a=this.s;
   if(!this.home)return nearRiviera24(this.p,a.hotel);
   if(this.rc)return ['auto','land','release'];
   const options=nearHouse24(local24(this.p),a.house);
   if(gap(this.p,anchors.charge)<4.3)options.push('rc');
   if(gap(this.p,anchors.sprinkler)<3.2)options.push('water');
   if(gap(this.p,anchors.transit)<5.2)options.push('transit');
   return options;
 }
 command(id){
   const a=this.s;
   if(this.pc){
     if(id==='leaveDesk'){this.focus='walk';return true}
     if(id==='power'){a.house.pc=false;this.focus='walk';return true}
     if(!commandDesktop24(a.desktop,id)&&id==='back')this.focus='walk';
     return true;
   }
   if(id==='water'){a.water=!a.water;return true}
   if(id==='release'){
     if(this.rc&&a.model.mode==='air'&&!a.model.auto&&a.model.charge>0)commandModel24(a.model,'auto',this.world);
     this.focus='walk';return true
   }
   if(!this.home)return actRiviera24(a.hotel,id,this.p);
   if(id==='rc'){this.focus='rc';return true}
   if(['launch','demo','auto','land','manual','cut','retrieve','reset'].includes(id)){
     if(!commandModel24(a.model,id,this.world))return false;
     if(['launch','manual'].includes(id))this.focus='rc';
     if(['demo','retrieve','reset'].includes(id))this.focus='walk';
     return true
   }
   const p=local24(this.p);
   if(id==='pc'&&nearHouse24(p,a.house).includes('pc')){
     a.house.pc=true;this.focus='pc';return true
   }
   return actHouse24(a.house,id,p);
 }
 away26(n){
   // No input, no duplicate walker. The pilot may still see a running
   // lawn sprinkler or a flying model when they look back from the line.
   const a=this.s;
   if(a.model.mode==='air'&&!a.model.auto)commandModel24(a.model,'auto',this.world);
   for(let i=0;i<n;i++){
     a.time+=.02;
     stepModel24(a.model,.02,{},this.world);
     stepHouse24(a.house,.02,null);
     vacantLift26(a.hotel,.02)
   }
 }
 step(dt,cmd={}){
   if(!(dt>0&&dt<=.120001))return;
   const a=this.s,p=this.p,wasX=p.x,wasZ=p.z;
   a.time+=dt;
   if(this.pc)stepDesktop24(a.desktop,dt,cmd);
   if(!this.pc&&!this.sleeping&&!this.inLift){
     p.yaw=wrap(p.yaw+axis(cmd.turn)*dt*1.8+(cmd.snap||0));
     p.pitch=Math.min(1.5,Math.max(-1.5,p.pitch+axis(cmd.look)*dt*1.5+(cmd.tilt||0)));
     if(!this.rc){
       const f=axis(cmd.forward),r=axis(cmd.right),amount=(cmd.run?4:1.85)*dt/max(1,hypot(f,r));
       const dx=amount*(sin(p.yaw)*f+cos(p.yaw)*r),dz=amount*(-cos(p.yaw)*f+sin(p.yaw)*r);
       if(this.home){if(dx)move(a,dx,0);if(dz)move(a,0,dz)}
       else Object.assign(p,walkRiviera24(p,dx,dz,a.hotel))
     }
   }
   this.speed=hypot(p.x-wasX,p.z-wasZ)/dt;
   stepModel24(a.model,dt,this.rc?cmd:{},this.world);
   if(this.rc&&a.model.mode==='hit')this.focus='walk';
   stepHouse24(a.house,dt,this.home?local24(p):null);
   if(!this.home)stepRiviera24(a.hotel,dt,p);
   else vacantLift26(a.hotel,dt)
 }
}
