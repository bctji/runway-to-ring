// Coordinates in the game's existing seat space. The sheet stays where
// it was opened until the pilot asks to re-center. Test and paint one grid.
import {PANEL,pointing,surfaceHit} from './xr-seat.js';
import {tracked} from './xr-pilot08.js';
import {frame21} from './moon-ui21-xr.js';

const box=(x,y,w,h)=>({x,y,w,h});
export function targets25(f){
 const rows=[];
 const add=(id,b)=>{if(f.buttons[id])rows.push({...b,...f.buttons[id]})};
 add('language',box(601,23,210,77));add('center',box(823,23,185,77));
 add('leave',box(1020,23,180,77));add('close',box(1212,23,196,77));
 f.tabs.forEach(({id},i)=>add(id,box(32+i*277,123,268,83)));
 f.topics.forEach(({id},i)=>add(id,box(32,269+i*104,355,92)));
 add('back',box(32,835,355,90));
 add('previous',box(848,549,136,74));add('next',box(995,549,131,74));
 add('toggle',box(1137,549,271,74));
 add('service',box(433,710,348,78));
 f.links.forEach(({id},i)=>add(id,box(428+i*330,838,320,87)));
 return rows;
}
const hitbox=(t,x,y)=>x>=t.x&&y>=t.y&&x<t.x+t.w&&y<t.y+t.h;
const pose=h=>!!h&&!h.emulatedPosition&&h.pos?.length===3&&h.quat?.length===4&&
  h.pos.every(Number.isFinite)&&h.quat.every(Number.isFinite)&&Math.abs(Math.hypot(...h.quat)-1)<.02;
export function point25(hand,frame,targets){
 if(!pose(hand?.ray)||!frame)return null;
 const {cos:c,sin:s,pos:p}=frame;
 const local=(x,y,z)=>[x*c+z*s,y,z*c-x*s];
 const o=local(...hand.ray.pos.map((x,i)=>x-p[i])),v=local(...pointing(hand.ray.quat));
 const h=surfaceHit(o,v,PANEL);if(!h)return null;
 const target=targets.find(t=>hitbox(t,h.x,h.y));
 return {...h,id:target&&!target.disabled?target.id:null};
}
const buttons=[0,1,3,4,5];
function usable(h,side){
 const g=h?.source?.gamepad;
 return !!g&&g.connected!==false&&(!h.source.handedness||h.source.handedness===side)&&
   pose(h)&&pose(h.ray)&&h.axes?.length===2&&h.axes.every(x=>Number.isFinite(x)&&Math.abs(x)<=1.01)&&
   buttons.every(i=>{
     const b=g.buttons?.[i];
     return b&&(b.value==null||Number.isFinite(b.value)&&b.value>=0&&b.value<=1);
   });
}
const raw=(h,i)=>{const b=h.source.gamepad.buttons[i];return b.pressed||b.value>.08};
const moving=h=>Math.hypot(...h.axes)>.145;
const gripping=h=>h.squeeze||h.rawSqueeze||raw(h,1);
const busy=h=>h.trigger||h.secondary||h.thumb||h.primary||buttons.some(i=>raw(h,i));
const view=xr=>!xr?.exiting&&xr?.origin&&tracked(xr.pose?.transform)&&!xr.pose.emulatedPosition&&
  [xr.origin.x,xr.origin.y,xr.origin.z,xr.origin.c,xr.origin.s].every(Number.isFinite)&&
  Math.abs(Math.hypot(xr.origin.c,xr.origin.s)-1)<.02;
export class Pointer25{
 constructor(){this.reset()}
 reset(){
   this.frame=this.origin=this.sources=this.at=this.count=null;
   this.lock='release';this.armed=false;
 }
 center(){this.frame=this.origin=null;this.armed=false}
 anchor(xr){
   if(!view(xr))return;
   if(!this.frame||this.origin!==xr.origin){
     this.origin=xr.origin;this.frame=frame21(xr);this.armed=false;
   }
 }
 read(xr,now,targets){
   const l=xr?.left,r=xr?.right;
   const invalid=!view(xr)||xr.ctx?.state?.held||xr.ctx?.state?.whole===false||
     (xr.session?.visibilityState&&xr.session.visibilityState!=='visible')||
     !usable(l,'left')||!usable(r,'right')||l.source===r.source||
     !Number.isFinite(now)||!Number.isSafeInteger(xr.readCount);
   const stale=this.at!==null&&(now<=this.at||now-this.at>500||xr?.readCount<=this.count);
   const changed=this.sources&&(this.sources[0]!==l?.source||this.sources[1]!==r?.source);
   if(invalid||stale||changed){
     this.reset();this.lock='tracking';return null;
   }
   this.anchor(xr);
   this.at=now;this.count=xr.readCount;this.sources=[l.source,r.source];
   if(!targets?.length){this.armed=false;this.lock='release';return null}
   const block=gripping(l)||gripping(r)?'grips':moving(l)||moving(r)?'sticks':'';
   if(block){this.lock=block;this.armed=false;return null}
   // Every action consumes the entire chord. A fresh, released sample from
   // the same two sources must follow before a second command can register.
   if(!busy(l)&&!busy(r)){this.lock='';this.armed=true;return null}
   // A physical trigger crosses the analog dead zone before XRFlight
   // reports its press. Keep an armed edge through this pre-travel.
   if(this.armed&&!l.trigger&&!r.trigger&&!l.secondary&&!r.secondary&&
      !l.primary&&!r.primary&&!l.thumb&&!r.thumb&&
      ![l,r].some(h=>[3,4,5].some(i=>raw(h,i))))return null;
   this.lock='release';
   const armed=this.armed;this.armed=false;
   if(!armed||l.primary||r.primary||l.thumb||r.thumb||raw(l,3)||raw(l,4)||raw(r,3)||raw(r,4))return null;
   if([l.secondary,r.secondary,l.trigger,r.trigger].filter(Boolean).length!==1)return null;
   if((!l.trigger&&raw(l,0))||(!r.trigger&&raw(r,0))||(!l.secondary&&raw(l,5))||(!r.secondary&&raw(r,5)))return null;
   if(l.secondary)return 'center';
   if(r.secondary)return 'close';
   return point25(l.trigger?l:r,this.frame,targets)?.id??null;
 }
}
