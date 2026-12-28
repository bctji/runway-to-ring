// Terminal flight of the two fictional Gateway deliveries. SI. Angles in
// radians. The deck is a rotating cylinder. The delivered load is separate
// from the fuel used to fly the vehicle. MIT.
import {DT,RING} from './core.js';
import {DECK_S} from './ring-land.js';

const R=RING.floor, W=RING.spin;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const stick=x=>Number.isFinite(x)?clamp(x,-1,1):0;
const rate=(x,to,change)=>x+clamp(to-x,-change,change);
const DEG=Math.PI/180;
export const STANDS18=Object.freeze({
  tanker:Object.freeze({id:181,label:'T1',kind:'tanker',callsign:'Brine 18',sectorS:50,s:DECK_S+50,c:-170,radius:15,
    dry:14700,prop:6000,payload:16000,thrust:688000,exhaust:3340,flow:640,area:17}),
  cargo:Object.freeze({id:182,label:'C2',kind:'cargo',callsign:'Freight 22',sectorS:130,s:DECK_S+130,c:-170,radius:15,
    dry:9700,prop:3300,payload:6000,thrust:355000,exhaust:3220,flow:240,area:20})
});
export const FOOT18=Object.freeze([[-1,-1],[-1,1],[1,-1],[1,1]].map(Object.freeze));
export const shoe18=g=>[1.85+2.25*g,-6.1-3.4*g];
export const STRUT18=9.5;
const DEGREE_LIMIT=22*DEG;
const WASH_SEED=Object.freeze({dust:13,water:38});
export const RAIL18=Object.freeze({r:13,h:1.56});

export function initial18(kind,mode){
  const b=STANDS18[kind];
  const tanker=kind==='tanker',h=tanker?424:375,x=tanker?31:16,z=tanker?-31:-43;
  // Boundary condition at handover above the Ring's atmosphere. These are
  // measured velocities in the co-rotating basis, not arc derivatives.
  return {kind,mode,id:b.id,callsign:b.callsign,stand:b.label,phase:'held',reason:'Awaiting approach clearance',visible:false,
    sectorS:b.sectorS+x,s:b.s+x,c:b.c+z,h,vsAlong:tanker?-3.3:-1.5,vsAcross:tanker?2.8:3.5,vh:tanker?-21.5:-16,
    tiltS:0,tiltC:0,gear:0,locked:false,thrust:0,command:0,force:0,starts:0,ignition:0,lit:false,
    age:0,clock:0,prop:b.prop,burned:0,payload:b.payload,delivered:0,dry:b.dry,mass:b.dry+b.prop+b.payload,
    distance:Math.hypot(x,z),clearance:h-7.45,goArounds:0,clearTicks:0,blockedTicks:0,divert:false,
    contact:null,supported:false,groundTime:0,link:0,flow:0,ready:false,damage:false,airDensity:0,
    surface:{...WASH_SEED,dustLifted:0,waterLifted:0,dustCloud:0,waterCloud:0,wash:0}};
}

// Local mesh axes X along, Y up, Z across. Tilt is a shortest rotation of
// the thrust axis. Return orthonormal columns in the same moving basis.
export function basis18(q){
  const a=Math.hypot(q.tiltS,q.tiltC), k=a?Math.sin(a)/a:1;
  const x=q.tiltS*k,z=q.tiltC*k,y=Math.cos(a),d=1/(1+y);
  return [[1-x*x*d,-x,-x*z*d],[x,y,z],[-x*z*d,-z,1-z*z*d]];
}
export function point18(q,b,x,y,z){
  const dx=b[0][0]*x+b[1][0]*y+b[2][0]*z;
  const dy=b[0][1]*x+b[1][1]*y+b[2][1]*z;
  const dz=b[0][2]*x+b[1][2]*y+b[2][2]*z;
  const r=R-q.h-dy;
  return [q.s+R*Math.atan2(dx,r),q.c+dz,R-Math.hypot(r,dx)];
}
function lowest(q){
  const b=basis18(q),[d,y]=shoe18(q.gear);
  let gap=Infinity,edge=0,first=-1;
  const target=STANDS18[q.kind];
  for(let i=0;i<4;i++){
    const [u,v]=FOOT18[i];
    const [s,c,h]=point18(q,b,d*u,y,d*v);
    if(h<gap){first=i;gap=h;}
    edge=Math.max(edge,Math.hypot(s-target.s,c-target.c));
  }
  // A stowed leg does not support a vehicle through the engine bells.
  const bell=point18(q,b,0,-7.45,0)[2];
  return {gap:Math.min(gap,bell),first:bell<gap?-1:first,edge};
}

