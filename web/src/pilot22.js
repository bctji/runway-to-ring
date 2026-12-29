// Web 22, pilotable local lunar arrival. The caller owns any journey before
// and after this leg. No forecast advances that journey or this vehicle. MIT.
import {CAP,DRY,MAX,EXHAUST} from './lunar-dynamics19.js';
import {height21,clamp,RANGE} from './moon21-world.js';
import {LIMIT22,footprint22,survey22,contact22} from './pilot22-ground.js';
import {move22,gravity22,H22,GATE22} from './pilot22-motion.js';
export {guide22,H22,GATE22} from './pilot22-motion.js';
export {LIMIT22,survey22} from './pilot22-ground.js';

const {abs,max,min,hypot,sqrt}=Math;
const up=Math.PI/2;
const finite=(n,fallback=0)=>Number.isFinite(n)?n:fallback;
const signed=['forward','right','vertical','turn','pitch','roll'];
const stations=[[70,20],[-60,-20],[50,-30],[0,0]];

// Samples from the 19 full-tank landing at nominal contact minus 32 s,
// projected into the tangent of the actual wheel support. See fixture tests.
const samples={
  near:{x:-213.2709882553,y:286.2401935975,vx:19.759119825,vy:-24.586172795,
    pitch:.612362549,nozzle:1.339000961,throttle:.203330442,prop:14058.490801269},
  far:{x:-213.262459837,y:286.336305349,vx:19.758328245,vy:-24.594862035,
    pitch:.61219208,nozzle:1.339090297,throttle:.203357266,prop:14058.132231809},
};

function notice(s,code) {
  s.note=code;
  s.noticeUntil=s.elapsed+3;
}

function retarget(s,x,z) {
  s.target={x,z};
  s.siteSurvey=survey22(s.site,x,z,s.structures);
}

export function create22(o={}) {
  const site=o.site==='far'?'far':'near';
  const pilot=['manual','assist','crew'].includes(o.pilot)?o.pilot:'crew';
  const situated=o.landed||['x','y','z','vx','vy','vz'].some(k=>Number.isFinite(o[k]));
  const sample=situated?{}:samples[site];
  const prop=clamp(finite(o.prop,samples[site].prop),0,CAP);
  const gear=clamp(finite(o.gear,1),0,1);
  const throttle=clamp(finite(o.throttle,sample.throttle??0),0,1);
  const x=finite(o.x,sample.x??0),z=finite(o.z);
  const s={
    site,structures:Array.isArray(o.structures)?o.structures.map(p=>({...p})):[],x,z,y:finite(o.y,sample.y??(height21(x,z,site)+3)),
    vx:finite(o.vx,sample.vx??0),vy:finite(o.vy,sample.vy??0),vz:finite(o.vz),
    pitch:finite(o.pitch,sample.pitch??0),yaw:finite(o.yaw),roll:finite(o.roll),
    pitchRate:finite(o.pitchRate),yawRate:finite(o.yawRate),rollRate:finite(o.rollRate),
    prop,initialProp:prop,spent:0,throttle:prop?throttle:0,throttleCommand:throttle,
    gear,gearDown:gear>.5,nozzle:clamp(finite(o.nozzle,sample.nozzle??up),0,up),
    gimbalPitch:0,gimbalYaw:0,rcs:0,thrust:prop?MAX*throttle:0,flow:prop?MAX*throttle/EXHAUST:0,
    ax:0,ay:0,az:0,dv:0,mainImpulse:0,jetImpulse:0,
    mode:'flying',phase:pilot==='crew'?'approach':pilot,pilot,elapsed:0,remainder:0,
    guard:o.guard!==false,taken:false,guardLost:false,guardProof:null,nextScan:0,
    reason:'',note:'',noticeUntil:0,hold:{x,z,y:0},onSupport:false,contact:null,
    previousContact:null,gate:null,launchArmed:false,braking:false,compress:[0,0,0],station:-1,
  };
  retarget(s,finite(o.target?.x),finite(o.target?.z));
  if(o.landed) {
    s.vx=s.vy=s.vz=0;
    if(!Number.isFinite(o.y))s.y-=footprint22(s).low;
    const q=footprint22(s);
    if(abs(q.first.gap)>.001)throw new RangeError('Unsupported landing exercise');
    settle(s,q);
  } else if(s.phase==='approach'&&s.siteSurvey.hazard) {
    hold(s,'hold');notice(s,'unsafe');
  }
  return s;
}

function hold(s,phase) {
  s.launchArmed=phase==='launch';
  if(s.launchArmed)s.gate=null;
  const floor=height21(s.x,s.z,s.site)+3;
  const height=phase==='launch'?GATE22+3:phase==='abort'?45:phase==='lift'?20:2;
  s.hold={x:s.x,z:s.z,y:max(floor+height,phase==='abort'?s.y+12:s.y)};
  s.phase=phase==='lift'?'abort':phase;
}

