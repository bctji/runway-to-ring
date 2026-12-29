// A private pass over the court or the pool. All time comes from the
// caller. Motion archives, parked aircraft and traffic stay read-only. MIT.
import {ArrivalSound,ArrivalField} from './arrival-sound.js';
import {closestPass} from './arrival-playback.js';
import {decodeArrival} from './arrival-track.js';
import {airAt,airTable} from './ring-air.js';
import {frame24} from './district24-horizon.js';
import {length,sub,unit} from './frames.js';
import {demo24,local24} from './pass24-track.js';

const finite=Number.isFinite;
const vector=v=>v?.length===3&&finite(v[0])&&finite(v[1])&&finite(v[2]);
const quiet=()=>({hits:[],voices:[],pending:false,tailSeconds:0});
const validPose=p=>p&&['at','velocity','fwd','up','right'].every(k=>vector(p[k]));
const distance=(a,b)=>length(sub(a,b));

// The district gates the rest of the flight mix while the camera is away.
// Its ear shares the game's limiter and volume. A retired engine, hidden
// scene or missing district bus must never leak into another scene.
export { monitorInput as monitorInput24 };
function monitorInput(ctx){
  let output=null,proxy=null;
  return {
    get on(){return ctx.sound?.on},
    get engine(){
      const live=ctx.sound?.engine;
      if(!('blockSound24' in ctx||'home24' in ctx))return live;
      const next=(ctx.blockSound24??ctx.home24?.audio)?.arrival;
      if(!live||!next?.ear||next.engine!==live||next.ac!==live.ac)return null;
      if(output!==next){
        output=next;
        proxy={bus:()=>next,get buffers(){return live.buffers},get noiseBuf(){return live.noiseBuf}};
      }
      return proxy;
    },
    volume(){return ctx.sound?.volume?.()??1},
  };
}

// Reuse the existing limiter, samples, filters and one retarded-time
// solution. Do not send 'arrival' to the main mixer. That flag would
// suppress cooling sounds on a real ship still parked elsewhere.
class Monitor24 extends ArrivalSound {
  constructor(ctx){
    super({core:ctx.core,sound:monitorInput(ctx)});
  }
  prepare(track){
    const {core}=this.ctx;
    this.profile??=airTable(core);
    return new ArrivalField(track,this.profile,airAt(core,0).sound);
  }
  attach(track,field){
    this.stop();
    this.track=track;this.field=field;
    this.failed='';
  }
  listen(input){
    const {sound,core}=this.ctx;
    this.routed=!!(core.ringAir?.open&&sound.on&&sound.engine&&sound.volume()>0&&
      !input.paused&&input.dt>0);
    if(this.routed){
      super.update({...input,track:this.track});
      if(this.failed)this.routed=false;
      return this.frame;
    }
    // Muting releases all playback nodes. Wave crossings still belong to
    // this listener at this time. Enabling the speaker cannot replay them.
    this.silence();this.at=input.at;
    return this.field.sample(input);
  }
}

function catalog(ctx,found=[]){
  const tracks=new Map();
  const seen=ctx.walk?.v?.arrival?.tracks;
  const sources=[ctx.blackbox?.arrival,...(Array.isArray(found)?found:[]),...(Array.isArray(seen)?seen:[])];
  for(const source of sources){
    if(!source||tracks.has(source.id))continue;
    try{
      const t=typeof source.read==='function'?source:decodeArrival(source);
      if(!t||typeof t.id!=='string'||!t.id||!finite(t.duration)||t.duration<=0||t.duration>300||
        !validPose(t.read(0))||!validPose(t.read(t.duration)))continue;
      tracks.set(t.id,t);
    }catch{} // A missing optional recording does not discard the others.
  }
  return tracks;
}

