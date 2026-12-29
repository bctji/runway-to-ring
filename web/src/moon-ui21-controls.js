// One sample, one owner. Dispatches are discrete edges, never controller levels.
// The surface host alone owns motion, suit resources and the parked aircraft. MIT.
import {tracked} from './xr-pilot08.js';
import {pressEdges} from './xr-seat.js';

const finite=Number.isFinite;
const pose=h=>h?.pos?.length===3&&h.quat?.length===4&&h.pos.every(finite)&&h.quat.every(finite)&&
  Math.abs(Math.hypot(...h.quat)-1)<.02&&!h.emulatedPosition;
function valid(h){
  const p=h?.source?.gamepad;
  return !!p&&p.connected!==false&&pose(h)&&pose(h.ray)&&h.axes?.length===2&&
    h.axes.every(x=>finite(x)&&Math.abs(x)<=1.01)&&
    [0,1,3,4,5].every(i=>p.buttons?.[i]&&
      (p.buttons[i].value===undefined||finite(p.buttons[i].value)));
}
const pull=(h,i)=>{
  // The camera owns the entire index stroke. The analog gamepad can
  // still report pressure after its digital trigger edge was consumed.
  if(i===0&&h.photo29)return 0;
  const b=h.source.gamepad.buttons[i];
  return Math.max(0,Math.min(1,b.value||((i?h.rawSqueeze||h.squeeze:h.trigger)||b.pressed?1:0)));
};
const axis=(v,d=.16)=>Math.sign(v)*Math.min(1,Math.max(0,(Math.abs(v)-d)/(1-d)));
const still=h=>Math.hypot(...h.axes)<=.14;
const free=h=>!h.rawSqueeze&&!h.squeeze&&pull(h,1)<=.08;
const open=h=>!h.photo29&&!h.trigger&&pull(h,0)<=.08&&!h.thumb&&!h.primary&&!h.secondary;
const buttons=h=>({primary:h.primary,secondary:h.secondary,trigger:h.trigger,thumb:h.thumb,source:h.source});
export function neutral21(paused=true){
  return {forward:0,right:0,vertical:0,turn:0,fast:false,brake:false,jump:false,
    pitch:0,snap:0,lookYaw:0,paused};
}
export function radial21(x,y){
  const r=Math.hypot(x,y),gain=r>.16?axis(r)/r:0;
  return {forward:-y*gain||0,right:x*gain||0};
}

export class MoonPad21 {
  constructor(){this.smooth=false;this.reset();}
  reset(){
    this.neutral=true;this.armed=false;
    this.left=this.right=this.at=this.count=null;
    this.lock='';
  }
  read(xr,s,paused,now,hit){
    const {left:l,right:r}=xr;
    const pair=[l,r];
    const lost=!tracked(xr.pose?.transform)||xr.pose?.emulatedPosition||!xr.origin||
      xr.exiting||xr.ctx?.state?.whole===false||xr.ctx?.state?.held||!pair.every(valid)||
      (xr.session?.visibilityState&&xr.session.visibilityState!=='visible');
    const gap=this.at!=null&&(now<this.at||now-this.at>500||
      (finite(xr.readCount)&&this.count===xr.readCount));
    if(lost||gap||this.left&&(this.left.source!==l.source||this.right.source!==r.source)){
      this.reset();
      this.lock='tracking';
      return {...neutral21(),action:paused?'':'menu'};
    }
    this.at=now;this.count=xr.readCount;
    if(s.mode!==this.mode||this.paused!==paused)this.neutral=true;
    this.mode=s.mode;this.paused=paused;
    const L=pressEdges(this.left,l),R=pressEdges(this.right,r);
    this.left=buttons(l);this.right=buttons(r);
    const lock=!pair.every(free)?'releaseGrip':!pair.every(still)?'centerStick':'';
    this.lock=this.neutral||paused?lock||(!pair.every(open)?'releaseAll':''):'';
    if(this.neutral){
      if(!this.lock){this.neutral=false;this.armed=true;}
      return neutral21(paused||this.neutral);
    }
    // B may always pause. A menu click cannot come across as a jump or
    // use on resuming, even when holding the other index trigger.
    const choose=action=>{
      this.neutral=true;
      return {...neutral21(),action};
    };
    if(!paused&&R.secondary)return choose('menu');
    if(L.secondary)return choose('center');
    if(paused&&lock)return choose('');
    if(R.secondary)return choose('resume');
    if(L.primary)return choose('comfort');
    if(paused){
      if(R.trigger||L.trigger)return choose(hit(R.trigger?r:l)?.id||'');
      return neutral21();
    }
    const cmd=Object.assign(neutral21(false),radial21(...l.axes));
    if(R.primary||R.trigger)cmd.action='use';
    else if(R.thumb&&s.mode!=='rover')cmd.action='jet';
    else if(L.trigger&&s.mode==='walk')cmd.action='jump';
    cmd.brake=r.squeeze||r.rawSqueeze||pull(r,1)>.35;
    if(s.mode==='rover')return cmd;
    if(s.mode==='jet')cmd.vertical=axis(pull(l,0),.08)-axis(pull(l,1),.08);
    else cmd.fast=!!(l.squeeze||l.rawSqueeze||pull(l,1)>.5);
    const x=r.axes[0];
    if(Math.abs(x)<.3)this.armed=true;
    if(this.smooth)cmd.turn=axis(x)||0;
    else if(this.armed&&Math.abs(x)>=.7){
      cmd.snap=Math.sign(x)*Math.PI/6;
      this.armed=false;
    }
    return cmd;
  }
}
