// The same vessel before and after the lunar leg. No scene replacement.
// One accepted main-drive receipt, one native return, no advancing clocks
// from previews, paused views, controller changes or rendering. MIT.
import {lunarWindow19,planLunar19,readLunar19,startLunar19,advanceLunar19,
  chooseLunar19} from './lunar19.js';
import {PARK,VC,RM,moon19} from './lunar-dynamics19.js';
import {INJECTION_PHASE19} from './lunar-window19.js';
import {AUTO} from './core.js';
export const ROUTES19={free:'Free return',orbit:'Lunar orbit',land:'Moon landing'};
export const CAMERAS19=['chase','cockpit','earth','moon','chart'];
export const PHASES19={injection:'Injection burn',outbound:'Outbound',approach:'Lunar approach',
  capture:'Orbit insertion',orbit:'Lunar orbit',flyby:'Far-side pass',descent:'Powered descent',
  surface:'On the Moon',ascent:'Lunar ascent',parking:'Departure orbit',transEarth:'Trans-Earth burn',
  inbound:'Earthbound',earthBrake:'Earth braking',entryCoast:'Approach to entry',entry:'Entry interface',
  atmosphere:'Entry heating',terminal:'Terminal area',failed:'Flight ended',correction:'Course correction',
  trim:'Trim burn',closing:'Correcting drift',window:'Departure window',depart:'Ring departure',return:'17C return'};
export const EVENTS19={injection:'Injection',cutoff:'Cutoff',approach:'Moon approach',perilune:'Closest pass',
  departure:'Leave Moon',entry:'Entry interface',capture:'Orbit insertion',orbit:'Orbit achieved',
  descent:'Descent',touchdown:'Touchdown',ascent:'Liftoff',parking:'Parking orbit',transEarth:'Return burn',
  escape:'Escape cutoff',earthBrake:'Earth braking',brakeCutoff:'Brake cutoff',correction:'Correction',
  correctionCutoff:'Coast',trim:'Trim burn',trimCutoff:'Trim complete',terminal:'Final approach',
  uncorrected:'Missed correction',failed:'Flight ended'};
const financial=(x)=>(x/1000).toFixed(2)+' t';
const gateError=['Transfer rejected','No active flight','Invalid measurements','Fuel mismatch',
  'Entry outside envelope','No viable 17C corridor','Thermal or structural limit','Gear cannot stow'];
