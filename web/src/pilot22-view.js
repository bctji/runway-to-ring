// Flight instruments and the view out of the ship share one moving origin.
// The landing reticle is draped over actual height samples. SI. MIT.
import * as T from 'three';
import {practice21} from './reference21.js';
import {SurfaceView21} from './surface-view21.js';
import {siteSun21} from './lunar-view19.js';
import {create21,height21} from './moon21.js';
import {basis22} from './pilot22-ground.js';
import {EYE} from './craft-shape.js';
const V=(...a)=>new T.Vector3(...a);
const {sin,cos,PI,hypot,max,min}=Math;
const dir=a=>V(cos(a),0,-sin(a));
const paint=(color)=>new T.MeshBasicMaterial({color,side:T.DoubleSide,depthWrite:false,transparent:true,opacity:.94});
function targetRing(){
 const buffer=new T.BufferGeometry(),rings=[];
 const vertex=(r,a)=>[r*cos(a),r*sin(a)];
 function band(start,end,w,b,n){
  for(let i=0;i<n;i++){
   const a=start+(end-start)*i/n,c=start+(end-start)*(i+1)/n;
   const [p,q,r,s]=[vertex(w,a),vertex(b,a),vertex(b,c),vertex(w,c)];
   rings.push(p,q,r,p,r,s)
  }
 }
 for(let k=0;k<12;k++)band(k*PI/6+.04,(k+1)*PI/6-.04,12.36,12.72,10);
 for(let k=0;k<4;k++)band(k*PI/2-.017,k*PI/2+.017,9.9,14.6,4);
 band(0,PI*2,4.18,4.35,48);
 const pts=new T.BufferAttribute(new Float32Array(rings.length*3),3);
 buffer.setAttribute('position',pts);
 const material=paint('#ffd583'),ring=new T.Mesh(buffer,material);
 ring.name='Pilot aim point';ring.frustumCulled=false;ring.renderOrder=5;
 let previous='';
 return {ring,mark(s){
  const t=s.target,id=s.site+':'+t.x+':'+t.z;
  if(previous!==id){
   previous=id;
   rings.forEach(([dx,dz],k)=>{let x=t.x+dx,z=t.z+dz;pts.setXYZ(k,x,height21(x,z,s.site)+.18,z)});
   pts.needsUpdate=true
  }
  material.color.set(s.siteSurvey.hazard?'#ff583c':s.mode==='landed'?'#6efac2':'#ffbd41')
 },dispose(){ring.removeFromParent();buffer.dispose();material.dispose()}}
}
export class PilotView22 extends SurfaceView21{
 constructor(ctx){
  super(ctx);this.aim=targetRing();this.art.group.add(this.aim.ring)
 }
 dispose(){this.aim.dispose();super.dispose()}
 draw(host,input,time,extras){
  const {ctx,art,v,basis}=this,{renderer,xr,pipeline}=ctx,camera=v.camera,s=host.s;
  const demo=practice21[s.site],m=host.mission,r=demo.result;
  const a=Math.atan2(r.y-r.my,r.x-r.mx);
  const up=dir(a),right=V(0,1,0),front=up.clone().cross(right);
  basis.makeBasis(front,up,right);
  const site=(x,y,z)=>V(x,y,z).applyMatrix4(basis);
  const axes=basis22(s),F=V(...axes.f),U=V(...axes.u),R=V(...axes.r);
  const ship=V(s.x,s.y,s.z),body={f:site(...axes.f),u:site(...axes.u),r:site(...axes.r)};
  const c=cos(s.yaw),d=sin(s.yaw);
  const chase=host.camera==='chase',seat=host.camera==='cockpit',down=host.camera==='down';
  const localF=V(c,0,d),localR=V(-d,0,c);
  let eye,look,level;
  const portrait=xr?.active?1:max(1,1/ctx.camera.aspect);
  if(seat){
    eye=ship.clone().addScaledVector(F,EYE[0]).addScaledVector(U,EYE[1]);
    look=F.clone().addScaledVector(U,xr?.active?0:-.16);level=U
  }else if(chase){
    const offset=localF.clone().multiplyScalar(-38*portrait).addScaledVector(localR,13*portrait);
    offset.y=11+min(26,max(s.y-3,0)*.15);
    eye=ship.clone().add(offset);eye.y=max(eye.y,height21(eye.x,eye.z,s.site)+4);
    const b=min(.19,14/max(1,Math.hypot(s.x-s.target.x,s.z-s.target.z)));
    look=ship.clone().lerp(V(s.target.x,s.siteSurvey.ground,s.target.z),b).sub(eye);
    level=V(0,1,0)
  }else if(down){
    eye=ship.clone().addScaledVector(localF,1.25);
    eye.y=Math.max(s.y-2.43,height21(s.x,s.z,s.site)+.38);
    level=localF;look=V(0,-1,0)
  }else{
    const target=V(s.target.x,s.siteSurvey.ground,s.target.z);
    const middle=target.clone().lerp(ship,.61);
    const size=max(84*portrait,hypot(ship.x-target.x,ship.z-target.z)*1.79*portrait);
    eye=V(middle.x,max(s.y,0)+size,middle.z);look=V(0,-1,0);level=V(1,0,0)
  }
  camera.aspect=ctx.camera.aspect;
  camera.fov=xr?.active?xr.viewFov:seat?72:down?86:61;
  camera.position.set(0,0,0);camera.up.copy(level).applyMatrix4(basis);
  camera.lookAt(look.applyMatrix4(basis));camera.updateMatrixWorld(true);
  const viewer=eye.clone().applyMatrix4(basis),sun=siteSun21(demo,r);
  // Preserve the true inertial view from the hold, not an invented second Moon.
  const earth=V(-r.x,0,r.y).addScaledVector(up,3).sub(viewer);
  camera.near=1e4;camera.far=1e8;camera.updateProjectionMatrix();
  const absoluteTime=(host.mark?.epoch||0)+(host.mark?.t||r.t)+s.elapsed;
  const state={...r,absoluteTime,prop:s.prop,dv:s.dv,gear:s.gear,groundAlt:s.y-3,
   moonAlt:s.y,moonRadial:s.vy,throttle:s.throttle,nozzle:s.nozzle,gimbalPitch:s.gimbalPitch,gimbalYaw:s.gimbalYaw,compress:s.compress};
  v.skyView(m,state,sun,earth,false);
  const globe=ctx.earth.mesh,original=globe.visible;
  v.light.key.position.copy(sun);v.light.fill.position.copy(up);v.light.fill.intensity=.25;
  // The overhead strip and the three cockpit screens sample the very
  // same instrument state, even halfway through a rapid Guard burn.
  host.ui.draw(s,camera,time*1000,extras);
  state.glass22=host.ui.version;
  state.groundAlt=host.ui.reading?.agl??state.groundAlt;
  v.vehicle({camera:host.camera},state,viewer.clone().sub(ship.clone().applyMatrix4(basis)),body,up,sun,false,time);
  if(down){ctx.craft.group.visible=false;v.plumes.mesh.visible=false;ctx.fx.eyeDepth=false}
  const ground=host.props?{...host.props}:(this.sceneData??=create21(s.site));
  Object.assign(ground,{x:s.x,y:s.y,z:s.z,yaw:s.yaw,elapsed:s.elapsed,mode:'flight',grounded:false,thrust:0});
  art.group.quaternion.setFromRotationMatrix(basis);art.group.position.copy(viewer).negate();
  this.outpost.draw(art,host.station,ground,s.elapsed,0,{immersive:!!xr?.active,low:ctx.quality.tier==='low',eye:eye.toArray(),sun:[sun.dot(front),sun.dot(up),sun.dot(right)],
   replay:true,plume:s.throttle,pitch:s.pitch,yaw:s.yaw,roll:s.roll,nozzle:s.nozzle,ship:ship.toArray()});
  this.aim.mark(s);
  this.aim.ring.visible=s.mode!=='crashed';
  const near=seat?.042:down?.095:.27,far=max(4200,hypot(...eye.toArray())+3700);
  try{
    if(!r.earthVisible)globe.visible=false;
    if(xr?.active)return xr.draw(v.far,[{scene:v.near,near,far}],camera,ctx.now);
    pipeline.eye=null;pipeline.render(()=>{
     renderer.render(v.far,camera);renderer.clearDepth();
     camera.near=near;camera.far=far;camera.updateProjectionMatrix();renderer.render(v.near,camera)
    })
  }finally{globe.visible=original}
 }
}
