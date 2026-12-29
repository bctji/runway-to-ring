// One advisory instrument for a keyboard, touch or both eyes. The game
// host owns the pause, scene, controller sampling and all consequential checks.
import {Group} from 'three';
import {locale,revision} from './i18n/registry.js';
import {intent25} from './advice25.js';
import {fields25,sections25} from './advice25-ui-fields.js';
import {Pointer25,targets25} from './advice25-ui-controls.js';
import {Desk25} from './advice25-ui-desktop.js';
import {Glass25} from './advice25-ui-xr.js';

const topics=new Set(sections25.flat());
const host=new Set(['close','center','enter','leave','language','service']);
export class AdviceUI25{
 constructor(ctx,dispatch){
   this.ctx=ctx;this.dispatch=dispatch;
   this.group=new Group();this.group.name='Zero-One · Copilot';this.group.visible=false;
   this.pointer=new Pointer25();this.down=new Set();
   this.active=false;this.immersive=false;this.reset();
 }
 reset(){
   this.goal='brief';this.index=0;this.previous=null;this.typed=this.full=false;
   this.field=this.snapshot=this.branch=this.signature=null;this.targets=[];this.extras={};
   this.pointer.reset();this.desk?.clear();
 }
 open(id='brief'){
   if(this.disposed)return false;
   this.reset();this.active=true;this.goal=topics.has(id)?id:'unknown';
   this.display();return true;
 }
 display(){
   const xr=!!this.ctx?.xr?.active;
   if(this.immersive!==xr){
     this.immersive=xr;this.pointer.reset();this.targets=[];this.signature=null;
     this.desk?.hide();
   }
   this.group.visible=xr&&this.active;
   if(!globalThis.document?.createElement)return;
   if(xr)this.glass??=new Glass25(this.group);
   else if(globalThis.document?.body?.append){
     this.desk??=new Desk25(this);
   }
 }
 close(){
   this.active=false;this.group.visible=false;this.desk?.hide();this.reset();
 }
 fence(e){
   if(!e||!['keydown','keyup'].includes(e.type))return false;
   const key=e.code||e.key,up=e.type==='keyup',pending=this.down.has(key);
   if(up)this.down.delete(key);
   else if(!e.repeat)this.down.delete(key);
   if(!this.active&&!(pending&&(up||e.repeat)))return false;
   e.stopImmediatePropagation();
   if(!this.active){e.preventDefault();return true}
   if(up)return true;
   this.down.add(key);
   // Keep the browser's editing, composition, Tab and button defaults.
   if(e.isComposing||e.keyCode===229||e.altKey||e.ctrlKey||e.metaKey)return true;
   if(e.key==='Escape'){
     e.preventDefault();if(!e.repeat)this.dispatch('close');
   }else if(e.key==='Enter'&&this.desk?.query===e.target&&this.desk?.query){
     e.preventDefault();if(!e.repeat)this.desk.submit();
   }
   return true;
 }
 ask(text){
   if(!this.active||this.immersive)return false;
   // Even a literal host command is only a topic here.
   this.select(intent25(text),true);
   return true;
 }
 select(goal,typed=false){
   if(this.goal!==goal)this.previous=topics.has(this.goal)?this.goal:null;
   this.goal=goal;this.typed=typed;this.index=0;this.full=false;
   this.repaint();
 }
 choose(id){
   if(!this.active||!this.field||!Object.hasOwn(this.field.buttons,id))return false;
   const b=this.field.buttons[id];
   if(b.disabled)return false;
   if(b.kind==='host'){
     if(!host.has(id))return false;
     if(id==='center')this.pointer.center();
     this.dispatch(id);
     return true;
   }
   if(id==='back'&&this.previous)this.select(this.previous);
   else if(b.kind==='tab')this.select(sections25[Number(id.slice(4))][0]);
   else if(b.kind==='topic'||b.kind==='related')this.select(id.split('-')[1]);
   else{
     if(id==='toggle')this.full=!this.full;
     else if(id==='previous'||id==='next')this.index+=id==='next'?1:-1;
     else return false;
     this.repaint();
   }
   return true;
 }
 read(xr,now){
   if(!this.active||!xr?.active||this.ctx?.xr!==xr){
     this.pointer.reset();return null;
   }
   this.display();
   const id=this.pointer.read(xr,now,this.targets);
   return id&&this.choose(id)?id:null;
 }
 repaint(){
   if(this.active&&this.field)this.draw(this.snapshot,this.now,this.extras);
 }
 draw(snapshot,now,extras={}){
   if(!this.active)return null;
   this.display();
   const branch=[snapshot?.mode,snapshot?.clock,snapshot?.practice,extras?.branch].join('/');
   if(this.branch!==null&&(this.branch!==branch||snapshot?.t<this.snapshot?.t))this.reset();
   this.branch=branch;this.snapshot=snapshot;this.now=now;this.extras=extras??{};
   let view=fields25(this,snapshot,this.extras,locale());
   if(this.field&&view.card.code!==this.field.card.code&&(this.index||this.full)){
     this.index=0;this.full=false;
     view=fields25(this,snapshot,this.extras,locale());
   }
   this.field=view;this.index=view.index;
   const signature=JSON.stringify([revision(),view.lang,view.card,view.index,view.full,view.feedback,view.rows,
    view.buttons.back?.label,view.buttons.service?.disabled,view.buttons.enter?.disabled,view.reason]);
   if(signature!==this.signature){
     this.signature=signature;
     this.targets=this.immersive?targets25(view):[];
     if(!this.immersive)this.desk?.draw(view);
   }
   if(this.immersive)this.glass?.draw(this.ctx.xr,view,this.pointer,this.targets,signature);
   else this.desk?.show();
   return view;
 }
 dispose(){
   if(this.disposed)return;
   this.close();this.disposed=true;this.down.clear();
   this.desk?.dispose();this.glass?.dispose();this.group.removeFromParent();
   this.glass=this.desk=null;
 }
}
