// Replay acoustics in the occupied air over the Ring floor. The sound
// source is a recorded observation. Only the walker moves in live time. MIT.
import { RING } from './core.js';
import { airAt, airTable, sigmaIn } from './ring-air.js';
import { C_OPEN, TOP_M, arcTo, carry, plumeNote, washAt } from './sound-ring.js';
import { aimed, SPREAD_REF } from './sound-mix.js';
import { TRIM } from './sound-engine.js';
import { LET_GO } from './boom-math.js';
import { MET, ROUND } from './boom-wheel.js';
import { blast, NOSE_BOOM, TAIL_BOOM } from './boom-tone.js';

const clip=(x,a,b)=>Math.min(b,Math.max(a,x));
const lerp=(x,y,u)=>x+(y-x)*u;
const finite=Number.isFinite;
const vector=v=>v?.length===3 && finite(v[0]) && finite(v[1]) && finite(v[2]);
const R=RING.floor, STEP=.05, RANGE=8500, MAX_TAIL=95;
const material=inside=>inside?.23:1;
const idle=()=>({voices:[],hits:[],tailSeconds:0,pending:false});

// Unroll the band's long axis just as WheelBoom does. Both endpoints must
// be inside the layer. Every interpolated height and cross-track position
// stays in air, even where the straight chord would cut through vacuum.
function local(p,table,previous) {
  if(!vector(p))return null;
  const [x,y,z]=p,r=Math.hypot(x,z),h=R-r;
  if(h< -1e-6 || h>=TOP_M || Math.abs(y)>RING.width/2)return null;
  const theta=Math.atan2(x,z),raw=R*theta;
  return {s:previous?previous.s+arcTo(previous.s,raw):raw,y,h,x:x/r,z:z/r,
    density:sigmaIn(table,h)};
}

function axes(p,v){
  return [p.z*v[0]-p.x*v[2],v[1],-p.x*v[0]-p.z*v[2]];
}

export { emission as arrivalEmission };
function emission(track,t,table,c,previous) {
  const a=track.read(t);
  if(!a || a.inAir===false)return null;
  const p=local(a.at,table,previous);
  if(!p)return null;
  if(finite(a.density))p.density=clip(a.density,0,1);
  if(!p.density)return null;
  p.t=t;
  p.c=finite(a.sound) && a.sound>0?a.sound:c;
  p.speed=finite(a.speed)?a.speed:vector(a.velocity)?Math.hypot(...a.velocity):0;
  p.mach=finite(a.mach)?a.mach:p.speed/p.c;
  if(vector(a.velocity)){
    p.velocity=axes(p,a.velocity);
    p.velocity[0]*=R/(R-p.h);
  }
  p.power=clip(a.throttle||0,0,1);
  p.flap=clip(a.gear||0,0,1);
  p.lift=clip(a.jet||0,0,1);
  p.jets=clip(Math.hypot(a.pushX||0,a.pushY||0,a.pushZ||0),0,1);
  p.nozzle=clip(a.nozzle||0,0,90)*Math.PI/180;
  if(vector(a.up) && vector(a.fwd)){
    // Direction of the exhaust, in the same unrolled frame as the ray.
    const cs=Math.cos(p.nozzle),sn=Math.sin(p.nozzle);
    p.axis=axes(p,a.up.map((v,k)=>-v*sn-cs*a.fwd[k]));
  }
  return p;
}

const length=(x,y,z)=>Math.sqrt(x*x+y*y+z*z);
const pan=(axis,x,y,z,d)=>clip((axis[0]*x+axis[1]*y+axis[2]*z)/Math.max(d,1),-1,1);
const speed=(dx,dy,dz,v,d)=>(v[0]*dx+v[1]*dy+v[2]*dz)/Math.max(d,.01);

