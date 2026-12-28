// Gateway freight operations. Only accepted fixed-clock samples can start
// flights or move material. Views, tracks and forecasts are observations. MIT.
import {DT,RING} from './core.js';
import {DECK_S,along} from './ring-land.js';
import {standing} from './ring-deck-plan.js';
import {schedule18,return18} from './booster-return18.js';
import {STANDS18,RAIL18,FOOT18,shoe18,initial18,basis18,point18,fly18,ground18} from './booster-flight18.js';
export {STANDS18};

const R=RING.floor;
const modeOk=m=>m==='auto'||m==='assist'||m==='manual';
const terminal=q=>(q.phase==='delivered'&&!q.departure)||q.phase==='missed'||q.phase==='impact'||q.phase==='landed'||q.phase==='handover';
const canRepeat=(q,room)=>q.phase==='handover'&&Number.isFinite(room?.[q.kind])&&room[q.kind]+1e-7>=STANDS18[q.kind].payload;

// Permanent red-line freight reservations are told to every overlapping
// walk tile. They do not change when the host swaps eyes, seats or views.
export function boosterWalkSolids18(s0,s1){
  const mid=(s0+s1)/2,extent=(s1-s0)/2;
  return Object.values(STANDS18)
    .filter(b=>Math.abs(along(b.s,mid))<=extent+RAIL18.r)
    .map(b=>({kind:'freight',s:b.s,c:b.c,r:RAIL18.r,h0:0,h1:RAIL18.h}));
}

function conflict(q,input,divert=false,ground=false,peer=null){
  const b=STANDS18[q.kind],y=b.c-(divert?59:0);
  function hazard(a,pad,margin){
    if(!a)return false;
    const s=Number.isFinite(a.sectorS)?a.sectorS+DECK_S:a.s;
    const h=a.height??a.h,c=a.c;
    if(!Number.isFinite(s)||!Number.isFinite(c)||!Number.isFinite(h))return true;
    if(h>1200||Math.abs(c)>900)return false;
    const u=(a.along??a.vsAlong??a.vs??0)*R/(R-h);
    const v=a.across??a.vsAcross??a.vc??0,w=a.vertical??a.vh??0;
    if(![u,v,w].every(Number.isFinite))return true;
    const tmax=ground?1:5;
    const dx=along(s,b.s),dy=c-y;
    const t=Math.min(tmax,Math.max(0,-(dx*u+dy*v)/(u*u+v*v||1)));
    if(Math.min(h,h+w*t)<(ground?30:115)&&Math.hypot(dx+t*u,dy+t*v)<pad)return true;
    if(ground)return false;
    const x=along(s,q.s)*(1-q.h/R),z=c-q.c,d=h-q.h;
    const du=u*(1-q.h/R)-q.vsAlong,dv=v-q.vsAcross,dw=w-q.vh;
    const step=Math.min(tmax,Math.max(0,-(x*du+z*dv+d*dw)/(du*du+dv*dv+dw*dw||1)));
    return Math.hypot(x+step*du,z+step*dv,d+step*dw)<margin;
  }
  if(input.blocked||input.link===false)return 'Approach clearance unavailable';
  if((input.ringRange??0)<9000&&hazard(input.deck,ground?32:48,57))return 'Ship in protected volume';
  if(hazard(input.walker,ground?13:32,32))return 'Walker in protected volume';
  if(hazard(peer,ground?21:35,37))return 'Other delivery in protected volume';
  for(const a of input.ships??[])if(hazard(a,ground?38:48,55))return 'Crossing station traffic';
  for(const a of input.obstacles??[])if(hazard(a,ground?19:38,40))return 'Obstruction reported';
  return '';
}

