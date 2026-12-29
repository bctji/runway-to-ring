// Generated once per visit. All drawing happens in typed arrays so these
// maps work on a headset and in the headless geometry checks without a DOM.
import * as T from 'three';
import {home24,offset24} from './court24-plan.js';
const {floor,ceil,max,min,sin,cos,PI}=Math;
export function stream24(seed){
  return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
}
function texture(data,n,wrap=true){
  const t=new T.DataTexture(data,n,n,T.RGBAFormat);
  t.colorSpace=T.SRGBColorSpace;
  t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;
  if(wrap)t.wrapS=t.wrapT=T.RepeatWrapping;
  t.anisotropy=wrap?4:1;t.generateMipmaps=true;t.needsUpdate=true;
  return t;
}
function noise24(r,n,tile){
  const field=Float32Array.from({length:tile*tile},()=>r()-.5),s=tile/n;
  function sample(x,y){return field[(x%tile)+(y%tile)*tile]}
  return (x,y)=>{
    const u=floor(x*s),v=floor(y*s),a=x*s-u,b=y*s-v;
    return (sample(u,v)*(1-a)+sample(u+1,v)*a)*(1-b)+(sample(u,v+1)*(1-a)+sample(u+1,v+1)*a)*b;
  };
}
function yardMap(key,n,r){
  const data=new Uint8ClampedArray(n*n*4),lo=noise24(r,n,6),mid=noise24(r,n,29),hi=noise24(r,n,81);
  const brick=[.94,.86,.91,.96,.99,.85,.89,.82,.98,.90,.87,.953];
  for(let y=0,i=0;y<n;y++)for(let x=0;x<n;x++,i+=4){
    const u=x/n,v=y/n;
    const a=lo(x,y),b=mid(x,y),c=hi(x,y),g=r()+r()-1;
    let q,R,G,B;
    if(key==='turf'){
      // Mottled emerald and straw with overlapping lines from a reel mower.
      q=a*28+b*26+c*31+g*38+(u<.5?-5:3);
      R=122+q+14*a;G=152+q*.99;B=68+q*.61;
    }else if(key==='road'){
      q=97+12*a+9*b+16*c+44*g+(r()<.032?33:0);
      R=q+1;G=q+1;B=q+5;
    }else if(key==='walk'){
      q=202+14*a+12*b+9*c+26*g+(r()<.014?-17:0);
      R=q;G=q-11;B=q-30;
    }else if(key==='brick'){
      const row=floor(v*24),p=u*9+(row%2)*.5,py=(v*24)%1,px=p%1;
      q=brick[(floor(p%9)+row*7+floor(row/4)*3)%brick.length];
      q=q*248+11*b+24*g+15*a+16*c;
      if(py<.104||px<.039){R=242+9*g;G=246+10*g;B=245+11*g}
      else{q+=py>.94?9:py<.17?-24:0;R=q;G=q-6;B=q-14}
    }else if(key==='roof'){
      const row=floor(v*18),p=u*6+row*1.371,py=(v*18)%1;
      q=194+35*g+39*b+48*lo(floor(p)*n/6,row*n/18);
      q*=p%1<.024||py<.098?.57:py<.19?.79:py>.927?1.09:1;
      R=q;G=q-1;B=q;
    }else{
      q=210+37*mid(x,y*.15)+23*c+20*g+27*sin((u+a*.053)*PI*18)+12*sin((u+b*.01)*PI*53);
      R=q;G=q-7;B=q-13;
    }
    data[i]=R;data[i+1]=G;data[i+2]=B;data[i+3]=255;
  }
  if(key==='turf')for(let j=0;j<n*n*.20;j++){
    const x=r()*n,y=r()*n,c=65*(r()-.5),slant=r()-.57,len=1+floor(r()*n/98);
    for(let k=0;k<len;k++){
      const start=4*((floor(x+k*slant+n)%n)+(floor(y+k)%n)*n);
      for(let d=start;d<start+3;d++)data[d]+=c;
    }
  }
  return texture(new Uint8Array(data.buffer),n);
}
// A spray of variable-length twigs with paired pointed leaves. White
// transparent texels keep the fringes green when the mip chain filters.
function leaves(n,r){
  const data=new Uint8ClampedArray(n*n*4);
  for(let k=0;k<data.length;k+=4)data[k]=data[k+1]=data[k+2]=204;
  function leaf(x,y,az,len,w,color,wood=false){
    const s=sin(az),c=cos(az),pad=ceil(max(len,w));
    const j0=max(0,floor(y)-pad),j1=min(n,ceil(y)+pad);
    const i0=max(0,floor(x)-pad),i1=min(n,ceil(x)+pad);
    for(let j=j0;j<j1;j++)for(let i=i0;i<i1;i++){
      const u=((i-x)*c+(j-y)*s)/len,v=(-(i-x)*s+(j-y)*c)/w;
      if(u*u+Math.abs(v)**1.43>1)continue;
      const k=4*(i+n*j),q=color+(v>.04?13:-9)+u*18;
      data[k]=wood?q*1.09:q;data[k+1]=q;data[k+2]=q*.91;data[k+3]=255;
    }
  }
  for(let i=0;i<17;i++){
    const a=(i+r()*.59)*2*PI/17,d=(.231+.183*r())*n;
    const ux=cos(a),uy=sin(a);
    leaf(n*.5+ux*d*.5,n*.5+uy*d*.5,a,d*.52,n*.005,144,true);
    const pairs=4+floor(3*r());
    for(let j=1;j<=pairs;j++)for(const side of [-1,1]){
      const m=d*(j+.12*side)/pairs,angle=a+side*(.57+r()*.657);
      const l=(.026+r()*.046)*n;
      leaf(n*.5+ux*m+cos(angle)*l*.84,n*.5+uy*m+sin(angle)*l*.84,angle,l,l*(.38+.154*r()),126+67*r()+51*j/pairs);
    }
  }
  return texture(new Uint8Array(data.buffer),n,false);
}
export function maps24(compact,foliage=false){
  if(foliage)return {wood:yardMap('wood',256,stream24(723)),leaves:leaves(compact?128:256,stream24(574))};
  const r=stream24(2401999),n=compact?256:512;
  return {
    turf:yardMap('turf',n,r),road:yardMap('road',n,r),walk:yardMap('walk',n,r),
    roof:yardMap('roof',256,r),wood:yardMap('wood',256,r),
    brick:yardMap('brick',n,r),leaves:leaves(compact?128:256,r)
  };
}

