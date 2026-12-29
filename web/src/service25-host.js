// Parked service on the current aircraft. The operator adapter is the only
// flight-step owner during a visit. The walk hook only mounts the renderer.
import {Operation25} from './operation25.js';
import {hose25,occupied25,work25} from './operation25-gates.js';
import {ServiceUI25} from './service25-ui.js';
import {refusal25,words25} from './service25-ui-words.js';
import {trackedService25,servicePose25,serviceSight25} from './service25-host-view.js';
import {tracked} from './xr-pilot08.js';
import {seatOrigin} from './xr-seat.js';
import {locale,setLocale} from './i18n/registry.js';

const dt25=.02,clampDt=.1;
const changes=new Set(['walk','drone','home','kit','lamp','aim','cancel','scan','probe','seal','calibrate']);
const nextLanguage={en:'zh-Hans','zh-Hans':'es',es:'en'};
const clock=ctx=>Number.isFinite(ctx.now)?ctx.now:performance.now();
const views=c=>c.ferry27?.gate||c.ferry27?.branch?.active||c.journey26?.busy||c.xr?.review?.active||c.xr?.review?.player||c.walk?.v?.arrival?.clock?.playing||
  c.walk?.v?.eva?.active||c.walk?.v?.rescue14||c.pilot22?.active||c.moon21?.active||
  c.home24?.active||c.moon19?.m?.staging||c.moon19?.m?.fueling||c.moon19?.m?.returning;
