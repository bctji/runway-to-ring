// A 50 Hz exposure is an observation in the rotating Ring. It carries no
// input commands, pilot authority, mutable world or persistent inventory.
import {validProfiles30} from './alternate30-body.js';
import {pose27} from './beacon27-geometry.js';
import {DT} from './core.js';
import {C_OPEN} from './sound-ring.js';
import {dot,cross,unit} from './frames.js';
const {hypot,abs,round,floor,max,min}=Math;
const FPS=round(1/DT);
export const PRE30=6*FPS,POST30=240*FPS;
const fixed=x=>Number.isFinite(x)&&abs(x)<1e10;
const tick=x=>Number.isSafeInteger(x)&&x>=0&&x<=8640000;
const name=x=>typeof x==='string'&&/^[a-zA-Z0-9-]{1,80}$/.test(x);
const wrap=(a,b,t)=>a+(b-a)*t;
const close=(a,b)=>abs(a-b)<1e-5;
const ax=['at','velocity','fwd','up','right'];
const controls=['throttle','gear','nozzle','speed','mach','density','jet','qbar','pressure','alpha',
 'pushX','pushY','pushZ','turnX','turnY','turnZ','nozzlePressure'];
const skyKeys=['ringE','ringN','ringU','ringRefE','ringRefN','ringRefU','ringAxE','ringAxN','ringAxU','sunE','sunN','sunU'];
const WIDTH=1+4*3+controls.length+skyKeys.length;
const SKY=WIDTH-skyKeys.length;
const validVec=(v,n)=>Array.isArray(v)&&v.length===n&&Object.keys(v).length===n&&v.every(fixed);
const basis=(a,b)=>abs(hypot(...a)-1)<.002&&abs(hypot(...b)-1)<.002&&abs(dot(a,b))<.002;
const clamp=(x,a,b)=>min(b,max(x,a));
const packedSize=n=>4*Math.ceil(WIDTH*4*n/3);
const MAX_ROLL=PRE30+POST30+1;
const packed=arr=>{
 const bytes=new Uint8Array(arr.buffer,arr.byteOffset,arr.byteLength);
 let encoded='';
 // Keep chunks divisible by three, so only the final segment has padding.
 for(let i=0;i<bytes.length;i+=12288)
   encoded+=btoa(String.fromCharCode(...bytes.subarray(i,i+12288)));
 return encoded
};
function unpacked(data,count){
 if(typeof data!=='string'||data.length!==packedSize(count))throw Error('invalid');
 const raw=atob(data);
 if(raw.length!==WIDTH*count*4)throw Error('invalid');
 const bytes=new Uint8Array(raw.length);
 for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);
 return new Float32Array(bytes.buffer)
}
const supported=p=>!!p&&ax.every(k=>validVec(p[k],3))&&hypot(...p.at)<=14500&&
 basis(p.fwd,p.up)&&abs(hypot(...p.right)-1)<.002&&dot(cross(p.fwd,p.up),p.right)>.998&&
 controls.every(k=>p[k]==null||fixed(p[k]));
