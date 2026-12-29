// Incremental input to the same Ring propagation and Web Audio graph as
// ArrivalSound. Only native observations up to the present time exist here.
// No lookahead, replay clock, fixed camera or second flight mixer. MIT.
import {ArrivalField,ArrivalSound,arrivalEmission} from './arrival-sound.js';
import {monitorInput24} from './pass24.js';
import {airTable} from './ring-air.js';
import {arcTo,C_OPEN} from './sound-ring.js';
import {DT} from './core.js';
import {dot} from './frames.js';

const {abs,hypot,min,max}=Math;
const RANGE=8500,DIRECT=RANGE/C_OPEN+DT,FULL=95;
const silent=()=>({voices:[],hits:[],delay:null,next:null,pending:false,tailSeconds:0,routed:false});
const between=(a,b,t)=>a+(b-a)*t;

class LiveField27 extends ArrivalField {
  constructor(core,source){
    super({duration:0,read:()=>null},airTable(core));
    this.source=source;
    this.runNumber=0;
    this.trimAt=0;
  }
  append(pose,time){
    this.duration=time;
    // Keep returning waves for one circumference. Ordinary engine samples
    // cannot travel that far, even if the listener starts moving towards them.
    if(time>=this.trimAt){
      this.trimAt=time+.5;
      this.segments=this.segments.filter(q=>time-q.b.t<=(q.run?FULL:DIRECT));
      this.events=this.events.filter(q=>time-q.t<=DIRECT);
      if(this.heard.size>256)this.heard=new Set([...this.heard].slice(-128));
    }
    const a=this.prior;
    const b=this.prior=pose?.inAir?arrivalEmission(this.source,time,this.table,C_OPEN,a):null;
    if(!a||!b||abs(time-a.t-DT)>1e-6){this.run=null;return}
    const dt=b.t-a.t;
    const v=[(b.s-a.s)/dt,(b.y-a.y)/dt,(b.h-a.h)/dt];
    // Refuse a jump between disconnected observations, including a view
    // rehydrated at a different point of the flight with the same clock.
    if(hypot(...v.map((n,k)=>n*dt-.5*dt*(a.velocity[k]+b.velocity[k])))>.35){
      this.run=null;return;
    }
    if(!this.run&&(a.mach>=1||b.mach>=1)){
      // A clip starting above Mach one has no observed onset. Its interior
      // cone may still cross the listener. Never add a shell at that cut.
      const started=a.mach<1,f=started?(1-a.mach)/(b.mach-a.mach):0;
      this.run={id:++this.runNumber,started,first:a.t+dt*f};
      if(started)this.run.origin={s:between(a.s,b.s,f),y:between(a.y,b.y,f),h:between(a.h,b.h,f),
        density:between(a.density,b.density,f),c:a.c};
    }
    const run=this.run;
    if(run){
      run.truncated=b.mach>=1;
      run.last=run.truncated?time:a.t+dt*(a.mach-1)/(a.mach-b.mach);
      if(!run.truncated)this.run=null;
    }
    // A motionless, powered-down ship sheds no rolling wind in a breeze.
    if(run||a.power||b.power||a.speed||b.speed||a.jets||b.jets)
      this.segments.push({a,b,v,square:dot(v,v),run});
    const mark=kind=>this.events.push({...b,kind});
    if(a.power<=.01&&b.power>.01)mark('start');
    if(a.power>.01&&b.power<=.01)mark('idle');
    if(Math.round(a.flap)!==Math.round(b.flap))mark('gear');
    if(!this.touched&&pose.onDeck){mark('touch');this.touched=true}
  }
  // Estimate the countdown to an emission already in the air at the ear's
  // current location. The actual crossing uses the moving-ear solver.
  countdown(at){
    const ear=this.last;
    if(!ear)return null;
    let due=Infinity;
    for(const {b} of this.segments){
      if(at-b.t>DIRECT)continue;
      const d=hypot(arcTo(ear.s,b.s),b.y-ear.y,b.h-ear.h);
      const now=b.t+d/b.c;
      if(d<RANGE&&now>at)due=min(due,now);
    }
    return due<Infinity?due-at:null;
  }
  sample(input){
    const out=super.sample(input);
    let loudest=0;
    const room=input.inside ? .23 : 1;
    out.delay=null;
    out.next=out.voices.length?null:this.countdown(input.at);
    // Retain the original attack and Doppler. On speakers bring a quiet,
    // distant flyover above the nearby pool, tapering the extra trim away
    // as the direct signal grows. Never raise a boom or a discrete impact.
    for(const v of out.voices){
      const trim=1+14/(1+(v.drive+v.wind)/(.003*room));
      // +23 at very low drive, asymptotically at most .055 more.
      // Compress before the room loss so closing a door still has the
      // same effect at all powers and in both parts of a Mach cone.
      v.drive-=.055*room*Math.expm1(-23*v.drive/(.055*room));
      v.wind*=trim;
      const power=v.drive+v.wind;
      if(power>loudest){loudest=power;out.delay=v.delay}
    }
    return out;
  }
}

// Frames that merely draw another eye or UI refresh leave loops alone.
// Muting releases output but keeps observing physical wave crossings.
export class BeaconSound27 extends ArrivalSound {
  constructor(ctx){
    const district=monitorInput24(ctx),walk=monitorInput24({get sound(){return ctx.sound}});
    super({core:ctx.core,sound:district});
    this.district=district;this.walk=walk;this.game=ctx;
  }
  append(pose,time){
    if(!this.field){
      if(!pose?.inAir)return;
      // ArrivalSound consumes the prepared field directly. This is the
      // single current sample, never a file of future coordinates.
      this.track={duration:time+DT,read:()=>this.source};
      this.field=new LiveField27(this.ctx.core,this.track);
      this.field.touched=pose.onDeck;
    }
    this.track.duration=time+DT;
    this.source=pose?.onDeck&&!pose.throttle&&Math.hypot(...pose.velocity)<.25?
      {...pose,speed:0,mach:0,pushX:0,pushY:0,pushZ:0}:pose;
    this.field.append(pose,time);
    this.source=null;
  }
  listen({at,ear,right,inside,paused,walking}){
    if(!this.field)return silent();
    const sound=walking?this.walk:this.district;
    if(sound!==this.ctx.sound){this.silence();this.ctx.sound=sound}
    const dt=at-(this.at??at),engine=sound.engine,state=this.game.sound?.engine?.ac?.state;
    const active=!paused&&sound.on&&engine&&sound.volume()>0&&
      (!state||state==='running')&&!globalThis.document?.hidden;
    if(active&&dt===0&&this.bank?.engine===engine)return {...this.frame,hits:[]};
    const seek=dt<0||dt>.25;
    const input={at,ear,right,inside,paused:paused||seek,dt,seek,track:this.track};
    if(!active||seek||!(dt>0)){
      this.silence();this.at=at;
      this.frame=this.field.sample(input);
      this.frame.routed=false;
    }else{
      this.failed='';
      super.update(input);
      if(this.failed)return silent();
      this.frame.routed=!!this.bank;
    }
    return this.frame;
  }
}
