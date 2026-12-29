// A small terrain-following contact and solar projection, independent of
// the original Web 21 stamp atlas. One pass for the stage, pads and pallet.
// The silhouette is an approximation. No particles are advected. MIT.
import * as T from 'three';
import {axis23,lip23} from './delivery23-craft.js';

const {cos,sin,min,max,PI,hypot}=Math;
const n=12,stride=1+n*2,slots=12;
const ring=Array.from({length:n},(_,i)=>[cos(i*2*PI/n),sin(i*2*PI/n)]);

export function shadeDelivery23(){
  const g=new T.BufferGeometry();
  const p=new T.BufferAttribute(new Float32Array(slots*stride*3),3).setUsage(T.DynamicDrawUsage);
  const colour=new T.BufferAttribute(new Uint8Array(slots*stride*4),4,true).setUsage(T.DynamicDrawUsage);
  const idx=[];
  for(let k=0;k<slots;k++)for(let i=0;i<n;i++){
    const c=k*stride,first=c+1+i,next=c+1+(i+1)%n;
    idx.push(c,next,first,first,next,next+n,first,next+n,first+n);
  }
  g.setAttribute('position',p);g.setAttribute('color',colour);g.setIndex(idx);
  g.setDrawRange(0,0);
  const m=new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,
    polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,side:T.DoubleSide});
  m.forceSinglePass=true;
  const mesh=new T.Mesh(g,m);
  mesh.name='Freight · contact marks';
  mesh.visible=false;
  function stamp(v,feet,sun,ground){
    mesh.visible=v.clear<11;
    if(!mesh.visible)return;
    let used=0;
    const fade=min(1,(11-v.clear)/4),u=-sun.x/max(sun.y,.2),w=-sun.z/max(sun.y,.2);
    const base=v.clear;
    // Fit each small receiver to the local terrain tangent. The bright
    // element is weak reflected light under a firing bell, not ejecta.
    function patch(x,z,rx,rz,alpha,ux=1,uz=0,bright=false){
      if(!(alpha>.001))return;
      const i=used++*stride,y=ground(x,z),h=y+.012;
      const dx=(ground(x+.22,z)-y)/.22,dz=(ground(x,z+.22)-y)/.22;
      const tint=bright?[.37,.65,1]:[.006,.009,.013];
      p.setXYZ(i,x,h,z);colour.setXYZW(i,...tint,alpha*fade);
      for(let j=0;j<n;j++){
        const [c,s]=ring[j],a=rx*c*ux-rz*s*uz,b=rx*c*uz+rz*s*ux,near=i+1+j;
        const f=bright?.37:.83;
        p.setXYZ(near,x+f*a,h+f*(dx*a+dz*b),z+f*b);
        p.setXYZ(near+n,x+a,h+dx*a+dz*b,z+b);
        colour.setXYZW(near,...tint,alpha*fade*(bright?.39:.94));
        colour.setXYZW(near+n,...tint,0);
      }
    }
    const cx=v.x+u*(base+.95),cz=w*(base+.95);
    patch(cx,cz,.96,.935,.58);
    for(let j=0;j<feet.length;j++){
      const f=feet[j],px=v.x+f.x+u*(base+.038+v.shoes[j]),pz=f.z+w*(base+.038+v.shoes[j]);
      const dx=px-cx,dz=pz-cz,l=max(.001,hypot(dx,dz));
      patch(cx+.762*dx,cz+.762*dz,.33*l,.068,.42,dx/l,dz/l);
      patch(px,pz,.171,.161,.66);
    }
    patch(v.x+v.slide+u*(base+2.19),w*(base+2.19),.211,.532,.37);
    if(v.parcel)patch(v.x+v.slide+u*(base+v.bottom+.253),w*(base+v.bottom+.253),.431,.479,.52);
    if(v.thrust&&v.clear<1.93){
      const x=v.x+lip23[0]-(v.clear+lip23[1])*axis23[0]/axis23[1],r=.5+.33*v.clear;
      patch(x,0,r,r,.16*v.thrust*(1-v.clear/1.93),1,0,true);
    }
    g.setDrawRange(0,used*n*9);p.needsUpdate=true;colour.needsUpdate=true;
    const start=new T.Vector3(cx,.012,cz);
    if(!g.boundingSphere)g.boundingSphere=new T.Sphere();
    g.boundingSphere.set(start,5+3*hypot(u,w));
  }
  return {mesh,stamp};
}
