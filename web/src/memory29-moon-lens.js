// The photograph, player and observer use one physical camera definition.
// Site axes are metres, +X forward, +Y up, +Z to the right. MIT.
import * as T from 'three';
import {EYE} from './craft-shape.js';
import {height21} from './moon21-world.js';
import {basis22} from './pilot22-ground.js';
import {inSeat} from './xr-seat.js';

const V=(...a)=>new T.Vector3(...a);
const {sin,cos,max,min,hypot}=Math;

export function surfaceLens29(ctx,s,occupied,input={}){
  const head=occupied?1.55:s.mode==='rover'?1.5:1.68;
  const eye=V(s.x,s.y+head,s.z),yaw=s.yaw+(input.lookYaw||0);
  const pitch=ctx.xr?.active?0:min(1.48,max(-1.48,input.pitch||0));
  const look=V(cos(yaw)*cos(pitch),sin(pitch),sin(yaw)*cos(pitch));
  const fov=ctx.xr?.active?ctx.xr.viewFov:min(106,73+max(0,1-ctx.camera.aspect)*44);
  return {eye,look,up:V(0,1,0),fov,near:.035,far:3600}
}

// These are the four actual terminal flight mounts. In particular the two
// nadir lenses need their own up vector; yaw alone cannot identify the shot.
export function pilotLens29(ctx,s,camera,axes=basis22(s)){
  const ship=V(s.x,s.y,s.z),c=cos(s.yaw),d=sin(s.yaw);
  const seat=camera==='cockpit',down=camera==='down';
  const localF=V(c,0,d),localR=V(-d,0,c);
  let eye,look,up;
  const portrait=ctx.xr?.active?1:max(1,1/ctx.camera.aspect);
  if(seat){
    const F=V(...axes.f),U=V(...axes.u);
    eye=ship.clone().addScaledVector(F,EYE[0]).addScaledVector(U,EYE[1]);
    look=F.clone().addScaledVector(U,ctx.xr?.active?0:-.16);up=U
  }else if(camera==='chase'){
    const offset=localF.clone().multiplyScalar(-38*portrait).addScaledVector(localR,13*portrait);
    offset.y=11+min(26,max(s.y-3,0)*.15);
    eye=ship.clone().add(offset);eye.y=max(eye.y,height21(eye.x,eye.z,s.site)+4);
    const b=min(.19,14/max(1,hypot(s.x-s.target.x,s.z-s.target.z)));
    look=ship.clone().lerp(V(s.target.x,s.siteSurvey.ground,s.target.z),b).sub(eye);
    up=V(0,1,0)
  }else if(down){
    eye=ship.clone().addScaledVector(localF,1.25);
    eye.y=max(s.y-2.43,height21(s.x,s.z,s.site)+.38);
    up=localF;look=V(0,-1,0)
  }else{
    const target=V(s.target.x,s.siteSurvey.ground,s.target.z);
    const middle=target.clone().lerp(ship,.61);
    const size=max(84*portrait,hypot(ship.x-target.x,ship.z-target.z)*1.79*portrait);
    eye=V(middle.x,max(s.y,0)+size,middle.z);look=V(0,-1,0);up=V(1,0,0)
  }
  const fov=ctx.xr?.active?ctx.xr.viewFov:seat?72:down?86:61;
  return {eye,look,up,fov,near:seat?.042:down?.095:.27,far:max(4200,eye.length()+3700)}
}

export function recordLens29(lens,xr){
  const {eye,look,up,fov,near,far}=lens;
  const q=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().lookAt(V(),look,up));
  let tracked=null;
  if(xr?.active){
    const left=xr.pose?.views?.find(v=>v.eye!=='right');
    if(!left||!xr.origin)throw Error('Missing headset pose');
    const {pos,quat}=inSeat(left.transform,xr.origin);
    const p=left.projectionMatrix;
    tracked={pos,quat,fov:2*Math.atan(1/p[5])*180/Math.PI,shift:p[8]/2,lift:-p[9]/2}
  }
  return {eye:eye.toArray(),q:q.toArray(),axis:up.toArray(),fov,near,far,shift:lens.shift??0,tracked}
}

// Never apply a recorded headset motion on top of the two live eye poses.
// A flat display can recover the actual left eye's translation and gaze.
export function observerLens29(lens,offset={},immersive=false,level=false){
  const {near,far,tracked}=lens,eye=V(...lens.eye),q=new T.Quaternion(...lens.q);
  const axis=V(...lens.axis);
  let fov=lens.fov,shift=lens.shift,lift=0;
  if(tracked&&!immersive){
    eye.add(V(...tracked.pos).applyQuaternion(q));
    q.multiply(new T.Quaternion(...tracked.quat));
    fov=tracked.fov;shift=tracked.shift;lift=tracked.lift
  }else if(immersive&&level){
    // When putting a desktop ground photograph on a headset the person
    // sets their own horizon. Keep the camera's compass bearing.
    const look=V(0,0,-1).applyQuaternion(q).projectOnPlane(axis);
    if(look.lengthSq()>1e-8)q.setFromRotationMatrix(new T.Matrix4().lookAt(V(),look,axis))
  }
  if(Number.isFinite(offset.yaw))q.premultiply(new T.Quaternion().setFromAxisAngle(axis,-offset.yaw));
  if(!immersive&&Number.isFinite(offset.pitch))q.multiply(new T.Quaternion().setFromAxisAngle(V(1,0,0),offset.pitch));
  return {eye,look:V(0,0,-1).applyQuaternion(q),up:V(0,1,0).applyQuaternion(q),fov,near,far,shift,lift}
}

export function framing29(camera,lens,ctx){
  if(camera.view?.enabled)camera.clearViewOffset();
  const aspect=camera.aspect=ctx.camera.aspect;
  camera.fov=ctx.xr?.active?ctx.xr.viewFov:lens.fov;
  if(!ctx.xr?.active&&(lens.shift||lens.lift))
    camera.setViewOffset(aspect,1,lens.shift*aspect,lens.lift,aspect,1)
}
