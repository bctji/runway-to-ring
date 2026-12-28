// The cabin control rides with the same moving floor as the walker.
// This is a visual switch. The existing lift owns the interlock, doors,
// speed and travel. A touch is another rising edge on the Use action.
import * as THREE from 'three';
import {GATEWAY,CAR,FOUND,local} from './visit-plan.js';
import {RF,viewAxes} from './walk-math.js';
import {USE,WHERE} from './walk-core.js';
import {add,scale,sub,length} from './frames.js';

const angle=GATEWAY.s/RF, s=Math.sin(angle),c=Math.cos(angle);
const anchor=[RF*s,GATEWAY.c,RF*c];
const face=(x,y,z)=>add(anchor,[c*x-s*y,z,-s*x-c*y]);
export function liftFace11(height=FOUND.height){
  return face(CAR.x-.42,height+1.21,CAR.back-.42);
}
export function touchPoint11(o,heading,tip) {
  if(!tip?.every(Number.isFinite)||tip.length!==3)return null;
  const axes=viewAxes(o.upTheta,heading,0);
  const arm=add(scale(axes.right,tip[0]),add(scale(axes.up,tip[1]),scale(axes.fwd,-tip[2])));
  return add([o.eyeX,o.eyeY,o.eyeZ],arm);
}
export function inCar11(o){
  if(!o||!o.open||o.where!==WHERE.floor||!o.ground||o.use!==USE.nothing)return false;
  const {x,z}=local(o);
  return Math.abs(x-CAR.x)<CAR.half-.1&&z>CAR.front+.47&&z<CAR.back&&Math.abs(o.h-FOUND.height)<.12;
}

export class LiftButton11 {
  constructor(scene){
    this.group=new THREE.Group();
    const addPart=(geometry,tint,z)=>{
      const mesh=new THREE.Mesh(geometry,new THREE.MeshBasicMaterial({color:tint,toneMapped:false}));
      mesh.position.z=z;this.group.add(mesh);return mesh;
    };
    // Three local Z looks toward the door. The pedestal clears the rear rail.
    this.group.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(
      new THREE.Vector3(-c,0,s),new THREE.Vector3(-s,0,-c),new THREE.Vector3(0,-1,0)));
    addPart(new THREE.BoxGeometry(.14,.15,.21),0x15242c,-.12);
    const disk=(r,color,z)=>{const m=addPart(new THREE.CylinderGeometry(r,r,.019,24),color,z);m.rotation.x=Math.PI/2;return m;};
    disk(.113,0x956838,-.018);
    this.rim=disk(.104,0x7afada,-.004);
    this.key=disk(.087,0x132b39,.003);
    this.chevron=new THREE.Group();
    for(const side of [-1,1]){
      const part=addPart(new THREE.BoxGeometry(.071,.014,.006),0xeffff7,.019);
      part.rotation.z=-side*.65;part.position.x=.026*side;
      this.chevron.add(part);
    }
    this.group.add(this.chevron);scene.add(this.group);
    this.ready=false;this.heldUntil=0;
  }
  contact(o,heading,tip,now){
    const point=touchPoint11(o,heading,tip);
    if(!point||!inCar11(o)){this.ready=false;return false;}
    const d=length(sub(point,liftFace11()));
    if(d>.17)this.ready=true;
    if(!this.ready||d>.108)return false;
    this.ready=false;this.heldUntil=now+250;
    return true;
  }
  draw(o,moving,now){
    const {x,z}=local(o);
    this.group.visible=Math.abs(x-CAR.x)<9&&Math.abs(z)<11;
    if(!this.group.visible)return;
    this.group.position.fromArray(liftFace11());
    const press=now<this.heldUntil;
    this.key.position.z=press?-.004:.003;
    this.chevron.position.z=press?-.007:0;
    this.chevron.rotation.z=FOUND.height>9?Math.PI:0;
    this.rim.material.color.setHex(moving||press?0xffbd59:0x7afada);
  }
  dispose(){
    this.group.removeFromParent();
    this.group.traverse(o=>{o.geometry?.dispose();o.material?.dispose();});
  }
}
