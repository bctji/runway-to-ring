// Web 31 · an engine-backed take, a read-only continuation or an experiment.
// All three run in a second instance. A position from a plot is never installed.
import {AUTO,SAS,PH} from './core.js';
import {transferLever12} from './systems12.js';
import {deckHoldMakesSense} from './deck-hud.js';
import {copyHands30,validHands30} from './pilot30-log.js';
import {calls,event} from './checkpoint31-stream.js';
import {restore31} from './checkpoint31.js';
import {observers31,tick31,checkPath31,Path31,command31,end31,SPAN31,uid31} from './path31.js';

export const breathe31=()=>new Promise(r=>setTimeout(r,0));
const gearIds=new Set(['runL','runR','cutL','cutR','tieOpen','tieAuto']);
const neutral=()=>({pitch:0,roll:0,yaw:0,tx:0,ty:0,tz:0});
const error=k=>{throw Error(k)};
const steer=(core,h)=>{
 const s=core.s,d=core.deck;
 const manual=s.auto===AUTO.off;
 const hover=s.sas===SAS.deck||!!d?.onDeck||s.auto===AUTO.deck||s.auto===AUTO.takeoff;
 if(!manual){
   core.auto(AUTO.off);core.sas(hover?SAS.deck:SAS.hold)
 }
 return {...neutral(),throttle:manual?h.throttle:hover?(d?.onDeck?0:.5):transferLever12(s),
   brake:manual?h.brake:+(!!d?.onDeck||!!s.onGround&&s.tas<1),gear:manual?h.gear:s.gear>.5}
};
function crew(core){
 const s=core.s;
 if(s.auto!==AUTO.off)return true;
 if(s.crashed)return false;
 const mode=deckHoldMakesSense(s,core.dock)&&s.ringRange<15000?
   core.deck?.onDeck?AUTO.takeoff:AUTO.autoland:
   s.phase===PH.orbit&&s.ringRange<50000?AUTO.approach:AUTO.crew;
 core.auto(mode);
 return s.auto===mode
}
function armed(a,flag){a.m._oc_guard(+flag);a.read();return !!a.guard.on===flag}
export function mode31(a,h,id){
 const s=a.s,m=a.m;
 if(id==='guard')return armed(a,!a.guard.on);
 if(id==='crew'&&s.auto===AUTO.off)return crew(a);
 if(id==='crew'){Object.assign(h,steer(a,h));return s.auto===AUTO.off}
 if(gearIds.has(id))return a.equipmentAction(id);
 if(id==='tv'||id==='hands'){
   const want=+!a.tv[id==='tv'?'on':id];m[id==='tv'?'_oc_tv':'_oc_hands'](want);a.read();
   return a.tv[id==='tv'?'on':id]===want
 }
 if(id==='waveoff'){const ok=m._oc_autoland_waveoff?.()===1;a.read();return ok}
 if(['deck','autoland','approach','return-flight','takeoff','dock'].includes(id)){
   const mode=AUTO[id==='return-flight'?'return':id];a.auto(mode);return s.auto===mode
 }
 if(!['level','hold','sas-next'].includes(id)&&!/^sas[0-5]$/.test(id))return false;
 const n=id==='sas-next'?(Math.round(s.sas)+1)%(deckHoldMakesSense(s,a.dock)?6:4):/^sas[0-5]$/.test(id)?+id[3]:SAS.hold;
 if(n===SAS.deck&&!deckHoldMakesSense(s,a.dock))return false;
 if(s.auto!==AUTO.off)Object.assign(h,steer(a,h));
 a.sas(n);return s.sas===n
}

export async function rebuild31(world,row,t,job){
 if(!checkPath31(row)||!Number.isInteger(t)||t<row.first||t>row.last)error('invalid');
 const a=world.core;
 const session=restore31(a,row.data.track,t,observers31(world,row,t));
 do {
   if(job.cancel())error('cancel');
   session.pump(180);
   if(session.error)error(session.error==='engine'?'engine':'checkpoint');
   if(session.done)break;
   job.progress(session.tick,t);await breathe31()
 }while(true);
 if(!session.ok||tick31(a)!==t)error('checkpoint');
 if(t<row.last&&world.cityGuard.hit)error('world');
 return session
}

