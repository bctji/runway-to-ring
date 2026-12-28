// Original Gateway finishes, exhaust and surface work. The host supplies the
// Sun and the shared, code-painted noise volume. Each effect is one draw for
// both the regular and the lower detail set. All positions are metres. MIT.
import * as THREE from 'three';
import {noiseBlock} from './fx-volume.js';
import {Batch15} from './fleet-view15-geometry.js';

export const LAMP18=Object.freeze({ice:0xdafbff,amber:0xffad37,stop:0xff3844,go:0x44ffba,
  blue:0x73c6fa,pane:0x133d52,light:0xb9f7ee});
const lamps=new Set([LAMP18.ice,LAMP18.amber,LAMP18.blue,LAMP18.stop,LAMP18.go,LAMP18.light]);
const metal=new Set([0x74868d,0x8b9baa,0x505e68,0xaab7bf,0x526578,0xb19570,0xb6c4cd]);

export class Finish18 extends Batch15 {
  constructor(){super();this.finish=[];}
  vertex(p,color){
    const v=super.vertex(p,color);
    this.finish.push(metal.has(color)?.88:color===LAMP18.pane?1:.17,lamps.has(color)?1:0);
    return v;
  }
  // Sharp folds on flat boxes. Lofted tanks and pressure bottles keep
  // continuous normals around each ring.
  box(x,y,z,l,h,w,color){
    const p=(i,j,k)=>[x+i*l*.5,y+j*h*.5,z+k*w*.5];
    for(const s of [-1,1]){
      this.quad(p(s,-1,-1),p(s,1,-1),p(s,1,1),p(s,-1,1),color);
      this.quad(p(-1,s,-1),p(-1,s,1),p(1,s,1),p(1,s,-1),color);
      this.quad(p(-1,-1,s),p(1,-1,s),p(1,1,s),p(-1,1,s),color);
    }
  }
  geometry(){
    const g=super.geometry();
    g.setAttribute('aFinish18',new THREE.Float32BufferAttribute(this.finish,2));
    return g;
  }
}

