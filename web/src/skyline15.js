// Named towers and their light in the same camera-relative world as the
// original Earth. The two eyes see one set of roofs and lamp positions. MIT.
import * as THREE from 'three';
import { RE } from './frames.js';
import { AIR_GLSL } from './earth-air.js';
import { PRINT_GLSL, SKY_VIEW_GLSL } from './earth-sky.js';
import { TOWER_CLOUD } from './earth-town.js';
import { SKYLINE15, world15 } from './skyline15-plan.js';
import { makeLandmark15 } from './skyline15-shapes.js';

const VERTEX=/* glsl */ `
  attribute vec3 aFinish;
  attribute vec3 aTint;
  attribute vec2 aNumber;
  varying vec3 vWorld, vN, vTint;
  varying vec2 vUV, vNumber;
  flat varying vec3 vFinish;
  void main(){
    vec4 p=modelMatrix*vec4(position,1.);
    vWorld=p.xyz;
    vN=normal;
    vUV=uv;
    vNumber=aNumber;
    vFinish=aFinish;
    vTint=aTint;
    gl_Position=projectionMatrix*viewMatrix*p;
  }
`;
const AIR=/* glsl */ `
  const float RE=${RE.toFixed(1)};
  uniform float uDark, uAlt, uFocal, uTime, uPixel;
  uniform vec3 uSun;
  varying vec3 vWorld, vTint;
  varying vec2 vNumber;
  ${AIR_GLSL}
  ${SKY_VIEW_GLSL}
  #ifdef CLOUD15
  ${TOWER_CLOUD}
  #endif

  // The distant globe was drawn into another depth range. Compare the
  // eye-to-point distance to the two tangent lengths on the spherical Earth.
  float visibility15(float dist){
    float eye=max(0.,uAlt),top=max(0.,vNumber.x);
    float tangent=sqrt(eye*(2.*RE+eye))+sqrt(top*(2.*RE+top));
    float cover=1.-smoothstep(tangent,tangent+2.,dist);
    #ifdef CLOUD15
    cover*=towerVisibility(vWorld);
    #endif
    return cover*(1.-smoothstep(65000.,90000.,dist));
  }
`;
const WALL=/* glsl */ `
  ${AIR}
  ${PRINT_GLSL}
  uniform float uSunE;
  varying vec3 vN;
  varying vec2 vUV;
  flat varying vec3 vFinish;

  float hash15(vec2 v){
    vec3 q=fract(v.xyx*vec3(.1031,.11369,.13787));
    q+=dot(q,q.yzx+19.19);
    return fract((q.x+q.y)*q.z);
  }
  // With distant or grazing views, average the lit area over a pixel.
  // Keep lettering-scale detail from blinking on alternate eyes.
  float line15(float d,float halfWidth,float pixel){
    float blur=max(.0001,pixel);
    return min(1.,2.*halfWidth/blur)*(1.-smoothstep(halfWidth-.5*blur,halfWidth+.5*blur,d));
  }
  void main(){
    vec3 rv=vWorld-cameraPosition;
    float dist=max(length(rv),.001), share=visibility15(dist);
    if(share<.006)discard;
    vec3 ray=rv/dist, n=normalize(vN)*(gl_FrontFacing?1.:-1.);
    float kind=vFinish.z, seed=vNumber.y;
    vec2 face=vUV*vFinish.xy, cell=face/vec2(2.23,3.87);
    vec2 pixel=max(fwidth(face),vec2(.001));
    vec2 blur=pixel/vec2(2.23,3.87);
    float sunHigh=dot(uSun,uUp), exposure=dot(n,uSun);
    vec3 sun=airSun(0.,sunHigh), ambient=airSky(sunHigh);
    vec3 lit=ambient*(.57+.43*n.y)+sun*(max(0.,exposure)+.05*max(0.,sunHigh));
    vec3 natural=vTint*lit*.31830989, lamp=vec3(0.);
    bool facade=kind<3.5 || kind>6.5;
    if(facade){
      vec3 r=reflect(ray,n), through;
      float spec=pow(max(0.,dot(r,uSun)),460.);
      vec3 sky=skyLight(normalize(vec3(r.x,max(.025,r.y),r.z)),false,min(.997,dot(r,uSun)),through);
      vec3 refl=mix(lit*.025,sky,smoothstep(-.03,.14,r.y))+.68*spec*sun;
      vec2 grid=abs(fract(cell)-.5);
      float px=max(blur.x,blur.y);
      vec2 pane=1.-smoothstep(vec2(.43,.34)-.5*blur,vec2(.43,.34)+.5*blur,grid);
      float glass=mix(pane.x*pane.y,.58,smoothstep(.28,.92,px));
      float which=hash15(floor(cell)+seed*91.);
      float suite=hash15(vec2(floor(cell.y),seed*181.));
      float light=mix(step(.76-.45*suite,which),.43,smoothstep(.19,.76,px));
      vec3 warm=mix(vec3(1.,.65,.36),vec3(.72,.88,1.),step(.67,suite));
      float fresnel=.23+.56*pow(clamp(1.+dot(n,ray),0.,1.),4.);
      vec3 tint=kind>7.5?vec3(1.18,.74,.39):vec3(.68,.88,1.);
      vec3 paneColor=mix(natural*.34,refl*tint,fresnel);
      natural=mix(natural,paneColor,glass);
      lamp=warm*glass*light*(.032+.52*uDark);
      if(kind>.5 && kind<1.5){
        // Bank of America Plaza. Keep the graphite face dark between
        // the narrow green fixtures at its edges.
        vec2 edge=min(face,vFinish.xy-face);
        float vertical=line15(edge.x,.26,pixel.x);
        float horizontal=line15(edge.y,.26,pixel.y);
        float trim=max(vertical,horizontal);
        float wash=exp(-min(edge.x,edge.y)/1.35);
        natural*=.49;
        lamp*=.045;
        lamp+=vec3(.022,2.9,.245)*uDark*(trim+.105*wash);
      }else if(kind>1.5 && kind<2.5){
        vec2 panel=vec2(vUV.x,fract(vUV.y*4.));
        float delta=abs(abs(panel.x-.5)-abs(panel.y-.5))*vFinish.x;
        float stripe=line15(delta,.74,max(pixel.x,pixel.y));
        lamp+=vec3(1.4,1.14,.73)*stripe*uDark;
      }else if(kind>2.5 && kind<3.5){
        float row=line15(grid.y,.065,blur.y);
        lamp+=row*uDark*(.58+.48*cos(vec3(1.7,3.3,5.2)+.29*cell.y+seed*4.));
      }else if(kind>6.5 && kind<7.5){
        float rib=line15(abs(fract(cell.x/2.)-.5),.075,blur.x*.5);
        natural=mix(natural,vTint*lit*.42,rib);
        lamp*=1.-.8*rib;
      }
    }else if(kind>4.5 && kind<5.5){
      lamp=vTint*(.05+1.63*uDark);
    }else if(kind>5.5){
      natural+=sun*.23*pow(max(0.,dot(reflect(ray,n),uSun)),40.);
      lamp=vTint*uDark*.07;
    }
    vec3 t=exp(-dist*(AIR_R*exp(-.5*uAlt/8000.)+AIR_MX*exp(-.5*uAlt/1200.)));
    vec3 through;
    vec3 nearSky=normalize(ray-uUp*(dot(ray,uUp)-.005));
    vec3 veil=skyLight(nearSky,false,dot(ray,uSun),through)*(1.-t)/max(vec3(.02),1.-through);
    vec3 rgb=print(uSunE*(natural*t+veil))+lamp*exp(-dist/38000.);
    gl_FragColor=vec4(rgb,share);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

const POINTS=/* glsl */ `
  uniform float uFocal, uDark, uTime, uPixel;
  varying vec3 vWorld,vTint;
  varying vec2 vNumber;
  attribute vec3 aTint,aLamp;
  void main(){
    vec4 p=modelMatrix*vec4(position,1.);
    vWorld=p.xyz;
    float d=max(.2,length(p.xyz-cameraPosition));
    float px=uFocal/d;
    float seed=aLamp.y;
    float strength;
    if(aLamp.z<1.5){
      float shimmer=.81+.19*sin(2.1*uTime+seed*12.);
      // Conserve the globe's total light as many lamps share one pixel.
      strength=2.2*uDark*shimmer*clamp(px*px*1.15,.007,1.45);
      gl_PointSize=clamp(1.21*px+1.85,1.85,10.);
    }else{
      float pulse=1.-smoothstep(.07,.15,abs(fract(uTime*.53+seed)-.5));
      strength=(.24+.76*pulse)*(.23+uDark);
      gl_PointSize=clamp(1.3*px+1.9,1.9,9.);
    }
    vNumber=aLamp.xy;
    vTint=aTint*strength*exp(-d/44000.);
    gl_Position=projectionMatrix*viewMatrix*p;
  }
