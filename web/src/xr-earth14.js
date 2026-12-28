// Controller walk from a supported E-01 landing. A tiny local walker owns
// only its movement and elapsed time. Never open, reset or tick the Ring
// walk or feed controls to either vehicle here. MIT.
import {Matrix4,Quaternion,Vector3} from 'three';
import {add,cross,sub,scale,unit,three,heightOf} from './frames.js';
import {wrapPi} from './walk-math.js';
import {WALK} from './walk-core.js';
import {inSeat} from './xr-seat.js';
import {FootSession11} from './xr-foot11.js';
import {tangent14,ground14} from './xr-earth14-world.js';
import {CELL_RADIUS14,recoveryCell14} from './xr-earth14-cell.js';

const G=9.80665,RISE=WALK.jump**2/(2*G);
const vec=p=>p?.length===3&&p.every(Number.isFinite);
const reject=reason=>({reason});
const floorOf=q=>({s:q.s,c:q.c,h:q.h});
const vertical=new Vector3(0,1,0);
const vector=a=>new Vector3(...three(a));
const basis=(r,u,f)=>new Matrix4().makeBasis(vector(r),vector(u),vector(f).negate());
function inclination(q,heading){
  const cs=Math.cos(heading),sn=Math.sin(heading);
  const normal=new Vector3(q.tiltS*sn-q.tiltC*cs,1,q.tiltS*cs+q.tiltC*sn).normalize();
  return new Quaternion().setFromUnitVectors(vertical,normal);
}

export function planEarth14(ctx,cell){
  if(cell?.region!==0||cell.phase!==5||!cell.terminal||cell.cause||!cell.clear)return reject('E-01 did not land safely here');
  if(!vec(cell.eye)||!vec(cell.forward)||!Number.isFinite(cell.height)||
      Math.abs(cell.height-1.2)>.01)return reject('Landing fix unavailable');
  const frame=tangent14(cell);
  if(!frame)return reject('Landing frame unavailable');
  const site=ground14(ctx,frame);
  if(!site.ready)return reject(site.unavailable);
  // Do not transfer a wet, buried or unsupported landing to the nearest
  // good patch. Check the actual contact first and trace every way out.
  const anchor=site.support(0,0,CELL_RADIUS14);
  if(anchor.reason)return reject(anchor.reason);
  if(Math.abs(heightOf(cell.eye)-cell.height-anchor.h)>.04)return reject('E-01 is off the surface');
  for(const r of [2.6,1.55]){
    for(let i=0;i<24;i++){
      const a=(i%2?1:-1)*Math.ceil(i/2)*Math.PI/12;
      const start=site.path(anchor,r*Math.cos(a),r*Math.sin(a),{leaving:true});
      if(!start.reason)return {reason:'',cell,site,anchor,start,heading:wrapPi(a+Math.PI)};
    }
  }
  return reject('No clear way out beside E-01');
}

