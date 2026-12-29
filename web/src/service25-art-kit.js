// Small, rigid assemblies built with the craft's own modelling tools.
// Metres, right handed. This layer draws no observer UI or world lights. MIT.
import * as T from 'three';
import {Shape,look,box,rod,lathe,add3,mul3,sub3,unit3,cross3} from './craft-mesh.js';
import {lettering} from './craft-marks.js';

export const X=[1,0,0],Y=[0,1,0],Z=[0,0,1],sides=[-1,1];
export const add=(p,u,k=1)=>add3(p,mul3(u,k));
export const move=(p,u,i,v,j)=>add(add(p,u,i),v,j);
export const turn25=(u,v,t)=>add(mul3(u,Math.cos(t)),v,Math.sin(t));
const dye=(hex,metal=0,rough=.64,zone=0)=>
  look([hex>>16,(hex>>8)&255,hex&255],zone,rough,metal);
export const paint={
  coal:dye(0x1b2129,.14),shadow:dye(0x090e14),graphite:dye(0x3d464f,.22,.66,1),
  carbon:dye(0x4c565e,.19,.61,1),ablative:dye(0x373e49,.14,.74,1),
  slate:dye(0x334455,.23),blue:dye(0x155772,.18),aqua:dye(0x249caa,.24),
  white:dye(0xece8dc,.12,.43),linen:dye(0xcfcfc4,.15),amber:dye(0xf6a432,.34,.49),
  rail:dye(0xe57223,.23,.45),orange:dye(0xff8c16,.04,.51,2),
  copper:dye(0xc2733d,.68,.32),gold:dye(0xdbab59,.62,.34),
  steel:dye(0x85929f,.74,.39),nickel:dye(0xabb8c6,.69,.38),bright:dye(0xcfdae2,.74,.29),
  rubber:dye(0x191b22,.04,.84),weather:dye(0x53505a,.24,.65),
  weave:dye(0xa56a40,.35,.59,1),ceramic:dye(0x788894,.23,.59,1),
  wire:dye(0xf2962f,.08,.52),pin:dye(0xf3d47f,.77,.26),lacquer:dye(0x2cc0bd,.21,.39),
  lens:dye(0x184c6b,.68,.19,3),light:dye(0xc6f4ff,.14,.28,4),
  marker:dye(0x63ead9,.16,.36,5),tip:dye(0xffbf5e,.18,.34,6),
  flash:dye(0x80dbff,.19,.27,7),
};

export class Case25 extends Shape{
  block(p,full,c,axes){
    box(this,p,mul3(full,.5),c,axes?{axes}:{});
  }
  pin(p,q,r,c,n=8,r1=r,caps=true){
    rod(this,p,q,r,c,{n,r1,caps});
  }
  ring(p,d,r0,r1,depth,c,n=16){
    lathe(this,p,d,[[0,r0],[0,r1],[depth,r1],[depth,r0],[0,r0]],c,{n,flat:true});
  }
  // Chamfered instrument casting. The bevel is a real set of faces so its
  // highlight remains attached to the hardware at a grazing inspection.
  case(p,[w,h,d],radius,c,axes=[X,Y,Z],finish=c){
    const [u,v,n]=axes;
    const outline=(r,z)=>{
      const a=w/2-r,b=h/2-r,k=radius*.78;
      return [[-a+k,-b],[a-k,-b],[a,-b+k],[a,b-k],[a-k,b],[-a+k,b],[-a,b-k],[-a,-b+k]]
        .map(([x,y])=>move(add(p,n,z),u,x,v,y));
    };
    const cap=(points,normal,colour)=>{
      const vs=points.map(q=>this.corner(q,normal,[0,0],colour));
      for(let j=2;j<points.length;j++)this.tri(vs[0],vs[j-1],vs[j]);
    };
    const band=(first,last,colour)=>{
      for(let j=0;j<8;j++){
        const k=(j+1)%8;
        const out=sub3(mul3(add3(first[k],first[j]),.5),p);
        this.quad([first[j],first[k],last[k],last[j]],out,colour);
      }
    };
    const r=Math.min(radius*.32,d*.21),a=outline(r,-d/2),b=outline(0,-d/2+r),
      f=outline(0,d/2-r),g=outline(r,d/2);
    band(a,b,c);band(b,f,c);band(f,g,finish);
    cap(a,mul3(n,-1),c);cap(g,n,c);
  }
  label(p,u,v,height,id,ink){
    const {strokes,width}=lettering(id),n=unit3(cross3(u,v)),k=height/6;
    const at=(x,y)=>move(p,u,(x-width/2)*k,v,(y-3)*k);
    for(const [[x,y],[a,b],weight] of strokes){
      const r=.52*weight/Math.hypot(a-x,b-y),du=r*(y-b),dv=r*(a-x);
      this.quad([at(x-du,y-dv),at(x+du,y+dv),at(a+du,b+dv),at(a-du,b-dv)],n,ink);
    }
  }
  mesh(name,material){
    const geometry=new T.BufferGeometry(),rgba=new Uint8Array(this.corners*4),
      finish=new Uint8Array(this.corners*2),normal=new Int8Array(this.corners*3);
    for(let i=0;i<this.corners;i++){
      for(let j=0;j<4;j++)rgba[4*i+j]=this.tone[4*i+j];
      for(let j=0;j<2;j++)finish[2*i+j]=Math.round(255*this.surf[3*i+j]);
      for(let j=0;j<3;j++)normal[3*i+j]=Math.round(127*this.nor[3*i+j]);
    }
    geometry.setAttribute('position',new T.Float32BufferAttribute(this.pos,3));
    geometry.setAttribute('normal',new T.BufferAttribute(normal,3,true));
    geometry.setAttribute('lacquer',new T.BufferAttribute(rgba,4,true));
    geometry.setAttribute('alloy',new T.BufferAttribute(finish,2,true));
    geometry.setIndex(this.idx);
    geometry.computeBoundingSphere();
    const m=new T.Mesh(geometry,material);m.name=name;return m;
  }
}