const MAX_SPEED=50000;
const allowance=500;
export const label19=k=>PHASES19[k]||EVENTS19[k]||k;
export function elapsed19(seconds){
 const n=Math.max(0,Math.round(seconds||0)),h=Math.floor(n/3600),m=Math.floor(n/60)%60,s=n%60;
 return [h,m,s].map(q=>String(q).padStart(2,'0')).join(':');
}
export function nativeReceipt19(c){
 const p=c.m._oc_lunar19_out()/8;
 return Array.from(c.m.HEAPF64.subarray(p,p+c.m._oc_lunar19_out_len()));
}
export const flightRate19=r=>{
 if(!r||r.done)return 0;
 // Linger on major events. The player can always select 1x or jump
 // with actual integration to the next event.
 if(r.phase==='window')return 420;
 if(r.phase==='surface')return 20;
 if(r.phase==='descent'||r.phase==='ascent')return r.groundAlt<100?2:r.groundAlt<5000?10:22;
 if(r.throttle>.001)return r.phase==='injection'?18:12;
 if(r.moonAlt<1500000)return 140;
 if(r.earthAlt<2400000)return 150;
 return 12000;
};
export class Expedition19 {
 constructor(ctx){
   this.ctx=ctx;this.core=ctx.core;this.reset();
 }
 reset(){
   if(this.owns)return false;
   this.route='free';this.site='near';this.bias=0;this.correct=true;this.entryMode='brake-interface';
   this.rate=0;this.camera='chase';this.map='system';this.follow=false;
   this.departing=false;this.returning=false;this.running=false;this.lost=false;this.plan=this.flight=this.window=this.result=null;
   this.fueling=false;this.message='';this.memo=null;this.trace=[];this.log=[];this.confirm=false;
   this.landingFilm22=null;
   if(this.ctx.pilot22)this.ctx.pilot22.armed=false;
   this.guardGeneration=this.core.depot17?.generation;return true;
 }
 get owns(){return !!this.flight&&!this.returning;}
 get staging(){return this.departing||this.returning;}
 get s(){return this.core.s;}
 get atHold(){
   const s=this.s;
   // The native gate requires <2 m/s in inertial relative velocity.
   // This readout removes orbital rotation; allow another 0.73 m/s
   // for the rotating basis at 650 m standoff. A first crossing of
   // the 3 m sphere may be too fast. Keep the crew settling at hold.
   return s.auto===AUTO.approach&&s.portRange<2.9&&s.gear<.5&&s.throttle===0&&
     Math.hypot(s.vrelE,s.vrelN,s.vrelU)<1.24;
 }
 get docked(){return !!this.core.deck?.onDeck&&!!this.core.ringAir?.open&&!this.s.crashed;}
 get ok(){return this.docked||this.atHold;}
 get options(){return {route:this.route,site:this.site,bias:this.bias,correct:this.correct,entryMode:this.entryMode,minimumReserve:allowance};}
 get ctxReady(){
   const x=this.ctx;
   return !!this.core.surface17&&!x.cityGuard?.hit&&!x.walk?.v?.on&&!x.xr?.escape?.active&&!x.cinema?.playing&&
   !x.xr?.review?.player&&!x.cruise?.active&&!x.sonic?.active&&(!x.loopPractice||x.loopPractice.aborted)&&
   !x.replay?.playing&&!x.autoland?.film?.on&&!x.direct07?.active&&!this.s.crashed;
 }
 preview(){
   if(this.owns||this.returning)return this.plan;
   // Estimate the mass for taxi and departure conservatively. Replace
   // this planning allowance with measured expenditure at actual release.
   const dv=this.atHold?0:550,prop=this.s.prop;
   const key=[prop,this.route,this.site,this.bias,this.correct,this.entryMode,dv].join('/');
   if(this.memo?.key===key)return this.memo.p;
   const p=planLunar19({...this.options,prop,epoch:this.s.t,departureDv:dv});
   this.memo={key,p};return p;
 }
 reason(){
   if(!this.ctxReady)return 'Leave the guide or replay for an ordinary flight';
   if(!this.ok)return 'Start parked on Pad 2 or at the departure hold';
   const d=this.core.depot17;
   if(d.open)return 'Disconnect the hose first';
   if(this.docked&&this.core.ground17?.reason)return d.reason(this.core)||'Departure not ready';
   if(!this.s.prop)return 'No propellant';
   const p=this.preview();
   if(!p.ok)return p.shortfall>0?'Load '+financial(p.shortfall)+' more before departure':p.reason;
   return '';
 }
 select(patch){
   if(this.departing||this.returning||this.lost)return false;
   const opt={...this.options,...patch};
   if(!Object.hasOwn(ROUTES19,opt.route)||!['near','far'].includes(opt.site)||![-1,0,1].includes(opt.bias)||
       !['brake-interface','direct'].includes(opt.entryMode))return false;
   if(this.owns){
     if(opt.bias!==this.bias||!chooseLunar19(this.flight,opt.route,opt.entryMode,opt.correct,opt.site)){
       this.message='Window closed or reserve too low';return false;
     }
     this.plan=planLunar19({...this.plan,...opt});
     this.result=this.read();
   }
   if(this.ctx.pilot22&&opt.route!=='land')this.ctx.pilot22.armed=false;
   this.route=opt.route;this.site=opt.site;this.correct=opt.correct;this.bias=opt.bias;this.entryMode=opt.entryMode;
   this.confirm=false;this.memo=null;this.message='';
   return true;
 }
 launch(){
   if(this.owns||this.staging)return false;
   this.message=this.reason();
   if(this.message)return false;
   const c=this.core,d=c.depot17;
   this.guardGeneration=d.generation;
   this.departureProp=c.s.prop;this.departureT=c.s.t;
   this.trace=[];this.log=[];this.ctx.port17?.freight?.leave();
   this.inputNeutral();
   if(this.atHold)return this.commit();
   // Same command as the normal powered takeoff from the deck.
   this.ctx.input.hands.brake=0;
   c.auto(AUTO.takeoff);
   if(c.s.auto!==AUTO.takeoff){this.ctx.input.hands.brake=1;this.message='Crew refused takeoff';return false;}
   this.departing=true;this.message='Crew departure to port hold';this.rate=0;
   return true;
 }
 inputNeutral(){
   const input=this.ctx.input;
   if(!input)return;
   input.held?.clear();input.pads?.letGo();if(input.commands)input.commands.length=0;
   input.throttleHeld=input.throttleOnScreen=input.throttleDrag=false;
   input.throttleBy=null;input.throttleWas=input.touchYaw=0;
   if(input.touch)Object.assign(input.touch,{active:false,pitch:0,roll:0});
   if(input.throttleFill)input.throttleFill.style.height='0%';
   Object.assign(input.hands,{pitch:0,roll:0,yaw:0,tx:0,ty:0,tz:0,throttle:0,gear:this.s.gear>.5,brake:0});
 }
 commit(){
   if(this.owns||!this.atHold)return false;
   const c=this.core,s=c.s;
   const w=lunarWindow19(s,c.sky,0);
   if(!w.ok){this.message=w.reason;this.departing=false;return false;}
   const plan=planLunar19({...this.options,prop:s.prop,epoch:w.epoch,departureDv:0});
   if(!plan.ok){this.message='Hold · '+plan.reason;this.departing=false;return false;}
   const next=startLunar19(plan);
   if(!next){this.message='Mission solution unavailable';this.departing=false;return false;}
   const receipt=c.m._oc_lunar19_begin();
   if(!(receipt<0)){this.message='Hold · check propulsion, gear and relative speed';this.departing=false;return false;}
   this.inputNeutral();
   this.plan=plan;this.flight=next;this.window=w;this.wait=w.wait;
   this.result=this.read();this.started=s.t;this.paid=-receipt;
   this.liftSpent=this.departureProp-this.paid;
   this.departing=false;this.returning=false;
   this.running=false;this.message='At hold · select the launch window';
   this.log.push({event:'dispatch',nativeTime:s.t,transferred:this.paid,spent:this.liftSpent,wait:this.wait,projection:w.planeOffset});
   c.read();
   if(Math.abs(this.paid-plan.prop)>1e-5){this.lost=true;this.message='Fuel accounting mismatch';return false;}
   this.observe();return true;
 }
 afterNative(){
   const c=this.core;
   if(this.guardGeneration!==c.depot17?.generation&&!this.owns){this.reset();return;}
   if(this.departing){
     if(!this.ctxReady||![AUTO.takeoff,AUTO.approach].includes(c.s.auto)||c.s.t-this.departureT>460){
       this.departing=false;this.message='Departure interrupted · check the flight';
     }else if(this.atHold)this.commit();
   }
   if(this.returning&&(c.s.crashed||this.ctx.cityGuard?.hit||c.s.auto!==AUTO.return||c.ret?.phase===10||c.ret?.stopped)){
     this.returning=false;
     this.flight=null;
     this.message=c.s.crashed||this.ctx.cityGuard?.hit?'Earth impact':c.ret?.stopped||c.ret?.phase===10?'17C · stopped':'Pilot flying';
     this.log.push({event:this.message,t:c.s.t,prop:c.s.prop,contact:c.ret?.tdT,terminal:true,
       heat:c.ret?.heatPeak,load:c.ret?.loadPeak,stopped:!!c.ret?.stopped,touched:!!c.ret?.touched,sink:c.ret?.tdSink,distance:c.ret?.stopAlong});
     this.memo=null;
   }
 }
 read(){
   const r=readLunar19(this.flight);
   if(!(this.wait>0))return r;
   // Coast backward from the closed-form release point until the selected
   // phase. No command or receipt is presented before actual injection.
   const t=-this.wait,a=t*VC/PARK,x=PARK*Math.cos(a),y=PARK*Math.sin(a);
   const moon=moon19({t,phase0:INJECTION_PHASE19});
   const moonAlt=Math.hypot(x-moon.mx,y-moon.my)-RM;
   return {...r,...moon,x,y,vx:-VC*Math.sin(a),vy:VC*Math.cos(a),moonAlt,groundAlt:moonAlt,
     heading:a+Math.PI/2+.14,thrustHeading:null,throttle:0,fuelRate:0,acceleration:0,
     absoluteTime:r.epoch+t,events:[],phase:'window',eta:-t,nextEvent:{kind:'injection',t:0}};
 }
 observe(){
   const r=this.result;
   if(!r)return;
   const last=this.trace.at(-1);
   if(!last||r.t-last.t>=Math.max(.1,this.plan.duration/3600)||last.phase!==r.phase||r.done)
     this.trace.push({t:r.t,phase:r.phase,x:r.x,y:r.y,vx:r.vx,vy:r.vy,mx:r.mx,my:r.my,prop:r.prop,heat:r.heatFlux});
 }
 rateNow(){
   if(this.wait>0)return this.rate||500;
   return this.rate||flightRate19(this.result);
 }
 advance(seconds){
   if(this.ctx.pilot22?.active||!this.owns||this.lost||!(seconds>0)||!Number.isFinite(seconds))return this.result;
   if(this.wait>0){
     const spend=Math.min(this.wait,seconds);this.wait-=spend;seconds-=spend;
     if(this.wait>0||seconds<=1e-7){
       this.result=this.read();
       if(this.wait<=0)this.observe();
       return this.result;
     }
   }
   const cockpit=this.ctx.pilot22;
   if(cockpit)seconds=cockpit.limit(this,seconds);
   this.result=advanceLunar19(this.flight,seconds,this.ctx.moon21?.record);this.observe();
   cockpit?.detect(this);
   const r=this.result;
   if(r.done){
     this.running=false;
     if(!r.success||!r.handoff||this.entryMode!=='brake-interface'){
       this.lost=true;this.message=r.reason||'No protected atmospheric return';return r;
     }
     this.message='120 km · Ready for native entry';
   }
   return r;
 }
 next(){
   if(this.ctx.pilot22?.active||!this.owns||this.lost||this.result.done)return false;
   this.running=false;this.message='';
   if(this.wait>0){this.advance(this.wait);return true;}
   const r=this.result;
   const delta=Math.max(.00001,r.eta);
   this.advance(delta+1e-6);
   return true;
 }
 update(dt){
   if(!this.running||this.lost||!this.owns)return;
   const r=this.result,before=r.phase;
   if(this.wait>0){this.advance(Math.min(this.wait,dt*this.rateNow()));return;}
   const t=Math.min(dt*this.rateNow(),Math.max(.00001,r.eta+.000005));
   this.advance(t);
   if(this.result.phase!==before&&['surface','failed','entry'].includes(this.result.phase)){
     this.running=false;
   }
 }
 cycleRate(){
   const modes=[0,1,10,100,1000,10000,MAX_SPEED];
   this.rate=modes[(modes.indexOf(this.rate)+1)%modes.length];return this.rate;
 }
 transfer(){
   // Read the accepted integrator state rather than a display or forecast.
   if(!this.owns||this.lost||this.wait!==0||!this.flight.done||!this.flight.success)return false;
   const c=this.core,r=readLunar19(this.flight);
   if(!r.done||!r.success||r.entryMode!=='brake-interface'||!r.handoff||
      !Number.isFinite(r.handoff.distanceToGo)||r.prop<this.flight.minimumReserve-1e-6)return false;
   const h=r.handoff,rev=nativeReceipt19(c);
   const k=c.m._oc_lunar19_return(3,r.epoch-rev[2]+h.t,h.x,h.y,h.vx,h.vy,h.prop,r.dv,
     h.alpha,h.bank,h.distanceToGo,h.heatLoad,h.peakHeat,h.peakLoad,h.peakQ);
   if(k!==1){
     this.message=gateError[-k]||'Cannot enter at this gate';
     if(k===-5)this.message='No safe path to 17C · crew holding';
     return false;
   }
   c.read();this.returning=true;this.running=false;
   const receipt=nativeReceipt19(c);
   this.log.push({event:'Earth interface',t:c.s.t,prop:c.s.prop,receipt});
   c.depot17.flightStart();this.guardGeneration=c.depot17.generation;
   c.recorder?.restart();this.ctx.cityGuard?.reset();
   this.ctx.traffic15?.reset();
   this.inputNeutral();
   this.message='Crew returning to runway 17C';
   return true;
 }
 abandon(){
   if(!this.owns||this.core.m._oc_lunar19_forfeit()!==1)return false;
   const branch=this.ctx.pilot22;
   const held=branch?.active&&branch.mark?.flight===this.flight?branch.s:null;
   this.log.push({event:'Flight ended',t:this.result.t+(held?.elapsed||0),remaining:held?.prop??this.result.prop});this.flight=null;
   this.running=false;this.message='Flight ended';return true;
 }
}
