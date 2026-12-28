// The port authority. This object receives accepted 50 Hz player ticks.
// A camera, tracker, instrument or collision query only reads these flights.
// T1 receives propellant, C2 takes containers. Local session storage only. MIT.
import {Booster18,STANDS18} from './booster18.js';
import {BoosterView18} from './booster-view18.js';
import {airAt,windAt} from './ring-air.js';
import {ringAxes} from './ring-view.js';
import {STORE17} from './surface17.js';
import {RING} from './core.js';
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
export function freightRails18(){
   const rails=[];
   for(const b of Object.values(STANDS18)){
     const n=32,da=2*Math.PI/n,r=12.91;
     for(let i=0;i<n;i++){
       const a=(i+.5)*da;
       rails.push({id:b.label+'-rail-'+i,zone:'gateway',kind:'freight rail',s:b.s+Math.cos(a)*r,c:b.c+Math.sin(a)*r,
         l:.34,w:2*r*Math.tan(da/2)+.1,angle:a,bottom:0,h:1.56});
     }
   }
   return rails;
}
const stable=q=>q&&(q.recovered||q.divert||q.departure||['delivered','transfer','connecting','settling','paused','landed','impact','missed','handover','climb','coast','ignition','disconnecting','departure held'].includes(q.phase));
const modes=['auto','assist','manual'],kinds=['tanker','cargo'];
const labels=['Watch','Assist','Manual'];
const axis=x=>Number.isFinite(x)&&Math.abs(x)>.13?Math.sign(x)*Math.min(1,(Math.abs(x)-.13)/.87):0;
const row=(id,name,sub,enabled=true)=>({id,name,sub,enabled:!!enabled});

