// Web 15 · Earth traffic. A closed visual circuit and its taxi links, in
// metres along and right of the *painted* threshold. Pure arithmetic. MIT.
import KDFW from '../../vendor/flight-web/data/kdfw.json' with { type: 'json' };
import { FAA, GLIDE, runwayFrame, validateAirport } from '../../vendor/flight-web/src/airport-layout.js';
import { origin } from '../../vendor/flight-web/src/scene-math.js';
import { START } from './core.js';
import { RE } from './frames.js';

export const AIRCRAFT15 = Object.freeze({
  regional: Object.freeze({ length:30, span:27, height:9, center:2.5, rear:-1.65 }),
  jet:      Object.freeze({ length:39, span:36, height:12, center:3, rear:-2.05 }),
  heavy:    Object.freeze({ length:64, span:61, height:18, center:4.8, rear:-5.8276 }),
});

// Fictional compact profiles. Speeds m/s, distances in metres. Longer
// takeoff run and a later exit for the heavier airframe.
const profiles = {
  regional:{ threshold:59, lift:64, cruise:73, run:970, exit:3, corner:30, turnSpeed:5.5 },
  jet:     { threshold:66, lift:71, cruise:86, run:1270, exit:3, corner:28, turnSpeed:5.3 },
  heavy:   { threshold:73, lift:79, cruise:91, run:1740, exit:4, corner:22, turnSpeed:4 },
};
const airport = validateAirport(KDFW);
const site = origin(START.lat, START.lon);
const PI = Math.PI, RAD = PI/180, G = 9.81;
const slope = Math.tan(GLIDE.deg*RAD), crossing = GLIDE.tchFt*.3048;
const smooth = t => (t=Math.max(0,Math.min(t,1)),t*t*(3-2*t));
const touch = 390;
const { offset, holdShort, linkSpacing } = FAA.taxiway;
const altitude = (e,n) => -(e*e+n*n)/(2*RE);

export function field15(id) {
  const rw=airport.runways.find(r=>r.ends[0].id===id), f=runwayFrame(site,rw);
  const heading=f.headingDeg;
  return { id, back:rw.ends[1].id, e:f.x, n:-f.z, heading, sin:Math.sin(heading*RAD),
    cos:Math.cos(heading*RAD), side:airport.taxiwaySide[id], half:rw.widthM/2, length:rw.lengthM };
}

export function projected15(field, own) {
  if(!own||!Number.isFinite(own.siteE+own.siteN+own.siteU))return null;
  const de=own.siteE-field.e,dn=own.siteN-field.n;
  return { along:de*field.sin+dn*field.cos,right:de*field.cos-dn*field.sin,
    height:own.siteU-altitude(own.siteE,own.siteN) };
}

export function toSite15(f, a, p) {
  const e=f.e+f.sin*p.s+f.cos*p.x, n=f.n+f.cos*p.s-f.sin*p.x;
  // Rotate about the deployed main wheels as the nose wheel leaves the
  // runway. The same reference is used for clearance and the visible model.
  const {center,rear}=AIRCRAFT15[a.kind], pitch=p.pitch*RAD;
  const rise=Math.max(0,-rear*Math.sin(pitch)-center*(1-Math.cos(pitch)));
  const agl=p.z+center+rise*p.gear*(1-smooth(p.z/8));
  return { id:a.id, kind:a.kind, callsign:a.callsign, livery:a.livery, runway:f.id,
    e,n,h:altitude(e,n)+agl,agl,
    heading:(f.heading+p.yaw/RAD+720)%360,pitch:p.pitch,bank:p.bank,gear:p.gear,
    speed:p.v,vz:p.vz,phase:p.phase };
}

function point(s,x,yaw,v,phase,z=0,pitch=0,gear=1,bank=0,vz=0) {
  return {s,x,yaw,v,phase,z,pitch,gear,bank,vz};
}