`;
const HALO=/* glsl */ `
  ${AIR}
  void main(){
    float share=visibility15(length(vWorld-cameraPosition));
    vec2 d=2.*gl_PointCoord-1.;
    float r2=dot(d,d);
    if(share<.006 || r2>1.)discard;
    float glow=exp(-3.7*r2)+.43*exp(-16.*r2);
    gl_FragColor=vec4(vTint,share*glow);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

const attr=(g,key,list,n=3)=>g.setAttribute(key,new THREE.Float32BufferAttribute(list,n));
function district(city,sites,solid,bulb){
  const group=new THREE.Group(),g=new THREE.BufferGeometry();
  group.name='Skyline 15 · '+city;
  const origin=sites[0],pos=[],uv=[],finish=[],rgb=[],values=[],lamps=[],lights=[],colors=[];
  // Keep each batch's vertices around a local anchor. Matrix translation
  // remains double precision during Three's origin change for the two eyes.
  group.position.set(origin.x,origin.base,-origin.y);
  for(const [i,q] of sites.entries()){
    const hull=makeLandmark15(q);
    const local=(x,y,z)=>{
      const [e,n,h]=world15(q,x,y,z);
      return [e-origin.x,h-origin.base,origin.y-n];
    };
    const data=hull.positions;
    for(let k=0;k<data.length;k+=3){
      pos.push(...local(data[k],data[k+1],data[k+2]));
      values.push(data[k+2],(.37+i*.61803399)%1);
      finish.push(hull.finish[k],hull.finish[k+1],hull.finish[k+2]);
      rgb.push(hull.tint[k],hull.tint[k+1],hull.tint[k+2]);
    }
    for(const value of hull.uv)uv.push(value);
    for(const [j,l] of hull.lights.entries()){
      lamps.push(...local(...l.p));
      lights.push(l.p[2],(.11+i*.731+j*.383)%1,l.type);
      colors.push(...l.color);
    }
  }
  attr(g,'position',pos);attr(g,'aTint',rgb);attr(g,'aFinish',finish);
  attr(g,'uv',uv,2);attr(g,'aNumber',values,2);
  g.computeVertexNormals();g.computeBoundingSphere();
  const walls=new THREE.Mesh(g,solid);
  walls.name='landmarks '+city;
  group.add(walls);
  if(lamps.length){
    const p=new THREE.BufferGeometry();
    attr(p,'position',lamps);attr(p,'aLamp',lights);attr(p,'aTint',colors);
    p.computeBoundingSphere();
    const points=new THREE.Points(p,bulb);
    points.name='roof lights '+city;
    points.renderOrder=4;
    group.add(points);
  }
  return group;
}

export class Skyline15 {
  constructor(ctx){
    const night=ctx.earth.night;
    this.group=new THREE.Group();
    this.group.name='DFW · Surveyed skyline';
    const uniforms=night.uniforms;
    this.wall=new THREE.ShaderMaterial({uniforms,vertexShader:VERTEX,fragmentShader:WALL,
      name:'Landmarks15',side:THREE.DoubleSide,blending:THREE.CustomBlending,
      blendSrc:THREE.SrcAlphaFactor,blendDst:THREE.OneMinusSrcAlphaFactor,
      blendSrcAlpha:THREE.OneFactor,blendDstAlpha:THREE.OneMinusSrcAlphaFactor});
    this.lamp=new THREE.ShaderMaterial({uniforms,vertexShader:POINTS,fragmentShader:HALO,
      name:'LandmarkGlow15',transparent:true,depthWrite:false,blending:THREE.AdditiveBlending});
    for(const city of new Set(SKYLINE15.map(q=>q.city))){
      this.group.add(district(city,SKYLINE15.filter(q=>q.city===city),this.wall,this.lamp));
    }
    night.near.add(this.group);
    this.update(ctx);
  }
  update(ctx){
    const night=ctx.earth.night, flatCloud=night.share<.5;
    if(flatCloud!==this.flatCloud){
      this.flatCloud=flatCloud;
      for(const m of [this.wall,this.lamp]){
        m.defines=flatCloud?{CLOUD15:1}:{};
        m.needsUpdate=true;
      }
    }
    // One visibility decision for the common stereo eye. Depth clipping
    // and light through cloud are evaluated separately for each view.
    const cam=ctx.cam;
    if(cam)for(const part of this.group.children){
      const q=part.position;
      part.visible=Math.hypot(cam[0]-q.x,cam[1]+q.z,cam[2]-q.y)<93000;
    }
  }
  dispose(){
    this.group.removeFromParent();
    this.group.traverse(m=>m.geometry?.dispose());
    this.wall.dispose();this.lamp.dispose();
  }
}
