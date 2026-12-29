// The same daylight, shadows of the Ring, landing lights and moving air seen
// from the rest of OpenRing. The position and normals stay in Ring coordinates
// even when its parent is placed relative to a walker or the two headset eyes.
import * as T from 'three';
import {RING_LIGHT} from './ring-light.js';
import {CRAFT_FLOOD,floodUniforms} from './ring-ground.js';
import {KINDS} from './ring-tree-paint.js';
import {SPECIES,TREE} from './ring-wood.js';
import {WOOD} from './ground-tree-shape.js';
import {BREEZE} from './ground-mesh.js';

const vertexShader=/* glsl */`
  ${RING_LIGHT}
  ${CRAFT_FLOOD}
  ${BREEZE}
  attribute vec4 aLook,aTint,aPut,aSize;
  varying vec2 vUv;
  varying vec3 vLocal;
  varying vec3 vFront,vBack;
  varying vec4 vAir;
  varying float vDistance;
  flat varying int vKind;
  const vec3 LEAF[${SPECIES.length}]=vec3[${SPECIES.length}](
    ${SPECIES.map(k=>'vec3('+KINDS[k].leaf.join(',')+')').join(',')}
  );
  void main(){
    vec3 up=upAt(aPut.xyz);
    vec3 spin=vec3(-up.z,0.,up.x),across=vec3(0.,1.,0.);
    float ct=cos(aPut.w),st=sin(aPut.w);
    mat3 frame=mat3(spin*ct+across*st,up,across*ct-spin*st);
    vLocal=position*aSize.xyz;
    vec3 p=aPut.xyz+frame*vLocal;
    vec3 n=normalize(frame*normal);
    float variation=aLook.z/255.,own=aSize.w;
    float height=aSize.y;
    p+=breeze(p,aLook.w/255.*(.5+.09*height),variation+own);
    float vis=sunReach(p,EDGE),facing=dot(n,uSun),night=dusk(dot(up,uSun));
    // The underside also sees the lit city reflected off the lawn.
    vec3 horizon=max(fillLight(p,up),vec3(.18,.20,.16));
    vec3 fill=.62*fillLight(p,n)+.66*horizon+floodFill(p,up)
      +uLamp*(.62+.28*max(0.,dot(up,n)))+uGlow*.026*night;
    vec3 direct=uSunLight*vis;
    vKind=int(aLook.x+.5);
    float occlusion=aLook.y/255.;
    vDistance=distance(p,uEye);
    vBack=vec3(0.);
    if(vKind==${WOOD}){
      vUv=uv*height;
      vec3 bark=aTint.rgb*aTint.rgb*vec3(.94,.84,.71);
      if(aTint.r>.7)bark=aTint.rgb*aTint.rgb*vec3(.96,.93,.87);
      vFront=bark*(fill*(.49+.76*occlusion)+direct*max(facing,0.));
    }else{
      vUv=uv;
      vec3 leaf=LEAF[vKind]*(.78+.44*variation)*(.82+.36*fract(own*7.3));
      if(vKind==${TREE.blossom}){
        leaf=vec3(.74,.6,.62)*(.86+.28*variation);
        occlusion=mix(occlusion,1.,.45);
      }
      float front=.8*max(facing,0.)+.2*smoothstep(-.5,.5,facing);
      float ahead=max(dot((p-uEye)/max(.001,vDistance),uSun),0.);
      float back=.32*(1.-smoothstep(-.8,.35,facing))+.85*pow(ahead,5.);
      vFront=leaf*(1.15*direct*front*(.45+.55*occlusion)+fill*(.48+.85*occlusion*occlusion));
      vBack=leaf*direct*back*vec3(1.35,1.25,.55);
    }
    vAir=airLight(p,vis);
    gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
  }
`;

const fragmentShader=/* glsl */`
  uniform mediump sampler2DArray uLeaves;
  varying vec3 vLocal;
  varying vec2 vUv;
  varying vec3 vFront,vBack;
  varying vec4 vAir;
  varying float vDistance;
  flat varying int vKind;
  float noiseBark(vec2 p){
    vec3 v=fract(p.xyx*vec3(.1031,.1421,.1793));
    v+=dot(v,v.yzx+31.43);
    return fract((v.x+v.y)*v.z);
  }
  void main(){
    vec3 colour;
    float cover=1.;
    if(vKind==${WOOD}){
      vec2 uvBark=vec2(dot(vLocal.xz,vec2(37.,32.)),vLocal.y*3.8);
      uvBark.x+=sin(uvBark.y*.77+uvBark.x*.37)+.37*sin(uvBark.y*2.36);
      uvBark.x+=sin(vLocal.z*53.-vLocal.x*48.+vLocal.y);
      float flake=noiseBark(floor(uvBark*vec2(3.,6.)));
      float knots=noiseBark(floor(uvBark*vec2(.77,.92)));
      float fissure=1.-smoothstep(.03,.23,abs(fract(uvBark.x+.37*knots+.13*flake)-.5));
      float closeGrain=1.-smoothstep(.25,.8,fwidth(uvBark.x));
      colour=vFront*(1.+closeGrain*(.32*(knots-.5)+.21*(flake-.5)-.31*fissure));
    }else{
      vec4 leaf=texture(uLeaves,vec3(vUv,float(vKind)));
      // Preserve silhouettes at small mip levels, with the camera able to
      // look between the leaves even in a non-multisampled eye buffer.
      vec2 pixel=fwidth(vUv)*float(textureSize(uLeaves,0).x);
      float a=leaf.a*(1.+.22*log2(max(1.,max(pixel.x,pixel.y))));
      cover=clamp((a-.43)/max(fwidth(leaf.a),.01)+.5,0.,1.)*smoothstep(.25,.95,vDistance);
      if(cover<.26)discard;
      float warm=(leaf.g-.45)*.5;
      colour=(vFront+vBack*(1.-.7*leaf.b))*leaf.r*1.9*vec3(1.+.55*warm,1.+.08*warm,1.-.4*warm);
    }
    gl_FragColor=vec4(colour*vAir.a+vAir.rgb,cover);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export function closeMaterial24(light,atlas){
  return new T.ShaderMaterial({
    name:'OpenRing close trees',vertexShader,fragmentShader,defines:{TIER:0},
    uniforms:{...light,...floodUniforms(light),uLeaves:{value:atlas},
      uWind:{value:new T.Vector4(.9,.5,.045,light.uTime.value)}},
    side:T.DoubleSide,alphaToCoverage:true
  });
}
