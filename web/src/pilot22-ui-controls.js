// Zero-One. Input samples are commands, never direct writes to a vehicle. MIT.
import {XRHands} from './xr-hands.js';
import {tracked} from './xr-pilot08.js';
import {pressEdges} from './xr-seat.js';

export const neutral22=(paused=true)=>({forward:0,right:0,vertical:0,turn:0,pitch:0,roll:0,brake:false,paused});
export const shortcuts22={KeyV:'camera',KeyM:'manual',KeyH:'assist',KeyC:'crew',
  KeyG:'gear',KeyK:'guard',KeyT:'next',KeyU:'abort',KeyZ:'hover',Home:'home'};
export const key22=Object.fromEntries(Object.entries(shortcuts22).map(([k,id])=>[id,k.replace('Key','')]));
const validPose=h=>h?.pos?.length===3&&h.quat?.length===4&&h.pos.every(Number.isFinite)&&
  h.quat.every(Number.isFinite)&&Math.abs(Math.hypot(...h.quat)-1)<.02&&!h.emulatedPosition;
function live(h){
  const p=h?.source?.gamepad;
  return !!p&&p.connected!==false&&validPose(h)&&validPose(h.ray)&&h.axes?.length===2&&
    h.axes.every(v=>Number.isFinite(v)&&Math.abs(v)<=1.01)&&
    [0,1,3,4,5].every(i=>p.buttons?.[i]&&
      (p.buttons[i].value===undefined||Number.isFinite(p.buttons[i].value)&&p.buttons[i].value>=0&&p.buttons[i].value<=1));
}
const held=(h,i)=>!(i===0&&h.photo29)&&(h.source.gamepad.buttons[i].pressed||h.source.gamepad.buttons[i].value>.08);
const grip=h=>held(h,1)||h.rawSqueeze||h.squeeze;
const moved=h=>Math.hypot(...h.axes)>.14;
const busy=h=>held(h,0)||h.trigger||h.primary||h.thumb||h.secondary;
const record=({source,trigger,primary,secondary,thumb})=>({source,trigger,primary,secondary,thumb});

export class PilotPad22 {
  constructor(){
    this.hands=new XRHands();
    this.reset();
  }
  reset(){
    this.hands.reset();
    this.left=this.right=this.at=this.count=null;
    this.lock='';
    this.gripL=this.gripR=false;
    this.neutral=true;
  }
  read(xr,s,dt,now,paused,hit){
    const {left:l,right:r}=xr,pair=[l,r];
    const lost=!tracked(xr.pose?.transform)||xr.pose.emulatedPosition||!xr.origin||xr.exiting||
      xr.ctx?.state?.whole===false||xr.ctx?.state?.held||!pair.every(live)||
      (xr.session?.visibilityState&&xr.session.visibilityState!=='visible');
    const stale=this.at!=null&&(now<this.at||now-this.at>500||
      Number.isFinite(xr.readCount)&&xr.readCount===this.count);
    if(lost||stale||this.left&&(this.left.source!==l.source||this.right.source!==r.source)){
      this.reset();this.lock='tracking';
      return {...neutral22(),action:paused?'':'menu'};
    }
    if(this.mode!==s.mode||this.paused!==paused||this.taken!==!!s.taken)this.reset();
    this.paused=paused;this.mode=s.mode;this.taken=!!s.taken;
    this.at=now;this.count=xr.readCount;
    const L=pressEdges(this.left,l),R=pressEdges(this.right,r);
    this.left=record(l);this.right=record(r);
    const block=pair.some(grip)?'grips':pair.some(moved)?'sticks':'';
    this.lock=this.neutral||paused?block||(pair.some(busy)?'release':''):'';
    const choose=action=>{this.neutral=true;this.hands.reset();return {...neutral22(),action};};
    if(this.neutral){
      if(!this.lock){
        // Pass the actual centred sample through the grip filter too. A
        // quick correction on the very next frame must be accepted.
        this.hands.update({left:l,right:r,dt,throttle:s.throttleCommand,precision:true});
        this.neutral=false;
      }
      return neutral22(paused||this.neutral);
    }
    if(!paused&&R.secondary)return choose('menu');
    if(paused&&block)return choose('');
    if(L.secondary)return choose('center');
    if(paused){
      if(R.secondary)return choose('resume');
      if(R.trigger||L.trigger)return choose(hit(R.trigger?r:l)?.id||'');
      return neutral22();
    }
    if(R.thumb)return choose('camera');
    if(s.mode!=='flying'||s.taken)return neutral22(false);
    // Same seat and same mechanical travel as the orbital controls. An idle
    // grab during a crew approach must not select manual thrust.
    const sample=this.hands.update({left:l,right:r,dt,throttle:s.throttleCommand,precision:true});
    this.gripL=sample.gripL;this.gripR=sample.gripR;
    const cmd={forward:sample.tx,right:sample.ty,turn:sample.yaw,vertical:-sample.tz||0,
      pitch:sample.pitch,roll:sample.roll,brake:!!r.primary,paused:false};
    if(sample.throttleMoved)cmd.throttle=sample.throttle;
    if(L.primary)cmd.action='gear';
    return cmd;
  }
}
