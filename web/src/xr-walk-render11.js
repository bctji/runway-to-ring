// The walk uses Ring coordinates as Three.js world axes. Seat coordinates
// are +X right, +Y up, -Z forward. No elapsed time, simulation state writes,
// desktop looks, head smoothing or controller steering in this module. MIT.
import * as THREE from 'three';
import {add,sub,scale,unit,cross,dot,bodyAxes,three,heightOf,RE,inertialToEcef,ecefToThree} from './frames.js';
import {ringDirToSite,ringToSite,skyWindow} from './walk-math.js';
import {inSeat,layerDepth} from './xr-seat.js';
import {tracked} from './xr-pilot08.js';

const DEG=180/Math.PI,SPLIT=40;
const WHOLE={x0:0,y0:0,x1:1,y1:1};
const clamp=(x,lo,hi)=>Math.min(hi,Math.max(lo,x));
const validLens=m=>m?.length===16&&m[0]>0&&m[5]>0&&Array.prototype.every.call(m,Number.isFinite);
const axis=(basis,[x,y,z])=>add(add(scale(basis.right,x),scale(basis.up,y)),scale(basis.fwd,-z));

function orient(root,local){
  // bodyAxes returns the three columns of the quaternion rotation.
  const [x,y,z,w]=local.quat;
  const n=Math.hypot(x,y,z,w);
  const q=bodyAxes([w/n,x/n,y/n,z/n]);
  const right=unit(axis(root,q.fwd)),up=unit(axis(root,q.right)),fwd=scale(unit(axis(root,q.down)),-1);
  return {right,up,fwd,eye:add(root.eye,axis(root,local.pos))};
}

// The walker's collision cylinder has a 30 cm radius. Keep a little room
// for the outside eye and near plane. Apply one translation to both eyes,
// never clamp them separately or squeeze their physical separation.
export function restraint([x,y,z]){
  const k=Math.min(1,.22/Math.max(1e-9,Math.hypot(x,z)));
  return [x*k,clamp(y,-.65,.22),z*k];
}

export function walkView11(xr,base){
  if(!xr.origin||!tracked(xr.pose?.transform))return {...base,eyes:[]};
  const fwd=unit(base.fwd),right=unit(cross(fwd,base.lean));
  const root={eye:base.eye,right,up:unit(cross(right,fwd)),fwd};
  const head=inSeat(xr.pose.transform,xr.origin);
  const center=restraint(head.pos),shift=sub(center,head.pos);
  const middle=orient(root,{pos:center,quat:head.quat});
  const eyes=[];
  let tanX=0,tanY=0;
  for(const view of xr.pose.views||[]){
    const m=view.projectionMatrix;
    // Never mix a stale eye from an earlier frame with a fresh one.
    if(!tracked(view.transform)||!validLens(m))return {...base,eyes:[]};
    // XRView already includes head motion, eye offset and any lens cant.
    // Compose it with the walker's tangent frame, not the viewer pose.
    const local=inSeat(view.transform,xr.origin);
    local.pos=add(local.pos,shift);
    const eye=orient(root,local);
    const tx=(1+Math.abs(m[8]))/m[0],ty=(1+Math.abs(m[9]))/m[5];
    eyes.push({...eye,view,local,tx,ty,fov:2*Math.atan(ty)*DEG,aspect:tx/ty});
    // The center camera prepares visibility and shadows once. Cover the
    // union of the actual, possibly canted fields of view conservatively.
    for(const sx of [-1,1])for(const sy of [-1,1]){
      const ray=axis(eye,[(sx+m[8])/m[0],(sy+m[9])/m[5],-1]);
      const d=Math.max(.01,dot(ray,middle.fwd));
      tanX=Math.max(tanX,Math.abs(dot(ray,middle.right))/d);
      tanY=Math.max(tanY,Math.abs(dot(ray,middle.up))/d);
    }
  }
  return {...base,eye:middle.eye,fwd:middle.fwd,lean:middle.up,right:middle.right,eyes,
    fov:tanY?2*Math.atan(tanY)*DEG:90,aspect:tanY?tanX/tanY:1};
}

