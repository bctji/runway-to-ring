// The hands belong to exactly one instrument. A new grip, controller or
// menu requires a fully released sample before it can produce an action.
import {PANEL,surfaceHit,pointing,pressEdges} from './xr-seat.js';
import {frame21} from './moon-ui21-xr.js';
export const tabs24=['homeTab','radioTab','observerTab','settingsTab'];
export function tileHome24(i){
 if(i===0)return {x:1092,y:38,w:300,h:89};
 if(i<=4)return {x:40+(i-1)*344,y:178,w:330,h:86};
 const j=i-5;
 return {x:40+462*(j%3),y:307+138*Math.floor(j/3),w:441,h:122}
}
export function pointHome24(h,f,fields){
 if(!h?.ray||!f)return null;
 const {cos:c,sin:s,pos:p}=f,l=(x,y,z)=>[x*c+z*s,y,z*c-x*s];
 const v=l(...h.ray.pos.map((n,i)=>n-p[i]));
 const hit=surfaceHit(v,l(...pointing(h.ray.quat)),PANEL);if(!hit)return null;
 for(const [i,b] of fields.entries()){
   const t=tileHome24(i);
   if(hit.x>=t.x&&hit.x<=t.x+t.w&&hit.y>=t.y&&hit.y<=t.y+t.h)return {...hit,id:b.disabled?null:b.id};
 }
 return {...hit,id:null}
}
const clamp=t=>Math.max(-1,Math.min(1,t));
const axis=t=>Math.abs(t)>.145?clamp((Math.abs(t)-.145)/.855)*Math.sign(t):0;
const validPose=v=>v&&v.pos?.length===3&&v.quat?.length===4&&[...v.pos,...v.quat].every(Number.isFinite)&&!v.emulatedPosition;
const active=h=>validPose(h)&&validPose(h.ray)&&h.axes?.length===2&&h.axes.every(x=>Number.isFinite(x)&&Math.abs(x)<1.1)&&
  h.source?.gamepad?.connected!==false&&[0,1,3,4,5].every(i=>h.source?.gamepad?.buttons?.[i]);
