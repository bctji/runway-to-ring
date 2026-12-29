// Web 30. A new pilot can occupy a reconstructed aircraft exactly once.
// We earn the transfer by flying from 17C, then replay accepted inputs
// against live systems, city contacts, ATC and vehicle dynamics.
import {AUTO,SAS,PH} from './core.js';
import {transferLever12} from './systems12.js';
import {AL_PH} from './autoland-hud.js';
import {deckHoldMakesSense} from './deck-hud.js';
import {ticket27,identity27,stamp27} from './registry27.js';
import {restoreVisit24} from './district24.js';
import {validPath29} from './branch29-walk.js';
import {name29,world29,validStores29,validBranch29,verified29} from './branch29-record.js';
import {pilotSlots30,starts30,validHands30,latch30,validStart30,PilotLedger30,PilotLog30,decodeLog30,copyHands30,modes30,maxTicks30} from './pilot30-log.js';

const {min,max,round,abs}=Math;
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const neutral=()=>({pitch:0,roll:0,yaw:0,tx:0,ty:0,tz:0});
const clock=c=>round(c.s.t*50);
const equipment=['runL','runR','cutL','cutR','tieOpen','tieAuto'];
const activeGuard=(c,city)=>!!(c.guard.flying||city.active);
const tickTime=t=>Number.isSafeInteger(t)&&t>=0&&t<=4320000;

// The authoritative world owners publish a handful of numbers per tick.
// Compare those at a retry boundary too. No per-tick JSON or scene copies.
const bits=new DataView(new ArrayBuffer(8));
function scalar(h,x){
  if(typeof x==='string'){
    for(let i=0;i<x.length;i++)h=Math.imul(h^x.charCodeAt(i),16777619);
    return h
  }
  bits.setFloat64(0,+x,true);
  return Math.imul(Math.imul(h^bits.getInt32(0,true),16777619)^bits.getInt32(4,true),16777619)
}
function worldProof30(f){
  const c=f.ctx,s=c.traffic15.station,d=c.core.depot17,m=d.freight,b=f.d.tower;
  let h=scalar(2166136261,s.tick);
  for(const q of s.flights){
    h=scalar(h,q.id);h=scalar(h,q.pad);h=scalar(h,q.age);h=scalar(h,q.grant);
    h=scalar(h,q.wait);h=scalar(h,q.escape)
  }
  h=scalar(h,b.tick);h=scalar(h,b.arrival);h=scalar(h,b.departed);h=scalar(h,b.runwayClear);
  h=scalar(h,b.protected);h=scalar(h,b.occupied);h=scalar(h,b.stable);
  h=scalar(h,m.epoch);
  for(const q of m.actors){
    h=scalar(h,q.id);h=scalar(h,q.phase);h=scalar(h,q.s);h=scalar(h,q.c);
    h=scalar(h,q.h);h=scalar(h,q.prop);h=scalar(h,q.delivered);h=scalar(h,q.manifest)
  }
  h=scalar(h,d.stock);h=scalar(h,d.cargo);h=scalar(h,d.pumped);h=scalar(h,d.received);
  h=scalar(h,d.target);h=scalar(h,d.reservations.size);
  return scalar(scalar(h,m.fleet.serials.tanker),m.fleet.serials.cargo)
}

