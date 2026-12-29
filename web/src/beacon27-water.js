// A wave reflects the actual flight planform along its own view ray.
// The pool already computes the per-eye ray and the instantaneous water
// normal. Reuse both, plus the flight's underside silhouette texture,
// without rendering a second camera or sampling the other eye. MIT.
import * as T from 'three';
import {levels24} from './riviera24-plan.js';

const declarations=`
uniform sampler2D outline27;
uniform vec4 target27;
uniform vec4 outlet27;
uniform mat3 body27;
`;
const reflection=`
  if(target27.w>0.){
    // Transform an actual reflection ray into aircraft axes. The same
    // signed-distance map and bounds as Craft's moving contact shadow.
    vec3 o27=(local-target27.xyz)*body27;
    vec3 d27=R*body27;
    if(abs(d27.y)>.015){
      float t27=-o27.y/d27.y;
      vec3 q27=o27+t27*d27;
      vec2 uv27=(q27.xz+vec2(22.,12.))/vec2(40.,24.);
      if(t27>0.&&all(greaterThan(uv27,vec2(0.)))&&all(lessThan(uv27,vec2(1.)))){
        float cover27=smoothstep(.445,.555,textureLod(outline27,uv27,0.).r);
        float side27=smoothstep(-.05,.05,o27.y);
        vec3 hull27=mix(vec3(.026,.043,.062),vec3(.75,.82,.88),side27);
        reflected=mix(reflected,hull27*target27.w,cover27*.89);
      }
    }
    vec3 b27=outlet27.xyz-o27;
    float behind27=dot(b27,d27);
    vec3 miss27=b27-d27*behind27;
    reflected+=vec3(.61,1.05,2.4)*outlet27.w*step(0.,behind27)*exp(-.29*dot(miss27,miss27));
  }
`;
// Live, historical and shutter views can borrow the same rooftop surface.
// All variants derive from the property's one untouched water material.
// Releasing either owner first must never resurrect a disposed overlay.
const surfaces27=new WeakMap();
export class Ripple27 {
  bind(room,plan){
    if(this.room===room&&this.surface&&this.plan===plan)return;
    this.release();
    const surface=room?.children?.find(m=>m.material?.defines?.FREE_SURFACE);
    if(!surface||!plan)return;
    let layer=surfaces27.get(surface);
    if(!layer){layer={base:surface.material,owners:[]};surfaces27.set(surface,layer)}
    const src=layer.base,at='vec3 reflected=panorama24(R,undulation);';
    if(!src.fragmentShader.includes(at))return;
    this.room=room;this.plan=plan;this.surface=surface;this.original=src;
    const uniforms=this.uniforms={
      outline27:{value:plan},body27:{value:new T.Matrix3()},
      target27:{value:new T.Vector4(0,0,0,0)},outlet27:{value:new T.Vector4()}
    };
    // Water, wake, sun, tile, refraction and clock uniforms remain owned
    // by the property. Return its exact material when the visit ends.
    this.overlay=new T.ShaderMaterial({
      uniforms:{...src.uniforms,...uniforms},defines:src.defines,vertexShader:src.vertexShader,
      fragmentShader:declarations+src.fragmentShader.replace(at,at+reflection),
      transparent:src.transparent,depthWrite:src.depthWrite,side:src.side
    });
    this.overlay.userData.must=true;
    layer.owners.push(this);surface.material=this.overlay;
  }
  dim(){
    if(this.uniforms)this.uniforms.target27.value.w=0;
  }
  place(point,f,u,r,day,jets,throttle){
    if(!this.uniforms)return;
    const {target27,body27,outlet27}=this.uniforms;
    if(point[1]<=levels24.roof){this.dim();return}
    target27.value.set(point[0],point[1]-levels24.roof,point[2],.24+.76*day);
    body27.value.set(f[0],u[0],r[0],f[1],u[1],r[1],f[2],u[2],r[2]);
    const a=jets[0],b=jets[1];
    if(!a||!b){outlet27.value.w=0;return}
    const outlet=a.p.map((x,i)=>(x+b.p[i])/2+1.75*(a.d[i]+b.d[i]));
    outlet27.value.set(...outlet,throttle**.75);
  }
  release(){
    const surface=this.surface,layer=surface&&surfaces27.get(surface);
    if(layer){
      const i=layer.owners.indexOf(this);if(i>=0)layer.owners.splice(i,1);
      if(surface.material===this.overlay)surface.material=layer.owners.at(-1)?.overlay??layer.base;
      if(!layer.owners.length)surfaces27.delete(surface)
    }else if(surface?.material===this.overlay&&surface)surface.material=this.original;
    this.overlay?.dispose();
    this.surface=this.original=this.overlay=this.room=this.plan=this.uniforms=null;
  }
}