function control(s,id) {
  s.pilot=id;
  s.phase=id==='crew'?'approach':id;
  if(id==='crew'){s.gearDown=true;s.launchArmed=false}
  if(id==='manual')s.throttleCommand=s.throttle;
}

// An accepted action changes intent. Motion and consumption occur in step22.
export function action22(s,command) {
  const id=typeof command==='string'?command:command?.id;
  if(s.mode==='crashed')return false;
  if(id==='guard') {
    s.guard=!s.guard;
    if(!s.guard&&s.taken){
      s.taken=false;
      if(s.mode==='flying')control(s,s.pilot);
    }
    s.guardLost=false;s.nextScan=0;
    notice(s,s.guard?'armed':'off');
    return true;
  }
  if(s.taken&&s.mode==='flying')return false;
  if(id==='crew'&&s.siteSurvey.hazard){notice(s,'unsafe');return false}
  if(id==='home'||id==='next'||id==='target') {
    if(id==='target') {
      const {x,z}=command;
      if(!Number.isFinite(x)||!Number.isFinite(z)||hypot(x,z)>RANGE)return false;
      retarget(s,x,z);
    } else if(id==='next'){
      s.station=(s.station+1)%stations.length;
      retarget(s,...stations[s.station]);
    } else {
      s.station=-1;retarget(s,0,0);
    }
    if(s.phase==='approach'&&s.siteSurvey.hazard)hold(s,'hold');
    notice(s,s.siteSurvey.hazard?'unsafe':id==='next'?'survey':id);
    return true;
  }
  if(s.mode==='landed') {
    if(!['lift','launch','abort'].includes(id))return false;
    if(!s.prop){notice(s,'dry');return false}
    s.mode='flying';s.taken=false;s.guardLost=false;s.previousContact=s.contact;s.contact=null;
  } else if(s.mode==='departed') {
    if(!['crew','manual','assist','abort','hover'].includes(id))return false;
    s.mode='flying';s.taken=false;
  }
  s.nextScan=0;
  if(id==='gear') {
    if(s.onSupport)return false;
    s.gearDown=!s.gearDown;
    notice(s,s.gearDown?'down':'up');return true;
  }
  if(['manual','assist','crew'].includes(id)) {
    control(s,id);notice(s,id);return true;
  }
  if(['hover','lift','launch','abort'].includes(id)){
    control(s,'crew');
    hold(s,id==='hover'?'hold':id);
    notice(s,id==='hover'?'hold':id==='lift'?'abort':id);
    return true;
  }
  return false;
}

function shut(s) {
  s.braking=false;
  s.throttle=s.throttleCommand=s.thrust=s.rcs=s.flow=0;
  s.ax=s.ay=s.az=0;
}

function settle(s,q) {
  const c=contact22(s,q);
  s.contact=c;
  s.launchArmed=false;
  s.reason=c.reason;
  s.onSupport=!c.reason;
  s.mode=s.phase=c.reason?'crashed':'landed';
  if(!c.reason){
    // Inelastic stop on the struts. The record retains the pre-impact
    // velocities and individual wheel gaps instead of overwriting evidence.
    s.y-=c.drop;
    s.compress=[...c.compress];
    s.vx=s.vy=s.vz=s.pitchRate=s.yawRate=s.rollRate=0;
  }
  shut(s);
  notice(s,c.reason||'landed');
}

function nearSurface(s) {
  return s.y-height21(s.x,s.z,s.site)<24;
}

function crossed(s) {
  return s.launchArmed&&s.vy>0&&abs(s.pitch)<=LIMIT22.pitch&&abs(s.roll)<=LIMIT22.bank&&
    s.y-height21(s.x,s.z,s.site)-3>=GATE22;
}

function during(s,input,h) {
  let n=move22(s,input,h);
  if(n.onSupport) {
    if(!n.prop) {
      n.mode=n.phase='landed';n.launchArmed=false;n.contact=n.previousContact;shut(n);notice(n,'dry');
    }
    return n;
  }
  const collision=nearSurface(n)&&footprint22(n).first.gap<=0;
  const exit=!collision&&crossed(n);
  if(collision||exit){
    // Resolve the actual threshold within the accepted step. Recompute
    // force, gas and fuel on each discarded copy, then accept only once.
    let lo=0,hi=h;
    for(let i=0;i<21;i++){
      const mid=(lo+hi)/2,temp=move22(s,input,mid);
      if(collision ? !temp.onSupport&&footprint22(temp).first.gap<=0 : crossed(temp))hi=mid;
      else lo=mid;
    }
    n=move22(s,input,hi);
    if(collision)settle(n,footprint22(n));
    else {
      const {x,y,z,vx,vy,vz,elapsed,prop,yaw,pitch,roll}=n;
      n.gate={x,y,z,vx,vy,vz,elapsed,prop,yaw,pitch,roll};
      n.launchArmed=false;
      n.mode=n.phase='departed';notice(n,'departed');
    }
  } else if(s.prop&&!n.prop)notice(n,'dry');
  else if(n.phase==='abort'&&abs(n.y-n.hold.y)<.16&&hypot(n.vx,n.vy,n.vz)<.22) {
    n.phase='hold';notice(n,'hold');
  }
  return n;
}

