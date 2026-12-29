// Private observer tracks. All geometry is in metres in the walker's
// rotating Ring frame. No native flight, occupant or traffic object. MIT.
import {RING} from './core.js';
import {scale,cross,add} from './frames.js';
import {turnAboutAxis,outward,spinward} from './walk-math.js';
import {coord24} from './district24-horizon.js';
import {airAt,AIR_TOP_M} from './ring-air.js';

const R=RING.floor,H=125,OFFSET=65;
const {sin,cos,hypot,atan2,min,max}=Math;
const clip=(x,lo,hi)=>max(lo,min(hi,x));
const theta=p=>atan2(p[0],p[2]);
const height=p=>R-hypot(p[0],p[2]);

// A staged flypast, not a purported flight solution. Integrate a smooth
// speed change analytically on the 4,875 m circle. 430 m/s is the speed at
// altitude, not the speed of the shadow sweeping the larger floor circle.
export function demo24(location,core){
  const {s,c}=coord24(location),air=airAt(core,H,c+OFFSET);
  const radius=R-H;
  const trimRatio=airAt(core,45,c+OFFSET).rho/Math.max(.001,air.rho);
  const ramp=10;
  const distance=t=>{
    const u=clip(t/ramp,0,1);
    return 330*t+100*(ramp*u**3*(1-.5*u)+max(0,t-ramp));
  };
  const crossing=distance(ramp);
  function read(seconds){
    if(!Number.isFinite(seconds))return null;
    const t=clip(seconds,0,18),u=min(1,t/ramp);
    const speed=330+100*u*u*(3-2*u);
    const angle=s/R-(distance(t)-crossing)/radius;
    const path=scale(spinward(angle),-1),normal=scale(outward(angle),-1);
    // A small trim angle, using the existing level-assist approximation.
    // The throttle and trim animate the model, never a controller or a tank.
    const alpha=2.45*((221-speed)/101)**2*(120/speed)**2*trimRatio;
    const pitch=alpha*Math.PI/180;
    const fwd=add(scale(path,cos(pitch)),scale(normal,sin(pitch)));
    const up=add(scale(normal,cos(pitch)),scale(path,-sin(pitch)));
    const at=scale(outward(angle),radius);at[1]=c+OFFSET;
    return {at,velocity:scale(path,speed),fwd,up,right:cross(fwd,up),
      speed,sound:air.sound,mach:speed/air.sound,pressure:air.pressure,
      density:air.sigma,qbar:.5*air.rho*speed**2,alpha,
      throttle:.38+2.4*u*(1-u),gear:0,nozzle:0,jet:0,
      brake:0,steer:0,inAir:true,onDeck:false,controlsKnown:false};
  }
  return {id:null,duration:18,touch:null,read};
}

// Pick a sustained airborne point, preferring a fast pass in the layer
// to a low taxi speed near the first or last frame. Keep the original
// radius, attitude, velocity, pitch, thrust, time scale and sonic history.
export function local24(track,location){
  const {s,c}=coord24(location);
  const valid=q=>q&&!q.onDeck&&q.inAir!==false&&height(q.at)>=5&&
    height(q.at)<AIR_TOP_M&&Math.abs(q.at[1])<=RING.width/2;
  let best=-Infinity,focus=null;
  const n=Math.ceil(track.duration/.1);
  for(let i=0;i<=n;i++){
    const t=min(track.duration,i*.1),q=track.read(t);
    if(!valid(q)||!(q.speed>=3))continue;
    const lead=min(1,t/6,(track.duration-t)/3);
    const score=q.speed*(.65+.35*lead)-.2*Math.abs(height(q.at)-H);
    if(score>best){best=score;focus=t}
  }
  if(focus===null)return null;
  const target=track.read(focus);
  const angle=s/R-theta(target.at),offset=c+OFFSET-target.at[1];
  const rotate=v=>turnAboutAxis(v,angle);
  // Crop at an observed atmospheric boundary, ground contact or an outer
  // wall. Never join two airborne intervals across an absent sample.
  function end(sign,count){
    let last=focus;
    for(let i=1;i<=count;i++){
      const t=clip(focus+sign*i*.05,0,track.duration),q=track.read(t);
      if(!valid(q)||Math.abs(q.at[1]+offset)>RING.width/2-30)break;
      last=t;
      if(t===0||t===track.duration)break;
    }
    return last;
  }
  const from=end(-1,240),to=end(1,160),duration=to-from;
  if(duration<.1)return null;
  function read(t){
    if(!Number.isFinite(t))return null;
    const sample=track.read(clip(from+t,from,to));
    if(!sample)return null;
    const at=rotate(sample.at);at[1]+=offset;
    return {...sample,at,fwd:rotate(sample.fwd),up:rotate(sample.up),
      right:rotate(sample.right),velocity:rotate(sample.velocity)};
  }
  return {id:track.id,from,angle,offset,duration,touch:null,read};
}