// Use Three's actual directional and hemispheric lights, with an additional
// local rim from the open sky and the work lights under the engine skirt.
export function finish18(kind='body'){
  const mat=new THREE.MeshPhongMaterial({vertexColors:true,side:THREE.DoubleSide,
    shininess:37,specular:0x4b5861});
  const state={hot:{value:0},feed:{value:0},flow:{value:0}};
  mat.userData.coat=state;
  mat.customProgramCacheKey=()=> 'freight18-satin3-'+kind;
  mat.onBeforeCompile=program=>{
    program.uniforms.uHot18=state.hot;
    program.uniforms.uFeed18=state.feed;
    program.uniforms.uFlow18=state.flow;
    program.vertexShader=`
      attribute vec2 aFinish18;
      varying vec2 vFinish18;
      varying vec3 vRaw18;
      varying vec3 vObject18;
    `+program.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vFinish18=aFinish18;
      vRaw18=position;
      vObject18=normal;
    `);
    program.fragmentShader=`
      uniform float uHot18;
      uniform float uFeed18;
      uniform float uFlow18;
      varying vec2 vFinish18;
      varying vec3 vRaw18;
      varying vec3 vObject18;
    `+program.fragmentShader.replace('#include <lights_phong_fragment>',`
      #include <lights_phong_fragment>
      material.specularStrength*=mix(0.10,1.15,vFinish18.x);
    `).replace('#include <opaque_fragment>',`
      vec3 rawN=normalize(vObject18)*(gl_FrontFacing?1.0:-1.0);
      vec3 view18=normalize(vViewPosition);
      float rim18=pow(1.0-clamp(dot(normal,view18),0.0,1.0),3.0);
      float key18=max(0.0,dot(rawN,vec3(-0.78,0.42,0.44)));
      vec3 bounce18=vec3(0.115,0.147,0.18)+key18*vec3(0.34,0.345,0.34);
      vec3 window18=reflect(-view18,normal);
      float sky18=smoothstep(-0.45,0.28,window18.y);
      vec3 strip18=mix(vec3(0.015,0.018,0.022),vec3(0.075,0.112,0.145),sky18);
      strip18+=vec3(0.32,0.39,0.46)*pow(max(0.0,1.0-abs(window18.y-0.17)),16.0);
      outgoingLight=0.84*outgoingLight+diffuseColor.rgb*bounce18
        +strip18*vFinish18.x*(0.52+rim18)+rim18*vec3(0.038,0.053,0.08);
      outgoingLight+=diffuseColor.rgb*vFinish18.y*(2.7+uFeed18);
      #ifdef FREIGHT_SKIN
        float throat18=1.0-smoothstep(-7.55,-4.72,vRaw18.y);
        outgoingLight+=uHot18*throat18*vec3(0.13,0.38,0.73)*(0.4+max(0.0,-rawN.y));
      #endif
      #ifdef FREIGHT_PIPE
        float feed18=fract(2.6*vRaw18.y+uFlow18);
        outgoingLight+=uFeed18*vec3(0.29,0.88,0.92)*(1.0-smoothstep(0.0,0.18,abs(feed18-0.5)));
      #endif
      #include <opaque_fragment>
    `);
  };
  mat.defines=kind==='body'?{FREIGHT_SKIN:1}:kind==='pipe'?{FREIGHT_PIPE:1}:{};
  return mat;
}

const plumeVertex=/* glsl */`
  uniform vec2 uBox;
  varying vec3 vP;
  flat varying vec3 vO;
  void main(){
    vec3 scale18=vec3(uBox.x,uBox.y,uBox.x);
    vP=position*scale18;
    vO=(inverse(modelViewMatrix)*vec4(0.0,0.0,0.0,1.0)).xyz;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(vP,1.0);
  }`;
const plumeFragment=/* glsl */`
  precision highp sampler3D;
  uniform sampler3D uNoise;
  uniform vec2 uBox;
  uniform vec4 uFire; // density fraction, heat, time, untruncated length
  uniform vec4 uDeck; // local up, nozzle clearance
  varying vec3 vP;
  flat varying vec3 vO;
  void main(){
    vec3 ray=normalize(vP-vO);
    float travel=length(vP-vO);
    // Integrate only the difficult central chord of the gas, regardless
    // of whether the eye is beside it or looking along its axis.
    vec3 sign18=step(vec3(0.0),ray)*2.0-1.0;
    vec3 inv=sign18/max(abs(ray),vec3(0.00001));
    vec3 ends=(-vec3(uBox.x,uBox.y,uBox.x)-vO)*inv;
    vec3 starts=(vec3(uBox.x,0.0,uBox.x)-vO)*inv;
    vec3 farEnd=max(ends,starts);
    float hi=min(farEnd.x,min(farEnd.y,farEnd.z));
    float deckRate=dot(ray,uDeck.xyz);
    if(deckRate<-.00001)hi=min(hi,-(dot(uDeck.xyz,vO)+uDeck.w)/deckRate);
    float a=max(0.0001,dot(ray.xz,ray.xz));
    float nearAxis=clamp(-dot(vO.xz,ray.xz)/a,travel,max(travel,hi));
    float air=uFire.x,heat=uFire.y,clock18=uFire.z;
    float radius=1.02+max(0.0,-(vO.y+nearAxis*ray.y))*mix(0.222,0.047,air);
    float halfPath=radius*1.94*inversesqrt(a);
    float lo=max(travel,nearAxis-halfPath);
    hi=min(hi,nearAxis+halfPath);
    if(hi<=lo)discard;
    float ds=(hi-lo)/float(GAS_SAMPLES);
    vec3 light=vec3(0.0);
    float opacity=0.0;
    for(int i=0;i<GAS_SAMPLES;i++){
      vec3 p=vO+ray*(lo+(float(i)+0.5)*ds);
      float x=max(0.0,-p.y),k=x/uFire.w;
      vec2 n=textureLod(uNoise,vec3(p.xz*.152,x*.066-clock18*1.86),0.0).rg-.5;
      float choppy=smoothstep(.02,.65,k);
      vec2 drift=choppy*(n+vec2(sin(x*1.4-clock18*13.0),cos(x*1.8-clock18*11.0))*.11);
      float ph=x*2.26+.18+cos(x*.8)*.22;
      float cell=air*exp(-x*.158);
      float width=(.94+x*mix(.22,.047,air))*(1.0-.18*cell*sin(ph)+choppy*n.x*.41);
      float r=length(p.xz+drift*width*.65)/width;
      float rr=r*r;
      float diffuse18=(1.0-smoothstep(.41,1.0,k+.29*n.y*choppy))*(1.0-smoothstep(.76,1.0,k));
      float cool=exp(-x*mix(.147,.076,air));
      float core=exp(-2.9*rr)*exp(-.16*x);
      float sheath=exp(-1.45*rr)*(1.0-.4*core);
      // The shock diamonds repeat with nozzle phase. Density comes
      // from the native air reading in uFire, once for the whole jet.
      float phasePulse=.5+.5*sin(ph);
      float crest=phasePulse*phasePulse;
      float knot=cell*exp(-5.7*rr)*crest*crest;
      float mix18=smoothstep(.035,.75,k+.27*r+.22*n.y*choppy);
      vec3 blue=mix(vec3(.068,.44,1.85),vec3(.39,1.06,2.52),1.0-air);
      vec3 flame=mix(blue,vec3(3.5,.57,.073),mix18*(.32+.66*air));
      vec3 gas=core*vec3(3.1,4.8,7.2)+knot*vec3(2.85,3.69,4.1)+sheath*flame;
      float fade=diffuse18*cool*(1.0-smoothstep(1.03,1.92,r));
      float thick=(core+.79*sheath+.35*knot)*fade*ds/max(width,.75);
      light+=gas*fade*ds/max(width,.75);
      opacity+=thick;
    }
    float alpha=1.0-exp(-opacity*(.52+.83*heat));
    if(alpha<.003)discard;
    gl_FragColor=vec4(light*(.49+.46*heat)/max(.12,opacity),alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

export function plume18(fine){
  const uniforms={uNoise:{value:noiseBlock()},uBox:{value:new THREE.Vector2()},
    uFire:{value:new THREE.Vector4()},uDeck:{value:new THREE.Vector4()}};
  const shader=new THREE.ShaderMaterial({uniforms,vertexShader:plumeVertex,
    fragmentShader:plumeFragment,transparent:true,depthWrite:false,defines:{GAS_SAMPLES:fine?9:6}});
  const geo=new THREE.BoxGeometry(2,1,2).translate(0,-.5,0);
  geo.boundingSphere=new THREE.Sphere(new THREE.Vector3(0,-12,0),27);
  const mesh=new THREE.Mesh(geo,shader);
  mesh.position.y=-7.47;mesh.renderOrder=5;
  function update(q,basis){
    mesh.visible=q.thrust>.002;
    if(!mesh.visible)return;
    const heat=Math.sqrt(q.thrust),air=Math.min(1,q.airDensity/1.18);
    const vertical=basis[1][1],gap=q.h-7.47*vertical;
    const flare=(.69+.56*heat)*(1+.019*Math.sin(71*q.clock));
    const length=(19+4*air)*flare;
    const span=Math.min(length,Math.max(.05,gap/vertical+1));
    uniforms.uBox.value.set(1.9+span*(.37-.27*air),span);
    uniforms.uFire.value.set(air,heat,q.clock%256,length);
    uniforms.uDeck.value.set(basis[0][1],vertical,basis[2][1],gap);
  }
  return {mesh,update};
}

const washVertex=/* glsl */`
  attribute vec4 aCloud;
  uniform vec4 uSteam;
  varying vec2 vQuad;
  varying vec3 vSeed;
  varying vec3 vTurbulence;
  void main(){
    float life=fract(aCloud.x+uSteam.x*.71);
    float age=min(1.0,life+uSteam.w*.38);
    float spin18=aCloud.y+age*(.12*aCloud.w-.06);
    float dist=1.3+(age*(1.76-age*.76))*(13.0+aCloud.z*9.5);
    float size=(.99+4.22*age)*(.68+.64*aCloud.w);
    float h=.59+age*(.84+1.5*aCloud.z)+.64*sin(life*3.14);
    vec3 local18=vec3(dist*cos(spin18),h,dist*sin(spin18));
    vec4 p=modelViewMatrix*vec4(local18,1.0);
    vec3 up18=normalize(mat3(modelViewMatrix)*vec3(0.0,1.0,0.0));
    vec2 major=length(up18.xy)<.001?vec2(1.0,0.0):normalize(vec2(up18.y,-up18.x));
    vec2 minor=vec2(-major.y,major.x);
    float ratio=mix(1.10,.70,length(up18.xy));
    vec2 delta=size*(major*position.x*1.48+minor*position.y*ratio);
    p.xy+=delta;
    vQuad=position.xy;
    vSeed=vec3(aCloud.x*4.17,aCloud.w*3.82,aCloud.z+uSteam.x*.16);
    vTurbulence=vec3(h+dot(delta,up18.xy),
      smoothstep(.0,.08,life)*(1.0-smoothstep(.51,1.0,life))*(1.0-smoothstep(.64,1.0,age)),
      age);
    gl_Position=projectionMatrix*p;
  }`;
const washFragment=/* glsl */`
  precision highp sampler3D;
  uniform sampler3D uNoise;
  uniform vec4 uSteam; // accepted clock, suspended mass, water share, time since shutdown
  uniform float uFire;
  varying vec2 vQuad;
  varying vec3 vSeed;
  varying vec3 vTurbulence;
  void main(){
    float r=length(vQuad);
    if(r>1.0)discard;
    vec2 n=textureLod(uNoise,vSeed+vec3(vQuad*.32,r*.08),0.0).rg-.5;
    float f=r+.46*n.x+.14*n.y;
    float thick=(1.0-smoothstep(.04,.98,f))*(1.0-smoothstep(.6,1.0,r));
    float alpha=thick*uSteam.y*vTurbulence.y*smoothstep(-.16,.54,vTurbulence.x);
    if(alpha<.002)discard;
    float relief=.68+.3*vQuad.y+.48*n.x+.16*n.y;
    vec3 tint=mix(vec3(.57,.45,.32),vec3(.65,.77,.88),uSteam.z);
    vec3 c=tint*max(.15,relief)+vec3(.83,.39,.14)*uFire*(1.0-vTurbulence.z);
    gl_FragColor=vec4(c,alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

export function wash18(fine){
  const count=fine?64:40,geo=new THREE.PlaneGeometry(2,2);
  const seeds=new Float32Array(count*4);
  for(let i=0;i<count;i++)seeds.set([i*.618033989%1,i*2.39996323,i*.39263%1,i*.13947%1],i*4);
  geo.setAttribute('aCloud',new THREE.InstancedBufferAttribute(seeds,4));
  const uniforms={uNoise:{value:noiseBlock()},uSteam:{value:new THREE.Vector4()},uFire:{value:0}};
  const material=new THREE.ShaderMaterial({uniforms,vertexShader:washVertex,fragmentShader:washFragment,
    transparent:true,depthWrite:false});
  const mesh=new THREE.InstancedMesh(geo,material,count);
  mesh.boundingSphere=new THREE.Sphere(new THREE.Vector3(),34);
  mesh.renderOrder=6;
  function update(q){
    const m=q.surface,steam=m.waterCloud*.57,amount=m.dustCloud+steam;
    mesh.visible=amount>.012;
    if(!mesh.visible)return;
    const age=q.contact?Math.max(0,q.clock-q.contact.time):0;
    const suspended=Math.min(1,Math.sqrt(amount)*.37);
    const time=q.clock-age;
    uniforms.uSteam.value.set(time%200,suspended*(fine?.52:.7),steam/amount,age);
    uniforms.uFire.value=Math.min(1,m.wash*1.7);
  }
  return {mesh,update};
}

const shadeVertex=/* glsl */`
  varying vec2 vAt;
  void main(){
    vAt=position.xz;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);
  }`;
const shadeFragment=/* glsl */`
  varying vec2 vAt;
  uniform vec4 uPulse;
  void main(){
    float d=length(vAt);
    float leg=length(abs(vAt)-vec2(4.1));
    float shade=(.64*exp(-.053*d*d)+.49*exp(-.98*leg*leg))*uPulse.x;
    float hot=(.84*exp(-.18*d*d)+.35*exp(-.033*d*d))*uPulse.y;
    float ring18=(1.0-smoothstep(.01,1.3,abs(d-5.4+sin(uPulse.z*14.0)*.24)))*uPulse.y;
    hot+=.09*ring18;
    vec3 hue=mix(vec3(3.1,.70,.115),vec3(.45,1.6,3.7),exp(-.3*d*d));
    gl_FragColor=vec4(mix(vec3(.006,.01,.018),hue,clamp(hot*1.8,0.0,1.0)),max(.8*shade,hot*.94));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;
export function shade18(){
  const uniforms={uPulse:{value:new THREE.Vector4()}};
  const shadow=new THREE.Mesh(new THREE.PlaneGeometry(21,21).rotateX(-Math.PI/2),
    new THREE.ShaderMaterial({uniforms,transparent:true,depthWrite:false,vertexShader:shadeVertex,fragmentShader:shadeFragment}));
  shadow.renderOrder=3;
  function update(q){
    shadow.visible=q.h<60;
    const dark=Math.pow(Math.max(0,1-q.clearance/54),2);
    const fire=Math.sqrt(q.thrust)*Math.max(0,1-(q.h-9.5)/23);
    uniforms.uPulse.value.set(dark,fire,q.clock%200,0);
  }
  return {mesh:shadow,update};
}
