// Zero-One. A pilot on the existing 50 Hz clock. Starting a new flight,
// running the clock and assigning the runway and corridor belong to the
// host. This controller never resets the ship or writes a physical state.
import {AUTO,DT,PH,SAS,START} from './core.js';
import {DECK_S} from './ring-land.js';
import {AL_PH} from './autoland-hud.js';
import {DECK_V} from './deck-hud.js';
import {TANK17} from './surface17.js';
import {FerrySweep27} from './ferry27-sweep.js';
import {FerryCircuit27} from './ferry27-circuit.js';
import {supported27} from './clear27.js';

// Approximate local times and initial bearings from the pool in the
// reference wind, for the observer only. No event is earned on schedule.
export const FERRY27={
  scenic:{look:1676,pass:1701.66,end:1709,touch:1786.28,park:1791.68,bearing:0,elevation:18},
  direct:{look:1580,pass:1605.42,end:1616,touch:1682.04,park:1687.44,bearing:350,elevation:50},
  sonic:{look:1705,pass:1730.52,end:1739,touch:1957.8,park:1963.18,bearing:356,elevation:32}
};

const {abs,hypot,round}=Math;
const LOOP_LIMIT=43000; // one complete lap plus the entry and braking distance
const stage=['launch','roll','rotate','climb','ascent','insertion','orbit'];
const landing={ [AL_PH.depart]:'turn',[AL_PH.final]:'final',
  [AL_PH.convert]:'convert',[AL_PH.descend]:'descend' };
const still=()=>({pitch:0,roll:0,yaw:0,tx:0,ty:0,tz:0,gear:true,brake:1,throttle:0});
const sameTime=(s,i)=>Number.isSafeInteger(i)&&abs(s.t-i*DT)<1e-7;
const atRunway=(c,s)=>s.t===0&&s.onGround===1&&s.phase===PH.hold&&s.auto===AUTO.crew&&
  s.prop===TANK17&&s.throttle===0&&s.gear===1&&abs(s.lat-START.lat)<1e-7&&
  abs(s.lon-START.lon)<1e-7&&abs(s.hdg-START.hdg)<1e-6&&!c.deck?.onDeck&&
  c.tv?.hands===0&&!c.tv.on&&!c.depot17?.open&&c.ground17?.enabled&&
  c.autoland&&c.deck&&c.systems?.tick===0;
const approach=core=>{
  if(core.m._oc_autoland_pad(1)!==1)return false;
  core.auto(AUTO.autoland);
  return core.s.auto===AUTO.autoland&&core.autoland.pad===1&&!core.autoland.refused;
};

export class Ferry27 {
  constructor(core,cityGuard,{route='scenic'}={}){
    this.core=core;
    this.city=cityGuard;
    this.route=route;
    this.tick=round(core.s.t/DT);
    this.generation=core.depot17?.generation;
    this.hands=still();
    this.done=this.parked=this.cleared=this.passed=false;
    this.fail='';
    this.events=[];
    this.mode='ready';
    this.stopped=0;
    if(!Object.hasOwn(FERRY27,route)||!atRunway(core,core.s)||!cityGuard?.step)
      this.stop('state');
    else this.mark('ready');
  }

  mark(kind){
    if(this.phase===kind)return;
    const {t,prop,ringRange:range}=this.core.s;
    this.phase=kind;
    const e={kind,tick:this.tick,t,prop,range};
    if(this.fail)e.reason=this.fail;
    this.events.push(e);
  }

  stop(reason){
    this.done=true;
    this.fail=reason;
    this.mark('failure');
    return false;
  }

  get needsArrival(){return !this.done&&!this.aborting&&this.mode==='orbit';}
  get needsFinal(){
    if(this.done||this.cleared||this.aborting)return false;
    const s=this.core.s;
    return this.mode==='outer'?this.sweep.due(s.t):
      this.mode==='direct'?s.ringRange<=15000:
      this.mode==='holding'&&s.portRange<=60;
  }

  // If the outer gate is unavailable, the approach crew flies to its
  // existing safe hold outside the hub. The moving slot is gone. A later
  // affirmative clearance can use the standard arrival from the hold.
  hold(){
    const c=this.core;
    if(c.s.auto!==AUTO.approach)c.auto(AUTO.approach);
    if(c.s.auto!==AUTO.approach)return this.stop('guidance');
    this.mode='holding';
    this.mark('hold');
    return true;
  }

  transfer(){
    const c=this.core;
    if(this.route!=='direct'){
      const sonic=this.route==='sonic';
      if(sonic&&c.m._oc_autoland_pad(1)!==1)return this.stop('guidance');
      c.auto(AUTO.off);
      c.sas(SAS.hold);
      this.sweep=new FerrySweep27(sonic);
      if(!this.sweep.enter(c))return this.stop('guidance');
      this.mode='outer';
    }else{
      if(!approach(c))return this.stop('guidance');
      this.mode='direct';
    }
    this.mark('transfer');
    return true;
  }

