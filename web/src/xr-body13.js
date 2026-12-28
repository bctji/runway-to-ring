// The seated pilot, in the local metre frame shared by both eyes. Input
// has already been adjudicated. This layer never moves a live control. MIT.
import * as THREE from 'three';
import {inSeat} from './xr-seat.js';
import {fingerTip11} from './xr-walk-hands11.js';
import {suitMaterial13} from './xr-body13-mesh.js';
import {glove13,grip13} from './xr-body13-glove.js';
import {KNEE13,lap13,sleeve13,shin13,boot13,pedal13} from './xr-body13-suit.js';
import {FlightWatch13,FACE13,WRIST13} from './xr-watch13.js';
import {BANKS13,SWITCHES13,HOVER13,TOUCH13} from './xr-switches13-layout.js';

const V=THREE.Vector3,axis=new V(0,0,1),up=new V(0,1,0),identity=new THREE.Quaternion();
const faceNormal=axis.clone().applyQuaternion(FACE13),wristLocal=new V(0,-.004,.098);
const sides=['left','right'];
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const command=x=>Number.isFinite(x)?clamp(x,-1,1):0;
const xyz=x=>x?.length===3&&x.every(Number.isFinite);
const UPPER=.307,FORE=.240;
function mesh(parent,name,g,m){
  const o=new THREE.Mesh(g,m);o.name=name;parent.add(o);return o;
}
function group(parent,name){
  const g=new THREE.Group();g.name=name;parent.add(g);return g;
}
function span(part,a,b,length,delta){
  part.position.copy(a);
  delta.subVectors(b,a);
  const d=delta.length();
  if(d<.001){part.visible=false;return;}
  part.visible=true;
  part.scale.z=d/length;
  part.quaternion.setFromUnitVectors(axis,delta.multiplyScalar(1/d));
}

// Analytic two-segment arm. Project a downward, outward bend onto the
// shoulder–wrist plane and solve the elbow circle. Outside normal reach,
// let the cloth give a little, never clamp or smooth a tracked hand.
function sleeves(p,eye){
  const {shoulder,wrist,elbow,dir,pole,sign,hand}=p;
  shoulder.set(sign*.195,-.206,.082);
  wrist.copy(wristLocal).applyQuaternion(hand.quaternion).add(hand.position);
  dir.subVectors(wrist,shoulder);
  const d=dir.length();
  if(d<.035||d>.83||wrist.distanceToSquared(eye)<.010){
    p.upper.visible=p.fore.visible=false;return;
  }
  dir.multiplyScalar(1/d);
  pole.set(sign*.53,-1,.37);
  pole.addScaledVector(dir,-pole.dot(dir));
  if(pole.lengthSq()<.04){
    pole.set(sign,0,.36);
    pole.addScaledVector(dir,-pole.dot(dir));
  }
  // Equalize lengths for a tightly folded arm. Retain a slight bend at
  // full reach instead of flipping from a bent arm to a straight rod.
  const along=.5*d+Math.min((UPPER*UPPER-FORE*FORE)/(2*d),.21*d);
  const depth=Math.sqrt(Math.max(.022*.022,UPPER*UPPER-along*along));
  elbow.copy(shoulder).addScaledVector(dir,along).addScaledVector(pole.normalize(),depth);
  // Leave space over the lap when a forearm reaches between the legs.
  elbow.y=Math.max(elbow.y,-.46);
  span(p.upper,shoulder,elbow,UPPER,dir);
  span(p.fore,wrist,elbow,FORE,dir);
}

