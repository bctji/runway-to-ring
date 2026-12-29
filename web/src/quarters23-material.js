// A rigid assembly is one indexed draw. Packed enamel and finish numbers,
// metre-scale noise and two private light rails keep it independent of the
// host's lighting tier. Nothing adds a light to the Moon scene. MIT.
import * as T from 'three';
export const X=[1,0,0], Y=[0,1,0], Z=[0,0,1], sides=[-1,1], H=1.093;
export const palette={
  ivory:0xebe6d9, paper:0xfff7e7, pearl:0xc5c8c2, brass:0xd59c56, rust:0xc56334,
  orange:0xff9320, slate:0x445566, blue:0x325369, black:0x112434, seal:0x1b282f,
  steel:0x818e97, chrome:0xc4d0d2, sun:0xffc78d, ice:0x9effec, red:0xff5030,
  sea:0x188285, pine:0x12606b, mint:0x7fc2b6, coral:0xcd6043, quilt:0x217a87,
};
export const METAL=1, CLOTH=2, OUT=3, ALLOY=4, LAMP=5, GUIDE=6, STATUS=7, SEAL=8;
export const PUMP=9, HEAT=10, FEED=11, ASSEMBLY=12;
const {cos,sin,hypot,PI}=Math;
export const plus=(a,b,s=1)=>[a[0]+s*b[0],a[1]+s*b[1],a[2]+s*b[2]];
const cross=([x,y,z],[u,v,w])=>[y*w-z*v,z*u-x*w,x*v-y*u];
const unit=v=>{const d=hypot(...v);return d?[v[0]/d,v[1]/d,v[2]/d]:Y};
export const around=(n,f)=>Array.from({length:n},(_,i)=>f(2*PI*i/n,i));
export const ellipse=(p,u,v,w,h,n=24)=>around(n,t=>plus(plus(p,u,w*cos(t)),v,h*sin(t)));
export const rounded=(p,u,v,w,h,r)=>[
  [-w+r,-h],[w-r,-h],[w,-h+r],[w,h-r],[w-r,h],[-w+r,h],[-w,h-r],[-w,-h+r]
].map(([x,y])=>plus(plus(p,u,x),v,y));

export class Batch23 {
  constructor(){
    this.points=[];this.normals=[];this.ink=[];this.idx=[];
  }
  // Double-sided faces use the normal of the visible side in the shader.
  face(points,hex,kind=0){
    const base=this.points.length/3, n=points.length;
    const normal=unit(cross(plus(points[2],points[0],-1),plus(points[n-1],points[1],-1)));
    const [a,b,c]=normal.map(q=>Math.round(q*127));
    for(const p of points){
      this.points.push(...p);
      this.normals.push(a,b,c);
      this.ink.push(hex>>16,(hex>>8)&255,hex&255,kind);
    }
    for(let i=1;i<n-1;i++)this.idx.push(base,base+i,base+i+1);
  }
  band(a,b,hex,kind=0,closed=true){
    for(let i=0;i<a.length-(closed?0:1);i++){
      const j=(i+1)%a.length;
      this.face([a[i],a[j],b[j],b[i]],hex,kind);
    }
  }
  plate(a,b,hex,kind=0){
    this.face(a,hex,kind);
    this.face(b,hex,kind);
    this.band(a,b,hex,kind);
  }
  // Sizes are full dimensions in metres. The axes are unit vectors.
  block(p,[w,h,d],hex,kind=0,[u,v,r]=[X,Y,Z]){
    const end=t=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>
      plus(plus(plus(p,u,i*w/2),v,j*h/2),r,t*d/2));
    this.plate(end(-1),end(1),hex,kind);
  }
  tube(p,q,r,hex,kind=METAL,n=8,end=r,caps=true){
    const d=unit(plus(q,p,-1)),u=unit(cross(d,Math.abs(d[1])>.8?X:Y)),v=cross(d,u);
    const a=ellipse(p,u,v,r,r,n),b=ellipse(q,u,v,end,end,n);
    if(caps)this.plate(a,b,hex,kind);
    else this.band(a,b,hex,kind);
  }
  geometry(){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(this.points,3));
    g.setAttribute('normal',new T.Int8BufferAttribute(this.normals,3,true));
    g.setAttribute('ink',new T.Uint8BufferAttribute(this.ink,4,true));
    g.setIndex(this.idx);g.computeBoundingSphere();
    return g;
  }
  mesh(name,material){
    const m=new T.Mesh(this.geometry(),material);
    m.name=name;return m;
  }
}

function weave(){
  let seed=1791;
  const data=Uint8Array.from({length:128*128},(_,i)=>{
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    return 36+(seed>>>25)+(i&1)*27+((i>>7)&1)*27;
  });
  const noise=new T.DataTexture(data,128,128,T.RedFormat);
  noise.generateMipmaps=true;
  noise.wrapS=noise.wrapT=T.RepeatWrapping;
  noise.magFilter=T.LinearFilter;
  noise.minFilter=T.LinearMipmapLinearFilter;
  noise.needsUpdate=true;
  return noise;
}