function next(c,h){
 const a=c.core,city=c.cityGuard,s=a.s,k=tick31(a),auto=s.auto;
 a.controls(h);city.step(a,h,1);
 if(tick31(a)!==k+1){
   if(city.hit||s.crashed)return false;
   error('checkpoint')
 }
 if(c.traffic15.enabled&&s.ringRange>18000)c.traffic15.airportStep(s.t,s);
 if(city.centred){city.centred=false;h.throttle=.5}
 if(auto&&s.auto===AUTO.off){
   h.throttle=a.deck?.onDeck?0:s.sas===SAS.deck?.5:transferLever12(s);
   h.gear=!!s.gear
 }
 return true
}
function fork31(c,session,kind){
 const core=c.core;
 if(core.s.crashed||c.cityGuard.hit)error('terminal');
 const h=copyHands30(session.hands||c.input.hands);
 core.checkpoint31=session.fork();
 if(!core.checkpoint31)error('checkpoint');
 if(kind==='pilot'){
   Object.assign(h,steer(core,h));if(core.s.auto!==AUTO.off)error('locked')
 }
 if(kind==='guard'&&!armed(core,true))error('locked');
 if(kind==='crew'&&!crew(core))error('declined');
 return h
}
// Repeat mode and equipment requests on the same side of each integrator
// boundary. The recovery pilot owns Guard. Its own obstacle and brake decisions
// run again. Transactions and scene ownership never transfer via this iterator.
const repeatable=new Set(['systems_enable','systems_action','auto','sas','tv','hands','fd','fd_goal','wind','ring_wind',
  'form_mode','hover','autoland_waveoff','autoland_manner','autoland_depart','autoland_pad','sky_set_epoch',
  'stones','wave','nerve','return_disturb','touchdown17_enable']);
function repeat31(session){
 let offset=session.offset,credit=2*session.pos;
 const view=session.view,core=session.core;
 return ()=>{
   credit++;
   let refresh=false;
   while(offset<view.byteLength&&view.getUint32(offset,true)<=credit){
     const entry=event(view,offset),name=calls[entry.op];
     offset=entry.end;
     if(repeatable.has(name)){
       core.m['_oc_'+name](...entry.x);refresh=true
     }
   }
   if(refresh)core.read()
 }
}

