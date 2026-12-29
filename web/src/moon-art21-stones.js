// Faceted impact blocks and their smaller ejecta. Every large block has
// one matching obstacle. No collision is inferred from pebbles. MIT.
import * as THREE from 'three';
import {obstacles21,sites21,height21} from './moon21-world.js';
import {drawing} from './selenography19-paint.js';

const TAU=2*Math.PI;
export function stones21(parent,site,sun) {
  const rand=drawing(site==='far'?21792:21791);
  const vertices=[], rgb=[], indices=[], shadows=[], rgba=[], shadeIdx=[];
  const sx=-sun.x/Math.max(sun.y,.18),sz=-sun.z/Math.max(sun.y,.18);
  function fragment(x,z,r,h,big=false,witness=false){
    const y=height21(x,z,site),start=vertices.length/3, base=shadows.length/3;
    const n=big?7:4, yaw=TAU*rand(), width=.66+.32*rand();
    const tone=witness?.47:.113+.226*rand(),driftX=(rand()-.5)*r*.36,driftZ=(rand()-.5)*r*.36;
    const point=(u,v,w,f)=>{
      vertices.push(x+u,y+v,z+w);
      rgb.push(tone*f,tone*f*(witness?.872:.976),tone*f*(witness?.671:.963));
    };
    const shade=(a,b,f)=>{
      shadows.push(x+a,y,z+b);
      rgba.push(.012,.015,.021,f);
    };
    point(driftX,h,driftZ,1.13);
    shade(sx*h*.36,sz*h*.36,.91);
    for(let j=0;j<n;j++){
      const a=yaw+(j+.29*rand())*TAU/n,d=r*(.78+.22*rand());
      const u=Math.cos(a)*d,v=Math.sin(a)*d*width;
      const f=.72+.38*rand();
      const t=1+start+j*(big?3:1),next=1+start+((j+1)%n)*(big?3:1);
      point(u,-r*.35,v,.55);
      if(big){
        const inset=.37+.36*rand();
        point(.99*u,.19*h+.29*h*rand(),.99*v,f);
        point(driftX+inset*u,h*(.63+.29*rand()),driftZ+inset*v,1.1*f);
        for(let i=0;i<2;i++){
          indices.push(t+i,t+i+1,next+i,next+i,t+i+1,next+i+1);
        }
        indices.push(start,next+2,t+2);
      }else indices.push(start,next,t);
      const extend=.18+.82*Math.max(0,(sx*u+sz*v)/r*.65);
      shade(1.27*u+sx*h*extend,1.27*v+sz*h*extend,big?.36:.14);
      shadeIdx.push(base,base+1+(j+1)%n,base+1+j);
    }
  }
  for(const {x,z,r,h} of obstacles21(site)){
    fragment(x,z,r,h,true);
    for(let j=0;j<3;j++){
      const a=TAU*rand(), d=(.92+rand()*1.6)*r, size=Math.min(.123,r*(.051+.16*rand()));
      fragment(x+d*Math.cos(a),z+d*Math.sin(a),size,size*(.34+.4*rand()));
    }
  }
  for(const {x,z,r,h} of sites21(site).rocks) {
    fragment(x,z,r,h,true,true);
    for(let j=0;j<16;j++){
      const a=rand()*TAU,d=.48+rand()*1.46,size=.05+.069*rand();
      fragment(x+Math.cos(a)*d,z+Math.sin(a)*d,size,size*.67,false,j%3===0);
    }
  }
  // Fine chips across the landing apron, scoured away beneath the ship.
  for(let j=0;j<440;j++){
    const x=(rand()-.43)*66,z=(rand()-.63)*66;
    if(Math.abs(x)<19&&Math.abs(z)<4.8)continue;
    const size=.017+.079*rand()**2;
    fragment(x,z,size,.51*size);
  }
  function add(name,position,color,index,material) {
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(position,3));
    geometry.setAttribute('color',new THREE.Float32BufferAttribute(color,material.transparent?4:3));
    geometry.setIndex(index);
    const mesh=new THREE.Mesh(geometry,material);
    mesh.name=name;
    parent.add(mesh);
    return mesh;
  }
  const solid=add('Impact breccia',vertices,rgb,indices,new THREE.MeshLambertMaterial({vertexColors:true,flatShading:true}));
  const shadow=add('Breccia · shade',shadows,rgba,shadeIdx,new THREE.MeshBasicMaterial({
    vertexColors:true,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-4,
  }));
  function adjust(y){
    const p=shadow.geometry.attributes.position;
    for(let i=0;i<p.count;i++)p.setY(i,y(p.getX(i),p.getZ(i))+.008);
    p.needsUpdate=true;
  }
  return {solid,shadow,adjust};
}
