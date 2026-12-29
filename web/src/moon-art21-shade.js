// Small, single-channel solar masks stamped on installation. Ray projection
// is in site coordinates, independent of stereo view and the observer. MIT.
import * as THREE from 'three';
import {halfSpan,topY,lowY,finAt,GEAR} from './craft-shape.js';

const {min,max,ceil,cos,sin}=Math;
const size=1024;
function stamp(data,x0,y0,w,h,left,top,metres,sun,stride=size,scratch=[]) {
  const scale=w/metres, a=-sun.x/max(.18,sun.y), b=-sun.z/max(.18,sun.y);
  const map=(x,y,z)=>[x0+(x+y*a-left)*scale-.5,y0+(z+y*b-top)*scale-.5];
  function tri(p,q,r) {
    // Scan only the clipped rows in the projected polygon.
    if(p[1]>q[1])[p,q]=[q,p];
    if(q[1]>r[1])[q,r]=[r,q];
    if(p[1]>q[1])[p,q]=[q,p];
    const lo=max(y0,ceil(p[1])),hi=min(y0+h,ceil(r[1]));
    if(lo>=hi)return;
    const slope=(u,v)=>(v[0]-u[0])/(v[1]-u[1]||1);
    const ac=slope(p,r),ab=slope(p,q),bc=slope(q,r);
    for(let j=lo;j<hi;j++){
      const u=p[0]+(j-p[1])*ac,v=j<q[1]?p[0]+(j-p[1])*ab:q[0]+(j-q[1])*bc;
      const i0=max(x0,ceil(min(u,v))),i1=min(x0+w,ceil(max(u,v)));
      if(i1>i0)data.fill(255,j*stride+i0,j*stride+i1);
    }
  }
  function surface(rows,cols,at){
    let prev;
    for(let i=0;i<=rows;i++){
      const points=[];
      for(let j=0;j<=cols;j++){
        const uv=map(...at(i/rows,j/cols));
        points.push(uv);
        if(i&&j){
          tri(uv,prev[j],points[j-1]);
          tri(prev[j-1],prev[j],points[j-1]);
        }
      }
      prev=points;
    }
  }
  function mesh(m,transform=null) {
    if(!transform)m.updateMatrix();
    const {attributes,index}=m.geometry;
    const p=attributes.position, points=scratch,v=new THREE.Vector3();
    for(let i=0;i<p.count;i++){
      v.fromBufferAttribute(p,i).applyMatrix4(transform||m.matrix);
      const pt=points[i]??(points[i]=[0,0]);
      pt[0]=x0+(v.x+v.y*a-left)*scale-.5;
      pt[1]=y0+(v.z+v.y*b-top)*scale-.5;
    }
    for(let i=0;i<index.count;i+=3){
      tri(points[index.getX(i)],points[index.getX(i+1)],points[index.getX(i+2)]);
    }
  }
  return {surface,mesh};
}
function plane({surface},origin){
  const [X,Y,Z]=origin;
  for(const face of [topY,lowY]){
    surface(70,22,(u,v)=>{
      const x=31.5*u-15.5,z=(v*2-1)*halfSpan(x);
      return [X+x,Y+face(x,z),Z+z];
    });
  }
  for(const i of [-1,1]){
    surface(12,3,(h,c)=>{
      const [x,y,z]=finAt(c,h);
      return [X+x,Y+y,Z+i*z];
    });
    // Vertical bell envelope when parked.
    surface(2,12,(h,c)=>[X-16.5+cos(c*6.283),Y+.05-2.23*h,Z+i*1.35+sin(c*6.283)]);
  }
  for(const gear of GEAR){
    surface(2,12,(h,c)=>[X+gear.x+.098*cos(c*6.283),Y-3+2.45*h,Z+gear.z+.098*sin(c*6.283)]);
    for(const i of [-1,1])surface(6,12,(v,c)=>{
      const t=v*Math.PI;
      return [X+gear.x+gear.wheel*sin(t)*cos(6.283*c),
        Y-3+gear.wheel*(1+sin(t)*sin(6.283*c)),Z+gear.z+i*.235+.199*cos(t)];
    });
  }
}

export function shade21() {
  const data=new Uint8Array(size*size);
  const texture=new THREE.DataTexture(data,size,size,THREE.RedFormat);
  texture.magFilter=THREE.LinearFilter;
  texture.minFilter=THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps=true;
  const source=new THREE.Vector3();
  let ladderOut;
  // Only the small vehicle tile changes with steering. Translate its
  // coordinates along with the car. Turning and grade change the mask,
  // while tread rotation around the axle does not change its envelope.
  const side=192,carPixels=new Uint8Array(side*side);
  const vehicle=new THREE.DataTexture(carPixels,side,side,THREE.RedFormat);
  vehicle.minFilter=vehicle.magFilter=THREE.LinearFilter;
  const previous=new THREE.Quaternion(),matrix=new THREE.Matrix4(),axle=new THREE.Matrix4(),scratch=[];
  let track=-1;
  function roll(sun,rover) {
    const {body,wheels}=rover;
    const width=wheels[0].position.z;
    if(Math.abs(width-track)<.012&&previous.angleTo(body.quaternion)<.026
      &&source.distanceToSquared(sun)<1e-5)return;
    track=width;
    previous.copy(body.quaternion);
    body.updateMatrix();
    matrix.copy(body.matrix).setPosition(0,0,0);
    carPixels.fill(0);
    const tile=stamp(carPixels,0,0,side,side,-3.1,-3.2,8,sun,side,scratch);
    tile.mesh(body,matrix);
    for(const wheel of wheels){
      axle.makeTranslation(wheel.position.x,wheel.position.y,wheel.position.z).premultiply(matrix);
      tile.mesh(wheel,axle);
    }
    vehicle.needsUpdate=true;
  }
  function update(sun,ladder,cache,pallet,plots,structures) {
    const full=source.distanceToSquared(sun)>1e-5||ladderOut!==ladder.visible;
    let dirty=false;
    if(full){
      source.copy(sun);
      ladderOut=ladder.visible;
      data.fill(0);
      const patch=stamp(data,0,0,1024,512,-22,-11,52,sun);
      plane(patch,[0,3,0]);
      if(ladderOut)patch.mesh(ladder);
      stamp(data,0,512,256,256,12,-16,12,sun).mesh(cache);
      stamp(data,256,512,256,256,6,-18,8,sun).mesh(pallet);
    }
    for(const [i,m] of structures.entries()){
      const p=plots[i],shift=m.position,rayX=sun.x/max(.18,sun.y),rayZ=sun.z/max(.18,sun.y);
      if(!m.visible){
        p.w=0;
        continue;
      }
      const x=shift.x-rayX*shift.y+2,z=shift.z-rayZ*shift.y+1;
      if(!full&&p.w===1&&p.x===x&&p.y===z&&p.z===m.rotation.y)continue;
      p.set(x,z,m.rotation.y,1);
      for(let k=768;k<size;k++)data.fill(0,k*size+i*256,k*size+i*256+256);
      stamp(data,i*256,768,256,256,x-8,z-8,16,sun).mesh(m);
      dirty=true;
    }
    if(dirty||full)texture.needsUpdate=true;
  }
  return {texture,update,vehicle,roll};
}