const neutral=h=>!h.rawSqueeze&&!h.squeeze&&!h.primary&&!h.thumb&&!h.trigger&&!h.secondary&&Math.hypot(...h.axes)<.15;
const sample=h=>({source:h.source,trigger:h.trigger,primary:h.primary,thumb:h.thumb,secondary:h.secondary});
const moves={ArrowLeft:'left',ArrowRight:'right',ArrowDown:'down',ArrowUp:'up',Enter:'ok',Space:'ok'};
export class HomeControls24{
 constructor(host,el){
  this.host=host;this.abort=new AbortController();this.reset();
  const bind=(node,id,fn,opt={})=>node.addEventListener(id,fn,{...opt,signal:this.abort.signal});
  for(const key of ['keydown','keyup'])bind(window,key,e=>this.key(e),{capture:true});
  const screen=host.ctx.renderer.domElement;
  bind(screen,'pointerdown',e=>{
   if(host.paused||host.ctx.xr?.active||e.button||this.drag!=null)return;
   if(host.hidden&&e.pointerType==='touch'){e.stopImmediatePropagation();host.act('hide');return}
   e.preventDefault();e.stopImmediatePropagation();this.drag=e.pointerId;this.pose=[e.clientX,e.clientY];
   screen.setPointerCapture(e.pointerId)
  },{capture:true});
  bind(screen,'pointermove',e=>{
    if(this.drag!==e.pointerId)return;
    this.snap+=(e.clientX-this.pose[0])*.004;this.tilt-=(e.clientY-this.pose[1])*.004;
    this.pose=[e.clientX,e.clientY];e.stopImmediatePropagation()
  },{capture:true});
  for(const name of ['pointercancel','pointerup','lostpointercapture'])bind(screen,name,e=>{
    if(this.drag===e.pointerId)this.drag=null
  });
  bind(el,'pointerdown',e=>{
    e.stopPropagation();const key=e.target.closest('[data-press]')?.dataset.press;
    if(!key)return;
    e.target.setPointerCapture(e.pointerId);this.pointer.set(e.pointerId,key);this.keys.add(key);e.preventDefault()
  });
  for(const name of ['pointercancel','pointerup','lostpointercapture'])bind(el,name,e=>{
    const code=this.pointer.get(e.pointerId);if(!code)return;
    this.keys.delete(code);this.pointer.delete(e.pointerId)
  });
  bind(el,'click',e=>{
   e.stopPropagation();const b=e.target.closest('[data-home24]');
   if(b&&!b.disabled&&host.active&&!host.ctx.xr?.active){b.blur();host.act(b.dataset.home24)}
  });
  bind(window,'blur',()=>{if(!host.ctx.xr?.active)host.interrupt()});
  bind(document,'visibilitychange',()=>{if(document.hidden)host.interrupt()});
  bind(window,'pagehide',()=>host.interrupt())
 }
 reset(){
  this.keys=new Set();this.pointer=new Map();this.snap=this.tilt=0;this.drag=null;
  this.L=this.R=null;this.require=true;this.armed=false;this.last=null;this.frame=null;this.lock='';
 }
 key(e){
  const host=this.host,a=host.area;
  if(e.target?.dataset?.edit28)return;
  if(!host.active||host.ctx.xr?.active||e.altKey||e.ctrlKey||e.metaKey||e.key==='Tab')return;
  if(['Enter',' '].includes(e.key)&&e.target.closest?.('button'))return;
  const k=e.code;
  e.stopImmediatePropagation();e.preventDefault();
  if(e.type==='keyup'){
    this.keys.delete(k);
    if(!e.shiftKey&&k.startsWith('Shift')){this.keys.delete('ShiftLeft');this.keys.delete('ShiftRight')}
    return
  }
  if(e.repeat)return;
  if(k==='KeyT'&&a.pc&&!host.paused)return host.act('p30-timeline');
  if(!a.pc&&!a.rc&&host.album){
    if(k==='KeyG')return host.act(host.album.on?'resume':'a28-open');
    if(!host.paused&&k==='KeyC')return host.act(e.shiftKey?'a28-shutterDelay':'a28-take');
    if(!host.paused&&host.album.showing&&k==='KeyL')return host.act('a28-track');
    if(!host.paused&&host.album.showing&&k==='Space')return host.act('a28-pause')
  }
  if(k==='KeyB'||k==='Escape'&&(!a.pc||host.paused))return host.act(host.paused?'resume':'menu');
  if(host.paused)return;
  if(a.pc){
   if(k==='Escape')return host.act('back');
   if(moves[k]&&(!(k.startsWith('Arrow'))||a.s.desktop.flight.mode!=='fly'))return host.act(moves[k])
  }else{
       const ferry=host.ctx.ferry27;
    if(ferry?.active&&!a.rc){
     const trip={KeyV:'camera27',KeyL:'follow27',KeyZ:'scope27',KeyF:'dispatch27',Period:'rate27',Comma:'normal27'}[k];
     if(trip)return host.act(trip)
    }
    const cmd={KeyE:'use',Enter:'use',KeyH:'hide',KeyP:'show',KeyI:'demo',KeyM:a.rc?'release':'rc',
    KeyL:'land',Space:a.rc?'cut':''}[k];
   if(cmd)return host.act(cmd)
  }
  this.keys.add(k)
 }
 crossing(xr,keys){
   if(xr?.active){
     if(!active(xr.left)||!active(xr.right))return;
     this.L=sample(xr.left);this.R=sample(xr.right);
     this.require=false;this.lock='';this.armed=Math.abs(xr.right.axes[0])<.3;
   }else for(const code of keys)this.keys.add(code)
 }
 read(now,fields){
  const host=this.host,a=host.area,xr=host.ctx.xr;
  if(!xr?.active){
    const held=(x,y)=>Number(this.keys.has(x))-Number(this.keys.has(y));
    const x=held('KeyD','KeyA'),y=held('KeyW','KeyS'),dx=held('ArrowRight','ArrowLeft'),dy=held('ArrowUp','ArrowDown');
    const cmd={forward:y,right:x,run:!!(this.keys.has('ShiftLeft')||this.keys.has('ShiftRight')),
      turn:dx,look:dy,snap:this.snap,tilt:this.tilt,bank:x||dx,pitch:-y||-dy,power:held('KeyR','KeyF')};
    this.snap=this.tilt=0;
    if(a.rc||a.pc)cmd.turn=cmd.look=0;
    return cmd
  }
  const {left:l,right:r}=xr;
  if(!active(l)||!active(r)||!xr.origin||!xr.pose||xr.exiting||xr.pose.emulatedPosition||
    xr.session?.visibilityState!=='visible'||this.last!=null&&(now-this.last>500||now<this.last||xr.readCount===this.count)||
    this.L&&(l.source!==this.L.source||r.source!==this.R.source)){
    host.interrupt();this.lock='focus';return {paused:true}
  }
  const L=pressEdges(this.L,l),R=pressEdges(this.R,r);
  this.L=sample(l);this.R=sample(r);this.last=now;this.count=xr.readCount;
  if(this.require){
    if(!neutral(l)||!neutral(r)){this.lock='focus';return {paused:true}}
    this.require=false;this.lock='';this.armed=true;return {paused:host.paused}
  }
  const choose=id=>{if(id){this.require=true;host.act(id)}return {paused:true}};
  const x=axis(r.axes[0]),y=axis(r.axes[1]),u=axis(l.axes[0]),v=axis(l.axes[1]);
  if(L.secondary)return choose('center');
  if(host.ctx.mem29?.viewer?.controls30){
    this.frame??=frame21(xr);
    if(R.secondary||L.primary)return choose('p30-close');
    if(R.trigger||L.trigger)return choose(pointHome24(R.trigger?r:l,this.frame,fields)?.id);
    return {paused:true}
  }
  if(host.ctx.mem29?.viewer){
    if(L.primary&&host.ctx.mem29.viewer.scene.valid30)return choose('p30-transport');
    if(R.secondary)return choose('m29-leave');
    if(R.primary)return choose('m29-toggle');
    if(R.trigger)return choose('m29-play');
    if(L.primary)return choose('hide');
    if(L.thumb)return choose('m29-restart');
    if(R.thumb)return choose('m29-stay');
    if(L.trigger)host.ctx.mem29.hold(true);
    if(!l.trigger)host.ctx.mem29.hold(false);
    if(host.paused)return {paused:true}
  }
  if(host.paused){
    this.frame??=frame21(xr);
    if(x||y||u||v||l.rawSqueeze||r.rawSqueeze){this.lock='focus';this.require=true;return {paused:true}}
    if(R.secondary)return choose('resume');
    if(R.trigger||L.trigger)return choose(pointHome24(R.trigger?r:l,this.frame,fields)?.id);
    return {paused:true}
  }
  this.frame=null;
  if(a.pc&&!host.ctx.mem29?.viewer){
    if(R.secondary)return choose('back');
    if(L.primary)return choose('menu');
    if(L.thumb)return choose('p30-timeline');
    if(L.trigger&&a.s.desktop.app==='album')return choose('m29-pc');
    if(R.primary||R.trigger)return choose('ok');
    if(a.s.desktop.flight.mode!=='fly'){
      if(Math.max(Math.abs(x),Math.abs(y))>.58)return choose(Math.abs(x)>Math.abs(y)?x>0?'right':'left':y>0?'down':'up');
      return {}
    }
    return {bank:x,pitch:y,power:-v}
  }
    if(R.secondary)return choose('menu');
  if(!host.ctx.mem29?.viewer&&!a.rc&&host.album&&L.trigger)return choose('a28-take');
  if(!host.ctx.mem29?.viewer&&!a.rc&&host.ctx.ferry27?.active){
    if(R.thumb)return choose('camera27');
    if(L.thumb)return choose('rate27')
  }
  if(L.primary)return choose('hide');
  if(a.rc){
    if(R.primary)return choose('auto');
    if(R.trigger)return choose('cut');
    if(L.trigger)return choose('release');
    return {bank:x,pitch:y,power:-v}
  }
  if(R.primary||R.trigger)return choose('use');
  const cmd={forward:-v,right:u,run:l.rawSqueeze,turn:host.smooth?x:0};
   if(host.through26&&xr.preferences14?.basis!=='body'&&xr.foot?.basis!=='body'){
     const yaw=host.observer().heading-a.view.yaw;
     cmd.forward=-v*Math.cos(yaw)-u*Math.sin(yaw);cmd.right=-v*Math.sin(yaw)+u*Math.cos(yaw)
   }
  if(Math.abs(x)<.24)this.armed=true;
  else if(!host.smooth&&this.armed&&Math.abs(x)>.6){this.armed=false;cmd.snap=Math.sign(x)*Math.PI/6}
  return cmd
 }
 dispose(){this.abort.abort();this.reset()}
}
