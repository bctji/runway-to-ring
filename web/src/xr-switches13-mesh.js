// Instrument hardware. Each independent rigid part is one indexed surface.
// Dimensions are millimetres in the panel, with +Z out through the keys.
// Daylight, rim highlights and recess shade are baked into the vertices so
// the instruments never light the pilot or need a second stereo pass. MIT.
import * as THREE from 'three';
import {rect13,atlas13} from './xr-switches13-print.js';

const steel=0x758997,bright=0xbccece,slate=0x34485a,trim=0x202e3b,well=0x0c151e;
const rubber=0x18212d,teal=0x6cded8,ivory=0xe3e4da,red=0xcf382a,orange=0xf3a858;
const tau=Math.PI*2;
function casting(){
  const pos=[],colors=[],uv=[],indices=[];
  const color=new THREE.Color();
  const count=()=>pos.length/3;
  function vertex(x,y,z,tone,gain=1,u=.5,v=.05){
    pos.push(x,y,z);
    color.setHex(tone);
    colors.push(gain*color.r,gain*color.g,gain*color.b);
    uv.push(u,v);
  }
  function band(first,n){
    for(let j=0;j<n;j++){
      const i=first+j,k=first+(j+1)%n;
      indices.push(i,k,i+n,k,k+n,i+n);
    }
  }
  function caps(first,last,n){
    for(let i=1;i<n-1;i++)indices.push(first,first+i+1,first+i,last,last+i,last+i+1);
  }
  // A machined housing. Repeating the two bevel boundaries keeps their
  // highlights independent of the much darker sidewall and flat face.
  function block(x,y,z,w,h,d,r,b,tone){
    const start=count(), n=12;
    function ring(level,inset,face){
      for(let j=0;j<n;j++){
        const q=Math.floor(j/3),a=(q+(j%3)*.5)*Math.PI/2,s=Math.sin(a),c=Math.cos(a);
        const u=(q===0||q===3?1:-1)*(w/2-r)+c*(r-inset);
        const v=(q<2?1:-1)*(h/2-r)+s*(r-inset);
        const key=s*.68-c*.24;
        vertex(x+u,y+v,z+level,tone,face===0?.39+key*.30:face===1?1.22+key*1.05:1+v/h*.25);
      }
    }
    ring(-d,0,0);ring(-b,0,0);band(start,n);
    ring(-b,0,1);ring(0,b,1);band(start+2*n,n);
    ring(0,b,2);caps(start,start+4*n,n);
  }
  // Circular work on a Z shaft (dial, sockets) or X shaft (lever, hinge).
  function drum(x,y,z,r,d,tone,horizontal=false,n=20){
    const start=count();
    for(let end=-1;end<=1;end+=2)for(let j=0;j<n;j++){
      const a=tau*j/n,c=Math.cos(a),s=Math.sin(a);
      if(horizontal)vertex(x+end*d/2,y+r*c,z+r*s,tone,.55+.4*s+.28*c+.58*Math.max(0,s*.78+c*.625)**14);
      else vertex(x+r*c,y+r*s,z+end*d/2,tone,.83+.26*s-.12*c);
    }
    band(start,n);caps(start,start+n,n);
  }
  function tag(x,y,z,w,h,tone,angle=0,id=null){
    const first=count(),c=Math.cos(angle),s=Math.sin(angle);
    const a=id&&rect13[id];
    for(const [i,j] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
      const u=a?(a[0]+(i+1)*a[2]/2)/atlas13.width:.5;
      const v=a?1-(a[1]+(1-j)*a[3]/2)/atlas13.height:.05;
      vertex(x+c*i*w/2-s*j*h/2,y+s*i*w/2+c*j*h/2,z,tone,1,u,v);
    }
    indices.push(first,first+1,first+2,first,first+2,first+3);
  }
  const print=(id,x,y,z,w,h)=>tag(x,y,z,w,h,0xffffff,0,id);
  function strut(from,to,w,h,tone){
    const start=pos.length,a=new THREE.Vector3(...from),d=new THREE.Vector3(...to).sub(a);
    block(0,0,0,w,h,d.length(),5,2,tone);
    const q=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,0,-1),d.normalize());
    const v=new THREE.Vector3();
    for(let i=start;i<pos.length;i+=3)v.fromArray(pos,i).applyQuaternion(q).add(a).toArray(pos,i);
  }
  function mesh(parent,material,name,x=0,y=0,z=0){
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
    g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
    g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
    g.setIndex(indices);g.computeBoundingSphere();
    const o=new THREE.Mesh(g,material);
    o.name=name;o.position.set(x,y,z);parent.add(o);
    return o;
  }
  return {block,drum,tag,print,strut,mesh,count};
}