function atmosphere(q,airAt){
  const air=q.h<300?airAt?.(q.sectorS,q.c,q.h):null;
  const rho=Number.isFinite(air?.rho)?clamp(air.rho,0,2):0;
  q.airDensity=rho;
  const a=q.vsAlong-(air?.along||0),b=q.vsAcross-(air?.across||0),v=q.vh-(air?.up||0);
  const k=-.5*rho*STANDS18[q.kind].area*Math.hypot(a,b,v)/q.mass;
  return [k*a,k*v,k*b];
}

// +h is inward, u is tangential speed relative to the deck at radius r.
// For inertial angular velocity W+u/r, radial acceleration is h''+r(W+u/r)^2,
// tangential is u'-(2W+u/r)h'. Gravity is common to ship and station.
export function free18(q){
  const r=R-q.h,a=q.vsAlong/r;
  return [(2*W+a)*q.vh,-r*(W+a)**2,0];
}
function steer(q,xAim,zAim){
  const limit=Math.max(1,Math.hypot(xAim,zAim)/DEGREE_LIMIT);
  const dx=xAim/limit-q.tiltS,dz=zAim/limit-q.tiltC;
  const step=Math.min(1,DT*32*DEG/(Math.hypot(dx,dz)||1e-12));
  q.tiltS+=step*dx;q.tiltC+=step*dz;
}
function guidance(q,command,air){
  const b=STANDS18[q.kind],p=free18(q);
  const x=(b.s-q.s)*(1-q.h/R),z=b.c-(q.divert?59:0)-q.c;
  const h=Math.max(0,q.h-STRUT18),hold=q.phase==='go-around';
  // A braking envelope, followed by an exponential flare with finite sink.
  const tanker=q.kind==='tanker';
  const sink=Math.min(tanker?23:17,Math.sqrt(3.9*h+.36),.40*h+(tanker?.40:.48));
  let vs=clamp(.39*x,-7,7),vc=clamp(.39*z,-7,7);
  let vh=hold?clamp((92-h)*.46,-12,9):-sink;
  const manual=q.mode==='manual'&&!hold&&!q.divert;
  if(q.mode==='assist'&&!hold&&!q.divert){
    const right=stick(command.across),forward=stick(command.along);
    const speed=2.35/Math.max(1,Math.hypot(forward,right));
    vs+=speed*forward;vc+=speed*right;
    vh+=3*stick(command.lift);
  }
  const ax=clamp((vs-q.vsAlong)*.92,-3.4,3.4)-p[0]-air[0];
  const az=clamp((vc-q.vsAcross)*.92,-3.4,3.4)-air[2];
  const ay=clamp((vh-q.vh)*2.23,-4.5,7.5)-p[1]-air[1];
  const lateral=Math.hypot(ax,az),gain=Math.atan2(lateral,Math.max(.5,ay))/(lateral||1);
  const xAim=manual?stick(command.along)*DEGREE_LIMIT:ax*gain;
  const zAim=manual?stick(command.across)*DEGREE_LIMIT:az*gain;
  steer(q,xAim,zAim);
  q.aimVh=vh;q.aimAlong=vs;q.aimAcross=vc;
  const need=q.mass*ay/(b.thrust*Math.cos(Math.hypot(q.tiltS,q.tiltC)));
  const wanted=manual&&Number.isFinite(command.throttle)?command.throttle:need;
  q.command=command.cut||q.prop<=0||wanted<=0?0:clamp(wanted,.21,1);
  if(!hold)q.phase=h<30?'final':h<128?'braking':'inbound';
  if(q.prop<=0)q.reason='Landing propellant exhausted';
  if(!q.locked){
    const lower=command.gear??h<103;
    q.gear=rate(q.gear,lower?1:0,DT/2.8);
    q.locked=q.gear===1;
  }
}

function engine(q){
  const b=STANDS18[q.kind];
  if(q.command===0){q.lit=false;q.ignition=0;}
  if(q.command>0&&!q.lit){
    if(q.starts<3){q.starts++;q.lit=true;q.ignition=.26;}
    else q.reason='Ignition cartridges exhausted';
  }
  const goal=q.lit&&q.ignition<=0?q.command:0;
  q.ignition=Math.max(0,q.ignition-DT);
  const actual=rate(q.thrust,goal,DT*(goal?1.7:5));
  const used=Math.min(q.prop,b.thrust*actual*DT/b.exhaust);
  q.thrust=used*b.exhaust/DT/b.thrust;
  q.force=q.thrust*b.thrust;
  q.prop-=used;q.burned+=used;q.mass=q.dry+q.prop+q.payload;
  return used;
}

