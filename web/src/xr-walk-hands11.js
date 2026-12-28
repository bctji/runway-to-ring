// Walking hands in controller-local metres. The grip chooses the pose.
// All of the moving controls and eye transforms stay outside this module. MIT.
import * as THREE from 'three';
import {inSeat} from './xr-seat.js';
import {suitMaterial13,amber} from './xr-body13-mesh.js';
import {glove13} from './xr-body13-glove.js';
import {wrist13,WRIST13 as WRIST,FACE13 as FACE,WIDTH13 as width,HEIGHT13 as height} from './xr-watch13.js';

const V=THREE.Vector3,Q=THREE.Quaternion;
const TIP=[-.020,.035,-.105];
const tracked=h=>h?.pos?.length===3 && h.quat?.length===4 && h.pos.every(Number.isFinite) &&
  h.quat.every(Number.isFinite) && Math.abs(Math.hypot(...h.quat)-1)<.025;
const rotation=h=>new Q().fromArray(h.quat).normalize();
const world=(hand,point)=>point.applyQuaternion(rotation(hand)).add(new V().fromArray(hand.pos));

export function fingerTip11(hand) {
  if(!tracked(hand))return null;
  const p=new V(...TIP);
  if(hand.source?.handedness==='left')p.x=-p.x;
  return world(hand,p).toArray();
}
export function wristPose11(left) {
  if(!tracked(left))return null;
  const q=rotation(left).multiply(FACE);
  return {pos:world(left,WRIST.clone()).toArray(),quat:q.toArray(),width,height,
    normal:new V(0,0,1).applyQuaternion(q).toArray()};
}
export function watchHit11(ray,xr){
  if(!tracked(ray))return null;
  const w=wristPose11(xr.left);
  if(!w)return null;
  const inv=new Q().fromArray(w.quat).invert(),center=new V().fromArray(w.pos);
  const local=p=>new V().fromArray(p).sub(center).applyQuaternion(inv);
  const head=xr.origin && xr.pose?.transform ? inSeat(xr.pose.transform,xr.origin).pos : [0,0,0];
  if(!(local(head).z>.025))return null;
  const o=local(ray.pos),d=new V(0,0,-1).applyQuaternion(rotation(ray)).applyQuaternion(inv);
  if(!(o.z>0&&d.z<-.02))return null;
  const distance=-o.z/d.z;
  if(!(distance>.01&&distance<1.6))return null;
  const p=o.addScaledVector(d,distance);
  return Math.abs(p.x)<=width/2&&Math.abs(p.y)<=height/2?{id:'watch',distance}:null;
}

function pointer(scene){
  const rod=new THREE.CylinderGeometry(.0011,.0016,1,6,1,true);
  rod.rotateX(-Math.PI/2);rod.translate(0,0,-.5);
  const beam=new THREE.Mesh(rod,new THREE.MeshBasicMaterial({color:0x92d7ff,
    transparent:true,opacity:.77,depthTest:false,depthWrite:false,toneMapped:false}));
  const tip=new THREE.Mesh(new THREE.SphereGeometry(.008,12,8),
    new THREE.MeshBasicMaterial({color:amber,transparent:true,depthTest:false,depthWrite:false,toneMapped:false}));
  beam.renderOrder=8;tip.renderOrder=9;beam.visible=tip.visible=false;
  scene.add(beam,tip);
  return {beam,tip};
}

export class WalkHands11 {
  constructor(scene){
    const shell=glove13(true),material=suitMaterial13();
    for(const side of ['left','right']){
      const group=new THREE.Group(),skin=new THREE.Group();
      skin.scale.x=side==='left'?-1:1;
      group.add(skin);scene.add(group);
      const fingers=new THREE.Mesh(shell,material);
      skin.add(fingers);
      this[side]={group,fingers,...pointer(scene)};
    }
    Object.assign(this,wrist13(this.left.group,material));
  }
  draw(xr,mode,hits){
    for(const k of ['left','right']){
      const h=xr[k],{group,beam,tip,fingers}=this[k],hit=hits[k];
      beam.visible=tip.visible=false;
      group.visible=!!tracked(h);
      if(!group.visible)continue;
      group.position.fromArray(h.pos);group.quaternion.fromArray(h.quat).normalize();
      fingers.morphTargetInfluences[0]=h.squeeze?1:0;
      if(!tracked(h.ray)||(!hit&&mode==='walk'))continue;
      beam.visible=true;beam.position.fromArray(h.ray.pos);beam.quaternion.fromArray(h.ray.quat).normalize();
      beam.scale.z=hit?.distance||.58;
      beam.material.color.setHex(hit?.id?amber:0x92d7ff);
      if(hit){
        tip.visible=true;
        tip.material.color.setHex(hit.id?amber:0xd9f2ff);
        tip.scale.setScalar(mode==='walk' ? .45 : 1);
        tip.position.set(0,0,-hit.distance+.003).applyQuaternion(beam.quaternion).add(beam.position);
      }
    }
  }
}