function advance(q,tick,input,fleet,peer){
  const b=STANDS18[q.kind];
  q.clock=tick*DT;
  q.flow=0;
  q.prior=q.visible&&!terminal(q)?{s:q.s,c:q.c,h:q.h,tiltS:q.tiltS,tiltC:q.tiltC,gear:q.gear,link:q.link}:null;
  if(terminal(q)){
    if(q.surface.dustCloud||q.surface.waterCloud)ground18(q);
    return;
  }
  if(q.departure){
    return18(q,tick,input,peer,obstruction);
    if(q.phase==='handover'){
      fleet.handoffs.push({...q.handover});
      if(fleet.handoffs.length>32)fleet.handoffs.shift();
    }
    return;
  }
  const u=input.controls??{},cmd=(!u.kind||u.kind===q.kind)&&!q.recovered?u:{};
  if(modeOk(cmd.mode))q.mode=cmd.mode;
  if(q.contact){
    ground18(q);
    if(!q.supported||q.phase==='missed')return;
    if(fleet.practice){q.phase='landed';q.reason='Practice only';return;}
    const block=conflict(q,input,false,true,peer);
    if(block){q.phase='paused';q.reason=block;return;}
    q.reason='';
    if(q.link<1){q.link=Math.min(1,q.link+DT/3);q.phase='connecting';return;}
    q.ready=true;
    const offered=q.payload<=b.flow*DT+1e-8?q.payload:b.flow*DT;
    let accepted=0;
    if(typeof input.accept==='function')accepted=input.accept(q.kind,offered,q.manifest,tick*DT,tick);
    if(!Number.isFinite(accepted)||accepted<0||accepted>offered+1e-8){
      q.reason='Invalid depot receipt';q.phase='paused';return;
    }
    if(!accepted){q.reason='Depot not accepting '+(q.kind==='cargo'?'cargo':'fuel');q.phase='paused';return;}
    accepted=Math.min(accepted,offered);
    // Compute the remainder from the same running sum as Depot17. A second,
    // independent subtraction can strand an unreceivable fraction of a gram.
    q.delivered+=accepted;
    if(b.payload-q.delivered<1e-7)q.delivered=b.payload;
    q.payload=b.payload-q.delivered;q.mass=q.dry+q.prop+q.payload;
    q.flow=accepted/DT;q.phase='transfer';
    if(q.payload===0){
      q.phase='delivered';q.flow=0;
      if(fleet.repeat)schedule18(q,tick,fleet.dwellTicks);
    }
    return;
  }
  const block=conflict(q,input,q.divert,false,peer);
  if(!q.visible){
    if(block){q.reason=block;return;}
    q.visible=true;q.phase='inbound';q.reason='';
  }
  q.age+=DT;
  // A manual exercise has the same protected airspace as the live arrival.
  // Check stopping room under limited lateral thrust before leaving its lane.
  if(q.mode!=='auto'&&!q.divert){
    const stop=v=>v*.8+v*Math.abs(v)/4.6;
    const x=q.s-b.s+stop(q.vsAlong),y=q.c-b.c+stop(q.vsAcross);
    if(Math.abs(x)>35||y>38||y< -55||q.h+stop(q.vh)>455){
      q.recovered=true;q.mode='auto';q.reason='Automatic recovery at corridor limit';
    }
  }
  const abort=cmd.abort&&!q.divert;
  if((block||abort)&&q.phase!=='go-around'){
    q.phase='go-around';q.goArounds++;q.clearTicks=0;q.blockedTicks=0;
    q.reason=block||'Diversion requested';
  }
  if(q.phase==='go-around'){
    if(block)q.blockedTicks++;
    q.clearTicks=block?0:q.clearTicks+1;
    // The reserve apron has no connection to the depot. A landing there
    // retains both cargo and hull. A queue cannot silently remove a body.
    if(!q.divert&&(abort||q.blockedTicks>=350)&&!conflict(q,input,true,false,peer)){
      q.divert=true;q.reason='Diverting to reserve apron';q.clearTicks=0;
    }
    const linedUp=!q.divert||Math.hypot(q.s-b.s,q.c-(b.c-59))<7;
    if(q.clearTicks>=100&&q.h>65&&linedUp){
      q.phase='inbound';q.reason=q.divert?'Diverting to reserve apron':'';
    }
  }
  fly18(q,cmd,input.airAt,q.clock,obstruction);
}

