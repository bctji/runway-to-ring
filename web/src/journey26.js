// Web 26. The flight host is the sole owner of the station clock. A
// tangent interior and the native pedestrian are mutually exclusive.
// A ride moves two real cabins, with their passengers' offsets retained.
import {pages26,more26} from './equipment26.js';
import {PLACE} from './walk-core.js';
import {stopAt26} from './line26-plan.js';
import {line26} from './line26.js';
import {place26,arrival26,toFloor26,leaving26} from './threshold26.js';
import {words26} from './journey26-words.js';
import {direction26,destinations26,route26} from './way26.js';
import {JourneyPanel26} from './journey26-panel.js';
const codes={w:'KeyW',a:'KeyA',s:'KeyS',d:'KeyD',Shift:'ShiftLeft',
 ArrowLeft:'ArrowLeft',ArrowRight:'ArrowRight'};
const outside=v=>v?.on&&!v.earth14&&(v.core?.o?.craft||v.ctx26?.ferry27?.active)&&v.core.o.open&&!v.rescue14&&
 !v.down&&!v.eva?.active&&!v.reading&&!v.readingOn&&!v.arrival?.clock?.playing;
export class Journey26{
  constructor(ctx){
    this.ctx=ctx;this.line=line26;this.leaving=leaving26;
    this.page=0;
    this.panel=typeof document!=='undefined'?new JourneyPanel26(this):null;
    this.route=null;this.outbound=false;this.rider=null;
  }
  get busy(){return this.line.active}
  get busyText(){return words26().rest}
  get locked(){
    const c=this.ctx;
    return this.panel?.covered||c.atlas?.box?.open||c.service25?.active||c.advice25?.active||c.moon21?.active||
      c.pilot22?.active||c.walk.ringLine.active||c.xr?.review?.active||c.xr?.foot?.aim?.busy
  }
  reset(v){
    this.line.stop(v);this.panel?.hide();
    if(this.away&&!this.away.bad)this.away.save();
    this.engaged=false;this.page=0;this.away=null;this.rider=this.route=this.request=this.stopId=null;
    this.outbound=this.held=this.blocked=this.releasedHere=this.paused=false;
    if(this.ctx.ring?.open)this.ctx.ring.open.walk26=null;
  }
  entered(h,entry){
    this.panel?.hide();
    this.away=null;
    this.route=h.area.s.location;this.outbound=!entry;
    this.blocked=false;this.stopId=null;this.held=false;
    this.ctx.walk.v.usePulse=false;
    if(entry){
      h.ui.controls.crossing(this.ctx.xr,entry.keys);
      h.warm=0;
    }
  }
  closed(h,through){
    this.blocked=false;
    this.away=through?h.area:null;
    const v=this.ctx.walk.v;
    this.releasedHere=!through&&h.foot&&v.on&&!!arrival26(v.core.o,v.look);
    if(!through){this.route=null;this.panel?.hide()}
  }
  inDistrict(h){
    const a=h.area;
    if(this.blocked)return words26().wait;
    if(!a||h.paused||a.rc||a.pc||a.swimming||a.sleeping||a.inLift)return '';
    if(a.s.location!==this.route){this.route=a.s.location;this.outbound=true}
    const look=h.ctx.xr?.active?h.observer().heading-a.p.yaw:0;
    const inward=!this.outbound&&(a.home?a.p.x<0||a.p.z> -27:a.p.z<4);
    if(!inward)this.outbound=true;
    return direction26(a,inward,look)||''
  }
  exit(h,now){
    const {ctx:c}=this,w=c.walk,v=w.v,x=c.xr,a=h.area;
    if(this.busy||this.locked||!h.active||h.paused||a.pc||a.rc||a.sleeping||a.inLift||
       x?.active&&(!x.pose||x.pose.emulatedPosition||x.exiting))return;
    const dest=toFloor26(a.s.location,a.p);
    const fresh=!v.on;
    if(c.ferry27?.gate&&c.core.deck?.onDeck){this.blocked=true;return}
    if(fresh&&!w.start(c.ferry27?.gate?PLACE.floor:PLACE.craft)){this.blocked=true;return}
    if(v.rescue14||v.eva?.active||!place26(v,dest)){
      if(fresh)w.stop('');
      this.blocked=true;
      return;
    }
    // Transfer only held physical direction keys. A virtual button's
    // release belongs to the retiring pointer surface.
    const k=h.ui.controls,buttons=new Set(k.pointer.values()),pressed=Object.keys(codes).filter(q=>k.keys.has(codes[q])||
      q==='Shift'&&k.keys.has('ShiftRight'));
    h.close(true);this.route=a.s.location;this.outbound=true;this.held=true;
    w.gait.reset();v.sayUntil=1;
    if(x?.active)x.joinWalk26(now);
    else for(const key of pressed)if(!buttons.has(codes[key]))c.input.held.add(key);
    Object.assign(c.state,{warp:1,running:1,last:now,debt:0});
    this.lastEdge={id:this.route,t:c.core.s.t,way:'out',...dest};
    this.request=null;
    return true
  }
  enter(v){
    const c=this.ctx,o=v.core.o;
    if(!outside(v)||this.locked||this.busy||!o.ground||o.wading||o.climbing||o.h>.42||
       c.xr?.foot&&c.xr.foot.mode!=='walk'||!c.home24?.visitable)return false;
    const target=arrival26(o,v.look);
    if(!target){this.releasedHere=false;return false}
    // A deliberate return to a suspended floor walk must not reopen the
    // room because of residual walking momentum. Crossing out of
    // the site envelope re-arms the next physical entry.
    if(this.releasedHere)return false;
    this.releasedHere=false;
    target.keys=Array.from(c.input.held,k=>codes[k]).filter(Boolean);
    if(!c.home24.open('resume',false,target))return false;
    this.lastEdge={id:target.id,t:c.core.s.t,way:'in',s:o.s,c:o.c,...target.p};
    return true;
  }
  choices(v){
    if(this.busy||!outside(v)||this.locked||!this.line.canBoard(v))return [];
    return destinations26(stopAt26(v.core.o)?.id)
  }
  choose(v,index){
    const id=this.choices(v)[index];
    if(id)this.request=id
  }
  before(v,c){
    const pressed=c.use&&!this.held;this.held=!!c.use;
    const at=stopAt26(v.core.o);
    if(!this.busy&&at&&outside(v)&&!this.locked){
      if(pressed&&!this.request)this.choose(v,0);
      c.use=false;
      if(this.request&&this.choices(v).includes(this.request)){
        const result=this.line.start(v,this.request);
        if(result.ok){this.route=this.request;this.outbound=false;this.stopId=at.id}
        else this.notice(result.message)
      }
    }
    this.request=null;
    this.line.controls(v,c);
  }
  notice(s){
    this.message=s;this.until=performance.now()+3500;
    this.ctx.xr?.foot?.message(s,performance.now());
    this.ctx.say?.(s);this.ctx.walk.v.sayUntil=this.until
  }
  faster(v){
    if(!this.busy||this.line.trip.elapsed>=this.line.trip.dock)return;
    v.warp=v.warp===1?4:v.warp===4?12:1
  }
  after(v,n){
    if(this.away&&n>0&&!this.ctx.home24?.active){
      this.away.away26(n);
      if(this.away.s.time-this.away.lastSave>=30&&!this.away.bad)this.away.save()
    }
    if(this.busy){
      const r=this.line.step(v,n);
      if(this.line.trip?.landed)v.warp=1;
      if(r){
        if(!r.ok)this.notice(r.message);
        if(r.ok){this.stopId=this.route;this.outbound=false;this.held=true;v.hudNext=0}
      }
      return false
    }
    if(!outside(v)||this.locked)return false;
    const id=stopAt26(v.core.o)?.id;
    if(id&&id!==this.stopId){this.route=id;this.outbound=true}
    this.stopId=id;
    return this.enter(v)
  }
  cycle(v){
    if(!this.route&&outside(v)&&!this.locked&&route26(v,'gateway',true)?.inspect){
      if(!this.engaged){this.engaged=true;v.hudNext=0;return true}
    }
    if(!this.guide(v)?.inspect)return false;
    this.page=(this.page+1)%pages26;
    v.hudNext=0;
    return true;
  }
  guide(v,yaw=0){
    if(!outside(v)||this.ctx.home24?.active||this.locked)return null;
    const w=words26(),status=this.line.status(v);
    if(status)return {ride:true,label:status.line,line:status.line,hint:status.hint,range:0,bearing:0,
      speed:Math.round(this.line.pose?.speed||0),height:Math.round(this.line.pose?.h||0),rate:v.warp,destination:w[this.line.destination]};
    const choices=this.choices(v);
    const q=route26(v,this.route,this.outbound,yaw);
    if(!q&&!this.route){
      const gate=route26(v,'gateway',true,yaw);
      if(gate?.inspect&&this.engaged)return {...gate,hint:gate.inspect,readout:more26(!!this.ctx.xr?.active)}
    }
    if(choices.length)return {...q,platform:true,label:w.line,line:this.outbound?w.inside:q?.line||w.out,choices,
      hint:w[choices[0]]+'  /  '+w[choices[1]],exit:!this.outbound?w.out:w.inside};
    if(!q)return null;
    return {...q,hint:q.inspect||q.action||w.track,
      readout:q.inspect?more26(!!this.ctx.xr?.active):''}
  }
}