function surround(h,left){
  // An A-brace lands on the inner lip of the original side console at
  // seat (±.64, −.56, −.33). Its two eyes become visible on a head lean.
  const s=left?-1:1;
  h.block(s*166,-160,-232,36,42,40,7,3,trim);
  for(const y of [-95,21]){
    h.strut([s*82,y,-42],[s*166,-160,-247],26,23,trim);
    h.block(s*82,y,-39,47,48,28,7,3,steel);
    h.drum(s*98,y,-52,11,30,slate,true,12);
  }
  h.block(0,0,-10,228,278,35,18,5,trim);
  h.block(0,0,-4,227,277,13,17,4,steel);
  h.block(0,0,0,221,271,8,14,3,slate);
  h.block(0,122,2,180,19,4,4,1,well);
  h.print(left?'port':'starboard',0,122,2.2,174,16);
  for(const sign of [-1,1]){
    for(const y of [-122,122]){
      h.drum(99*sign,y,1,6,2,well,false,12);
      h.drum(99*sign,y,2,4.6,2,steel,false,12);
      h.tag(99*sign,y,3.1,6,1.55,trim,sign*.61);
    }
    for(let i=0;i<6;i++)h.tag(sign*(40+i*8),-123,.15,4.6,8,well,-.46);
    h.tag(sign*106,0,.18,2,207,steel);
  }
  h.block(0,-123,2,57,6,3,2,1,trim);
  h.tag(0,-123,2.16,48,2,left?orange:teal);
}
function socket(h,lights,x,y){
  h.block(x,y,4,99,70,6,9,2,steel);
  h.block(x,y,7,95,67,5,8,2,well);
  // Four corner light pipes stay visible around the pressing fingertip.
  for(const i of [-1,1])for(const j of [-1,1]){
    lights.tag(x+32*i,y+31*j,7.25,23,3.4,steel);
    lights.tag(x+43*i,y+24*j,7.25,3.4,13,steel);
  }
}
function key(p,id){
  const latch=id.startsWith('cover'),cut=id.startsWith('cut');
  p.block(0,0,-7,82,52,15,8,3,rubber);
  p.block(0,0,-3,81,51,7,7,2,latch?steel:cut?red:slate);
  p.block(0,0,0,78,48,6,6,2,latch?slate:trim);
  p.print(id,0,0,.15,71,40);
  for(const side of [-1,1]){
    for(let j=0;j<3;j++)p.tag(side*37,(j-1)*4,.2,1.35,2,latch?orange:steel);
  }
}
function lever(h,p,id,x,y){
  const gear=id==='gear';
  h.block(x,y+5,9,28,45,4,6,2,trim);
  h.block(x,y+5,11,14,43,4,4,1,well);
  for(const i of [-1,1])for(let j=-1;j<2;j++)
    h.tag(x+i*36,y+6+j*12,7.13,j?10:6,1.85,j?ivory:steel);
  h.block(x,y-21,10,75,17,4,4,1,trim);
  h.print(id+'State',x,y-21,10.15,70,14);
  p.drum(0,0,0,6,27,steel,true);
  p.block(0,0,11,11,9,15,3,1,steel);
  if(gear){
    // Wheel-shaped grip with paired black tread bands and bright hubs.
    p.drum(0,0,15,11.2,50,ivory,true,24);
    for(const s of [-1,1]){
      p.drum(21*s,0,15,12,7,rubber,true,24);
      p.drum(21*s,0,15,12.25,1.4,steel,true,24);
      p.drum(25*s,0,15,8,3,steel,true,16);
      p.drum(27*s,0,15,4,2,bright,true,12);
    }
    p.block(0,0,27,33,16,5,3,1,ivory);
    p.print('gear',0,0,27.2,30,12);
  }else{
    p.block(0,0,17,36,11,9,4,2,steel);
    p.block(0,0,25,65,20,11,6,3,orange);
    p.print('brake',0,0,25.2,45,13);
    for(const s of [-1,1])for(let i=0;i<2;i++)p.tag(s*(25+i*3),0,25.15,1.6,10,trim);
  }
}
function rotary(h,p,x,y){
  // White witness line and two hard stops. The contact lamp and the mode
  // are separate observations. AUTO does not imply a closed contactor.
  h.print('tie',x+25,y,7.2,32,46);
  h.drum(x-12,y,8,19.5,2,slate,false,32);
  for(let j=-4;j<=4;j++){
    const a=.225*j;
    h.tag(x-12+21*Math.sin(a),y+21*Math.cos(a),9.2,Math.abs(j)===4?4:1.4,Math.abs(j)===4?6:3,
      Math.abs(j)===4?ivory:steel,-a);
  }
  p.drum(0,0,4,16,10,rubber,false,32);
  p.drum(0,0,8,16.6,5,steel,false,32);
  p.drum(0,0,12,16.2,7,trim,false,32);
  for(let j=0;j<18;j++){
    const a=tau*j/18;
    p.tag(Math.sin(a)*14.7,Math.cos(a)*14.7,15.7,1.95,3.6,steel,-a);
  }
  p.drum(0,0,15.8,12.4,2.5,slate,false,24);
  p.block(0,-.5,21,10,25,7,4,2,steel);
  p.tag(0,5,21.2,4.6,10,ivory);
  p.tag(0,-6,21.2,4.6,2,trim);
}

