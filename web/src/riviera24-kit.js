// Riviera · shared furniture geometry and finishes.
// Mason24 is the same small local indexed mesh builder used by the house.
import * as T from 'three';
import {Mason24,axes,X,Y,Z,add,mul,yaw24,pitch24,roll24,stain} from './house24-mesh.js';
import {obstaclesRiviera24} from './riviera24-plan.js';
export {T,Mason24,axes,X,Y,Z,add,mul,yaw24,pitch24,roll24,stain};
const {cos,sin,PI,min,max,abs,floor,ceil}=Math;
export const tau=2*PI;
export const A=Object.freeze({
  shell:0xeee0bf,limestone:0xd9c5a6,plaster:0xf6e9d6,ivory:0xfff6df,white:0xfffcf5,
  stone:0xb79f86,wood:0xa66a43,oak:0xc28d53,walnut:0x6d402b,bronze:0x614536,
  shadow:0x302e32,charcoal:0x212b30,brass:0xce9853,polish:0xf8d17e,chrome:0xb6c4c2,
  teal:0x197f84,pool:0x479c9d,lagoon:0x1a565e,jade:0x2a7470,aqua:0x6ac4bc,foam:0xc5e7d6,
  navy:0x213748,ocean:0x466377,mist:0x7d9ba1,sky:0x99c6d2,ink:0x182736,
  coral:0xdb6845,apricot:0xf0a267,orange:0xf38c35,lemon:0xffdf73,saffron:0xefb452,
  yellow:0xf7d567,red:0xc74e39,clay:0xbe6a4e,linen:0xf4e6cf,flax:0xd5ba90,
  green:0x50753c,sage:0x85a263,palm:0x296448,soil:0x503628,leaf:0x468258
});
export function rng24(seed){
  return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
}
export function tex24(data,n,{linear=false,wrap=true}={}){
  const t=new T.DataTexture(new Uint8Array(data.buffer),n,n);
  t.colorSpace=linear?T.NoColorSpace:T.SRGBColorSpace;
  if(wrap)t.wrapS=t.wrapT=T.RepeatWrapping;
  t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;
  t.generateMipmaps=true;t.anisotropy=4;t.needsUpdate=true;return t;
}
function flax(){
  const n=256,r=rng24(7403),data=new Uint8ClampedArray(n*n*4);
  for(let i=0;i<n*n;i++){
    const q=247+(r()+r()-1)*13+4*cos(i*PI)+3*sin(floor(i/n)*PI/2);
    data[4*i]=q;data[4*i+1]=q;data[4*i+2]=q;data[4*i+3]=255;
  }
  return tex24(data,n);
}
export function materials24(){
  const cloth=flax();
  const solid=new T.MeshLambertMaterial({vertexColors:true,map:cloth});
  const leaf=solid.clone();leaf.side=T.DoubleSide;
  const glass=new T.MeshPhongMaterial({vertexColors:true,transparent:true,opacity:.106,
    color:0xcee9f2,specular:0x98b9cf,shininess:62,depthWrite:false,side:T.DoubleSide});
  glass.forceSinglePass=true;
  const metal=new T.MeshPhongMaterial({vertexColors:true,specular:0x756657,shininess:35});
  const bright=new T.MeshBasicMaterial({vertexColors:true});
  return {solid,leaf,glass,metal,bright};
}
// Shadow is a one-time orthographic projection onto each floor. Keep
// broad contact areas soft, and retain the stripe cuts in the pergola.
function floorMap(key,p,i,n){
  const size=key==='lobby'?46:32,k=n/size,half=size/2;
  const shade=new Uint8Array(n*n),ao=new Uint8Array(n*n);
  const px=new Float32Array(p.length/3),pz=new Float32Array(px.length);
  const sun=key==='roof'?[31/37,-40/37]:[.257,-.314];
  for(let a=0;a<px.length;a++){
    px[a]=(half+p[3*a]+p[3*a+1]*sun[0])*k;
    pz[a]=(half+p[3*a+2]+p[3*a+1]*sun[1])*k;
  }
  for(let j=0;j<i.length;j+=3){
    const a=i[j],b=i[j+1],c=i[j+2];
    if(max(p[3*a+1],p[3*b+1],p[3*c+1])<.042||min(p[3*a+1],p[3*b+1],p[3*c+1])>3.5)continue;
    const x=px[a],z=pz[a],ux=px[b]-x,uz=pz[b]-z,vx=px[c]-x,vz=pz[c]-z;
    const den=ux*vz-vx*uz;if(abs(den)<.01)continue;
    const x0=max(1,ceil(min(x,px[b],px[c]))),x1=min(n-2,floor(max(x,px[b],px[c])));
    const z0=max(1,ceil(min(z,pz[b],pz[c]))),z1=min(n-2,floor(max(z,pz[b],pz[c])));
    for(let t=z0;t<=z1;t++)for(let s=x0;s<=x1;s++){
      const root=t*n+s;if(shade[root])continue;
      const u=((s-x)*vz-(t-z)*vx)/den,v=((t-z)*ux-(s-x)*uz)/den;
      if(u>=0&&v>=0&&u+v<=1)shade[root]=key==='roof'?98:46;
    }
  }
  for(const o of obstaclesRiviera24[key]){
    for(let v=max(0,floor((o.z+half-o.d*.5-.75)*k));v<=min(n-1,(o.z+half+o.d*.5+.75)*k);v++)
    for(let u=max(0,floor((o.x+half-o.w*.5-.75)*k));u<=min(n-1,(o.x+half+o.w*.5+.75)*k);u++){
      const dx=max(abs(u/k-half-o.x)-o.w*.387,0),dz=max(abs(v/k-half-o.z)-o.d*.387,0);
      ao[u+n*v]=max(ao[u+n*v],63*max(0,1-(dx*dx+dz*dz)*2.61)**2);
    }
  }
  const data=new Uint8ClampedArray(n*n*4),r=rng24(44291);
  for(let v=0;v<n;v++)for(let u=0;u<n;u++){
    const b=u+v*n,x=u/k-half,z=v/k-half;
    const sh=u&&u<n-1&&v&&v<n-1?(4*shade[b]+shade[b-n]+shade[b+n]+shade[b-1]+shade[b+1])/8:shade[b];
    const dim=(255-ao[b])*(255-sh)/(255*255);
    let q=212+(r()+r()-1)*13;
    if(key==='suite'){
      const bend=sin(2.2*x+.7*sin(z))*cos(.73*z);
      const grid=cos(PI*v)+sin(.5*PI*u);
      q+=7*bend+6*grid;
      const border=max(abs(x-2.125)/7.18,abs(z+1.08)/8.34);
      if(abs(border-.977)<.005||abs(border-.948)<.0031)q-=47;
    }else{
      const tile=key==='roof'?.84:1.18;
      const a=floor(x/tile),b=floor(z/tile);
      const seam=min(abs(x-a*tile),abs(z-b*tile));
      q+=9*sin(a*21+b*32)+2*sin(x*25+cos(z*1.35)+sin(x*4.4));
      if(seam<size*.62/n)q-=33;
    }
    const idx=b*4;
    data[idx]=q*dim;data[idx+1]=(q-14)*dim;data[idx+2]=(q-33)*dim+8*(1-dim);data[idx+3]=255;
  }
  return tex24(data,n,{wrap:false});
}
export function part24(name,y=0){
  const group=new T.Group();group.name='Riviera · '+name;group.position.y=y;
  return {group,solid:new Mason24([.72,.72]),metal:new Mason24(),leaf:new Mason24([.96,.96]),
    glass:new Mason24(),bright:new Mason24(),floor:new Mason24([1,1])};
}
export function floor24(b,x0,z0,x1,z1,size=32,c=0xffffff){
  const pts=[[x0,0,z0],[x0,0,z1],[x1,0,z1],[x1,0,z0]];
  b.floor.face(pts,c,0,Y,pts.map(([x,,z])=>[.5+x/size,.5+z/size]));
}
export function finish24(b,mats,key,compact=false){
  for(const id of ['solid','leaf','metal','glass','bright','floor']){
    const batch=b[id];
    if(!batch.count)continue;
    let mat=mats[id];
    if(id==='floor'){
      const {p,i}=b.solid;
      const map=floorMap(key,p,i,key==='roof'?(compact?512:896):512);
      mat=new T.MeshLambertMaterial({vertexColors:true,map});
    }
    const mesh=batch.mesh(b.group.name+' / '+id,mat);
    mesh.castShadow=mesh.receiveShadow=false;
    if(id==='glass')mesh.renderOrder=1;
    b.group.add(mesh);
  }
  return b.group;
}
export function ring24(g,x,y,z,r,t,c,vertical=false,segments=24,parts=5){
  // Indexed facets around the centreline, suitable for the rescue float,
  // water glasses, bases and polished rails.
  function point(a,b){
    const d=r+t*cos(b),f=t*sin(b);
    return vertical?[x+d*cos(a),y+d*sin(a),z+f]:[x+d*cos(a),y+f,z+d*sin(a)];
  }
  for(let j=0;j<segments;j++){
    const a=j*tau/segments,b=(j+1)*tau/segments;
    for(let t=0;t<parts;t++){
      const u=t*tau/parts,v=(t+1)*tau/parts;
      const pts=[point(a,u),point(b,u),point(b,v),point(a,v)];
      g.face(vertical?pts:pts.reverse(),c);
    }
  }
}
export function star24(g,x,y,z,r,c,u=X,v=Y){
  // The brass compass rose recurs at the lift, headboard and pool bar.
  const p=[x,y,z],at=i=>add(add(p,u,cos(i*PI/8)*r*(i%2?.238:i%4?.64:1)),v,sin(i*PI/8)*r*(i%2?.238:i%4?.64:1));
  for(let i=0;i<16;i++)g.face([p,at(i),at(i+1)],i%2?c:stain(c,.79));
}
export function palm24(b,x,z,index){
  const {solid:g,leaf}=b,c=index%2?A.jade:A.clay,r=rng24(7777+index);
  g.rod([x,.021,z],[x,.683,z],.336,c,0,14,.504);
  g.rod([x,.603,z],[x,.691,z],.509,A.shell,0,14,.516);
  g.rod([x,.688,z],[x,.696,z],.444,A.soil,0,14);
  g.rod([x,.683,z],[x+.084,1.677,z],.077,A.wood,0,7,.049);
  ring24(b.metal,x,.651,z,.513,.017,A.brass,false,15,4);
  for(let j=0;j<22;j++){
    const a=j*2.39,top=j%4!==0,h=top?1.55:.742,radius=.412+.539*r(),rise=top?.41+.625*r():.35+.39*r();
    const at=(k,s)=>{
      const q=radius*k,d=(top?.121:.143)*sin(PI*k)*s;
      return [x+.08+cos(a)*q-sin(a)*d,h+rise*sin(k*2.38)-.33*k*k-(s?.036:0),z+sin(a)*q+cos(a)*d];
    };
    const color=[A.green,A.palm,A.sage,A.leaf][j%4];
    for(const s of [-1,1])for(let i=0;i<5;i++){
      const u=i/5,v=(i+1)/5;
      leaf.face([at(u,0),at(v,0),at(v,s),at(u,s)],s===1?color:stain(color,.823));
    }
  }
}
export function glassRail24(b,x0,z0,x1,z1,h=1.09,n=6,frameless=false){
  const g=b.metal,dx=x1-x0,dz=z1-z0;
  if(!frameless)g.rod([x0,h,z0],[x1,h,z1],.022,A.brass,0,7,.022,false);
  for(let i=0;i<=n;i++){
    const x=x0+dx*i/n,z=z0+dz*i/n;
    if(!frameless||i===0||i===n)g.b(x,h/2,z,.042,h,.042,A.chrome);
    else g.b(x,.214,z,.094,.192,.094,A.brass);
    g.b(x,.106,z,.079,.194,.084,A.bronze);
    if(i!==n)b.glass.face([[x,.083,z],[x+dx/n,.083,z+dz/n],[x+dx/n,h-.022,z+dz/n],[x,h-.022,z]],A.sky);
  }
}
