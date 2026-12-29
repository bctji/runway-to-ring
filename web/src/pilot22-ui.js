// Terminal flight desk. The host is the only owner of physical time,
// actions, custody changes, camera choice and journey commitments. MIT.
import {Group} from 'three';
import {locale,revision} from './i18n/registry.js';
import {describe22} from './pilot22.js';
import {PilotPad22,neutral22} from './pilot22-ui-controls.js';
import {field22} from './pilot22-ui-fields.js';
import {PilotDesk22} from './pilot22-ui-desktop.js';
import {frame22,hit22,PilotGlass22} from './pilot22-ui-xr.js';
export {frame22,hit22,tile22} from './pilot22-ui-xr.js';
export {panelIds22,field22} from './pilot22-ui-fields.js';

export class PilotUI22 {
  constructor(ctx,dispatch){
    this.ctx=ctx;this.dispatch=dispatch;
    this.group=new Group();this.group.name='Zero-One · lunar flight deck';
    this.pad=new PilotPad22();
    this.version=0;
  }
  open(s){
    if(this.active)this.close();
    this.active=true;this.paused=false;this.mode=s.mode;
    this.reset();this.display();
  }
  display(){
    const immersive=!!this.ctx.xr?.active;
    if(immersive===this.immersive)return;
    this.immersive=immersive;this.group.visible=immersive;
    this.reset();
    if(this.desk)this.desk.node.hidden=immersive;
    if(immersive){
      if(globalThis.document?.createElement)this.glass??=new PilotGlass22(this.group);
    }else if(globalThis.window?.addEventListener&&globalThis.document?.body?.append){
      this.desk??=new PilotDesk22(id=>{if(!this.ctx.xr?.active&&this.active)this.act(id);});
    }
  }
  reset(){
    this.pad.reset();this.desk?.reset();
    this.frame=this.pending=null;
    this.signal='';this.lastPaint=-Infinity;
  }
  act(id){
    if(!this.active||!id||this.field?.buttons[id]?.disabled)return;
    this.pending=null;
    if(id==='center'||id==='menu')this.frame=null;
    this.lastPaint=-Infinity;
    this.dispatch(id);
  }
  read(s,dt,now,paused=this.paused){
    if(!this.active)return neutral22();
    this.display();
    const before=s.mode;
    const cmd=this.immersive?this.pad.read(this.ctx.xr,s,dt,now,paused,h=>hit22(h,this.frame)):
      this.desk?.read(s,dt,paused)??neutral22(paused);
    if(cmd.action)this.act(cmd.action);
    if(!this.active||s.mode!==before||paused||cmd.paused||s.taken||s.mode!=='flying'){
      this.pending=null;
      return neutral22(paused||cmd.paused||!this.active||s.mode!==before);
    }
    // A lever event shorter than 20 ms can arrive between physics ticks.
    // Retain it only until that vehicle has actually advanced once.
    if(Number.isFinite(cmd.throttle))this.pending={s,elapsed:s.elapsed,value:cmd.throttle};
    else if(this.pending?.s===s&&this.pending.elapsed===s.elapsed)cmd.throttle=this.pending.value;
    else this.pending=null;
    return cmd;
  }
  draw(s,camera,now,extras={}){
    if(!this.active)return;
    this.display();
    const xr=this.ctx.xr,paused=!!extras.paused,lang=extras.lang||locale();
    if(!paused||!this.immersive)this.frame=null;
    else this.frame??=frame22(xr);
    this.paused=paused;
    const enter=!!xr?.button&&!xr.button.disabled&&!xr.busy;
    const signal=[revision(),lang,s.note,s.phase,s.mode,s.pilot,s.taken,s.guard,s.guardLost,s.gearDown,
      s.target.x,s.target.z,s.onSupport,s.launchArmed,this.pad.lock,paused,extras.practice,extras.status,extras.tip,extras.confirm,
      extras.canExit,extras.canEVA,extras.canRetry,extras.canLaunch,extras.canContinue,extras.camera,extras.reserve,
      extras.danger,extras.kind,enter].join('|');
    // Poses and pointer targets always refresh. Draw text at 20 Hz in flight
    // and only on changes when motion has stopped.
    if(signal!==this.signal||now<this.lastPaint||!paused&&s.mode==='flying'&&now-this.lastPaint>=50){
      this.signal=signal;this.lastPaint=now;this.version++;
      const controller=this.immersive||this.desk?.node.hasAttribute('data-touch');
      this.reading=describe22(s);
      this.field=field22(s,this.reading,{...extras,lang,controller,lock:this.immersive?this.pad.lock:''});
      if(!this.immersive)this.desk?.draw(s,this.field,paused,enter,lang);
    }
    if(this.immersive)this.glass?.draw(xr,this.field,paused,this.frame,this.version);
  }
  close(){
    this.active=false;this.reset();
    this.glass?.dispose();this.desk?.dispose();
    this.group.visible=false;
    this.glass=this.desk=this.field=this.immersive=null;
  }
}
