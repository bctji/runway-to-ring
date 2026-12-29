// Cut fine fittings into the original property at real scale. Each vertex
// remembers its offset from a centreline. A fitting narrower than a pixel
// can taper away without alpha sorting, dither, or changing either eye's
// depth test. The original 24 solids are never passed to this builder. MIT.
import {Mason24,X,Y,Z,axes,add,mul,oval,sides,stain} from './house24-mesh.js';
export {X,Y,Z,axes,add,mul,oval,sides,stain};
import {Int16BufferAttribute,Uint16BufferAttribute} from 'three';
const {cos,sin,PI,round,ceil,max,min}=Math;
export const tau=2*PI;
export const mix=(a,b,k)=>a.map((v,j)=>v+(b[j]-v)*k);

// One batch per region and surface treatment. The fourth component
// stores wind response in metres. Roots and fasteners always remain fixed.
export class Chisel26 extends Mason24{
  constructor(compact,width){
    super();this.compact=compact;this.relief=[];
    this.width=width;this.strokes=[];this.end=0;
  }
  // One conservative width for every triangle of a fitting. A broad
  // kick plate must retain its shape after its tiny screws disappear.
  measure(from){
    if(from===this.count)return;
    let d=this.width*this.width;
    const r=this.relief;
    for(let i=4*from;i<r.length;i+=4){
      d=max(d,r[i]*r[i]+r[i+1]*r[i+1]+r[i+2]*r[i+2],r[i+3]*r[i+3]);
    }
    this.strokes.push({width:ceil(Math.sqrt(d)*2000),start:this.end,end:this.i.length});
    this.end=this.i.length;
  }
  stroke(from,p,axis=null){
    const r=this.relief;
    for(let i=3*from;i<this.p.length;i+=3){
      let x=this.p[i]-p[0],y=this.p[i+1]-p[1],z=this.p[i+2]-p[2];
      if(axis){
        const t=x*axis[0]+y*axis[1]+z*axis[2];
        x-=t*axis[0];y-=t*axis[1];z-=t*axis[2];
      }
      const j=i/3*4;
      r[j]=x;r[j+1]=y;r[j+2]=z;r[j+3]=0;
    }
    this.measure(from);
  }
  face(pts,c,f=0,out=null){
    const a=this.count;
    super.face(pts,c,f,out);
    if(!this.busy){
      const edge=pts.slice(1).map(q=>add(q,pts[0],-1)).sort((a,b)=>Math.hypot(...b)-Math.hypot(...a))[0];
      this.stroke(a,pts[0],mul(edge,1/(Math.hypot(...edge)||1)));
    }
  }
  rod(p,q,r,c,f=0,n=7,tip=r,caps=true){
    const a=this.count,u=add(q,p,-1);
    this.busy=true;super.rod(p,q,r,c,f,n,tip,caps);this.busy=false;
    this.stroke(a,p,mul(u,1/(Math.hypot(...u)||1)));
  }
  box(p,size,c,f=0,frame=axes){
    const a=this.count;
    this.busy=true;super.box(p,size,c,f,frame);this.busy=false;
    this.stroke(a,p,frame[size.indexOf(max(...size))]);
  }
  ball(p,size,c,f=0,n=8,frame=axes){
    const a=this.count;
    this.busy=true;super.ball(p,size,c,f,n,frame);this.busy=false;
    this.stroke(a,p);
  }
  pad(p,size,c,f=0,b=.005,frame=axes){
    const a=this.count;
    this.busy=true;super.pad(p,size,c,f,b,frame);this.busy=false;
    this.stroke(a,p,frame[size.indexOf(max(...size))]);
  }
  // Flush strips, bevels, stitched hems and ridged leaves. Collapse
  // both edges to the same root and tip. Gust is zero at the stem.
  strip(a,b,c,d,ink,out=Y,f=0,gust=0){
    const i=this.count;
    super.face([a,b,c,d],ink,f,out);
    if(i===this.count)return;
    const u=mix(a,d,.5),v=mix(b,c,.5);
    for(const [p,q,w] of [[a,u,0],[b,v,gust],[c,v,gust],[d,u,0]])
      this.relief.push(p[0]-q[0],p[1]-q[1],p[2]-q[2],w);
    this.measure(i);
  }
  // Fan around the midrib, across the base and tip. The two halves
  // share the entire ridge, even during taper and wind flex.
  leaflet(root,mid,tip,edge,c,gust){
    const i=this.count;
    super.face([mid,root,edge,tip],c,0,Y);
    if(this.count===i)return;
    this.relief.push(0,0,0,.41*gust,0,0,0,0,...add(edge,mid,-1),.41*gust,0,0,0,gust);
    this.measure(i);
  }
  // Rolled trim with continuous joins. Shared ring vertices collapse
  // exactly on their own centreline, including the final segment.
  rim(p,u,v,r,w,ink,n=18,f=0){
    const normal=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
    const inner=oval(p,u,v,r-w*.5,r-w*.5,n),outer=oval(p,u,v,r+w*.5,r+w*.5,n);
    for(let j=0;j<n;j++){
      const k=(j+1)%n;
      this.strip(inner[j],inner[k],outer[k],outer[j],ink,normal,f);
    }
  }
  line(points,r,c,f=0,n=5){
    for(let i=1;i<points.length;i++)this.rod(points[i-1],points[i],r,c,f,n,r,false);
  }
  // Apply the surveyed rigid frame to this set of fittings once.
  place({x,z,yaw=0}){
    const c=cos(yaw),s=sin(yaw);
    const spin=(arr,i,rounding=false)=>{
      const u=arr[i],v=arr[i+2],a=c*u+s*v,b=-s*u+c*v;
      arr[i]=rounding?round(a):a;arr[i+2]=rounding?round(b):b;
    };
    for(let i=0;i<this.count;i++){
      spin(this.p,i*3);this.p[3*i]+=x;this.p[3*i+2]+=z;
      spin(this.n,i*3,true);spin(this.relief,i*4);
    }
  }
  mesh(name,material,room=false){
    // Sort once. A prefix of this same index buffer draws every resolved
    // stroke in a single call, without rebuilding or re-uploading it.
    const widths=new Uint16Array(this.count),sorted=[],bands=this.bands=[];
    for(const {width,start,end} of this.strokes.sort((a,b)=>b.width-a.width)){
      if(!bands.length||bands.at(-1).width!==width)bands.push({width,count:0});
      for(let i=start;i<end;i++){
        const j=this.i[i];widths[j]=width;sorted.push(j);
      }
      bands.at(-1).count=sorted.length;
    }
    if(sorted.length!==this.i.length)throw Error('Missing fitting width '+name);
    this.i=sorted;
    const m=super.mesh(name,material,room),g=m.geometry;
    // Keep positions in metres. Sixteen signed bits leave the closed
    // centreline within 0.016 mm without another four full floats.
    if(this.relief.length!==this.count*4)throw Error('Incomplete finish '+name);
    const a=Int16Array.from(this.relief,x=>round(max(-1,min(1,x))*32767));
    g.setAttribute('finish26',new Int16BufferAttribute(a,4,true));
    g.setAttribute('width26',new Uint16BufferAttribute(widths,1));
    g.setDrawRange(0,0);
    g.computeBoundingBox();g.boundingSphere.radius+=.03;
    m.castShadow=m.receiveShadow=false;
    return m;
  }
}