// A powerless vehicle can leave its assigned descent lane. Query the deck's
// own geometry against exactly the same hull used by the collision host,
// including the new safety rail. Stop on the first obstruction, even when
// the core of the vehicle would have reached bare plating farther ahead.
let scenery;
function obstruction(q){
  if(q.h>65||q.distance<4||!q.prior)return null;
  const near=Math.hypot(q.s-STANDS18.tanker.s,q.c-STANDS18.tanker.c)<30||
    Math.hypot(q.s-STANDS18.cargo.s,q.c-STANDS18.cargo.c)<30;
  const boxes=q.distance<45?[]:(scenery??=standing()).filter(b=>q.sectorS>b.s0-24&&q.sectorS<b.s1+24&&
    q.c>b.c0-24&&q.c<b.c1+24&&q.h<b.h1+20);
  if(!near&&!boxes.length)return null;
  let hit=null;
  probes(q,(_,s,c,h,vs,vc,vh,r)=>{
    function check(name,distance){
      const inside=t=>{
        const dt=(t-1)*DT;
        return distance(s+dt*vs,c+dt*vc,h+dt*vh)<=r;
      };
      const end=hit?.fraction??1;
      let lo=0,hi=end;
      if(!inside(hi)){hi*=.5;if(!inside(hi))return;}
      for(let i=0;i<14;i++){const t=(lo+hi)/2;if(inside(t))hi=t;else lo=t;}
      hit={name,fraction:hi};
    }
    for(const b of boxes)check(b.what,(x,y,z)=>Math.hypot(
      Math.max(0,b.s0+DECK_S-x,x-b.s1-DECK_S),Math.max(0,b.c0-y,y-b.c1),Math.max(0,b.h0-z,z-b.h1)));
    if(near&&h<6)for(const b of Object.values(STANDS18))check('freight rail',(x,y,z)=>Math.hypot(
      Math.max(0,Math.abs(Math.hypot(x-b.s,y-b.c)-(RAIL18.r-.09))-.09),Math.max(0,z-RAIL18.h,-z)));
  });
  return hit;
}

function probes(q,send){
  const b=basis18(q),p=q.prior??q,prev=basis18(p),k=R/(R-q.h);
  let index=0;
  const report=([s,c,h],before,r)=>{
    const vs=before?(s-before[0])/DT:k*q.vsAlong;
    const vc=before?(c-before[1])/DT:q.vsAcross;
    const vh=before?(h-before[2])/DT:q.vh;
    send(820000+q.id*32+index++,s,c,h,vs,vc,vh,r,'spacecraft');
  };
  const put=(x,y,z,r,a=x,j=y,l=z)=>report(point18(q,b,x,y,z),q.prior&&point18(p,prev,a,j,l),r);
  // The middle sections carry the widest load. The four moving shoes and
  // their braces remain collidable after shutdown and after a hard impact.
  for(const y of [-5,-2,1,4,7,10])put(0,y,0,y>=-2&&y<=7?4.18:2.91);
  const [d,y]=shoe18(q.gear),[d0,y0]=shoe18(p.gear);
  for(const [x,z] of FOOT18){
    put(d*x,y+.55,d*z,.96,d0*x,y0+.55,d0*z);
    put((d+1.7)*x*.5,(y-2)*.5,(d+1.7)*z*.5,1.65,(d0+1.7)*x*.5,(y0-2)*.5,(d0+1.7)*z*.5);
    put((d*.73+.44)*x,y*.73-.49,(d*.73+.44)*z,1.35,(d0*.73+.44)*x,y0*.73-.49,(d0*.73+.44)*z);
  }
  // The retractable line is a solid too, even during a depot pause.
  if(q.link>0){
    const stand=STANDS18[q.kind],anchor={s:stand.s,c:stand.c,h:0};
    const link=(a,t)=>point18(anchor,[[1,0,0],[0,1,0],[0,0,1]],(a.s-stand.s)*t,
      .08+(a.h-4.23)*t,-11.8+(a.c-stand.c+9.65)*t);
    for(let i=0;i<=9;i++)report(link(q,q.link*i/9),link(p,p.link*i/9),q.kind==='cargo'?1.25:.88);
  }
}

