// Prairie Flyer · a fictional trainer and strip inside the family PC.
// Axes are metres right, up, along the runway. All angles are radians.
// This aircraft owns no part of the outside flight or the RC model. MIT.
const {sin,cos,min,max,abs,PI,exp,atan2}=Math;
const clamp=(x,lo,hi)=>max(lo,min(hi,x));
const stick=x=>Number.isFinite(x)?clamp(x,-1,1):0;
const mass=690,g=9.81,wing=15.5,density=1.18,trimPower=.27;
const threshold=-480,aim=120,trimGamma=-.055;
export const field24=Object.freeze({halfWidth:22,length:1210,aim,threshold,eye:1.87});
export const courses24=Object.freeze([
  Object.freeze({x:-3.7,wind:0,heading:0}),
  Object.freeze({x:1.3,wind:2.4,heading:-.031}),
  Object.freeze({x:23.7,wind:-1.4,heading:.048})
]);

export function createPrairie24(course=0) {
  if(!Number.isInteger(course) || course<0 || course>=courses24.length) course=0;
  const {x,heading}=courses24[course];
  return {
    version:1,course,mode:'ready',time:0,
    x,h:(threshold-aim)*Math.tan(trimGamma),z:threshold,
    yaw:heading,pitch:.0055,bank:0,gamma:trimGamma,v:32,power:trimPower,
    stall:false,ground:false,touch:null,reason:'',score:0
  };
}

export function prairieWind24(s) {
  const w=courses24[s.course].wind;
  return w*(1+.084*sin(s.time*1.7)+.12*sin(s.time*.37));
}

function fail(s,reason) {
  s.mode='lost';
  s.reason=reason;
  s.score=0;
}

function stopScore(t) {
  const error=abs(t.x)*1.42+abs(t.z-aim)*.071+
    max(0,t.sink-.28)*14+abs(t.v-30)*1.63+
    abs(t.bank)*43+abs(t.track)*84;
  return clamp(Math.round(100-error),1,100);
}

function touchdown(s,sink,dx,dz) {
  s.h=0;
  const track=atan2(dx,dz);
  s.touch={x:s.x,z:s.z,v:s.v,sink,bank:s.bank,track};
  if(s.z<0) return fail(s,'short');
  if(s.z>field24.length) return fail(s,'long');
  if(abs(s.x)>field24.halfWidth-1.4) return fail(s,'grass');
  if(s.stall || s.v<23.5) return fail(s,'stall');
  if(sink>2.85 || abs(s.bank)>.236 || s.pitch<-.16) return fail(s,'hard');
  if(s.v>42) return fail(s,'fast');
  if(abs(track)>.27) return fail(s,'side');
  s.ground=true;
  s.gamma=0;
  s.bank=0;
  s.yaw=track;
}

function roll(s,dt,steer) {
  // Wheel steering and tyre damping replace the airborne bank response.
  // Brakes engage at idle. A pilot who leaves power on can run off the end.
  s.yaw+=(.11*steer-s.yaw)*(1-exp(-dt*2.7));
  s.pitch*=exp(-dt*3.2);
  const brake=s.power<=.08?2.9:0;
  const a=2.62*s.power-.29-.00042*s.v*s.v-brake;
  s.v=max(0,s.v+dt*a);
  s.x+=dt*s.v*sin(s.yaw);
  s.z+=dt*s.v*cos(s.yaw);
  if(abs(s.x)>field24.halfWidth-1.4) return fail(s,'side');
  if(s.z>=field24.length) return fail(s,'long');
  if(s.v===0) {
    s.mode='landed';
    s.score=stopScore(s.touch);
  }
}