// Trapezoidal vertical speed. Recover the initial sink on a missed approach
// before climbing. End level at the same entry to the outbound turn.
export function climb15(path, from, missed) {
  const {far,level,cruise}=path;
  const duration=2*(far-from.s)/(from.v+cruise);
  const acceleration=(cruise-from.v)/duration;
  const ramp=missed?5:7;
  const rate=(level-from.z-.5*ramp*from.vz)/(duration-ramp);
  const climbPitch=Math.min(12,2+Math.atan(rate/from.v)/RAD);
  function pose(t) {
    const a=Math.min(t,ramp),b=Math.max(0,t-duration+ramp);
    const z=from.z+from.vz*a+(rate-from.vz)*a*a/(2*ramp)+rate*(t-a)-rate*b*b/(2*ramp);
    const vz=from.vz+(rate-from.vz)*(a/ramp)-rate*(b/ramp);
    const pitch=from.pitch+(climbPitch-from.pitch)*smooth(t/ramp)-(climbPitch-2)*smooth(b/ramp);
    return point(from.s+t*(from.v+.5*acceleration*t),0,0,from.v+acceleration*t,
      missed?'go-around':'climb',z,pitch,from.gear*(1-smooth((t-4)/7)),0,vz);
  }
  return {duration,pose,rate};
}

// Emergency motion retains the starting speed and attitude. An unavoidable
// strike is left to the swept physical contact test. The inbound taxi route
// and a departure restarting from its *new* stop have different exits.
export function brake15(from) {
  const duration=from.v/3.6;
  function pose(t) {
    const u=Math.min(t,duration);
    return point(from.s+u*(from.v-1.8*u),0,0,Math.max(0,from.v-3.6*u),
      u<duration?'braking':'stopped',0,from.pitch*(1-smooth(u/3)));
  }
  return {duration,pose,departing:from.phase==='roll'};
}

export function restart15(path,braking) {
  const {s}=braking.pose(braking.duration);
  if(braking.departing){
    const {lift,run}=profiles[path.kind];
    if(s+run+200>path.field.length)return null; // no room, await ground recovery
    const duration=2*run/lift;
    const climb=climb15(path,point(s+run,0,0,lift,'roll',0,5),false);
    if(climb.rate>15)return null;
    return {duration:duration+climb.duration,join:'outbound',clear:duration+30,
      pose:t=>t<duration?point(s+run*(t/duration)**2,0,0,lift*t/duration,'roll',
        0,5*smooth((t-duration+3)/3)):climb.pose(t-duration)};
  }
  const distance=path.pose(path.vacate).s-s, {turnSpeed}=profiles[path.kind];
  if(distance<20)return null;
  // Accelerate, taxi and brake for the first tangent point of the exit.
  const v=Math.min(11,Math.sqrt(distance+turnSpeed**2/2));
  const steady=(distance-v*v+turnSpeed**2/2)/v;
  const duration=v+steady+v-turnSpeed;
  return {duration,join:'vacate',clear:duration+path.clear-path.vacate,
    pose(t){
      const a=Math.min(t,v),b=Math.max(0,t-v-steady);
      return point(s+a*a/2+v*(t-a)-b*b/2,0,0,a-b,'taxi');
    }};
}

// Constant-speed level turn. The pilot rolls in and out. The hold and
// the base turn both finish tangent to the same approach centreline.
function airborneTurn(s,x,yaw,sign,r,v,z,phase,half=true) {
  const duration=(half?PI:2*PI)*r/v;
  const bank=sign*Math.atan(v*v/(G*r))/RAD;
  function pose(t) {
    const h=yaw+sign*t*v/r;
    return point(s+sign*r*(Math.sin(h)-Math.sin(yaw)),x+sign*r*(Math.cos(yaw)-Math.cos(h)),
      h,v,phase,z,2,0,bank*smooth(Math.min(t,duration-t)/3));
  }
  return {duration,pose};
}

