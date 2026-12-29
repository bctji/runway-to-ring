// First Footprints. Presentation and input only. No write path to a mission,
// site, replay, flight controller, storage or resource ledger. MIT.
import * as THREE from 'three';
import {context21,nav21,sites21} from './moon21.js';
import {field21} from './moon-ui21-fields.js';
import {MoonPad21,neutral21} from './moon-ui21-controls.js';
import {MoonDesk21} from './moon-ui21-desktop.js';
import {MoonGlass21,frame21,hit21} from './moon-ui21-xr.js';
import {locale,revision} from './i18n/registry.js';

export class MoonUI21 {
  constructor(ctx,dispatch){
    this.ctx=ctx;
    this.dispatch=dispatch;
    this.group=new THREE.Group();
    this.group.name='Surface · hands and instruments';
    this.pad=new MoonPad21();
  }
  open(s){
    if(this.active)this.close();
    this.active=true;
    this.paused=false;
    this.page=undefined;
    this.mode=s.mode;
    this.group.visible=false;
    this.reset();
    this.display();
  }
  display(){
    const immersive=!!this.ctx.xr?.active;
    if(this.immersive===immersive)return;
    this.immersive=immersive;
    this.group.visible=immersive;
    this.reset();
    if(this.desk)this.desk.node.hidden=immersive;
    if(immersive){
      if(globalThis.document?.createElement)this.glass??=new MoonGlass21(this.group);
    }else if(globalThis.window?.addEventListener&&globalThis.document?.body?.append){
      this.desk??=new MoonDesk21(id=>{if(!this.ctx.xr?.active&&this.active)this.act(id);});
    }
  }
  reset(){
    this.pad.reset();
    this.desk?.reset();
    this.frame=null;
    this.hintUntil=0;
    this.lastPaint=-Infinity;
    this.signal='';
  }
  act(id,now){
    if(!this.active||!id||this.field?.buttons[id]?.disabled)return;
    const h=this.field?.hab;
    if(id==='resume'&&h?.panel)id='hab-close';
    if(id==='use'&&h?.intent)id='hab-'+h.intent;
    if(id.startsWith('hab-')){
      const key=id.slice(4),button=h&&Object.hasOwn(h.buttons,key)&&h.buttons[key];
      if(!button||button.disabled||key==='open'&&h.panel||!h.panel&&key!=='open'&&key!==h.intent)return;
      // A press that changes the set of targets cannot select the next page.
      this.pad.neutral=true;
      this.desk?.reset();
    }
    if(id==='comfort'){
      this.pad.smooth=!this.pad.smooth;
      this.hintUntil=now+2200;
    }else{
      if(id==='center'||id==='menu')this.frame=null;
      this.dispatch(id);
    }
    this.lastPaint=-Infinity;
  }
  read(s,dt,now,paused=this.paused){
    if(!this.active||s.mode==='boarded')return neutral21();
    this.display();
    if(!this.immersive)return this.desk?.read(s,dt,paused)??neutral21(paused);
    const before=s.mode;
    const command=this.pad.read(this.ctx.xr,s,paused,now,h=>hit21(h,this.frame,this.field?.hab));
    if(command.action)this.act(command.action,now);
    if(!this.active||before!==s.mode)return neutral21();
    return command;
  }
  draw(s,camera,now,extras={}){
    if(!this.active)return;
    this.display();
    const xr=this.ctx.xr,paused=!!extras.paused;
    if(this.paused!==paused){
      this.desk?.reset();
      this.pad.neutral=true;
      this.paused=paused;
    }
    if(!this.immersive||!paused)this.frame=null;
    else this.frame??=frame21(xr);
    const lang=extras.lang||locale(),h=extras.hab;
    const page=h?(extras.panel23?'housing':h.where):'';
    if(this.page!==undefined&&this.page!==page){
      this.pad.neutral=true;
      this.desk?.reset();
    }
    this.page=page;
    const signal=[revision(),lang,paused,s.note,s.mode,s.builds.length,s.samples,s.inspected,!!s.rover,
      extras.canReplay,extras.replaying,extras.saved,extras.saveError,extras.practice,extras.tip,
      this.pad.lock,this.pad.smooth,page,h?.note,h?.safe,h?.work,h?.cycle,h?.cargo?.stage,
      extras.status23,extras.confirm23,extras.action23,extras.command23,
      extras.nearDoor,extras.nearCargo,extras.targetName23,extras.expansionOK,extras.dispatchOK,
      extras.landedClear,extras.canShift23,extras.shift23?.remaining,
      extras.shift23?.batteryWhDelta,extras.shift23?.oxygenKgDelta].join('|');
    // Keep poses, laser targets and hover fresh at headset rate. Telemetry
    // uses bounded display cadence and invalidates on any mode or alert.
    if(signal!==this.signal||now<this.lastPaint||now-this.lastPaint>=75){
      this.signal=signal;this.lastPaint=now;
      const look=this.immersive?this.frame?.yaw:this.desk?.lookYaw;
      this.field=field21(s,{...extras,lang},{nav:nav21(s),home:sites21(s.site).ladder,use:context21(s),
        look,smooth:this.pad.smooth,lock:this.immersive&&this.pad.lock});
      if(now<this.hintUntil&&!this.pad.lock)this.field.status=this.field.turn;
      if(!this.immersive)this.desk?.draw(this.field,paused,!!xr?.button&&!xr.button.disabled&&!xr.busy,lang);
    }
    if(this.immersive)this.glass?.draw(xr,this.field,paused,this.frame);
  }
  close(){
    this.active=false;
    this.reset();
    this.glass?.dispose();
    this.desk?.dispose();
    this.group.visible=false;
    this.glass=this.desk=this.field=this.immersive=null;
  }
}
