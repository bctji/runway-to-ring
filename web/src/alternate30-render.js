// A synchronized view in the live Ring. The cyan trace borrows the real
// craft geometry and has its own, short-lived skeleton. It has no light,
// effects, sound, occupancy or collision object and is never a pilot.
import * as T from 'three';
import {EYE,SKELETON,REST,poseAll} from './craft-shape.js';
import {track27} from './beacon27-geometry.js';
import {frame24} from './district24-horizon.js';
import {path26} from './path26.js';
import {RING} from './core.js';
import {validLens30} from './alternate30-track.js';

const {sin,cos,PI,hypot,abs,max,min}=Math;
const V=(...v)=>new T.Vector3(...v);
const Y=V(0,1,0);
const from=a=>V(...a);
const unit=a=>from(a).normalize();

// The first seven values are the actual left-eye optics after the game's
// head/seat transform. Keep the four asymmetric projection coefficients
// across later headset or aspect changes. Earlier records retain their FOV.
export function optics30(camera){
 if(!camera?.projectionMatrix||!camera?.matrixWorld)return;
 const p=camera.projectionMatrix.elements,m=camera.matrixWorld;
 const o=[...V().setFromMatrixPosition(m).toArray(),...new T.Quaternion().setFromRotationMatrix(m).normalize().toArray(),
   p[0],p[5],p[8],p[9]];
 if(validLens30({optics30:o}))return o
}
export function project30(camera,n,f,lens=null){
 camera.near=n;camera.far=f;camera.updateProjectionMatrix();
 const o=lens?.optics30;
 if(!o)return;
 const p=camera.projectionMatrix.elements;
 p[0]=o[7];p[5]=o[8];p[8]=o[9];p[9]=o[10];
 camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
}
export function shutterEye30(memory,area,w,h){
 const l=memory.lens,eye=area.view;
 const p=V(eye.x,eye.y,eye.z),camera=new T.PerspectiveCamera(l?.fov||69,w/h,1.8,15400);
 const yaw=l?.yaw??eye.yaw,tilt=l?.pitch??eye.pitch;
 if(l?.optics30){
   camera.position.fromArray(l.optics30);camera.quaternion.fromArray(l.optics30,3).normalize()
 }else camera.lookAt(V(sin(yaw)*cos(tilt),sin(tilt),-cos(yaw)*cos(tilt)));
 project30(camera,1.8,15400,l);camera.updateMatrixWorld(true);
 return {eye:p,camera,frame:frame24(memory.site)}
}
export function inFrame30(view,pose){
 if(!pose)return false;
 const {eye,camera,frame}=view;
 const p=from(frame.point(pose.at)).sub(eye).project(camera);
 if(abs(p.x)>1||abs(p.y)>1||abs(p.z)>1)return false;
 const ear=eye.clone().add(camera.position);
 return !!track27(pose,{ear,frame})?.visible
}

// Aircraft and Gateway cameras stay in the selected site's tangent frame.
// This preserves the very same curved surface, city, roof, horizon and Earth.
// No angle can assign the observer's body to an airborne coordinate.
function mount(eye,fwd,up,yaw,pitch){
 const r=fwd.clone().cross(up).normalize();
 const u=r.clone().cross(fwd).normalize();
 const dir=fwd.multiplyScalar(cos(yaw)).addScaledVector(r,sin(yaw)).normalize();
 const side=dir.clone().cross(u).normalize();
 dir.multiplyScalar(cos(pitch)).addScaledVector(u,sin(pitch)).normalize();
 return {eye,dir,up:side.cross(dir).normalize()}
}
export function angleMount30(kind,frame,q,yaw=0,pitch=0,headset=false){
 if(kind==='gateway'){
   const p=path26('gateway')[0],a=p.s/RING.floor,r=RING.floor-1.65;
   const eye=from(frame.point([r*sin(a),p.c,r*cos(a)]));
   const up=unit(frame.local([-sin(a),0,-cos(a)]));
   const v=mount(eye,unit(frame.local([0,-1,0])),up,yaw,(headset?0:.11)+pitch);
   return {...v,fov:66}
 }
 if(!q||kind!=='chase'&&kind!=='cockpit')return null;
 const convert=v=>unit(frame.local(v));
 const f=convert(q.fwd),u=convert(q.up),r=convert(q.right),at=from(frame.point(q.at));
 if(kind==='cockpit'){
   const eye=at.clone().addScaledVector(f,EYE[0]).addScaledVector(u,EYE[1]).addScaledVector(r,EYE[2]);
   const v=mount(eye,f,u,yaw,pitch-(headset?0:.113));
   return {...v,fov:72,cockpit:true}
 }
 const eye=at.clone().addScaledVector(f,-54).addScaledVector(u,14).addScaledVector(r,-10);
 const v=mount(eye,at.sub(eye).normalize(),u,yaw,pitch);
 return {...v,fov:57}
}
export function viewAxes30(mount,frame){
 const {eye,dir,up}=mount;
 const ear=frame.ring(eye),r=dir.clone().cross(up).normalize();
 return {ear,right:frame.vector(r)}
}