export function circuit15(field, kind, radius, far, near) {
  const profile=profiles[kind], {threshold:app, lift, cruise, run,corner,turnSpeed}=profile;
  const side=field.side, exit=60+profile.exit*linkSpacing;
  // Fly away from the 17C corridor. The parallel taxiway and traffic
  // pattern are on opposite sides of 17L and 18L.
  const pattern=field.id==='17L'||field.id==='17C' ? -1 : 1;
  const stop=field.half+holdShort+AIRCRAFT15[kind].length/2+5;
  // On the shared 17C final the waiting turn is tangent to the
  // centreline. Carry it above the arriving spaceplane's glide path.
  // Blend back to the normal slope over 6 km after a landing clearance.
  const shelf=field.id==='17C'?180:0;
  const level=far*.083, ramp=5, intercept=crossing+slope*(near-.5*ramp*app)+shelf;
  const parts=[];
  let time=0, current=point(touch,0,0,app,'rollout',0,4.5);
  function add({duration,pose}) {
    parts.push({start:time,pose});
    time+=duration;
    current=pose(duration);
  }
  function straight(distance,speed,phase,pitch=null) {
    const {s,x,yaw,v}=current, duration=2*distance/(speed+v), accel=(speed-v)/duration;
    add({duration,pose(t) {
      const d=t*(v+.5*accel*t);
      return point(s+d*Math.cos(yaw),x+d*Math.sin(yaw),yaw,v+t*accel,phase,
        0,pitch?pitch(t,duration):0);
    }});
  }
  function taxiTurn(phase) {
    const {s,x,yaw,v}=current;
    add({duration:PI*.5*corner/v,pose(t) {
      const h=yaw+side*t*v/corner;
      return point(s+side*corner*(Math.sin(h)-Math.sin(yaw)),
        x+side*corner*(Math.cos(yaw)-Math.cos(h)),h,v,phase);
    }});
  }
  function stopped(duration,phase) {
    const {s,x,yaw}=current;
    add({duration,pose:()=>point(s,x,yaw,0,phase)});
  }

  // The existing apron links are at 60 + 600k. Two tangent quarter turns
  // connect the runway to the parallel. All travel between them is explicit.
  straight(exit-corner-touch,turnSpeed,'rollout',t=>4.5*(1-smooth(t/3)));
  const vacate=time;
  taxiTurn('exit');
  straight(offset-2*corner,turnSpeed,'exit');
  taxiTurn('exit');
  const clear=time;
  straight(105,10,'taxi');
  straight(current.s-1260-75,10,'taxi');
  straight(75,0,'taxi');
  const stopAt=time;
  stopped(27,'parked');
  const taxi=time;
  straight(85,10,'taxi');
  straight(current.s-60-corner-75,10,'taxi');
  straight(75,turnSpeed,'taxi');
  taxiTurn('taxi');
  straight(offset-corner-stop,0,'taxi');
  const hold=time;
  stopped(17,'hold');
  const release=time;
  straight(stop-corner,turnSpeed,'lineup');
  taxiTurn('lineup');
  const roll=time;
  straight(run,lift,'roll',(t,total)=>5*smooth((t-total+3)/3));
  const airborne=time;
  add(climb15({far,level,cruise},current,false));
  const outbound=time;
  add(airborneTurn(far,0,0,pattern,radius,cruise,level,'crosswind'));
  const downwind=time;
  const returnTime=2*(far+near)/(cruise+app);
  add({duration:returnTime,pose(t){
    const u=t/returnTime, v=cruise+(app-cruise)*u;
    return point(far-t*(cruise+v)/2,pattern*2*radius,pattern*PI,v,'downwind',
      level+(intercept-level)*smooth(u),2,0,0,(intercept-level)*6*u*(1-u)/returnTime);
  }});
  const base=time;
  add(airborneTurn(-near,pattern*2*radius,pattern*PI,pattern,radius,app,intercept,'base'));
  const entrance=time;
  const holding=airborneTurn(-near,0,0,pattern,Math.min(1700,radius),app,intercept,'holding',false);
  add({duration:near/app,pose(t) {
    const s=-near+app*t, start=Math.max(0,ramp-t);
    const u=Math.min(1,t*app/6000);
    const z=crossing-slope*(s+.5*app*start*start/ramp)+shelf*(1-smooth(u));
    const vz=-app*slope*(1-start/ramp)-shelf*6*u*(1-u)*app/6000;
    return point(s,0,0,app,'final',z,2,smooth((t-1)/7),0,vz);
  }});
  const threshold=time;
  add({duration:touch/app,pose(t) {
    const s=app*t, u=s/touch, k=1-u;
    const z=k*k*((1+2*u)*crossing-s*slope);
    return point(s,0,0,app,'flare',z,2+2.5*smooth(u),1,0,
      app*k*(-6*u*crossing/touch-slope*(1-3*u)));
  }});

  // Right-open intervals. The state on a new leg is its own first point.
  function pose(age) {
    let a=0,b=parts.length;
    while(a+1<b){
      const m=(a+b)>>1;
      if(age<parts[m].start)b=m;
      else a=m;
    }
    return parts[a].pose(Math.max(0,age-parts[a].start));
  }
  return {field,kind,far,level,cruise,pose,holding,vacate,clear,stopAt,taxi,hold,
    release,roll,airborne,outbound,downwind,base,entrance,threshold,duration:time};
}
