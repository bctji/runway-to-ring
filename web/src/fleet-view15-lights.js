// Camera-independent light timing and soft contact shade. MIT.
import * as THREE from 'three';
import { DEG, clamp, sides15 as sides } from './fleet-view15-geometry.js';

function bitmap(w,h,pixel) {
  const rgba=new Uint8Array(w*h*4);
  for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i+=4) {
    rgba[i]=rgba[i+1]=rgba[i+2]=255;
    rgba[i+3]=Math.round(255*clamp(pixel(x,y)));
  }
  const map=new THREE.DataTexture(rgba,w,h);
  map.magFilter=THREE.LinearFilter;map.minFilter=THREE.LinearMipmapLinearFilter;
  map.generateMipmaps=true;map.needsUpdate=true;
  return map;
}

// Rasterize the actual top view once per shell. The resulting map does not
// require a renderer, an external image, a canvas or a second shadow pass.
export function shadeMap15(geometry,d,anchors) {
  const n=96,L=d.length*1.18,W=d.span*1.18;
  const field=new Float32Array(n*n),scratch=new Float32Array(n*n);
  const pos=geometry.attributes.position.array,idx=geometry.index.array;
  const det=(x,y,u,v)=>x*v-y*u;
  for(let k=0;k<idx.length;k+=3) {
    const i=3*idx[k],j=3*idx[k+1],l=3*idx[k+2];
    const ax=n*(.5+pos[i]/L),ay=n*(.5+pos[i+1]/W);
    const bx=n*(.5+pos[j]/L),by=n*(.5+pos[j+1]/W);
    const cx=n*(.5+pos[l]/L),cy=n*(.5+pos[l+1]/W);
    const loX=Math.max(0,Math.floor(Math.min(ax,bx,cx))),hiX=Math.min(n-1,Math.ceil(Math.max(ax,bx,cx)));
    const loY=Math.max(0,Math.floor(Math.min(ay,by,cy))),hiY=Math.min(n-1,Math.ceil(Math.max(ay,by,cy)));
    const area=det(bx-ax,by-ay,cx-ax,cy-ay);
    if(Math.abs(area)<1e-5)continue;
    for(let y=loY;y<=hiY;y++)for(let x=loX;x<=hiX;x++) {
      const u=det(x+.5-ax,y+.5-ay,cx-ax,cy-ay)/area;
      const v=det(bx-ax,by-ay,x+.5-ax,y+.5-ay)/area;
      if(u>=0&&v>=0&&u+v<=1)field[n*y+x]=1;
    }
  }
  for(let j=0;j<3;j++){
    for(let y=2;y<n-2;y++)for(let x=2;x<n-2;x++) {
      const i=y*n+x;
      scratch[i]=(field[i-2]+field[i-1]+field[i]+field[i+1]+field[i+2])*.2;
    }
    for(let y=2;y<n-2;y++)for(let x=2;x<n-2;x++){
      const i=y*n+x;
      field[i]=(scratch[i-2*n]+scratch[i-n]+scratch[i]+scratch[i+n]+scratch[i+2*n])*.2;
    }
  }
  return bitmap(n,n,(x,y)=>{
    const X=L*((x+.5)/n-.5),Y=W*((y+.5)/n-.5);
    let v=.61*field[y*n+x];
    for(const [wx,wy] of anchors.gear){
      const d2=(X-wx)**2+(Y-wy)**2;
      if(d2<20)v+=.47*Math.exp(-d2/(2*d.tyre**2+.36));
    }
    return v;
  });
}
export function contactShade15(d,map) {
  const mesh=new THREE.Mesh(new THREE.PlaneGeometry(d.length*1.18,d.span*1.18),new THREE.MeshBasicMaterial({
    color:0x10151d,map,transparent:true,opacity:.53,depthWrite:false,side:THREE.DoubleSide,
    polygonOffset:true,polygonOffsetFactor:-8,polygonOffsetUnits:-16
  }));
  mesh.material.forceSinglePass=true;
  mesh.name='fleet15.contact';mesh.renderOrder=1;
  return mesh;
}
export function placeShade15(mesh,d,actor,night,distance) {
  const h=actor.agl??actor.h??d.center,above=Math.max(0,h-d.center);
  mesh.visible=above<d.span*.95&&distance<d.length*53&&h>0;
  if(!mesh.visible)return;
  // Remove body bank and pitch so the projection lies on the local ground
  // even while the nose is lifting. Heading already rotates with the parent.
  mesh.rotation.set(-(actor.bank||0)*DEG,-(actor.pitch||0)*DEG,0,'XYZ');
  mesh.position.set(0,0,h-.047).applyQuaternion(mesh.quaternion);
  mesh.material.opacity=(.64-.21*night)*clamp(1-above/(d.span*.95))**2;
}
function glowMap(){
  return bitmap(32,32,(x,y)=>{
    const r=Math.hypot(x-15.5,y-15.5)/16;
    return Math.exp(-r*r*21)*.96+.32*Math.exp(-r*r*5.4);
  });
}
const colors=[
  [1.5,.015,.007],[.006,1.35,.11],[1.5,1.56,1.64],
  [1.4,.013,.001],[1.4,.013,.001],[1.5,1.6,1.7],[1.5,1.6,1.7],
  [1.63,1.46,1.13],[1.63,1.46,1.13],[.27,.91,1.8],[.27,.91,1.8]
];

