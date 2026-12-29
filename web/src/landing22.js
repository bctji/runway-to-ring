// The flight gate owns a single paid branch. Rehearsals never write the live aircraft.
// The event-time contact is preserved before any apron indexing or orbital match. MIT.
import {create22,step22,action22,describe22} from './pilot22.js';
import {takeover22,atApron22,armedWindow22,detach22,park22,climb22,commit22,allowance22} from './flight-join22.js';
import {PilotUI22} from './pilot22-ui.js';
import {p22} from './pilot22-labels.js';
import {seatOrigin} from './xr-seat.js';
import {locale,setLocale} from './i18n/registry.js';
import {practice21} from './reference21.js';
import {LunarSound19} from './lunar-sound19.js';
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const cachedSite=(ctx,site,practice)=>ctx.moon21.flyover23?.(site,practice)??null;
const cameraNames=['chase','cockpit','down','map'];
const sample=s=>[s.elapsed,s.x,s.y,s.pitch,s.nozzle,s.throttle,s.gear,s.z,s.yaw,s.roll,s.gimbalPitch,s.gimbalYaw];
export class Landing22{
 constructor(ctx){
  this.ctx=ctx;this.active=false;this.armed=false;this.camera='chase';
  this.voice=new LunarSound19(ctx);
  if(globalThis.document?.addEventListener){
   const pause=()=>{if(this.active)this.interrupt()};
   document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
   window.addEventListener('blur',()=>{if(!ctx.xr?.active)pause()})
  }
 }
 get m(){return this.ctx.moon19.m}
 get available(){return !this.active&&!this.ctx.moon21.active}
 get canArm(){const m=this.m;return this.available&&m.route==='land'&&(!m.owns?!m.returning&&!m.departing&&!m.fueling:armedWindow22(m))}
 arm(){if(!this.canArm)return false;this.armed=!this.armed;return true}
 limit(m,seconds){
  if(!this.armed||!this.available||m!==this.m||m.route!=='land'||!m.plan?.landingTime)return seconds;
  const dt=takeover22(m.plan)-m.flight.at;
  return dt>0?Math.min(dt,seconds):seconds
 }
 detect(m){
  if(!this.armed||!this.available||m!==this.m||m.route!=='land'||m.result?.phase!=='descent')return;
  if(Math.abs(m.result.t-takeover22(m.plan))<.001)this.open('final')
 }
 get canLaunch(){return this.available&&this.m.owns&&!this.m.lost&&this.m.result.phase==='surface'&&this.m.result.eta>0}
 get canEVA(){return this.s?.mode==='landed'&&!!atApron22(this.s)&&(!this.release||this.practice)}
 get canContinue(){return !this.practice&&(this.canEVA||this.s.mode==='departed'&&this.release)}
 interrupt(){
  if(!this.active)return;
  this.paused=true;this.confirm='';this.voice.silence();this.ui.reset()
 }
 hint(id,duration=3){this.tip=id;this.until=this.s.elapsed+duration}
 open(kind,options={}){
  const {ctx,m}=this;
  if(!this.available)return false;
  this.practice=kind==='practice'||kind==='danger'||kind==='lift';
  this.release=kind==='lift'||kind==='depart';
  if(this.practice&&!ctx.moon21.canPractice)return false;
  if(!this.practice){
   if(this.release){
    if(!this.canLaunch)return false;
    m.advance(m.result.eta);
    if(m.result.phase!=='ascent')return false;
   }
   if(m.result?.phase!==(this.release?'ascent':'descent'))return false;
   this.mark=detach22(m);
   if(!this.mark)return false;
  }else this.mark=null;
  this.armed=false;this.kind=kind;this.options={...options};
  const site=m.site;
  this.station=cachedSite(ctx,site,this.practice);
  this.props=this.station?.s;
  this.mission=this.practice?practice21[site]:m;
  // A guard comparison always starts at the same vertical state.
  const risk=kind==='danger'?{x:0,y:47,z:0,vy:-16,pilot:'manual',throttle:0}:null;
  this.initial={site,structures:this.station?.flightObstacles(),pilot:'assist',guard:!!ctx.core.guard?.on,...options,...risk};
  if(!this.practice){
   const r=this.mark.start;
   const setup=this.release?{site,landed:true,prop:r.prop}:r;
   this.initial={...this.initial,...setup};this.reserve=allowance22(m,m.result.dv)
  }else{
   if(this.release)this.initial.landed=true;
   this.reserve=0
  }
  this.camera=ctx.xr?.active?'cockpit':'chase';
  this.ui??=new PilotUI22(ctx,id=>this.act(id));
  this.trail=[];this.paid=null;
  ctx.moon19.interrupt();ctx.moon19.show(false);ctx.moon19.review=false;
  const hands=ctx.input?.hands;
  this.park=this.practice&&hands?{gear:hands.gear,brake:hands.brake,throttle:hands.throttle}:null;
  m.inputNeutral();if(this.park)Object.assign(hands,this.park);
  this.oldWarp=ctx.state.warp;ctx.state.warp=0;ctx.state.running=0;ctx.state.debt=0;
  if(ctx.xr?.active){ctx.xr.menu=false;ctx.xr.moonPage=false;ctx.xr.languagePage=false;ctx.xr.cancelViewPress();ctx.xr.neutral()}
  this.active=true;
  this.ready();
  return true
 }
 ready(){
  this.warmFrames=4;this.paused=true;this.confirm='';this.s=create22(this.initial);
  this.trail=[sample(this.s)];this.alerts=[];this.soundTouch=null;this.lastMode=this.s.mode;
  this.ui.open(this.s);this.ui.reset();
  this.hint(this.kind==='danger'?'paired':this.release?'still':'guided',2.3);
 }
 close(){
  const {ctx:c,m}=this;
  this.active=false;this.ui.close();this.voice.dispose();this.paused=true;
  c.state.warp=this.oldWarp;c.state.debt=0;c.state.cut=true;c.state.last=performance.now();
  m.inputNeutral();if(this.park)Object.assign(c.input.hands,this.park);
  if(!this.practice&&c.core.guard&&!!c.core.guard.on!==this.s.guard){c.core.m._oc_guard(+this.s.guard);c.core.read()}
  c.moon19.show();if(c.xr?.active){c.xr.moonPage=true;c.xr.reset('',false);c.xr.moonPage=true}
 }
 record(){
  const a=this.trail,s=this.s,dt=s.elapsed-a.at(-1)[0];
  if(dt>.099||dt>0&&s.mode!=='flying')a.push(sample(s));
  while(a.length>2&&s.elapsed-a[1][0]>32)a.shift()
 }
 film(){
  const end=this.s.elapsed;
  return this.trail.map(([t,...v])=>[t-end,...v])
 }
 accept(eva){
  if(this.practice){
   if(!eva||!this.canEVA)return false;
   const film=this.film();this.close();
   if(!this.ctx.moon21.start(true))return false;
   this.ctx.moon21.film=film;return true;
  }
  if(!this.canContinue||(eva&&!this.canEVA))return false;
  const {m,mark,s}=this;
  const receipt=this.release?climb22(m,mark,s):park22(m,mark,s);
  if(!receipt.ok){this.hint(receipt.reason==='apron'?'hop':'envelope',6);return false}
  if(!receipt.returnable){this.hint('low',7);return false}
  this.paid=receipt.proof;
  if(!commit22(m,receipt,s))return false;
  if(!this.release)m.landingFilm22=this.film();
  m.message=p22(this.release?'join':'committed');
  this.close();
  if(eva)return this.ctx.moon21.start();
  return true
 }
 act(id){
  if(!this.active)return false;
  const {ctx:c,m,s}=this,x=c.xr;
  if(this.confirm&&this.confirm!==id)this.confirm='';
  if(id==='menu'){this.interrupt();return true}
  if(id==='resume'){this.paused=false;this.confirm='';this.ui.reset();return true}
  if(id==='center'){if(x?.pose)x.origin=seatOrigin(x.pose.transform);this.ui.reset();return true}
  if(id==='leave'){this.interrupt();x?.end();return true}
  if(id==='enter'){this.interrupt();if(!x?.busy&&!x?.active)x?.start();return true}
  if(id==='language'){setLocale(({en:'zh-Hans','zh-Hans':'es',es:'en'})[locale()]);return true}
  if(id==='camera'){this.camera=cameraNames[(1+cameraNames.indexOf(this.camera))%cameraNames.length];return true}
  if(id==='test'&&this.practice){
   const next=this.kind==='danger'?'practice':'danger';this.close();
   return this.open(next,next==='danger'?{guard:true}:{})
  }
  if(id==='retry'){if(!this.practice)return false;this.voice.silence();this.ready();return true}
  if(id==='exit'){
    if(!this.practice){
     if(this.confirm!=='exit'){this.confirm=id;return false}
     if(!m.abandon())return false;
     this.lastLoss={site:s.site,epoch:this.mark.epoch,t:this.mark.t+s.elapsed,prop:s.prop,elapsed:s.elapsed,mode:s.mode,reason:s.reason,
      contact:s.contact,gate:s.gate,guard:s.guard,events:this.alerts.slice(),film:this.film()};
     try{localStorage.setItem('runway-to-ring.terminal.last-loss.v22',JSON.stringify(this.lastLoss))}catch{}
    }
    this.close();
    if(!this.practice)c.moon19.fresh();
    return true
  }
  if(id==='eva'||id==='continue')return this.accept(id==='eva');
  if(id==='launch'&&!this.release&&!this.practice)return false;
  if(id==='guard'&&s.taken&&!this.practice&&this.confirm!==id){this.confirm=id;return false}
  const ok=action22(s,id);this.confirm='';this.tip=id==='guard'&&this.paused&&this.kind==='danger'?'paired':'';
  if(ok&&this.paused&&id!=='guard'&&!['home','target','next'].includes(id)){this.paused=false;this.ui.reset()}
  return ok
 }
 advance(dt,now){
  const {ctx:c,s}=this;
  if(c.state.whole===false||c.state.held)return;
  if(this.warmFrames>0){this.warmFrames--;dt=0}
  if(!c.xr?.active&&document.querySelector('dialog[open]')){if(!this.paused)this.interrupt();return}
  if(document.hidden||c.xr?.active&&dt>.45){this.interrupt();dt=0}
  // The first hardware compilation can block one desktop frame. A visible
  // desktop clamps its simulation step instead of immediately closing the HUD.
  const inp=this.ui.read(s,Math.min(.1,dt),now,this.paused)||{};
  if(!this.active||s!==this.s)return;
  this.lastInput=inp;
  const moving=!this.paused&&!inp.paused&&dt>0&&s.mode==='flying';
  if(moving){
   const held=s.taken;
   step22(s,inp,clamp(dt,0,.1));
   this.record();
   if(s.taken!==held)this.alerts.push({t:s.elapsed,active:s.taken,prop:s.prop,proof:s.guardProof});
   if(s.mode!=='flying'){
    if(s.mode==='landed'){this.paused=true;this.confirm='';this.ui.reset()}
    else this.interrupt();
    this.tip=''
   }
  }
  const parked=s.mode==='landed',phase=parked?'surface':s.phase==='launch'?'ascent':'descent';
  const contact=parked&&s.contact?[{kind:'touchdown',t:s.elapsed,sink:s.contact.sink}]:[];
  if(parked&&this.lastMode!=='landed')this.soundTouch={t:s.elapsed,throttle:0,fuelRate:0,gear:s.gear,phase,events:contact};
  this.voice.update({owns:true,flight:s,camera:this.camera,running:moving&&!parked,rate:1,rateNow:()=>1,
    result:parked&&this.soundTouch||{t:s.elapsed,throttle:s.throttle,fuelRate:s.flow,gear:s.gear,phase,events:contact}},now/1000-(s.remainder||0),!moving);
  this.lastMode=s.mode;
  c.state.running=moving?1:0;
 }
 details(){
  const {s}=this;
  let line=this.confirm?'consent':this.tip&&s.elapsed<this.until?(this.tip==='paired'&&s.guard?'compare':this.tip):
    s.mode==='landed'?(this.release?'still':this.canEVA?this.practice?'practiceGround':'approach':'lift'):
    s.mode==='crashed'&&!this.practice?'loss':s.mode==='departed'?this.practice?'trial':'gate':'';
  if(!this.confirm&&(s.guardLost||s.taken)&&s.mode==='flying')line='';
  return {paused:this.paused,practice:this.practice,kind:this.kind,danger:this.kind==='danger',camera:this.camera,lang:locale(),status:p22(line),confirm:this.confirm,reserve:this.reserve,
   canExit:true,canRetry:this.practice,canEVA:this.canEVA,canLaunch:this.practice||this.release,canContinue:this.canContinue}
 }
}
