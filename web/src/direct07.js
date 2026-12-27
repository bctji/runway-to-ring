// Flight director for one uninterrupted piloted trip. An explicitly selected
// demonstration pilot uses the same cues. Only that pilot can copy a target.
import {PLACE} from './walk-core.js';
import {AUTO,SAS,DT} from './core.js';
import {fd} from './fd-view.js';
import {GOAL} from './fd-goal.js';
import {guard as protection} from './guard-view.js';
import {hands} from './hands-view.js';
import {HANDS} from './hands-hud.js';
import {Journey07,stageNames,inMotion,modeNames,keyNames,idle07} from './journey07.js';
import {Pilot07} from './manual07.js';
import {DirectPanel} from './direct-panel07.js';
import {worthSeeing} from './view-math.js';
import {sky} from './sky.js';

const blocked=ctx=>ctx.cinema?.playing||ctx.replay?.playing||ctx.autoland?.film?.on||ctx.walk?.v?.on||ctx.input.pads.quiet;
const clip=(x,a,b)=>Math.max(a,Math.min(b,x));
const move=(x,y,n)=>x+clip(y-x,-n,n);
const continuous=['pitch','roll','yaw','tx','ty','tz','throttle'];
const resetMode=c=>c.startsWith('scene-')||c.startsWith('job-')||c.startsWith('task-')||c.startsWith('tour')||c==='menu'||c==='pad-start'||c==='cruise';
const departure={ 'guide-start':'launch','guide-demo':'launch','guide-orbit':'transfer' };
const views={'guide-camera-cockpit':'cockpit','guide-camera-chase':'chase'};

// A retry can keep even a flyby or a station camera if it still has a
// subject. The latest primary camera is the fallback for a new location.
// No preference is stored outside the page or applied to a classic scene.
export function guidedView09(ctx, current, preferred){
  const fallback=preferred==='cockpit'?'cockpit':'chase';
  const view=ctx.xr?.active?'cockpit':
    current && ctx.VIEWS.includes(current) && worthSeeing(current,ctx.core.s)?current:fallback;
  return Math.max(0,ctx.VIEWS.indexOf(view));
}

