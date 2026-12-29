// Home, seen from one moving pair of eyes. Each window looks through to
// the shared outside world. Borrow the real sky and aircraft for the visit.
import {approach26} from './threshold26.js';
import * as T from 'three';
import {LunarView19} from './lunar-view19.js';
import {frame24,DistrictRing24,sky24} from './district24-horizon.js';
import {Trace30,project30,ReplayPanel30} from './alternate30-render.js';
import {AircraftView30,bodyReading30} from './alternate30-body.js';
import {Vapor24} from './district24-vapor.js';
const V=(...v)=>new T.Vector3(...v);
const {sin,cos,max,min,hypot}=Math;

export class DistrictView24{
 constructor(ctx){
   this.ctx=ctx;this.v=new LunarView19(ctx);this.v.enter();
   this.vapor=new Vapor24(this.v.near);this.site=new T.Group();this.v.near.add(this.site);
   this.wheel=new DistrictRing24(ctx);this.city=this.wheel.scene;
   this.finder=null;
   // Draw a private aircraft against the real buildings' depth, not on
   // top of a nearer tower. The court remains the near interior pass.
   this.city.add(ctx.craft.group,this.v.plumes.mesh,this.vapor.root);
   this.v.light.key.position.set(-31,37,40);this.v.light.key.intensity=2.52;
   this.v.light.fill.intensity=1.59;this.v.light.fill.color.setHex(0xcae5ff);
   this.v.light.fill.groundColor.setHex(0xebd4ac);
   this.sun=this.v.light.key.position.clone().normalize();
   this.v.near.fog=new T.FogExp2(0x597181,.00011);
 }
 frameTarget27(host,eye){
   const f=this.ctx.ferry27,b=host.beacon,t=b?.track;
   if(this.finder)this.finder.visible=false;
   if(host.album?.request||!f?.focus||!f.airborne||!t?.visible||t.range>12000||!this.ctx.xr?.active||
      !t.local||host.paused||host.hidden||host.area.sheltered||host.pass.playing)return;
   if(!this.finder){
     const points=[];
     for(const i of [-1,1])for(const j of [-1,1]){
       points.push(V(i,j,0),V(i*.60,j,0),V(i,j,0),V(i,j*.60,0))
     }
     const m=new T.LineBasicMaterial({color:0xffd17e,transparent:true,opacity:.9,depthWrite:false,toneMapped:false});
     this.finder=new T.LineSegments(new T.BufferGeometry().setFromPoints(points),m);
     this.finder.name='Zero-One · visual acquisition';
     this.city.add(this.finder);
   }
   const o=host.observer().ear;
   this.finder.position.set(o.x-eye.x,o.y-eye.y,o.z-eye.z).add(V(...t.local));
   this.finder.lookAt(0,0,0);
   this.finder.scale.setScalar(max(23,t.range*.030));
   this.finder.visible=true;
 }
 displayShip(host,eye,time){
   const {v,ctx,frame}=this,pose=host.pass?.pose;
   this.vapor.root.visible=false;
   if(!pose||!host.mount30?.cockpit)this.instruments30?.release();
   if(host.airframe30&&pose&&!host.mount30?.cockpit){
     this.flight30??=new AircraftView30(ctx);
     const body=bodyReading30(pose,host.record29.clock,host.airframe30);
     this.flight30.display(this,eye,body);
     return
   }
   this.flight30?.hide();
   if(host.beacon&&!host.pass?.playing){host.beacon.draw(this,eye,time);return}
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
   if(host.mount30?.cockpit){
     this.instruments30??=new ReplayPanel30();
     this.instruments30.draw(ctx.craft,pose,time)
   }
   this.vapor.place(p.sub(eye),b,pose,host.pass.at)
 }
 draw(host,input,time,extras){
   const {ctx,v}=this,{xr,pipeline,renderer}=ctx;
   const a=host.area,s=a.s,look=a.view,dt=host.lastAdvance||0;
   if(this.location!==s.location){this.location=s.location;this.frame=frame24(s.location)}
   const still=host.shutter30,mount=host.mount30,hd=!!xr?.active&&!still;
   const camera=v.camera,eye=still?.eye??mount?.eye??V(look.x,look.y,look.z);
   const yaw=look.yaw,pitch=hd?0:look.pitch;
   // A detached aircraft view sees the hotel from outside. Its exterior
   // shares the aircraft depth pass, so it cannot overlay the cockpit.
   const parent=mount?this.city:v.near;
   if(this.site.parent!==parent)parent.add(this.site);
   this.site.position.copy(eye).negate();
   camera.position.set(0,0,0);camera.up.set(0,1,0);
   camera.lookAt(V(sin(yaw)*cos(pitch),sin(pitch),-cos(yaw)*cos(pitch)));
   camera.aspect=ctx.camera.aspect;camera.fov=hd?xr.viewFov:a.pc?max(22,31/camera.aspect):min(99,53+max(0,1.38-camera.aspect)*36);
   if(!hd&&ctx.ferry27?.active&&!a.sheltered)camera.fov=ctx.ferry27.zoom?26:Math.max(69,camera.fov);
   if(!hd){
     const wide=min(100,max(60,360*Math.atan(Math.tan(37.5*Math.PI/180)/camera.aspect)/Math.PI));
     camera.fov+=(wide-camera.fov)*approach26(a);
     if(host.lens29)camera.fov=host.lens29.fov
   }
   ctx.ring.open.sites24.ppr=hd?920:(still?.height??renderer.domElement.height)/(2*Math.tan(camera.fov*Math.PI/360));
   if(mount){
     camera.up.copy(mount.up);camera.lookAt(mount.dir);
     if(!hd)camera.fov=mount.fov
   }
   if(still){
     camera.position.copy(still.camera.position);camera.quaternion.copy(still.camera.quaternion);
     camera.fov=still.camera.fov;camera.aspect=still.camera.aspect
   }
   project30(camera,1e4,1e8,still&&host.lens29);camera.updateMatrixWorld(true);
   const stamp=host.record29?.clock??ctx.core.s;
   const globe=sky24(stamp,this.frame,eye);
   v.skyView(globe,globe,globe.sun,globe.earth,globe.eclipse);
   this.wheel.place(this.frame,eye,camera,globe,host.record29);
   this.sun.copy(globe.sun);this.dark=globe.eclipse;
   v.light.key.position.copy(this.sun);
   v.light.key.intensity=globe.eclipse?0:2.52;
   v.light.fill.intensity=globe.eclipse ? .84 : 1.59;
   ctx.ring.open.sites24.borrow(s.location,this.site,a,stamp.t,globe,dt,hd,mount?.eye??(hd?host.observer().ear:look));
   ctx.ring.open.paths26.borrow(s.location,this.site);
   ctx.ring.open.line26.borrow(s.location,this.site);
   this.displayShip(host,eye,host.record29?stamp.t:time);
   if(this.trace30&&this.trace30.mesh.geometry!==ctx.craft.mesh?.geometry){
     this.trace30.dispose();this.trace30=null
   }
   if(host.trace30&&ctx.craft.mesh)this.trace30??=new Trace30(this.city,ctx.craft);
   this.trace30?.place(this.frame,eye,host.trace30);
   if(still){
     still.draw(()=>{
       renderer.render(v.far,camera);renderer.clearDepth();
       project30(camera,1.8,15400,host.lens29);renderer.render(this.city,camera);renderer.clearDepth();
       project30(camera,.038,15400,host.lens29);renderer.render(v.near,camera)
     });
     return
   }
   this.frameTarget27(host,eye);
   host.ui.draw(host,camera,time*1000,extras);
   const near=.038,far=15400;
   const nearCity=mount?.cockpit ? .042 : mount ? .42 : 1.8;
   if(hd)return xr.draw(v.far,[{scene:this.city,near:nearCity,far},{scene:v.near,near,far}],camera,ctx.now);
   pipeline.eye=null;pipeline.render(()=>{
     renderer.render(v.far,camera);renderer.clearDepth();
     camera.near=nearCity;camera.far=far;camera.updateProjectionMatrix();renderer.render(this.city,camera);renderer.clearDepth();
     camera.near=near;camera.far=far;camera.updateProjectionMatrix();renderer.render(v.near,camera)
   });
   if(host.album?.request)host.album.expose(renderer,null,null,camera)
 }
 dispose(){
   if(this.finder){this.finder.removeFromParent();this.finder.geometry.dispose();this.finder.material.dispose()}
   this.flight30?.dispose();this.instruments30?.dispose();this.trace30?.dispose();this.vapor.dispose();
   this.wheel.dispose();this.site.removeFromParent();this.v.dispose()
 }
}
