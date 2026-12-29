// At arm's length the same stone, wood, cloth and turf have a finer
// structure. One neutral, filtered sample on the original surfaces, no
// extra passes or replacement maps. All offsets are local metres. MIT.
import * as T from 'three';
import {stream24} from './court24-textures.js';
const {sin,cos,PI,round,floor,min,max}=Math;

// Four channels share one square. Each has exactly the same mean at the
// base level. Repeatable granular chips, cut grain, linen and grass blades.
function makeSample26(compact){
  const n=128,count=n*n,data=new Uint8Array(4*count),r=stream24(26012);
  const chip=Float32Array.from({length:count/4},()=>r()-.5);
  const stems=Float32Array.from({length:count/8},()=>r()-.5);
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const i=4*(x+y*n),u=x*2*PI/n,v=y*2*PI/n;
    const fiber=sin(18*u+1.22*sin(3*v)+.74*cos(u+2*v));
    const grain=sin(39*u+.32*sin(7*v+4*u)+1.71*cos(3*v-.9*sin(8*u)));
    const twill=(x+y)%8<4?sin(x*PI*.5):cos(y*PI*.5);
    const a=(x+floor(y*.875))%n,b=(x+floor(y*.39))%n;
    const grass=stems[a+n*floor(y/8)]+stems[b+n*(floor((y+5)/8)%(n/8))];
    const pebble=chip[(x>>1)+(y>>1)*(n>>1)];
    data[i]=round(127.5+111*(r()-.5)+127*pebble);
    data[i+1]=round(127.5+38*fiber+48*grain+53*(r()-.5));
    data[i+2]=round(127.5+69*twill+36*(r()-.5));
    data[i+3]=round(127.5+85*grass+67*(r()-.5));
  }
  // Preserve the original average in linear colour. Distribute the last
  // rounding errors instead of writing a bright or dark row at an edge.
  for(let c=0;c<4;c++){
    let d=127.5*count;
    for(let i=c;i<data.length;i+=4)d-=data[i];
    for(let i=0;d!==0;i++){
      const j=c+4*((i*7723)%count),x=data[j];
      const v=min(255,max(0,x+Math.sign(d)));
      data[j]=v;d-=v-x;
    }
  }
  const t=new T.DataTexture(data,n,n);
  t.name='Finish 26 · grain and weave';
  t.wrapS=t.wrapT=T.RepeatWrapping;t.generateMipmaps=true;
  t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;
  t.anisotropy=compact?2:4;t.needsUpdate=true;
  return t;
}

// The light field still belongs to Property24. Centre-eye distance is
// shared, while ordinary mip selection follows each eye's perspective.
const sample26=`
uniform sampler2D fabric26;
uniform vec3 pupil26;
float grainFactor26(vec3 p,vec2 uv,vec4 weights){
  vec3 dp=p-pupil26;
  float d2=dot(dp,dp);
  vec2 du=dFdx(uv),dv=dFdy(uv);
  if(d2>=36.)return 1.;
  vec4 sample26=textureGrad(fabric26,uv,du,dv)-vec4(.5);
  return 1.+(1.-smoothstep(2.25,36.,d2))*dot(weights,sample26);
}
`;
const generic26=`
varying vec3 point26;
uniform vec2 repeat26;
uniform vec4 weight26;
`;
const room26=`
  vec2 coverUV26=abs(n.y)>.73?p.xz:(abs(n.x)>abs(n.z)?p.zy:p.xy);
  bool plank26=tag==1.||tag==6.;
  bool cloth26=tag==2.||tag==8.||tag==9.;
  bool stone26=tag==5.||tag==7.||tag==10.;
  vec4 weights26=vec4(stone26?.23:0.,plank26?.36:0.,cloth26?.29:0.,0.);
  vec2 tile26=plank26?vec2(3.32,.87):vec2(cloth26?3.4:2.31);
  base*=grainFactor26(p,coverUV26*tile26,weights26);
`;

export function surfaces26(id,group,frame){
  const sample=makeSample26(frame.compact),bindings=new Map();
  const patch=(name,scale,gain)=>{
    const mesh=group.getObjectByName(name),m=mesh?.material;
    if(!m||bindings.has(m))throw Error('Missing or shared surface '+name);
    const room=m.isShaderMaterial,eye=frame.eyeOf(mesh.parent);
    if(!room&&(!m.map||!mesh.geometry.attributes.uv))throw Error('Missing mapped surface '+name);
    const old={onBeforeCompile:m.onBeforeCompile,customProgramCacheKey:m.customProgramCacheKey};
    const uniforms={fabric26:{value:sample},pupil26:{value:eye}};
    if(!room){
      uniforms.repeat26={value:new T.Vector2(...scale)};
      uniforms.weight26={value:new T.Vector4(...gain)};
    }
    bindings.set(m,{old,uniforms});
    m.onBeforeCompile=function(shader,renderer){
      old.onBeforeCompile.call(this,shader,renderer);
      Object.assign(shader.uniforms,uniforms);
      if(room){
        const at='vec3 base=vInk.rgb;';
        if(!shader.fragmentShader.includes(at))throw Error('Missing Brookhaven room shader');
        shader.fragmentShader=sample26+shader.fragmentShader.replace(at,at+room26);
      }else{
        const vertex='#include <begin_vertex>',frag='#include <map_fragment>';
        if(!shader.vertexShader.includes(vertex)||!shader.fragmentShader.includes(frag))throw Error('Missing finish stage');
        shader.vertexShader='varying vec3 point26;\n'+shader.vertexShader.replace(vertex,vertex+'\npoint26=position;');
        shader.fragmentShader=generic26+sample26+shader.fragmentShader.replace(frag,frag+`
          diffuseColor.rgb*=grainFactor26(point26,vMapUv*repeat26,weight26);
        `);
      }
    };
    m.customProgramCacheKey=function(){
      const key=old.customProgramCacheKey===T.Material.prototype.customProgramCacheKey?
        old.onBeforeCompile.toString():old.customProgramCacheKey.call(this);
      return key+'|fabric26-v1';
    };
    m.needsUpdate=true;
  };
  if(id==='homestead'){
    patch('Bermuda grass',[9,9],[.11,0,0,.44]);
    patch('Poured limestone',[4.5,4.5],[.31,0,0,0]);
    patch('Basalt and chips',[5.1,5.1],[.46,0,0,0]);
    patch('Cedar and bark',[1.87,1.26],[.07,.48,0,0]);
    patch('Brookhaven · red brick',[6.08,5.33],[.34,0,0,0]);
    patch('Brookhaven · ground floor');
  }else{
    patch('Cedar and bark',[1.87,1.26],[.07,.48,0,0]);
    for(const [key,n] of [['suite',98],['roof',68],['lobby',94]])
      patch('Riviera · '+key+' / floor',[n,n],key==='suite'?[.09,0,.33,0]:[.27,0,0,0]);
    patch('Riviera · suite / solid',[1.9,1.9],[.091,0,.173,0]);
  }
  return {sample,bindings,dispose(){
    if(!bindings.size)return;
    for(const [m,{old,uniforms}] of bindings){
      Object.assign(m,old);
      if(m.uniforms)for(const [k,v] of Object.entries(uniforms))if(m.uniforms[k]===v)delete m.uniforms[k];
      m.needsUpdate=true;
    }
    bindings.clear();sample.dispose();
  }};
}