// The broad dial is seated on the cuff. A sharply bent wrist can bring the
// lower sleeve through the dial, so let the saddle pivot at the wrist seal
// instead of pulling the elbow out of its joint. Neutral remains wristPose11.
function fitWatch(p,mount){
  mount.position.copy(WRIST13);mount.quaternion.copy(FACE13);
  if(!p.fore.visible)return;
  const {dir,pole,tilt}=p;
  dir.subVectors(p.elbow,p.wrist).normalize().applyQuaternion(tilt.copy(p.hand.quaternion).invert());
  pole.copy(faceNormal);
  const d=dir.dot(pole);
  if(d<=-.10)return;
  pole.addScaledVector(dir,-d);
  if(pole.lengthSq()<.0001)pole.set(0,1,0).applyQuaternion(FACE13);
  pole.normalize().addScaledVector(dir,-.11).normalize();
  // At maximum flexion both the forearm and the palm can rise above
  // the seal. Follow their outside intersection instead of turning the
  // glass back through the thumb. Dot(n, arm) stays below -0.10.
  if(pole.z<-.20){
    const radius=Math.hypot(dir.x,dir.y);
    if(radius>.001){
      const x=dir.x/radius,y=dir.y/radius;
      const a=clamp((.20*dir.z-.11)/radius,-.979,.979);
      const b=Math.sqrt(.96-a*a)*(pole.y*x>pole.x*y?1:-1);
      pole.set(a*x-b*y,a*y+b*x,-.20);
    }
  }
  tilt.setFromUnitVectors(faceNormal,pole);
  mount.quaternion.premultiply(tilt);
  // Keep the case on the seal. Slide around it only far enough to clear
  // the fabric, never let the mounting saddle drift off the wrist.
  const depth=mount.position.sub(wristLocal).dot(pole);
  const clearance=clamp(.039+.008*clamp((d+.10)/.20,0,1)-.046*Math.min(0,pole.z),.039,.066);
  const height=Math.max(clearance,depth),span=Math.sqrt(Math.max(0,.076**2-height*height));
  mount.position.addScaledVector(pole,-depth).clampLength(0,span).addScaledVector(pole,height).add(wristLocal);
}

function gripLoop(p,point){
  const {hand,sign}=p;
  const x=clamp(hand.position.x-point[0]+sign*.008,-.020,.020);
  // Local Y is the virtual stick shaft. The top of the handle is an
  // 11 mm tube centered 9 mm above the mount, running left to right.
  hand.rotation.set(.18,0,sign*Math.PI/2);
  const center=p.dir.set(-sign*.021,0,-.023).applyQuaternion(hand.quaternion);
  hand.position.set(point[0]+x,point[1]+.009,point[2]).sub(center);
}

function poseHand(p,h,frame,eye,ms){
  const {side,hand,skin,grip}=p;
  grip.visible=p.upper.visible=p.fore.visible=hand.visible=false;
  const tip=fingerTip11(h);
  if(!tip)return;
  hand.position.fromArray(h.pos);
  hand.quaternion.fromArray(h.quat).normalize();
  const captured=!frame.ejected&&frame.captured?.[side];
  const escape=captured==='escape'&&xyz(frame.escapePoint);
  if(escape)gripLoop(p,frame.escapePoint);
  const held=!!(captured||h.squeeze||h.rawSqueeze);
  const free=!held&&!frame.ejected;
  const target=free&&frame.targets?.[side];
  const hovered=free&&SWITCHES13[frame.hover?.[side]];
  const from=frame.tips?.[side]??tip;
  let touching=false;
  if((xyz(target)||xyz(hovered))&&xyz(from)&&p.dir.fromArray(tip).distanceToSquared(p.pole.fromArray(from))<.000004){
    const point=target||hovered;
    const d=p.dir.distanceTo(p.pole.fromArray(point));
    touching=!!target&&d<=.05;
    // Roll an oblique reach toward the switch normal about the actual
    // fingertip. This clears the other knuckles without changing the hit,
    // its authority or the wrist motion of either captured flight control.
    const weight=clamp((HOVER13-d)/(HOVER13-TOUCH13),0,1);
    if(weight>0&&(hovered||touching)){
      // Angle the left wrist outboard just enough to see the pad past
      // the broad bezel, keeping the index as the pivot.
      if(p.sign<0&&point[0]<0){
        p.tilt.setFromAxisAngle(up,-.22*weight);
        hand.quaternion.premultiply(p.tilt);
        const offset=p.dir.fromArray(tip).sub(hand.position).applyQuaternion(p.tilt);
        hand.position.fromArray(tip).sub(offset);
      }
      const normal=p.pole.fromArray(BANKS13[+(point[0]>0)].out);
      const forward=p.dir.copy(axis).applyQuaternion(hand.quaternion);
      const angle=Math.acos(clamp(normal.dot(forward),-1,1));
      if(angle>.50){
        p.tilt.setFromUnitVectors(forward,normal);
        p.tilt.slerp(identity,1-weight*Math.min(.85,angle-.50)/angle);
        hand.quaternion.premultiply(p.tilt);
        const reach=p.dir.fromArray(tip).sub(hand.position).applyQuaternion(p.tilt);
        hand.position.fromArray(tip).sub(reach);
      }
      if(touching)hand.position.add(p.dir.fromArray(point).sub(p.pole.fromArray(tip)));
    }
  }
  if(hand.position.distanceToSquared(eye)<.009)return;
  hand.visible=true;
  const f=skin.morphTargetInfluences;
  const move=clamp(ms/76,0,1);
  f[0]=clamp(f[0]+(held?move:-move),0,1);
  f[1]=touching||(!held&&!h.trigger)?0:Math.min(1,f[1]+move);
  if(escape)f[0]=f[1]=1;
  if(captured===(p.sign<0?'lever':'stick')){
    grip.visible=true;
    if(p.sign<0)grip.rotation.x=.10*(.5-command(frame.throttle));
    else{
      grip.rotation.x=.06*command(frame.stick?.[0]);
      grip.rotation.z=-.06*command(frame.stick?.[1]);
    }
  }
  sleeves(p,eye);
}

