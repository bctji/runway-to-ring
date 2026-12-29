// One physical flight from dispatch to safe handback. Camera, visitor,
// translation, progress displays and storage cannot supply flight state.
import {Dispatch27,crew27,route27} from './dispatch27.js';
import {Ledger27} from './registry27.js';
import {Branch29} from './branch29.js';
import {BranchControls29} from './branch29-controls.js';
import {Beacon27} from './beacon27.js';
import {restoreVisit24} from './district24.js';
import {ringView} from './ring-view.js';
import {speech27} from './words27.js';
import {onChange} from './i18n/registry.js';
import {parkedCraft26} from './fx-now.js';

const {min,max,floor,round,PI}=Math;
const tick=.02;
import {FERRY27} from './ferry27.js';
const selected=new Set(Object.keys(FERRY27));
const mono=()=>performance.now();

export class Homecoming27{
  constructor(ctx){
    this.ctx=ctx;this.ledger=new Ledger27();
    this.branch=new Branch29(this);
    this.d=null;this.feed=false;this.choice='scenic';this.idle();
  }
  install(params){
    const c=this.ctx,button=document.getElementById('homecoming-intro');
    if(button){
      const label=()=>{button.lastChild.textContent=speech27('title')};
      label();onChange(label);button.hidden=false;
      button.onclick=()=>this.start()
    }
    if(typeof window!=='undefined'){
      if(c.journey26?.panel)this.branch.controls=new BranchControls29(this.branch,c.journey26.panel);
      const save=()=>{if(this.active)this.keep()};
      window.addEventListener('pagehide',save);
      window.addEventListener('storage',()=>{
        if(this.active&&!this.ready&&!this.retired)this.ownsJournal()
      });
      document.addEventListener('visibilitychange',()=>{if(document.hidden)save()})
    }
    const key=params.has('homecoming')?'homecoming':params.has('ferry')?'ferry':'';
    if(key&&!['home','journey','port','surface','moon','service','copilot','walk','guide','scene','tour','pilot22','job','sonic','district','guided','challenge','at','cruise','classic','lesson','nav22','habitat'].some(k=>params.has(k))){
      this.start(params.get(key))
    }
  }
  idle(){
    this.leavingVR=false;this.speed=1;this.target=0;this.debt=0;this.feed=false;this.cut=false;
    this.beacon=null;this.pending=null;this.loaded=null;this.prompt='';this.reason='';
    this.previous=null;this.lastSave=-1;this.lastEvent=0;this.lastNotice='';
    this.snapshot=null;this.homeTime=0;this.offline=false;this.boarded=false;
    this.rebuild=null;this.rebuilding=false;this.retired=false;this.lastDT=0;
    this.visiting=false;this.attachment=false;this.recoveredFilm=null;
    this.report=false;this.slowWalk=false;this.focus=true;this.follow=false;this.zoom=false;
  }
  get active(){return !!this.d&&!this.d.closed}
  get ready(){return this.active&&this.d.ready}
  get airborne(){return this.active&&this.d.authority}
  get settled(){return this.active&&!this.retired&&!this.rebuilding&&this.d.parked&&this.d.supports()}
  get live(){return this.active&&!this.ready&&!this.d.failed}
  get busyText(){return speech27('holding')}
  get gate(){return this.active&&!this.settled}
  get time(){return this.d?.core.s.t||0}
  get route(){return this.d?.route||this.choice}
  get spec(){return route27(this.route)}
  get routes(){return ['scenic','direct','sonic'].filter(k=>selected.has(k))}
  get nextRoute(){
    const set=['scenic','direct','sonic'].filter(k=>selected.has(k));
    return set[(set.indexOf(this.route)+1)%set.length]
  }
  get eyes(){return this.beacon?.track}
  get atSite(){return this.ctx.home24?.active}
  get safeStart(){
    const c=this.ctx;
    return !this.active&&!c.walk.v.on&&!c.service25?.active&&!c.advice25?.active&&
      !c.moon19?.m?.owns&&!c.moon19?.m?.staging&&!c.moon19?.m?.fueling&&
      !c.cruise?.active&&!c.pilot22?.active&&!c.moon21?.active&&!c.xr?.review?.active&&
      !c.xr?.escape?.active&&!c.sonic?.active&&!c.direct07?.active&&!c.cinema?.playing
  }
  start(chosen='scenic'){
    const c=this.ctx,h=c.home24;
    if(!this.safeStart)return false;
    if(h.active)h.close();
    this.idle();this.branch.earlier=null;
    const old=this.ledger.read();
    this.choice=selected.has(chosen)?chosen:'scenic';
    c.front?.leave?.();
    c.command('scene-runway');
    const core=c.core;
    if(core.s.t!==0||!core.s.onGround)return false;
    core.m._oc_world(1);core.m._oc_guard(1);core.m._oc_hands(0);
    core.m._oc_tv(0);core.m._oc_ring_wind(17,1);core.read();
    if(!core.systems)core.equip(1);
    c.cityGuard.reset();c.cinema?.reset?.();
    c.input.held.clear();c.input.commands.length=0;c.input.pads?.letGo?.();
    Object.assign(c.input.hands,crew27());
    Object.assign(c.state,{warp:0,heading:null,cut:true,skipping:false,debt:0,running:0});
    c.state.view=max(0,c.VIEWS.indexOf('chase'));
    ringView.world(c);
    this.d=new Dispatch27(c,this.choice);
    this.homeTime=0;
    this.visiting=true;
    if(!h.open('pool',false,null,true)){
      this.visiting=false;this.d.dispose();this.d=null;return false
    }
    const p=h.area.p;
    this.branch.bind(h.area);
    p.yaw=-.39;p.pitch=.39;
    this.homeTime=h.area.s.time;
    this.beacon=h.beacon=new Beacon27(c);
    this.visiting=false;
    h.oldWarp=1;
    this.reason=this.d.pilot.fail||this.d.tower.reason||'';
    if(old&&this.ledger.open)this.prompt='previous';
    if(c.xr?.active){h.interrupt();h.tab='dispatch27'}
    return true;
  }
  switchPlan(route){
    if(!this.ready||!selected.has(route)||route===this.route)return false;
    this.d.dispose();this.choice=route;
    this.d=new Dispatch27(this.ctx,route);this.reason=this.d.pilot.fail||this.d.tower.reason;
    return true
  }
  call(replace=false){
    if(!this.ready||this.rebuilding||this.d.pilot.fail)return false;
    if(!replace&&(this.ledger.open||this.ledger.issue==='unreadable')){
      this.prompt='replace';this.ctx.home24.tab='dispatch27';this.ctx.home24.interrupt();
      return false
    }
    if(!this.d.call()){this.reason=this.d.issue;return false}
    this.prompt=this.reason='';this.lastEvent=0;
    this.homeTime=this.ctx.home24.area.s.time;
    this.branch.record();
    this.ctx.home24.resume();this.keep(replace);
    return true;
  }
  recover(){
    if(!this.ready)return false;
    const x=this.ledger.read();
    if(!x||!this.ledger.open){this.prompt='';return false}
    if(x.engine!==this.d.engine){this.reason='engine';return false}
    if(!this.branch.prepare(x)){this.reason='checkpoint';return false}
    this.d.dispose();
    this.d=new Dispatch27(this.ctx,x.route,x.id);
    if(!this.d.call()){this.branch.finishReplay(false);this.reason=this.d.issue;return false}
    this.rebuild=x;this.rebuilding=true;this.reason=this.prompt='';
    this.branch.record(x);
    this.speed=1;this.feed=false;
    this.ctx.home24.resume();return true;
  }
  catchUp(){
    if(this.branch.pilot.active)return this.branch.pilot.catchUp()
    const h=this.ctx.home24,x=this.rebuild;
    const started=mono();let total=0;
    while(this.time+.01<x.state.tick*tick&&total++<720){
      if(!this.next())break;
      if(total%5===0&&mono()-started>(this.ctx.xr?.active?6:21))break
    }
    if(this.d.failed||round(this.time*50)>=x.state.tick){
      const ok=this.branch.verified(x);
      this.rebuilding=false;this.rebuild=null;
      if(!ok){this.recoveredFilm=null;this.d.abort('checkpoint');this.reason='checkpoint';this.retired=true}
      else{
        // A separate house visit may have advanced between flights.
        // Retain newer furnishings, model, PC and visits where safe.
        const prior=!this.branch.active&&restoreVisit24(h.area.disk),saved=restoreVisit24(x.visitor);
        if(prior&&prior.time>saved.time){
          const merged=restoreVisit24({...prior,location:saved.location,p:saved.p,
            hotel:saved.location==='riviera'?saved.hotel:prior.hotel});
          h.area.s=merged||prior
        }else h.area.s=saved;
        h.area.focus='walk';h.area.speed=0;
        this.homeTime=h.area.s.time-this.time;
        if(this.d.parked)this.publishTrack();
        this.loaded=true;this.lastSave=round(this.time*50);this.lastEvent=this.d.events.length;
        this.ctx.journey26?.entered(h,null);
        if(this.branch.restored(x))return total
      }
      // The exact recovered snapshot is already on disk. Opening its
      // controls must not count as a new edit or advance a journal serial.
      h.paused=true;h.interrupt();h.tab='dispatch27'
    }
    return total
  }
  ownsJournal(){
    if(this.branch.pilot.active)return this.branch.pilot.owns()
    if(this.retired)return false;
    if(this.ledger.current()&&(!this.branch.active||!this.ledger.issue||this.ledger.issue==='checkpoint'))return true;
    this.branch.finishReplay(false);
    this.retired=true;this.rebuilding=false;this.recoveredFilm=this.rebuild=null;
    this.reason='otherTab';this.d.abort(this.reason);
    this.ctx.home24.area.bad=true;this.speed=1;
    this.beacon?.quiet?.();
    if(this.ctx.home24.active){
      this.ctx.home24.tab='dispatch27';this.ctx.home24.interrupt()
    }else this.afterWalk(this.ctx.walk.v,0);
    return false
  }
  keep(replace=false,status){
    if(this.branch.pilot.active)return this.branch.pilot.save()
    const h=this.ctx.home24;
    if(!this.active||this.ready||this.rebuilding||this.retired||this.branch.switching||!h?.area)return false;
    if(!this.ownsJournal())return false;
    const data=this.d.snapshot(h.area.s,status);
    if(!data)return false;
    data.away=!!(this.ctx.walk?.v?.on&&!h.active);
    const receipt=this.branch.receipt(data);
    if(!receipt)return false;
    const ok=this.ledger.write(receipt,replace);
    if(!ok&&this.ledger.issue==='otherTab')this.ownsJournal();
    if(ok){this.lastSave=data.state.tick;this.branch.saved(data)}
    return ok
  }
  progress(){
    if(this.ready||this.retired||this.rebuilding||this.d.failed)return;
    const now=round(this.time*50),events=this.d.events.length;
    if(now-this.lastSave>=750||events!==this.lastEvent){
      this.lastEvent=events;this.keep()
    }
  }
  next(){
    const c=this.ctx,d=this.d;
    if(!d||d.ready||d.failed||d.closed)return false;
    const pre=this.time,leg=d.pilot.phase,corridor=d.tower.protected;
    if(d.parked){
      if(!d.supports()){d.parked=false;return d.abort('parking')}
      c.core.step(1);
      c.traffic15.stationStep(c.core)
    }else{
      if(!d.step()){this.reason=d.issue;return false}
      if(d.parked){
        this.follow=this.zoom=false;
        if(!this.rebuilding)this.publishTrack()
        Object.assign(c.input.hands,crew27());
        if(!c.walk?.v?.on){c.input.held.clear();c.input.commands.length=0;c.input.pads?.letGo?.()}
        c.input.throttleBy=null;c.input.throttleWas=0;
        c.state.flier=c.core.s.auto;c.state.cut=true;
        this.setRate(1);this.attach();
      }
    }
    if(Math.abs(this.time-pre-tick)>1e-6)return d.abort('clock');
    if(this.beacon)this.beacon.step();
    if(!this.rebuilding&&this.branch.earlier){
      if(d.pilot.mode==='orbit')this.branch.mark30('orbit');
      if(!corridor&&d.tower.protected)this.branch.mark30('rendezvous')
    }
    if(d.failed){this.reason=d.issue;this.setRate(1)}
    if(leg!==d.pilot.phase&&d.pilot.phase==='hold')this.setRate(1);
    return true
  }
  publishTrack(){
    if(this.branch.active)return;
    const c=this.ctx;
    const first=c.blackbox?.pinArrival?.(this.recoveredFilm);
    this.recoveredFilm=null;
    if(c.home24?.active)c.home24.pass?.load().catch(()=>{});
    const current=c.walk?.v?.arrival;
    if(current){
      if(first&&!current.clock.playing)current.clock.select(first);
      current.load().catch(()=>{})
    }
  }
  attach(){
    const c=this.ctx,v=c.walk.v;
    if(!this.settled||!v.on||!v.core)return false;
    if(v.core.o.craft)return true;
    if(!c.core.m._oc_walk_accept27?.())return false;
    const o=v.core.read();
    for(const p of [v.prev,v.cur])if(p)for(const k of ['craft','craftS','craftC','craftTurn'])p[k]=o[k];
    parkedCraft26(c);v.land?.plan?.sync26?.(v.land);v.land?.round(o.s,o.c,Infinity);
    v.hudNext=0;
    this.attachment=true;
    return true
  }
  // Reserve listening time, never manufacture an arrival. The pressure
  // field alone reports what actually reaches this particular listener.
  get returns(){
    if(this.route!=='sonic'||!this.airborne||this.rebuilding||this.d.pilot.aborting||
       !this.d.pilot.passed||this.time<=this.spec.end)return null;
    const at=this.d.events.find(e=>e.kind==='pass')?.tick*tick;
    if(!Number.isFinite(at)||this.time>=at+96)return null;
    return {start:at+76,listening:this.time>=at+76-.001}
  }
  setRate(rate){
    this.speed=rate;
    this.debt=0;
    const plan=this.spec;
    if(rate<=1)this.target=0;
    else if(!this.d.pilot.passed&&this.time<plan.look)this.target=plan.look;
    else if(!this.d.pilot.passed&&this.time<plan.pass)this.target=plan.pass;
    else if(this.returns&&!this.returns.listening)this.target=this.returns.start;
    else if(this.time<plan.touch-12)this.target=plan.touch-12;
    else this.target=plan.park;
  }
  toggleRate(){
    if(!this.airborne||this.rebuilding)return;
    this.setRate(this.speed>1?1:64)
  }
  get rate(){
    if(!this.airborne||this.rebuilding)return 1;
    if(this.time>=this.target-.001||this.speed<=1)return 1;
    return this.speed
  }
  get watching(){
    return this.airborne&&!this.rebuilding&&this.time>=this.spec.look&&this.time<=this.spec.end
  }
  camera(P,up,axes){
    const c=this.ctx,s=c.core.s,near=c.core.ringAir?.inside&&s.ringRange<5400;
    const bodyUp=axes.down.map(n=>-n);
    let vertical=near||s.alt>93000?bodyUp:up;
    const {add,scale,unit}=c.frames;
    const back=unit(add(scale(axes.fwd,-1),add(scale(axes.right,-.49),scale(bodyUp,.255))));
    const eye=add(P,scale(back,near?57:73));
    return {eye,up:vertical,target:add(P,scale(bodyUp,1.25))}
  }
  aim(h){
    const q=this.eyes,a=h.area;
    if(!this.follow||!q||!q.visible||this.feed||this.ctx.xr?.active||!this.watching||
       this.rebuilding||h.paused||a.pc||a.rc||h.pass?.playing||a.sheltered)return;
    // The visitor explicitly selected a tracking lens. Follow the current
    // sightline with bounded motion, without predicting a future pose.
    const p=a.p,limit=min(.25,this.lastDT*2.35);
    const nudge=angle=>min(limit,max(-limit,angle*PI/180));
    p.yaw+=nudge(q.turn);p.yaw=Math.atan2(Math.sin(p.yaw),Math.cos(p.yaw));
    p.pitch=min(1.44,max(-1.41,p.pitch+nudge(q.tilt)));
    this.beacon.frame(0,{...h.observer(),inside:false,paused:false})
  }
  toggleFeed(){
    if(!this.active||this.rebuilding||this.d.failed||this.ctx.home24.area.pc||this.ctx.home24.area.rc)return;
    this.pending=null;
    if(!this.feed)this.ctx.home24.pass?.stop();
    this.feed=!this.feed;this.cut=true;this.zoom=false;
    this.ctx.state.cut=true;this.ctx.state.heading=null;
    this.beacon?.hide()
  }
  // Movement is never accelerated to 64 times walking speed. An intent to
  // move restores normal time before the step. Look remains independent.
  runArea(h,dt,input,hold){
    const a=h.area,c=this.ctx;
    this.lastDT=0;
    if(hold||!(dt>0)||this.d.failed){
      if(hold){this.debt=0;this.pending=null}
      c.state.running=0;
      return false
    }
    if(this.rebuilding){this.catchUp();return false}
    if(!this.feed&&(input.snap||input.turn||input.look||input.tilt||input.forward||input.right||a.pc||a.rc||c.xr?.active))this.follow=false;
    if(!this.feed&&(input.snap||input.tilt)){
      const q=this.pending??={snap:0,tilt:0};
      q.snap+=input.snap||0;q.tilt+=input.tilt||0
    }
    const elapsed=min(.1,dt);
    const move=!this.feed&&(input.forward||input.right||a.inLift||a.pc||a.rc);
    if(move&&this.speed>1)this.setRate(1);
    const rate=this.rate,scale=this.ready?1:rate;
    this.debt=min(.1*scale+tick,this.debt+elapsed*scale);
    const maxSteps=Math.min(360,floor((this.debt+1e-9)/tick));
    const started=mono();
    let used=0,exit=false;
    while(used<maxSteps){
      if(!this.ready&&!this.next())break;
      const first=used++===0;
      this.debt=max(0,this.debt-tick);
      if(!this.feed)a.step(tick,{...input,
        turn:(input.turn||0)/scale,look:(input.look||0)/scale,
        snap:first?this.pending?.snap:0,tilt:first?this.pending?.tilt:0});
      else a.step(tick,{});
      if(this.branch.earlier&&this.airborne&&this.d.tick%50===0)this.branch.observe(this.d.tick);
      if(first)this.pending=null;
      if(!this.feed&&!this.ready&&c.journey26?.leaving(a,input)){
        exit=true;break
      }
      if(this.d.failed||scale>1&&this.rate===1){this.setRate(1);break}
      if(scale>1&&mono()-started>(c.xr?.active?8:24))break;
    }
    this.lastDT=used*tick;
    c.state.running=used?scale:0;
    if(this.d.failed){
      this.keep(false,'failed');h.tab='dispatch27';h.interrupt();
      this.feed=false;return false
    }
    if(used){
      if(a.s.time-a.lastSave>=6&&!this.ready){a.save();a.lastSave=a.s.time}
      this.progress()
    }
    return exit
  }
  walkStep(){
    if(!this.active||this.ready||this.rebuilding||this.d.failed)return false;
    const advanced=this.next();
    if(this.d.parked)this.attach();
    return advanced
  }
  afterWalk(v,n){
    if(!this.active)return;
    this.progress();
    if(this.d.failed&&!this.ctx.home24.active){
      this.keep(false,'failed');
      this.ctx.home24.open('roof',false,null,true);
      this.ctx.home24.tab='dispatch27';this.ctx.home24.interrupt()
    }
  }
  // A real boarding or an explicit end of this visit is the only transfer.
  release(boarded=false){
    if(!this.active)return;
    if(this.branch.active&&!this.branch.switching)return;
    if(this.rebuilding)this.branch.finishReplay(false);
    if(boarded){
      const v=this.ctx.walk?.v;
      if(!this.settled||!this.ownsJournal()||!v?.on||!v.core?.o?.aboard||!v.core.o.craft)return;
      this.boarded=true
    }
    const status=boarded?'ended':this.d.failed?'failed':undefined;
    if(!this.keep(false,status)&&status&&!this.retired)this.ledger.retire(this.d.id,status);
    this.beacon?.dispose();this.beacon=null;this.ctx.home24.beacon=null;
    this.d.dispose();this.retired=true;
    this.feed=false;this.speed=1;
    if(boarded){
      const c=this.ctx;
      c.input.held.clear();c.input.commands.length=0;
      Object.assign(c.input.hands,crew27());
      Object.assign(c.state,{warp:1,cut:true,flier:c.core.s.auto,debt:0,skipping:false});
    }
  }
  acceptWalkCommand(cmd){
    return ['walk','slower','faster','quality','help','clear','numbers','sound'].includes(cmd)
  }
  goMenu(){
    const c=this.ctx,h=c.home24;
    if(c.xr?.active){
      this.leavingVR=true;this.keep();c.xr.end();return
    }
    this.leavingVR=false;
    if(this.branch.active){
      this.keep();
      this.branch.menu();return
    }
    h.close();this.release();
    if(c.walk.v.on)c.walk.stop('');
    c.front.home(c)
  }
  get mainAct(){
    if(!this.active)return '';
    if(this.rebuilding||this.d.failed)return 'dispatch27';
    if(this.ready)return this.prompt==='previous'?'resume27':'call27';
    if(this.settled)return this.ctx.home24?.area?.swimming>.1?'report27':'';
    if(this.speed>1)return 'normal27';
    if(this.returns?.listening)return 'camera27';
    if(this.watching)return this.feed?'camera27':'follow27';
    return 'wait27'
  }
  command(h,id){
    if(this.branch.active?.finished&&!['cancel27','leave27','dispatch27','leave','language','audio'].includes(id))return true;
    if(id==='new27'){
      if(!this.safeStart)return true;
      if(h.tab!=='confirm27'){h.tab='confirm27';return true}
      this.start();return true
    }
    if(!this.active)return false;
    if(this.rebuilding&&!['menu','dispatch27','cancel27','leave27','resume','exit','audio','language','leave'].includes(id))return true;
    if(id==='mission27'||id==='use'&&this.feed&&this.mainAct)id=this.mainAct;
    if(id==='observerTab'&&this.gate)id='dispatch27';
    if(id==='menu'&&(this.rebuilding||this.feed||this.gate&&h.area.swimming>.05))id='dispatch27';
    if(id==='dispatch27'){h.tab=id;h.interrupt();return true}
    if(id==='cancel27'){h.tab='end27';h.interrupt();return true}
    if(id==='leave27'&&h.paused&&h.tab==='end27'){this.goMenu();return true}
    if(id==='exit'&&(this.gate||!h.foot)){h.tab='end27';h.interrupt();return true}
    if(id==='exit'&&h.foot&&this.ctx.xr?.active){
      h.close(true);this.ctx.journey26.releasedHere=true;
      this.ctx.xr.joinWalk26(performance.now());return true
    }
    if(id==='transit'||id==='use'&&h.area.actions()[0]==='transit'){
      h.resume();return true
    }
    if(id==='train'){
      if(!h.area.inLift&&!h.area.sleeping){
        if(this.feed)this.toggleFeed();
        this.setRate(1);h.travel('lobby');h.resume()
      }
      return true
    }
    if(this.branch.active&&['show','original','local'].includes(id))return true;
    if(['pc','demo','rc','launch','bed'].includes(id)&&this.gate)return true;
    if(id==='use'&&this.gate&&['pc','demo','rc','launch','bed','transit'].includes(h.area.actions()[0])){
      h.tab='dispatch27';h.interrupt();return true
    }
    if(['show','local','original','delay','pause','end','next'].includes(id)&&this.gate)return true;
    if(['show','local','original'].includes(id)&&this.feed)this.toggleFeed();
    if(id==='use'&&!h.area.pc&&!h.area.rc&&!h.area.actions().length&&this.mainAct)id=this.mainAct;
    if(id==='confirm27'){h.tab='dispatch27';this.prompt=this.ledger.open?'previous':'';return true}
    if(id==='call27'){this.call();return true}
    if(id==='replace27'&&this.prompt==='replace'&&h.paused){this.call(true);return true}
    if(id==='resume27'){this.recover();return true}
    if(id==='older27'||id==='newer27'){
      this.logPage=Math.max(0,(this.logPage||0)+(id==='older27'?1:-1));return true
    }
    if(id==='report27'){this.logPage=0;h.tab='log27';h.interrupt();return true}
    if(id.startsWith('route27-')){this.switchPlan(id.slice(8));return true}
    if(id==='route27'){
      this.switchPlan(this.nextRoute);return true
    }
    if(id==='camera27'){this.toggleFeed();h.resume();return true}
    if(id==='follow27'){
      if(!this.settled&&this.live&&!this.feed){
        if(this.ctx.xr?.active)this.focus=!this.focus;
        else this.follow=!this.follow;
      }
      h.resume();return true
    }
    if(id==='scope27'){if(!this.ctx.xr?.active)this.zoom=!this.zoom;else this.focus=!this.focus;h.resume();return true}
    if(id==='wait27'||id==='normal27'||id==='rate27'){
      if(this.airborne)this.setRate(id==='rate27'?(this.speed===1?8:this.speed===8?32:this.speed===32?64:1):id==='wait27'?64:1);
      h.resume();return true
    }
    if(this.feed&&['use','pc','rc','demo','bed','launch'].includes(id))return true;
    if(id.startsWith('go-')||id==='train'||id==='transit'){this.feed=false;this.zoom=false;this.setRate(1)}
    if(this.airborne&&id!=='menu'&&!['hide','audio','language','center','resume','enter','leave','turn'].includes(id))this.setRate(1);
    return false
  }
}
