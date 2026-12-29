// A physical boundary between the planar ephemeris and the flyable tangent patch.
// SI. Position, body angles and velocity use the same right-handed X forward,
// Y up, Z starboard basis used by the rover. All forecasts operate on copies. MIT.
import {advanceLunar19,readLunar19} from './lunar19.js';
import {support19} from './lunar-surface19.js';
import {DRY,EXHAUST,MAX,RM,RATE,moon19} from './lunar-dynamics19.js';
import {gravity22} from './pilot22-motion.js';
const {sin,cos,atan2,hypot,PI,abs,max,min,exp,log}=Math;
const wrap=a=>atan2(sin(a),cos(a));
const cost=(initial,prop)=>EXHAUST*log((DRY+initial)/(DRY+prop));
const copy=x=>structuredClone(x);
const paid=(f,prop)=>{
 const dv=cost(f.initialProp,prop);
 f.s.dv=dv;f.s.burn=dv-f.s.staging;
};
const remaining=(f,dv)=>(DRY+f.initialProp)*exp(-dv/EXHAUST)-DRY;
const apronRadius=3;
export function project22(r,lon){
 const d=wrap(lon-r.moonLongitude),r0=RM+r.moonAlt;
 const a=atan2(r.y-r.my,r.x-r.mx)-PI/2+d;
 return {x:r0*sin(d),y:r0*cos(d)-RM,z:0,
  vx:r.moonRadial*sin(d)-r.groundSpeed*cos(d),
  vy:r.moonRadial*cos(d)+r.groundSpeed*sin(d),vz:0,
  yaw:0,roll:0,pitch:wrap(r.heading-a),gear:r.gear,site:r.site,
  throttle:r.throttle,nozzle:r.nozzle,prop:r.prop,thrustAngle:wrap((r.thrustHeading??a)-a),acceleration:r.acceleration}
}
// Use an actual completed integration step. Nominal touchdown falls inside
// a 250 ms guidance interval so subtracting 22 s directly gives a display pose.
export function takeover22(plan){
 const n=4*plan.refinement;
 return plan.descentTime+Math.floor((plan.landingTime-22-plan.descentTime)*n)/n;
}
export function armedWindow22(m){
 return !!(m?.owns&&m.route==='land'&&!m.lost&&!m.result?.done&&
  Number.isFinite(m.plan?.landingTime)&&m.flight?.at<takeover22(m.plan)-1e-6)
}
export const atApron22=s=>s.mode==='landed'&&s.onSupport&&!s.reason&&s.contact&&
 hypot(s.x,s.z)<=apronRadius&&abs(s.y-3)<.24&&s.gear>.999;