export class Body13 {
  constructor(scene){
    this.root=group(scene,'Pilot · flight suit');
    const mat=suitMaterial13(),palm=glove13(),upper=sleeve13(true),fore=sleeve13(false);
    const shin=shin13(),boot=boot13(),pedal=pedal13();
    this.lap=mesh(this.root,'Lap restraint',lap13(),mat);
    this.eye=new V();
    for(const side of sides){
      const sign=side==='left'?-1:1;
      const hand=group(this.root,side+' hand'),mirror=group(hand,'Glove pattern');
      mirror.scale.x=sign;
      const skin=mesh(mirror,'Pressure glove',palm,mat);
      const grip=mesh(mirror,sign<0?'Power grip':'Stick grip',grip13(sign<0),mat);
      const knee=group(this.root,side+' knee');
      knee.position.fromArray(KNEE13);knee.position.x*=sign;
      knee.rotation.z=-.103*sign;
      mesh(knee,'Lower leg',shin,mat);
      const ankle=group(knee,'Ankle');
      ankle.position.set(0,-.402,-.396);
      ankle.scale.x=sign;
      ankle.rotation.z=-.065*sign;
      mesh(ankle,'Boot',boot,mat);
      this[side]={side,sign,hand,skin,grip,knee,ankle,pedal:mesh(ankle,'Rudder pedal',pedal,mat),
        upper:mesh(this.root,side+' upper sleeve',upper,mat),fore:mesh(this.root,side+' forearm',fore,mat),
        shoulder:new V(),wrist:new V(),elbow:new V(),dir:new V(),pole:new V(),tilt:new THREE.Quaternion()};
    }
    this.watch=new FlightWatch13(this.left.hand,mat);
    this.hide();
  }

  draw(ctx,xr,frame={},now=0){
    if(this.disposed)return;
    if(xr.menu||xr.review?.active||xr.liveView==='chase'||xr.foot||frame.live===false&&!frame.ejected){
      this.hide();return;
    }
    const ms=this.root.visible&&now>=this.at?now-this.at:100;
    this.at=now;this.root.visible=true;
    const eye=this.eye,hands=ctx.input?.hands;
    const head=xr.pose?.transform;
    if(xr.origin&&head?.position&&head.orientation)eye.fromArray(inSeat(head,xr.origin).pos);
    else eye.set(0,0,0);
    for(const side of sides){
      const p=this[side];
      poseHand(p,xr[side],frame,eye,ms);
      p.pedal.visible=!frame.ejected;
      p.knee.rotation.x=frame.ejected?-.12:.121+p.sign*.071*command(hands?.yaw);
      p.ankle.rotation.x=frame.ejected?-.72:-.91+.11*Math.max(0,command(hands?.brake));
    }
    if(this.left.hand.visible){
      fitWatch(this.left,this.watch.mount);
      this.watch.draw(ctx,frame.ejected?{ejected:true,cell:xr.escape?.current}:frame,now);
    }
  }

  hide(){
    this.root.visible=false;
    for(const k of sides){
      const p=this[k];
      p.hand.visible=p.grip.visible=p.upper.visible=p.fore.visible=false;
      p.skin.morphTargetInfluences.fill(0);
    }
  }

  dispose(){
    if(this.disposed)return;
    this.disposed=true;
    this.root.removeFromParent();
    const pool=new Set();
    this.root.traverse(o=>{
      if(o.geometry)pool.add(o.geometry);
      if(o.material)pool.add(o.material);
      if(o.material?.map)pool.add(o.material.map);
    });
    for(const item of pool)item.dispose();
    this.root.clear();
  }
}