  admit(){
    const c=this.core;
    if(this.mode==='outer'){
      if(!this.sweep.turn(c))return this.stop('guidance');
      this.mode='turn';
      this.mark('turn');
    }else if(this.mode==='holding'){
      if(!approach(c))return this.stop('guidance');
      this.mode='direct';
      this.mark('transfer');
    }
    this.cleared=true;
    return true;
  }

  // A revocation is latched. Before the turning capture the normal port
  // approach can still arrest us. Once committed to the wall crossing we
  // must clear it before braking to a hover. A landing already made still
  // physically occupies the pad and can never earn a boarding permit.
  divert(){
    const c=this.core,{s,deck:d,autoland:a}=c;
    if(!this.aborting){
      this.aborting=true;
      this.mark('divert');
      if(s.onGround){
        c.auto(AUTO.off);
        this.mode='brake';
      }else if(this.mode==='climb'||this.mode==='orbit'){
        this.mode='coast';
      }else if(!d.onDeck&&(s.ringRange>6500||this.mode==='direct'&&a.phase<=AL_PH.depart)){
        c.auto(AUTO.approach);
        if(s.auto===AUTO.approach)this.mode='offshore';
      }
    }
    if(d.onDeck||this.mode==='brake'){
      this.hands=still();
      return true;
    }
    if(this.mode==='offshore'){
      if(s.portRange<25&&hypot(s.vrelE,s.vrelN,s.vrelU)<2)return this.stop('clearance');
      return true;
    }
    if(this.mode==='coast')return s.phase===PH.orbit?this.stop('clearance'):true;
    // Keep the aircraft wing-borne while shedding excess speed on the
    // circuit. Requesting a sudden hover here could exceed lift authority.
    if(this.mode==='wing'&&(-d.along>105||d.height<70&&-d.along>82))return true;
    if(this.mode==='hover')return true;
    if(s.auto===AUTO.autoland&&(a.phase===AL_PH.final||a.phase===AL_PH.convert)&&
       d.sectorS<1600&&c.m._oc_autoland_waveoff()===1){
      c.read();
      this.mode='waveoff';
    }
    if(this.mode==='waveoff'&&a.phase===AL_PH.waveoff)return true;
    if(d.height<210&&abs(d.c)<400&&d.height>0){
      c.auto(AUTO.off);
      c.sas(SAS.deck);
      this.hands={...still(),brake:0,throttle:d.height<55 ? .85 : .5};
      this.mode='hover';
    }
    return true;
  }

  command(grant){
    const c=this.core,{s,deck:d}=c;
    if(this.mode==='ready'){
      if(grant.runway!==true)return false;
      this.mark('launch');
      this.mode='climb';
    }
    const transferring=this.mode==='outer'||this.mode==='direct'||this.mode==='holding';
    if(this.aborting||grant.lost===true||this.cleared&&grant.final!==true||
       transferring&&!this.cleared&&grant.arrival!==true||s.onGround&&grant.runway!==true){
      if(!this.divert())return false;
      if(this.mode==='brake'||d.onDeck)return true;
      if(this.mode==='hover'){
        this.hands.throttle=d.height<55 ? .85 : .5;
        return true;
      }
    }
    if(this.needsArrival){
      if(grant.arrival!==true)this.mark('hold');
      else if(!this.transfer())return false;
    }
    if(this.needsFinal){
      if(grant.final===true){if(!this.admit())return false;}
      else if(!this.hold())return false;
    }
    if(this.mode==='turn'&&this.sweep.due(s.t)){
      if(this.route==='sonic'){
        this.circuit=new FerryCircuit27();
        if(!this.circuit.begin(c))return this.stop('guidance');
        this.mode='wing';
        this.mark('wing');
      }else{
        if(!this.sweep.exit(c))return this.stop('guidance');
        this.mode='exit';
      }
    }
    if(this.mode==='wing'){
      const lap=this.circuit;
      lap.measure(d);
      if(!this.aborting&&this.passed&&lap.distance>6100)this.mark('circuit');
      if(!this.aborting&&lap.canBrake(d)){
        c.sas(SAS.deck);
        this.mode='capture';
        this.mark('capture');
      }else{
        if(lap.distance>LOOP_LIMIT||!c.ringAir.inside)return this.stop('guidance');
        this.hands=lap.fly(c,this.aborting);
        return !!this.hands||this.stop('guidance');
      }
    }
    if(this.mode==='capture'){
      if(d.sectorS>300&&d.sectorS<2900&&c.autoland.noHow===0&&abs(d.along)<87){
        if(!approach(c))return this.stop('guidance');
        this.mode='landing';
        this.mark('final');
      }else{
        if(d.sectorS<300||abs(d.along)<30)return this.stop('guidance');
        this.hands=this.circuit.brake(d);
        return !!this.hands||this.stop('guidance');
      }
    }
    if(this.mode==='exit'&&this.sweep.due(s.t)){
      if(!approach(c))return this.stop('guidance');
      this.mode='landing';
      this.mark('final');
    }
    if(this.mode==='outer'||this.mode==='turn'||this.mode==='exit'){
      const h=this.sweep.controls(c,this.hands,this.mode==='exit');
      if(!h)return this.stop('guidance');
      this.hands=h;
    }else{
      // The native crew supplies the actual axes. Leave a centred stick,
      // a live gear/lever indication and a parking brake on handback.
      this.hands=still();
      if(!d.onDeck){
        this.hands.gear=!!s.gear;
        this.hands.brake=Number(!!s.onGround&&s.phase===PH.hold);
        this.hands.throttle=s.throttle;
      }
    }
    return true;
  }

