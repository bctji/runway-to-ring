import {freightRows18} from './freight18.js';
// Live aircraft other than the player, heard from the current listener.
// Small subsonic ambient layer only. No explosions, radio, shock events,
// new audio context, future routes or calls into traffic control. MIT.
import {RING} from './core.js';
import {airTable,sigmaIn} from './ring-air.js';
import {arcTo,carry,C_OPEN,TOP_M,inRing} from './sound-ring.js';
import {ringFrame,siteDirToRing,inHall} from './walk-math.js';
import {local,HALL} from './visit-plan.js';
import {inSeat} from './xr-seat.js';

const finite=Number.isFinite, clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const norm=v=>Math.hypot(...v),dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const difference=(a,b,ring)=>[ring?arcTo(b[0],a[0]):a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const valid=p=>p?.length===3&&p.every(finite);
const mix=(a,b,k)=>a+(b-a)*k;
const MAX=3,REACH=1400,HISTORY=5.5,MAX_OBSERVATIONS=292;
const TYPES={jet:1,regional:1.15,heavy:.74,transfer:.84,cargo:.63,tanker:.56};

// The traffic model supplies actual station thrust. Airport aircraft have
// a phase and an observed speed, from which we estimate engine load.
function emission(a,ring,t,table){
  if(!a||!Number.isSafeInteger(a.id)||a.id<=0||a.own||a.ownship||a.player||
    !Object.hasOwn(TYPES,a.kind)||ring!==['transfer','cargo','tanker'].includes(a.kind))return null;
  const p=ring?[a.s,a.c,a.h]:[a.e,a.n,a.h];
  if(!valid(p))return null;
  const v=clamp((a.speed||0)/85,0,1);
  const power=ring?a.thrust:finite(a.thrust)?a.thrust:
    ['roll','climb','go-around'].includes(a.phase) ? .74+.25*v:
    ['taxi','hold','hold-short'].includes(a.phase) ? .13+.27*v:
    ['parked','service','shutdown'].includes(a.phase)?0:.22+.24*v;
  if(!finite(power))return null;
  const density=ring?(p[2]<0||p[2]>=TOP_M||Math.abs(p[1])>RING.width/2?0:sigmaIn(table,p[2])):
    Math.exp(-Math.max(0,a.agl??p[2])/8500);
  return {t,p,power:clamp(power,0,1),density,kind:a.kind};
}

// Flight camera's right unit vector in east/north/up. Compose physical
// head rotation in seat coordinates before projecting into the Ring.
function rightOf(ctx){
  const m=ctx.camera?.matrixWorld?.elements;
  if(!m)return ctx.axes?.right;
  const xr=ctx.xr;
  let u=1,v=0,w=0;
  if(xr?.active&&xr.pose?.transform?.orientation&&xr.origin){
    const [x,y,z,r]=inSeat(xr.pose.transform,xr.origin).quat;
    u=1-2*(y*y+z*z);v=2*(x*y+r*z);w=2*(x*z-r*y);
  }
  const at=i=>m[i]*u+m[i+4]*v+m[i+8]*w;
  return [at(0),-at(2),at(1)];
}
function tangent(axis,a){
  const c=Math.cos(a),s=Math.sin(a);
  return [axis[0]*c-axis[2]*s,axis[1],-axis[0]*s-axis[2]*c];
}
function listener(ctx,i,walk,table){
  const s=ctx.core.s,cockpit=!ctx.spot15&&!i.outside;
  if(walk){
    const riding=ctx.journey26?.busy&&ctx.journey26.rider;
    const o=riding||walk.v.core.o,axes=ctx.xr?.foot?.listener?.axes;
    if(!o.open||o.where!==2||walk.v.rescue14||walk.ringLine?.active)return null;
    if(walk.v.eva?.active){
      const suit=walk.v.eva.pack.o,[x,y,z]=suit.eye;
      if(suit.pressure<=0)return null;
      const angle=Math.atan2(x,z);
      return {p:[angle*RING.floor,y,RING.floor-Math.hypot(x,z)],density:clamp(suit.pressure/101325,0,1),
        right:tangent(valid(axes?.right)?axes.right:suit.right,angle),inside:true};
    }
    const yaw=walk.v.look.heading,at=local(o),h=o.h+1.7;
    const inside=!!riding||(o.h<HALL.ceiling&&Math.abs(at.x)<HALL.x&&at.z>=HALL.front&&at.z<=HALL.back)||inHall(o.s,o.c);
    return {p:[o.s,o.c,h],density:sigmaIn(table,h),inside,
      right:valid(axes?.right)?tangent(axes.right,o.s/RING.floor):[-Math.sin(yaw),Math.cos(yaw),0]};
  }
  if(!valid(ctx.cam))return null;
  const right=rightOf(ctx);
  if(!valid(right))return null;
  if(table){
    const {arc,y,h}=inRing(ctx.cam,s,{});
    if(Math.abs(y)>RING.width/2||h<0||h>=TOP_M)return null;
    return {p:[arc,y,h],right:tangent(siteDirToRing(ringFrame(s),right),arc/RING.floor),
      density:sigmaIn(table,h),inside:cockpit};
  }
  if(Math.hypot(...ctx.cam)>28000)return null;
  return {p:ctx.cam.slice(),right,density:finite(i.earAir)?i.earAir:1,inside:cockpit};
}

// For an observed subsonic segment, reception time is monotone. Locate
// the bracket for this ear, then refine t_emit + distance/c = t_now.
function receive(id,list,ear,t,c,ring,velocity){
  if(list.length<2)return null;
  const delta=q=>difference(q.p,ear.p,ring);
  const early=q=>q.t+norm(delta(q))/c<=t;
  let lo=0,hi=list.length-1;
  if(!early(list[lo])||list[hi].t+norm(delta(list[hi]))/c<t)return null;
  while(hi-lo>1){
    const mid=(lo+hi)>>1;
    if(early(list[mid]))lo=mid;else hi=mid;
  }
  const a=list[lo],b=list[hi],dt=b.t-a.t;
  if(!(dt>0)||a.density<=0||b.density<=0)return null;
  const first=delta(a),shift=difference(b.p,a.p,ring);
  if(norm(shift)>=dt*c)return null;
  const distance=k=>Math.hypot(first[0]+k*shift[0],first[1]+k*shift[1],first[2]+k*shift[2]);
  let l=0,r=1;
  for(let j=0;j<11;j++){
    const k=(l+r)/2;
    if(a.t+k*dt+distance(k)/c<=t)l=k;else r=k;
  }
  const k=(l+r)/2,d=distance(k);
  if(d>=REACH)return null;
  const dir=first.map((x,i)=>(x+shift[i]*k)/Math.max(d,.5));
  const air=carry(mix(a.density,b.density,k),ear.density);
  const power=mix(a.power,b.power,k);
  const gain=.034*power*air*Math.min(1,(80/Math.max(1,d))**.8)*(1-(d/REACH)**2)*(ear.inside ? .33:1);
  if(!(gain>.00004))return null;
  const doppler=clamp((c+dot(velocity,dir))/Math.max(.3*c,c+dot(shift,dir)/dt),.55,1.85);
  return {id,distance:d,emitted:a.t+k*dt,gain:Math.min(.034,gain),doppler,
    pan:clamp(dot(dir,ear.right),-.94,.94),
    rate:TYPES[a.kind]*(.66+.55*power)*doppler,
    cutoff:Math.max(270,(ear.inside?980:4700)/(1+d/420))};
}

export class GuestField15 {
  constructor(){this.reset();}
  reset(){this.history=new Map();this.last=null;this.voices=[];}
  frame(t,actors,ear,table=null,c=C_OPEN){
    const ring=!!table;
    if(!finite(t)||!Array.isArray(actors)||!valid(ear?.p)||!valid(ear.right)||
      !(ear.density>0)||!finite(c)||c<280||c>390){
      this.reset();return this.voices;
    }
    if(this.last&&(this.last.ring!==ring||t<this.last.t||t-this.last.t>.3))this.reset();
    if(this.last?.t===t)return this.voices;
    const dt=this.last?t-this.last.t:0;
    let velocity=dt>0?difference(ear.p,this.last.p,ring).map(v=>v/dt):[0,0,0];
    if(norm(velocity)>(ear.walk?13:300))velocity=[0,0,0];
    this.last={t,p:ear.p.slice(),ring};
    for(const a of actors){
      const event=emission(a,ring,t,table);
      if(!event)continue;
      let list=this.history.get(a.id);
      const old=list?.at(-1);
      if(old?.t===t)continue;
      if(!old||old.kind!==event.kind||t-old.t>.3||
         norm(difference(event.p,old.p,ring))>=c*(t-old.t)){
        list=[];this.history.set(a.id,list);
      }
      list.push(event);
    }
    const heard=[];
    for(const [id,list] of this.history){
      while(list.length&&(list.length>MAX_OBSERVATIONS||list[0].t<t-HISTORY))list.shift();
      if(!list.length){this.history.delete(id);continue;}
      const v=receive(id,list,ear,t,c,ring,velocity);
      if(v)heard.push(v);
    }
    heard.sort((a,b)=>b.gain-a.gain||a.id-b.id);
    return this.voices=heard.slice(0,MAX);
  }
}

// Use the existing prepared noise beds and the ambient bus, which already
// observes world speed, limiter and master volume. Each guest gets a private
// pair of playback nodes. No change to the player's loops or their rates.
function channel(engine,v){
  const ac=engine.ac,filter=ac.createBiquadFilter(),pan=ac.createStereoPanner?.()||ac.createGain();
  const gate=ac.createGain(),sources=[],fan=ac.createBiquadFilter();
  filter.type='lowpass';filter.Q.value=.66;
  fan.type='bandpass';fan.Q.value=2.1;fan.connect(filter);
  gate.gain.value=0;
  filter.connect(pan);pan.connect(gate);gate.connect(engine.around);
  try{
    for(const bed of ['roar','wind']){
      const src=ac.createBufferSource(),level=ac.createGain();
      src.buffer=engine.buffers?.get(bed)??engine.noiseBuf;
      src.loop=true;level.gain.value=bed==='roar' ? .76:.24;
      src.connect(level);level.connect(bed==='roar'?filter:fan);
      sources.push(src);
      src.start(ac.currentTime,(v.emitted+v.id*.37)%src.buffer.duration);
    }
  }catch(error){
    gate.disconnect();
    for(const src of sources){src.disconnect();try{src.stop();}catch{}}
    throw error;
  }
  return {
    set(q){
      const now=ac.currentTime;
      const aim=(p,x)=>p?.setTargetAtTime(x,now,.028);
      aim(pan.pan,q.pan);aim(filter.frequency,Math.min(q.cutoff,ac.sampleRate*.42));
      aim(fan.frequency,Math.min(1480*q.rate,ac.sampleRate*.4));
      aim(sources[0].playbackRate,q.rate);aim(sources[1].playbackRate,.82*q.rate);
      gate.gain.cancelScheduledValues(now);
      aim(gate.gain,q.gain);
      // The XR pump may cease entirely on tracking loss or browser pause.
      gate.gain.setTargetAtTime(0,now+.135,.014);
    },
    close(){
      const now=ac.currentTime;
      gate.gain.cancelScheduledValues(now);
      gate.gain.setTargetAtTime(0,now,.005);
      sources[0].onended=()=>gate.disconnect();
      for(const src of sources)src.stop(now+.03);
    }
  };
}

export class TrafficAudio15 {
  constructor(){this.field=new GuestField15();this.live=new Map();}
  stop(){
    for(const voice of this.live.values())voice.close();
    this.live.clear();
    if(this.field.last)this.field.reset();
    this.engine=null;
  }
  update(ctx,engine,i,walk=null,profile=null){
    const s=ctx.core?.s,fleet=ctx.traffic15,xr=ctx.xr;
    if(this.failed||!fleet?.enabled||!engine?.around||engine.ac?.state!=='running'||i.muted||!(i.volume>0)||
      !(i.warp>0&&i.warp<=2)||i.skipping||ctx.state?.held||ctx.state?.whole===false||
      ctx.cinema?.playing||ctx.replay?.playing||ctx.autoland?.film?.on||ctx.cityGuard?.hit||s?.crashed||
      (xr&&xr.active!==false&&(xr.menu||xr.review?.active||xr.review?.player||xr.escape?.active||xr.exiting||xr.foot?.mode==='pause'))||
      (xr?.active&&xr.session?.visibilityState&&xr.session.visibilityState!=='visible')||
      globalThis.document?.hidden||!finite(s?.t)||s.t<0)return this.stop();
    const ring=!!walk||s.ringRange<9000;
    if(ring&&!ctx.core.ringAir?.open)return this.stop();
    const observed=ring?fleet.rt:fleet.et;
    if(!finite(observed)||Math.abs(observed-s.t)>.00001)return this.stop();
    if(this.engine!==engine)this.stop();
    if(this.field.last?.t===s.t)return;
    this.engine=engine;
    try{
      const table=ring?(profile??(this.table??=airTable(ctx.core))):null;
      const ear=listener(ctx,i,walk,table);
      if(!ear)return this.stop();
      ear.walk=!!walk;
      const voices=this.field.frame(s.t,ring?fleet.ships.concat(freightRows18(fleet.freight)):fleet.air,ear,table,ring?C_OPEN:i.sound);
      for(const [id,ch] of this.live)if(!voices.some(v=>v.id===id)){ch.close();this.live.delete(id);}
      for(const v of voices){
        if(!this.live.has(v.id))this.live.set(v.id,channel(engine,v));
        this.live.get(v.id).set(v);
      }
    }catch(error){
      this.stop();
      if(!this.failed){this.failed=String(error.message||error);console.warn('Guest audio off',this.failed);}
    }
  }
}
