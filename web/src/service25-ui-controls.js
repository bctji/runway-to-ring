// Service input is isolated from the ship's controller and the copilot.
// Frame counters, sources and trigger releases are all checked before use.
import {point25} from './advice25-ui-controls.js';
import {frame21} from './moon-ui21-xr.js';
import {tracked} from './xr-pilot08.js';
import {cases25,tools25} from './service25-ui-fields.js';
import {Vector3,Quaternion} from 'three';

const header={language:[572,25,210,84],center:[794,25,182,84],leave:[988,25,180,84],
  enter:[988,25,180,84],resume:[1180,25,226,84],exit:[1102,905,304,85]};
export function tile25(id){
  if(Object.hasOwn(header,id)){const [x,y,w,h]=header[id];return {x,y,w,h};}
  const i=tools25.indexOf(id);
  if(i>=0)return {x:34+346*(i%4),y:405+111*Math.floor(i/4),w:334,h:100};
  const j=cases25.indexOf(id);
  if(j===4)return {x:34,y:469,w:1372,h:103};
  if(j>=0)return {x:34+346*j,y:340,w:334,h:112};
  return null;
}
export function serviceTargets25(f){
  if(!f?.paused)return [];
  return ['language','center','leave','resume','exit',...(f.enabled?tools25:cases25)]
    .filter(id=>f.buttons[id]).map(id=>({...tile25(id),...f.buttons[id]}));
}
export const idle25=(paused=true)=>({forward:0,right:0,up:0,turn:0,tilt:0,run:false,brake:false,snap:0,lookPitch:0,paused});
const finite=Number.isFinite;
const clamp=n=>Math.max(-1,Math.min(1,n));
const axis=(n,dead=.15)=>Math.abs(n)>dead?clamp(Math.sign(n)*(Math.abs(n)-dead)/(1-dead)):0;
export function stick25(x,y){
  const r=Math.hypot(x,y),k=r?axis(r)/r:0;
  return {forward:-y*k||0,right:x*k||0};
}
const pose=h=>!!h&&!h.emulatedPosition&&h.pos?.length===3&&h.quat?.length===4&&
  h.pos.every(finite)&&h.quat.every(finite)&&Math.abs(Math.hypot(...h.quat)-1)<.02;