// Same lower-atmosphere branch as orbit_core.cpp. The watch follows the
// outside air at eye height and never borrows the abandoned hull's cabin.
function pressure(h){
  const z=6356766*h/(6356766+h);
  return 101325*(1-.0065*z/288.15)**(G/(287.05287*.0065));
}
export class EarthWalker14 {
  constructor(plan,finish){
    const {site,start,anchor,heading}=plan;
    this.on=this.earth14=true;
    this.rescue14=floorOf(anchor);
    this.finish14=finish;
    this.pressed=new Set();
    this.site=site;
    this.look={heading,pitch:0};
    this.core={o:{t:0,open:1,ground:1,speed:0,walked:0,jumps:0,vs:0,vc:0,vh:0,heading}};
    this.place(start,0);
  }
  place(q,rise){
    this.floor=q;
    this.rise=rise;
    const o=this.core.o;
    Object.assign(o,{s:q.s,c:q.c,h:q.h+rise,ground:+(rise===0),heading:this.look.heading});
    this.eye=add(q.at,scale(q.up,WALK.eye+rise));
    [o.eyeX,o.eyeY,o.eyeZ]=this.eye;
    o.pressure=pressure(o.h+WALK.eye);
  }
  stop14(){
    const o=this.core.o;
    o.vs=o.vc=o.speed=0;
  }
  step14(ds,dc,commit=false){
    const o=this.core.o;
    if(!this.on||this.down||!o.ground||o.speed>.1||!(Math.hypot(ds,dc)<=4))return null;
    const target=this.site.path(this.floor,ds,dc);
    if(target.reason)return null;
    if(commit){
      this.stop14();
      this.place(target,0);
    }
    return floorOf(target);
  }
  guide14(yaw=0){
    const {s,c,h}=this.floor;
    const bearing=wrapPi(Math.atan2(-c,-s)-this.look.heading-yaw)*180/Math.PI;
    return {label:'E-01 cell',bearing,range:Math.hypot(s,c,h-this.rescue14.h)};
  }
  pose14(){
    const {forward}=this.site.frame,up=this.floor.up;
    const r=unit(cross(forward,up)),f=cross(up,r),a=this.look.heading;
    const fwd=add(scale(f,Math.cos(a)),scale(r,Math.sin(a)));
    return {eye:this.eye,target:add(this.eye,fwd),up,lean:up,fwd,right:cross(fwd,up)};
  }
  walk14(dt,control){
    if(!this.on||!(dt>0&&dt<=.25))return '';
    const o=this.core.o,c=control;
    const speed=c.run?WALK.run:WALK.pace,cs=Math.cos(c.heading),sn=Math.sin(c.heading);
    const goalS=speed*(c.fwd*cs-c.right*sn),goalC=speed*(c.fwd*sn+c.right*cs);
    if(![goalS,goalC].every(Number.isFinite))return '';
    let note='';
    if(c.jump&&o.ground){
      const ahead=this.site.path(this.floor,0,0,{rise:RISE});
      if(ahead.reason)note='Not enough headroom';
      else {o.jumps++;o.vh=WALK.jump;}
    }
    // Bound the travel of even a sprint frame. Constrain jump clearance
    // all the way to its apex. A jump never bypasses a closed corridor.
    const n=Math.ceil(dt*60),h=dt/n;
    for(let i=0;i<n;i++){
      const dvS=goalS-o.vs,dvC=goalC-o.vc;
      const k=Math.min(1,WALK.push*h/Math.max(1e-10,Math.hypot(dvS,dvC)));
      const ds=(o.vs+.5*dvS*k)*h,dc=(o.vc+.5*dvC*k)*h;
      o.vs+=k*dvS;o.vc+=k*dvC;
      const rise=Math.max(0,this.rise+o.vh*h-.5*G*h*h);
      o.vh=rise>0?o.vh-G*h:0;
      const options={rise:Math.max(this.rise,rise)+(o.vh>0?o.vh**2/(2*G):0)};
      let q=this.floor;
      if(Math.abs(ds)+Math.abs(dc)>1e-9){
        const target=this.site.path(q,ds,dc,options);
        if(!target.reason)q=target;
        else {
          // Slide on contact only during ordinary movement. A rejected
          // controller arc never lands part way or to one side.
          note=target.reason;
          const along=Math.abs(ds)>=Math.abs(dc);
          let moved=false;
          for(const axis of [along,!along]){
            if(Math.abs(axis?ds:dc)<1e-9)continue;
            const part=this.site.path(q,axis?ds:0,axis?0:dc,options);
            if(part.reason)continue;
            q=part;moved=true;
            if(axis)o.vc=0;else o.vs=0;
            break;
          }
          if(!moved)this.stop14();
        }
        o.walked+=Math.hypot(q.s-this.floor.s,q.c-this.floor.c);
      }
      o.speed=Math.hypot(o.vs,o.vc);
      this.place(q,rise);
    }
    o.t+=dt;
    return note;
  }
}

