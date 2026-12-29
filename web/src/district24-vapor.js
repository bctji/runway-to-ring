// Short-lived visible condensation on a humid model pass. Pressure
// arrivals and the pilot's commands do not originate in this visual. MIT.
import * as T from 'three';
export class Vapor24{
 constructor(scene){
   const g=this.root=new T.Group();scene.add(g);g.visible=false;
   const puff=new T.ShaderMaterial({
     transparent:true,depthWrite:false,side:T.DoubleSide,uniforms:{pulse:{value:0},clock:{value:0}},
     vertexShader:`varying vec2 vUv;
       void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
     fragmentShader:`varying vec2 vUv;uniform float pulse,clock;
     void main(){
       float p=vUv.x*6.2831853;
       float air=sin(9.*p+vUv.y*5.+clock*15.)*sin(17.*p-clock*12.);
       float rim=vUv.y+.043*air;
       float band=smoothstep(.08,.58,rim)*(1.-smoothstep(.59,1.,rim));
       gl_FragColor=vec4(vec3(.91,.955,.99),pulse*band*(.8+.2*air));
       #include <tonemapping_fragment>
       #include <colorspace_fragment>
     }`
   });
   for(const [x,dy,dz,r0,r1,length] of [[0,0,0,1.3,13,15],[-13,.4,-8.4,.7,.14,53],[-13,.4,8.4,.7,.14,53]]){
     const p=new T.Mesh(new T.CylinderGeometry(r0,r1,length,48,4,true),puff);
     p.rotation.z=-Math.PI/2;p.position.set(x-length/2,dy,dz);g.add(p)
   }
   this.material=puff;this.m=new T.Matrix4()
 }
 place(at,b,q,t){
   const g=this.root,u=this.material.uniforms,m=q.mach||0,d=q.density??0;
   g.visible=m>.91&&m<1.5&&d>.01&&q.inAir!==false;
   if(!g.visible)return;
   const magnitude=Math.min(1,(m-.91)/.12,(1.5-m)/.27)*Math.min(1,d*5);
   u.pulse.value=magnitude*.48;u.clock.value=t;
   g.position.copy(at);g.quaternion.setFromRotationMatrix(this.m.makeBasis(b.f,b.u,b.r));
 }
 dispose(){this.root.removeFromParent();this.root.children.forEach(o=>o.geometry.dispose());this.material.dispose()}
}