function choices(row){
  if(!validBranch29(row))return [];
  const b=row.branch,extra=b.pilot30||[];
  if(!Array.isArray(extra)||extra.length>3)return [];
  const points=b.points.slice();
  for(const x of extra){
    if(!x||!['orbit','rendezvous','shutter'].includes(x.key)||points.some(q=>q.key===x.key))return [];
    const d=x.data,t=d?.state?.tick;
    if(!tickTime(t)||t>b.shot||d?.id!==b.source||d.engine!==b.engine||d.route!==b.route||
       d.status!=='flying'||!validStores29(d.world?.stores)||!validPath29(d.path)||d.path.foot||
       d.world.stores.stock!==d.state.stock||!ticket27(JSON.stringify({...d,serial:1,schema:27})))return [];
    if(!validStart30(x.key,t,b.shot,d.events)||x.key==='orbit'&&d.state.phase!==PH.orbit)return [];
    points.push(x)
  }
  return points.sort((a,b)=>starts30.indexOf(a.key)-starts30.indexOf(b.key))
}
function bypass(c){
  c.input.held.clear();c.input.commands.length=0;c.input.pads?.letGo?.();
  c.input.throttleBy=null;c.input.throttleWas=c.input.hands.throttle;
  c.xr?.neutral?.();c.xr?.cancelViewPress?.()
}
function holdThrottle(d){
  // Same vertical demand as the landing control transfer. Preserve sink
  // when a deck hold takes over, all the way through the neutral detent.
  const climb=max(-8,min(8,d.vertical));
  return abs(climb)<.2?.5:.5+Math.sign(climb)*.06+.055*climb
}
function transfer(c,h,deck=false,formation=false){
  const s=c.s,d=c.deck;
  const gear=s.gear>.5||!!d.onDeck;
  const throttle=deck?holdThrottle(d):transferLever12(s);
  // A direct formation turn to deck hold uses the native force bridge
  // (deckJoinAt). Clearing the formation first would drop that protection.
  if(formation&&!deck)c.m._oc_form_mode(0,0);
  c.auto(AUTO.off);
  c.sas(deck?SAS.deck:SAS.hold);
  Object.assign(h,neutral(),{gear,throttle,brake:+(!!d.onDeck||s.onGround>.5&&s.tas<1)})
}

