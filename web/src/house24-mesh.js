// Brookhaven · small indexed surface builder. All positions and full sizes
// in metres. One draw for a rigid collection, including its small hardware.
// Consistently wound solids allow back-face culling in the furnished rooms.
// MIT.
import * as T from 'three';
export const X=[1,0,0],Y=[0,1,0],Z=[0,0,1],sides=[-1,1],axes=[X,Y,Z];
const {PI,sin,cos,hypot,round,abs}=Math;
export const add=(p,q,t=1)=>[p[0]+q[0]*t,p[1]+q[1]*t,p[2]+q[2]*t];
export const mul=(v,s)=>[v[0]*s,v[1]*s,v[2]*s];
const sub=(a,b)=>add(a,b,-1);
export const cross=([a,b,c],[x,y,z])=>[b*z-c*y,c*x-a*z,a*y-b*x];
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const unit=v=>mul(v,1/(hypot(...v)||1));
export const yaw24=a=>[[cos(a),0,-sin(a)],Y,[sin(a),0,cos(a)]];
export const pitch24=a=>[X,[0,cos(a),sin(a)],[0,-sin(a),cos(a)]];
export const roll24=a=>[[cos(a),sin(a),0],[-sin(a),cos(a),0],Z];
export const circle=(n,f)=>Array.from({length:n},(_,i)=>f(2*PI*i/n,i));
export const oval=(p,u,v,a,b,n=16)=>circle(n,t=>add(add(p,u,a*cos(t)),v,b*sin(t)));
export const bevel=(p,u,v,w,h,b)=>[
  [-w+b,-h],[w-b,-h],[w,-h+b],[w,h-b],[w-b,h],[-w+b,h],[-w,h-b],[-w,-h+b]
].map(([x,y])=>add(add(p,u,x),v,y));
export const stain=(hex,k)=>{
  const b=i=>Math.min(255,Math.round(((hex>>i)&255)*k));
  return (b(16)<<16)+(b(8)<<8)+b(0);
};
export const F={plain:0,wood:1,cloth:2,metal:3,light:4,wall:5,oak:6,tile:7,carpet:8,
  rug:9,concrete:10,screen:11,ceiling:12,paint:13,shade:14,bulb:15,grass:16};
export const paint24=[0x214543,0x374760,0x873b32];
export const C={
  trim:0xfcedd1,soffit:0xcbb89a,shade:0x52423b,zinc:0x514c46,sage:paint24[0],
  bronze:0x302c28,oak:0xa76a3e,maple:0xd8a365,walnut:0x70412c,clay:0x9d4a32,
  wall:0xefdcc0,stone:0xc9baa3,brass:0xd4a245,steel:0x8b9290,chrome:0xc4cbcb,
  black:0x201f24,navy:0x293e59,teal:0x2d6364,green:0x355c3d,leaf:0x6a9044,
  cream:0xf9edd5,white:0xfffaf1,sand:0xe3d6ba,brown:0x624835,linen:0xdcc9aa,
  gold:0xffba48,butter:0xffc741,burgundy:0x854338,red:0xb04430,blue:0x4982a8,
  aqua:0x93beb9,paper:0xfff7d9,warm:0xffd693,cork:0xb28457,sky:0x639ac3,
};
const linear=Uint8Array.from({length:256},(_,i)=>{
  const v=i/255;
  return round(255*(v<.04045?v/12.92:((v+.055)/1.055)**2.4));
});
export function setColour24(attr,k,hex){
  const b=k*3;
  attr.array[b]=linear[hex>>16];
  attr.array[b+1]=linear[(hex>>8)&255];attr.array[b+2]=linear[hex&255];
}