// Independent scratch cameras keep the walker's center camera, the live
// cockpit, and replay cameras untouched. WebXR owns the framebuffer.
const rigs=new WeakMap();
function rigFor(xr){
  if(!rigs.has(xr))rigs.set(xr,{
    sky:new THREE.PerspectiveCamera(),walk:new THREE.PerspectiveCamera(),
    ui:new THREE.PerspectiveCamera(),basis:new THREE.Matrix4(),
    right:new THREE.Vector3(),up:new THREE.Vector3(),back:new THREE.Vector3()
  });
  return rigs.get(xr);
}
function position(r,cam,point,right,up,fwd){
  cam.position.fromArray(point);
  cam.up.fromArray(up);
  r.basis.makeBasis(r.right.fromArray(right),r.up.fromArray(up),r.back.fromArray(fwd).negate());
  cam.quaternion.setFromRotationMatrix(r.basis).normalize();
  cam.updateMatrixWorld(true);
}
function lens(cam,e,n,f){
  cam.near=n;cam.far=f;cam.fov=e.fov;cam.aspect=e.aspect;
  cam.projectionMatrix.fromArray(e.view.projectionMatrix);
  layerDepth(cam.projectionMatrix.elements,n,f);
  cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
}

function opening(v,e,{open,near,enclosed}){
  const axes={right:e.right,up:e.up,fwd:e.fwd};
  if(enclosed){
    const wells=v.world.hallSky?.(e.eye,axes,e.fov,e.aspect);
    if(!wells?.length)return null;
    return wells.reduce((a,b)=>({x0:Math.min(a.x0,b.x0),y0:Math.min(a.y0,b.y0),
      x1:Math.max(a.x1,b.x1),y1:Math.max(a.y1,b.y1)}));
  }
  if(!open)return skyWindow(e.eye,axes,e.fov,e.aspect);
  return near?.skyWindow?near.skyWindow(e.eye,axes,e.fov,e.aspect):WHOLE;
}

// The visibility helpers work in a symmetric enclosing lens. Transform
// their result back into this actual lens, then into this eye's viewport.
// The ordinary desktop cut helper scales against a full render target.
function scissorFor(box,e,vp){
  const m=e.view.projectionMatrix;
  const x=u=>vp.width*((u-.5)*e.tx*m[0]+.5*(1-m[8]));
  const y=u=>vp.height*((u-.5)*e.ty*m[5]+.5*(1-m[9]));
  const a=clamp(Math.floor(x(box.x0))-2,0,vp.width),b=clamp(Math.ceil(x(box.x1))+2,0,vp.width);
  const c=clamp(Math.floor(y(box.y0))-2,0,vp.height),d=clamp(Math.ceil(y(box.y1))+2,0,vp.height);
  return b>a&&d>c?[vp.x+a,vp.y+c,b-a,d-c]:null;
}

function skyPass(ctx,v,view,e,vp,opts,rig,box,to=ctx.xr.target){
  if(!box)return;
  const clip=scissorFor(box,e,vp);
  if(!clip)return;
  const {renderer,earth,xr}=ctx,cam=rig.sky;
  const dir=x=>three(ringDirToSite(view.F,x));
  const shift=dir(sub(e.eye,view.eye));
  position(rig,cam,shift,dir(e.right),dir(e.up),dir(e.fwd));
  lens(cam,e,1e4,1e8);
  const at=ringToSite(view.F,e.eye);
  earth.update(cam,vp.height,sub(opts.rel([0,0,-RE]),shift),heightOf(at),three(opts.sunSite),v.toEcef);
  // Keep only celestial features in the far scene. The station and
  // observed airframe belong to the geometry passes with real depth.
  const hidden=[ctx.ring?.group,ctx.craft?.group].filter(g=>g?.visible&&g.parent===ctx.far);
  for(const g of hidden)g.visible=false;
  try{
    to.scissor.set(...clip);
    renderer.setRenderTarget(to);
    renderer.render(ctx.far,cam);
  }finally{
    for(const g of hidden)g.visible=true;
    to.scissor.copy(to.viewport);
    renderer.setRenderTarget(to);
  }
}

function worldSlice(renderer,world,cam){
  // WalkWorld normally does this in an identity check against the
  // desktop camera. An XR eye is separate, so do the cull explicitly.
  // The near/low material loan must last through BOTH eyes.
  if(world.camera!==cam)world.leaveOut?.(cam);
  renderer.render(world.scene,cam);
}

