// Controller movement is independent of the optional navigation guide.
// The native walker owns acceleration, contacts, stairs and boarding. MIT.
import {inSeat,pointing} from './xr-seat.js';
import {tracked} from './xr-pilot08.js';
import {RF,wrapPi} from './walk-math.js';
import {LIFT as RIM_LIFT,USE,WALK,WHERE} from './walk-core.js';
import {CAR,ENTRY,FOUND,HALL,LIFT,OVERLOOK,PAD,STRUCTURE,VIEW,local,world} from './visit-plan.js';
import {ladder,visit} from './visit-walk.js';

const DEAD=.16, TURN=75*Math.PI/180, SNAP=Math.PI/6;
const valid=Number.isFinite;
const pair=a=>valid(a?.[0]) && valid(a?.[1]);
const arc=(a,b)=>RF*wrapPi((b-a)/RF);

// WebXR looks down local -Z. Positive local X means turning right, which
// increases the native heading from spinward toward the Ring axis.
function facing(xr) {
  const t=xr.pose?.transform,n=xr.origin;
  if(!tracked(t) || !n || ![n.s,n.c].every(valid))return null;
  const q=inSeat(t,n).quat;
  const [x,,z]=pointing(q);
  if(Math.hypot(x,z)>.06)return Math.atan2(x,-z);
  // Looking almost straight up or down leaves no useful forward
  // projection. Use the horizontal projection of the right ear.
  const [i,j,k,w]=q;
  return Math.atan2(2*(i*k-j*w),1-2*(j*j+k*k));
}
export function headYaw11(xr) {return facing(xr)||0;}

export class XRStride11 {
  constructor(){this.reset();}
  reset(){this.armed=true;}

  controls(xr,v,dt,{turn='snap',basis='gaze',use=false,jump=false}={}){
    const look=v.look;
    look.pitch=0;
    const c={heading:valid(look.heading)?look.heading:0,pitch:0,fwd:0,right:0,
      run:false,jump:false,use:false,drop:false,toss:0};
    const l=xr.left?.axes,r=xr.right?.axes,head=facing(xr);
    if(head===null || !pair(l) || !pair(r) || !(dt>0 && dt<=.5) || v.down)return c;

    const twist=Math.min(1,Math.abs(r[0]));
    if(twist<.3)this.armed=true;
    let by=0;
    if(turn==='smooth'){
      if(twist>DEAD)by=Math.sign(r[0])*TURN*Math.min(.1,dt)*(twist-DEAD)/(1-DEAD);
    }else if(this.armed && twist>=.7){
      by=Math.sign(r[0])*SNAP;
      this.armed=false;
    }
    if(by)look.heading=c.heading=wrapPi(c.heading+by);

    // Convert only the intended step. The camera will apply the tracked
    // head rotation once, on top of the independent walking heading.
    const forward=-l[1],side=l[0],radius=Math.hypot(forward,side);
    if(radius>DEAD){
      const yaw=basis==='body'?0:head;
      const scale=Math.min(1,(radius-DEAD)/(1-DEAD))/radius;
      const cs=Math.cos(yaw),sn=Math.sin(yaw);
      c.fwd=(forward*cs-side*sn)*scale;
      c.right=(forward*sn+side*cs)*scale;
      c.run=!!xr.left.squeeze;
    }
    c.use=!!use;
    c.jump=!!jump;
    return c;
  }
}

const OUT=world(CAR.x,CAR.front-2.25);
const CALL=world(CAR.x,CAR.front-1.1);
// A person who backs away from the window can wind up directly behind
// the column. Keep the next direction clear of its footprint and of the
// walker's actual radius on either side of it.
const pier=STRUCTURE.find(o=>o.kind==='column' && o.s>LIFT.s && o.s<OVERLOOK.s && o.c<LIFT.c);
function aroundPier(o,to){
  if(!pier)return to;
  const ds=to.s-o.s,dc=to.c-o.c;
  const x=pier.s-o.s,z=pier.c-o.c;
  const u=(ds*x+dc*z)/(ds*ds+dc*dc);
  const clearance=.5*Math.hypot(pier.l,pier.w)+WALK.radius+.1;
  if(!(u>0 && u<1 && Math.hypot(x-u*ds,z-u*dc)<clearance))return to;
  const away=clearance+.5;
  return {s:pier.s+(x<0?away:-away),c:pier.c+(to.c>pier.c?away:-away)};
}
const NATIVE={
  [USE.hatch]:'Board ship',[USE.call]:'Call lift',[USE.board]:'Board ship',
  [USE.off]:'Step off',[USE.climb]:'Climb mast',
};