export class EarthSession14 extends FootSession11 {
  constructor(xr,now,plan,finish){
    super(xr,now,new EarthWalker14(plan,finish));
    this.anchor=plan.anchor.at;
    this.cell14=recoveryCell14(plan.cell);
    const {right,up,forward}=plan.site.frame;
    this.cell14.group.quaternion.setFromRotationMatrix(basis(right,up,forward));
    this.cell14.shade.quaternion.premultiply(inclination(plan.anchor,0));
    if(plan.site.surface(plan.anchor)==='tarmac')this.cell14.shade.position.y=.17;
    // Draw aiming geometry in the same stereo depth pass as the buildings
    // and cell. The controller and its moving text still use the UI layer.
    this.ctx.near.add(this.cell14.group,this.marker.group);
    this.marker.group.traverse(o=>{if(o.material)o.material.userData.must=true;});
    this.stridePhase=.5;this.side=1;
    this.message('Left stick to walk · B for E-01',now);
    this.position14();
  }
  clearInput(){
    super.clearInput();
    this.v.stop14();
  }
  pose14(){return this.v.pose14();}
  // Restrain the head once and apply a common translation to both eyes.
  // Preserve IPD, roll, canted optics and controller rays in the same frame.
  local14(view){
    const xr=this.xr,eye=inSeat(view.transform,xr.origin);
    const [x,y,z]=inSeat(xr.pose.transform,xr.origin).pos;
    const k=Math.min(1,.22/Math.max(1e-9,Math.hypot(x,z)));
    eye.pos[0]+=x*(k-1);
    eye.pos[1]+=Math.min(.22,Math.max(-.65,y))-y;
    eye.pos[2]+=z*(k-1);
    return eye;
  }
  position14(){
    this.cell14.group.position.fromArray(three(sub(this.anchor,this.v.eye)));
    this.cell14.update(this.v.core.o.t*1000);
  }
  footfalls14(before,grounded){
    const {v,ctx}=this,o=v.core.o;
    if(!o.ground)return;
    if(!grounded){
      ctx.sound?.cue?.('land',{surface:v.site.surface(v.floor),strength:.76});
      this.stridePhase=0;
      return;
    }
    // Arc placement doesn't accrue walked distance. Only real support
    // and displacement produce a footfall, even with a stick held at a wall.
    this.stridePhase+=(o.walked-before)/(.50+.17*o.speed);
    if(this.stridePhase>=1){
      this.stridePhase%=1;
      this.side=-this.side;
      ctx.sound?.cue?.('step',{surface:v.site.surface(v.floor),side:this.side,weight:.67+.16*o.speed});
    }
  }
  alignMarker14(pose){
    const aim=this.snapshot.hop;
    if(!aim)return;
    this.marker.group.quaternion.setFromRotationMatrix(basis(pose.right,pose.up,pose.fwd));
    const q=this.v.floor,site=this.v.site;
    const end=aim.valid&&site.support(q.s+aim.ds,q.c+aim.dc);
    const goal=this.marker.goal;
    goal.rotation.set(0,Math.atan2(-aim.to[0],-aim.to[2]),0);
    if(end&&!end.reason){
      goal.quaternion.premultiply(inclination(end,this.v.look.heading));
      // Airport markings have separate paint, rubber and wet layers up
      // to 16 cm above the collision sphere. Clear them visually only.
      if(site.surface(end)==='tarmac')goal.position.y+=.16;
    }
  }
  advance14(dt,now){
    if(!this.v.on)return;
    const active=!this.xr.menu&&this.mode==='walk';
    if(active){
      const {walked,ground}=this.v.core.o;
      const note=this.v.walk14(dt,this.controls(dt));
      this.footfalls14(walked,ground);
      if(note&&!this.aim.busy&&(!this.note||now>=this.until||note!==this.note))this.message(note,now);
    }
    this.position14();
    const pose=this.pose14();
    this.draw(now,pose);
    this.alignMarker14(pose);
  }
  dispose(){
    if(!this.v.on)return;
    this.v.on=false;
    this.cell14.dispose();
    super.dispose();
  }
}
