// Spatial, circular restricted Earth–Moon study. Independent of the flight
// director and its clock. SI, Earth-centred inertial axes of lunar19, Z along
// the lunar orbit normal. A and B hold their ignition directions inertially.
import {RE,RM,ME,MM,DIST,RATE,PARK,VC,ENTRY,EXHAUST,DRY,CAP,MAX,moon19} from './lunar-dynamics19.js';
import {INJECTION_PHASE19} from './lunar-window19.js';
import {WHEEL} from './lunar-surface19.js';
import {dot,cross,unit,scale,add,siteAxes,inertialToEcef} from './frames.js';

export const DEG=Math.PI/180, HOUR=3600;
const TLI_SECONDS=269.47088440227, ACC=11.5, REFLEX=MM/DIST**3;
const SOI=65e6, DAY=86400, LOW=RE+60000;
const {min,max,hypot,sqrt,cos,sin,atan2,abs}=Math;
const finite=Number.isFinite;
const norm=p=>hypot(p[0],p[1],p[2]);
const pos=s=>[s.x,s.y,s.z], vel=s=>[s.vx,s.vy,s.vz];
const moonAt=t=>moon19({phase0:INJECTION_PHASE19,t});
export const wrap22=a=>(a+180-360*Math.floor((a+180)/360))-180;
export const coords22=([x,y,z])=>({lat:atan2(z,hypot(x,y))/DEG,lon:atan2(y,x)/DEG});
export function spherical22(lat,lon){
  const a=lat*DEG,b=lon*DEG;
  return [cos(a)*cos(b),cos(a)*sin(b),sin(a)];
}
export const arc22=(p,q)=>atan2(norm(cross(p,q)),dot(p,q));

// Same site basis and elapsed wait as lunar-view19.worldAxes. A hypothetical
// equatorial release has a relative longitude grid, never a Dallas fix.
function groundFrame(w,start,epoch){
  if(!w?.basis)return null;
  const {radial,prograde,normal}=w.basis;
  if(![start?.lat,start?.lon,w.wait,w.epoch].every(finite)||w.wait<0||
      abs(w.epoch-epoch)>1e-5||abs(start.lat)>90||abs(start.lon)>180||
      ![radial,prograde,normal].every(a=>Array.isArray(a)&&a.length===3&&
         a.every(finite)&&abs(norm(a)-1)<1e-5)||
      abs(dot(radial,prograde))>1e-5||dot(cross(radial,prograde),normal)<.99999)return null;
  const {east,north,up}=siteAxes(start.lat,start.lon);
  const transform=v=>inertialToEcef(east.map((e,i)=>e*v[0]+north[i]*v[1]+up[i]*v[2]),w.wait);
  return {axis:[transform(radial),transform(prograde),transform(normal)],lat:start.lat,lon:start.lon};
}
export function ground22(s,frame){
  const p=frame?frame.axis[0].map((v,i)=>s.x*v+s.y*frame.axis[1][i]+s.z*frame.axis[2][i]):pos(s);
  return inertialToEcef(p,s.t);
}
export function lunarFixed22(s){
  const m=moonAt(s.t),x=s.x-m.mx,y=s.y-m.my;
  // Longitude zero on the sub-Earth meridian, east positive, as terrain19.
  return [-(x*m.mx+y*m.my)/DIST,(x*m.my-y*m.mx)/DIST,s.z];
}

const signatureFields=['epoch','t','x','y','z','vx','vy','vz','prop','phase','done','route','site',
  'bias','correct','entryMode','minimumReserve','absoluteTime','mx','my','mvx','mvy'];
