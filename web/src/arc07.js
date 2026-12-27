// Moving, open-strip rendezvous. All plans and director cues are read-only.
// The only interface into the vehicle is an explicit pilot-selected change
// of reference frame. The velocity law has no knowledge of the path.
import {RING} from './core.js';
const TAU=Math.PI*2, W=RING.spin, R=RING.floor, MID=RING.deck.angle*Math.PI/180;
const wrap=x=>x-Math.round(x/TAU)*TAU;
const clamp=(x,l,h)=>Math.min(h,Math.max(l,x));
const set=(x,y)=>clamp(x,-y,y);
const clipShift=x=>clamp(x,-16,16);
const invLift=v=>{
  let f=clamp(v/26,-1,1);
  for(let i=0;i<6;i++)f=clamp(f-(f*(12+38*f*f)-v)/(12+114*f*f),-1,1);
  return (1+f)/2;
};
// Join deck hold near its natural stopping distance (roughly 75 m/s, 2 m/s²
// trim decay plus the servo response). Avoid repeated thrust/brake cycles.
export const FIX=1644, GRADE=Math.tan(3*Math.PI/180), ENTRY=20+FIX*GRADE, SPEED=77;
export function relative(core){
 const p=core.m._oc_relative()/8;
 const [x,c,z,vx,vc,vz,r,omega,w,yaw,mode,nozzle]=core.m.HEAPF64.subarray(p,p+12);
 return {x,c,z,vx,vc,vz,r,omega,w,yaw,mode,nozzle,a:Math.atan2(x,z),speed:Math.hypot(vx,vc,vz)};
}
export function span(a,v,b,w,t,aa=0,bb=0){
 const k1=v*t,k2=aa*t*t/2,p=b-a-k1-k2,q=w*t-k1-2*k2,r=bb*t*t-2*k2;
 const k3=10*p-4*q+.5*r,k4=-15*p+7*q-r,k5=6*p-3*q+.5*r;
 return time=>{
   const u=clamp(time/t,0,1);
   return {x:a+u*(k1+u*(k2+u*(k3+u*(k4+u*k5)))),
    v:(k1+u*(2*k2+u*(3*k3+u*(4*k4+u*5*k5))))/t,
    a:(2*k2+u*(6*k3+u*(12*k4+u*20*k5)))/(t*t)};
 };
}
const dotR=(x,z,a)=>x*Math.sin(a)+z*Math.cos(a);
const dotT=(x,z,a)=>x*Math.cos(a)-z*Math.sin(a);
export function localPlan(o,now){
 const sign=o.c>0?-1:1,D=Math.abs(o.c),speed=sign*o.vc;
 const lane=Math.min(14727,.68*D),close=Math.min(40,lane/365);
 const time=Math.max(275,2*(D-lane)/Math.max(20,close+speed),Math.hypot(o.vx,o.vz)*11);
 const turn=366,rad=3220;
 for(let s=0;s<32;s++){
   const T=Math.ceil(time+15*s);
   const bearing=wrap(MID+FIX/R+W*(now+T+turn)-4.11);
   const normal=span(dotR(o.x,o.z,bearing),dotR(o.vx,o.vz,bearing),rad,0,T);
   const tang=span(dotT(o.x,o.z,bearing),dotT(o.vx,o.vz,bearing),0,0,T);
   const axis=span(o.c,o.vc,-sign*lane,sign*close,T);
   let peak=0;
   for(let i=0;i<=40;i++)peak=Math.max(peak,Math.hypot(normal(T*i/40).a,tang(T*i/40).a,axis(T*i/40).a));
   if(peak<.276)return {start:now,T,normal,tang,axis,bearing,rad,turn,sign,peak};
 }
 return null;
}
export function bendPlan(o,now,duration=366){
 const omega=W-SPEED/R,r=R-ENTRY;
 const finish=MID+FIX/R+W*(now+duration);
 const drift=.583615;
 const angle=span(o.a,o.omega,o.a+4.11+wrap(finish-o.a-4.11),omega,duration,0,drift/R);
 const radial=span(o.r,-o.w,r,SPEED*GRADE,duration,0,-drift*GRADE);
 const axial=span(o.c,o.vc,0,0,duration);
 return {start:now,T:duration,angle,radial,axial};
}
export class Sweep07{
 constructor(lead=.6){this.lead=lead;this.mode=0;this.slip=0;this.retimes=0;this.prevT=null;}
 enter(core){
   const p=this.plan=localPlan(relative(core),core.s.t);
   if(!p)return false;
   this.mode=core.m._oc_form_mode(1,p.bearing);
   this.first=core.s.t;this.last=null;
   return this.mode===1;
 }
 turn(core){
   const o=relative(core),t=core.s.t;
   this.mode=core.m._oc_form_mode(2,0);
   if(this.mode!==2)return false;
   // Preserve the moving slot across late/early arrival at the outer gate.
   // Absorb part of the timing error into the remaining duration. The
   // rest moves the intercept to where Pad 2 will actually be at that time.
   this.shift=clipShift(t-(this.first+this.plan.T));
   this.plan=bendPlan(o,t,this.plan.turn-this.shift*.75);
   return true;
 }
 sample(core,h){
   const t=core.s.t,o=relative(core),p=this.plan;
   if(!p)return null;
   const elapsed=t-p.start,left=p.T-elapsed,over=Math.max(0,-left);
   if(!p||core.guard.flying||core.s.crashed||core.s.auto||!o.mode)return null;
   const lead=this.lead, tau=2.25+.36+lead, K=.075;
   let du,dr,dy,U,H,Y,A,B,C,err;
   if(this.mode===1){
     const g=p.normal(elapsed),b=p.tang(elapsed),c=p.axis(elapsed);
     du=b.x-dotT(o.x,o.z,p.bearing);dr=g.x-dotR(o.x,o.z,p.bearing);dy=c.x+c.v*over-o.c;
     // A pilot who is ahead of or behind the requested crossing need
     // not chase the lost time. Retiming never moves the physical clock.
     const drift=dy/(Math.abs(c.v)>.1?c.v:.1);
     if(Math.abs(c.v)>14&&Math.abs(dy)>38&&left>25&&this.prevT!==null&&t>this.prevT){
       const shift=clipShift(this.slip+set(drift*.16,.25)*Math.min(.2,t-this.prevT));
       if(Math.abs(shift-this.slip)>1e-7)this.retimes++;
       p.start+=shift-this.slip;this.slip=shift;
     }
     U=b.v;H=-g.v;Y=c.v;A=b.a;B=-g.a;C=c.a;
   }else{
     const a=p.angle(elapsed),r=p.radial(elapsed),c=p.axial(elapsed);
     du=wrap(a.x+a.v*over-o.a)*o.r;dr=r.x+r.v*over-o.r;dy=c.x-o.c;
     U=a.v*o.r;H=-r.v;Y=c.v;A=a.a*o.r+a.v*r.v;B=-r.a;C=c.a;
   }
   this.prevT=t;
   err=Math.hypot(du,dr,dy);
   const cmdU=U+tau*A+set(K*du,6),cmdH=H+tau*B-set(K*dr,6),cmdY=Y+tau*C+set(K*dy,6);
   const aim={pitch:set(cmdU/150,1),roll:set(-cmdY/64,1),yaw:set(-o.yaw*2,.5),throttle:invLift(cmdH),tx:0,ty:0,tz:0,gear:this.mode===2&&left<20,brake:0};
   const advance=left<=0 && (this.mode===1 ? err<450 && o.r>2600 && o.r<3850 && Math.abs(o.vc)<46 :
     err<85 && Math.abs(o.c)<36 && Math.abs(core.deck.along+SPEED*.98)<12 && Math.abs(core.deck.height-ENTRY)<42);
   return {valid:true,t,velocityMode:true,aim,advance,left,err,label:this.mode===1?'INTERCEPT':'SWEEP',du,dr,dy,U,H,Y,A,B,C,o};
 }
}