function wash(q,dt){
  const m=q.surface;
  // Only the finite material at this stand can be entrained. Never create
  // more feedstock after a go-around, a second eye or a paused frame.
  const hit=clamp(1-(q.h-7.45)/25,0,1)*clamp(1-q.distance/22,0,1);
  m.wash=q.force/350000*hit*hit*Math.min(1,q.airDensity/1.15);
  const d=Math.min(m.dust,dt*8*m.wash),w=Math.min(m.water,dt*16*m.wash);
  m.dust-=d;m.dustLifted+=d;m.water-=w;m.waterLifted+=w;
  m.dustCloud=m.dustCloud*Math.exp(-dt/1.22)+d;
  m.waterCloud=m.waterCloud*Math.exp(-dt/.62)+w;
  if(m.dustCloud<1e-6)m.dustCloud=0;
  if(m.waterCloud<1e-6)m.waterCloud=0;
}

function touch(q,p,foot,at,obstacle){
  const b=STANDS18[q.kind],f=obstacle?.fraction??clamp(p.clearance/(p.clearance-foot.gap||1),0,1);
  for(const k of ['s','c','h','vsAlong','vsAcross','vh','tiltS','tiltC','gear']){
    q[k]=p[k]+(q[k]-p[k])*f;
  }
  q.locked=q.gear===1;
  q.sectorS=q.s-DECK_S;
  q.distance=Math.hypot(q.s-b.s,q.c-b.c);
  const here=lowest(q),sink=-q.vh,slip=Math.hypot(q.vsAlong,q.vsAcross);
  const angle=Math.hypot(q.tiltS,q.tiltC);
  if(!obstacle)q.h-=here.gap;
  q.clearance=obstacle?here.gap:0;
  const shoeSink=(p.clearance-foot.gap)/DT;
  const hard=obstacle?'Strike on '+obstacle.name:here.first<0?'Engine strike':!q.locked?'Legs not locked':Math.max(shoeSink,sink)>1.9?'Excessive sink':
    slip>1.3?'Excessive drift':angle>4*DEG?'Outside leg attitude limit':'';
  const miss=q.phase==='go-around'?'Contact during rejected approach':
    q.divert?'Diversion to reserve apron':here.edge+.62>b.radius?'Feet outside stand':
    q.distance>3?'Out of coupler reach':'';
  q.contact={time:at-(1-f)*DT,fraction:f,s:q.s,c:q.c,h:q.h,sink,shoeSink,slip,angle,
    leg:obstacle?-1:here.first,object:obstacle?.name??'deck',
    farthestFoot:here.edge,locked:q.locked,prop:p.prop+(q.prop-p.prop)*f,stand:b.label,miss};
  q.reason=hard||miss;
  q.phase=hard?'impact':'settling';q.damage=!!hard;
  q.command=0;q.lit=false;q.ignition=0;
  q.vh=0;
  if(hard){
    // An impact ends thrust at the contact instant. Return the unused
    // fraction of the last interval, never the already consumed propellant.
    q.burned-=q.contact.prop-q.prop;q.prop=q.contact.prop;q.mass=q.dry+q.prop+q.payload;
    q.thrust=q.force=q.vsAcross=q.vsAlong=0;
  }
  q.groundTime=(1-f)*DT;
}

const state18=q=>({s:q.s,c:q.c,h:q.h,vsAlong:q.vsAlong,vsAcross:q.vsAcross,vh:q.vh,prop:q.prop,
  tiltS:q.tiltS,tiltC:q.tiltC,gear:q.gear,clearance:q.clearance});
function integrate(q,prev,drag,at,obstruction,used){
  const push=q.force/(q.mass+.5*used),axis=basis18(q)[1];
  const f=drag.map((d,i)=>d+axis[i]*push);
  const [a,b]=free18(q);
  const mid={h:q.h+q.vh*DT*.5,vsAlong:q.vsAlong+(a+f[0])*DT*.5,vh:q.vh+(b+f[1])*DT*.5};
  const [s,h]=free18(mid);
  q.s+=DT*mid.vsAlong*R/(R-mid.h);
  q.c+=DT*(q.vsAcross+.5*f[2]*DT);q.h+=DT*mid.vh;
  q.vsAlong+=DT*(s+f[0]);q.vsAcross+=DT*f[2];q.vh+=DT*(h+f[1]);
  q.sectorS=q.s-DECK_S;
  q.distance=Math.hypot(q.s-STANDS18[q.kind].s,q.c-STANDS18[q.kind].c);
  const foot=lowest(q);
  q.clearance=foot.gap;
  const impact=obstruction(q);
  const first=impact&&(foot.gap>0||impact.fraction<=prev.clearance/(prev.clearance-foot.gap));
  if(first||foot.gap<=0)touch(q,prev,foot,at,first?impact:null);
  wash(q,q.damage?DT*q.contact.fraction:DT);
}

