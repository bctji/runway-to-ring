// Playback is a private observation of a recording. No flight or walker
// commands are accepted here. Coordinates are metres in the rotating Ring.
import {sub,dot,length,unit} from './frames.js';
import {RF,wrapPi,spinward,outward} from './walk-math.js';

const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const rad=180/Math.PI;
export const CLEAR=22;
export const DURATION=300;
export function distanceToStand(o){
  if(!o?.craft)return Infinity;
  return Math.hypot(RF*wrapPi((o.s-o.craftS)/RF),o.c-o.craftC);
}
export function directionTo(ear,point,theta,heading){
  const delta=sub(point,ear),range=length(delta);
  if(range<.25)return {range,bearing:null,heading,pitch:0};
  const n=unit(delta),along=dot(n,spinward(theta)),high=-dot(n,outward(theta));
  const yaw=Math.abs(along)+Math.abs(n[1])<1e-6?heading:Math.atan2(n[1],along);
  return {range,heading:yaw,bearing:wrapPi(yaw-heading)*rad,
    pitch:clamp(Math.asin(clamp(high,-1,1)),-1.43,1.43)};
}

// Find the nearest airborne pass to today's listener. Refine the minimum
// locally so a high-speed flyby doesn't snap to half-second steps.
export function closestPass(track,ear){
  const d=t=>{
    const s=track.read(t);
    if(!s || s.onDeck || s.speed<3)return Infinity;
    const v=sub(s.at,ear);
    return dot(v,v);
  };
  let best=null,r=Infinity;
  for(let t=0;t<=track.duration+.249;t+=.25){
    const at=Math.min(t,track.duration),q=d(at);
    if(q<r){best=at;r=q;}
  }
  if(best==null)return null;
  let lo=Math.max(0,best-.25),hi=Math.min(track.duration,best+.25);
  for(let i=0;i<9;i++){
    const a=lo+(hi-lo)/3,b=hi-(hi-lo)/3;
    if(d(a)<d(b))hi=b;else lo=a;
  }
  const at=(lo+hi)/2;
  return d(at)<r?at:best;
}

export class ArrivalClock {
  constructor(){
    this.track=null;
    this.mode='arrival';
    this.lead=60;
    this.start=this.at=0;
    this.playing=this.paused=this.seek=false;
    this.pass=null;
  }
  get touchdown(){return this.track?.touch??null;}
  get duration(){return this.track?.duration||0;}
  get time(){return clamp(this.at,0,this.duration);}
  get pose(){return this.playing&&this.at<this.duration?this.track.read(this.time):null;}
  get end(){return this.playing&&this.at>=this.duration;}
  select(track){
    this.stop();
    this.track=track;
    this.mode=this.touchdown==null?'manual':'arrival';
    this.lead=60;
    this.start=this.at=Math.max(0,(this.touchdown??this.duration)-60);
    this.pass=null;
  }
  cue(seconds){
    this.start=this.at=clamp(seconds,0,this.duration);
    this.playing=this.seek=true;this.paused=false;
  }
  arrival(seconds){
    this.mode='arrival';this.lead=clamp(seconds,1,DURATION);
    this.pass=null;this.cue((this.touchdown??this.duration)-this.lead);
  }
  closest(ear){
    const instant=closestPass(this.track,ear);
    if(instant==null)return false;
    this.mode='pass';this.pass=instant;this.lead=null;
    this.cue(instant-12);
    return true;
  }
  scrub(at){
    if(!Number.isFinite(at))return;
    this.mode='manual';this.lead=null;this.pass=null;
    this.at=clamp(at,0,this.duration);
    // Display the last observation on End. Advance only on explicit Play.
    if(this.at===this.duration)this.at=Math.max(0,this.duration-1e-6);
    this.playing=this.paused=this.seek=true;
  }
  play(){
    if(!this.playing||this.end||this.time>=this.duration-1e-6){this.cue(this.start);return;}
    this.paused=!this.paused;
  }
  step(dt){
    if(!this.playing||this.paused||this.seek)return;
    this.at+=clamp(dt,0,.25);
  }
  stop(){this.playing=this.paused=this.seek=false;this.at=this.start;}
}