export class Pass24 {
  constructor(ctx){
    this.ctx=ctx;
    this.audio=new Monitor24(ctx);
    this.generation=0;this.error='';this.archiveError='';
    this.track=this.id=this.pass=null;this.mode='demo';this.location='homestead';
    this.duration=this.delay=0;
    this.install(catalog(ctx));
    this.stop();
  }
  install(tracks){
    this.tracks=tracks;
    this.items=Array.from(tracks.values(),({id,title,duration,touch,legacy,created,cause})=>
      ({id,title,duration,touch,legacy,created,cause}));
  }
  async load(){
    if(!this.ctx)return [];
    const ticket=++this.generation;
    let found=[],failed=false;
    try{found=await this.ctx.blackbox?.arrivals?.()}catch{failed=true}
    if(ticket===this.generation&&this.ctx){
      this.install(catalog(this.ctx,found));
      this.archiveError=failed?'archive':'';
    }
    return this.items;
  }
  get wait(){return Math.max(0,-this.at)}
  get eta(){return !this.playing||this.pass===null?null:this.pass-this.at}
  get sourceTime(){return this.at+(this.track?.from||0)}
  get staged(){return this.mode!=='original'}
  reject(reason){this.error=reason;return false}
  play({mode='demo',location='homestead',ear,id,delay=0,favorite=null}={}){
    if(!this.ctx)return false;
    if(!['homestead','riviera'].includes(location))return this.reject('site');
    if(!['demo','original','local'].includes(mode))return this.reject('mode');
    if(!finite(delay)||delay<0)return this.reject('timer');
    const origin=frame24(location);
    const listener=vector(ear)?[...ear]:origin.ring({x:0,y:location==='riviera'?73.6:1.65,z:0});
    try{
      let track;
      if(mode==='demo')track=demo24(location,this.ctx.core);
      else{
        const src=favorite??this.tracks.get(id??this.items[0]?.id);
        if(!src)return this.reject('recording');
        track=mode==='local'?local24(src,location):src;
        if(!track)return this.reject('airborne');
      }
      const pass=closestPass(track,listener),field=this.audio.prepare(track);
      Object.assign(this,{track,id:track.id,duration:track.duration,pass,delay,mode,
        location,listener,axis:origin.X,error:''});
      this.audio.attach(track,field);
      return this.begin(-delay,false);
    }catch{return this.reject('unavailable')}
  }
  begin(at,paused){
    // A completed screening releases the mixer and its field. A new
    // seek from the same picture must rebuild it before the first sample.
    if(!this.ctx||!this.track)return false;
    if(this.audio.track!==this.track||!this.audio.field)
      this.audio.attach(this.track,this.audio.prepare(this.track));
    this.audio.silence();
    this.error='';
    this.at=at||0;
    this.playing=true;this.ended=false;this.paused=paused;
    this.shocks=[];this.sound=quiet();
    this.lastPass=this.at;
    this.closestEar=this.listener.slice();
    this.audio.listen({at:Math.max(0,this.at),dt:0,ear:this.listener,right:this.axis,paused:true,seek:true});
    this.observe();
    return true;
  }
  replay(){
    if(!this.ctx||!this.track)return false;
    this.pass=closestPass(this.track,this.listener);
    return this.begin(-this.delay,false);
  }
  pause(value=!this.paused){
    if(!this.playing)return false;
    this.paused=!!value;
    if(this.paused){this.audio.silence();this.sound=quiet()}
    return true;
  }
  seek(seconds){
    if(!this.playing||!finite(seconds))return false;
    // A new observation, never a burst of missed pulses. Allow seeking
    // into the acoustic tail even after the last visual observation.
    return this.begin(Math.max(0,Math.min(seconds,this.duration+95)),true);
  }
  stop(){
    this.audio.stop();
    this.playing=this.paused=this.ended=false;
    this.pose=this.range=null;this.sound=quiet();this.shocks=[];this.at=0;
  }
  observe(){
    const t=this.at;
    const sample=t>=0&&t<this.duration?this.track.read(t):null;
    // A skin renderer may keep and edit scratch values. Include nested
    // equipment in the isolation boundary for reused archive samples.
    this.pose=sample&&this.mode!=='demo'?structuredClone(sample):sample;
    this.range=this.pose?distance(this.pose.at,this.listener):null;
    if(this.pose&&(t-this.lastPass>.5&&distance(this.listener,this.closestEar)>1)){
      this.pass=closestPass(this.track,this.listener);
      this.closestEar=this.listener.slice();this.lastPass=t;
    }
  }
  frame(dt,{ear,right,inside=false,paused=false}={}){
    if(!this.playing)return this;
    if(!vector(ear)||!vector(right)||length(right)<1e-8||!finite(dt)||dt<0){
      this.audio.silence();this.sound=quiet();return this;
    }
    const stationary=paused||this.paused||!dt;
    const before=this.at,previous=this.listener;
    this.listener=[...ear];this.axis=unit(right);
    if(!stationary)this.at+=dt;
    if(Math.abs(this.at)<1e-10)this.at=0;
    try{
      this.observe();
      if(this.wait)return this;
      const passed=this.at-Math.max(0,before);
      const input={at:this.at,dt:passed,ear:this.listener,right:this.axis,inside:!!inside,paused:stationary};
      // Slow frames are accepted as a sequence of short intervals. A tab
      // gap is a seek. Do not dump a backlog into the live mixer.
      const steps=passed>1?1:Math.max(1,Math.ceil(passed/.2)),hits=[];
      const interpolate=steps>1&&distance(previous,this.listener)<=130*dt;
      for(let i=1;i<=steps;i++){
        const at=this.at-(steps-i)*passed/steps;
        const ear=interpolate&&i<steps?
          this.listener.map((x,k)=>x+(previous[k]-x)*(this.at-at)/dt):this.listener;
        this.sound=this.audio.listen({...input,ear,at,dt:passed/steps,seek:passed>1});
        for(const hit of this.sound.hits){
          hits.push(hit);
          if(hit.kind==='nose'||hit.kind==='tail'){
            this.shocks.push({...hit,at,inside:!!inside,routed:this.audio.routed});
            if(this.shocks.length>16)this.shocks.shift();
          }
        }
      }
      this.sound.hits=hits;
      if(this.at>=this.duration&&!stationary&&(!this.sound.pending||this.at>=this.duration+95)){
        this.audio.stop();this.ended=true;this.playing=false;
      }
    }catch{this.stop();this.error='unavailable'}
    return this;
  }
  dispose(){
    this.stop();this.audio.dispose();this.generation++;
    this.ctx=this.track=null;this.install(new Map());
  }
}
