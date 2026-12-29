// Home, seen from one moving pair of eyes. Each window looks through to
// the shared outside world. Borrow the real sky and aircraft for the visit.
import {approach26} from './threshold26.js';
import * as T from 'three';
import {LunarView19} from './lunar-view19.js';
import {frame24,DistrictRing24,sky24} from './district24-horizon.js';
import {Vapor24} from './district24-vapor.js';
const V=(...v)=>new T.Vector3(...v);
const {sin,cos,max,min,hypot}=Math;

export class DistrictView24{
 constructor(ctx){
   this.ctx=ctx;this.v=new LunarView19(ctx);this.v.enter();
   this.vapor=new Vapor24(this.v.near);this.site=new T.Group();this.v.near.add(this.site);
   this.wheel=new DistrictRing24(ctx);this.city=this.wheel.scene;
   // Draw a private aircraft against the real buildings' depth, not on
   // top of a nearer tower. The court remains the near interior pass.
   this.city.add(ctx.craft.group,this.v.plumes.mesh,this.vapor.root);
   this.v.light.key.position.set(-31,37,40);this.v.light.key.intensity=2.52;
   this.v.light.fill.intensity=1.59;this.v.light.fill.color.setHex(0xcae5ff);
   this.v.light.fill.groundColor.setHex(0xebd4ac);
   this.sun=this.v.light.key.position.clone().normalize();
   this.v.near.fog=new T.FogExp2(0x597181,.00011);
 }
 displayShip(host,eye,time){
   const {v,ctx,frame}=this,pose=host.pass?.pose;
   this.vapor.root.visible=false;
   if(!pose){ctx.craft.group.visible=false;v.plumes.mesh.visible=false;ctx.fx.eyeDepth=false;return}
   const p=V(...frame.point(pose.at)),range=p.distanceTo(eye);
   const r=hypot(pose.at[0],pose.at[2]);
   const vector=a=>V(...frame.local(a));
   const b={f:vector(pose.fwd),u:vector(pose.up),r:vector(pose.right)};
   const up=vector([-pose.at[0]/r,0,-pose.at[2]/r]);
   if(ctx.craft?.uniforms?.uInspection26)ctx.craft.uniforms.uInspection26.value.w=0;
   const vehicle={alt:5000-r,moonAlt:5000-r,absoluteTime:host.pass.at,gear:pose.gear||0,
     throttle:pose.throttle||0,nozzle:(pose.nozzle||0)*Math.PI/180};
   if(range>12500){ctx.craft.group.visible=false;v.plumes.mesh.visible=false;ctx.fx.eyeDepth=false;return}
   v.vehicle({camera:'observer',pilotOutside:true},vehicle,eye.clone().sub(p),b,up,this.sun,this.dark,time);
   this.vapor.place(p.sub(eye),b,pose,host.pass.at)
 }
 draw(host,input,time,extras){
   const {ctx,v}=this,{xr,pipeline,renderer}=ctx;
   const a=host.area,s=a.s,look=a.view,dt=host.lastAdvance||0;
   if(this.location!==s.location){this.location=s.location;this.frame=frame24(s.location)}
   const hd=!!xr?.active;
   const camera=v.camera,eye=V(look.x,look.y,look.z);
   const yaw=look.yaw,pitch=hd?0:look.pitch;
   this.site.position.copy(eye).negate();
   camera.position.set(0,0,0);camera.up.set(0,1,0);
   camera.lookAt(V(sin(yaw)*cos(pitch),sin(pitch),-cos(yaw)*cos(pitch)));
   camera.aspect=ctx.camera.aspect;camera.fov=hd?xr.viewFov:a.pc?max(22,31/camera.aspect):min(99,53+max(0,1.38-camera.aspect)*36);
   if(!hd){
     const wide=min(100,max(60,360*Math.atan(Math.tan(37.5*Math.PI/180)/camera.aspect)/Math.PI));
     camera.fov+=(wide-camera.fov)*approach26(a)
   }
   ctx.ring.open.sites24.ppr=hd?920:renderer.domElement.height/(2*Math.tan(camera.fov*Math.PI/360));
   camera.near=1e4;camera.far=1e8;camera.updateProjectionMatrix();camera.updateMatrixWorld(true);
   const globe=sky24(ctx.core.s,this.frame,eye);
   v.skyView(globe,globe,globe.sun,globe.earth,globe.eclipse);
   this.wheel.place(this.frame,eye,camera,globe);
   this.sun.copy(globe.sun);this.dark=globe.eclipse;
   v.light.key.position.copy(this.sun);
   v.light.key.intensity=globe.eclipse?0:2.52;
   v.light.fill.intensity=globe.eclipse ? .84 : 1.59;
   ctx.ring.open.sites24.borrow(s.location,this.site,a,ctx.core.s.t,globe,dt,hd,hd?host.observer().ear:look);
   ctx.ring.open.paths26.borrow(s.location,this.site);
   ctx.ring.open.line26.borrow(s.location,this.site);
   this.displayShip(host,eye,time);
   host.ui.draw(host,camera,time*1000,extras);
   const near=.038,far=15400;
   if(hd)return xr.draw(v.far,[{scene:this.city,near:1.8,far},{scene:v.near,near,far}],camera,ctx.now);
   pipeline.eye=null;pipeline.render(()=>{
     renderer.render(v.far,camera);renderer.clearDepth();
     camera.near=1.8;camera.far=far;camera.updateProjectionMatrix();renderer.render(this.city,camera);renderer.clearDepth();
     camera.near=near;camera.far=far;camera.updateProjectionMatrix();renderer.render(v.near,camera)
   })
 }
 dispose(){
   this.vapor.dispose();
   this.wheel.dispose();this.site.removeFromParent();this.v.dispose()
 }
}
