// Quest 3 pack controls. No step, cost, contact or camera belongs to the
// controller sample. Give the host one command in suit / local seat axes.
// MIT.
import {tracked} from './xr-pilot08.js';
import {wrapPi} from './walk-math.js';
import {pulse13} from './xr-touch13.js';

const finite=Number.isFinite;
const pose=h=>h?.pos?.length===3&&h.quat?.length===4&&h.pos.every(finite)&&h.quat.every(finite)&&
  Math.abs(Math.hypot(...h.quat)-1)<.02&&!h.emulatedPosition;
const stick=h=>h?.axes?.length===2&&h.axes.every(finite);
const inRange=b=>!b||b.value===undefined||finite(b.value);
const valid=h=>{
  const pad=h?.source?.gamepad;
  return !!h?.source&&pose(h)&&pose(h.ray)&&stick(h)&&pad?.connected!==false&&
    (!pad?.buttons||[0,1].every(i=>pad.buttons[i]&&inRange(pad.buttons[i])));
};
const analog=(h,i)=>{
  if(!i&&h?.photo29)return 0;
  const b=h?.source?.gamepad?.buttons?.[i];
  const down=i?h?.rawSqueeze||h?.squeeze:h?.trigger;
  return finite(b?.value)&&b.value>0?Math.min(1,b.value):down||b?.pressed?1:0;
};
const axis=(v,dead=.15)=>Math.sign(v)*Math.min(1,Math.max(0,(Math.abs(v)-dead)/(1-dead)));
const grip=h=>analog(h,1);
const index=h=>analog(h,0);
const sources=xr=>[xr.left?.source,xr.right?.source];
const layouts=new WeakMap();
const REACH=.18,GRIP_RELEASE=.18;

export function packTracking16(xr){
  return tracked(xr.pose?.transform)&&valid(xr.left)&&valid(xr.right)&&
    !xr.exiting&&xr.ctx?.state?.whole!==false&&!xr.ctx?.state?.held;
}
// During a menu selection the pointer's trigger must be down. Check that
// trigger and the face buttons on RELEASE, before leaving the paused state.
export function packLock16(xr,release=false){
  if(!packTracking16(xr))return 'Restore both controllers and pointers';
  const hands=[xr.left,xr.right];
  if(hands.some(h=>grip(h)>.08||h.rawSqueeze||h.squeeze))return 'Release both grips';
  if(hands.some(h=>Math.hypot(...h.axes)>.14))return 'Center both sticks';
  if(release&&hands.some(h=>index(h)>.08||h.trigger))return 'Release both triggers';
  if(release&&hands.some(h=>h.primary||h.secondary||h.thumb))return 'Release the buttons';
  return '';
}

// Signed twist of q0^-1 * q about the controller's own -Z shaft. Pitching
// or pointing the forearm elsewhere does not redefine roll neutral.
function twist(from,to){
  const [x,y,z,w]=from,[a,b,c,d]=to;
  const dz=w*c-z*d-x*b+y*a,dw=w*d+x*a+y*b+z*c;
  if(Math.hypot(dw,dz)<.05)return 0;
  return axis(wrapPi(-2*Math.atan2(dz,dw))/(Math.PI/4),.09);
}

