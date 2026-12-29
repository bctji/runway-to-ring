// Authority for the unattended service. Exactly one native step, and only
// accepted flight steps, drive the terminal, recorder and the aircraft.
import {Ferry27,FERRY27} from './ferry27.js';
import {Tower27} from './clear27.js';
import {identity27,stamp27,matches27} from './registry27.js';

export const crew27=()=>({pitch:0,roll:0,yaw:0,tx:0,ty:0,tz:0,throttle:0,gear:true,brake:1});
const stamp=c=>Math.round(c.s.t*50);
export const route27=key=>FERRY27[key]||FERRY27.scenic;
const round=n=>Math.round(n*100)/100;
export class Dispatch27{
 constructor(ctx,route='scenic',id=identity27()){
   this.ctx=ctx;this.core=ctx.core;this.id=id;this.route=route;
   this.engine=this.core.note?'js':'wasm';
   this.generation=this.core.depot17?.generation;
   this.pilot=new Ferry27(this.core,ctx.cityGuard,{route});
   this.tower=new Tower27(ctx);this.tower.observe();
   this.plan=route27(route);this.ready=true;
   this.parked=this.closed=false;this.tick=0;this.issue='';
   this.flags={runway:false,arrival:false,final:false};
   this.lastAsk=-1;this.events=[];this.indices=[0,0];
   this.handback=null;this.record()
 }
 get valid(){
   return !this.closed&&this.ctx.core===this.core&&
     this.core.depot17?.generation===this.generation&&stamp(this.core)===this.tick
 }
 get failed(){return !!this.issue&&!this.ready&&!this.parked}
 get phase(){return this.parked?'parked':this.ready?'ready':this.failed?'failure':this.pilot.phase}
 get authority(){return !this.closed&&!this.ready&&!this.parked&&!this.failed}
 record(){
   for(const [i,source] of [this.pilot.events,this.tower.events].entries()){
     for(;this.indices[i]<source.length;this.indices[i]++){
       const q=source[this.indices[i]],e={kind:i?'atc-'+q.type:q.kind,tick:q.tick,
         prop:round(q.prop??this.core.s.prop),reason:q.reason||''};
       if(!Number.isSafeInteger(e.tick)||e.tick<0)continue;
       const last=this.events.at(-1);
       if(last?.kind===e.kind&&last.reason===e.reason&&last.tick===e.tick)continue;
       this.events.push(e);
       this.core.recorder?.event?.('Zero-One',e.kind+(e.reason?' / '+e.reason:''))
     }
   }
   if(this.events.length>160)this.events.splice(1,this.events.length-160)
 }
 call(){
   if(!this.ready||!this.valid||this.tick!==0)return false;
   const r=this.tower.depart();
   this.record();
   if(!r.ok){this.issue=r.reason||'runway';return false}
   this.flags.runway=true;this.ready=false;this.issue='';
   if(this.core.recorder)this.core.recorder.label='Zero-One · 17C → Gateway';
   return true
 }
 abort(reason){
   this.parked=false;this.handback=null;
   this.issue=reason||'state';
   if(this.events.at(-1)?.kind!=='failure')this.events.push({kind:'failure',tick:this.tick,prop:round(this.core.s.prop),reason:this.issue});
   return false
 }
 step(){
   if(!this.authority)return false;
   if(!this.valid)return this.abort('clock');
   const a=this.pilot,b=this.tower,f=this.flags;
   // The two admissions are acquired at different points in the flight.
   // The tower may protect the volume only while a grant remains valid.
   if(a.needsArrival&&!f.arrival)f.arrival=b.request().ok;
   if(a.needsFinal&&!f.final)f.final=b.final().ok;
   if(b.arrival==='lost'){f.lost=true;f.runway=f.final=f.arrival=false}
   const before=this.tick;
   a.step(f);
   const next=stamp(this.core);
   if(next!==before+1){this.record();return this.abort(a.fail||'clock')}
   this.tick=next;
   const status=b.observe();
   if(status.arrival==='lost'){f.lost=true;f.runway=f.final=f.arrival=false}
   this.record();
   if(a.fail)this.abort(a.fail);
   else if(a.done){
     if(!a.parked)this.abort('parking');
     else{
       const release=b.park();
       if(release.ok){
         this.parked=true;this.handback=stamp27(this.core);
       }else this.abort(release.reason||'parking');
       this.record()
     }
   }
   return true
 }
 supports(){
   const c=this.core;
   return this.parked&&this.ctx.core===c&&!this.closed&&this.generation===c.depot17?.generation&&
     c.deck?.onDeck===1&&c.deck.pad===1&&c.s.throttle===0&&!c.s.auto&&!c.s.crashed&&
     Math.hypot(c.deck.along,c.deck.across)<.1&&c.ground17?.reason===0&&
     c.systems?.legs?.length===3&&c.systems.legs.every(q=>q.valid&&q.locked)
 }
 snapshot(visitor,status){
   if(this.closed||this.ready||!visitor)return null;
   return {id:this.id,engine:this.engine,route:this.route,visitor,
     retain:true,state:stamp27(this.core),status:status||(this.failed?'failed':this.parked?'parked':'flying'),
     events:this.events.slice().sort((a,b)=>a.tick-b.tick)}
 }
 restored(saved){
   const trace=saved&&this.snapshot(saved.visitor)?.events;
   return !!saved&&saved.engine===this.engine&&saved.route===this.route&&saved.id===this.id&&
     matches27(this.core,saved.state)&&this.parked===(saved.status==='parked')&&
     trace&&trace.length===saved.events?.length&&
     trace.every((e,i)=>['kind','tick','prop','reason'].every(k=>e[k]===saved.events[i][k]))&&
     (!this.parked||this.supports())&&!this.failed
 }
 dispose(){
   this.tower.dispose();this.closed=true
 }
}