export class Trace30{
 constructor(scene,craft){
   const base=craft.mesh;
   const material=new T.MeshBasicMaterial({
     color:0x53f7ec,transparent:true,opacity:.38,depthWrite:false,depthTest:true,
     side:T.FrontSide,toneMapped:false,fog:false,polygonOffset:true,polygonOffsetFactor:-.25,polygonOffsetUnits:-.5
   });
   // Rim highlights preserve the silhouette even over bright clouds.
   material.onBeforeCompile=shader=>{
     shader.vertexShader='varying float rim30;\n'+shader.vertexShader.replace('#include <project_vertex>',
       '#include <project_vertex>\nrim30=pow(1.0-abs(dot(normalize(normalMatrix * normal),normalize(-mvPosition.xyz))),2.0);');
     shader.fragmentShader='varying float rim30;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',
       'diffuseColor.a += .44 * rim30; outgoingLight = mix(outgoingLight,vec3(.68,1.,1.),rim30);\n#include <opaque_fragment>');
   };
   material.userData.must=true;
   const g=this.mesh=new T.SkinnedMesh(base.geometry,material);
   g.name='Zero-One · recorded reference';
   const skeleton=this.skeleton=new T.Skeleton(SKELETON.map(()=>new T.Bone()),SKELETON.map(()=>new T.Matrix4()));
   skeleton.update=()=>{};skeleton.computeBoneTexture();
   g.bindMode=T.DetachedBindMode;g.bind(skeleton,new T.Matrix4());
   g.castShadow=g.receiveShadow=false;
   g.frustumCulled=false;g.renderOrder=4;g.visible=false;
   scene.add(g)
 }
 place(frame,eye,p){
   const mesh=this.mesh;
   mesh.visible=false;
   if(!p||!track27(p,{ear:eye,frame})?.visible)return false;
   const at=from(frame.point(p.at)).sub(eye);
   if(at.length()<16)return false;
   const v=q=>from(frame.local(q));
   mesh.position.copy(at);
   mesh.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(v(p.fwd),v(p.up),v(p.right)));
   const pose={...REST,gear:p.gear||0,jet:p.jet||0,swivel:(p.nozzle||0)*PI/180,lever:p.throttle||0,aboard:1};
   const bones=poseAll(pose,null),m=new T.Matrix4();
   for(let i=0;i<bones.length;i++)m.set(...bones[i],0,0,0,1).toArray(this.skeleton.boneMatrices,16*i);
   this.skeleton.boneTexture.needsUpdate=true;
   mesh.visible=true;
   return true
 }
  placeSite31(at,fwd,up,right,p){
    const m=this.mesh;m.position.set(...at);
    m.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(V(...fwd),V(...up),V(...right)));
    const bones=poseAll({...REST,gear:p.gear,swivel:p.nozzle*PI/180,lever:p.lever,aboard:1},null);
    const q=new T.Matrix4();
    for(let i=0;i<bones.length;i++)q.set(...bones[i],0,0,0,1).toArray(this.skeleton.boneMatrices,16*i);
    this.skeleton.boneTexture.needsUpdate=true;m.visible=true
  }
 dispose(){
   this.mesh.removeFromParent();
   this.mesh.material.dispose();this.skeleton.dispose()
 }
}