export class XREva16 {
  constructor(session={}){
    if(!layouts.has(session))layouts.set(session,{grab:false,stickRoll:false});
    this.layout=layouts.get(session);
    this.reset();
  }
  reset(){
    this.pending=null;
    this.owners=null;
    this.neutral=true;
    this.clutch='';
    this.base=null;
    this.origin=null;
    this.lastHorizontal=0;
    this.waitHorizontal=false;
    this.wasRolling=false;
    this.line=false;
    this.guard=false;
  }
  request(id,xr){
    this.pending={id,owners:sources(xr)};
  }
  get rolling(){return this.clutch==='roll';}
  same(xr,owners=this.owners){
    return !owners||owners[0]===xr.left?.source&&owners[1]===xr.right?.source;
  }
  ready(xr,o){
    this.reset();
    this.neutral=false;
    this.owners=sources(xr);
    this.line=o.line>0;
    this.guard=!!o.guard;
  }
  move(l,cmd){
    const level=grip(l);
    // Capture the current grip pose, never the ray or gaze. An 18 mm
    // spherical neutral region tolerates small tracking and hand tremors.
    if(!this.origin&&(level>=.5||l.rawSqueeze||l.squeeze)){
      this.origin=l.pos.slice();
      pulse13(l,.11,16);
    }else if(level<GRIP_RELEASE&&!l.rawSqueeze&&!l.squeeze)this.origin=null;
    cmd.side=cmd.lift=cmd.forward=0;
    if(!this.origin)return;
    const x=l.pos[0]-this.origin[0],y=l.pos[1]-this.origin[1],z=l.pos[2]-this.origin[2];
    const r=Math.hypot(x,y,z);
    if(r<=REACH*.10)return;
    const k=axis(r/REACH,.10)/r;
    cmd.side=x*k;cmd.lift=y*k;cmd.forward=-z*k;
  }
  stickRoll(cmd){
    const x=cmd.yaw;
    // A stick held across a clutch change cannot jump from yaw to roll
    // or from roll to yaw. A new displacement from centre is intentional.
    if(!x)this.waitHorizontal=false;
    else if(this.rolling!==this.wasRolling&&this.lastHorizontal)this.waitHorizontal=true;
    cmd.roll=this.rolling&&!this.waitHorizontal?x:0;
    if(this.rolling||this.waitHorizontal)cmd.yaw=0;
    this.lastHorizontal=x;
    this.wasRolling=this.rolling;
  }
  sample(xr,R,o){
    const l=xr.left,r=xr.right,level=index(r),squeeze=grip(r);
    const radius=Math.hypot(...l.axes),scale=radius?axis(radius)/radius:0;
    const cmd={forward:-l.axes[1]*scale,side:l.axes[0]*scale,
      lift:axis(index(l),.08)-axis(grip(l),.08),
      yaw:axis(r.axes[0]),pitch:axis(r.axes[1]),roll:0,
      brake:!!l.thumb,cut:!!R.primary,reel:0,fire:false};
    if(this.layout.grab)this.move(l,cmd);
    // A press starts ONE operation. A latch observed during a shot never
    // turns the same squeeze into a powered reel. The losing gesture must
    // be released too, so a held grip cannot inherit the launcher.
    const trigger=level>.08||r.trigger,grab=squeeze>.08||r.squeeze||r.rawSqueeze;
    if(!trigger&&!grab)this.clutch='';
    if(!this.clutch){
      if(R.trigger){
        this.clutch=o.line>0?'reel':'fire';
        cmd.fire=this.clutch==='fire'&&!cmd.cut;
      }else if(squeeze>=.5||r.squeeze||r.rawSqueeze){
        this.clutch='roll';
        this.base=r.quat.slice();
      }
    }
    if(this.rolling){
      if(!grab)this.clutch='wait';
      else if(!this.layout.stickRoll)cmd.roll=twist(this.base,r.quat);
    }else if(this.clutch==='fire'||this.clutch==='reel'){
      if(!trigger)this.clutch='wait';
      else if(this.clutch==='reel'&&o.line>0)cmd.reel=axis(level,.08);
    }
    if(this.layout.stickRoll)this.stickRoll(cmd);
    if(!this.rolling)cmd.ray={pos:r.ray.pos.slice(),quat:r.ray.quat.slice()};
    if(o.line>0&&l.primary)cmd.reel=-1;
    if(cmd.cut)cmd.reel=0;
    return cmd;
  }
  feedback(xr,o){
    if(this.neutral)return;
    if(o.line>0&&!this.line)pulse13(xr.right,.48,42);
    if(o.guard&&!this.guard)pulse13(xr.left,.31,52);
    this.line=o.line>0;
    this.guard=!!o.guard;
  }
}
