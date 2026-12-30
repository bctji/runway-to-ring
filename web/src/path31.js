// Display measurements are never submitted as flight state. The engine
// journal earns each handoff; this track supplies the ghost and the plots.
import {captureDepot31,restoreDepot31} from './depot31.js';
import {state31,applyWorld31,sampleWorld31} from './world31.js';
import {controls31} from './checkpoint31.js';
export const HZ31=50,SPAN31=270000;
export const tick31=c=>Math.round(c.s.t*HZ31);
export const clamp31=(v,a,b)=>Math.max(a,Math.min(b,v));
export const uid31=()=>globalThis.crypto?.randomUUID?.()||'fly-'+Date.now()+'-'+Math.random().toString(36).slice(2);
const keys=['pitch','roll','yaw','tx','ty','tz','throttle','gear','brake'];
const stride=18,imax=keys.length+1, chunk=2048;
const on=c=>!!(c.core.guard?.flying||c.cityGuard?.active);
const clean=t=>Number.isSafeInteger(t)&&t>=0;
export const end31=r=>Math.min(r.last,r.data.impact==null?r.last:r.data.impact-1);
const flags=c=>(c.core.s.crashed||c.cityGuard?.hit?1:0)|(c.core.s.onGround||c.core.deck?.onDeck?2:0)|
 (on(c)?4:0)|(c.core.guard?.on?8:0)|(c.core.s.auto?16:0)|(c.core.s.mach>=1?32:0);
function pose(c,n){
 const {core:{s,deck:d,ringAir:a}}=c;
 return [n,s.siteE,s.siteN,s.siteU,s.qw,s.qx,s.qy,s.qz,s.gear,s.throttle,d?.nozzle||0,
   s.prop,a?.inside?Math.hypot(d.along,d.across,d.vertical):s.tas,a?.inside?d.height:s.alt,a?.inside?d.vertical:s.vs,s.g,s.mach,flags(c)]
}
class Rows{
 constructor(w){this.w=w;this.n=0;this.parts=[]}
 add(values){
  let at=this.n%chunk;
  if(!at)this.parts.push(new Float64Array(chunk*this.w));
  this.parts.at(-1).set(values,at*this.w);this.n++
 }
 get last(){return this.n?this.parts.at(-1)[(this.n-1)%chunk*this.w]:-1}
 pack(end=null){
  const extra=end&&this.last!==end[0],a=new Float64Array((this.n+(extra?1:0))*this.w);
  let i=0;
  for(const part of this.parts){
    const n=Math.min(part.length,this.n*this.w-i);a.set(part.subarray(0,n),i);i+=n
  }
  if(end)a.set(end,a.length-this.w);
  return a
 }
}
function left(a,t,w){
 let lo=0,hi=a.length/w;
 while(lo+1<hi){const mid=(lo+hi)>>1;if(a[mid*w]<=t)lo=mid;else hi=mid}
 return lo*w
}
export function command31(row,t){
 const a=row.data.intent;
 if(!a?.length)return controls31(row.data.track,t);
 const i=left(a,t,imax);
 return Object.fromEntries(keys.map((k,j)=>[k,k==='gear'?!!a[i+1+j]:a[i+1+j]]))
}
export function pose31(row,t){
 if(!row||t<row.first||t>row.last)return null;
 const a=row.data.poses,i=left(a,t,stride),j=Math.min(a.length-stride,i+stride);
 const f=j===i?0:(t-a[i])/(a[j]-a[i]),v=k=>a[i+k]+(a[j+k]-a[i+k])*f;
 const sign=a[i+4]*a[j+4]+a[i+5]*a[j+5]+a[i+6]*a[j+6]+a[i+7]*a[j+7]<0?-1:1;
 const q=[4,5,6,7].map(k=>a[i+k]*(1-f)+a[j+k]*f*sign),m=Math.hypot(...q);
 return {tick:t,at:[v(1),v(2),v(3)],q:q.map(x=>x/m),gear:v(8),lever:v(9),nozzle:v(10),
   fuel:v(11),speed:v(12),altitude:v(13),vertical:v(14),g:row.data.loads?.[t-row.first]??v(15),mach:v(16),flags:a[i+17]}
}
export function distance31(a,b){return a&&b?Math.hypot(...a.at.map((x,i)=>x-b.at[i])):null}
export function checkPath31(r){
 const d=r?.data,p=d?.poses,a=d?.intent;
 if(!d||d.v!==31||!d.track||!clean(r.first)||!clean(r.last)||r.last<r.first||r.last-r.first>SPAN31||
     r.first!==d.track.first||r.last!==d.track.last||!(p instanceof Float64Array)||!p.length||p.length%stride||
     p[0]!==r.first||p.at(-stride)!==r.last||!(a instanceof Float64Array)||a.length%imax||
     !(d.loads instanceof Float64Array)||d.loads.length!==1+r.last-r.first||!d.loads.every(Number.isFinite)||
     !Array.isArray(d.contacts)||!Array.isArray(d.interventions)||
     !(d.calls instanceof Uint8Array)||d.calls.length!==1+r.last-r.first||
     d.window!=null&&(!clean(d.window)||d.window<r.first||d.window>r.last)||
     !Array.isArray(d.worlds)||d.worlds[0]?.tick!==r.first||!Array.isArray(d.events)||
     d.impact!=null&&(!clean(d.impact)||d.impact<r.first||d.impact>r.last))return false;
 for(const [b,w] of [[p,stride],[a,imax]]){
   if(!b.every(Number.isFinite))return false;
   for(let i=0;i<b.length;i+=w)if(!clean(b[i])||b[i]<r.first||b[i]>r.last||i&&b[i-w]>=b[i])return false;
 }
 return true
}