export function freightName18(q){
 if(!q)return 'Waiting';
 if(q.phase==='impact')return 'Hard impact';
 if(q.phase==='missed')return 'Diverted';
 if(q.phase==='delivered')return 'Unloaded';
 return q.phase.replace(/-/g,' ').replace(/^./,c=>c.toUpperCase());
}
export function freightRows18(flight){
 return flight?.actors?.filter(q=>q.visible).map(q=>({
   id:q.id,kind:q.kind,callsign:q.callsign,pad:q.stand,phase:q.phase,
   reason:q.reason||'',speed:Math.hypot(q.vh,q.vsAlong,q.vsAcross),thrust:q.thrust,
   direction:q.contact?'surface':q.phase==='climb'||q.phase==='coast'?'departure':'arrival',
   s:q.s,c:q.c,h:q.h,eta:null,
 }))??[];
}
export class Freight18 {
 constructor(ctx,op){
   this.ctx=ctx;this.op=op;this.ledger=op.d;this.traffic=ctx.traffic15;
   this.enabled=this.traffic?.enabled!==false;
   this.fleet=new Booster18({repeat:true,dwell:90});
   this.reset();this.traffic.freight=this;
   this.env=(s,c,h)=>({...airAt(ctx.core,h,c),...windAt(ctx.core,s,c,h)});
   this.accept=(kind,kg,id,t)=>this.ledger.accept(kind,kg,id,t);
   this.input={airAt:this.env,accept:this.accept,freeKg:{tanker:0,cargo:0}};
 }
 get actors(){return this.fleet.actors;}
 actor(id=this.selected){return this.actors.find(q=>q.kind===id);}
 get actorInView(){return this.remote?this.actor():null;}
 get parked(){
    const c=this.ctx;
    return !!c.core.deck?.onDeck&&!c.core.s.auto&&c.core.s.throttle<.001&&c.input.hands.brake>.5&&
      !!c.core.ringAir?.open&&!c.walk?.v?.on&&!c.direct07?.active&&!c.xr?.escape?.active&&!c.cityGuard?.hit&&!c.core.s.crashed;
 }
 reset(){
   this.leave();this.fleet.reset();this.epoch=null;
   this.startAt={tanker:145,cargo:205};this.last=undefined;
   this.blockers='';
   this.selected='tanker';this.notice='';this.mode='auto';this.latest=null;
   this.remote=false;this.newSession=this.ledger.generation;
 }
 neutral(){this.inputs={};this.cutting=false;}
 park(){
   // Remote controls own the booster, not the otherwise live airframe.
   // Neutralize every continuous axis even when a device remains tilted.
   const i=this.ctx.input;
   if(!this.remote||!i?.hands)return;
   Object.assign(i.hands,{pitch:0,roll:0,yaw:0,tx:0,ty:0,tz:0,throttle:0,gear:true,brake:1});
   if(i.touch)Object.assign(i.touch,{active:false,pitch:0,roll:0});
   i.touchYaw=0;i.throttleOnScreen=i.throttleHeld=i.throttleDrag=false;
   i.throttleBy=null;i.throttleWas=0;i.held?.clear();i.pads?.letGo();
   if(i.throttleFill)i.throttleFill.style.height='0%';
 }
 leave(){
   if(this.remote){
     this.park();const q=this.actor();if(q&&!q.departure)q.mode='auto';
     this.ctx.spot15='';this.ctx.focus15='';this.ctx.input?.held?.clear();
   }
   this.remote=false;this.mode='auto';this.abort=false;this.neutral();
 }
 due(kind){
   return this.epoch==null?null:Math.max(0,Math.ceil(this.epoch+this.startAt[kind]-this.ctx.core.s.t));
 }
 visitor(){
   if(!this.enabled)return null;
   const busy=this.actors.find(q=>q.visible&&['inbound','braking','final','go-around','ignition','climb','coast'].includes(q.phase));
   const next=kinds.find(k=>!this.actor(k)&&(k==='tanker'?STORE17-this.ledger.stock:30000-this.ledger.cargo)>=STANDS18[k].payload);
   const subject=busy||this.actors.find(q=>q.visible&&['connecting','transfer','settling'].includes(q.phase));
   if(!subject&&!next)return null;
   const kind=next||subject?.kind,b=STANDS18[kind];
   const rem=next?this.due(next):null;
   const q=subject??b;
   return {name:q.callsign,stand:q.stand||q.label,when:subject?null:rem,kind:q.kind,s:q.s,c:q.c,h:q.h??0,
     status:subject?freightName18(subject):rem==null?'On request':'In '+rem+' s',
     next:next||'',label:next?'Call '+b.label:'Find delivery',
     detail:next?b.callsign+' · '+(rem==null?'Request':rem+' s'):q.callsign+' · '+freightName18(q)};
 }
 offer(kind,now){
   if(!this.enabled||!kinds.includes(kind)||this.actor(kind))return false;
   const b=STANDS18[kind],room=kind==='cargo'?30000-this.ledger.cargo:STORE17-this.ledger.stock;
   if(room+1e-7<b.payload)return false;
   if(this.fleet.tick<0)this.fleet.sample(now);
   return this.fleet.request(kind);
 }
 step(core){
   if(!this.enabled||!core.ringAir?.open||core.s.crashed)return;
   const t=core.s.t;
   if(this.newSession!==this.ledger.generation||t<this.last||t-this.last>1){
      // A replay, scene cut or lunar clock jump is not an observation
      // history. Never create hours of receipts using one stale pose.
      this.reset();this.traffic.station.reset();this.traffic.rt=-1;this.traffic.ships=[];
   }
   if(this.last===t)return;
   this.last=t;
   if(core.s.ringRange>15000&&this.epoch==null)return;
   if(this.epoch==null&&core.deck?.onDeck&&core.s.throttle<.01)this.epoch=t;
   if(this.epoch!=null){
     for(const k of kinds){
       if(t-this.epoch>=this.startAt[k]&&!this.actor(k))this.offer(k,t);
     }
   }
   if(!this.actors.length)return;
   if(this.remote&&!this.parked)this.leave();
   const walk=this.ctx.walk?.v;
   const u=this.input;
   u.deck=core.deck;u.ringRange=core.s.ringRange;
   u.walker=this.traffic.walker16||(walk?.on&&!walk.earth14&&!walk.rescue14?walk.core?.o:null);
   u.ships=this.traffic.stationStep(core);
   u.freeKg.tanker=STORE17-this.ledger.stock;u.freeKg.cargo=30000-this.ledger.cargo;
   u.controls=undefined;
   if(this.remote){
     const q=this.actor();
     if(!q||q.phase==='handover'){this.leave();}
     else{
       if(q.recovered||stable(q))this.mode='auto';
       if(this.mode==='manual')this.throttle=clamp(this.throttle+(this.inputs.lift||0)*.015,0,1);
       u.controls={kind:q.kind,mode:this.mode,along:this.inputs.along||0,across:this.inputs.across||0,
         lift:this.inputs.lift||0,throttle:this.throttle,cut:this.cutting,abort:this.abort};
       this.abort=false;
     }
   }
   const before=this.blockers;
   this.fleet.sample(t,u);
   const block=this.actors.filter(a=>a.contact&&(a.divert||a.damage||a.distance>7)).map(a=>a.manifest).join('/');
   if(block!==before){
     this.blockers=block;
     if(walk?.on)walk.land?.invalidate18?.();
   }
   const event=this.fleet.events.at(-1);
   if(event&&event!==this.latest){
     this.latest=event;
     const q=this.actors.find(v=>v.id===event.id);
     if(q&&event.phase!=='transfer')this.ledger.capture('Freight',q.callsign+' · '+freightName18(q),t);
   }
 }
 engage(kind){
   if(!this.parked)return 'Park Zero-One, idle and set brake';
   if(!this.enabled)return 'Traffic is disabled for this session';
   let q=this.actor(kind);
   if(q?.phase==='handover')return 'Handover complete · waiting for an empty berth';
   if(!q){
     if(!this.offer(kind,this.ctx.core.s.t))return 'No empty berth or room for this load';
     q=this.actor(kind);
   }
   if(this.remote)this.leave();
   this.selected=kind;this.mode='auto';this.neutral();this.remote=true;
   this.park();this.ctx.input.held.clear();this.ctx.spot15='freight';this.ctx.focus15='freight';
   this.op.tab='freight';return q.callsign+' · '+q.stand+' · Remote camera';
 }
 select(mode){
   const q=this.actor();
   if(!this.remote||!q||stable(q)||!modes.includes(mode))return 'Choose an arriving booster first';
   this.mode=mode;this.cutting=false;this.throttle=q.thrust>.21?q.thrust:.57;
   this.inputs={};return labels[modes.indexOf(mode)]+' · '+q.callsign;
 }
 info(){
   const q=this.actor(),b=STANDS18[this.selected];
   if(!q)return {name:b.callsign,phase:'Waiting',mode:'Watch',status:'Select a camera or wait for the scheduled flight.'};
   const mode=labels[modes.indexOf(this.mode)]||'Watch';
   const stage=freightName18(q),contact=q.contact;
   const text=contact?('Sink '+contact.sink.toFixed(2)+' m/s · Drift '+contact.slip.toFixed(2)+' m/s'):
     (q.airDensity>0?'Air '+q.airDensity.toFixed(3)+' kg/m³':'Vacuum')+' · '+Math.round(q.gear*100)+'% legs';
   return {name:q.callsign,phase:stage,mode,status:q.reason||text,thrust:Math.round(100*q.thrust)+'%',
     h:q.clearance,v:q.vh,range:q.distance,prop:q.prop,delivery:q.delivered,remaining:q.payload,stand:q.stand,goal:this.throttle};
 }
 keys(){
   const flyer=this.actor();
   const listing=kinds.map(kind=>{
     const a=this.actor(kind),b=STANDS18[kind];
     const eta=this.due(kind);
     const room=(kind==='tanker'?STORE17-this.ledger.stock:30000-this.ledger.cargo)+1e-7>=b.payload;
     const valid=a?a.phase!=='handover':room;
     const sub=!valid?room?'Awaiting slot':'Stores full':a?freightName18(a)+' · View':eta==null?'Dispatch and view':'In '+eta+' s · View now';
     return row(kind,b.label+' · '+b.callsign.toUpperCase(),sub,this.parked&&this.enabled&&valid);
   });
   return [...listing,row('back18','ZERO-ONE','Return to ship',this.remote),
     ...modes.map((m,i)=>row(m,(this.mode===m&&this.remote?'✓ ':'')+labels[i].toUpperCase(),['Guidance flies','Trim the path','Tilt and thrust'][i],this.remote&&!stable(flyer))),
     row('divert18','DIVERT','Reserve apron',this.remote&&flyer?.visible&&!flyer.divert&&!stable(flyer))];
 }
 act(id){
   if(kinds.includes(id))return this.engage(id);
   if(modes.includes(id))return this.select(id);
   if(id==='back18'){this.leave();return 'Zero-One · Controls returned';}
   if(id==='divert18'&&this.remote){this.abort=true;return 'Go around · Reserve stand';}
   return '';
 }
 move(forward,right,lift){
   // Align what the sticks request with the settled monitor axes. Only the
   // transfer camera moves after contact, when there is no active steering.
   const a=this.ctx.xr?.active ? .68 : .19;
   this.inputs={along:Math.sin(a)*forward+Math.cos(a)*right,
     across:-Math.cos(a)*forward+Math.sin(a)*right,lift};
 }
 hands(xr){
   if(!this.remote)return;
   this.move(-axis(xr.left?.axes[1]),axis(xr.left?.axes[0]),-axis(xr.right?.axes[1]));
 }
 keyboard(keys){
   if(!this.remote)return;
   const v=k=>Number(keys.has(k));
   this.move(v('w')-v('s'),v('d')-v('a'),v(' ')-v('shift'));
 }
 draw(ctx,parent,eye){
   if(!this.enabled||!ctx.core.ringAir?.open)return this.view?.hide();
   this.view??=new BoosterView18();
   this.view.draw(parent,this.actors,eye,ctx.quality?.craft?.detail??1);
 }
 // Stabilized camera follows the booster in its own sector. The player's
 // heading and grip pose never move Zero-One while the camera is remote.
 pose(s){
   if(!this.remote)return null;
   const q=this.actor(),b=STANDS18[this.selected];
   const a=q?.visible?q:b,h=a.h??18;
   const u=a.s/RING.floor,sn=Math.sin(u),cs=Math.cos(u),axes=ringAxes(s);
   const centre=[s.ringE,s.ringN,s.ringU];
   const up=centre.map((_,i)=>-sn*axes.x[i]-cs*axes.z[i]);
   const along=centre.map((_,i)=>cs*axes.x[i]-sn*axes.z[i]);
   const local=(x,z,y)=>centre.map((v,i)=>v+along[i]*x+axes.y[i]*(a.c+z)+up[i]*(h+y-RING.floor));
   // Keep the lens steady in VR. In the screen view the transfer line
   // comes into view as the camera moves gently around the landed rocket.
   const f=q?.contact?clamp((q.groundTime-.3)/4,0,1):0;
   const angle=(this.ctx.xr?.active ? .68 : .19+.67*f*f*(3-2*f));
   return {eye:local(-47*Math.sin(angle),47*Math.cos(angle),Math.min(29,6.2+.085*h)),target:local(0,0,-1.8),up};
 }
}
