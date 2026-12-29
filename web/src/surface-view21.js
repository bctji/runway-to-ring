// The existing lunar sky and craft, rendered from a tracked local ground observer. MIT.
import * as T from 'three';
import {StationView23} from './station23-view.js';
import {MoonArt21} from './moon-art21.js';
import {basis22} from './pilot22-ground.js';
import {atFilm21} from './descent21.js';
import {LunarView19,siteSun21} from './lunar-view19.js';
import {surfaceLens29,framing29} from './memory29-moon-lens.js';
const V=(...a)=>new T.Vector3(...a);
const orientation=(a)=>V(Math.cos(a),0,-Math.sin(a));
export class SurfaceView21{
 constructor(ctx){
  this.ctx=ctx;
  this.v=new LunarView19(ctx);this.v.enter();
  this.art=new MoonArt21();this.v.near.add(this.art.group);
  this.basis=new T.Matrix4();this.outpost=new StationView23();
 }
 dispose(){this.outpost.dispose();this.art.group.removeFromParent();this.art.dispose();this.v.dispose()}
 draw(host,input,time,extras){
  const {ctx,v,art}=this,{renderer,xr,pipeline}=ctx,camera=v.camera;
  const observation=host.observation29;
  const m=host.mission,r=m.result,s=observation?.ground??host.station?.location()??host.s;
  const up=orientation(Math.atan2(r.y-r.my,r.x-r.mx)),right=V(0,1,0),front=up.clone().cross(right);
  const basis=this.basis.makeBasis(front,up,right);
  const position=(x,y,z)=>V(x,y,z).applyMatrix4(basis);
  const lens=observation?.lens??surfaceLens29(ctx,s,host.station?.occupied,input);
  const eye=lens.eye.clone().applyMatrix4(basis);
  framing29(camera,lens,ctx);
  camera.position.set(0,0,0);camera.up.copy(lens.up).applyMatrix4(basis);
  camera.lookAt(lens.look.clone().applyMatrix4(basis));camera.updateMatrixWorld(true);
  camera.near=1e4;camera.far=1e8;camera.updateProjectionMatrix();
  const sun=observation?.sun??siteSun21(m,r),earth=V(-r.x,0,r.y).addScaledVector(up,3).sub(eye);
  v.skyView(m,r,sun,earth,false);
  // Terrain self-occludes the true far-side direction. Also suppress the far disc
  // below the geometric horizon so a low-detail terrain edge can never leak it.
  const earthMesh=ctx.earth.mesh,was=earthMesh.visible;
  v.light.key.position.copy(sun);v.light.fill.position.copy(up);v.light.fill.intensity=.25;
  const film=observation?.pose??atFilm21(host.film,host.replayTime);
  const pose=film||{x:0,y:3,pitch:0,nozzle:Math.PI/2,throttle:0,gear:1};
  const vacant=observation?.vacant;
  if(vacant||observation?.camera==='down'){
    ctx.craft.group.visible=false;v.plumes.mesh.visible=false;ctx.fx.eyeDepth=false
  }else{
    const ship=position(pose.x,pose.y,pose.z||0),axes=basis22({yaw:pose.yaw||0,pitch:pose.pitch,roll:pose.roll||0});
    const body={f:position(...axes.f),u:position(...axes.u),r:position(...axes.r)};
    const state={...r,gimbalPitch:pose.gimbalPitch,gimbalYaw:pose.gimbalYaw,moonAlt:pose.y,nozzle:pose.nozzle,throttle:pose.throttle,gear:pose.gear};
    v.vehicle({camera:observation?.camera??'chase',pilotOutside:!observation?.camera},state,eye.clone().sub(ship),body,up,sun,false,time)
  }
  art.group.quaternion.setFromRotationMatrix(basis);art.group.position.copy(eye).negate();
  // A vacant site has no access ladder, thrust or aircraft shadow.
  this.outpost.draw(art,host.station,s,s.elapsed,host.delta23||0,{immersive:!!xr?.active,low:ctx.quality.tier==='low',seat:s.mode==='rover',eye:lens.eye.toArray(),
    sun:[sun.dot(front),sun.dot(up),sun.dot(right)],vacant,replay:!!film,plume:vacant?0:pose.throttle,pitch:pose.pitch,yaw:pose.yaw,roll:pose.roll,nozzle:pose.nozzle,
    ship:[pose.x,pose.y,pose.z||0]});
  host.ui?.draw(s,camera,time*1000,extras);
  const slices=[{scene:v.near,near:lens.near,far:lens.far}];
  try{
   if(r.earthVisible===false)earthMesh.visible=false;
   if(xr?.active)return xr.draw(v.far,slices,camera,ctx.now);
   pipeline.eye=null;
   pipeline.render(()=>{
    renderer.render(v.far,camera);renderer.clearDepth();camera.near=lens.near;camera.far=lens.far;
    camera.updateProjectionMatrix();renderer.render(v.near,camera)
   })
  }finally{earthMesh.visible=was}
 }
}