const keys=[0,1,3,4,5];
function valid(h,k){
  const p=h?.source?.gamepad;
  return !!p&&p.connected!==false&&(!h.source.handedness||h.source.handedness===k)&&pose(h)&&pose(h.ray)&&
    h.axes?.length===2&&h.axes.every(x=>finite(x)&&Math.abs(x)<=1.01)&&keys.every(i=>{
      const b=p.buttons?.[i];return b&&(b.value==null||finite(b.value)&&b.value>=0&&b.value<=1);
    });
}
const value=(h,i)=>{
  const b=h.source.gamepad.buttons[i];
  return b.value||Number(!!(b.pressed||i===0&&h.trigger||i===1&&(h.rawSqueeze||h.squeeze)));
};
const free=h=>!(h.rawSqueeze||h.squeeze||h.primary||h.secondary||h.thumb||h.trigger||keys.some(i=>value(h,i)>.08));
const centered=h=>Math.hypot(...h.axes)<.145;
const released=(l,r)=>!centered(l)||!centered(r)?'sticks':free(l)&&free(r)?'':'release';
const named=(l,r)=>[l.secondary,r.secondary,l.primary,r.primary,l.trigger,r.trigger,l.thumb,r.thumb];
export class ServicePad25 {
  constructor(){this.reset();}
  reset(){
    this.last=this.sources=this.count=this.origin=this.frame=null;
    this.neutral=true;this.snapReady=true;this.buttonReady=false;
    this.lock='';this.grip=null;this.previous=[];
  }
  anchor(xr){
    const t=xr.pose?.transform;
    if(!tracked(t)||!xr.origin)return;
    if(!this.frame||this.origin!==xr.origin){this.frame=frame21(xr);this.origin=xr.origin;}
  }
  read(xr,now,paused,targets,actor){
    const {left:l,right:r}=xr,o=xr.origin;
    const bad=xr.exiting||!tracked(xr.pose?.transform)||xr.pose.emulatedPosition||
      !o||![o.x,o.y,o.z,o.c,o.s].every(finite)||Math.abs(Math.hypot(o.c,o.s)-1)>.02||
      xr.ctx?.state?.held||xr.ctx?.state?.whole===false||
      xr.session?.visibilityState&&xr.session.visibilityState!=='visible'||
      !valid(l,'left')||!valid(r,'right')||l.source===r.source||
      !finite(now)||!Number.isSafeInteger(xr.readCount);
    if(bad||this.last!==null&&(now<=this.last||now-this.last>500||xr.readCount<=this.count||
          l.source!==this.sources[0]||r.source!==this.sources[1])){
      this.reset();this.lock='focus';
      return {...idle25(),action:paused?'':'interrupt'};
    }
    this.sources=[l.source,r.source];this.count=xr.readCount;this.last=now;
    if(paused)this.anchor(xr);else this.frame=null;
    const buttons=named(l,r),prior=this.previous;
    this.previous=buttons;
    if(this.neutral||paused){
      this.lock=released(l,r);
      if(!this.lock){
        this.neutral=false;this.buttonReady=true;this.snapReady=true;
        return idle25(paused);
      }
      if(this.neutral)return idle25();
    }
    const choose=action=>{
      this.neutral=true;this.buttonReady=false;this.grip=null;
      return {...idle25(),action};
    };
    if(!paused&&r.secondary&&!prior[1])return choose('menu');
    if(paused){
      if(!centered(l)||!centered(r)||value(l,1)>.08||value(r,1)>.08)return choose('');
      if(!buttons.some(Boolean)){
        // Keep the trigger armed through normal analog pre-travel only.
        if([l,r].some(h=>[3,4,5].some(i=>value(h,i)>.08)))return choose('');
        return idle25();
      }
      if(!this.buttonReady||buttons.filter(Boolean).length!==1||
         (!l.trigger&&value(l,0)>.08)||(!r.trigger&&value(r,0)>.08))return choose('');
      if(r.secondary)return choose('resume');
      if(l.secondary)return choose('center');
      return choose(point25(l.trigger?l:r.trigger?r:null,this.frame,targets)?.id||'');
    }
    this.lock='';
    const cmd=Object.assign(idle25(false),stick25(...l.axes));
    const rightGrip=value(r,1),x=r.axes[0],z=r.axes[1];
    cmd.brake=!!l.thumb;
    if(actor===1)cmd.up=axis(value(l,0),.08)-axis(value(l,1),.08);
    if(actor===2)cmd.run=value(l,1)>.5;
    // A held grip captures a local pose. Aim with the wrist or make a
    // fine adjustment on the right stick. Releasing never causes a snap.
    if(rightGrip>.5||this.grip&&rightGrip>.18){
      this.grip??=new Quaternion().fromArray(r.quat).normalize().invert();
      const d=new Vector3(0,0,-1).applyQuaternion(new Quaternion().fromArray(r.quat).normalize().premultiply(this.grip));
      cmd.turn=.4*clamp(axis(d.x/.44,.11)+axis(x));
      cmd.tilt=.4*clamp(axis(d.y/.44,.11)-axis(z));
      this.snapReady=false;
    }else{
      this.grip=null;
      if(Math.abs(x)<.24)this.snapReady=true;
      else if(this.snapReady&&Math.abs(x)>.68){
        this.snapReady=false;cmd.snap=Math.sign(x)*Math.PI/6;
      }
    }
    const held=buttons.some(Boolean);
    if(!held&&value(r,0)<=.08&&value(l,0)<=.08)this.buttonReady=true;
    if(held&&this.buttonReady){
      this.buttonReady=false;
      if(r.thumb)return choose('cancel');
      if(buttons.filter(Boolean).length===1&&centered(l)&&centered(r)&&
        value(l,1)<=.08&&rightGrip<=.08&&value(l,0)<=.08){
        if(l.secondary)return choose('center');
        if(r.primary)cmd.action='aim';
        else if(l.primary)cmd.action='lamp';
        else if(r.trigger)cmd.action='scan';
      }
    }
    return cmd;
  }
}

const direct={KeyE:'scan',KeyF:'aim',KeyL:'lamp',KeyC:'camera',KeyZ:'cancel'};
export class ServiceKeys25 {
  constructor(){this.down=new Set();this.reset();}
  reset(){
    this.held=new Set();this.pointers=new Map();
    this.yaw=this.pitch=this.touchX=this.touchY=0;
  }
  fence(e,host){
    if(!e||!['keydown','keyup'].includes(e.type))return false;
    const key=e.code||e.key,up=e.type==='keyup',prior=this.down.has(key);
    if(up||!e.repeat)this.down.delete(key);
    if(!host.active&&!(prior&&(up||e.repeat)))return false;
    e.stopImmediatePropagation();
    if(up)this.held.delete(key);
    if(!host.active||host.ctx.xr?.active){e.preventDefault();return true;}
    if(!up)this.down.add(key);
    if(e.altKey||e.ctrlKey||e.metaKey||e.isComposing||e.key==='Tab')return true;
    if(['Enter',' '].includes(e.key)&&e.target?.closest?.('#service25 button')){
      if(e.repeat)e.preventDefault();
      return true;
    }
    e.preventDefault();
    if(up||e.repeat||!host.field)return true;
    if(key==='KeyB'||key==='Escape')host.choose(host.field.paused?'resume':'menu');
    else if(!host.field.paused){
      if(direct[key])host.choose(direct[key]);else this.held.add(key);
    }
    return true;
  }
  read(paused){
    if(paused)return idle25();
    const key=id=>Number(this.held.has(id)||[...this.pointers.values()].some(p=>p.type===id));
    const cmd={...idle25(false),forward:clamp(key('KeyW')-key('KeyS')+this.touchY),
      right:clamp(key('KeyD')-key('KeyA')+this.touchX),up:key('KeyR')-key('KeyQ'),
      turn:key('ArrowRight')-key('ArrowLeft'),tilt:key('ArrowUp')-key('ArrowDown'),
      snap:this.yaw,lookPitch:this.pitch,run:!!(key('ShiftLeft')||key('ShiftRight')),brake:!!key('Space')};
    this.yaw=this.pitch=0;return cmd;
  }
}