export class Mason24{
  constructor(tile=null){
    this.tile=tile;
    this.p=[];this.n=[];this.ink=[];this.uv=[];this.i=[];
  }
  get count(){return this.p.length/3}
  face(points,hex,finish=0,out=null,uv=null){
    const len=points.length,k=this.count;
    let normal=unit(cross(sub(points[2],points[0]),sub(points[len-1],points[1])));
    if(!hypot(...normal))return;
    const flip=out&&dot(normal,out)<0;
    if(flip)normal=mul(normal,-1);
    const [x,y,z]=normal.map(f=>round(f*127));
    for(let i=0;i<len;i++){
      const p=points[i];
      this.p.push(...p);this.n.push(x,y,z);
      this.ink.push(hex>>16,(hex>>8)&255,hex&255,finish);
      if(this.tile){
        const s=uv?.[i]??(abs(y)>95?[p[0],p[2]]:abs(z)>abs(x)?[p[0],p[1]]:[p[2],p[1]]);
        this.uv.push(s[0]/this.tile[0],s[1]/this.tile[1]);
      }
    }
    for(let j=1;j<len-1;j++)this.i.push(k,k+j+(flip?1:0),k+j+(flip?0:1));
  }
  band(a,b,hex,f=0,inward=false){
    const centre=mul(a.reduce((s,p)=>add(s,p),[0,0,0]),1/a.length);
    const middle=mul(b.reduce((s,p)=>add(s,p),[0,0,0]),1/b.length);
    const mid=mul(add(centre,middle),.5);
    for(let i=0;i<a.length;i++){
      const k=(i+1)%a.length;
      const outward=sub(mul(add(add(a[i],a[k]),add(b[i],b[k])),.25),mid);
      this.face([a[i],a[k],b[k],b[i]],hex,f,inward?mul(outward,-1):outward);
    }
  }
  plate(a,b,hex,f=0){
    const normal=sub(a[0],b[0]);
    this.face(a,hex,f,normal);this.face(b,hex,f,mul(normal,-1));this.band(a,b,hex,f);
  }
  box(p,[w,h,d],hex,f=0,[u,v,r]=axes){
    const slab=depth=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([x,y])=>
      add(add(add(p,u,w*.5*x),v,h*.5*y),r,d*depth));
    this.plate(slab(-.5),slab(.5),hex,f);
  }
  b(x,y,z,w,h,d,hex,f=0,a=axes){this.box([x,y,z],[w,h,d],hex,f,a)}
  rod(p,q,r,hex,f=0,n=8,tip=r,caps=true){
    const a=unit(sub(q,p)),u=unit(cross(a,abs(a[1])<.90?Y:X)),v=cross(a,u);
    const left=oval(p,u,v,r,r,n),right=oval(q,u,v,tip,tip,n);
    if(caps)this.plate(left,right,hex,f);
    else this.band(left,right,hex,f);
  }
  ball(p,[w,h,d],hex,f=0,n=10,frame=axes){
    const rows=Math.max(3,n>>1),[u,v,r]=frame;
    const side=t=>circle(n,a=>add(add(add(p,v,h*sin(t)),u,w*cos(t)*cos(a)),r,d*cos(t)*sin(a)));
    let last=side(-PI*.5+.12);
    this.face(last,hex,f,mul(v,-1));
    for(let j=1;j<=rows;j++){
      const next=side(-PI*.5+.12+(PI-.24)*j/rows);
      this.band(last,next,hex,f);last=next;
    }
    this.face(last,hex,f,v);
  }
  // A shallow rolled edge on soft upholstery, enamel and joinery.
  pad(p,[w,h,d],hex,f=F.cloth,b=.056,[x,y,z]=axes){
    const r=Math.min(b,w*.24,d*.24,h*.439);
    const q=(t,inset)=>bevel(add(p,y,t),x,z,w*.5-inset,d*.5-inset,r);
    const base=q(-h*.5,r*.66),a=q(-h*.5+r,0),c=q(h*.5-r,0),top=q(h*.5,r*.66);
    this.face(base,hex,f,mul(y,-1));this.band(base,a,hex,f);this.band(a,c,hex,f);
    this.band(c,top,hex,f);this.face(top,hex,f,y);
  }
  mesh(name,material,inner=false){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(this.p,3));
    g.setAttribute('normal',new T.Int8BufferAttribute(this.n,3,true));
    const accent=[];
    if(inner)g.setAttribute('ink',new T.Uint8BufferAttribute(this.ink,4,true));
    else{
      const color=new T.BufferAttribute(new Uint8Array(this.count*3),3,true);
      for(let k=0;k<this.count;k++){
        const i=k*4;
        setColour24(color,k,(this.ink[i]<<16)+(this.ink[i+1]<<8)+this.ink[i+2]);
        if(this.ink[i+3]===F.paint)accent.push(k);
      }
      g.setAttribute('color',color);
    }
    if(this.tile)g.setAttribute('uv',new T.Float32BufferAttribute(this.uv,2));
    g.setIndex(this.i);g.computeBoundingSphere();
    const m=new T.Mesh(g,material);
    m.name=name;
    if(accent.length)m.userData.paint=Uint32Array.from(accent);
    m.castShadow=m.receiveShadow=!inner&&!material.transparent;
    return m;
  }
}