export function runningLights15(d,anchors,space) {
  const v=[...anchors.nav,[-d.length*.497,0,-d.halfDepth*.4],
    [0,0,-d.halfDepth-.09],[d.length*.064,0,d.halfDepth+.08],
    ...anchors.nav.map(([x,y,z])=>[x-.42,y*.98,z]),
    ...sides.map(side=>[d.length*.098,side*(d.radius+.6),d.center*.21])];
  if(space)v.push(...anchors.engines.map(q=>q.exhaust));
  const geo=new THREE.BufferGeometry(),material=new THREE.PointsMaterial({
    size:6.5,sizeAttenuation:false,map:glowMap(),vertexColors:true,transparent:true,
    depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false
  });
  geo.setAttribute('position',new THREE.Float32BufferAttribute(v.flat(),3));
  geo.setAttribute('color',new THREE.BufferAttribute(new Float32Array(v.length*3),3));
  geo.boundingSphere=new THREE.Sphere(new THREE.Vector3(),Math.max(d.span,d.length));
  const lamps=new THREE.Points(geo,material);
  lamps.name='fleet15.running-lights';lamps.renderOrder=3;
  return lamps;
}

export function showLights15(lamps,actor,t,night,distance,flight,gear,anchors,nozzle,pivots) {
  const g=lamps.geometry,c=g.attributes.color,p=g.attributes.position,thrust=clamp(actor.thrust??0);
  const phase=(t+(actor.id??0)*.1875)%1.24;
  const flash=phase<.062||(phase>.16&&phase<.214);
  const live=actor.phase!=='parked'&&actor.phase!=='shutdown'&&actor.phase!=='cold';
  const steady=actor.lights??(live||night>.3);
  const land=actor.landingLights??(live&&gear>.05&&(flight||actor.speed>7));
  const fade=clamp((14500-distance)/4500)*(.78+night*.26);
  const strobe=live&&flash?1.5:0;
  const beacon=live&&phase>.63&&phase<.82?Math.sin((phase-.63)*Math.PI/.19):0;
  for(let i=0;i<c.count;i++){
    const scale=fade*(i<3?(steady?.75:0):i<5?beacon:i<7?strobe:i<9?(land?1:0):thrust);
    const rgb=colors[i];c.setXYZ(i,rgb[0]*scale,rgb[1]*scale,rgb[2]*scale);
    if(i>=9) {
      const [x,y,z]=pivots[i-9],arm=x-anchors.engines[i-9].exhaust[0]+.08;
      p.setXYZ(i,x-arm*Math.cos(nozzle),y,z+arm*Math.sin(nozzle));
    }
  }
  lamps.visible=fade>0&&!!(steady||land||live||thrust);
  lamps.material.size=4.7+2.6*night+clamp(1-distance/900)*3.4;
  c.needsUpdate=true;if(p.count>9)p.needsUpdate=true;
}
