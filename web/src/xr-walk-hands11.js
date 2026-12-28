// Walking hands in controller-local metres. The grip chooses the pose.
// All of the moving controls and eye transforms stay outside this module. MIT.
import * as THREE from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {inSeat} from './xr-seat.js';

const V=THREE.Vector3,Q=THREE.Quaternion;
const TIP=[-.020,.035,-.105];
const WRIST=new V(.007,.064,.082);
const FACE=new Q().setFromEuler(new THREE.Euler(-.70,.79,0,'YXZ'));
const width=.112,height=.070;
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

const cloth=0x34495b,rubber=0x152331,seam=0x213645,bone=0xe0ded0,ceramic=0xbac9cc,steel=0x637a89;
const teal=0x48dbc6,amber=0xffaf52;

// Swept elliptical sections with a transported seam, sized in millimetres.
// All the rigid layers of each part are packed into one indexed mesh.
function parts(){
  const pos=[],color=[],index=[];
  const point=(v,c)=>{pos.push(v.x*.001,v.y*.001,v.z*.001);color.push(c.r,c.g,c.b);};
  function loft(tone,rows,n=12){
    const centers=rows.map(v=>new V(...v.slice(0,3)));
    const c=new THREE.Color(tone),first=pos.length/3;
    let ref=new V(0,1,0);
    for(const [i,r] of rows.entries()){
      if(r[5]!=null)c.setHex(r[5]);
      const t=centers[Math.min(i+1,rows.length-1)].clone().sub(centers[Math.max(i-1,0)]).normalize();
      if(Math.abs(ref.dot(t))>.97)ref=new V(0,0,1);
      ref.addScaledVector(t,-t.dot(ref)).normalize();
      const cross=new V().crossVectors(t,ref);
      for(let k=0;k<n;k++){
        const a=k*2*Math.PI/n;
        point(centers[i].clone().addScaledVector(ref,r[3]*Math.cos(a)).addScaledVector(cross,(r[4]??r[3])*Math.sin(a)),c);
        if(i){
          const lo=first+(i-1)*n,u=lo+k,v=lo+(k+1)%n;
          index.push(u,v,u+n,v,v+n,u+n);
        }
      }
    }
    const cap=pos.length/3,end=first+(rows.length-1)*n;
    point(centers[0],c);point(centers.at(-1),c);
    for(let j=0;j<n;j++)index.push(cap,first+(j+1)%n,first+j,cap+1,end+j,end+(j+1)%n);
  }
  function block(tone,x,y,z,a,b,d,r,rz=0){
    const g=new RoundedBoxGeometry(a,b,d,1,r);
    g.rotateZ(rz);g.translate(x,y,z);
    const c=new THREE.Color(tone);
    for(let i=0;i<g.attributes.position.count;i++){
      index.push(pos.length/3);
      point(new V().fromBufferAttribute(g.attributes.position,i),c);
    }
    g.dispose();
  }
  function geometry(){
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
    g.setAttribute('color',new THREE.Float32BufferAttribute(color,3));
    g.setIndex(index);g.computeVertexNormals();g.computeBoundingSphere();
    return g;
  }
  return {loft,block,geometry};
}
function glove(){
  const palm=parts(),fingers=parts();
  // Soft suit sleeve and compression seals. Stop just behind the cuff so
  // the player's real elbow need not follow a guessed virtual forearm.
  palm.loft(cloth,[[0,-1,47,33,31],[1,-3,76,36,33],[2,-5,114,41,37],[2,-6,135,43,38],[2,-6,143,40,36]],20);
  for(const [z,r] of [[46,36],[53,36],[97,40],[103,41],[110,42]])
    palm.loft(rubber,[[1,-3,z,r-1,r-4],[1,-3,z+1.5,r,r-3],[1,-3,z+4,r-1,r-4]],18);
  palm.loft(bone,[[1,-3,57,37,35],[1,-3,60,40,38],[1,-3,91,42,39],[1,-3,95,39,36]],20);
  palm.loft(seam,[[1,-3,65,41,39],[1,-3,83,42,40]],20);
  palm.loft(teal,[[1,-3,85,42,40],[1,-3,89,42,40]],20);
  palm.loft(steel,[[2,-5,127,43,39],[2,-6,132,43,39]],18);
  // Broad dorsal armor, inset plate with paired signal bars and a rubber
  // palm pad. This geometry is mirrored for the other hand.
  palm.loft(cloth,[[0,0,52,28,26],[2,-2,34,35,27],[7,-2,8,45,27],[9,0,-20,46,23],[6,1,-38,38,18]],18);
  palm.block(rubber,29,0,3,13,72,57,6);
  palm.block(ceramic,35,0,2,10,61,48,5);
  palm.block(seam,41,0,0,3,38,31,1);
  for(const y of [-6,6])palm.block(teal,43,y,-2,2,5,19,.8);
  palm.loft(rubber,[[-15,-1,26,23,8],[-16,-4,-4,34,11],[-12,0,-31,32,9]],14);
  // Opposing thumb over the bent fingers.
  palm.loft(bone,[[-7,15,21,19,17],[-18,24,9,18,16],[-29,20,-8,15,13],[-30,19,-9,14.8,13,rubber],
    [-36,11,-20,13,12],[-37,7,-25,11],[-37,5,-28,5]],16);
  // Extended index. The tip of the contrasting pad is the exact physical
  // point returned by fingerTip11 for pressing the lift control.
  // Colored fabric and reinforced joints share the same surface so the
  // fingertip stays free of intersecting edges from either eye.
  palm.loft(bone,[[9,31,-20,14,15],[5,33,-39,13,14],[-1,34,-51,12.5,13],
    [-1.5,34,-52,12.8,13,seam],[-5.5,34,-60,12,12.5],[-6,34,-61,11.8,12.2,bone],
    [-13,35,-76,11,11.5],[-13.4,35,-77,11.5,11.5,rubber],[-17,35,-89,11.1],
    [-17.3,35,-90,11.3,11.3,amber],[-19,35,-96,10.5],[-20,35,-102,7],[-20,35,-105,1]],16);
  for(let i=0;i<3;i++){
    const y=10-i*21,z=-53+i*4,r=11-i*.65;
    fingers.loft(bone,[[15,y,-24,r+1],[12,y,z+10,r+1],[7,y,z+4,r+1],
      [6,y,z+3,r+1,r+1,seam],[1,y,z,r+.8],[-4,y,z,r+.6],[-5,y,z,r+.5,r+.5,bone],
      [-14,y,z+1,r],[-17,y,z+3,r+.3,r+.3,rubber],[-26,y,z+12,r],
      [-29,y,z+23,r],[-24,y,z+31,r*.8],[-21,y,z+33,r*.45]],14);
    fingers.block(ceramic,20,y,z+19,9,15,20,4);
  }
  return {palm:palm.geometry(),fingers:fingers.geometry()};
}
function bezel(){
  const b=parts();
  b.block(rubber,0,0,-14,108,74,24,9);
  b.block(steel,0,0,-8,126,83,12,6);
  b.block(seam,0,0,-4,122,79,7,4);
  b.block(amber,64,8,-9,5,21,9,2);
  for(const x of [-59,59])for(const y of [-35,35])b.block(ceramic,x,y,0,2.8,2.8,1.3,.6);
  return b.geometry();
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
    const shell=glove();
    const material=new THREE.MeshLambertMaterial({vertexColors:true,toneMapped:false});
    const sky=new THREE.HemisphereLight(0xeaf6ff,0x869db2,1.75);
    const key=new THREE.DirectionalLight(0xfff1db,2.05);
    key.position.set(-.5,1,.63);scene.add(sky,key);
    for(const side of ['left','right']){
      const group=new THREE.Group(),skin=new THREE.Group();
      skin.scale.x=side==='left'?-1:1;
      group.add(skin);scene.add(group);
      const fingers=new THREE.Mesh(shell.fingers,material);
      skin.add(new THREE.Mesh(shell.palm,material),fingers);
      this[side]={group,fingers,...pointer(scene)};
    }
    const mount=this.mount=new THREE.Group();
    mount.position.copy(WRIST);mount.quaternion.copy(FACE);
    this.left.group.add(mount);
    mount.add(new THREE.Mesh(bezel(),material));
    const c=document.createElement('canvas');
    c.width=512;c.height=320;this.g=c.getContext('2d');
    const map=this.map=new THREE.CanvasTexture(c);
    map.colorSpace=THREE.SRGBColorSpace;
    const dial=new THREE.Mesh(new THREE.PlaneGeometry(width,height),
      new THREE.MeshBasicMaterial({map,toneMapped:false}));
    mount.add(dial);
  }
  draw(xr,mode,hits){
    for(const k of ['left','right']){
      const h=xr[k],{group,beam,tip,fingers}=this[k],hit=hits[k];
      beam.visible=tip.visible=false;
      group.visible=!!tracked(h);
      if(!group.visible)continue;
      group.position.fromArray(h.pos);group.quaternion.fromArray(h.quat).normalize();
      fingers.position.x=h.squeeze?-.003:0;
      fingers.position.z=h.squeeze ? .004 : 0;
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