function receive(voices,a,b,v,dt,x,y,z,ear,inside,listener,axis) {
  const u=dt/(b.t-a.t),dx=x+v[0]*dt,dy=y+v[1]*dt,dz=z+v[2]*dt;
  const d=length(dx,dy,dz);
  if(d>=RANGE)return;
  const emission=a.t+dt;
  if(voices.some(r=>Math.abs(r.emission-emission)<1e-6))return;
  const source=a.velocity && b.velocity ?
    lerp(speed(dx,dy,dz,a.velocity,d),speed(dx,dy,dz,b.velocity,d),u) : speed(dx,dy,dz,v,d);
  const observer=speed(dx,dy,dz,listener,d);
  // Derivative of reception time with a moving listener. The reversed
  // branch after a shock also contributes, with a positive audio rate.
  const doppler=clip((a.c+observer)/Math.max(1e-3,Math.abs(a.c+source)),.35,3);
  const density=lerp(a.density,b.density,u),thr=lerp(a.power,b.power,u);
  const wash=washAt(lerp(a.h,b.h,u))*Math.sin(a.nozzle);
  const direct=a.axis?aimed(Math.acos(clip(-speed(dx,dy,dz,a.axis,d),-1,1))*180/Math.PI):1;
  const focus=lerp(direct,1,wash);
  const air=carry(density,ear.density);
  const spread=Math.min(1.4,(SPREAD_REF/Math.max(d,1))**.65)*Math.exp(-d/4200)*clip((RANGE-d)/1200,0,1);
  const gain=air*spread*material(inside);
  const mach=lerp(a.mach,b.mach,u),jet=lerp(a.jets,b.jets,u);
  const drive=TRIM.roar*thr**.8*gain*(focus+.55*wash);
  const wind=TRIM.wind*gain*(.65*Math.min(1.45,mach)**1.55*(1+.35*a.flap)+.16*jet+.35*thr*a.lift);
  if(!(drive+wind>1e-6))return;
  voices.push({emission,delay:d/a.c,distance:d,doppler,drive,wind,
    pan:pan(axis,dx,dy,dz,d),reversed:a.c+source<0,
    cutoff:(inside?820:14500)/(1+d/(inside?1800:430))+130,
    pitch:clip((.68+.32*thr)*plumeNote(density)*doppler,.15,3.5),
    rush:clip((.72+.72*mach+.35*jet)*doppler,.25,3.5)});
}

// Solve |P(u)-ear|² = c²(t-u)² on a straight piece of recorded motion.
// Checking both roots matters just inside a Mach cone.
function roots(voices,seg,at,ear,inside,listener,axis){
  const {a,b,v}=seg,span=b.t-a.t,age=at-a.t;
  if(age<0 || age>RANGE/a.c+span)return;
  const x=arcTo(ear.s,a.s);
  if(Math.abs(x)>RANGE+Math.abs(v[0])*span)return;
  const y=a.y-ear.y,z=a.h-ear.h;
  const A=seg.square-a.c*a.c;
  const B=x*v[0]+y*v[1]+z*v[2]+a.c*a.c*age;
  const C=x*x+y*y+z*z-(a.c*age)**2;
  const det=B*B-A*C;
  if(det<0)return;
  const take=u=>{
    if(u>=-1e-8 && u<=span+1e-8 && u<=age+1e-8)
      receive(voices,a,b,v,clip(u,0,span),x,y,z,ear,inside,listener,axis);
  };
  if(Math.abs(A)<1e-5){
    if(Math.abs(B)>1e-9)take(-C/(2*B));
  }else{
    const q=-B-(B<0?-1:1)*Math.sqrt(det);
    take(q/A);
    if(q!==0)take(C/q);
  }
}

// The earliest arriving part of a supersonic run is the envelope of its
// expanding waves. For each winding, minimize t + distance(t)/c. Never
// synthesize a Mach crossing at the start of an already supersonic clip.
function front(waves,seg,ear){
  const {a,b,v,square,run}=seg,dt=b.t-a.t;
  const k0=Math.round((ear.s-a.s)/ROUND),dy=a.y-ear.y,dz=a.h-ear.h;
  for(let k=k0-1;k<=k0+1;k++){
    const dx=a.s-ear.s+k*ROUND;
    if(Math.abs(dx)>ROUND+Math.abs(v[0])*dt)continue;
    const dot=dx*v[0]+dy*v[1]+dz*v[2],dist2=dx*dx+dy*dy+dz*dz;
    const gap=square-a.c*a.c;
    let u=0;
    if(gap>1e-6){
      const miss=Math.sqrt(Math.max(0,dist2-dot*dot/square));
      u=clip(-dot/square-a.c*miss/Math.sqrt(square*gap),0,dt);
    }
    u=clip(u,Math.max(0,run.first-a.t),Math.min(dt,run.last-a.t));
    const x=dx+v[0]*u,y=dy+v[1]*u,z=dz+v[2]*u,d=length(x,y,z);
    if(Math.abs(x)>ROUND)continue;
    const t=a.t+u,arrival=t+d/a.c,key=run.id+':'+k;
    const old=waves.get(key);
    if(old && old.arrival<=arrival)continue;
    const valid=(run.started || t>run.first+1e-6) && (!run.truncated || t<run.last-1e-6);
    // A film that cuts away in supersonic flight has no observed end of
    // the cone. Do not make an impact at the cut. An observed Mach-1
    // shell can still reach this ear from the other side of the wheel.
    if(!valid && run.origin){
      const p=run.origin,s=p.s-ear.s+k*ROUND,y=p.y-ear.y,z=p.h-ear.h;
      const d=length(s,y,z);
      if(Math.abs(s)<=ROUND){
        waves.set(key,{valid:true,key,t:run.first,arrival:run.first+d/p.c,d,x:s,y,z,c:p.c,density:p.density});
        continue;
      }
    }
    waves.set(key,{valid,arrival,key,t,d,x,y,z,c:a.c,density:lerp(a.density,b.density,u/dt)});
  }
}