const guide=c=>c.direct07?.active&&!c.direct07.j?.finished||c.cruise?.active||c.sonic?.active;
const busy=c=>occupied25(c)||views(c)||guide(c);
const busyText=()=>({
  en:'Return to the parked cockpit and close the current activity.',
  'zh-Hans':'请先结束当前活动并返回停稳的飞船座舱。',
  es:'Cierra la actividad y vuelve a la cabina de la nave estacionada.'
})[locale()];
const manual=i=>!!(i.forward||i.right||i.up||i.turn||i.tilt||i.snap||i.lookPitch);
function clearInput(c){
  c.input?.held?.clear();
  if(c.input?.commands)c.input.commands.length=0;
  c.input?.pads?.letGo?.();
  if(c.input?.look)c.input.look.dragging=false;
}
export class Service25 {
  constructor(ctx){
    this.ctx=ctx;
    this.operation=new Operation25(ctx);
    this.ui=new ServiceUI25(ctx,id=>this.act(id));
    this.active=false;this.paused=true;this.camera='external';
    this.epoch=0;this.lastAdvance=0;this.lastInput=null;this.clearTime();
  }
  get op(){return this.operation;}
  // A site or scene reset can replace the native core. Never transfer the
  // aircraft's operator, earned evidence or inventory to a foreign branch.
  bind(){
    if(!this.active&&this.ctx.core!==this.operation.core)this.operation=new Operation25(this.ctx);
    return this.operation;
  }
  gate(){
    const c=this.ctx;
    if(!c.core?.s||!c.core?.m)return -1;
    if(busy(c)||!this.active&&c.walk?.v?.on)return -18;
    if(c.core.s.crashed)return -3;
    if(hose25(c))return -9;
    if(!c.core.ringAir?.open||!c.core.deck?.onDeck||c.core.deck.pad!==1)return -4;
    const op=this.bind(),h=op.readHull();
    if(!h.enabled)return op.preflight();
    return op.live(h)?h.eligible:-3;
  }
  get eligible(){return this.gate()===1;}
  get reason(){
    const code=this.gate();
    return code===1?'':code===-18?busyText():refusal25(code,words25(locale()))||words25(locale()).invalid;
  }
  get events(){
    const op=this.bind();
    return op.live(op.readHull())?op.events:[];
  }
  // A detached set of pilot-visible readings. A replaced aircraft or a
  // restored hull without the matching operator cannot supply this report.
  observation(){
    const op=this.operation;
    if(op.core!==this.ctx.core)return null;
    const h=op.readHull();
    if(!op.live(h))return null;
    const {tick,alert,tileReport,tileTick,sensorReport,sensorTick,lastTick}=h;
    return {enabled:true,active:this.active,tick,alert,tileReport,tileTick,sensorReport,sensorTick,lastTick};
  }
  clearTime(){
    this.debt=this.snap=this.lookPitch=0;
  }
  resetInput(){
    this.epoch++;this.clearTime();this.ui.reset();
    clearInput(this.ctx);
  }
  state(now=clock(this.ctx)){
    const {state,xr}=this.ctx;
    if(state)Object.assign(state,{warp:0,debt:0,running:this.paused?0:1,skipping:false,last:now});
    if(xr?.active)xr.menu=this.paused;
  }
  open(){
    if(this.active||!this.eligible)return false;
    const c=this.ctx,x=c.xr;
    const previous={warp:c.state.warp,view:c.state.view};
    if(c.startService25?.()===false)return false;
    this.previous=previous;this.active=true;this.paused=true;
    this.camera='external';this.lastAdvance=0;this.lastInput=null;this.immersive=!!x?.active;
    this.operation.view=null;this.operation.pause();
    if(globalThis.document?.pointerLockElement)document.exitPointerLock?.();
    c.moon19?.show?.(false);c.port17?.toggle?.(false);c.board15?.close?.();
    if(x?.active){
      x.cancelViewPress?.();x.neutral?.();
      x.moonPage=x.portPage=x.languagePage=x.systemsPage=false;
    }
    this.ui.open();this.resetInput();this.state();
    return true;
  }
  interrupt(){
    if(!this.active)return;
    this.operation.pause();this.paused=true;
    this.resetInput();this.state();
  }
  resume(){
    if(!this.active||!this.operation.allow('resume')||busy(this.ctx))return false;
    const h=this.operation.readHull();
    if(h.eligible!==1)return false;
    this.paused=false;this.resetInput();this.state();
    return true;
  }
  close(){
    if(!this.active)return false;
    const op=this.operation,c=this.ctx;
    if(op.live(op.readHull())&&op.tech.actor!==0)return false;
    this.interrupt();this.active=false;
    try{
      c.endService25?.();
    }finally{
      this.ui.close();this.camera='external';op.view=null;
      clearInput(c);
      Object.assign(c.state,this.previous,{debt:0,running:0,skipping:false,last:clock(c),cut:true});
      if(c.xr?.active){c.xr.menu=true;c.xr.neutral?.();}
    }
    return true;
  }
  fence(e){return this.ui.fence(e);}
  head(){return this.ctx.xr?.active?trackedService25(this.ctx.xr):null;}
  sight(head=this.head()){
    return serviceSight25(this.operation.tech,this.camera,!!this.ctx.xr?.active,head);
  }
  poseLocal(){
    return servicePose25(this.operation.tech,this.camera,this.head());
  }
  details(now=clock(this.ctx),head=this.head()){
    const c=this.ctx,op=this.operation,xr=c.xr;
    const a=op.observe(this.sight(head));
    // Before installation the optional equipment may not yet be enabled.
    // Report the real commissioning precheck on a detached display copy.
    if(!a.hull.enabled&&a.hull.eligible===-1)a.hull.eligible=op.preflight();
    const allow=a.allow;
    const idle=!busy(c),valid=idle&&a.hull.eligible===1;
    if(!valid)for(const k of Object.keys(allow))if(k!=='exit')allow[k]=false;
    for(const id of work25.slice(1))if(this.camera==='external'||(xr?.active&&!head))allow[id]=false;
    Object.assign(allow,{language:true,center:!!xr?.active,enter:!!xr?.button&&!xr.active&&!xr.busy&&!xr.button.disabled,
      leave:!!xr?.active,menu:true,interrupt:true});
    if(!idle)a.notice=busyText();
    return {...a,paused:this.paused,camera:this.camera,lang:locale()};
  }
  draw(now=clock(this.ctx)){
    if(!this.active)return null;
    const head=this.head();
    // The walk renderer applies one shared restraint shift to the HUD eyes.
    // Apply the same offset to the hands, sight and paused sheet.
    this.ui.group.position.fromArray(head?.overlay||[0,0,0]);
    return this.ui.draw(this.details(now,head),now);
  }
  artData(){
    const op=this.bind();
    if(busy(this.ctx))return null;
    const h=op.readHull();
    if(!op.live(h))return null;
    const firstPerson=this.active&&this.camera==='drone'&&op.tech.actor===1;
    const {tech}=op.observe(this.active&&this.camera!=='external'?this.sight():null);
    return {enabled:true,bits:op.art(),firstPerson,drone:tech.drone,light:tech.light,
      tick:h.tick,op:h.op,actor:h.actor,elapsedMs:h.elapsedMs,targetMs:h.targetMs,
      sealTick:h.sealTick,calTick:h.calTick};
  }
  act(id){
    if(!this.active||typeof id!=='string')return false;
    const c=this.ctx,op=this.operation,xr=c.xr;
    if(id==='interrupt'||id==='menu'){this.interrupt();return true;}
    if(id==='exit')return this.close();
    if(id==='resume')return this.resume();
    if(id==='language'){setLocale(nextLanguage[locale()]||'en');return true;}
    if(id==='center'){
      if(!xr?.active||!tracked(xr.pose?.transform)||xr.pose.emulatedPosition)return false;
      op.pause();xr.origin=seatOrigin(xr.pose.transform);this.resetInput();return true;
    }
    if(id==='enter'){
      if(!xr?.button||xr.busy||xr.active||xr.button.disabled)return false;
      this.interrupt();xr.start();return true;
    }
    if(id==='leave'){
      if(!xr?.active)return false;
      this.interrupt();xr.end();return true;
    }
    if(busy(c)||c.core!==op.core)return false;
    if(/^start-(?:[0-3]|blind)$/.test(id)){
      if(!this.paused||!this.eligible||!op.allow(id))return false;
      // A blind exercise always starts with the same ambiguous warning.
      const selected=id==='start-blind'?1+Math.floor(Math.random()*3):Number(id.slice(-1));
      const ok=op.start(selected)===1;
      if(ok){this.camera='external';this.resetInput();this.state();}
      return ok;
    }
    if(id==='camera'){
      if(!op.allow(id))return false;
      op.pause();this.camera=this.camera==='drone'?'external':'drone';
      return this.resume();
    }
    if(!changes.has(id))return false;
    const head=this.head();
    if(work25.includes(id)&&(this.camera==='external'||xr?.active&&!head))return false;
    op.view=this.sight(head);
    if(!op.act(id))return false;
    if(id==='drone')this.camera='drone';
    if(id==='walk')this.camera='human';
    if(id==='kit'||id==='cancel'){this.clearTime();return true;}
    // The sampling frame predates a new command. Its remainder cannot
    // count toward the command's first paid stationary interval.
    this.clearTime();this.epoch++;
    if(this.paused)this.resume();
    return true;
  }
  advance(dt,now=clock(this.ctx)){
    this.lastAdvance=0;
    if(!this.active)return 0;
    const c=this.ctx,op=this.operation,xr=!!c.xr?.active;
    if(this.immersive!==xr){
      this.immersive=xr;this.interrupt();
    }
    if(globalThis.document?.hidden||busy(c)||!Number.isFinite(dt)||dt<0||dt>.45||
       !Number.isFinite(now)||c.state.held||c.state.whole===false){
      this.interrupt();return 0;
    }
    const epoch=this.epoch;
    const input=this.lastInput=this.ui.read(now,dt,this.paused);
    if(!this.active)return 0;
    this.state(now);
    if(this.paused||input.paused||epoch!==this.epoch){
      this.clearTime();c.state.running=0;return 0;
    }
    const head=this.head();
    if(xr&&!head){this.interrupt();return 0;}
    if(op.pending&&(manual(input)||this.camera==='external'))op.pause();
    this.snap+=input.snap||0;this.lookPitch+=input.lookPitch||0;
    this.debt+=Math.min(dt,clampDt);
    let ticks=0;
    while(ticks<5&&this.debt+1e-9>=dt25){
      const previous=op.tech.actor;
      const result=op.step({...input,snap:this.snap,lookPitch:this.lookPitch,view:this.sight(head)});
      this.snap=this.lookPitch=0;
      if(!result.advanced){this.interrupt();break;}
      this.debt=Math.max(0,this.debt-dt25);ticks++;
      c.traffic15?.stationStep?.(op.core);
      if(result.hull.eligible!==1||!op.live(result.hull)){this.interrupt();break;}
      if(previous!==op.tech.actor){
        this.camera='external';this.resetInput();break;
      }
    }
    this.lastAdvance=ticks*dt25;
    return ticks;
  }
}