export function crest25(a,p,u,v,r,c){
  const n=unit3(cross3(u,v)),pt=(t,k)=>add(p,turn25(u,v,t),k*r),tau=Math.PI*2;
  for(let i=0;i<24;i++){
    const t=i*tau/24,end=(i+1)*tau/24;
    a.quad([pt(t,.85),pt(end,.85),pt(end,1),pt(t,1)],n,c);
    if(i%4===0)a.quad([pt(t-.31,.12),pt(t+.31,.12),pt(t+.067,.9),pt(t-.067,.9)],n,c);
  }
  a.pin(p,add(p,n,.00028),r*.19,c,8);
}

export function enamel25(){
  // The service lamp goes only into this material. No changes to the
  // vehicle's uniforms, its light allocation, or the rest of the site.
  const uniforms={...T.UniformsUtils.clone(T.UniformsLib.lights),
    access25:{value:0},status25:{value:0},lamp25:{value:0},tool25:{value:0}};
  return new T.ShaderMaterial({
    name:'Pad service · carbon and anodized alloy',lights:true,uniforms,
    vertexShader:`
      #include <common>
      #include <logdepthbuf_pars_vertex>
      attribute vec4 lacquer;
      attribute vec2 alloy;
      varying vec4 vPigment;
      varying vec2 vAlloy;
      varying vec3 vP,vN,vE;
      void main(){
        vPigment=vec4(lacquer.rgb*lacquer.rgb,255.*lacquer.a);
        vAlloy=alloy;
        vP=position;
        vN=normalMatrix*normal;
        vec4 p=modelViewMatrix*vec4(position,1.);
        vE=-p.xyz;
        gl_Position=projectionMatrix*p;
        #include <logdepthbuf_vertex>
      }
    `,
    fragmentShader:`
      #include <common>
      #include <logdepthbuf_pars_fragment>
      #include <lights_pars_begin>
      varying vec4 vPigment;
      varying vec2 vAlloy;
      varying vec3 vP,vN,vE;
      uniform float access25,status25,lamp25,tool25;
      void main(){
        #include <logdepthbuf_fragment>
        vec3 n=normalize(vN),e=normalize(vE);
        vec3 key=normalize(vec3(.47,.73,.62)),sun=vec3(2.43,2.38,2.22);
        #if NUM_DIR_LIGHTS > 0
          key=directionalLights[0].direction;
          sun=directionalLights[0].color;
        #endif
        vec3 fill=vec3(.098,.114,.136);
        #if NUM_HEMI_LIGHTS > 0
          fill+=getHemisphereLightIrradiance(hemisphereLights[0],n)*RECIPROCAL_PI;
        #endif
        float metal=vAlloy.y,rough=vAlloy.x,zone=floor(vPigment.w+.5);
        float edge=pow(1.-clamp(dot(n,e),0.,1.),4.);
        float lit=max(.0,dot(n,key));
        float beam=clamp(dot(n,e)*.83+.17,.0,1.);
        float spot=pow(clamp(dot(normalize(key+e),n),0.,1.),mix(88.,9.,rough));
        vec2 uv=vec2(vP.x+vP.y,vP.x-vP.y)*1450.;
        float weave=sin(uv.x)*sin(uv.y)*(1.-smoothstep(.4,2.9,length(fwidth(uv))));
        vec3 albedo=vPigment.rgb*(1.+weave*(zone==1.?.185:.022));
        vec3 front=vec3(.88,.944,1.07)*beam;
        float light=access25;
        vec3 colour=albedo*(.22+.78*light)*(fill+sun*lit*RECIPROCAL_PI+.061);
        colour+=albedo*front*(.091+.878*light);
        vec3 spec=mix(vec3(.04),albedo,metal);
        colour+=spec*(sun*spot*lit+edge*.51+pow(beam,18.)*.23)*(.31+.69*light);
        if(zone==2.)colour+=albedo*beam*.25*light;
        if(zone==3.)colour+=vec3(.033,.161,.283)*(.33+.87*edge);
        if(zone==4.)colour+=albedo*lamp25*4.6;
        if(zone==5.)colour+=albedo*status25*1.8;
        if(zone==6.||zone==7.)colour+=albedo*tool25*2.6;
        gl_FragColor=vec4(colour,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });
}