export class ArrivalField {
  constructor(track,table,c=C_OPEN) {
    this.duration=track.duration;
    this.segments=[];this.events=[];this.last=null;this.heard=new Set();this.fadeUntil=0;
    let prior=null,run=null,id=0;
    for(let i=0;i<=Math.ceil(track.duration/STEP);i++){
      const t=Math.min(i*STEP,track.duration);
      const p=emission(track,t,table,c,prior);
      if(prior && p && p.t>prior.t){
        const dt=p.t-prior.t;
        const v=[(p.s-prior.s)/dt,(p.y-prior.y)/dt,(p.h-prior.h)/dt];
        const square=v[0]**2+v[1]**2+v[2]**2;
        const sonic=p.mach>=1 || prior.mach>=1;
        if(sonic && !run){
          const start=prior.mach<1 ? dt*(1-prior.mach)/(p.mach-prior.mach) : 0;
          run={id:++id,first:prior.t+start,started:prior.mach<1};
          if(run.started)run.origin={s:prior.s+v[0]*start,y:prior.y+v[1]*start,h:prior.h+v[2]*start,
            density:lerp(prior.density,p.density,start/dt),c:prior.c};
        }
        if(run){
          run.last=p.mach>=1?p.t:prior.t+dt*(prior.mach-1)/(prior.mach-p.mach);
          run.truncated=p.mach>=1;
        }
        const segment={a:prior,b:p,v,square,run};
        this.segments.push(segment);
        if(p.mach<1)run=null;
        if(prior.power<=.01 && p.power>.01)this.events.push({...p,kind:'start'});
        if(prior.power>.01 && p.power<=.01)this.events.push({...p,kind:'idle'});
        if(Math.round(prior.flap)!==Math.round(p.flap))this.events.push({...p,kind:'gear'});
      }
      if(!p)run=null;
      prior=p;
    }
    if(finite(track.touch) && track.touch>=0 && track.touch<=track.duration){
      const p=emission(track,track.touch,table,c);
      if(p)this.events.push({...p,kind:'touch'});
    }
    this.table=table;
  }

  sample({at,dt,ear:position,right,inside=false,seek=false,paused=false}) {
    const out=idle();
    let last=this.last;
    if(seek || !last || at<last.t || Math.abs(at-last.t-dt)>.25 ||
       dt>.3 || !finite(at) || at<0){
      last=null;this.heard.clear();this.fadeUntil=0;
    }
    const ear=local(position,this.table,last);
    if(!ear || !vector(right) || !finite(at) || at<0 || at>this.duration+MAX_TAIL){
      this.last=null;return out;
    }
    ear.t=at;
    this.last=ear;
    if(paused||!(dt>0))return out;
    const axis=axes(ear,right);
    const delta=last?at-last.t:0;
    let velocity=delta>1e-6?[(ear.s-last.s)/delta,(ear.y-last.y)/delta,(ear.h-last.h)/delta]:[0,0,0];
    if(length(...velocity)>130){velocity=[0,0,0];last=null;}
    let latest=this.fadeUntil;
    const hit=(id,kind,t,c,x,y,z,d,density,level)=>{
      const due=t+d/c;
      const shock=kind==='nose'||kind==='tail';
      const wrapped=Math.abs(x)>ROUND/2;
      const power=material(inside)*carry(density,ear.density)*level*
        (shock?Math.min(1,(240/Math.max(1,d))**.38)*(wrapped?MET:1):
          Math.min(1.3,(SPREAD_REF/Math.max(1,d))**.68)*Math.exp(-d/3000));
      if(!(power>1e-5))return;
      latest=Math.max(latest,due);
      if(!last || due>at || this.heard.has(id))return;
      const before=t+length(x+ear.s-last.s,y+ear.y-last.y,z+ear.h-last.h)/c;
      if(last.t>=before)return;
      this.heard.add(id);
      this.fadeUntil=Math.max(this.fadeUntil,at+(shock?.8:.32));
      out.hits.push({kind,emission:t,arrival:due,distance:d,wrapped,
        pan:pan(axis,x,y,z,d),level:power,cutoff:inside?800:Math.max(380,14000/(1+d/700))});
    };
    const waves=new Map();
    for(const seg of this.segments){
      const {a,b}=seg;
      if(a.t>at)break;
      if(at-b.t>MAX_TAIL)continue;
      if(seg.run)front(waves,seg,ear);
      if(at-b.t>RANGE/a.c)continue;
      roots(out.voices,seg,at,ear,inside,velocity,axis);
      if(at>=this.duration && (b.power>.002 || b.speed>5 || b.jets>.01)){
        const d=length(arcTo(ear.s,b.s),b.y-ear.y,b.h-ear.h);
        if(d<RANGE)latest=Math.max(latest,b.t+d/b.c);
      }
    }
    for(const wave of waves.values())if(wave.valid){
      const {key,t,c,x,y,z,d,density}=wave;
      for(const part of LET_GO)
        hit(key+part.which,part.which,t+part.after,c,x,y,z,d,density,.68*part.k);
    }
    for(const e of this.events){
      if(e.t>at || at-e.t>RANGE/e.c)continue;
      const x=arcTo(ear.s,e.s),y=e.y-ear.y,z=e.h-ear.h,d=length(x,y,z);
      if(d<RANGE)hit(e.t+e.kind,e.kind,e.t,e.c,x,y,z,d,e.density,e.kind==='touch'?.32:.12);
    }
    out.voices.sort((a,b)=>b.drive+b.wind-a.drive-a.wind);
    out.voices.length=Math.min(out.voices.length,4);
    out.voices.sort((a,b)=>a.emission-b.emission);
    if(out.voices.length)this.fadeUntil=Math.max(this.fadeUntil,at+.12);
    out.tailSeconds=clip(Math.max(latest,this.fadeUntil)-at,0,MAX_TAIL);
    out.pending=out.tailSeconds>0;
    return out;
  }
}

