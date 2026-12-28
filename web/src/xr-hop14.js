// A controller gesture owns a preview, never the walker. The host validates
// the *walking corridor* and the floor, even when the drawn arc clears a rail.
// All timing here is in WebXR milliseconds. MIT.
import {pointing} from './xr-seat.js';
import {tracked} from './xr-pilot08.js';
import {pulse13} from './xr-touch13.js';
import {fingerTip11} from './xr-walk-hands11.js';
import {WALK} from './walk-core.js';
import {RF,wrapPi} from './walk-math.js';

export const REACH14=4, HOLD14=180;
const finite=Number.isFinite;
const good=t=>t?.pos?.length===3 && t.quat?.length===4 && t.pos.every(finite) &&
  t.quat.every(finite) && Math.abs(Math.hypot(...t.quat)-1)<.02;
const active=h=>h?.rawSqueeze||h?.squeeze||h?.primary||h?.thumb||
  !finite(h?.axes?.[0])||!finite(h?.axes?.[1])||Math.hypot(...h.axes)>.16;
const control=h=>h?.source && h.source.gamepad?.connected!==false && good(h) && good(h.ray) &&
  !h.ray.emulatedPosition && typeof h.trigger==='boolean' &&
  (!h.source.gamepad?.buttons || !!h.source.gamepad.buttons[0]);
const available=(xr,v)=>tracked(xr.pose?.transform)&&xr.origin&&[xr.origin.c,xr.origin.s].every(finite)&&
  control(xr.left)&&control(xr.right)&&xr.ctx?.state?.whole!==false&&!xr.ctx?.state?.held&&
  !xr.exiting&&!xr.menu&&v.on!==false&&!v.down&&!v.readingOn&&!v.core.o.aboard&&!v.core.o.climbing;
const stationDelta=(v,a,b)=>v.earth14?a-b:RF*wrapPi((a-b)/RF);
function destination(v,ds,dc){
  const o=v.core.o,p=v.step14(ds,dc,false);
  if(!p||![p.s,p.c,p.h].every(finite))return null;
  // Refuse a stale or displaced reply. No snapping to another free spot.
  return Math.hypot(stationDelta(v,p.s,o.s)-ds,p.c-o.c-dc)<.01?p:null;
}

// Seat space (+X right, +Y up, -Z forward) is also the basis for the
// visible glove. The launch slope comes from the left pointing pose. Limit
// reach about the feet, not the hand, preserving the hand's pointing line.
export function hopTarget14(v,ray){
  const o=v?.core?.o,angle=v?.look?.heading;
  if(!good(ray)||!o||![o.s,o.c,o.h,angle].every(finite)||typeof v.step14!=='function')return null;
  const [x,y,z]=ray.pos;
  if(y<=-WALK.eye+.04||Math.hypot(x,y,z)>1.9)return null;
  const [dx,dy,dz]=pointing(ray.quat),speed=5,g=10,vy=dy*speed;
  let t=(vy+Math.sqrt(vy*vy+2*g*(WALK.eye+y)))/g;
  const vx=speed*dx,vz=speed*dz;
  if(Math.hypot(x+t*vx,z+t*vz)>REACH14){
    const a=vx*vx+vz*vz,b=x*vx+z*vz;
    t=(Math.sqrt(b*b+a*(REACH14*REACH14-x*x-z*z))-b)/a;
  }
  const right=x+t*vx,fwd=-(z+t*vz);
  const cs=Math.cos(angle),sn=Math.sin(angle);
  // Keep roundoff on the permitted side of the host's four-metre gate.
  const k=Math.min(1,(REACH14-1e-7)/Math.max(1e-8,Math.hypot(right,fwd)));
  const ds=k*(cs*fwd-sn*right),dc=k*(sn*fwd+cs*right),range=Math.hypot(ds,dc);
  let label=dy>.55?'Aim lower':range<.55||Math.hypot(dx,dz)<.10?'Aim farther':
    !o.ground?'Find solid ground':o.speed>.10?'Slowing down':'';
  const p=label?null:destination(v,ds,dc);
  if(!p&&!label)label='Path blocked';
  const h=p?.h??o.h;
  return {ds,dc,range,h,label,valid:!!p,ready:false,
    from:ray.pos.slice(),to:[k*right,h-o.h-WALK.eye,-k*fwd],rise:vy*t};
}

export class XRHop14 {
  constructor(){this.reset();}
  reset(){
    this.grab=null;this.target=null;this.wait=false;
  }
  get busy(){return !!this.grab||this.wait;}
  // null means the gesture did not take this sample. A string, even an
  // empty one, consumes every walking action including physical lift touch.
  read(xr,v,L,R,now){
    const l=xr.left,r=xr.right;
    const conflicting=active(l)||active(r)||r?.trigger||L.thumb||L.primary||R.primary||R.trigger||R.thumb;
    const stop=message=>{
      this.reset();
      // A clean release can be followed by another fresh down edge on
      // the next sample. Suppress held controls until *they* are released.
      this.wait=!!(l?.trigger||conflicting);
      return message;
    };
    if(this.wait){
      if(!l?.trigger&&!conflicting)this.wait=false;
      return '';
    }
    if(!this.grab){
      if(!L.trigger)return null;
      this.grab={left:l?.source,right:r?.source,v,cell:v.rescue14,last:now,since:null};
    }
    const a=this.grab,o=v.core.o;
    if(!finite(now)||now<a.last||now-a.last>250||!available(xr,v)||a.left!==l.source||
      a.right!==r.source||a.v!==v||v.rescue14!==a.cell)return stop('Aim canceled');
    if(conflicting)return stop('Aim canceled');
    const aim=hopTarget14(v,l.ray);
    if(!aim)return stop('Check left pointer');
    if(!l.trigger){
      const shown=this.target;
      if(!shown?.ready)return stop(shown?.label||'Hold to aim');
      // Require a matching release pose. Recheck exactly what was shown,
      // never commit a new destination the player did not get to see.
      if(!aim.valid||Math.hypot(aim.ds-shown.ds,aim.dc-shown.dc)>.20||
          Math.hypot(stationDelta(v,o.s,a.s),o.c-a.c,o.h-a.h)>.025)return stop('Aim canceled');
      const p=destination(v,shown.ds,shown.dc);
      if(!p||Math.abs(p.h-shown.h)>.025||!v.step14(shown.ds,shown.dc,true))return stop('Path blocked');
      pulse13(l,.29,32);
      return stop('Moved '+shown.range.toFixed(1)+' m');
    }
    a.last=now;a.s=o.s;a.c=o.c;a.h=o.h;
    // Some runtimes put the pointer origin behind the glove. Keep its
    // intended destination but start the visible curve at the index pad.
    aim.from=fingerTip11(l)??aim.from;
    a.since=aim.valid?(a.since??now):null;
    aim.ready=aim.valid&&now-a.since>=HOLD14;
    if(aim.ready&&!this.target?.ready)pulse13(l,.12,17);
    if(aim.valid)aim.label=aim.ready?'Release to move':'Hold to aim';
    this.target=aim;
    return '';
  }
}