export class Booster18 {
  constructor({practice=false,repeat=false,dwell=90,serials={}}={}){
    this.practice=!!practice;
    this.repeat=!!repeat&&!this.practice;
    this.dwellTicks=Number.isFinite(dwell)&&dwell>=0?Math.ceil(dwell/DT):4500;
    this.serials={};
    for(const k of Object.keys(STANDS18)){
      const n=serials?.[k]??0;
      if(!Number.isSafeInteger(n)||n<0)throw new RangeError('Invalid delivery serial');
      this.serials[k]=n;
    }
    this.reset();
  }
  // A fresh scene cannot replay old manifest numbers into the same depot.
  // The host may copy .serials to a new instance within this same visit.
  reset(){this.tick=-1;this.actors=[];this.events=[];this.handoffs=[];}
  issue(q){
    q.serial=++this.serials[q.kind];
    q.manifest=q.id+(q.serial-1)*2;
    if(!Number.isSafeInteger(q.manifest))throw new RangeError('Delivery serial exhausted');
    return q;
  }
  request(kind,mode='auto'){
    if(!Object.hasOwn(STANDS18,kind)||!modeOk(mode)||this.actors.some(q=>q.kind===kind))return false;
    this.actors.push(this.issue(initial18(kind,mode)));
    this.actors.sort((a,b)=>a.id-b.id);
    return true;
  }
  sample(t,input={}){
    const target=Math.round(t/DT);
    if(!Number.isSafeInteger(target)||target<0||target<=this.tick)return this.actors;
    if(this.tick<0)this.tick=target;
    // Budget a batched call from its beginning. Subsequent fixed ticks may
    // consume the reported free space, but must never mutate the host object.
    const room=this.repeat?{...input.freeKg}:null;
    while(this.tick<target){
      if(this.actors.every(q=>terminal(q)&&!canRepeat(q,room)&&!q.surface.dustCloud&&!q.surface.waterCloud)){
        this.tick=target;for(const q of this.actors){q.clock=target*DT;q.prior=null;}break;
      }
      this.tick++;
      // Both arrivals decide from the same pre-step observations. An
      // unpowered or diverted vehicle remains an obstruction indefinitely.
      const start=this.actors.length===2?this.actors.map(a=>a.visible?
        {s:a.s,c:a.c,h:a.h,vsAlong:a.vsAlong,vsAcross:a.vsAcross,vh:a.vh}:null):null;
      for(let i=0;i<this.actors.length;i++){
        let q=this.actors[i];
        const phase=q.phase,reason=q.reason;
        if(canRepeat(q,room)){
          const next=initial18(q.kind,'auto');
          const block=conflict(next,input,false,false,start?.[1-i]);
          if(block)q.reason=block;
          else{
            next.surface={...q.surface};
            q=this.actors[i]=this.issue(next);
          }
        }
        const old=q.delivered;
        advance(q,this.tick,input,this,start?.[1-i]);
        if(room&&q.delivered>old&&Number.isFinite(room[q.kind]))room[q.kind]-=q.delivered-old;
        if(q.phase!==phase||q.reason!==reason){
          this.events.push({tick:this.tick,id:q.id,manifest:q.manifest,serial:q.serial,phase:q.phase,reason:q.reason,prop:q.prop,delivered:q.delivered});
          if(this.events.length>96)this.events.shift();
        }
      }
    }
    return this.actors;
  }
  preview(seconds,input={}){
    const branch=new Booster18({practice:this.practice,repeat:this.repeat,serials:this.serials});
    branch.dwellTicks=this.dwellTicks;
    branch.tick=Math.max(0,this.tick);branch.actors=structuredClone(this.actors);
    // Forecast deliveries require explicit simulated capacity. Never call a
    // live receiver, including if supplied to preview by the generic host.
    const space={...input.freeKg};
    const accept=(kind,kg)=>{
      const amount=Math.min(kg,Math.max(0,space[kind]||0));
      space[kind]-=amount;return amount;
    };
    return branch.sample(branch.tick*DT+Math.max(0,seconds),{...input,accept});
  }
  tracks(s,c,h,reach,send){
    for(const q of this.actors){
      if(!q.visible)continue;
      const ds=2*Math.sqrt(Math.max(0,(R-h)*(R-q.h)))*Math.sin(along(q.s,s)/(2*R));
      if(Math.hypot(ds,c-q.c,h-q.h)>reach+22)continue;
      probes(q,send);
    }
  }
}
