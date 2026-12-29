// One paused instrument. The host bypasses all gameplay and time owners
// until close. Text reaches only the local topic selector in AdviceUI25.
import {AdviceUI25} from './advice25-ui.js';
import {snapshot25} from './advice25.js';
import {local25} from './advice25-intents.js';
import {locale,setLocale} from './i18n/registry.js';
import {tracked} from './xr-pilot08.js';
import {seatOrigin} from './xr-seat.js';
import {pauseOwner25,neutral25,releasePads25} from './coach25-input.js';
import {events25} from './coach25-report.js';

const next={en:'zh-Hans','zh-Hans':'es',es:'en'};
const back='Close to return to the paused inspection.|关闭后返回已暂停的维护面板。|Cierra para volver a la inspección en pausa.';
const failed='Inspection unavailable. Recheck the stand.|无法打开检查面板，请复查停机位置。|Inspección no disponible. Revisa la plataforma.';
const now25=()=>performance.now();
const busy=c=>c.xr?.busy||c.xr?.exiting;
const canEnter=c=>!!(c.xr?.keepFlight25&&c.xr.button&&!c.xr.button.disabled&&
  !busy(c)&&!c.xr.active&&c.xr.start&&(!c.walk?.v?.on||c.service25?.active));
const atStand=(s,c)=>s.live&&!s.practice&&s.mode==='flight'&&!s.flight?.hit&&
  !c.state.held&&c.state.whole!==false&&!c.front?.first&&!c.service25?.active&&
  !busy(c)&&!globalThis.document?.hidden;
const ready=(s,c)=>!!(atStand(s,c)&&c.service25?.open&&c.service25.eligible===true);

export class Coach25{
  constructor(ctx){
    this.ctx=ctx;this.ui=new AdviceUI25(ctx,id=>this.act(id));
    this.serial=0;
  }
  get active(){return this.ui.active;}
  get group(){return this.ui.group;}
  // Only this small serial enters the display. An aircraft reset can
  // replace the readings with the same clock on the very same Core.
  branch(){
    const c=this.ctx,core=c.core;
    const scope=[core,core?.m,core?.depot17,core?.depot17?.generation,c.adviceBranch25,
      c.service25,!!c.service25?.active,c.pilot22?.s,c.moon21?.generation,c.home24?.area];
    if(!this.scope||scope.some((v,i)=>v!==this.scope[i])){
      this.scope=scope;this.serial++;this.refused=false;
    }
    return this.serial;
  }
  hold(now=now25()){
    Object.assign(this.ctx.state,{warp:0,running:0,skipping:false,debt:0,last:now});
    if(this.ctx.xr?.active)this.ctx.xr.menu=true;
    this.ctx.dt=0;
  }
  open(goal='brief'){
    const c=this.ctx,v=c.walk?.v;
    if(this.active||this.ui.disposed||!c.state||busy(c)||globalThis.document?.hidden||
       globalThis.document?.querySelector?.('dialog[open]')||
       !c.xr?.active&&v?.on&&v.eva?.active&&!v.clearPackKeys25)return false;
    this.scope=null;
    this.prior={warp:c.state.warp,skipping:!!c.state.skipping,xr:!!c.xr?.active,branch:this.branch()};
    this.immersive=!!c.xr?.active;
    if(globalThis.document?.pointerLockElement)document.exitPointerLock?.();
    pauseOwner25(c);this.hold();
    this.ui.open(goal);
    this.draw();
    return true;
  }
  close(){
    if(!this.active||busy(this.ctx))return false;
    const c=this.ctx,p=this.prior;
    this.ui.close();neutral25(c);releasePads25(c);this.hold();
    if(!c.xr?.active&&!p.xr&&p.branch===this.branch()&&!c.service25?.active&&
       !c.cityGuard?.hit&&!c.core?.s?.crashed&&!c.state.held){
      c.state.warp=p.warp;c.state.skipping=p.skipping;
    }
    this.prior=this.scope=null;
    return true;
  }
  fence(e){
    // Held Enter may repeat a focused button even when the game never
    // receives the event. Keep ordinary text repeat and composition intact.
    if(this.active&&e?.type==='keydown'&&!e.isComposing){
      const node=this.ui.desk?.node;
      if(this.ctx.xr?.active||node&&!node.contains(e.target)||
         e.repeat&&(e.key==='Enter'||e.key===' ')&&e.target?.closest?.('button'))e.preventDefault();
    }
    return this.ui.fence(e);
  }
  interrupt(){
    if(!this.active)return;
    this.ui.pointer.reset();this.ui.desk?.clear();
    neutral25(this.ctx);this.hold();
  }
  display(){
    const xr=!!this.ctx.xr?.active;
    if(xr!==this.immersive){
      this.immersive=xr;this.prior.xr=true;
      this.interrupt();this.ui.display();
    }
  }
  read(xr,now){
    if(!this.active)return null;
    this.display();
    return this.ui.read(xr,now);
  }
  draw(now=now25()){
    if(!this.active)return null;
    const c=this.ctx,S=c.service25;
    this.display();this.hold(now);
    const branch=this.branch(),s=snapshot25(c),lang=locale();
    const canService=ready(s,c);
    const reason=S?.active?local25(lang)(back):this.refused&&canService?local25(lang)(failed):
      !canService&&s.mode==='flight'&&s.live&&!s.flight?.hit?S?.reason:'';
    return this.ui.draw(s,now,{branch,canXR:s.live&&canEnter(c),canService:canService&&!this.refused,
      reason,history:events25(S,s,lang)});
  }
  act(id){
    if(!this.active||typeof id!=='string')return false;
    const c=this.ctx,x=c.xr,ui=this.ui;
    if(id==='close')return this.close();
    if(busy(c)||globalThis.document?.hidden)return false;
    if(id==='language'){setLocale(next[locale()]||'en');this.draw();return true;}
    if(id==='center'){
      if(!x?.active||!tracked(x.pose?.transform)||x.pose.emulatedPosition)return false;
      x.origin=seatOrigin(x.pose.transform);ui.pointer.center();return true;
    }
    if(id==='enter'&&canEnter(c)&&snapshot25(c).live){
      this.interrupt();x.start();return true;
    }
    if(id==='leave'&&x?.active&&x.end){
      this.interrupt();x.end();return true;
    }
    if(id!=='service'||ui.goal!=='service'||ui.field?.buttons.service?.disabled!==false)return false;
    // Revalidate the display against this exact live branch and tick. The
    // only destination is a paused choice panel. It can still refuse entry.
    const before=ui.snapshot,s=snapshot25(c),S=c.service25;
    if(this.branch()!==ui.extras.branch||before?.t!==s.t||!ready(s,c)){
      this.draw();return false;
    }
    c.state.warp=this.prior.branch===this.serial&&!this.prior.xr?this.prior.warp:0;
    let opened=false;
    try{opened=S.open()===true;}
    finally{this.hold();}
    if(!opened){this.refused=true;this.draw();return false;}
    return this.close();
  }
  dispose(){
    if(this.active)this.close();
    this.ui.dispose();this.scope=this.prior=null;
  }
}