// Replay glass reads only the observed body. A later live pilot's power,
// equipment pages or navigation state must not be visible in this cockpit.
export function readings30(p,t){
 const [x,,z]=p.at,r=hypot(x,z),u=r?[ -x/r,0,-z/r ]:[0,1,0];
 const vertical=v=>v[0]*u[0]+v[1]*u[1]+v[2]*u[2];
 return {t,height:RING.floor-r,speed:p.speed,
   climb:vertical(p.velocity),mach:p.inAir?p.mach:null,power:p.throttle,
   pitch:Math.asin(max(-1,min(1,vertical(p.fwd)))),roll:Math.atan2(-vertical(p.right),vertical(p.up)),
   nozzle:p.nozzle,gear:p.gear}
}
export class ReplayPanel30{
 constructor(){
   const canvas=this.canvas=document.createElement('canvas');
   canvas.width=960;canvas.height=278;
   const texture=this.texture=new T.CanvasTexture(canvas);
   texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4;
 }
 draw(craft,p,t){
   const a=readings30(p,t),tex=this.texture;
   if(craft.uniforms.uPanel.value!==tex)this.original=craft.uniforms.uPanel.value;
   this.craft=craft;craft.uniforms.uPanel.value=tex;
   craft.uniforms.uGlow.value[5]=1.5;
   const key=[t,a.pitch,a.roll,a.speed,a.height,a.power,a.gear,a.nozzle].join(':');
   if(this.key===key)return;
   this.key=key;
   const g=this.canvas.getContext('2d'),cyan='#84e5e7',white='#ecffff',gold='#ffc472',green='#77f6bd';
   const write=(x,y,s,size=27,col=white,max=270)=>{
     g.font='600 '+size+'px Consolas, monospace';g.fillStyle=col;g.textAlign='center';g.fillText(s,x,y,max)
   };
   const value=(n,d=0)=>Number.isFinite(n)?n.toFixed(d):'—';
   const line=(x,y,w,h,color)=>{g.fillStyle=color;g.fillRect(x,y,w,h)};
   const bar=(y,k,c)=>{line(42,y,234,7,'#173a49');line(42,y,234*min(1,max(0,k)),7,c)};
   line(0,0,960,278,'#061624');
   line(319,11,2,253,'#27717d');line(639,11,2,253,'#27717d');
   write(160,42,'01  /  T+'+value(t,2),23,cyan);
   write(160,103,value(a.power*100,1)+' %',46,green);
   bar(124,a.power,green);
   write(160,186,value(a.nozzle,1)+'°',33,white);
   write(160,226,'▼   '+value(a.gear*100)+' %',24,gold);
   bar(243,a.gear,gold);
   const deg=180/PI;
   g.save();g.translate(480,138);g.beginPath();g.arc(0,0,109,0,2*PI);g.clip();
   g.rotate(-a.roll);g.translate(0,a.pitch*104);
   line(-350,-350,700,350,'#246492');line(-350,0,700,350,'#735035');
   for(let j=-8;j<=8;j++){
     const w=j===0?220:j%2?34:65;
     line(-w/2,j*18-1,w,2,j===0?white:'#b2c9cb')
   }
   g.restore();
   line(397,136,63,5,gold);line(500,136,63,5,gold);line(473,132,14,12,gold);
   write(480,25,value(a.roll*deg,1)+'°',20,white);
   write(480,265,value(a.pitch*deg,1)+'°',20,white);
   write(800,44,'M  '+value(a.mach,2),25,cyan);
   write(800,114,value(a.speed,1)+' m/s',38,green);
   line(680,140,240,2,'#27717d');
   write(800,189,value(a.height,1)+' m',33,white);
   write(800,244,(a.climb>=0?'↑ ':'↓ ')+value(abs(a.climb),2)+' m/s',26,gold);
   tex.needsUpdate=true
 }
 release(){
   const u=this.craft?.uniforms?.uPanel;
   if(u?.value===this.texture)u.value=this.original;
   this.craft=null
 }
 dispose(){this.release();this.texture.dispose()}
}