export function fly18(q,cmd,airAt,at,obstruction){
  const prev=state18(q),drag=atmosphere(q,airAt);
  guidance(q,cmd,drag);
  integrate(q,prev,drag,at,obstruction,engine(q));
}

// Outbound handover covers this station and its walls. A 16 m bounding
// sphere encloses every part of the booster. The vehicle must coast clear
// of the whole outer face including a further six metres of separation.
export const EXIT18=RING.width/2+22;
export function coast18(q){
  const r=R-q.h,u=W*r+q.vsAlong;
  if(q.vsAcross>=0)return null;
  const seconds=Math.max(0,(EXIT18+q.c)/(-q.vsAcross));
  const radius=Math.hypot(r-seconds*q.vh,seconds*u);
  // Free inertial flight in vacuum. Distance to the spin axis is convex,
  // so the worst radial clearance is at one of the two endpoints.
  const minimumHeight=R-Math.max(r,radius);
  return {seconds,minimumHeight,margin:minimumHeight-424-16};
}

export function climb18(q,airAt,at,obstruction,stop=false){
  const prev=state18(q),drag=atmosphere(q,airAt),b=STANDS18[q.kind],p=free18(q),d=q.departure;
  const coast=q.h>=462?coast18(q):null;
  if(!d.cutCommand&&coast&&coast.margin>=8)d.cutCommand=at;
  if(stop||d.cutCommand)q.command=0;
  else{
    // Launch vertically. Start translating toward the open side only
    // above the service yard. Compensate the spin throughout powered flight.
    const h=q.h-STRUT18;
    q.aimVh=22;q.aimAlong=clamp(.55*(b.s-q.s),-3,3);q.aimAcross=h>=100?-22:0;
    const ax=clamp((q.aimAlong-q.vsAlong)*.86,-3,3)-p[0]-drag[0];
    const az=clamp((q.aimAcross-q.vsAcross)*1.1,-2.25,2.25)-drag[2];
    const ay=clamp((q.aimVh-q.vh)*1.55,-3.5,5.6)-p[1]-drag[1];
    const lateral=Math.hypot(ax,az),gain=h<1?0:Math.atan2(lateral,ay)/(lateral||1);
    steer(q,ax*gain,az*gain);
    if(h>34){q.locked=false;q.gear=rate(q.gear,0,DT/2.8);}
    q.command=clamp(q.mass*ay/(b.thrust*Math.cos(Math.hypot(q.tiltS,q.tiltC))),.21,1);
  }
  const used=engine(q);
  if(q.supported){
    if(stop||q.force/(q.mass+.5*used)+p[1]+drag[1]<=0){
      q.groundTime+=DT;wash(q,DT);return;
    }
    q.supported=false;q.phase='climb';q.contact=null;d.liftTime=at-DT;d.liftProp=prev.prop;
  }
  if(d.cutCommand&&!q.thrust&&!d.cutTime){
    d.cutTime=at-DT;d.cutProp=q.prop;d.cold=coast18(q);q.phase='coast';
  }
  integrate(q,prev,drag,at,obstruction,used);
}

export function ground18(q){
  q.groundTime+=DT;
  if(q.phase==='settling'){
    // Shutdown takes finite time. Four damped landing struts finish taking
    // the load and dissipate sideways motion before enabling the umbilical.
    engine(q);
    q.tiltS=rate(q.tiltS,0,.12*DT);q.tiltC=rate(q.tiltC,0,.12*DT);
    const load=Math.max(0,-free18(q)[1]-q.force/q.mass);
    const speed=Math.hypot(q.vsAlong,q.vsAcross);
    const k=Math.max(0,1-.59*load*DT/(speed||1e-12));
    q.s+=q.vsAlong*(1+k)*DT*.5*R/(R-q.h);q.c+=q.vsAcross*(1+k)*DT*.5;
    q.vsAlong*=k;q.vsAcross*=k;
    q.sectorS=q.s-DECK_S;
    q.distance=Math.hypot(q.s-STANDS18[q.kind].s,q.c-STANDS18[q.kind].c);
    const incidence=lowest(q);
    q.h-=incidence.gap;
    if(!speed&&!q.thrust&&!q.tiltS&&!q.tiltC&&q.groundTime>=1.5){
      q.supported=true;
      if(!q.reason&&(q.distance>3||incidence.edge+.62>STANDS18[q.kind].radius))q.reason='Stopped outside service envelope';
      if(q.reason)q.phase='missed';
      else q.phase='connecting';
    }
  }
  wash(q,DT);
}