export function material23(){
  const uniforms={...T.UniformsUtils.clone(T.UniformsLib.lights),
    weave23:{value:weave()},lamp23:{value:0},safe23:{value:0},leak23:{value:0},
    switches23:{value:new T.Vector3()},assembly23:{value:new T.Vector2()}};
  return new T.ShaderMaterial({
    name:'Homestead · linen and enamel',side:T.DoubleSide,lights:true,uniforms,
    vertexShader:`
      #include <common>
      #include <logdepthbuf_pars_vertex>
      attribute vec4 ink;
      varying vec4 vFinish;
      varying vec3 vPos,vNormal,vEye,vLocalN,vLocalEye;
      void main(){
        vPos=position;
        vNormal=normalMatrix*normal;
        vLocalN=normal;
        vFinish=vec4(ink.rgb*ink.rgb,ink.a*255.);
        vec4 p=modelViewMatrix*vec4(position,1.);
        vEye=-p.xyz;
        vLocalEye=vEye*mat3(modelViewMatrix);
        gl_Position=projectionMatrix*p;
        #include <logdepthbuf_vertex>
      }
    `,
    fragmentShader:`
      #include <common>
      #include <logdepthbuf_pars_fragment>
      #include <lights_pars_begin>
      varying vec4 vFinish;
      varying vec3 vPos,vNormal,vEye,vLocalN,vLocalEye;
      uniform sampler2D weave23;
      uniform float lamp23,safe23,leak23;
      uniform vec3 switches23;
      uniform vec2 assembly23;
      void main(){
        #include <logdepthbuf_fragment>
        float type23=floor(vFinish.a+.5);
        vec3 n=normalize(vNormal)*(gl_FrontFacing?1.:-1.),e=normalize(vEye);
        vec2 st=vPos.xy+vPos.z*vec2(.68,-.83);
        float grain=texture2D(weave23,st*2.8).r-.5;
        vec3 base=vFinish.rgb*(1.+grain*(type23==2.?.52:.12));
        float metal=(type23==1.||type23==4.)?1.:0.;
        float edge=pow(1.-clamp(dot(n,e),0.,1.),4.);
        vec3 out23;
        if(type23==3.||type23==4.){
          vec3 l=normalize(vec3(-.7,.5,-.5)),sun=vec3(4.,3.8,3.6);
          #if NUM_DIR_LIGHTS > 0
            l=directionalLights[0].direction;
            sun=directionalLights[0].color;
          #endif
          float lit=max(dot(n,l),0.);
          float spot=pow(max(dot(n,normalize(l+e)),0.),32.);
          vec3 spec=mix(vec3(.055),base,metal);
          out23=base*(vec3(.066,.075,.09)+sun*lit*RECIPROCAL_PI)
            +spec*(sun*spot*lit+(.28+.36*metal)*edge);
        }else{
          // Recessed strip rails, skylight from the ports, and the warm
          // pool over the equipment. These only illuminate cabin finishes.
          vec3 localN=normalize(vLocalN)*(gl_FrontFacing?1.:-1.);
          float z=abs(vPos.z);
          vec3 d=vec3(-.15,2.21-vPos.y,sign(vPos.z)*.56-vPos.z);
          float falloff=1./(.62+dot(d,d)*.41);
          vec3 l=normalize(d);
          float key=falloff*(.35+max(dot(localN,l),0.));
          float sky=max(0.,.95-abs(vPos.y-1.42)*.98);
          float toe=smoothstep(.02,.56,vPos.y);
          float shade=1.-.65*smoothstep(.25,.74,z)*(1.-toe);
          vec3 light=vec3(.071,.093,.12)+vec3(.085,.126,.151)*sky;
          light+=lamp23*(vec3(.19,.17,.15)+vec3(1.,.76,.52)*key);
          vec3 half23=normalize(l+normalize(vLocalEye));
          float shine=pow(clamp(dot(half23,localN),0.,1.),32.);
          out23=base*light*shade+(.19+.81*lamp23)*(.07+.93*metal)*
            (vec3(.19,.28,.36)*edge+vec3(.42,.32,.23)*shine);
          if(type23==5.)out23=base*(.08+5.3*lamp23);
          if(type23==6.)out23=base*(.35+lamp23);
          if(type23==7.)out23=mix(vec3(1.,.28,.026),base,safe23)*(.1+2.*lamp23);
          if(type23==8.)out23=mix(base*.15,vec3(1.,.037,.01),leak23)*(.2+2.*lamp23);
          if(type23>=9.&&type23<=11.){
            float enabled=type23==9.?switches23.x:(type23==10.?switches23.y:switches23.z);
            out23=mix(vec3(.89,.15,.01),base,enabled)*(.055+2.*lamp23);
          }
          if(type23==12.){
            float progress=step(.5-vPos.z/.31,assembly23.x);
            vec3 ink23=mix(base,vec3(1.,.32,.029),assembly23.y);
            out23=ink23*(.055+1.8*lamp23*progress);
          }
        }
        gl_FragColor=vec4(out23,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });
}