export const signature22=s=>[...signatureFields.map(k=>s[k]),s.brake?.heading,s.brake?.stop,s.events?.length];
export function initial22({snapshot:s,plan:p,window:w,start,prop}={}){
  const source=s?'snapshot':p?'plan':'study';
  const error=reason=>({source,reason});
  if(s&&p&&['epoch','route','site','bias','correct','entryMode','minimumReserve'].some(k=>
    s[k]!=null&&p[k]!=null&&p[k]!==s[k]))return error('stale');
  if(s&&(s.done||['surface','failed','atmosphere','terminal','entry'].includes(s.phase)))return error('outside');
  if(s&&prop!==undefined&&s.prop!==prop)return error('invalid');
  const epoch=s?.epoch??p?.epoch??0;
  const reserve=s?.minimumReserve??p?.minimumReserve??500;
  const t=s?s.t:0, fuel=s?s.prop:prop!==undefined?prop:p?p.ignitionProp:CAP;
  const q=s?{t,x:s.x,y:s.y,z:s.z??0,vx:s.vx,vy:s.vy,vz:s.vz??0}:
    {t,x:PARK,y:0,z:0,vx:0,vy:VC,vz:0};
  if(![epoch,reserve,fuel,...Object.values(q)].every(finite)||reserve<0||reserve>CAP||
     t< -7200||t>10*DAY||fuel<0||fuel>CAP||norm(pos(q))>3e9||norm(vel(q))>50000||
     (t<0&&s.phase!=='window'))return error('invalid');
  if(s){
    const m=moonAt(t);
    if((s.absoluteTime!==undefined&&(!finite(s.absoluteTime)||abs(s.absoluteTime-epoch-t)>1e-4))||
      Object.keys(m).some(k=>s[k]!==undefined&&(!finite(s[k])||abs(s[k]-m[k])>1e-4)))return error('stale');
  }
  if(norm(pos(q))<=ENTRY||norm(lunarFixed22(q))<=RM+WHEEL)return error('outside');
  const tli=!s||s.phase==='window'||s.phase==='injection';
  if(tli&&t>TLI_SECONDS)return error('stale');
  const dv=tli?(p?.tliDv??(TLI_SECONDS*ACC+(s?.bias??0)))*(1-max(0,t)/TLI_SECONDS):0;
  const frame=groundFrame(w,start,epoch);
  if(w?.basis&&start&&!frame)return error('stale');
  // Only observed events preceding this fix count. A later planned
  // encounter or predicted cutoff cannot certify a copied return.
  const observed=kind=>Array.isArray(s?.events)&&s.events.some(e=>e.kind===kind&&e.t<=t);
  const pastMoon=observed('perilune')||observed('orbit');
  const pastBrake=observed('brakeCutoff')&&observed('earthBrake');
  let braking=null;
  if(s?.phase==='earthBrake'){
    const b=s.brake;
    if(!observed('earthBrake')||![b?.stop,b?.heading].every(finite)||b.stop<=t||b.stop-t>340)
      return error('stale');
    braking={dv:ACC*(b.stop-t),dir:[cos(b.heading),sin(b.heading),0]};
  }
  return {source:!s&&prop!==undefined?'study':source,tli,epoch,q,fuel,reserve,frame,dv,
    pastMoon,pastBrake,braking,signature:s?signature22(s):null,phase:s?.phase??'injection',reason:''};
}