export class Path31{
 constructor(c,tick){
   this.c=c;this.first=tick;this.last=tick-1;
   this.calls=new Uint8Array(SPAN31+1);this.loads=new Rows(1);this.interventions=[];this.contacts=[];this.poses=new Rows(stride);this.intent=new Rows(imax);
   this.depot=[];this.worlds=[];this.events=[];this.old=null;this.held=null;this.peak=0;this.count=0;
   this.contact=null;this.impact=null;
   this.observe=(flag,t)=>{const k=Math.round(t*50)-this.first;if(k>=0&&k<this.calls.length)this.calls[k]|=flag};
   if(c.traffic15)c.traffic15.observed31=this.observe
 }
 stop(){if(this.c.traffic15?.observed31===this.observe)this.c.traffic15.observed31=null}
 event(id,tick){
   this.events.push({id,tick});if(this.events.length>1024)this.events.splice(1,1)
 }
 commit(h){
   const c=this.c,a=c.core,s=a.s,t=tick31(a),k=t-this.first;
   if(t!==this.last+1||k>SPAN31||!a.checkpoint31?.mark(t))throw Error('checkpoint');
   captureDepot31(a,t,this,c);
   if(k===0||k%1500===0)this.worlds.push({tick:t,state:state31(c)});
   const now=flags(c),was=this.old;
   if(!k){this.event('start',t);this.fuel=s.prop}
   else if(now!==was){
     if((now^was)&2){
       this.event(now&2?'contact':'lift',t);
       if(now&2){this.contact={tick:t,vertical:this.previous,speed:s.tas};this.contacts.push(this.contact)}
     }
     if(!(was&4)&&(now&4)){this.count++;this.interventions.push(t);this.event('save',t)}
     if((was^now)&8)this.event(now&8?'armed':'unarmed',t);
     if((was^now)&16)this.event(now&16?'crew':'pilot',t);
     if(!a.boom&&this.inAir===!!a.ringAir?.inside&&(a.ringAir?.inside||s.alt<80000)&&((was^now)&32))this.event(now&32?'mach':'slowed',t)
   }
   if(a.boom){
     if(k&&a.boom.crossings>this.crossings&&a.boom.crossUp)this.event('mach',t);
     if(k&&a.boom.downs>this.downs)this.event('slowed',t);
     this.crossings=a.boom.crossings;this.downs=a.boom.downs
   }
   this.inAir=!!a.ringAir?.inside;
   if(!this.dry&&s.prop<=0){this.dry=true;this.event('empty',t)}
   if(now&1)this.crash(t);
   if(!this.held||keys.some(key=>this.held[key]!==h[key])){
     this.held={...h};this.intent.add([t,...keys.map(key=>+(h[key]||0))])
   }
   if(!k||k%5===0||now!==was)this.poses.add(pose(c,t));
   this.previous=a.ringAir?.inside?a.deck?.vertical:s.vs;
   this.loads.add([s.g]);this.peak=Math.max(this.peak,Math.abs(s.g));this.old=now;this.last=t
 }
 crash(t=this.last){if(this.impact==null){this.impact=t;this.event('impact',t)}}
 report(){
   const a=this.c.core;
   return {peak:this.peak,guard:this.count,touch:this.contact,burn:this.fuel-a.s.prop,remaining:a.s.prop,
     speed:a.s.tas,hash:a.hash(),systems:a.m._oc_systems_hash?.()>>>0,damage:a.systems?.legs?.map(q=>q.state),tick:this.last}
 }
 pack(){
   const {c,first,last}=this;
   if(tick31(c.core)!==last)throw Error('checkpoint');
   const track=c.core.checkpoint31.snapshot(first,last);
   if(!track)throw Error('checkpoint');
   const data={v:31,track,loads:this.loads.pack(),contacts:this.contacts.slice(),interventions:this.interventions.slice(),poses:this.poses.pack(pose(c,last)),intent:this.intent.pack(),
     calls:this.calls.slice(0,last-first+1),worlds:this.worlds.slice(),depot:this.depot.slice(),events:this.events.slice(),impact:this.impact};
   return {first,last,data,summary:this.report()}
 }
}

export function observers31(world,row,target){
 const d=row.data;
 const begin=d.worlds.findLast(x=>x.tick<=target);
 // Seek from the last independent station snapshot at or before the target.
 // A restore may skip ticks in an already cached prefix.
 let synced=false;
 function visit(core,t){
   if(t<begin.tick)return;
   if(!synced){
     applyWorld31(world,begin.state);synced=true
   }
   sampleWorld31(world,t,d.calls[t-row.first]);
   restoreDepot31(core,t,d.depot,world);
   const a=world.cityGuard;
   if(a.dfw.near(core.s)){
     a.dfw.ready();if(a.dfw.last?.t!==core.s.t)a.dfw.observe(a,core);
   }else if(core.s.ringRange<10500&&core.ringAir?.open)a.observe(core)
 }
 return {from:begin.tick,startBy:begin.tick,anchor:visit,step:visit}
}