export const allowance22=(m,dv)=>max(0,(DRY+m.flight.minimumReserve)*exp((m.plan.dv-dv)/EXHAUST)-DRY);
export function detach22(m){
 if(!m?.owns||m.lost||!['surface','descent','ascent'].includes(m.result?.phase)||!m.flight)return null;
 const {flight:f,plan:p,result:r}=m;
 if(!Number.isFinite(p.siteLongitude)||r.site!==p.site)return null;
 return {flight:f,t:f.at,phase:r.phase,prop:r.prop,site:r.site,mark:p.siteLongitude,
  nominal:p.landingTime,ascent:p.launchTime,epoch:f.epoch,open:true,start:project22(r,p.siteLongitude)}
}
function valid(m,mark,s){
 return !!(mark?.open&&mark.flight===m.flight&&m.owns&&!m.lost&&m.flight.at===mark.t&&m.result.prop===mark.prop&&
  s.site===mark.site&&abs(s.initialProp-mark.prop)<1e-6&&s.prop>=0&&s.prop<=mark.prop&&
  Number.isFinite(s.elapsed+s.x+s.y+s.z+s.vx+s.vy+s.vz+s.prop)&&s.elapsed>=0)
}
const pending=s=>JSON.stringify([s.x,s.y,s.z,s.vx,s.vy,s.vz,s.yaw,s.roll,s.pitch,s.guard,s.prop,s.elapsed,s.mode,s.onSupport,s.gear,s.gearDown,s.contact,s.gate]);
function audit(m,q,kind,mark,s,proof){
 const now=q.at,actual=readLunar19(q);
 const forecast=copy(q);
 const end=advanceLunar19(forecast,710000);
 if(end.success){
  q.reserve=end.prop;
  q.predictions=forecast.events.map(e=>({...e}));
 }
 return {ok:true,kind,signature:pending(s),from:mark,to:now,q,prop:actual.prop,delay:s.elapsed,remaining:s.prop,proof,returnable:end.success&&end.phase==='entry'&&end.prop>=q.minimumReserve,
   budget:end.prop,reason:end.reason||'',projectedDv:end.dv}
}
// On the equipment apron a small surface tractor performs the final alignment.
// It costs time at 0.5 m/s and 10 deg/s. It cannot move arbitrary landing sites
// onto the scheduled trajectory. The arrival record keeps the actual ground fix.
export function park22(m,mark,s){
 if(!valid(m,mark,s)||mark.phase!=='descent'||!atApron22(s))return {ok:false,reason:'apron'};
 const hit=mark.t+s.elapsed,move=hypot(s.x,s.z),taxi=max(move/.5,abs(wrap(s.yaw))/(PI/18),.15);
 const placed=max(mark.nominal,hit+taxi);
 if(placed+.15>=mark.ascent)return {ok:false,reason:'window'};
 const q=copy(mark.flight);
 const r=advanceLunar19(q,mark.nominal-mark.t+.0001);
 if(r.phase!=='surface'||!q.s.support||abs(q.s.support.t-mark.nominal)>.05)return {ok:false,reason:'projection'};
 const contact=s.contact;
 const record=q.events.at(-1);
 const origin=support19(q.s,hit-q.s.t),luna=moon19(origin);
 const bearing=q.s.support.angle+RATE*(hit-q.s.support.t);
 // Preserve the 3D measured offset in an independent receipt. The chart is
 // the in-plane projection at the instant of first support.
 const tx=sin(bearing),ty=-cos(bearing),rx=cos(bearing),ry=sin(bearing);
 const east=s.x,vertical=(contact.y??s.y)-3;
 Object.assign(record,{t:hit,x:origin.x+tx*east+rx*vertical,y:origin.y+ty*east+ry*vertical,
  vx:origin.vx+tx*contact.vx+rx*contact.vy,vy:origin.vy+ty*contact.vx+ry*contact.vy,
  prop:s.prop,dv:cost(q.initialProp,s.prop),sink:contact.sink,slip:-contact.vx,
  longitude:mark.mark-atan2(s.x,RM+s.y),local:copy(contact),moonAlt:s.y,
  mx:luna.mx,my:luna.my,mvx:luna.mvx,mvy:luna.mvy});
 // Keep the launch opportunity fixed. support19 carries the single stopped
 // aircraft forward with the Moon. Use the true mass at contact, never the
 // prior guidance estimate.
 q.s=support19(q.s,placed-q.s.t);q.at=placed;paid(q,s.prop);
 return audit(m,q,'touchdown',mark,s,{move,taxi,hit,placed,contact:copy(contact),spent:mark.prop-s.prop});
}