function shield(h,p,id,x,y){
  // The shutter feeds into a pocket below the release. A folding guard
  // would sweep through the curled fingers of a hand still on the latch.
  h.block(x,y,32,88,9,26,3,1.5,trim);
  h.tag(x,y-1,32.2,70,2,steel);
  for(const s of [-1,1]){
    h.drum(x+s*39,y,32,3.5,3,bright,false,12);
    h.block(x+s*42,y-36,19,4,34,13,1.8,.8,steel);
  }
  p.block(0,-33,5,75,62,7,8,3,red);
  p.block(0,-33,7,65,44,4,6,2,0x9f2823);
  for(const s of [-1,1])for(let i=0;i<3;i++)
    p.tag(s*34,-24-i*9,5.25,2.5,5.5,0xf17a4b);
  p.block(0,-61,7,51,8,7,3,1.5,red);
  p.tag(0,-61,7.18,41,2,ivory);
  // Keep the printed quad last. Its UVs are clipped at the pocket too.
  p.print(id,0,-33,7.18,59,37);
}
function roller(lid,id){
  const {position,uv}=lid.geometry.attributes;
  // Enclose the moving corners all the way up to the pocket. The default
  // sphere of the closed shutter alone misses the last few millimetres.
  lid.geometry.boundingSphere=new THREE.Sphere(new THREE.Vector3(0,-32,3),52);
  position.setUsage(THREE.DynamicDrawUsage);uv.setUsage(THREE.DynamicDrawUsage);
  const home=position.array.slice(),print=uv.array.slice(-8);
  const vPerMM=rect13[id][3]/atlas13.height/37;
  let previous=0;
  return at=>{
    if(at===previous)return;
    previous=at;
    const travel=68*at;
    lid.visible=travel<65;
    // Only the exposed portion is drawn, keeping the moving text at
    // constant scale and the pilot-side surface at fingertip depth.
    for(let i=0;i<position.count;i++){
      const y=home[3*i+1]+travel;
      position.setY(i,Math.min(y,0));
      const j=i-position.count+4;
      if(j>=0)uv.setY(i,print[2*j+1]-Math.max(0,y)*vPerMM);
    }
    position.needsUpdate=uv.needsUpdate=true;
  };
}

export function panel13(root,bank,material){
  const node=new THREE.Group();
  const left=bank.side<0;
  node.name=left?'Port controls':'Starboard controls';
  node.position.fromArray(bank.origin);
  node.rotation.set(bank.tilt,bank.yaw,0,'YXZ');
  node.scale.setScalar(.001);
  root.add(node);
  const h=casting(),lights=casting(),motion={};
  surround(h,left);
  for(const {id,x:u,y:v} of bank.cells){
    const x=u*1000,y=v*1000;
    const first=lights.count();
    socket(h,lights,x,y);
    const p=casting(),part=motion[id]={first,last:lights.count()};
    if(id==='gear'||id==='brake'){
      lever(h,p,id,x,y);
      part.body=p.mesh(node,material,id,x,y+3,7);
    }else if(id==='tie'){
      rotary(h,p,x,y);
      part.body=p.mesh(node,material,id,x-12,y,9);
    }else{
      key(p,id);
      part.body=p.mesh(node,material,id,x,y,28);
    }
    if(id.startsWith('cover')){
      const lid=casting(),name='shell'+id.at(-1);
      shield(h,lid,name,x,-43);
      part.lid=lid.mesh(node,material,name,x,-43,18.5);
      part.slide=roller(part.lid,name);
    }
  }
  h.mesh(node,material,'Housing');
  const lamps=lights.mesh(node,material,'Light pipes').geometry.attributes.color;
  lamps.setUsage(THREE.DynamicDrawUsage);
  return {left,motion,lamps};
}