function fly(s,input) {
  const pieces=nearSurface(s)?max(1,Math.ceil(hypot(s.vx,s.vz)*H22/.24)):1;
  for(let i=0;i<pieces&&s.mode==='flying';i++)s=during(s,input,H22/pieces);
  return s;
}

// Simple distance indicator. Conservative vertical spool delay, local g,
// ideal direction at full force. A positive value is not landing credit.
// The Guard tests contact on the real nonlinear dynamics separately.
function envelope(s,agl) {
  const gravity=-gravity22(s).ay;
  const mass=DRY+s.prop,twr=MAX/(mass*gravity);
  const sink=max(0,-s.vy), delay=max(0,1-s.throttle)/1.65;
  const dv=EXHAUST*Math.log1p(s.prop/DRY);
  const q=sink+gravity*delay;
  const stop=sink*delay+.5*gravity*delay**2+q*q/(2*gravity*(twr-1));
  const eta=(s.vy+sqrt(max(0,s.vy*s.vy+2*gravity*max(0,agl))))/gravity;
  return {gravity,hover:1/twr,twr,stop,margin:agl-stop,eta,dv};
}

export function describe22(s) {
  const ground=height21(s.x,s.z,s.site);
  const q=footprint22(s);
  const agl=max(0,q.first.gap);
  const e=envelope(s,agl);
  const risk=s.guardLost?'unreachable':s.taken?'takeover':
    s.mode==='flying'&&(e.margin<0||!s.prop||s.siteSurvey.hazard)?'unsafe':'';
  return {...e,agl,ground,risk,thrust:s.thrust,flow:s.flow,
    speed:hypot(s.vx,s.vy,s.vz),horizontal:hypot(s.vx,s.vz),
    slope:s.siteSurvey.slope,hazard:s.siteSurvey.hazard,
    range:hypot(s.x-s.target.x,s.z-s.target.z),
  };
}

function probe(s,input,ticks) {
  let n={...s};
  for(let i=0;i<ticks&&n.mode==='flying';i++)n=fly(n,input);
  return n;
}
function outcome(n) {
  return {mode:n.mode,elapsed:n.elapsed,prop:n.prop,reason:n.reason,contact:n.contact};
}

// The unprotected branch uses held pilot inputs and the current valve.
// Only an actual predicted loss authorizes intervention. A failed candidate
// still gets a best effort flare, never flight or touchdown credit.
function guard22(s,input) {
  if(!s.guard||s.taken||s.onSupport||s.elapsed+1e-9<s.nextScan)return;
  const e=envelope(s,s.y-3-height21(s.x,s.z,s.site));
  if(e.eta>5&&e.margin>22&&s.prop)return;
  s.nextScan=s.elapsed+.24;
  const ticks=clamp(Math.ceil(1.4*e.stop/max(1,-s.vy)/H22),220,1300);
  const loss=probe(s,input,ticks);
  if(loss.mode!=='crashed')return;
  const candidate={...s,taken:true,gearDown:true,phase:'approach',launchArmed:false};
  if(candidate.siteSurvey.hazard)retarget(candidate,0,0);
  const recovery=probe(candidate,{},2500);
  const lost=recovery.mode!=='landed';
  const proof={elapsed:s.elapsed,x:s.x,y:s.y,z:s.z,prop:s.prop,
    vx:s.vx,vy:s.vy,vz:s.vz,gravity:e.gravity,margin:e.margin,
    loss:outcome(loss),recovery:outcome(recovery)};
  Object.assign(s,candidate,{guardLost:lost,guardProof:proof});
  notice(s,lost?'unreachable':'takeover');
}

function tick(s,input) {
  if(!s.taken){
    if(Number.isFinite(input.throttle)&&s.pilot!=='manual')control(s,'manual');
    else if(s.pilot==='crew'&&(input.brake||signed.some(k=>abs(finite(input[k]))>.001)))control(s,'assist');
  }
  guard22(s,input);
  Object.assign(s,fly(s,input));
  if(s.mode!=='flying')s.remainder=0;
}

export function step22(s,input={},dt=H22) {
  if(!Number.isFinite(dt)||dt<0||dt>.10000001)throw new RangeError('Lunar step outside [0,0.1] s');
  if(s.mode!=='flying'||!dt)return s;
  s.remainder+=dt;
  while(s.remainder+1e-10>=H22&&s.mode==='flying'){
    s.remainder=max(0,s.remainder-H22);
    tick(s,input);
  }
  return s;
}

export function predict22(s,input={},seconds=45) {
  const copy=JSON.parse(JSON.stringify(s));
  if(copy.mode!=='flying')return copy;
  const time=clamp(finite(seconds),0,180)+copy.remainder;
  const ticks=Math.floor((time+1e-10)/H22);
  copy.remainder=max(0,time-ticks*H22);
  for(let i=0;i<ticks&&copy.mode==='flying';i++)tick(copy,input);
  return copy;
}