// A quintic in each coordinate meets position, velocity AND acceleration at both
// ends. Its second derivative, less local gravity, is the required engine vector.
function polynomial(x,u,a,y,v,b,h){
 const p=x,q=h*u,r=h*h*a/2,delta=y-p-q-r,d=h*v-q-2*r,e=h*h*b-2*r;
 const A=10*delta-4*d+.5*e,B=-15*delta+7*d-e,C=6*delta-3*d+.5*e;
 return t=>[p+t*(q+t*(r+t*(A+t*(B+t*C)))),(q+t*(2*r+t*(3*A+t*(4*B+t*5*C))))/h,
  (2*r+t*(6*A+t*(12*B+t*20*C)))/(h*h)]
}
function connector(a,b,h,step=.04){
 const g=gravity22(b),end=[g.ax+cos(b.thrustAngle)*b.acceleration,g.ay+sin(b.thrustAngle)*b.acceleration,g.az];
 const functions=['x','y','z'].map((k,i)=>polynomial(a[k],a['v'+k],a['a'+k]||0,b[k],b['v'+k],end[i],h));
 let peak=0,slew=0,lowest=Infinity,dv=0,prev=null,prevV=null;
 const n=Math.ceil(h/step),dt=h/n,track=[];
 for(let j=0;j<n;j++){
  const t=(j+.5)/n,[[x,vx,ax],[y,vy,ay],[z,vz,az]]=functions.map(f=>f(t));
  const gravity=gravity22({x,y,z,vx,vy,vz});
  const u=ax-gravity.ax,v=ay-gravity.ay,w=az-gravity.az,A=hypot(u,v,w);
  const fraction=(DRY+a.prop)*exp(-dv/EXHAUST)*A/MAX;
  peak=max(peak,fraction);lowest=min(lowest,y);
  if(!Number.isFinite(A+x+y+z)||fraction>1||y<65||v<.05||abs(w)>A*.42)return null;
  const theta=atan2(u,v),phi=atan2(w,hypot(u,v));
  if(prev!==null)slew=max(slew,hypot(theta-prev,phi-prevV)/dt);
  if(slew>1.2)return null;
  prev=theta;prevV=phi;dv+=A*dt;
  if(j%25===0)track.push({t:t*h,x,y,z,vx,vy,vz,a:A,throttle:fraction});
 }
 const ep=functions.map(f=>f(1));
 const error=hypot(...ep.map((p,i)=>p[0]-b['xyz'[i]])),miss=hypot(...ep.map((p,i)=>p[1]-b['v'+'xyz'[i]]));
 const prop=(DRY+a.prop)*exp(-dv/EXHAUST)-DRY;
 if(prop<=0||error>1e-4||miss>1e-5)return null;
 return {dv,prop,peak,slew,lowest,error,miss,track,duration:h,target:b}
}
export function climb22(m,mark,s){
 if(!valid(m,mark,s)||mark.phase!=='ascent'||s.mode!=='departed'||s.gate==null)return {ok:false,reason:'gate'};
 if(s.vy<=0||s.y<80||s.elapsed>140)return {ok:false,reason:'envelope'};
 const first=mark.t+s.elapsed;
 for(let after of [35,47,58,72,85,102,125,150,175]){
  const q=copy(mark.flight);
  const end=mark.ascent+after,dt=end-first;if(dt<18)continue;
  const result=advanceLunar19(q,end-mark.t);
  if(result.phase!=='ascent')continue;
  const target=project22(result,mark.mark);
  const proof=connector(s,target,dt);
  if(!proof)continue;
  const second=connector(s,target,dt,.02);
  if(!second||abs(proof.prop-second.prop)>.01)continue;
  // The reference integrator can expose a partial display step. q.s must
  // be an accepted epoch, never a preview stepped over twice.
  if(abs(q.s.t-q.at)>1e-5)continue;
  paid(q,second.prop);
  second.spent=s.prop-second.prop;second.refinement=abs(proof.prop-second.prop);
  return audit(m,q,'orbit join',mark,s,second)
 }
 return {ok:false,reason:'envelope'}
}
export function commit22(m,receipt,s){
 if(!receipt?.ok||!receipt.returnable||receipt.signature!==pending(s)||!valid(m,receipt.from,s)||receipt.delay!==s.elapsed||s.prop!==receipt.remaining||
    receipt.q.at!==receipt.to||!(receipt.to>receipt.from.t)||receipt.prop>receipt.from.prop+1e-5)return false;
 const f=receipt.q;
 if(abs(remaining(f,f.s.dv)-receipt.prop)>.0001)return false;
 receipt.from.open=false;
 const before=m.result;
 Object.assign(m.flight,f);
 m.result=m.read();m.running=false;m.lost=false;
 m.plan={...m.plan,forecastFromPilot:true,reserve:f.reserve,events:f.predictions,
    reserveMargin:f.reserve-f.minimumReserve,dv:receipt.projectedDv};
 m.log.push({event:receipt.kind,t:m.result.t,from:before.t,prop:m.result.prop,spent:before.prop-m.result.prop,
   projected:receipt.budget,control:s.pilot,armed:s.guard,manual22:true,site:s.site,evidence:receipt.proof});
 m.observe();
 return true;
}
