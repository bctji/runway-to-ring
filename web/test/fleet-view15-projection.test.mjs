// Project the actual skin and gear triangles on the CPU. This checks that
// the change of detail preserves identity in silhouette, without a GL context.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createFleetModel15,FLEET_DIMENSIONS15 as sizes} from '../src/fleet-view15.js';
import * as THREE from 'three';

function project(m,kind,look,size=128){
  const {length:L,span:W}=sizes[kind], scale=size/Math.max(L,W)*.76;
  const f=new THREE.Vector3(...look).normalize();
  const r=new THREE.Vector3(0,0,-1).cross(f).normalize();
  const up=new THREE.Vector3().crossVectors(f,r);
  const light=new THREE.Vector3(.6,-.3,-.75).normalize();
  const pixel=new Uint8Array(size*size*3);
  const z=new Float32Array(size*size).fill(-1e6);
  for(const label of ['shell','equipment']){
    const g=m.group.getObjectByName('fleet15.'+label).geometry;
    const verts=[], q=new THREE.Vector3(),color=g.attributes.color.array,norm=g.attributes.normal;
    for(let i=0;i<g.attributes.position.count;i++){
      q.fromBufferAttribute(g.attributes.position,i);
      const x=size/2+q.dot(r)*scale, y=size*.58-q.dot(up)*scale, depth=q.dot(f);
      const normal=q.fromBufferAttribute(norm,i);
      const a=.47+.61*Math.max(0,normal.dot(light)*Math.sign(normal.dot(f)));
      verts.push([x,y,depth,a]);
    }
    const idx=g.index.array;
    for(let k=0;k<Math.min(idx.length,g.drawRange.count);k+=3) {
      const i=idx[k],[x,y,d,a]=verts[i],[u,v,e,b]=verts[idx[k+1]],[s,t,h,c]=verts[idx[k+2]];
      const det=(u-x)*(t-y)-(v-y)*(s-x);
      if(Math.abs(det)<1e-7)continue;
      const lowX=Math.max(0,Math.floor(Math.min(x,u,s))),highX=Math.min(size-1,Math.ceil(Math.max(x,u,s)));
      const lowY=Math.max(0,Math.floor(Math.min(y,v,t))),highY=Math.min(size-1,Math.ceil(Math.max(y,v,t)));
      for(let row=lowY;row<=highY;row++)for(let col=lowX;col<=highX;col++){
        const l=((col+.5-x)*(t-y)-(row+.5-y)*(s-x))/det;
        const p=((row+.5-y)*(u-x)-(col+.5-x)*(v-y))/det;
        if(l<0||p<0||p+l>1)continue;
        const q=row*size+col,D=d+l*(e-d)+p*(h-d);
        if(z[q]>=D)continue;
        z[q]=D;
        const shade=a+l*(b-a)+p*(c-a);
        for(let ch=0;ch<3;ch++)pixel[q*3+ch]=Math.min(255,Math.round(255*Math.pow(color[i*3+ch]*shade,1/2.2)));
      }
    }
  }
  return {z,pixel};
}
const kinds=Object.keys(sizes);
for(const kind of kinds)test(kind+' remains recognizable across LOD switches from apron, approach and overhead',()=>{
  const m=createFleetModel15(kind);
  for(const angle of [[.3,-1,-.095],[1,.18,-.14],[.5,-.8,-1.94]]) {
    m.update({kind,gear:1,phase:'parked'},0,20,5);
    const near=project(m,kind,angle).z;
    m.update({kind,gear:1,phase:'parked'},0,20,5000);
    const far=project(m,kind,angle).z;
    let any=0,both=0;
    for(let p=0;p<near.length;p++){
      const a=near[p]>-1e5,b=far[p]>-1e5;
      if(a||b)any++;
      if(a&&b)both++;
    }
    assert.ok(any>280);
    assert.ok(both/any>.88,kind+' projection changed too far from '+angle+' ratio '+both/any);
  }
  m.dispose();
});
// Optional inspection plate, written only to test output.
if(process.env.FLEET_TEST_PLATE==='1') {
  const {deflateSync,crc32}=await import('node:zlib');
  const n=480,rows=256,w=n*3,h=rows*kinds.length;
  const scanlines=Buffer.alloc((w*3+1)*h,202);
  for(let i=0;i<h;i++)scanlines[i*(w*3+1)]=0;
  for(const [row,kind] of kinds.entries()){
    const a=createFleetModel15(kind,row);
    for(const [col,v] of [[.38,-1,-.03],[1,.69,-.39],[-.56,-.93,-1.19]].entries()) {
      a.update({kind,phase:'parked',gear:col===2?0:1},0,5,5);
      const {pixel,z}=project(a,kind,v,n);
      for(let j=0;j<rows;j++)for(let k=0;k<n;k++){
        const off=(j+128)*n+k;
        if(z[off]<-100)continue;
        const start=1+(row*rows+j)*(w*3+1)+(n*col+k)*3;
        for(let ch=0;ch<3;ch++)scanlines[start+ch]=pixel[off*3+ch];
      }
    }
    a.dispose();
  }
  const u32=i=>{const b=Buffer.alloc(4);b.writeUInt32BE(i);return b;};
  const chunk=(name,data)=>{const s=Buffer.concat([Buffer.from(name),data]);return Buffer.concat([u32(data.length),s,u32(crc32(s))]);};
  const png=Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',Buffer.concat([u32(w),u32(h),Buffer.from([8,2,0,0,0])])),
    chunk('IDAT',deflateSync(scanlines)),chunk('IEND',Buffer.alloc(0))]);
  console.log('PLATE'+png.toString('base64')+'ENDPLATE');
}
