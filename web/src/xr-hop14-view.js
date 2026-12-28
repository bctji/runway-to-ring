// The two eyes see one metre-scale curve and one ground mark. No renderer,
// hit testing, controller sampling or elapsed time inside the draw loop. MIT.
import * as THREE from 'three';
import {viewAxes} from './walk-math.js';

const STEPS=26,FACES=8;
const SEA=0x66ffda,WAIT=0xffcf72,BLOCKED=0xff8364;
const sin=[],cos=[];
for(let j=0;j<FACES;j++){
  const a=j*Math.PI*2/FACES;sin.push(Math.sin(a));cos.push(Math.cos(a));
}

function tube(){
  const g=new THREE.BufferGeometry(),indices=[];
  g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(3*(STEPS+1)*FACES),3)
    .setUsage(THREE.DynamicDrawUsage));
  for(let i=0;i<STEPS;i++)for(let j=0;j<FACES;j++){
    const a=i*FACES+j,b=i*FACES+(j+1)%FACES;
    indices.push(a,b,a+FACES,b,b+FACES,a+FACES);
  }
  g.setIndex(indices);
  return g;
}

// Analytic parabolic tangent. Constant side vector also works for a
// nearly vertical pointer. Reuse the vertex buffer throughout the walk.
function bend(pos,{from,to,rise}){
  const [x,y,z]=from,dx=to[0]-x,dy=to[1]-y+.075,dz=to[2]-z;
  const h=Math.hypot(dx,dz),sx=h>1e-5?-dz/h:1,sz=h>1e-5?dx/h:0;
  for(let i=0;i<=STEPS;i++){
    const u=i/STEPS,py=y+u*(rise+(dy-rise)*u),ty=rise+2*(dy-rise)*u;
    const n=Math.max(1e-6,Math.hypot(h,ty)),r=.007+.010*u;
    for(let j=0;j<FACES;j++){
      const a=r*cos[j],b=r*sin[j]/n;
      pos.setXYZ(i*FACES+j,x+u*dx+sx*a-sz*ty*b,py+h*b,z+u*dz+sz*a+sx*ty*b);
    }
  }
  pos.needsUpdate=true;
}

// A broken outer dial and solid inner ring mark the 30 cm body radius.
// Shape as well as colour distinguishes an available route from a refusal.
function dial(){
  const pts=[];
  const at=(a,r)=>[Math.cos(a)*r,0,Math.sin(a)*r];
  for(let i=0;i<64;i++){
    const a=i*Math.PI/32,b=(i+1)*Math.PI/32;
    const band=(lo,hi)=>pts.push(...at(a,lo),...at(b,lo),...at(a,hi),...at(a,hi),...at(b,lo),...at(b,hi));
    band(.218,.245);
    if(i%16<10)band(.270,.299);
  }
  return new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute(pts,3));
}
function mark(ok){
  const pts=[];
  for(const side of [-1,1]){
    const a=ok?[0,0,-.148]:[side*.125,0,-.113],b=[side*.125,0,ok?.045:.113];
    const dx=b[0]-a[0],dz=b[2]-a[2],k=.027/Math.hypot(dx,dz);
    const p=(v,s)=>[v[0]+s*dz*k,0,v[2]-s*dx*k];
    pts.push(...p(a,-1),...p(a,1),...p(b,1),...p(a,-1),...p(b,1),...p(b,-1));
  }
  return new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute(pts,3));
}

export class HopView14 {
  constructor(scene){
    this.group=new THREE.Group();
    this.group.name='Teleport · left pointer';
    this.group.visible=false;scene.add(this.group);
    const surface=color=>new THREE.MeshBasicMaterial({color,side:THREE.DoubleSide,fog:false,toneMapped:false});
    const tint=this.tint=surface(SEA),shadow=surface(0x061725);
    const put=(parent,geo,mat=tint)=>{
      const m=new THREE.Mesh(geo,mat);parent.add(m);return m;
    };
    this.arc=put(this.group,tube());
    this.arc.frustumCulled=false;
    const goal=this.goal=new THREE.Group();
    this.group.add(goal);
    const base=put(goal,new THREE.CircleGeometry(.32,64),shadow);
    base.rotation.x=-Math.PI/2;base.position.y=-.009;
    put(goal,dial());
    this.arrow=put(goal,mark(true));
    this.cross=put(goal,mark(false));
    this.basis=new THREE.Matrix4();
    this.x=new THREE.Vector3();this.y=new THREE.Vector3();this.z=new THREE.Vector3();
  }
  draw(aim,v){
    const g=this.group;
    g.visible=!!aim;
    if(!aim)return;
    // On the Ring use the same depth buffer as the lift, walls and floor.
    // Earth supplies a local camera for both hands and the pointer.
    if(!v.earth14){
      const o=v.core.o,a=viewAxes(o.upTheta,v.look.heading,0);
      g.position.set(o.eyeX,o.eyeY,o.eyeZ);
      this.basis.makeBasis(this.x.fromArray(a.right),this.y.fromArray(a.up),this.z.fromArray(a.fwd).negate());
      g.quaternion.setFromRotationMatrix(this.basis);
    }
    bend(this.arc.geometry.attributes.position,aim);
    const [x,y,z]=aim.to;
    this.goal.position.set(x,y+.044,z);
    this.goal.rotation.y=Math.atan2(-x,-z);
    this.tint.color.setHex(aim.ready?SEA:aim.valid?WAIT:BLOCKED);
    this.arrow.visible=aim.valid;this.cross.visible=!aim.valid;
  }
  dispose(){
    this.group.removeFromParent();
    const assets=new Set();
    this.group.traverse(o=>{if(o.isMesh){assets.add(o.geometry);assets.add(o.material);}});
    for(const asset of assets)asset.dispose();
    this.group.clear();
  }
}