// The main instrument already owns the user gesture, volume, mute,
// compressor, ceiling and destination. Reuse one input per instrument.
const buses=new WeakMap();
function arrivalBus(engine) {
  if(!buses.has(engine))buses.set(engine,engine.bus('arrival'));
  return buses.get(engine);
}
const chain=(...nodes)=>{for(let i=1;i<nodes.length;i++)nodes[i-1].connect(nodes[i]);};
const aim=(param,value,t)=>param?.setTargetAtTime(value,t,.035);

class VoiceBank {
  constructor(engine,cache) {
    this.engine=engine;this.bus=arrivalBus(engine);
    const ac=this.ac=this.bus.ac;
    this.master=ac.createGain();this.master.gain.value=0;
    this.master.connect(this.bus.ear);
    this.master.gain.setTargetAtTime(1,ac.currentTime,.012);
    this.loops=[];this.sources=new Set();this.cache=cache;
  }

  source(buffer,loop=false) {
    const s=this.ac.createBufferSource();
    s.buffer=buffer;s.loop=loop;
    this.sources.add(s);
    s.onended=()=>{
      this.sources.delete(s);s.disconnect();
      if(this.closed&&!this.sources.size)this.master.disconnect();
    };
    return s;
  }

  channel() {
    const ac=this.ac,filter=ac.createBiquadFilter();
    filter.type='lowpass';filter.Q.value=.64;
    const pan=ac.createStereoPanner?.()||ac.createGain();
    chain(filter,pan,this.master);
    return {filter,pan};
  }

  continuous(voice) {
    const group=this.channel();
    for(const [name,bed] of [['drive','roar'],['wind','wind']]){
      // Independent nodes share the game's prepared sample buffers.
      // Neither the live loop phase nor its playback rate is ever changed.
      const buffer=this.engine.buffers.get(bed)||this.engine.noiseBuf;
      const src=this.source(buffer,true),gain=this.ac.createGain();
      gain.gain.value=0;
      chain(src,gain,group.filter);
      src.start(this.bus.now(),voice.emission%buffer.duration);
      group[name]={gain:gain.gain,rate:src.playbackRate};
    }
    return group;
  }