  touch(){
    const c=this.core,{s,deck:d,ground17:g}=c;
    if(!this.contact){
      this.contact=this.tick;
      this.mark('contact');
    }
    if(d.tdVerdict!==DECK_V.landed||d.tdPad!==1||!d.onDeck)return this.stop('touchdown');
    if(!this.loaded&&g?.wheels.length===3&&g.wheels.every(w=>w.load>500)){
      this.loaded=this.tick;
      this.mark('loaded');
    }
    if(this.loaded&&!this.shutdown&&s.throttle===0){
      this.shutdown=this.tick;
      this.mark('shutdown');
    }
    this.stopped=this.shutdown&&supported27(c)?this.stopped+1:0;
    if(this.stopped>=150){
      if(this.aborting)return this.stop('clearance');
      this.done=this.parked=true;
      this.mark('parked');
    }else if(this.tick-this.contact>1500)return this.stop('parking');
  }

  accepted(prev){
    const c=this.core,{s,deck:d,autoland:a}=c;
    if(s.crashed||this.city.hit)return this.stop('impact');
    if(c.guard.flying||this.city.active)return this.stop('guard');
    if(!s.prop)return this.stop('fuel');
    if(this.mode==='brake'){
      if(!s.onGround||s.tas<.15&&s.throttle===0)return this.stop('runway');
      return;
    }
    if(d.onDeck||this.contact||d.tdVerdict)return this.touch();
    if(this.aborting){
      if(this.mode==='hover'&&d.height>45&&hypot(d.along,d.across,d.vertical)<.25)return this.stop('clearance');
      return;
    }
    if(this.mode==='climb'){
      if(s.phase!==prev.phase)this.mark(stage[s.phase]);
      if(prev.onGround&&!s.onGround)this.mark('airborne');
      if(s.phase===PH.orbit)this.mode='orbit';
    }
    const sector=7516-DECK_S;
    if(!this.passed&&prev.sectorS>sector&&d.sectorS<=sector&&d.along<0&&
       d.height<500&&abs(d.c)<500){
      this.passed=true;
      this.mark('pass');
    }
    if(this.mode==='direct'||this.mode==='landing'){
      if(s.auto!==AUTO.autoland||a.refused||a.pad!==1)return this.stop('guidance');
      if(landing[a.phase]&&a.phase!==prev.al)this.mark(landing[a.phase]);
    }
  }

  // One successful call buys one accepted flight tick. Restore by flying
  // these same decisions from a new 17C start and checking the receipts.
  step(grant={}){
    if(this.done)return false;
    const c=this.core,s=c.s;
    if(!sameTime(s,this.tick)||c.systems?.tick!==this.tick)return this.stop('clock');
    if(this.city.hit||s.crashed)return this.stop('impact');
    if(c.guard?.on!==1||c.guard.flying||this.city.active)return this.stop('guard');
    if(c.ringAir?.open!==1||!c.surface17||c.depot17?.generation!==this.generation||
       c.depot17?.open||![s.prop,s.ringRange,c.deck.height,c.deck.c,c.deck.sectorS].every(Number.isFinite))
      return this.stop('state');
    if((this.mode==='ready'||this.mode==='climb'||this.mode==='orbit')&&s.auto!==AUTO.crew||
       this.mode==='holding'&&s.auto!==AUTO.approach)return this.stop('state');
    if(s.prop<=0)return this.stop('fuel');
    if(!this.command(grant))return false;
    const prev={phase:s.phase,onGround:s.onGround,sectorS:c.deck.sectorS,al:c.autoland.phase};
    c.controls(this.hands);
    this.city.step(c,this.hands,1);
    if(!sameTime(s,this.tick+1))return this.stop(this.city.hit?'impact':'clock');
    this.tick++;
    this.accepted(prev);
    return true;
  }
}
