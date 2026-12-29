// R-25. Service panel, visor and local controls. The host owns the pilot,
// paid intervals, work and interlocks. No flight or mission command is issued.
import {Group} from 'three';
import {locale,revision} from './i18n/registry.js';
import {serviceFields25,cases25,tools25} from './service25-ui-fields.js';
import {ServicePad25,ServiceKeys25,idle25,serviceTargets25} from './service25-ui-controls.js';
import {ServiceDesk25} from './service25-ui-desktop.js';
import {ServiceGlass25} from './service25-ui-xr.js';
export {tile25} from './service25-ui-controls.js';

const live=new Set(['menu','aim','scan','lamp','cancel','camera','center']);
export class ServiceUI25 {
  constructor(ctx,dispatch){
    this.ctx=ctx;this.dispatch=dispatch;
    this.group=new Group();this.group.name='R-25 · Starboard inspection';this.group.visible=false;
    this.keys=new ServiceKeys25();this.pad=new ServicePad25();
    this.active=false;this.reset();
  }
  open(){
    if(this.active)this.close();
    this.active=true;this.reset();this.display();
  }
  reset(){
    this.pad.reset();this.keys.reset();this.desk?.clear();
    this.field=null;this.targets=[];this.signature=null;
    this.scope=this.branch=this.tick=this.last=null;
    this.interrupted=false;
  }
  display(){
    const xr=!!this.ctx.xr?.active;
    if(xr!==this.immersive){
      this.immersive=xr;this.reset();this.desk?.hide();
    }
    this.group.visible=xr;
    if(!globalThis.document?.createElement)return;
    if(xr)this.glass??=new ServiceGlass25(this.group);
    else if(globalThis.window?.addEventListener&&globalThis.document.body?.append)this.desk??=new ServiceDesk25(this);
  }
  fence(e){return this.keys.fence(e,this);}
  interrupt(){
    if(!this.active||this.interrupted)return;
    this.reset();this.interrupted=true;this.dispatch('interrupt');
  }
  choose(id){
    const f=this.field;
    if(!this.active||!f||!Object.hasOwn(f.buttons,id)||f.buttons[id].disabled)return false;
    if(!f.paused&&!live.has(id)||f.paused&&id==='menu')return false;
    if(id==='center'||id==='menu'||id==='resume'||id==='exit'||id==='leave'||id==='enter'){
      this.pad.reset();this.keys.reset();this.desk?.clear();
    }
    this.dispatch(id);
    return true;
  }
  read(now,dt,paused){
    if(!this.active)return idle25();
    this.display();
    if(!Number.isFinite(now)||!Number.isFinite(dt)||dt<0||dt>.5||
      this.last!==null&&(now<this.last||now-this.last>500)){
      if(!paused)this.interrupt();else this.reset();
      return idle25();
    }
    this.last=now;
    if(this.field&&this.field.paused!==paused){
      this.pad.reset();this.keys.reset();this.desk?.clear();return idle25();
    }
    if(!this.immersive)return this.field?this.keys.read(paused):idle25();
    const c=this.pad.read(this.ctx.xr,now,paused,this.targets,this.field?.actor||0);
    if(c.action==='interrupt'){this.interrupt();return idle25();}
    if(!this.field)return idle25();
    if(c.action){
      this.choose(c.action);
      delete c.action;
    }
    return this.active?c:idle25();
  }
  draw(snapshot,now){
    if(!this.active)return null;
    this.display();
    const f=serviceFields25(snapshot,this.immersive,snapshot.lang||locale());
    const tick=snapshot.hull?.tick??snapshot.hull?.[1];
    const scope=[f.paused,f.enabled,f.actor,f.external].join('.');
    const switched=this.branch!==null&&(this.branch!==snapshot.branch||Number.isFinite(tick)&&tick<this.tick);
    if(switched||this.scope!==null&&this.scope!==scope){
      this.pad.reset();this.keys.reset();this.desk?.clear();
    }
    this.scope=scope;this.branch=snapshot.branch;this.tick=tick;
    this.interrupted=false;
    this.field=f;
    this.targets=serviceTargets25(f);
    // Only the public, displayed values participate in texture invalidation.
    // Never hash a raw host snapshot, operation payload, or hidden scenario.
    const sig=JSON.stringify([revision(),f.lang,scope,f.notice,f.message,f.local,f.help,f.rig,
      f.paused?f.cards:[f.loop,f.tile.label,f.tile.old,f.lead.label,f.lead.old],f.task,f.progress,f.direction,f.geometries,f.aligned,f.sight,
      [...(f.enabled?tools25:cases25),'resume','exit','enter','leave','language','center'].map(k=>f.buttons[k])]);
    if(this.immersive)this.glass?.draw(this.ctx.xr,f,this.pad,this.targets,sig);
    else if(this.signature!==sig)this.desk?.draw(f);
    this.signature=sig;
    return f;
  }
  close(){
    this.active=false;this.group.visible=false;
    this.reset();this.desk?.dispose();this.glass?.dispose();
    this.desk=this.glass=null;this.immersive=undefined;
  }
  dispose(){this.close();this.group.removeFromParent();this.keys.down.clear();}
}