  pulse(hit){
    if(this.sources.size>=20)return;
    const ac=this.ac,shock=hit.kind==='nose'||hit.kind==='tail';
    let buffer=this.engine.noiseBuf;
    if(shock){
      if(!this.cache.has(hit.kind)){
        const rate=Math.min(ac.sampleRate,22050);
        const channels=blast(rate,{...(hit.kind==='nose'?NOSE_BOOM:TAIL_BOOM),hard:.68,seconds:.8});
        const b=ac.createBuffer(channels.length,channels[0].length,rate);
        channels.forEach((x,i)=>b.getChannelData(i).set(x));
        this.cache.set(hit.kind,b);
      }
      buffer=this.cache.get(hit.kind);
    }
    const group=this.channel(),src=this.source(buffer),g=ac.createGain(),now=this.bus.now();
    chain(src,g,group.filter);
    if(group.pan.pan)group.pan.pan.value=hit.pan;
    group.filter.frequency.value=Math.min(ac.sampleRate*.45,hit.cutoff);
    if(shock){
      g.gain.value=hit.level;src.start(now);
    }else{
      group.filter.frequency.value=Math.min(group.filter.frequency.value,
        hit.kind==='touch'?520:hit.kind==='gear'?1800:890);
      const life=hit.kind==='touch'?.32:.19;
      g.gain.setValueAtTime(0,now);
      g.gain.linearRampToValueAtTime(hit.level*2.7,now+.009);
      g.gain.exponentialRampToValueAtTime(.00001,now+life);
      src.start(now,0,life);
    }
  }

  apply(frame){
    const now=this.ac.currentTime;
    for(let i=0;i<Math.max(frame.voices.length,this.loops.length);i++){
      const voice=frame.voices[i];
      const group=this.loops[i]??=this.continuous(voice);
      aim(group.drive.gain,voice?.drive||0,now);
      aim(group.wind.gain,voice?.wind||0,now);
      if(!voice)continue;
      aim(group.drive.rate,voice.pitch,now);
      aim(group.wind.rate,voice.rush,now);
      aim(group.filter.frequency,Math.min(this.ac.sampleRate*.45,voice.cutoff),now);
      aim(group.pan.pan,voice.pan,now);
    }
    for(const hit of frame.hits)this.pulse(hit);
  }

  close(){
    if(this.closed)return;
    this.closed=true;
    const t=this.ac.currentTime;
    this.master.gain.cancelScheduledValues(t);
    this.master.gain.setTargetAtTime(0,t,.006);
    for(const src of this.sources)src.stop(t+.034);
    if(!this.sources.size)this.master.disconnect();
  }
}

export class ArrivalSound {
  constructor(ctx){
    this.ctx=ctx;this.cache=new Map();this.pending=false;this.tailSeconds=0;
    this.frame=idle();this.active=false;this.failed='';
  }
  silence(){
    this.bank?.close();this.bank=null;
  }
  update(input){
    if(!this.ctx)return;
    const {track,at,dt,paused,seek}=input,{core,sound}=this.ctx;
    if(!track || typeof track.read!=='function' || !finite(at) ||
      !finite(track.duration) || !(track.duration>0) || !core?.ringAir?.open){
      this.stop();return;
    }
    // At the last visual sample the original parked craft is back. Its
    // independent cooling ticks can resume while distant waves finish.
    const replacing=at<track.duration;
    if(this.active!==replacing){
      sound?.set?.('arrival',replacing);
      this.active=replacing;
    }
    const prior=this.at;
    const jump=seek || track!==this.track || at<prior || Math.abs(at-prior-dt)>.25 || dt>.3;
    if(jump){
      this.silence();
      this.pending=false;this.tailSeconds=0;
    }
    this.at=at;
    if(paused || !(dt>0) || !sound?.on || !sound.engine || sound.volume?.()===0){
      this.silence();
      this.frame=idle();
      if(!paused && dt>0){this.pending=false;this.tailSeconds=0;}
      if(this.field)this.field.last=null;
      return;
    }
    try{
      if(this.track!==track){
        this.profile??=airTable(core);
        this.field=new ArrivalField(track,this.profile,airAt(core,0).sound);
        this.track=track;
      }
      const frame=this.frame=this.field.sample({...input,seek:jump});
      this.pending=frame.pending;this.tailSeconds=frame.tailSeconds;
      if(this.bank?.engine!==sound.engine)this.silence();
      if(frame.voices.length||frame.hits.length)this.bank??=new VoiceBank(sound.engine,this.cache);
      this.bank?.apply(frame);
      // Waiting on a returning wave need not keep silent engine loops alive.
      if(!frame.pending || at>=this.field.fadeUntil)this.silence();
    }catch(error){
      // Do not interrupt the walk, the original mix or the recorder if
      // an audio device becomes unavailable during a review.
      this.failed=String(error.message||error);
      this.silence();this.pending=false;this.tailSeconds=0;
    }
  }
  stop(){
    this.silence();
    if(this.active)this.ctx?.sound?.set?.('arrival',false);
    this.active=false;this.pending=false;this.tailSeconds=0;
    this.frame=idle();this.track=this.field=this.at=null;
  }
  dispose(){
    this.stop();this.cache.clear();this.ctx=null;
  }
}
