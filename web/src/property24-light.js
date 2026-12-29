// The visit's sun and hemisphere, carried by the property. The same
// meshes can move between a tangent frame, the Ring and a flight scene
// without lighting unrelated objects or changing the renderer. MIT.
import {Color,Material,ShaderChunk,Vector3} from 'three';

const key=new Color(0xfff6e9),sky=new Color(0xcae5ff),ground=new Color(0xebd4ac);
const owners=new WeakMap();
const include='#include <lights_fragment_begin>';
const header=/* glsl */ `
uniform vec3 siteSun24,siteKey24,siteUp24,siteSky24,siteGround24;
`;
// Retain Three's BRDF preparation, including the Standard DFG lookup and
// direct-light multiple scattering compensation even in an unlit parent.
// Only the light list is replaced. The later AO, emissive, environment,
// tone mapping and output chunks keep their usual order.
const start=ShaderChunk.lights_fragment_begin;
const cutoff=start.indexOf('IncidentLight directLight;');
if(cutoff<0)throw Error('Property lighting requires the Three incident light interface');
const lighting=start.slice(0,cutoff).replace(/\bNUM_DIR_LIGHTS\b/g,'1')+/* glsl */ `
  IncidentLight directLight;
  directLight.direction = siteSun24;
  directLight.color = siteKey24;
  directLight.visible = true;
  RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir,
             geometryClearcoatNormal, material, reflectedLight );
  vec3 iblIrradiance = vec3( 0.0 );
  vec3 irradiance = mix( siteGround24, siteSky24, .5 * dot( geometryNormal, siteUp24 ) + .5 );
  #if defined( RE_IndirectSpecular )
    vec3 radiance = vec3( 0.0 );
    vec3 clearcoatRadiance = vec3( 0.0 );
  #endif
`;

function setup24(){
  const sun=new Vector3(-31,37,40).normalize();
  const day=new Map(),water=new Map(),bound=new Map();
  const uniforms={
    siteSun24:{value:sun.clone()},siteUp24:{value:new Vector3(0,1,0)},
    siteKey24:{value:key.clone()},siteSky24:{value:sky.clone()},siteGround24:{value:ground.clone()}
  };
  const light={
    update(localSun,eclipse=false){
      sun.copy(localSun).normalize();
      const fill=eclipse?.84:1.59;
      uniforms.siteKey24.value.copy(key).multiplyScalar(eclipse?0:2.52);
      uniforms.siteSky24.value.copy(sky).multiplyScalar(fill);
      uniforms.siteGround24.value.copy(ground).multiplyScalar(fill);
      // The interior and pool already use local coordinates. Keep their
      // private lamp, wake, time, floor contact and glass programs intact.
      for(const u of day.keys())u.value=fill/1.59;
      for(const u of water.keys())u.value.copy(sun).multiplyScalar(eclipse?0:1);
    },
    bind(m,root){
      if(!m)return;
      const u=m.uniforms;
      if(m.isShaderMaterial){
        if(u.day24&&!day.has(u.day24))day.set(u.day24,u.day24.value);
        if(u.sun24?.value?.isVector3&&!water.has(u.sun24))water.set(u.sun24,u.sun24.value.clone());
        return;
      }
      if(!m.isMeshLambertMaterial&&!m.isMeshPhongMaterial&&!m.isMeshStandardMaterial)return;
      if(bound.has(m))return;
      if(owners.has(m))throw Error('A property material cannot belong to two site frames');
      owners.set(m,light);
      const compile=m.onBeforeCompile,render=m.onBeforeRender,cache=m.customProgramCacheKey;
      bound.set(m,{onBeforeCompile:compile,onBeforeRender:render,customProgramCacheKey:cache});
      m.onBeforeCompile=function(shader,renderer){
        compile.call(this,shader,renderer);
        if(!shader.fragmentShader.includes(include))throw Error('Missing property light pass: '+m.name);
        Object.assign(shader.uniforms,uniforms);
        shader.fragmentShader=header+shader.fragmentShader.replace(include,lighting);
      };
      // Material's default key reads this.onBeforeCompile. Remember the
      // unwrapped source and keep any explicit, dynamic material key.
      m.customProgramCacheKey=function(){
        return (cache===Material.prototype.customProgramCacheKey?compile.toString():cache.call(this))+'|site24-v1';
      };
      m.onBeforeRender=function(renderer,scene,camera,geometry,object,part){
        render.call(this,renderer,scene,camera,geometry,object,part);
        // Here both matrices are current for this eye. Ignore translation.
        // A moving door or banking model changes the normal, never the sun.
        const frame=root.matrixWorld,view=camera.matrixWorldInverse;
        uniforms.siteSun24.value.copy(sun).transformDirection(frame).transformDirection(view);
        uniforms.siteUp24.value.set(0,1,0).transformDirection(frame).transformDirection(view);
      };
      m.needsUpdate=true;
    },
    dispose(){
      for(const [m,prior] of bound){
        Object.assign(m,prior);owners.delete(m);m.needsUpdate=true;
      }
      for(const [u,value] of day)u.value=value;
      for(const [u,value] of water)u.value.copy(value);
      bound.clear();day.clear();water.clear();
    }
  };
  light.update(sun);
  return light;
}

// Bind only site-owned materials. Pass the returned handle again for any
// additional subtrees. Supply the site's +Y-up sun vector once per frame.
export function bindLight24(group,light=setup24(),root=group){
  group.traverse(node=>{
    const m=node.material;
    if(Array.isArray(m))for(const item of m)light.bind(item,root);
    else if(m)light.bind(m,root);
  });
  return light;
}
