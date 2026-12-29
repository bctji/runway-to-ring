// Late afternoon. Exterior finishes receive the host sun and sky. Indoors
// a simple local light field and a floor contact map keep the lamps private
// to the house, including in stereo on hardware without scene shadows. MIT.
import * as T from 'three';
import {blockers24} from './house24-walk.js';

const {floor,min,max,hypot}=Math;
function texture(size,data,sRGB=false,wrap=true){
  const t=new T.DataTexture(data,size,size);
  if(sRGB)t.colorSpace=T.SRGBColorSpace;
  if(wrap)t.wrapS=t.wrapT=T.RepeatWrapping;
  t.generateMipmaps=true;t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;
  t.anisotropy=4;t.needsUpdate=true;
  return t;
}
function hash(a,b,c=0){
  let v=(Math.imul(a,41014561)^Math.imul(b,17345223)^Math.imul(c,238391))>>>0;
  v=Math.imul(v^(v>>>16),0x45d9f3b);
  v=Math.imul(v^(v>>>16),0x45d9f3b);
  return ((v^(v>>>16))>>>0)/4294967296;
}
function surface(rooftop){
  // Court 01's warm red running bond and dark, weathered slate shingles.
  const n=512,yCount=rooftop?24:32,xCount=rooftop?8:12;
  const pigments=rooftop?[0x443f3e,0x554f4c,0x544f4b,0x514947,0x615957,0x625956,0x484549]:
    [0xad5835,0x8e4634,0x964333,0x9c543b,0xb9694c,0xa45437,0x874132,0xbe7556,0xa15842,0x954831,0xac6041,0xb06951];
  // The mortar relief can subtract more than the blue component of a
  // dark brick. Saturate before uploading so it cannot wrap to blue.
  const data=new Uint8ClampedArray(n*n*4);
  for(let y=0;y<n;y++){
    const k=y/n*yCount,row=floor(k),v=k-row,shift=rooftop?hash(row,83):.5*(row%2);
    for(let x=0;x<n;x++){
      const f=x/n*xCount+shift,u=f-floor(f),col=floor(f)%xCount;
      const grain=hash(x,y,413)-.5,patch=hash(x>>2,y>>1,17)-.5;
      let color=pigments[floor(hash(col,row,31)*pigments.length)];
      let tone=(rooftop?39:29)*grain+18*patch;
      if(rooftop){
        if(u<.018||v<.079)color=0x282326;
        else if(v<.19)tone-=14;
        else if(v>.933)tone+=8;
      }else if(u<.032||v<.112){
        color=0xb7a28a;tone*=.67;
      }else if(v<.156||u<.043)tone-=33;
      else if(v>.935)tone+=23;
      const j=4*(y*n+x);
      data[j]=(color>>16)+tone;data[j+1]=((color>>8)&255)+tone;
      data[j+2]=(color&255)+tone;data[j+3]=255;
    }
  }
  return texture(n,new Uint8Array(data.buffer),true);
}
function floorContact(){
  // Ground and upper levels share one allocation. Furniture, stair rails
  // and the solid portions of the walls use the actual collision plan.
  const n=256,data=new Uint8Array(n*n*4).fill(255),s=n/18;
  for(let level=0;level<2;level++)for(const b of blockers24[level]){
    const left=(b.x0+9)*s,right=(b.x1+9)*s,low=(b.z0+14.6)*s,high=(b.z1+14.6)*s;
    for(let k=max(0,floor(low)-8);k<=min(n-1,high+8);k++){
      for(let j=max(0,floor(left)-8);j<=min(n-1,right+8);j++){
        const x=j+.5,z=k+.5;
        const distance=hypot(max(left-x,0,x-right),max(low-z,0,z-high))/s;
        const i=4*(k*n+j)+level;
        data[i]=min(data[i],255-134*Math.exp(-distance*6.1));
      }
    }
  }
  return texture(n,data,false,false);
}
function roomMaterial(on,daylight){
  const cloth=texture(128,Uint8Array.from({length:128*128*4},(_,i)=>floor(255*hash(i%512,i>>9,77))));
  return new T.ShaderMaterial({
    name:'Brookhaven · daylight and shaded lamps',
    uniforms:{lamps24:on,day24:daylight,grain24:{value:cloth},contact24:{value:floorContact()}},
    vertexShader:`
      #include <common>
      #include <logdepthbuf_pars_vertex>
      attribute vec4 ink;
      varying vec4 vInk;
      varying vec3 vLocal,vNormal,vEye;
      void main(){
        vInk=vec4(ink.rgb*ink.rgb,ink.w*255.);
        vec4 p=modelViewMatrix*vec4(position,1.);
        vLocal=position;
        vNormal=normal;
        vEye=(-p.xyz)*mat3(modelViewMatrix);
        gl_Position=projectionMatrix*p;
        #include <logdepthbuf_vertex>
      }
    `,
    fragmentShader:`
      #include <common>
      #include <logdepthbuf_pars_fragment>
      varying vec4 vInk;
      varying vec3 vLocal,vNormal,vEye;
      uniform float lamps24,day24;
      uniform sampler2D grain24,contact24;
      float joint24(float t,float size){
        float edge=abs(fract(t+.5)-.5);
        float aa=min(.18,.65*fwidth(t)+.002);
        return smoothstep(max(.0,size-aa),size+aa,edge);
      }
      float runner24(vec2 pos){
        vec2 p=abs(pos);
        float edge=max(p.x,p.y);
        float band=smoothstep(.72,.74,edge)-smoothstep(.94,.96,edge);
        float motif=abs(fract((p.x+p.y)*6.)-.5);
        return .73+.21*band+.34*smoothstep(.36,.42,motif)*band
          +.14*cos(54.*length(p))*smoothstep(.44,.21+1.,1.-edge);
      }
      void main(){
        #include <logdepthbuf_fragment>
        vec3 p=vLocal,n=normalize(vNormal),eye=normalize(vEye);
        float tag=floor(vInk.w+.5),up=step(3.26,p.y);
        float hall=step(-3.51,p.x);
        float garage=step(2.17,p.x)*(1.-up);
        float fy=mix(mix(.325,3.385,up),.04,garage);
        float height=p.y-fy;
        vec2 noiseUV=p.xy+p.z*vec2(.28,.95);
        vec3 cloth=texture2D(grain24,noiseUV*1.54).rgb-.5;
        float grain=texture2D(grain24,noiseUV*vec2(.72,.021)).g-.5;
        vec2 cover=texture2D(contact24,(p.xz+vec2(9.,14.6))/18.).rg;
        float contact=mix(cover.x,cover.y,up);
        vec3 base=vInk.rgb;
        float row=floor(p.x*7.4);
        float variation=fract(sin(row*36.357)*347.14);
        float oak=joint24(p.x*7.4,.015)*joint24(p.z*.486+variation,.0015);
        float tile=joint24(p.x*2.38,.008)*joint24(p.z*2.38,.008);
        float woodPhase24=p.y*474.+sin(p.x*8.);
        float grainFade24=1.-smoothstep(1.05,2.2,fwidth(woodPhase24));
        if(tag==1.)base*=1.+grain*.2+.047*cos(woodPhase24)*grainFade24;
        if(tag==2.)base*=1.+.25*cloth.y+.068*cloth.x;
        if(tag==5.)base*=1.+.07*cloth.x;
        if(tag==6.)base*=(.85+.19*variation+.17*grain)*(.65+.35*oak);
        if(tag==7.)base=mix(base*.62,base*(1.+.13*cloth.z),tile);
        if(tag==8.)base*=1.+.36*cloth.b;
        if(tag==9.){
          vec2 uv=up>.5?(p.xz+vec2(6.02,6.64))/vec2(1.82,1.86):
            (p.xz+vec2(5.944,1.749))/vec2(1.795,1.682);
          base*=runner24(uv)+cloth.y*.24;
        }
        if(tag==10.)base*=.98+cloth.r*.24;
        // The windows admit cool sky at the perimeter. An oblique shaft
        // through the projecting bay picks out the front floor and cushions.
        float back=1.-step(-4.57,p.z);
        float facade=hall>.5?.0:1.24;
        float depth=min(abs(p.z-facade),abs(p.z+10.30));
        depth=min(depth,abs(p.x+8.50));
        if(garage>.5)depth=min(abs(p.x-8.48),abs(p.z+6.4));
        float spill=1./(1.+depth*depth*.55);
        float distance24=1.24-p.z;
        vec2 ray=vec2(p.x+6.-.39*distance24,p.y+.78*distance24-mix(1.79,4.812,up));
        vec2 box24=abs(ray/vec2(1.31,.935));
        float sun=(1.-smoothstep(.94,1.04,max(box24.x,box24.y)))*step(0.,distance24);
        sun*=smoothstep(.015,.072,abs(ray.x))*smoothstep(.012,.065,abs(ray.y));
        sun*=max(.0,dot(n,normalize(vec3(-.39,.78,1.))));
        // The room centre and the nearest fixture are deterministic in house
        // coordinates. No per-eye update or extra point light is necessary.
        vec3 fixture=vec3(mix(-6.,-.70,hall),fy+2.39,mix(-1.75,-7.21,back));
        if(garage>.5)fixture=vec3(5.3,3.11,-2.48);
        vec3 delta=fixture-p;
        float len2=dot(delta,delta);
        vec3 l=delta*inversesqrt(max(.001,len2));
        float diffuse=max(0.,dot(n,l));
        float glow=(.39+diffuse)/(1.+.27*len2);
        float nearFloor=smoothstep(.0,.77,max(height,.0));
        float occlusion=mix(contact,1.,nearFloor);
        // Retain a cool, readable penumbra when all lamps are off.
        vec3 sky=(vec3(.24,.267,.304)+vec3(.31,.34,.38)*spill)*day24;
        vec3 light=vec3(.067,.063,.054)+sky*(.83+.16*n.y)
          +vec3(1.08,.826,.547)*lamps24*(.155+glow)
          +vec3(1.24,.986,.712)*sun*day24;
        float metal=(tag==3.)?1.:.074;
        float edge=pow(1.-clamp(dot(n,eye),0.,1.),4.);
        vec3 halfway=normalize(l+eye);
        float spec=pow(clamp(dot(n,halfway),0.,1.),36.);
        vec3 finish=metal*(vec3(.23,.279,.312)*edge+vec3(.49,.413,.327)*spec*lamps24);
        vec3 color=base*light*occlusion+finish;
        if(tag==4.)color=base*(.205+lamps24*2.87);
        if(tag==11.)color=base+vec3(.051,.076,.096)*edge;
        if(tag==14.)color+=base*(.22+.63*lamps24);
        if(tag==15.)color=base*(.13+lamps24*5.24);
        gl_FragColor=vec4(color,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });
}

function glassMaterial(day){
  const m=new T.ShaderMaterial({
    name:'Brookhaven · clear window glass',transparent:true,side:T.DoubleSide,depthWrite:false,
    uniforms:{day24:day},
    vertexShader:`
      #include <common>
      #include <logdepthbuf_pars_vertex>
      varying vec3 vAngle,vN;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        vN=normal;
        vAngle=(-p.xyz)*mat3(modelViewMatrix);
        gl_Position=projectionMatrix*p;
        #include <logdepthbuf_vertex>
      }
    `,
    fragmentShader:`
      #include <common>
      #include <logdepthbuf_pars_fragment>
      uniform float day24;
      varying vec3 vAngle,vN;
      void main(){
        #include <logdepthbuf_fragment>
        vec3 n=normalize(vN),e=normalize(vAngle);
        float edge=pow(1.-clamp(abs(dot(n,e)),0.,1.),3.);
        float outside24=gl_FrontFacing?1.:0.;
        float sky=smoothstep(-.13,.61,reflect(-e,n).y);
        float opacity=mix(.036,.482,outside24)+.281*edge;
        vec3 colour=mix(vec3(.022,.061,.078),vec3(.258,.421,.551),sky)*(.12+.88*day24);
        gl_FragColor=vec4(colour,opacity);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });
  m.forceSinglePass=true;
  return m;
}

export function materials24(){
  const lamps={value:1},day={value:1};
  const skin=(name,map,bump)=>new T.MeshStandardMaterial({name,map,bumpMap:map,
    bumpScale:bump,vertexColors:true,roughness:.91});
  const brick=skin('Brookhaven · Autumn red',surface(false),.012);
  const roof=skin('Brookhaven · weathered shingles',surface(true),.016);
  const exterior=new T.MeshStandardMaterial({name:'Brookhaven · joinery',vertexColors:true,roughness:.77});
  const room=roomMaterial(lamps,day),glass=glassMaterial(day);
  function dispose(){
    for(const m of [brick,roof,room,glass,exterior])m.dispose();
    for(const t of [brick.map,roof.map,room.uniforms.grain24.value,room.uniforms.contact24.value])t.dispose();
  }
  return {brick,roof,exterior,room,glass,lamps,day,dispose};
}