// Inertial coordinates give an indirect lunar term because the origin
// accelerates. For coasts, E - ω·h including this term is an invariant.
function acceleration(t,x,y,z,u){
  const a=INJECTION_PHASE19+RATE*t,mx=DIST*cos(a),my=DIST*sin(a);
  const dx=x-mx,dy=y-my,r=x*x+y*y+z*z,d=dx*dx+dy*dy+z*z;
  const e=-ME/(r*sqrt(r)),m=-MM/(d*sqrt(d));
  return [e*x+m*dx-REFLEX*mx+u[0],e*y+m*dy-REFLEX*my+u[1],(e+m)*z+u[2]];
}
const ZERO=[0,0,0];
export function stepNav22(s,h,u=ZERO){
  const {t,x,y,z,vx,vy,vz}=s;
  const r=h*.5,hh=r*r,tx=x+r*vx,ty=y+r*vy,tz=z+r*vz;
  const a=acceleration(t,x,y,z,u),b=acceleration(t+r,tx,ty,tz,u);
  const c=acceleration(t+r,tx+hh*a[0],ty+hh*a[1],tz+hh*a[2],u);
  const d=acceleration(t+h,x+h*vx+2*hh*b[0],y+h*vy+2*hh*b[1],z+h*vz+2*hh*b[2],u);
  const j=h*h/6,k=h/6;
  return {t:t+h,x:x+h*vx+j*(a[0]+b[0]+c[0]),y:y+h*vy+j*(a[1]+b[1]+c[1]),
    z:z+h*vz+j*(a[2]+b[2]+c[2]),vx:vx+k*(a[0]+2*(b[0]+c[0])+d[0]),
    vy:vy+k*(a[1]+2*(b[1]+c[1])+d[1]),vz:vz+k*(a[2]+2*(b[2]+c[2])+d[2])};
}
function metrics(s){
  const m=moonAt(s.t),dx=s.x-m.mx,dy=s.y-m.my,dvx=s.vx-m.mvx,dvy=s.vy-m.mvy;
  const re=hypot(s.x,s.y,s.z),rm=hypot(dx,dy,s.z);
  const er=(s.x*s.vx+s.y*s.vy+s.z*s.vz)/re,mr=(dx*dvx+dy*dvy+s.z*s.vz)/rm;
  const speed=hypot(s.vx,s.vy,s.vz),speedM=hypot(dvx,dvy,s.vz);
  const energy=.5*speed*speed-ME/re;
  const jacobi=energy-MM/rm+REFLEX*(s.x*m.mx+s.y*m.my)-RATE*(s.x*s.vy-s.y*s.vx);
  return {re,rm,er,mr,speed,speedM,energy,jacobi};
}
function frameAt(s,tli=false){
  if(tli)return {a:[-sin(.14),cos(.14),0],r:[cos(.14),sin(.14),0],n:[0,0,1],body:'tli'};
  const {mx,my,mvx,mvy}=moonAt(s.t),moon=metrics(s).rm<SOI;
  const r=unit(moon?[s.x-mx,s.y-my,s.z]:pos(s));
  const c=cross(r,moon?[s.vx-mvx,s.vy-mvy,s.vz]:vel(s));
  if(norm(c)<1e-6)return null;
  const n=unit(c);
  return {a:cross(n,r),r,n,body:moon?'moon':'earth'};
}

// Solve a finite retrograde burn in the instantaneous return plane. The
// candidates and subsequently accepted burn include the full moving Moon.
// H is the two-body angular momentum target, not a prescribed endpoint.
function brake(s){
  const f=frameAt(s);
  if(!f)return null;
  const H=sqrt(2*ME*LOW*PARK/(LOW+PARK));
  function trial(angle,duration){
    const dir=add(scale(f.r,sin(angle)),scale(f.a,-cos(angle)));
    const u=scale(dir,ACC),steps=Math.ceil(duration/5);
    let q=s;
    for(let i=0;i<steps;i++)q=stepNav22(q,duration/steps,u);
    const m=metrics(q),vt=H/m.re;
    const vr=-sqrt(max(0,2*ME*(1/m.re-1/(LOW+PARK))-vt*vt));
    return {a:m.er-vr,b:norm(cross(pos(q),vel(q)))/m.re-vt,h:m.re-RE,dir};
  }
  let a=.65,b=3300/ACC;
  for(let j=0;j<6;j++){
    const t=trial(a,b);
    if(hypot(t.a,t.b)<.0001&&t.h>140000&&t.h<250000)return {dv:b*ACC,dir:t.dir};
    const x=trial(a+1e-5,b),y=trial(a,b+.001);
    const det=(x.a-t.a)*(y.b-t.b)-(y.a-t.a)*(x.b-t.b);
    if(!(abs(det)>1e-8))break;
    a-=1e-5*((y.b-t.b)*t.a-(y.a-t.a)*t.b)/det;
    b-=.001*((x.a-t.a)*t.b-(x.b-t.b)*t.a)/det;
    if(!(a>.4&&a<.9&&b>250&&b<340))break;
  }
  return null;
}