export class Take31{
 constructor(box,c,row,session,kind,title){
   this.box=box;this.world=c;this.core=c.core;this.source=row;this.kind=kind;
   this.review=kind==='review';this.session=session;this.id=uid31();this.title=title;
   this.paused=this.ready=this.active=true;this.done=false;this.issue='';
   this.at=this.tick=tick31(this.core);this.status='flying';this.serial=0;
   this.repeat=kind==='guard'&&this.tick<row.last;
   this.shot=this.guardTick=-1;this.prevGuard=!!this.core.guard?.flying;
   if(this.review){
     this.hands=copyHands30(session.hands||command31(row,this.tick));this.done=this.tick>=row.last;
   }else{
     if(this.at>end31(row))error('terminal');
     this.hands=fork31(c,session,kind);
     if(this.repeat)this.repeatModes=repeat31(session);
     this.path=new Path31(c,this.tick);this.path.commit(this.hands);
     this.dirty=true
   }
   this.world.input.hands=this.hands
 }
 command(id){
   if(this.review||this.done)return false;
   const h=this.box.c.input.hands;
   this.repeat=false;
   const ok=mode31(this.core,h,id);
   this.box.c.input.throttleWas=h.throttle;
   if(ok){this.dirty=true;this.core.checkpoint31.mark(this.tick)}
   return ok
 }
 play(){
   if(this.done||this.box.busy)return false;
   this.paused=false;return true
 }
 pause(){this.paused=true;return true}
 step(h){
   if(this.paused||this.done)return false;
   try{
     const a=this.core;
     if(this.review){
       if(!this.session.extend(this.tick+1))error('checkpoint');
       this.session.pump(1);
       if(!this.session.ok||tick31(a)!==this.tick+1)error('checkpoint');
       Object.assign(h,this.session.hands);
     }else{
       if(this.tick-this.at>=SPAN31){this.status='ended';this.paused=this.done=true;this.box.notice='limit';return false}
       if(!validHands30(h))error('invalid');
       if(this.repeat&&(this.tick>=this.source.last||['pitch','roll','yaw','tx','ty','tz'].some(k=>Math.abs(h[k]||0)>.05)||
           this.box.c.input.throttleHeld||this.box.c.input.throttleBy))this.repeat=false;
       if(this.repeat)this.repeatModes();
       const drive=this.repeat?command31(this.source,this.tick+1):h;
       const cmd=copyHands30(drive);
       this.world.input.hands=drive;
       if(!next(this.world,drive)){
         this.path.crash(this.tick);this.status='crashed';this.done=this.paused=true;return false
       }
       if(this.repeat){
         this.repeatModes();
         Object.assign(h,{throttle:cmd.throttle,brake:cmd.brake,gear:cmd.gear});
         this.box.c.input.throttleWas=h.throttle;
         if(tick31(a)>=this.source.last)this.repeat=false
       }
       this.path.commit(cmd);
       if(a.guard?.flying&&!this.prevGuard)this.guardTick=tick31(a);
       this.prevGuard=!!a.guard?.flying;
       this.dirty=true
     }
     this.tick=tick31(a);
     if(a.s.crashed||this.world.cityGuard.hit||this.review&&this.tick>=this.source.last){
       this.status=a.s.crashed||this.world.cityGuard.hit||this.source.data.impact===this.tick?'crashed':'ended';
       this.done=this.paused=true
     }
     return true
   }catch(e){
     this.issue=e.message;this.status='invalid';this.done=this.paused=true;this.box.notice='checkpoint';return false
   }
 }
 record(){
   if(this.review||this.issue)error('invalid');
   return {id:this.id,flight:this.source.flight,parent:this.source.id,parentSerial:this.source.serial,
     fork:this.at,kind:this.kind,title:this.title,...this.path.pack()}
 }
 leave(){this.path?.stop();this.active=false}
}

// Trials repeat the pilot's requests, not the path the airplane actually took.
// A run that merely outlives the recording is never counted as a recovery.
export async function trial31(world,row,at,job){
 const session=await rebuild31(world,row,at,job),a=world.core;
 let h=fork31(world,session,'guard'),step=at;
 const repeat=repeat31(session);
 const fuel=a.s.prop;let high=0,used=false,steady=0,baseline=null;
 const stop=row.data.impact??row.last;
 const end=stop+(row.data.impact!=null?600:0);
 while(step<end&&!a.s.crashed&&!world.cityGuard.hit){
   if(job.cancel())error('cancel');
   if(step<stop){repeat();h=command31(row,step+1)}
   else if(step===stop)Object.assign(h,neutral()); // release the held stick; preserve the last lever
   if(!validHands30(h)||!next(world,h))break;
   if(step<stop)repeat();
   step=tick31(a);high=Math.max(high,Math.abs(a.s.g));
   const active=!!(world.cityGuard.active||a.guard.flying);
   used||=active;
   if(step===stop)baseline={burn:fuel-a.s.prop,g:high,alive:!a.s.crashed&&!world.cityGuard.hit};
   const s=a.s,d=a.deck;
   const settled=s.onGround&&s.tas<.5||d?.onDeck&&Math.hypot(d.along,d.across,d.vertical)<.3;
   const up=a.ringAir?.inside?d.vertical:s.vs,height=a.ringAir?.inside?d.height:s.alt;
   const clear=!s.onGround&&!d?.onDeck&&height>40&&up>=0&&Math.abs(a.ringAir?.inside?a.ringAir.bank:s.roll)<55&&Math.abs(s.g)<4;
   steady=!active&&used&&(settled||clear)?steady+1:0;
   if((step-at)%65===0){job.progress(step,end);await breathe31()}
 }
 const lost=a.s.crashed||world.cityGuard.hit;
 return {at,stop,step,used,baseline,peak:high,burn:fuel-a.s.prop,
  outcome:lost?'crashed':step<end?'incomplete':steady>=100?'recovered':used?'intervened':'survived'}
}