export class Pilot30{
  constructor(branch){
    this.branch=branch;this.f=branch.f;this.ctx=this.f.ctx;
    this.issue='';this.ready=false;this.paused=true;this.events=[];this.status='';this.attempt=0
  }
  get active(){return this.branch.active?.pilot?this.branch.active:null}
  get at(){return this.active?.at??0}
  get shot(){return this.active?.shot??0}
  get tick(){return clock(this.ctx.core)}
  get done(){return this.status!=='flying'}
  get rebuilding(){return !!this.active&&this.f.rebuilding}
  get canStart(){return this.branch.canStart}
  get canRetry(){return this.ready&&!this.rebuilding&&this.status!=='invalid'}
  get guardTick(){return this.lastGuard??null}
  get hands(){return this.ctx.input.hands}
  get remaining(){return maxTicks30-(this.tick-this.at)}
  refuse(why){this.issue=why;return false}
  points(row){
    try{return choices(row).map(({key,data})=>({key,tick:data.state.tick}))}catch{return []}
  }
  ledgers(){return pilotSlots30.map(key=>new PilotLedger30(this.f.ledger.storage,key))}
  slots(){return this.ledgers().map(l=>l.slot()).filter(Boolean)}
  remove(id,confirmed=false,serial){
    this.issue='';
    if(!id||this.active?.id===id||this.branch.switching||confirmed!==true)return this.refuse('busy');
    const l=this.ledgers().find(q=>q.slot()?.id===id);
    if(!l||!l.current()||l.key===this.f.ledger.key||serial!==undefined&&serial!==l.slot().serial)return this.refuse('changed');
    try{
      const d=l.storage();
      d.removeItem(l.key);
      return d.getItem(l.key)===null||this.refuse('changed')
    }catch{return this.refuse('storage')}
  }
  start(row,key,title){
    this.issue='';
    if(!this.canStart)return this.refuse('busy');
    let q;
    try{q=choices(row).find(q=>q.key===key)}catch{}
    if(!q)return this.refuse('invalid');
    const f=this.f,b=this.branch,source=row.branch,book=this.ctx.home24.album?.book;
    if(book&&!book.rows.some(r=>r.id===row.id&&r.branch?.sum===source.sum))return this.refuse('changed');
    const slots=this.ledgers(),name=name29(title);
    if(!name||slots.some(l=>l.saved?.meta.name===name))return this.refuse('badName');
    const l=slots.find(l=>!l.saved&&!l.issue);
    if(!l)return this.refuse(slots.some(l=>l.issue)?'storage':'full');
    const meta={v:30,key,slot:pilotSlots30.indexOf(l.key),name,source:source.source,photo:row.id,
      at:q.data.state.tick,shot:source.shot,base:source.base};
    const id=identity27(),seed={...q.data,id,away:false};
    if(!b.checkParent(seed))return this.refuse(b.issue);
    if(!l.write({id,meta,route:seed.route,engine:seed.engine,seed,flight:null}))return this.refuse(l.issue==='otherTab'?'changed':l.issue);
    return this.enter(l)
  }
  resume(id,serial){
    this.issue='';
    if(!this.canStart)return this.refuse('busy');
    const l=this.ledgers().find(q=>q.saved?.id===id&&id);
    if(!l?.open||serial!==undefined&&serial!==l.saved.serial)return this.refuse('changed');
    if(!this.branch.checkParent(l.open))return this.refuse(this.branch.issue);
    return this.enter(l)
  }
  enter(l){
    this.reset(l.open.flight);
    if(!this.branch.enter(l))return this.refuse(this.branch.issue||'checkpoint');
    return true
  }
  reset(j){
    this.ready=false;this.paused=true;this.issue='';
    this.status='flying';this.events=[];this.guardCount=0;this.lastGuard=null;
    this.guardTrial=j?.guardTrial||null;this.worldHashes=[];
    this.modeCount=0;this.previous=j?.previous||null;this.attempt=j?.attempt||1;
    this.began=false;this.rewind=null;this.log=new PilotLog30();this.actions=[];this.cursor=0;
    this.lastSave=-1;this.dirty=false;this.pendingFailure=false;this.savedAt=null;
    this.greatestG=0;this.minimum=null;this.handoff=null;this.hashes=[];
    if(j&&!decodeLog30(j.text,j.tick-j.receipt.at,(n,mode,axes)=>this.actions.push({n,mode,axes})))this.pendingFailure=true
  }
  owns(){
    if(!this.active||this.f.retired)return false;
    if(this.f.ledger.current())return true;
    this.paused=true;return this.refuse('changed')
  }
  event(kind,extra=null){
    const c=this.ctx.core;
    this.events.push({kind,tick:this.tick,prop:c.s.prop,...(extra||{})});
    if(this.events.length>128)this.events.splice(1,1)
  }
  summary(){
    const c=this.ctx.core;
    return {attempt:this.attempt,tick:this.tick,at:this.at,shot:this.shot,status:this.status,
      prop:c.s.prop,burn:this.handoff?.prop-c.s.prop,guardCount:this.guardCount,guardTick:this.lastGuard,
      minClearance:this.minimum,maxG:this.greatestG,hash:c.hash(),clearance:this.f.d?.tower.arrival,
      gear:c.s.gear,mach:c.s.mach,damage:c.systems?.maxDamage||0}
  }
  receipt(){
    const f=this.f,c=this.ctx.core;
    return {at:this.at,stamp:stamp27(c),world:world29(f),events:this.events.slice(),status:this.status,
      auto:c.s.auto,sas:c.s.sas,vector:c.tv.on,law:c.tv.hands,
      city:{hit:!!this.ctx.cityGuard.hit,active:!!this.ctx.cityGuard.active,takes:this.ctx.cityGuard.takes},
      guard:[c.guard.on,c.guard.flying,c.guard.saves]}
  }
  save(){
    const f=this.f;
    if(!this.ready||!this.active||f.retired||this.rebuilding||this.branch.switching||!this.began)return false;
    if(!this.owns())return false;
    const l=f.ledger,old=l.saved;
    if(!old||old.id!==this.active.id||this.active.serial!==old.serial)return this.refuse('changed');
    const controls=latch30(this.hands);
    if(!validHands30(controls))return this.refuse('invalid');
    if(!this.dirty&&same(old.flight?.controls,controls))return true;
    if(this.tick!==f.d.tick||!f.d.valid||this.status==='invalid')return this.refuse('checkpoint');
    const flight={text:this.log.text,tick:this.tick,status:this.status,attempt:this.attempt,
      previous:this.previous,controls,guardTrial:this.guardTrial,receipt:this.receipt()};
    if(!l.write({...old,flight})){
      this.paused=true;return this.refuse(l.issue==='otherTab'?'changed':l.issue||'storage')
    }
    Object.assign(this.active,l.slot());
    this.lastSave=this.tick;this.savedAt=this.tick;this.dirty=false;
    if(this.issue!=='full')this.issue='';
    return true
  }
  play(){
    if(!this.ready||this.done||this.rebuilding||!this.active||!this.paused||globalThis.document?.hidden)return false;
    if(!this.owns())return false;
    if(this.tick-this.at>=maxTicks30)return this.refuse('full');
    if(this.issue==='storage'&&!this.save())return false;
    this.issue='';this.paused=false;
    return true
  }
  pause(){
    if(!this.ready)return false;
    this.paused=true;return this.save()
  }
  leave(){
    if(this.active&&this.ready)this.ctx.pilotHost30?.left?.(this);
    this.ready=false;this.began=false;this.paused=true;this.log=null;this.actions=[];this.hashes=[];this.worldHashes=[];
    this.status='';this.ctx.cityGuard.centred=false
  }
  original(openAlbum=false,discardUnsaved=false){
    this.issue='';
    const b=this.branch,c=this.ctx,f=this.f,p=b.parent;
    if(!this.active||!p||b.switching)return this.refuse('busy');
    if(!p.ledger.current()||p.ledger.issue){
      if(discardUnsaved){b.menu();return true}
      return this.refuse('changed')
    }
    const x=p.ledger.open;
    if(x&&x.engine!==(c.core.note?'js':'wasm'))return this.refuse('engine');
    if(this.ready&&!f.retired&&!discardUnsaved&&!this.pause())return false;
    b.switching=true;
    try{
      b.detach();
      if(!x){
        if(openAlbum&&c.home24){
          if(c.mem29)c.mem29.staged=true;
          if(c.home24.open('resume',true,null,true)){
            c.home24.through26=true;c.home24.interrupt();return true
          }
          if(c.mem29)c.mem29.staged=false
        }
        c.front.home(c);return true
      }
      if(!f.start(x.route)||f.ledger.open?.id!==x.id||f.ledger.open.serial!==x.serial||!f.recover()){
        f.goMenu();return this.refuse('checkpoint')
      }
      return true
    }finally{b.switching=false}
  }
  retryGuard(seconds){
    if(![5,30,120].includes(seconds)||this.tick-this.at<seconds*50)return this.refuse('busy');
    return this.retry(seconds,true)
  }
  retry(seconds=0,guard=false){
    if(!this.canRetry||!this.active||this.branch.switching)return this.refuse('busy');
    if(seconds==='guard'&&this.guardTick==null||seconds!=='guard'&&(!Number.isFinite(seconds)||seconds<0))return this.refuse('invalid');
    if(!this.pause())return false;
    const c=this.ctx,b=this.branch,f=this.f,l=f.ledger,x=l.open;
    const target=max(this.at,seconds==='guard'?this.guardTick-50:seconds===0?this.at:this.tick-round(seconds*50));
    const expected=this.hashes[target-this.at],world=this.worldHashes[target-this.at];
    if(expected===undefined||!x)return this.refuse('checkpoint');
    const old=this.summary();
    b.switching=true;
    try{
      this.leave();
      f.retired=true;f.release();
      this.reset(x.flight);
      this.rewind={tick:target,expected,world,guard,until:old.tick,verified:false};
      this.guardTrial=null;this.previous=old;this.attempt=old.attempt+1;
      const primary=b.parent.depot;
      b.temporary(primary,x.meta.base);
      if(!f.start(x.route)||f.ledger.open?.id!==x.id||l.open.serial!==x.serial||!f.recover()){
        b.menu();return this.refuse('checkpoint')
      }
      bypass(c);return true
    }finally{b.switching=false}
  }
  rejectRestore(){
    const f=this.f,h=this.ctx.home24;
    this.ready=false;this.status='invalid';this.paused=true;this.began=false;
    f.rebuilding=false;f.rebuild=null;f.retired=true;f.reason='checkpoint';
    f.d.abort('checkpoint');
    this.issue='checkpoint';h.paused=true;h.interrupt();h.tab='dispatch27';
    return 0
  }
  handoff30(x){
    const f=this.f,c=this.ctx,d=f.d,core=c.core;
    if(!this.owns()||x.id!==this.active.id||x.serial!==f.ledger.saved?.serial||
       !verified29(f,x)||!verified29(f,x.seed)||d.parked||d.failed||core.s.crashed||
       core.guard.on!==1||core.guard.flying||c.cityGuard.active||c.cityGuard.hit)return false;
    const mode=d.pilot.mode;
    const deck=mode==='turn'||mode==='exit'||mode==='capture'||core.s.sas===SAS.deck||
      core.s.auto===AUTO.autoland&&core.autoland.phase>=AL_PH.capture;
    this.handoff=stamp27(core);
    transfer(core,this.hands,deck,mode==='outer'||mode==='turn'||mode==='exit');
    if(core.s.auto!==AUTO.off||this.tick!==this.at||core.s.prop!==this.handoff.prop||
        core.m._oc_systems_hash()!==this.handoff.hull)return false;
    this.held=copyHands30(this.hands);this.submitted={...this.held};
    this.began=true;this.hashes.push(core.hash());this.worldHashes.push(worldProof30(f));
    d.tower.manual30=()=>this.began&&!!this.active;
    this.event('handoff',{from:mode});
    if(this.attempt>1)this.event('retry');
    if(this.at===this.shot)this.event('shutter');
    return true
  }
  catchUp(){
    const f=this.f,c=this.ctx,x=f.rebuild,h=c.home24,j=x?.flight;
    if(!this.active||!f.rebuilding||!x||this.pendingFailure)return this.rejectRestore();
    const start=performance.now(),r=this.rewind,trial=!!(r?.guard&&r.verified);
    let steps=0,target=trial?r.until:r?.tick??j?.tick??this.at;
    while(steps<720){
      if(this.tick<this.at){
        if(!f.next()||f.d.failed)return this.rejectRestore();
        steps++;c.pilotHost30?.observe?.(this,true)
      }else{
        if(!this.began){
          if(!this.handoff30(x))return this.rejectRestore();
          if(this.at===0)c.pilotHost30?.observe?.(this,true)
        }
        if(trial&&this.done){target=this.tick;break}
        if(this.tick===target&&r)break;
        const n=this.tick-this.at;
        while(this.cursor<this.actions.length&&this.actions[this.cursor].n===n){
          const {mode,axes}=this.actions[this.cursor++];
          if(mode){
            if(trial&&mode==='guard')continue;
            this.mode(mode)
          }else this.submitted=axes
        }
        if(this.tick===target)break;
        if(this.tick>target||this.done||!this.fly(this.submitted,true))return this.rejectRestore();
        steps++
      }
      if(steps%5===0&&performance.now()-start>(c.xr?.active?6:21))return steps
    }
    if(!this.began||this.tick<target||steps>=720)return steps;
    if(this.tick!==target||!this.owns())return this.rejectRestore();
    if(r){
      if(!trial){
        if(this.hashes[target-this.at]!==r.expected||this.worldHashes[target-this.at]!==r.world)
          return this.rejectRestore();
        if(r.guard){
          // Intervention counterfactual. Prove the shared prefix first,
          // then fly the actual recorded pilot controls with Guard armed.
          // All released switches except Guard remain the pilot's own.
          r.verified=true;r.wasArmed=!!c.core.guard.on;
          if(!r.wasArmed&&!this.mode('guard'))return this.rejectRestore();
          return steps
        }
      }else{
        if(!c.core.guard.on)return this.rejectRestore();
        this.guardTrial={from:r.tick,target:r.until,at:this.tick,armed:true,wasArmed:r.wasArmed}
      }
    }else if(j&&(!same(this.receipt(),j.receipt)||j.status!==this.status||this.log.text!==j.text||
                 this.cursor!==this.actions.length))return this.rejectRestore();
    if(x.id!==f.ledger.open?.id||x.serial!==f.ledger.open.serial||this.tick!==f.d.tick)return this.rejectRestore();
    // Claim this exact revision only after both the crew and the pilot
    // portion have been verified. A stale tab cannot take the controls.
    Object.assign(this.hands,this.held,neutral(),!this.rewind&&j?j.controls:{});
    this.actions=[];this.cursor=0;this.ready=true;this.paused=true;this.dirty=true;
    f.rebuilding=false;f.rebuild=null;
    if(!this.save())return this.rejectRestore();
    this.rewind=null;f.reason='';f.loaded=true;f.lastSave=this.tick;
    this.branch.switching=true;
    try{
      h.area.s=restoreVisit24(x.visitor);h.area.focus='walk';h.area.speed=0;
      if(c.journey26?.line)c.journey26.line.cars={...x.path.cars};
      h.close(true);
      f.beacon?.hide();f.beacon?.quiet();f.beacon?.dispose();h.beacon=f.beacon=null;
      Object.assign(c.state,{view:max(0,c.VIEWS.indexOf('cockpit')),warp:1,cut:true,heading:null,
        flier:c.core.s.auto,debt:0,skipping:false,running:0,last:performance.now()});
      bypass(c);
      c.pilotHost30?.ready?.(this)
    }finally{this.branch.switching=false}
    return steps
  }
  // The deck landing crew can take a request only after the tower agrees.
  // A manual pilot can still coast, use the wing or wave off without a grant.
  ask(){
    const d=this.f.d,t=d.tower,k=d.tick,s=this.ctx.core.s;
    if(!t.transfer&&t.runwayClear&&s.phase===PH.orbit&&s.ringRange<=50000&&
       (k%50===0||t.arrival==='none'))d.flags.arrival=t.request().ok;
    if(t.transfer&&!t.cleared&&s.ringRange<=16000&&(k%50===0||t.arrival==='transfer'))d.flags.final=t.final().ok;
    if(t.arrival==='lost')d.flags.arrival=d.flags.final=false;
    return t.cleared&&t.arrival==='cleared'
  }
  command(id){
    if(!this.active||!this.ready||this.rebuilding||this.done||!this.owns())return false;
    if(!modes30.includes(id)||this.modeCount>=80)return false;
    return this.mode(id)
  }
  mode(id){
    const a=this.ctx.core,s=a.s,d=a.deck,h=this.hands,t=this.f.d.tower;
    if(!this.log.mode(this.tick-this.at,id)){this.paused=true;return this.refuse('full')}
    this.log.clearHands();this.modeCount++;this.dirty=true;
    let accepted=false;
    const inReach=deckHoldMakesSense(s,a.dock);
    const close=inReach&&s.ringRange<15000;
    const descent=()=>transfer(a,h,close&&(d.onDeck||s.auto===AUTO.deck||s.auto===AUTO.takeoff||
      s.sas===SAS.deck||s.auto===AUTO.autoland&&a.autoland.phase>=AL_PH.capture));
    const flyTo=target=>{a.auto(target);return s.auto===target};
    const land=()=>{
      if(!this.ask()||d.onDeck||a.m._oc_autoland_pad(1)!==1)return false;
      return flyTo(AUTO.autoland)
    };
    if(equipment.includes(id))accepted=a.equipmentAction(id);
    else if(id==='guard'){
      const want=+!a.guard.on;
      a.m._oc_guard(want);a.read();accepted=a.guard.on===want;
      if(accepted)this.event(want?'guard-on':'guard-off')
    }else if(id==='tv'){
      const want=+!a.tv.on;
      a.m._oc_tv(want);a.read();accepted=a.tv.on===want
    }else if(id==='hands'){
      const want=+!a.tv.hands;
      a.m._oc_hands(want);a.read();accepted=a.tv.hands===want
    }else if(id==='crew'){
      if(s.auto!==AUTO.off){descent();accepted=s.auto===AUTO.off}
      else if(close){
        if(t.cleared&&d.height<100&&abs(d.sectorS)<450)accepted=flyTo(AUTO.deck);
        else accepted=land()
      }else accepted=flyTo(AUTO.crew)
    }else if(id==='approach')accepted=flyTo(AUTO.approach);
    else if(id==='waveoff'){
      accepted=a.m._oc_autoland_waveoff?.()===1;a.read()
    }else if(id==='autoland')accepted=land();
    else if(id==='deck'){
      if(this.ask())accepted=flyTo(AUTO.deck)
    }else{
      const n=id==='sas-next'?(round(s.sas)+1)%(inReach?6:4):/^sas[0-5]$/.test(id)?Number(id[3]):SAS.hold;
      if(n===SAS.deck){
        if(inReach){transfer(a,h,true);accepted=s.sas===SAS.deck}
      }else{
        if(s.auto!==AUTO.off||s.sas===SAS.deck)transfer(a,h,false);
        a.sas(n);accepted=s.sas===n
      }
    }
    if(id!=='guard')this.event(accepted?'mode':'refused',{command:id});
    this.ctx.input.throttleWas=h.throttle;
    this.ctx.input.throttleBy=null;
    // Keep the latest *physical* lever after a mode change, including
    // the case where the pilot pauses again before another tick runs.
    if(id==='crew'||id==='hold'||id==='level'||id.startsWith('sas')){
      this.held.throttle=h.throttle;
      this.held.gear=h.gear;
      this.held.brake=h.brake
    }
    return accepted
  }
  step(h=this.hands){
    if(!this.active||!this.ready||this.paused||this.rebuilding||this.done)return false;
    if(this.tick%50===0&&!this.owns())return false;
    if(!validHands30(h))return this.stop('invalid');
    const hand=copyHands30(h);
    if(!this.fly(hand,false))return false;
    if(this.tick-this.lastSave>=750||this.tick===this.shot||this.done){
      if(!this.save())this.paused=true
    }
    return true
  }
  stop(reason){
    this.paused=true;this.issue=reason;return false
  }
  fly(h,replay){
    const c=this.ctx,a=c.core,s=a.s,d=this.f.d,t=d.tower,city=c.cityGuard,n=this.tick;
    if(!d.valid||d.tick!==n||a.systems?.tick!==n||!a.ringAir?.open||!a.surface17||
       a.depot17?.open||d.closed||d.ready||s.crashed||city.hit||this.done)return this.stop('checkpoint');
    if(!this.log.record(n-this.at,h))return this.stop('full');
    this.modeCount=0;
    if(this.held.gear!==h.gear)this.event('gear',{down:!!h.gear});
    if((this.held.brake>.5)!==(h.brake>.5))this.event('brake',{on:h.brake>.5});
    this.held={...h};
    if(replay)Object.assign(this.hands,h);
    const before={onDeck:a.deck.onDeck,guard:activeGuard(a,city),fuel:s.prop,arrival:t.arrival,auto:s.auto};
    this.ask();
    a.controls(h);
    city.step(a,h,1);
    if(this.tick!==n+1||a.systems?.tick!==n+1)return this.stop('checkpoint');
    d.tick=this.tick;this.dirty=true;
    const status=t.observe();
    if(before.arrival!==status.arrival)this.event('tower',{state:status.arrival});
    if(city.centred){
      city.centred=false;this.held.throttle=this.hands.throttle=c.input.throttleWas=.5;
      c.input.throttleBy=null
    }
    if(before.auto!==AUTO.off&&s.auto===AUTO.off){
      const lever=a.deck.onDeck?0:s.sas===SAS.deck?.5:transferLever12(s);
      this.held.throttle=this.hands.throttle=c.input.throttleWas=lever;
      this.held.gear=this.hands.gear=!!s.gear
    }
    const guard=activeGuard(a,city);
    if(!before.guard&&guard){
      this.guardCount++;this.lastGuard=d.tick;
      this.event('guard',{source:city.active?'city':'core'})
    }else if(before.guard&&!guard)this.event('release');
    if(before.fuel>0&&s.prop<=0)this.event('fuel');
    if(!before.onDeck&&a.deck.onDeck)this.event('contact',{pad:a.deck.pad});
    if(this.tick===this.shot)this.event('shutter');
    this.greatestG=max(this.greatestG,abs(s.g));
    if(Number.isFinite(city.clearance))this.minimum=min(this.minimum??Infinity,city.clearance);
    if(s.crashed||city.hit){
      this.status='crashed';this.paused=true;
      this.event('impact',{cause:city.hit?'city':'core'})
    }else if(status.stable>=150&&t.park().ok){
      this.status='parked';this.paused=true;
      this.event('parked',{pad:a.deck.pad});
      d.parked=true;d.handback=stamp27(a)
    }
    this.hashes.push(a.hash());this.worldHashes.push(worldProof30(this.f));
    c.pilotHost30?.observe?.(this,replay);
    if(!this.remaining)this.stop('full');
    return true
  }
}