// The shade texture is in court coordinates on UV channel 1. Contact
// occlusion stays in both modes. For renderers without live shadows,
// project the actual exterior triangles (including leaf transparency)
// once onto the ground in the same direction as Court 01's summer sun.
export function shade24(compact,shadows){
  const n=compact?768:1280,scale=n/112,x0=-63,z0=-66;
  const mask=new Uint8Array(n*n),ao=new Uint8Array(n*n);
  function pool(x,z,w,d,depth=.47){
    const u=(x-x0)*scale,v=(z-z0)*scale,a=.5*w*scale,b=.5*d*scale;
    for(let j=max(0,floor(v-b));j<=min(n-1,ceil(v+b));j++){
      const y=((j-v)/b)**2;
      for(let i=max(0,floor(u-a));i<=min(n-1,ceil(u+a));i++){
        const f=1-y-((i-u)/a)**2;
        if(f>0)ao[n*j+i]=max(ao[n*j+i],255*depth*f*f);
      }
    }
  }
  function project(p,i,uv,leaf){
    if(shadows)return;
    const px=new Float32Array(p.length/3),py=new Float32Array(px.length);
    for(let a=0,k=0;k<p.length;a++,k+=3){
      px[a]=(p[k]+p[k+1]*31/37-x0)*scale;
      py[a]=(p[k+2]-p[k+1]*40/37-z0)*scale;
    }
    const tex=leaf?.image;
    for(let k=0;k<i.length;k+=3){
      const a=i[k],b=i[k+1],c=i[k+2],x=px[a],y=py[a];
      if(max(p[3*a+1],p[3*b+1],p[3*c+1])<.09)continue;
      const ux=px[b]-x,uy=py[b]-y,vx=px[c]-x,vy=py[c]-y;
      const den=ux*vy-uy*vx;if(Math.abs(den)<.012)continue;
      const ix=max(0,ceil(min(x,px[b],px[c]))),jx=min(n-1,floor(max(x,px[b],px[c])));
      const iy=max(0,ceil(min(y,py[b],py[c]))),jy=min(n-1,floor(max(y,py[b],py[c])));
      for(let j=iy;j<=jy;j++)for(let s=ix;s<=jx;s++){
        if(mask[n*j+s])continue;
        const u=((s-x)*vy-(j-y)*vx)/den,v=((j-y)*ux-(s-x)*uy)/den;
        if(u<0||v<0||u+v>1)continue;
        if(tex){
          const U=(1-u-v)*uv[2*a]+u*uv[2*b]+v*uv[2*c];
          const V=(1-u-v)*uv[2*a+1]+u*uv[2*b+1]+v*uv[2*c+1];
          if(tex.data[4*(floor(U*(tex.width-1))+floor(V*(tex.height-1))*tex.width)+3]<100)continue;
        }
        mask[n*j+s]=140;
      }
    }
  }
  // The house is drawn independently. A ground silhouette protects the
  // shade behind it even in the inexpensive mode.
  function block(x,z,w,d,h){
    const pts=[];
    for(const y of [0,h])for(const v of [-1,1])for(const u of [-1,1]){
      const [X,Z]=offset24(home24,x+w*u/2,z+d*v/2);pts.push(X,y,Z);
    }
    project(pts,[0,1,2,2,1,3,4,5,6,6,5,7,0,1,4,4,1,5,2,3,6,6,3,7,0,2,4,4,2,6,1,3,5,5,3,7]);
    for(const v of [-1,1])for(let s=-w*.49;s<w*.5;s+=.63){
      const [X,Z]=offset24(home24,x+s,z+d*v*.49);pool(X,Z,3.94,3.94,.56);
    }
  }
  block(-3.165,-5.15,10.67,10.3,6.43);block(-6,.62,5.04,1.24,6.43);
  block(5.31,-2.1,6.32,8.6,3.55);block(-.77,1.03,5.52,2.06,3.1);
  function finish(){
    const result=new Uint8Array(n*n);result.fill(255);
    for(let j=1;j<n-1;j++)for(let k=n*j+1;k<n*(j+1)-1;k++){
      const projected=(4*mask[k]+mask[k+1]+mask[k-1]+mask[k+n]+mask[k-n])/8;
      result[k]=max(39,(255-ao[k])*(1-projected/255));
    }
    const t=new T.DataTexture(result,n,n,T.RedFormat);t.channel=1;
    t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;t.needsUpdate=true;
    return t;
  }
  const uv=p=>{
    const out=new Float32Array(p.length*2/3);
    for(let j=0,k=0;k<p.length;j+=2,k+=3){out[j]=(p[k]-x0)/112;out[j+1]=(p[k+2]-z0)/112}
    return new T.BufferAttribute(out,2);
  };
  return {pool,project,finish,uv};
}