export function observePose30(ctx){
 const {core:c}=ctx;
 if(c.s.ringRange>15000||c.s.crashed)return null;
 // The live observer sometimes already knows all three struts' travel.
 const l=ctx.ferry27?.beacon?.pose;
 const p=pose27(c);
 if(!p||hypot(...p.at)>14500)return null;
 p.alpha=c.s.alpha??0;
 if(l&&l.t===p.t&&l.at.every((v,i)=>close(v,p.at[i]))){
   if(fixed(l.jet))p.jet=l.jet;
   if(fixed(l.gear))p.gear=l.gear
 }else if(c.systems?.legs?.length===3&&c.systems.legs.every(q=>fixed(q.pos))){
   p.gear=c.systems.legs.reduce((a,q)=>a+q.pos/3,0)
 }
 if(!fixed(p.jet))p.jet=clamp(Math.sin(p.nozzle*Math.PI/180)*5,0,1);
 return p
}
function encode30(c,p,a,k){
 // Visibility gaps are explicit null samples. Never stitch a distant crew
 // position across a crash, changed origin, or a lost view of the Ring.
 a[k]=p?1+(p.inAir?2:0)+(p.onDeck?4:0):0;
 if(p){
   a.set(p.at,k+1);a.set(p.velocity,k+4);
   a.set(p.fwd,k+7);a.set(p.up,k+10);
   for(let i=0;i<controls.length;i++)a[k+13+i]=p[controls[i]]??0
 }
 for(let i=0;i<skyKeys.length;i++)a[k+SKY+i]=c.s[skyKeys[i]];
}
function validRow(a,k){
 const state=a[k];
 if(![0,1,3,5,7].includes(state))return false;
 for(let i=1;i<WIDTH;i++)if(!fixed(a[k+i]))return false;
 const axis=i=>a.subarray(k+i,k+i+3);
 if(!basis(axis(SKY+3),axis(SKY+6))||abs(hypot(...axis(SKY+9))-1)>.002)return false;
 if(!state)return true;
 if(hypot(...axis(1))>14501||hypot(...axis(4))>60000||!basis(axis(7),axis(10)))return false;
 if(a[k+13]<0||a[k+13]>1.001||a[k+14]<0||a[k+14]>1.001||a[k+15]<0||a[k+15]>90.01)return false;
 if(a[k+16]<0||a[k+16]>60000||a[k+17]<0||a[k+17]>300||a[k+18]<0||a[k+18]>2||
    a[k+19]<0||a[k+19]>1.001||a[k+20]<0||a[k+21]<0||abs(a[k+22])>181)return false;
 for(let j=23;j<29;j++)if(abs(a[k+j])>1.01)return false;
 return true
}
function readPose(a,n,x){
 if(x< -1e-5||x>n-1+.00001||!fixed(x))return null;
 x=clamp(close(x,round(x))?round(x):x,0,n-1);
 const lo=floor(x),f=x-lo,k=lo*WIDTH,b=f===0?k:k+WIDTH;
 if(!a[k]||!a[b])return null;
 const v=i=>wrap(a[k+i],a[b+i],f);
 const vector=i=>[v(i),v(i+1),v(i+2)];
 const fwd=unit(vector(7)),right=unit(cross(fwd,vector(10))),up=unit(cross(right,fwd));
 const p={at:vector(1),velocity:vector(4),fwd,right,up,inAir:!!(a[k]&2),onDeck:!!(a[k]&4)};
 for(let i=0;i<controls.length;i++)p[controls[i]]=v(i+13);
 p.sound=p.inAir?C_OPEN:null;
 if(!p.inAir)p.mach=null;
 return p
}
function skyAt(a,n,x,first){
 x=clamp(x,0,n-1);
 const lo=floor(x),f=x-lo,k=lo*WIDTH+SKY,b=min(lo+1,n-1)*WIDTH+SKY;
 const stamp={t:(first+x)*DT};
 for(let i=0;i<skyKeys.length;i++)stamp[skyKeys[i]]=wrap(a[k+i],a[b+i],f);
 return stamp
}
export class Reel30{
 constructor(shot){this.shot=shot;this.reset()}
 reset(){this.first=this.last=null;this.count=0;this.touch=null;this.shutter=null;this.supersonic=null}
 take(ctx,at=round(ctx.core.s.t*FPS)){
   if(!tick(at)||!close(at,ctx.core.s.t*FPS)||at<this.shot-PRE30||at>this.shot+POST30)return false;
   if(at===this.last)return false;
   if(this.last!=null&&at!==this.last+1){
     if(this.last>=this.shot||at>this.shot)return false;
     this.reset()
   }
   this.buffer??=new Float32Array(WIDTH*MAX_ROLL);
   const k=this.count*WIDTH;
   const c=ctx.core,pose=observePose30(ctx);
   encode30(c,pose,this.buffer,k);
   if(!validRow(this.buffer,k))return false;
   this.first??=at;
   if(pose?.onDeck&&this.count>0&&!(this.buffer[k-WIDTH]&4))this.touch??=at;
   if(pose?.mach>=1)this.supersonic=at;
   if(at===this.shot)this.shutter=pose;
   this.last=at;this.count++;
   return true
 }
 read(tick){
   if(!this.count)return null;
   return tick===this.shot&&this.shutter?this.shutter:readPose(this.buffer,this.count,tick-this.first)
 }
 snapshot(){
   if(!this.count||this.last<this.shot)return null;
   const {first,last,count,touch,supersonic}=this;
   return {first,last,count,touch,supersonic,frames:packed(this.buffer.subarray(0,count*WIDTH))}
 }
}
export function validLens30(l){
 return !l?.optics30||validVec(l.optics30,11)&&hypot(...l.optics30.slice(0,3))<12&&
   abs(hypot(...l.optics30.slice(3,7))-1)<.002&&l.optics30[7]>.001&&l.optics30[7]<80&&
   l.optics30[8]>.001&&l.optics30[8]<80&&abs(l.optics30[9])<3&&abs(l.optics30[10])<3
}
export function decode30(m){
 const q=m?.alternate30;
 try{
   if(!q||q.v!==1||!name(q.id)||!name(q.source)||q.source===q.id||!tick(q.start)||!tick(q.shot)||typeof q.dark!=='boolean'||
     q.start>q.shot||!close(q.shot,m.t*FPS)||typeof q.framed!=='boolean'||
     !tick(q.first)||!tick(q.last)||q.first>q.shot||q.last<q.shot||q.first<q.shot-PRE30||q.last>q.shot+POST30||
     q.count!==q.last-q.first+1||!Number.isSafeInteger(q.count)||q.count>MAX_ROLL||
     !validProfiles30(q.profiles,q.first,q.last)||!validLens30(m.lens)||!Array.isArray(q.reference)||q.reference.length!==m.rows.length||
     !q.reference.every(p=>p===null||supported(p))||
     ![q.touch,q.supersonic].every(t=>t===null||tick(t)&&t>=q.first&&t<=q.last))return null;
   const a=unpacked(q.frames,q.count);
   for(let i=0;i<q.count;i++)if(!validRow(a,i*WIDTH))return null;
   const first=m.rows[0].s.time,last=m.rows.at(-1).s.time,mark=last-first;
   const shutter=m.rows.at(-1).craft,at=q.shot-q.first;
   const instant=readPose(a,q.count,at);
   if(!!shutter!==!!instant||shutter&&(!supported(shutter)||shutter.at.some((x,i)=>abs(instant.at[i]-x)>.002)))return null;
   const duration=mark+(q.last-q.shot)*DT;
   const rel=t=>at+(t-mark)*FPS;
   const read=t=>{
     if(!fixed(t)||t< -1e-6||t>duration+1e-6)return null;
     return close(t,mark)?shutter:readPose(a,q.count,rel(t))
   };
   const touch=q.touch==null?null:mark+(q.touch-q.shot)*DT;
   const sky=t=>skyAt(a,q.count,rel(t),q.first);
   const tail=q.supersonic==null?duration:max(duration,mark+(q.supersonic-q.shot)*DT+95);
   return {id:q.id,source:q.source,mark,duration,touch,read,sky,tail,count:q.count,reference:q.reference}
 }catch{return null}
}