function root(s,h,u,key,level,rising){
  let a=0,b=h;
  for(let i=0;i<40&&b-a>1e-7;i++){
    const t=(a+b)/2;
    if((metrics(stepNav22(s,t,u))[key]>=level)===rising)b=t;
    else a=t;
  }
  return stepNav22(s,b,u);
}
function plane(s){
  const h=cross(pos(s),vel(s));
  return atan2(hypot(h[0],h[1]),h[2])/DEG;
}
function fix(s,m,prop){
  return {...s,prop,earthAlt:m.re-RE,moonAlt:m.rm-RM,earthSpeed:m.speed,moonSpeed:m.speedM,
    gamma:atan2(m.er,sqrt(max(0,m.speed*m.speed-m.er*m.er)))/DEG,
    inclination:plane(s),energy:m.energy};
}
function allowed(c){
  return ['dv','normal','radial','trimDv','trimNormal','trimRadial'].every(k=>finite(c[k])&&abs(c[k])<=15000)&&
    finite(c.delay)&&c.delay>=HOUR&&c.delay<=72*HOUR&&typeof c.brake==='boolean'&&[1,2,4].includes(c.refinement);
}

// Returns observations and display samples. No object in this branch is the
// input snapshot, original plan path or a live flight accumulator.
export function predictNav22(initial,c){
  if(initial.reason||!allowed(c))return {reason:initial.reason||'invalid'};
  const ref=c.refinement,fuel=initial.fuel;
  const budget=EXHAUST*Math.log1p(fuel/DRY);
  let s={...initial.q},m=metrics(s),dv=0,steps=0,maxDrift=0;
  const prop=()=>max(0,(DRY+fuel)*Math.exp(-dv/EXHAUST)-DRY);
  const point=()=>fix(s,m,prop());
  const origin=point(),path=[],burns=[];
  let stop='',closest=origin,entry=null,active=null,missed=false,dry=false,checked=false;
  let invariant=m.jacobi,joined=initial.pastMoon||m.re>1e8,cutoff=null;
  const t0=max(0,s.t),start=t0,second=t0+c.delay;
  const queue=[{id:'A',t:start,vector:[c.dv,c.normal,c.radial],tli:initial.tli},
    {id:'B',t:second,vector:[c.trimDv,c.trimNormal,c.trimRadial],tli:false}].filter(b=>norm(b.vector)>1e-9);
  let end=t0+8*DAY;
  function save(){
    const prev=path.at(-1);
    if(!prev||prev.t!==s.t)path.push({...s});
  }
  function fire(id,command,dir,body){
    const acc=min(ACC,MAX/(DRY+prop()));
    const planned=min(command,max(0,budget-dv));
    const burn={id,command,body,dir,origin:point(),end:null,duration:0,dv:0,
      peakThrust:planned>0?(DRY+prop())*acc:0};
    burns.push(burn);
    if(!planned){burn.end=point();dry=true;return;}
    active={burn,acc,until:s.t+planned/acc,planned,u:scale(dir,acc),before:dv};
  }
  function cut(){
    const {burn,before,planned}=active;
    burn.end=point();burn.duration=s.t-burn.origin.t;burn.dv=dv-before;
    if(burn.id==='A')cutoff=burn.end;
    if(planned<burn.command-1e-6&&burn.dv>=planned-1e-6)dry=true;
    invariant=m.jacobi;active=null;
  }
  function horizon(){
    // An uncommanded low, closed orbit is charted for a revolution. Never
    // truncate ahead of a requested burn, never infer an eventual return.
    if(active||queue.length||s.t<start)return;
    const lunar=m.rm<5e6,r=lunar?m.rm:m.re,speed=lunar?m.speedM:m.speed,mu=lunar?MM:ME;
    const a=1/(2/r-speed*speed/mu);
    if(a>0&&a<1e7&&r<1.5e7)end=min(end,s.t+2*Math.PI*sqrt(a*a*a/mu));
  }
  if(c.brake&&initial.braking){
    if(queue[0]?.id==='A')return {reason:'overlap'};
    checked=true;
    fire('C',initial.braking.dv,initial.braking.dir,'earth');
  }
  save();horizon();
  while(!stop&&s.t<end-1e-7&&steps<16000*ref){
    if(!active&&queue.length&&s.t>=queue[0].t-1e-7){
      const b=queue.shift(),f=frameAt(s,b.tli);
      if(!f){stop='axis';break;}
      const [a,n,r]=b.vector;
      const dir=unit(add(add(scale(f.a,a),scale(f.n,n)),scale(f.r,r)));
      fire(b.id,norm(b.vector),dir,f.body);save();horizon();
    }
    const u=active?.u??ZERO;
    const dynamic=.008*sqrt(min(m.re**3/ME,m.rm**3/MM));
    if(active&&queue[0]&&active.until>queue[0].t+1e-7){stop='overlap';break;}
    const h=min(end-s.t,(active?.until??queue[0]?.t??Infinity)-s.t,
       min(active?2:300,dynamic,.04*m.rm/max(1,m.speedM),.04*m.re/max(1,m.speed))/ref);
    let next=stepNav22(s,h,u),v=metrics(next),event='';
    if(!(next.t>s.t&&finite(v.jacobi))){stop='numeric';break;}
    // Bound the search by a radial minimum inside the step. A grazing
    // collision or brake gate can be crossed twice between the endpoints.
    const braking=c.brake&&!checked&&joined&&m.re>PARK&&s.t>start;
    const gates=[['rm','mr',RM+WHEEL,'impact'],['re','er',braking?PARK:ENTRY,braking?'brake':'entry']];
    for(const [key,rate,radius,id] of gates){
      const turn=m[rate]<0&&v[rate]>=0;
      let peri=null;
      if(turn&&(key==='rm'||m[key]-radius<h*(m.speed+100))){
        peri=root(s,next.t-s.t,u,rate,0,true);
        const q=metrics(peri);
        if(key==='rm'&&q.rm<closest.moonAlt+RM&&q.rm>=radius){
          const cost=active?active.acc*(peri.t-s.t):0;
          closest=fix(peri,q,max(0,(DRY+prop())*Math.exp(-cost/EXHAUST)-DRY));
        }
      }
      if(m[key]>radius&&(v[key]<=radius||peri&&metrics(peri)[key]<=radius)){
        next=root(s,(peri??next).t-s.t,u,key,radius,false);v=metrics(next);event=id;
      }else if(key==='re'&&turn&&joined&&m.re<1e8&&m.re>ENTRY&&v.re>ENTRY){
        next=peri??root(s,next.t-s.t,u,rate,0,true);v=metrics(next);event='miss';
      }
    }
    if(active){
      dv=min(budget,active.before+min(active.planned,active.acc*(next.t-active.burn.origin.t)));
    }else maxDrift=max(maxDrift,abs(v.jacobi-invariant));
    s=next;m=v;steps++;
    if(m.re>1e8)joined=true;
    if(m.rm<closest.moonAlt+RM)closest=point();
    if(event||steps%(8*ref)===0||s.t>=end-1e-7||active&&s.t>=active.until-1e-7)save();
    if(active&&s.t>=active.until-1e-7){cut();horizon();}
    if(event==='brake'){
      checked=true;
      const b=!active&&brake(s);
      if(b)fire('C',b.dv,b.dir,'earth');
      else missed=true;
    }else if(event==='entry'){entry=point();stop='entry';}
    else if(event)stop=event;
  }
  if(active)cut();
  if(!stop)stop=s.t<end-1e-7?'limit':'horizon';
  save();
  const final=point();
  const spent=fuel-final.prop;
  const target=entry&&joined&&(initial.pastMoon||closest.moonAlt+RM<=SOI);
  const paid=initial.pastBrake||burns.some(b=>b.id==='C'&&b.dv>=b.command-1e-6);
  const corridor=!!(target&&paid&&entry.gamma> -2&&entry.gamma< -.5&&entry.earthSpeed<8100);
  const direct=!!(target&&!paid&&entry.gamma> -8&&entry.gamma< -4);
  const reserveMargin=final.prop-initial.reserve;
  return {reason:'',stop,origin,final,closest,entry,path,burns,steps,maxDrift,
    cutoff:cutoff??origin,spent,budget,dv,dry,reserveMargin,missed,
    corridor,direct,paid,joined,remaining:budget-dv,encounter:closest.moonAlt+RM<SOI,
    pending:queue.map(b=>b.id),entryStudy:!!(corridor&&reserveMargin>=-1e-6&&!dry&&!missed)};
}
