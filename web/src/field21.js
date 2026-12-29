// The pilot and the ship share one lunar stop. A private practice survey has no native authority. MIT.
import {create21,step21,action21} from './moon21.js';
import {descent21} from './descent21.js';
import {Sites21,encode21,decode21} from './site-save21.js';
import {practice21} from './reference21.js';
import {MoonUI21} from './moon-ui21.js';
import {Helmet21} from './helmet21.js';
import {seatOrigin} from './xr-seat.js';
import {locale,setLocale} from './i18n/registry.js';

import {word21} from './field21-labels.js';
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
export class Field21{
 constructor(ctx){
  this.ctx=ctx;this.active=false;this.liveStore=new Sites21();this.trainingStore=new Sites21(undefined,'practice');this.store=this.liveStore;
  this.tape=descent21();this.record=this.tape.record;
  this.helmet=new Helmet21(ctx);
  this.journal=new WeakMap();
  this.onPause=()=>{if(this.active){this.interrupt();this.persist()}};
  document.addEventListener('visibilitychange',()=>{if(document.hidden)this.onPause()});
  window.addEventListener('pagehide',this.onPause);window.addEventListener('blur',()=>{if(!ctx.xr?.active)this.onPause()});
 }
 get m(){return this.ctx.moon19.m}
 get landed(){
  const m=this.m,s=this.journal.get(m.flight);
  return m.owns&&!m.lost&&m.result?.phase==='surface'&&m.result.eta>.5&&
    !(s&&(s.oxygen<=0||s.power<=0||s.heat>=1))
 }
 get returnNote(){
  if(!this.departureNote||this.departureNote.key!==(this.m.flight||this.ctx.core.depot17?.generation)||
     this.departureNote.until<performance.now())return '';
  return word21(this.departureNote.id)
 }
 get canPractice(){
  const m=this.m;
  return !this.active&&!m.owns&&!m.staging&&!m.fueling&&m.ctxReady&&m.docked&&!m.core.depot17.open&&!this.ctx.port17?.freight?.remote&&
    !m.s.auto&&!(m.s.throttle>.001)&&m.core.ground17?.reason!==4
 }
 persist(){
  this.saved=this.store.write(this.s);this.saveError=!this.saved;this.savedAt=this.s.elapsed;return this.saved
 }
 hint(id){this.tip=id;this.tipUntil=performance.now()+3800}
 interrupt(){
  if(!this.active)return;
  this.paused=true;this.ui.reset();this.helmet.mute();if(!this.ctx.xr?.active)this.ctx.state.last=performance.now()
 }
 start(practice=false){
  if(this.active||!(practice?this.canPractice:this.landed))return false;
  const {ctx:c,m}=this,op=c.moon19,xr=c.xr;
  const site=practice?m.site:m.result.site;
  if(!['near','far'].includes(site))return false;
  op.interrupt();op.show(false);op.review=false;
  this.store=practice?this.trainingStore:this.liveStore;
  const same=!practice&&this.journal.get(m.flight);
  const previous=same||this.store.read(site);
  this.practice=practice;
  this.mission=practice?practice21[site]:m;
  this.film=practice?this.mission.frames:(m.landingFilm22||this.tape.film(m.flight));
  this.replayTime=null;
  const resume=practice?previous:null;
  this.s=resume&&resume.mode!=='boarded'&&resume.elapsed<resume.limit?resume:create21(site,same||previous);
  if(!practice){
   if(same){for(const k of ['oxygen','power','prop','heat'])this.s[k]=same[k]}
   // Hold a margin short of the automatic departure. Only a separate command aboard can launch.
   this.s.limit=clamp(m.result.eta-.12,.1,1800);
   m.log.push({event:'Surface EVA',t:m.result.t,site,prop:m.result.prop})
  }
  this.tip='';this.saved=this.saveError=false;this.savedAt=-1;
  this.active=true;this.warmFrames=5;this.paused=false;this.generation=(this.generation||0)+1;
  this.replayTime=null;this.lastInput={};
  const h=c.input?.hands;
  this.park=this.practice&&h?{brake:h.brake,gear:h.gear,throttle:h.throttle}:null;
  m.inputNeutral();if(this.park)Object.assign(h,this.park);this.oldWarp=c.state.warp;c.state.debt=0;c.state.warp=0;c.state.running=0;
  if(xr?.active){xr.menu=false;xr.moonPage=false;xr.languagePage=false;xr.cancelViewPress();xr.neutral()}
  this.ui??=new MoonUI21(c,id=>this.act(id));
  this.ui.open(this.s);this.ui.reset();this.persist();return true
 }
 finish(){
  const {ctx:c,m,s}=this,op=c.moon19;
  this.persist();
  if(!this.practice){
   this.journal.set(m.flight,s);
   m.log.push({event:'Surface return',t:m.result.t,site:s.site,prop:m.result.prop,seconds:s.elapsed,samples:s.samples,structures:s.builds.map(b=>b.id)});
   m.running=false
  }
  this.active=false;this.paused=true;this.replayTime=null;
  this.ui.close();this.helmet.close();
  c.state.warp=this.oldWarp;c.state.last=performance.now();c.state.debt=0;c.state.cut=true;
  m.inputNeutral();if(this.park)Object.assign(c.input.hands,this.park);op.show();
  const id=this.saveError?'unsaved':s.note==='timeout'||s.note==='reserve'?'recall':'safe';
  this.departureNote={key:m.flight||c.core.depot17?.generation,id,until:performance.now()+8500};
  const msg=word21(id);
  if(c.xr?.active){
    c.xr.moonPage=true;c.xr.reset(msg,false);c.xr.moonPage=true;
  }else c.say?.(msg);
 }
 backup(){
  try{
   const url=URL.createObjectURL(new Blob([encode21(this.s)],{type:'application/json'}));
   const a=document.createElement('a');a.href=url;a.download='Zero-One-21-'+this.s.site+'.json';a.click();
   setTimeout(()=>URL.revokeObjectURL(url),2000);return true
  }catch{this.hint('failed');return false}
 }
 import(){
  if(!this.practice){this.hint('training');return false}
  const serial=this.generation,site=this.s.site,file=document.createElement('input');
  file.type='file';file.accept='.json,application/json';
  file.onchange=async()=>{
   const selected=file.files?.[0];if(!selected)return;
   const value=selected.size<=400000?await selected.text().catch(()=>''):'';
   if(!this.active||this.generation!==serial||!this.paused)return;
   const state=decode21(value,site);
   if(!state)return this.hint('incompatible');
   const restored=state.mode==='boarded'?create21(site,state):state;
   this.ui.close();this.s=restored;this.ui.open(this.s);this.ui.reset();
   this.store.blocked.delete(site);this.hint(this.persist()?'restored':'failed')
  };
  file.click();return true
 }
 act(id){
  if(!this.active)return false;
  const {ctx:c,s}=this,xr=c.xr;
  if(id==='menu'){this.interrupt();return true}
  if(id==='resume'){this.paused=false;this.ui.reset();return true}
  if(id==='center'){if(xr?.pose)xr.origin=seatOrigin(xr.pose.transform);this.ui.reset();return true}
  if(id==='leave'){this.interrupt();xr?.end();return true}
  if(id==='enter'){this.interrupt();if(!xr?.busy&&!xr?.active)xr?.start();return true}
  if(id==='language'){setLocale(({en:'zh-Hans','zh-Hans':'es',es:'en'})[locale()]);return true}
  if(id==='save'){const ok=this.persist();this.hint(ok?'saved':'failed');return ok}
  if(id==='export')return this.backup();
  if(id==='import')return this.import();
  const menu=this.paused;
  if(id==='replay'){
   if(!this.film)return false;
   this.replayTime=this.replayTime===null?Math.max(-18,this.film[0][0]):null;
   if(this.replayTime!==null)this.hint(this.practice?'demo':'replay')
  }else{
   if(!action21(s,id))return false;
   this.persist()
  }
  if(s.mode==='boarded'){this.finish();return true}
  if(menu){this.paused=false;this.ui.reset()}
  return true
 }
 advance(dt,now){
  const s=this.s;
  if(this.ctx.state.whole===false||this.ctx.state.held){this.helmet.mute();return}
  if(this.warmFrames>0){this.warmFrames--;dt=0}
  if(!this.ctx.xr?.active&&document.querySelector?.('dialog[open]')){if(!this.paused)this.interrupt();return}
  if(document.hidden||dt>.45){this.interrupt();dt=0}
  const input=this.ui.read(s,Math.min(dt,.1),now,this.paused)||{};
  if(!this.active)return;
  this.lastInput=input;
  const live=!this.paused&&!input.paused&&dt>0;
  if(live){
    if(Number.isFinite(input.snap)&&s.mode!=='rover')s.yaw=Math.atan2(Math.sin(s.yaw+input.snap),Math.cos(s.yaw+input.snap));
    const before=s.elapsed;
    step21(s,input,Math.min(dt,.1));
    const passed=s.elapsed-before;
    if(!this.practice&&passed>0)this.m.advance(passed);
    if(this.replayTime!==null){this.replayTime+=passed;if(this.replayTime>=0)this.replayTime=null}
    if(s.mode==='boarded'){this.finish();return}
    if(s.elapsed-this.savedAt>=4)this.persist()
  }
  this.helmet.update(s,live);
  this.ctx.state.running=live?1:0;
 }
 details(now){
  return {paused:this.paused,canReplay:!!this.film,replaying:this.replayTime!==null,saved:this.saved,saveError:this.saveError,
   practice:this.practice,lang:locale(),tip:this.tip&&now<this.tipUntil?word21(this.tip):''}
 }
}
