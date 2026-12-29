// Private lander optics. Headset eyes share model time and a local sun
// vector. The engine is a narrow, freely expanding emission with no air,
// smoke, flame trail or light attached to the observer. MIT.
import * as T from 'three';
import {axis23,lip23} from './delivery23-craft.js';

export function materialDelivery23(){
  const uniforms={
    localSun:{value:new T.Vector3()},mode:{value:new T.Vector4()},
    status:{value:new T.Vector4()},serial:{value:1},
  };
  return new T.ShaderMaterial({
    name:'Freight · enamel and insulation',uniforms,side:T.DoubleSide,
    vertexShader:`
      #include <common>
      #include <logdepthbuf_pars_vertex>
      attribute vec4 ink;
      varying vec4 vInk;
      varying vec3 vLocal,vEye,vNormal;
      void main(){
        vInk=vec4(ink.rgb*ink.rgb,ink.a*255.);
        vLocal=position;
        vec4 p=modelViewMatrix*vec4(position,1.);
        vNormal=normal;
        vEye=(-p.xyz)*mat3(modelViewMatrix);
        gl_Position=projectionMatrix*p;
        #include <logdepthbuf_vertex>
      }
    `,
    fragmentShader:`
      #include <common>
      #include <logdepthbuf_pars_fragment>
      uniform vec3 localSun;
      uniform vec4 mode,status;
      uniform float serial;
      varying vec4 vInk;
      varying vec3 vLocal,vEye,vNormal;
      void main(){
        #include <logdepthbuf_fragment>
        vec3 e=normalize(vEye),n=normalize(vNormal)*(gl_FrontFacing?1.:-1.);
        float tag=floor(vInk.w+.5);
        float foil=1.-step(.5,abs(tag-2.));
        float metal=max(foil,1.-step(.5,abs(tag-1.)));
        float ndl=clamp(dot(n,localSun),0.,1.);
        float rim=pow(1.-clamp(dot(n,e),0.,1.),4.);
        float spec=pow(clamp(dot(n,normalize(localSun+e)),0.,1.),mix(22.,60.,metal));
        vec3 dye=vInk.rgb;
        if(tag>=16.){
          float useBar=mod(floor((tag-16.)/exp2(serial-1.)),2.);
          dye=mix(vec3(.853,.812,.727),dye,useBar);
        }
        float canopy=smoothstep(.06,.63,vLocal.y);
        float fade=1.-status.w*(1.-smoothstep(.32,1.38,vLocal.y))*.73;
        vec3 light=vec3(.075,.09,.114)*(.64+.36*canopy)
          +vec3(1.255,1.193,1.127)*ndl;
        vec3 finish=mix(vec3(.041),dye,metal);
        vec3 color23=fade*(dye*light+finish*((2.9+.9*foil)*spec*ndl+(.21+.51*metal)*rim));
        if(tag==3.)color23+=vec3(.51,1.24,2.16)*mode.x;
        if(tag==4.)color23+=status.rgb*(.33+mode.z*2.34);
        if(tag==5.||tag==6.)color23+=dye*mode.w*.94;
        if(tag==7.)color23=mix(vec3(.014,.033,.042),dye*1.35,step((vLocal.y-.997)/.124,mode.y));
        if(tag==8.)color23+=status.rgb*.88;
        if(tag==9.)color23+=vec3(.04,.11,.22)*(.15+rim+spec*ndl);
        if(tag==10.)color23=mix(vec3(.078,.093,.104),dye,status.w);
        gl_FragColor=vec4(color23,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });
}

export function plume23(){
  const g=new T.BufferGeometry(),pos=[],uv=[],ix=[];
  // A short luminous inner region and a wider, much fainter outer edge.
  for(const skin of [0,1]){
    const rows=[[0,.159],[.085,.178],[.31,.29],[.63,.521],[1,.881]];
    for(let i=0;i<rows.length;i++){
      const [t,w]=rows[i],r=w*(skin?.59:1);
      for(let j=0;j<=20;j++){
        const k=pos.length/3,a=2*Math.PI*j/20;
        pos.push(r*Math.sin(a),-t*(skin?1.73:2.84),r*Math.cos(a));
        uv.push(t,skin);
        if(i&&j)ix.push(k-22,k-1,k,k-22,k,k-21);
      }
    }
  }
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setIndex(ix);
  const m=new T.ShaderMaterial({
    name:'Freight · engine emission',side:T.DoubleSide,transparent:true,depthWrite:false,
    blending:T.AdditiveBlending,
    uniforms:{intensity:{value:0},altitude:{value:0},phase:{value:0},
      axis23:{value:new T.Vector2(axis23[0],axis23[1])}},
    vertexShader:`
      #include <common>
      #include <logdepthbuf_pars_vertex>
      varying vec2 vUv;
      varying vec3 vPoint;
      void main(){
        vUv=uv;
        vPoint=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        #include <logdepthbuf_vertex>
      }
    `,
    fragmentShader:`
      #include <common>
      #include <logdepthbuf_pars_fragment>
      varying vec2 vUv;
      varying vec3 vPoint;
      uniform float intensity,altitude,phase;
      uniform vec2 axis23;
      void main(){
        #include <logdepthbuf_fragment>
        float h=altitude+vPoint.y*axis23.y-vPoint.x*axis23.x;
        float t=clamp(vUv.x,0.,1.);
        float nearDeck=smoothstep(.0,.04,h);
        float fade=pow(1.-t,2.)*exp(-2.14*t);
        float pulse=.961+.039*sin(phase*31.-t*13.);
        vec3 colour=mix(vec3(.19,.48,1.),vec3(.71,.92,1.),vUv.y);
        gl_FragColor=vec4(colour*intensity*2.74,nearDeck*fade*pulse*mix(.19,.49,vUv.y));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });
  m.forceSinglePass=true;
  const mesh=new T.Mesh(g,m);
  mesh.name='Freight · retarding jet';
  mesh.position.fromArray(lip23);
  mesh.rotation.z=-Math.atan2(axis23[0],axis23[1]);
  mesh.visible=false;
  return mesh;
}
