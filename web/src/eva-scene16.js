// Continuous, stereo depth for tether and destination hardware. Geometry
// is local to each piece, even though the station is 10 km across. MIT.
import * as T from 'three';
import {sockets16,post16} from './eva-world16.js';
import {add,sub,unit,length,scale} from './frames.js';
const colors={gold:0xffbf42,mint:0x69ffcc,blue:0x2489ff,white:0xebfbff,hot:0xff5e42,steel:0x425468,black:0x112031};
const vec=a=>new T.Vector3(...a);
const Y=new T.Vector3(0,1,0),Z=new T.Vector3(0,0,1);
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const along=(mesh,a,b,r)=>{
 const d=vec(b).sub(vec(a)),n=d.length();
 mesh.visible=n>.001;if(!mesh.visible)return;
 mesh.position.copy(vec(a)).addScaledVector(d,.5);mesh.scale.set(r,n,r);
 mesh.quaternion.setFromUnitVectors(Y,d.normalize());
};
export class EvaScene16 {
 constructor(scene){
   this.root=new T.Group();this.root.name='EVA · live navigation';scene.add(this.root);
   this.root.visible=false;
   const mat=(color)=>new T.MeshBasicMaterial({color:colors[color],toneMapped:false});
   const mesh=(geometry,name,parent=this.root)=>{
     const m=new T.Mesh(geometry,mat(name));parent.add(m);return m;
   };
   const ring=(r,s,name,parent)=>mesh(new T.TorusGeometry(r,s,6,32),name,parent);
   const cyl=(name,parent)=>mesh(new T.CylinderGeometry(1,1,1,8),name,parent);
   this.eyes=sockets16.map(a=>{
     const g=new T.Group();this.root.add(g);g.name=a.name;
     const foot=post16(a.s,a.c,a.foot-.1);
     const socket=ring(.19,.051,'gold',g),inset=ring(.13,.016,'black',g);
     const stem=cyl('steel',g),band=cyl('gold',g);
     const d=vec(a.p).sub(vec(foot)).normalize();
     along(stem,foot,vec(a.p).addScaledVector(d,-.11).toArray(),.066);
     along(band,vec(foot).addScaledVector(d,.17).toArray(),vec(foot).addScaledVector(d,.28).toArray(),.076);
     socket.position.copy(vec(a.p));inset.position.copy(socket.position);
     const home=post16(2618+Math.round((a.s-2618)/400)*400,0,a.h);
     const n=vec(home).sub(socket.position).normalize();
     socket.quaternion.setFromUnitVectors(Z,n);inset.quaternion.copy(socket.quaternion);
     const tag=ring(.44,.03,'mint',g);tag.position.copy(socket.position);
     return {g,socket,tag,a};
   });
   this.line=cyl('gold');this.tip=mesh(new T.SphereGeometry(.072,10,6),'white');
   this.laser=cyl('mint');
   this.pad=new T.Group();this.root.add(this.pad);
   ring(2.45,.047,'mint',this.pad);ring(2.20,.026,'white',this.pad);
   for(let i=0;i<12;i++){
     const mark=mesh(new T.BoxGeometry(.1,.38,.035),i%3?'white':'mint',this.pad);
     const a=Math.PI*i/6;mark.position.set(Math.sin(a)*2.6,Math.cos(a)*2.6,0);mark.rotation.z=-a;
   }
   this.gate=ring(1,.055,'blue');this.velocity=ring(1,.095,'mint');
   this.target=ring(1,.054,'white');
   this.shadow=mesh(new T.CircleGeometry(.47,16),'black');
   this.shadow.material.transparent=true;this.shadow.material.opacity=.44;
   this.shadow.material.depthWrite=false;
 }
 marker(mark,dir,eye,at,radius){
   mark.visible=!!dir&&length(dir)>.18;
   if(!mark.visible)return;
   const u=unit(dir);mark.position.copy(vec(add(eye,scale(u,at))));
   mark.quaternion.setFromUnitVectors(Z,vec(u));mark.scale.setScalar(radius);
 }
 draw(e,view){
   this.root.visible=!!e?.active;
   if(!this.root.visible)return;
   const o=e.pack.o,d=e.target(),dist=length(sub(d.p,o.p));
   for(const {g,socket,tag,a} of this.eyes){
     const gap=length(sub(a.p,o.p));g.visible=gap<105;if(!g.visible)continue;
     tag.visible=gap<35.4&&!o.line&&!e.assist&&!o.broken;
     tag.lookAt(...view.eye);tag.scale.setScalar(e.hit?.name===a.name?1.4:1);
     const tint=e.hit?.name===a.name?(e.hit.blocked?'hot':'mint'):'gold';
     socket.material.color.setHex(colors[tint]);tag.material.color.setHex(colors[tint]);
   }
   const shot=e.shot;
   let tip=o.anchor;
   if(!tip&&shot)tip=add(shot.start,scale(sub(shot.p,shot.start),clamp(shot.age*65/shot.range,0,1)));
   this.tip.visible=this.line.visible=!!tip;
   if(tip){
     this.tip.position.set(...tip);
     along(this.line,o.harness,tip,.013);
     this.line.material.color.setHex(o.snag||o.tension>1600?colors.hot:colors.gold);
   }
   this.laser.visible=!!e.hit&&!tip;
   if(this.laser.visible){
     const a=e.hit;this.laser.material.color.setHex(a.blocked?colors.hot:colors.mint);
     along(this.laser,a.start,a.p,.006);
   }
   const normal=s=>vec([-Math.sin(s/5000),0,-Math.cos(s/5000)]);
   this.pad.visible=dist<800;
   if(this.pad.visible){
     this.pad.position.set(...post16(d.s,d.c,d.h-1+.09));
     this.pad.quaternion.setFromUnitVectors(Z,normal(d.s));
   }
   this.shadow.visible=o.h<28&&Number.isFinite(o.supportH);
   if(this.shadow.visible){
     this.shadow.position.set(...post16(o.s,o.c,o.supportH-1+.07));
     this.shadow.quaternion.setFromUnitVectors(Z,normal(o.s));
     this.shadow.material.opacity=.45*clamp(1-o.h/28,0,1);
   }
   this.marker(this.target,dist>8&&sub(d.p,o.p),view.eye,5,.047);
   this.marker(this.gate,e.guide?.aim&&sub(e.guide.aim,o.p),view.eye,4,.088);
   this.marker(this.velocity,length(o.v)>.75&&o.v,view.eye,3,.032);
 }
 dispose(){
   this.root.removeFromParent();
   this.root.traverse(a=>{if(a.isMesh){a.geometry.dispose();a.material.dispose();}});
 }
}