// A visible, optional software pilot for watching the route. No path lookups,
// teleports, special flight controls or extra physics authority.
export class Demonstrator{
  constructor(h,lead){this.h={...h};this.lead=lead;this.q=[];this.tick=0;}
  control(c,j,a){
    const h=this.h;
    if(j.phase!==this.phase){this.phase=j.phase;this.q.length=0;this.target={...h};}
    if(this.tick%5===0&&a?.aim)this.q.push({action:a.action,aim:{...a.aim},at:this.tick+Math.round(this.lead/DT)});
    if(this.q.length&&this.q[0].at<=this.tick){
      const next=this.q.shift();this.target=next.aim;
      if(next.action&&!j.armed)j.select(next.action,c);
    }
    const b=this.target;
    for(const k of continuous)h[k]=move(h[k],Math.round((b[k]||0)*100)/100,(k==='throttle' ? .6 : 1.6)*DT);
    h.gear=!!b.gear;h.brake=Number(!!b.brake);this.tick++;return h;
  }
}
export const direct07={
  name:'direct07',active:false,ready:false,demo:false,lead:.6,
  init(ctx){
    ctx.direct07=this;
    const params=new URLSearchParams(location.search);
    if(params.has('lead')&&Number.isFinite(+params.get('lead')))this.lead=clip(+params.get('lead'),.3,1.2);
    this.preferredView=params.get('view')==='cockpit'?'cockpit':'chase';
    this.panel=new DirectPanel(ctx);
  },
  leave(ctx){
    if(!this.active)return;
    const c=ctx.core;
    this.active=this.demo=this.ready=false;this.cue=this.j=this.follower=null;
    if(c.m._oc_form_active?.())c.m._oc_form_mode(0,0);
    if(this.previous){
      hands.want=this.previous.hands;
      if(!this.changedGuard)protection.want=this.previous.guard;
      fd.mode=this.previous.mode;fd.chosen=this.previous.chosen;
      this.previous=null;hands.ask(ctx);protection.ask(ctx);fd.sync(ctx);
    }
    ctx.windshield?.guided(false);this.panel.close();
  },
  start(ctx,phase,show=false){
    if(blocked(ctx))return;
    const current=this.active&&!ctx.xr?.active?ctx.VIEWS[ctx.state.view]:null;
    this.leave(ctx);this.loading=true;
    try{ctx.command(phase==='launch'?'scene-runway':'scene-orbit');}finally{this.loading=false;}
    const c=ctx.core;
    this.previous={hands:hands.want,guard:protection.want,mode:fd.mode,chosen:fd.chosen};
    const params=new URLSearchParams(location.search);
    this.changedGuard=false;protection.want=params.get('guard')!=='off';hands.want=HANDS.core;
    c.m._oc_world(1);c.m._oc_tv(0);c.auto(AUTO.off);c.sas(SAS.hold);
    fd.mode='hand';fd.chosen=GOAL.pad;fd.sync(ctx);hands.ask(ctx);protection.ask(ctx);
    c.read();ctx.cityGuard.reset();ctx.cinema?.reset();
    this.initial=phase;this.startedAt=c.s.t;
    this.active=true;this.ready=!show;this.everDemo=false;
    this.pilot=new Pilot07();this.j=new Journey07(this.lead,phase);
    this.tookAt=0;this.progress=0;this.denied='';this.stage=phase;ctx.hud.next=0;
    const input=ctx.input;
    input.held.clear();input.pads.letGo();input.throttleBy=null;input.throttleWas=0;
    Object.assign(input.hands,idle07(),{gear:!!c.s.gear,brake:phase==='launch'?1:0});
    this.hand={...input.hands};
    Object.assign(ctx.state,{warp:1,debt:0,skipping:false,flier:AUTO.off,cut:true,
      view:guidedView09(ctx,current,this.preferredView??params.get('view'))});
    this.pace=show?3:1;
    ctx.windshield?.guided(true);this.setDemo(ctx,show);
    this.cue=this.j.read(c,this.hand,ctx.cityGuard);
    this.panel.show(ctx,this);ctx.say('');
  },
  setDemo(ctx,on){
    this.demo=on;this.everDemo||=on;
    if(on){this.ready=false;this.follower=new Demonstrator(this.hand,this.lead);}
    else{
      this.follower=null;ctx.state.warp=1;this.pace=1;
      Object.assign(ctx.input.hands,this.hand);
      ctx.input.pads.letGo();ctx.input.throttleWas=this.hand.throttle;
      if(inMotion(this.j.phase)){
        this.pilot.trim={...this.hand,clock:{},rollKey:true,pitchKey:true,throttleKey:true};
        this.pilot.last={...this.hand};
      }
    }
    this.tookAt=ctx.core.s.t;
  },
  command(cmd,ctx){
    if(this.loading)return false;
    if(Object.hasOwn(departure,cmd)){this.start(ctx,departure[cmd],cmd==='guide-demo');return true;}
    if(!this.active)return false;
    if(resetMode(cmd)){this.leave(ctx);return false;}
    if(blocked(ctx))return false;
    if(Object.hasOwn(views,cmd)){
      if(ctx.xr?.active)return false;
      if(sky.telescope)ctx.command('view');
      const view=views[cmd];
      this.preferredView=view;
      ctx.state.view=ctx.VIEWS.indexOf(view);
      ctx.input.look.az=0;
      ctx.hud.next=0;
      this.panel.show(ctx,this);
      return true;
    }
    if(cmd==='reset'){const on=ctx.windshield.on;this.start(ctx,this.initial,this.demo);ctx.windshield.set(on);return true;}
    if(cmd==='guide-end'){this.leave(ctx);ctx.say('Director closed · Your controls');return true;}
    if(cmd==='guide-go'||this.ready&&cmd==='faster'){this.ready=false;ctx.state.warp=1;return true;}
    if(cmd==='guide-watch'){this.setDemo(ctx,true);return true;}
    if(cmd==='guide-resume'){this.setDemo(ctx,false);return true;}
    if(cmd==='guard')this.changedGuard=true;
    if(!this.j.finished&&cmd==='walk'){ctx.say('Step out once parked on Pad 2');return true;}
    if(this.j.finished&&cmd==='walk'){
      if(ctx.core.m._oc_walk_refusal(PLACE.craft)!==0){ctx.say('Wait for the drive to stop before stepping out');return true;}
      this.leave(ctx);return false;
    }
    if(this.j.fail||this.j.finished){
      if(cmd==='crew'||cmd==='hands'||cmd==='pad-guide'||cmd==='takeoff'||cmd==='autoland'){this.leave(ctx);return false;}
      return false;
    }
    if(cmd==='crew'){
      this.setDemo(ctx,!this.demo);ctx.say(this.demo?'Demo pilot flying · Space to take over':'You have control · director active');return true;
    }
    if(this.ready && ['brake','gear','full','cut'].includes(cmd))this.ready=false;
    if(this.demo&&['brake','gear','full','cut','hand-throttle'].includes(cmd))return true;
    if(cmd==='guide-arm'||['sas1','sas2','sas5'].includes(cmd)){
      const k=cmd==='guide-arm'?this.j.pending:cmd==='sas1'?2:cmd==='sas2'?3:6;
      if(!this.demo&&this.j.select(k,ctx.core))ctx.say(modeNames[k]+' selected');
      else ctx.say(this.j.pending?'Select '+this.j.pending+' · '+modeNames[this.j.pending]:'No change of reference due');
      return true;
    }
    if(cmd==='hands'||cmd==='tv'||cmd==='sas-next'||cmd.startsWith('sas')||
      ['approach','goal','fd','takeoff','deck','autoland','pad-guide','orbit','dock','walk','return','hover','world','show'].includes(cmd)){
      ctx.say('Guided route · Exit guide to change flight modes');return true;
    }
    return false;
  },
  slow(ctx){
    if(!this.active)return Infinity;
    if(this.ready||ctx.xr?.active&&ctx.xr.menu)return 0;
    // Immersive time is always 1x, including an explicitly selected demo.
    if(ctx.xr?.active)return 1;
    if(this.demo&&!this.j.fail&&!this.j.finished){
      // Smooth pacing uses wall time only. Every simulation step is flown.
      const phase=this.j.phase,elapsed=ctx.s.t-this.startedAt;
      const wanted=phase==='final'?1:phase==='sweep'?clip(1+(this.cue?.left-24)*.035,1,10):phase==='launch'?(elapsed<50?3:clip(3+(elapsed-50)*.25,3,30)):34;
      this.pace+=clip(wanted-this.pace,-7*ctx.dt,5*ctx.dt);
      return this.pace;
    }
    return this.j.phase==='final'?1:this.j.phase==='sweep'?2:5;
  },
  warp(warp){return this.active&&this.demo&&warp>0?100:warp;},
  steer(ctx){
    // The XR poll already shaped the two physical grips. Do not apply
    // desktop keyboard trim to a second input source.
    if(!this.active||ctx.xr?.active||this.demo||this.j.fail||this.j.finished||blocked(ctx))return;
    const raw=ctx.input.hands;
    // Only explicit commands start a briefing. A resting physical lever can be nonzero.
    if(this.ready||ctx.state.warp===0)return;
    const h=this.pilot.shape(raw,ctx.input.held,this.j.phase,ctx.s,ctx.dt,ctx.input.throttleBy==='lever'||ctx.input.throttleBy==='screen');
    Object.assign(raw,h);ctx.input.throttleWas=raw.throttle;
  },
  step(ctx,n){
    const j=this.j,c=ctx.core,city=ctx.cityGuard,input=ctx.input;
    if(!this.active||this.ready||n<=0||ctx.xr?.active&&ctx.xr.menu)return c.s;
    const frame={...input.hands};
    for(let i=0;i<n&&!city.hit&&!c.s.crashed;i++){
      if(j.finished||j.fail){city.step(c,input.hands,n-i);break;}
      let cue=j.read(c,this.hand,city);
      if(j.armed && j.commit(c)){
        this.stage=j.phase;cue=j.read(c,this.hand,city);
        if(j.phase==='final')this.pilot.release();
      }
      if(!cue||j.fail||j.finished)break;
      const h=this.demo?this.follower.control(c,j,cue):frame;
      Object.assign(this.hand,h);Object.assign(input.hands,h);
      c.controls(h);city.step(c,h,1);
      if(n>5 && c.s.t-(ctx.cinema?.recorder?.last?.t??-1)>=.2)ctx.cinema?.observe(ctx,false);
      this.cue=j.read(c,this.hand,city);
      this.stage=j.phase;
      if(j.fail||j.finished){this.demo=false;this.pace=ctx.state.warp=1;ctx.state.debt=0;break;}
    }
    return c.s;
  },
  update(ctx){
    if(!this.active)return;
    if(this.demo&&(this.j.finished||this.j.fail||ctx.s.crashed||ctx.cityGuard.hit))this.demo=false;
    const view=ctx.VIEWS[ctx.state.view];
    if(!blocked(ctx)&&!ctx.xr?.active&&(view==='chase'||view==='cockpit'))this.preferredView=view;
    this.panel.show(ctx,this);
  },
  status(ctx){
    if(!this.active||blocked(ctx))return null;
    const j=this.j,a=this.cue;
    if(j.finished)return {line:'PAD 2 · PARKED · '+(this.everDemo?'DEMO USED':this.initial==='transfer'?'ORBIT PRACTICE':'HAND FLOWN'),hint:ctx.core.deck.tdOff.toFixed(2)+' m from center · Enter to walk · Shift+[ for film'};
    if(j.fail)return {line:j.fail,hint:'Exit guide for free flight · Backspace to retry'};
    const who=this.demo?'DEMO':'PILOT';
    const phase=stageNames[j.phase],label=(a?.label||'').toUpperCase();
    const warp=Math.round(ctx.state.running??1);
    const pace=this.ready?'':!ctx.state.warp?' · PAUSED':!this.demo&&warp>1?' · '+warp+'×':'';
    return {line:who+' · '+phase+(label&&!['transfer','intercept','sweep'].includes(j.phase)&&label!==phase?' · '+label:'')+pace,
      hint:this.ready?'Start when ready':(a?.hint||'Match white to blue')};
  }
};