// Match the real access checks in visit.controls. The landing gate can
// be closed at either end. A lift request may call an empty car first.
function liftAction(o,x,z,above){
  if(!o.ground || o.use || visit.trip)return '';
  const dx=Math.abs(x-CAR.x);
  if(dx<2.5 && z<CAR.front && z>=CAR.front-2.2 && above===(FOUND.height<1))return 'Call lift';
  if(dx<CAR.half-.1 && z>CAR.front+.47 && z<CAR.back &&
      z+Math.min(0,o.vc)*o.speed/(2*WALK.push)>CAR.front+.34 &&
      Math.abs(o.h-FOUND.height)<.12)return above?'Ride down':'Ride up';
  return '';
}

export function walkGuide11(v,headYaw=0){
  const o=v.core?.o;
  if(!o || !o.open || o.aboard || v.down || ![o.s,o.c,o.h].every(valid))return null;
  const heading=(v.look?.heading??o.heading)+(valid(headYaw)?headYaw:0);
  const cell=v.rescue14;
  const native=cell&&(o.use===USE.board||o.use===USE.hatch)?'':
    o.use===USE.ride?(o.lift===RIM_LIFT.atHub?'Ride down':'Ride up'):NATIVE[o.use]||'';
  const point=(label,target,action=native)=>{
    const ds=arc(o.s,target.s),dc=target.c-o.c,range=Math.hypot(ds,dc);
    const bearing=range<.08?0:wrapPi(Math.atan2(dc,ds)-heading)*180/Math.PI;
    return {label,bearing,range,action};
  };
  const nearby=()=>native?point('Nearby',o):null;
  if(o.where!==WHERE.floor || o.climbing || o.breath<.8)return nearby();

  const {x,z}=local(o),above=o.h>VIEW.floor-1;
  const atGateway=Math.abs(x)<VIEW.x+1 && z>=VIEW.front-2 && z<=VIEW.back+1;
  const rescue=()=>cell&&valid(cell.s)&&valid(cell.c)?point('E-01 cell',cell):nearby();
  if(cell&&(!atGateway||!above&&z<HALL.front-.6))return rescue();
  const pad2=!!o.craft && Math.abs(arc(PAD,o.craftS))<35;
  if(!atGateway && (!pad2 || Math.hypot(x,z)>120 || z>12 || o.c< -18 || o.h>2))return nearby();

  const trip=visit.trip;
  if(trip){
    if(!trip.aboard)return point('Lift arriving',CALL,'');
    const label=trip.t<CAR.close?'Doors closing':trip.t>CAR.close+CAR.seconds?'Doors opening':
      trip.up?'Lift ascending':'Lift descending';
    return point(label,LIFT,'');
  }

  const can=liftAction(o,x,z,above);
  const lift=()=>{
    if(can==='Call lift' || above===(FOUND.height<1))return point('Lift doors',CALL,can);
    return point(above?'Return lift':'Glass lift',LIFT,can);
  };
  const clear=Math.abs(x-CAR.x)<1.2;
  if(above){
    const near=Math.hypot(o.s-OVERLOOK.s,o.c-OVERLOOK.c)<2.6;
    // The desktop status line normally records this visit. It is hidden
    // in the headset, but both views use the same return route.
    if(near)visit.observed=true;
    if(visit.observed && !near){
      if(!clear && !can)return point('Return lift',aroundPier(o,OUT));
      return lift();
    }
    if(z>CAR.front-1.15 && Math.abs(x-CAR.x)<CAR.half)return point('Lift exit',OUT,can);
    return point('Pad 2 window',aroundPier(o,OVERLOOK));
  }

  if(visit.seen){
    if(z>HALL.front-.65)return point('Gateway exit',ENTRY,can);
    if(cell)return rescue();
    return pad2?point('Ship ladder',ladder(o)):nearby();
  }
  if(z<HALL.front && (!clear || z<HALL.front-3))return point('Gateway entrance',ENTRY);
  if(!clear && !can)return point('Lift doors',OUT);
  return lift();
}