function fly(s,dt,bank,pitch) {
  const qS=.5*density*wing*s.v*s.v;
  const thrust=2140*s.power*max(0,1-s.v/103);
  // A small wing leveller and pitch trim make taps on a D-pad useful.
  // The pilot asks for a climb or descent. Lift still has to support it.
  const bankDemand=.428*bank-clamp(.61*s.yaw,-.115,.115);
  s.bank+=(bankDemand-s.bank)*(1-exp(-dt*4.25));
  const gammaTarget=trimGamma+.161*pitch+.092*(s.power-trimPower)+.008*(s.v-32);
  const normal=g*cos(s.gamma)+clamp((gammaTarget-s.gamma)*30,-4.2,5.5);
  const clDemand=(mass*normal-thrust*sin(s.pitch-s.gamma))/(max(qS,120)*cos(s.bank));
  const goal=clamp(s.gamma+clamp((clDemand-.44)/4.6,-.128,.209+.135*max(0,pitch)),-.61,.52);
  s.pitch+=(goal-s.pitch)*(1-exp(-dt*6.1));
  const alpha=s.pitch-s.gamma;
  const detached=max(0,abs(alpha)-.22);
  s.stall=detached>0 || s.v<22;
  const cl=(.44+4.6*clamp(alpha,-.22,.22))*exp(-5.9*detached);
  const lift=qS*cl,drag=qS*(.049+.063*cl*cl+min(.72,detached*2.6));
  const dv=(thrust*cos(alpha)-drag)/mass-g*sin(s.gamma);
  const dGamma=((lift*cos(s.bank)+thrust*sin(alpha))/mass-g*cos(s.gamma))/max(10,s.v);
  const dYaw=lift*sin(s.bank)/(mass*max(12,s.v*cos(s.gamma)));
  s.v=max(0,s.v+dv*dt);
  s.gamma=clamp(s.gamma+dt*dGamma,-1.14,.64);
  s.yaw+=dt*dYaw;
  const horizontal=s.v*cos(s.gamma);
  const dx=horizontal*sin(s.yaw)+prairieWind24(s);
  const dz=horizontal*cos(s.yaw);
  const dy=s.v*sin(s.gamma);
  // Stop the airborne integration at the first actual ground intersection.
  const hit=dy<0 && s.h+dy*dt<=0;
  const time=hit?-s.h/dy:dt;
  s.x+=time*dx;
  s.z+=time*dz;
  s.h+=time*dy;
  if(hit) {
    touchdown(s,-dy,dx,dz);
    if(s.ground) roll(s,dt-time,bank);
  } else if(abs(s.x)>285 || s.h>135 || abs(s.yaw)>1.12) fail(s,'away');
  else if(s.z>field24.length) fail(s,'long');
}

export function stepPrairie24(s,dt,input={}) {
  if(s.mode!=='fly' || !Number.isFinite(dt) || dt<=0) return s;
  const bank=stick(input.bank),pitch=stick(input.pitch),power=stick(input.power);
  // The exercise terminates after 95 seconds even if the engine stays on.
  // Bound a large accepted seek to just past that limit.
  dt=min(dt,96);
  const n=Math.ceil(dt*60),step=dt/n;
  for(let j=0;j<n && s.mode==='fly';j++) {
    s.time+=step;
    s.power=clamp(s.power+power*step*.52,0,1);
    if(s.ground) roll(s,step,bank);
    else fly(s,step,bank,pitch);
    if(s.time>95 && s.mode==='fly') fail(s,'away');
  }
  return s;
}

const shape=(o,example)=>!!o && typeof o==='object' && !Array.isArray(o) &&
  Object.keys(o).length===Object.keys(example).length && Object.keys(example).every(k=>
    Object.hasOwn(o,k) && typeof o[k]===typeof example[k] &&
    (typeof o[k]!=='number' || Number.isFinite(o[k])));
const format=createPrairie24();
const contact={x:0,z:0,v:0,sink:0,bank:0,track:0};
const outcomes=['short','long','grass','stall','hard','fast','side','away'];
export function restorePrairie24(o) {
  if(!shape(o,format) || o.version!==1 || !['ready','fly','pause','landed','lost'].includes(o.mode) ||
    !Number.isInteger(o.course) || !courses24[o.course] ||
    o.power<0 || o.power>1 || o.v<0 || o.v>100 || abs(o.gamma)>1.15 ||
    abs(o.yaw)>1.16 || abs(o.pitch)>.63 || abs(o.bank)>.57 ||
    o.time<0 || o.time>96 || abs(o.x)>290 || o.h<0 || o.h>138 || o.z<threshold-1 || o.z>field24.length+3 ||
    !Number.isInteger(o.score) || o.score<0 || o.score>100 ||
    (o.mode==='lost'?!outcomes.includes(o.reason):o.reason!=='') ||
    (o.ground && (o.h!==0 || !o.touch || o.gamma!==0 || o.bank!==0))) return null;
  const t=o.touch;
  if(t!==null && (!shape(t,contact) || abs(t.x)>290 || t.z<threshold-1 || t.z>field24.length+3 ||
    t.v<0 || t.v>100 || t.sink<0 || t.sink>100 || abs(t.bank)>.57 || abs(t.track)>PI ||
    (!o.ground && o.mode!=='lost'))) return null;
  if(o.mode!=='lost' && (o.time>95 || o.z>field24.length ||
    (o.ground && (o.z<t.z || abs(o.x)>field24.halfWidth-1.4)))) return null;
  if(o.mode==='lost' && !t && !['away','long'].includes(o.reason)) return null;
  if(o.ground && (t.z<0 || t.z>field24.length || abs(t.x)>field24.halfWidth-1.4 ||
    t.sink>2.85 || t.v<23.5 || t.v>42 || abs(t.bank)>.236 || abs(t.track)>.27 ||
    o.stall)) return null;
  if(o.mode==='landed') {
    if(!o.ground || o.v!==0 || o.score!==stopScore(t)) return null;
  } else if(o.score) return null;
  if(o.mode==='ready') {
    const fresh=createPrairie24(o.course);
    if(Object.keys(fresh).some(k=>fresh[k]!==o[k])) return null;
  }
  return {...o,touch:t && {...t}};
}
