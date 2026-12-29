// Historical aircraft rendering. The ordinary Homecoming renderer owns
// Zero-One's materials, articulated skin, engine light and vapor. Present
// values are reconstructed only from the flight being watched.
import {BeaconView27} from './beacon27-view.js';
import {track27} from './beacon27-geometry.js';
import {Motion} from './craft-motion.js';
import {sampleCraft26} from './fx-now.js';
import {sub,dot} from './frames.js';
import {DT,RING} from './core.js';

const {PI,abs,hypot,min,max}=Math;
const ctrls=['pushX','pushY','pushZ','turnX','turnY','turnZ','nozzlePressure','alpha','qbar','pressure','density','throttle','nozzle','speed','gear'];
const vel=(p,k)=>Number.isFinite(p[k])?p[k]:0;
const array=(n,x=0)=>Array(n).fill(x);
const vec=(v,n)=>Array.isArray(v)&&v.length===n&&Object.keys(v).length===n&&v.every(k=>Number.isFinite(k)&&abs(k)<2e6);
export function profile30(c,tick){
 const {s,systems:b,tv}=c;
 const a=[tick,s.mass,s.beta,b?.bias||0,s.prop,b?.feed?.[0]??280];
 const legs=b?.legs;
 for(let i=0;i<3;i++){
   const o=legs?.[i];
   a.push(o?.pos??s.gear,o?.door??0,o?.inner??0,o?.state??0,+!!o?.doorLost,+!!o?.locked)
 }
 a.push(...(b?.heat??array(8)),...(b?.hurt??array(8)),tv?.flying||0,tv?.gimbalPitch||0,tv?.gimbalYaw||0,tv?.gimbalRoll||0);
 return a
}
export function validProfiles30(p,first,last){
 if(p===undefined)return true;
 if(!Array.isArray(p)||p.length>290||Object.keys(p).length!==p.length)return false;
 let tick=-1;
 for(const a of p){
   if(!vec(a,44)||a[0]<=tick||a[0]<first||a[0]>last||!Number.isSafeInteger(a[0])||
    a[1]<=0||abs(a[2])>181||abs(a[3])>1||a[4]<0)return false;
   for(let i=0;i<3;i++){
     const j=6+i*6;
     if([0,1,2,4,5].some(k=>a[j+k]<0||a[j+k]>1.001))return false
   }
   tick=a[0]
 }
 return true
}
function readProfile(film,time){
 const list=film?.profiles;
 if(!list?.length)return;
 const tick=time/DT;
 let i=0,j=list.length-1;
 while(i+1<j){const m=(i+j)>>1;if(list[m][0]<=tick)i=m;else j=m}
 const a=list[i],b=list[j],u=a===b?0:min(1,max(0,(tick-a[0])/(b[0]-a[0])));
 if(tick<a[0]-.001||tick>b[0]+50.001)return;
 const pick=k=>u===1?b[k]:a[k]+u*(b[k]-a[k]);
 const at=u<1?a:b;
 const legs=[6,12,18].map(k=>({pos:pick(k),door:pick(k+1),inner:pick(k+2),state:at[k+3],doorLost:!!at[k+4],locked:!!at[k+5]}));
 return {mass:pick(1),beta:pick(2),prop:pick(4),
   systems:{bias:pick(3),feed:[pick(5)],heat:array(8).map((_,k)=>pick(24+k)),hurt:array(8).map((_,k)=>pick(32+k)),legs},
   tv:{flying:at[40],gimbalPitch:pick(41),gimbalYaw:pick(42),gimbalRoll:pick(43)}}
}
export function shape30(core,pose,motion){
 if(!pose)return null;
 const d=core.deck;
 const floor=pose.height>=-1&&pose.height<400&&abs(pose.at[1])<495?
   {kind:'deck',height:pose.height,speed:hypot(d.along,d.across)}:null;
 const up=[dot(pose.fwd,pose.vertical),dot(pose.up,pose.vertical),dot(pose.right,pose.vertical)];
 const read=core.craft?core:{...core,craft:{...pose,brake:0,steer:0}};
 const b=sampleCraft26(read,motion,floor,up,pose.nozzle*PI/180);
 b.gear=pose.gear;b.jet=pose.jet;
 return b
}
export function bodyReading30(p,clock,film){
 if(!p)return null;
 const env=readProfile(film,clock.t);
 const r=hypot(p.at[0],p.at[2]),vertical=r?[-p.at[0]/r,0,-p.at[2]/r]:[0,0,-1];
 const q={...p,vertical,height:RING.floor-r,t:clock.t,crashed:false};
 for(const k of ctrls)q[k]=vel(p,k);
 q.jet=p.jet??min(1,Math.sin(q.nozzle*PI/180)*5);
 const s={...clock,alpha:q.alpha,beta:env?.beta??0,mass:env?.mass??0,prop:env?.prop,
    gear:q.gear,throttle:q.throttle,qbar:q.qbar,alt:q.height,onGround:0};
 const core={s,ringAir:{open:1},systems:env?.systems,tv:env?.tv,
    deck:{onDeck:+!!q.onDeck,along:q.speed,across:0}};
 const motion=new Motion();
 const body=shape30(core,q,motion);
 // Drive the recorded gimbal at this instant even if playback jumped
 // across a large gap and reset the motion filters.
 if(env?.tv.flying)for(const k of ['gimbalPitch','gimbalYaw','gimbalRoll'])body[k]=env.tv[k]*PI/180;
 return {pose:q,core,body,heat:motion.heat}
}

export class AircraftView30{
 constructor(ctx){
   this.ctx=ctx;
   this.scene={...ctx,core:null};
   this.view=new BeaconView27(this.scene)
 }
 display(d,eye,light,viewport){
   const {view,ctx}=this,{frame,v,city}=d,{craft,ring,fx}=ctx;
   craft.group.visible=v.plumes.mesh.visible=d.vapor.root.visible=false;
   fx.eyeDepth=false;
   if(!light?.pose||!track27(light.pose,{ear:eye,frame})?.visible){
     this.hide();return
   }
   const {pose,body,core,heat}=light;
   this.scene.core=core;this.scene.quality=ctx.quality;
   this.scene.craft=craft;this.scene.fx=fx;
   const point=frame.point(pose.at),at=sub(point,eye.toArray()),sun=frame.vector(d.sun);
   view.prepare(city);
   view.show({pose,body,motion:{heat},wash:{}},
     {scene:city,frame,camera:frame.ring(eye),at,sun,lit:!d.dark,plumes:v.plumes});
   if(frame.location==='riviera'){
     const hotel=ring.open?.sites24?.stations?.find(s=>s.id==='riviera')?.detail?.hotel;
     view.ripple.bind(hotel?.rooms?.roof,craft.contact.material.uniforms.uPlan.value);
     view.ripple.place(point,frame.local(pose.fwd),frame.local(pose.up),frame.local(pose.right),
       view.day,view.jets,pose.throttle)
   }else view.ripple.dim();
   view.ownsDepth=fx.eyeDepth=!!(ctx.xr?.active&&view.through);
   if(view.through&&!ctx.xr?.active)view.before(ctx.renderer,v.camera,viewport)
 }
 hide(){this.view.hide()}
 dispose(){this.view.dispose()}
}