export function drawWalk11(ctx,v,view,opts){
  const {xr,renderer}=ctx,{layer,target}=xr;
  xr.drawn=false;
  const {world,stage}=v,{open,near,observed}=opts;
  const rig=rigFor(xr),cam=rig.walk,hud=rig.ui;
  const prior=renderer.getRenderTarget(),face=renderer.getActiveCubeFace?.(),level=renderer.getActiveMipmapLevel?.();
  const saved={viewport:target.viewport.clone(),scissor:target.scissor.clone(),test:target.scissorTest,
    clear:renderer.autoClear,shadows:renderer.shadowMap.autoUpdate,
    ringCamera:ctx.ring?.open?.camera,skyHeight:ctx.earth.viewportHeight};
  const visible=[world.band,world.outside,ctx.ring?.group].filter(Boolean).map(g=>[g,g.visible]);
  let count=0;
  try{
    if(ctx.ring?.open?.stereoCenter26){
      ctx.ring.open.stereoCenter26.fromArray(view.eye);ctx.ring.open.stereo26=true
    }
    renderer.autoClear=false;
    target.scissorTest=true;
    renderer.setRenderTargetFramebuffer(target,layer.framebuffer);
    const skyAxis=axis=>ecefToThree(inertialToEcef(axis,ctx.core.s.t),ctx.START.lat,ctx.START.lon);
    ctx.stars.update({x:skyAxis([1,0,0]),y:skyAxis([0,1,0]),z:skyAxis([0,0,1])},1);
    for(const e of view.eyes){
      const vp=layer.getViewport(e.view);
      if(!vp||vp.width<=0||vp.height<=0)continue;
      target.viewport.set(vp.x,vp.y,vp.width,vp.height);
      target.scissor.copy(target.viewport);
      renderer.setRenderTarget(target);
      renderer.clear(true,true,false);
      const box=opening(v,e,opts);
      const scene29=(vp,to)=>{
        skyPass(ctx,v,view,e,vp,opts,rig,box,to);
        position(rig,cam,e.eye,e.right,e.up,e.fwd);
        if(ctx.ring?.open)ctx.ring.open.camera=cam;
        lens(cam,e,.05,16000);
        if(open&&!observed)opts.beacon?.beforeWalk(renderer,cam,vp);
        if(observed&&open){
          // Depth for the arrival volume uses this eye's projection and
          // actual pixel origin. Consume it before the next eye reuses it.
          stage.arrival?.before(renderer,cam,vp);
        }
        for(const far of [true,false]){
          renderer.clearDepth();
          lens(cam,e,far?SPLIT:.05,far?16000:SPLIT+.5);
          if(!open||near)worldSlice(renderer,world,cam);
          if(!open)continue;
          stage.render(renderer,cam,far&&count===0);
          renderer.render(v.play.scene,cam);
          if(!far&&v.terminal&&lengthBelow(v.terminal.pose.at,e.eye,SPLIT))renderer.render(v.terminal.scene,cam);
        }
      };
      scene29(vp,target);
      if(ctx.mem29?.requested&&count===0&&ctx.mem29.walk){
        ctx.mem29.expose(renderer,cam,ctx.mem29.walk,vp,()=>{
          const q=renderer.getRenderTarget();
          scene29({x:0,y:0,width:q.width,height:q.height},q)
        })
      }
      const visor=ctx.service25?.active?ctx.service25.ui.group:xr.footUI?.scene;
      if(visor){
        hud.position.fromArray(e.local.pos);
        hud.quaternion.fromArray(e.local.quat).normalize();
        hud.updateMatrixWorld(true);
        lens(hud,e,.02,5);
        renderer.clearDepth();
        renderer.render(visor,hud);
      }
      count++;
    }
    xr.drawn=count>0;
  }finally{
    // Include the error path: scene.onAfterRender may not have run.
    target.viewport.copy(saved.viewport);target.scissor.copy(saved.scissor);target.scissorTest=saved.test;
    renderer.autoClear=saved.clear;renderer.shadowMap.autoUpdate=saved.shadows;
    renderer.setRenderTarget(prior,face,level);
    if(ctx.ring?.open){ctx.ring.open.camera=saved.ringCamera;ctx.ring.open.stereo26=false}
    ctx.earth.viewportHeight=saved.skyHeight;
    for(const [group,on] of visible)group.visible=on;
    if(world.left)while(world.left.length)world.left.pop().visible=true;
    world.near?.giveBack();world.low?.giveBack();
  }
}
function lengthBelow(a,b,limit){
  return Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])<limit;
}
