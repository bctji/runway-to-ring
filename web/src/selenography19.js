// One view of the same Moon at planetary and walking scales. Both use the
// scene lights and the sky's optional moonUniforms. No renderer, clock or
// flight state is owned by this module. MIT.
import * as THREE from 'three';
import { RM, MM, MAX } from './lunar-dynamics19.js';
import { WHEEL } from './lunar-surface19.js';
import { drawing, regolith19 } from './selenography19-paint.js';
import { basin19, outcrop19 } from './selenography19-ground.js';

const vertex = /* glsl */ `
  #include <common>
  #include <logdepthbuf_pars_vertex>
  uniform float uSite19;
  varying vec2 vFace19;
  varying vec3 vEast19, vNorth19, vNormal19, vEye19;
  #ifdef BASIN19
    varying vec2 vGround19;
  #endif
  void main() {
    #ifdef BASIN19
      vec3 radial = normalize(position + vec3(0.0,${RM.toFixed(1)},0.0));
      vec3 east = normalize(cross(vec3(0.0,0.0,1.0),radial));
      vFace19 = uv + vec2(0.5+uSite19,0.5);
      vGround19 = position.xz;
    #else
      vec3 radial = normal;
      // At a pole use the vertex meridian instead of a vanishing cross product.
      float a = (uv.x-0.5)*2.0*PI;
      vec3 east = vec3(-sin(a),0.0,-cos(a));
      vFace19 = vec2(uv.x,1.0-uv.y);
    #endif
    vEast19 = normalize(normalMatrix*east);
    vNorth19 = normalize(normalMatrix*cross(radial,east));
    vNormal19 = normalize(normalMatrix*normal);
    vec4 eye = modelViewMatrix*vec4(position,1.0);
    vEye19 = -eye.xyz;
    gl_Position = projectionMatrix*eye;
    #include <logdepthbuf_vertex>
  }
`;

const fragment = /* glsl */ `
  #include <common>
  #include <lights_pars_begin>
  #include <logdepthbuf_pars_fragment>
  uniform sampler2D uSoil19, uAlbedo19, uSlopes19;
  varying vec2 vFace19;
  varying vec3 vEast19, vNorth19, vNormal19, vEye19;

  // Each sample carries the two components of a slope and a change in
  // reflectance. Undo the rotation of the slope when rotating a field.
  vec3 scar(vec2 p, mat2 turn) {
    vec3 s = 2.0*texture2D(uSoil19,turn*p).rgb - vec3(1.0,1.0,1.072);
    return vec3(turn*s.xy,s.z);
  }
  #ifdef BASIN19
    uniform vec4 uShip19;
    varying vec2 vGround19;
    float wheels(vec2 p) {
      return min(length(p-vec2(10.0,0.0)),length(vec2(p.x+3.0,abs(p.y)-3.5)));
    }
    // Invert the shadow projection onto a pitched plane at body elevation y.
    // The low sun foreshortens the delta as the nose rises on approach.
    vec2 footprint19(vec2 p, vec2 ray, float h, float y) {
      float c = uShip19.z, s = uShip19.w;
      float x = (p.x + (h+y*c)*ray.x+y*s)/max(0.08,c-s*ray.x);
      return vec2(x,p.y+ray.y*(h+y*c+x*s));
    }
    float shade19(vec2 p, vec2 ray, float h, float edge) {
      vec2 q = footprint19(p,ray,h,-0.65);
      float halfWing = min(9.0,max(1.95+0.229*(9.5-q.x),4.7+0.4526*(-2.5-q.x)));
      if (q.x>9.5) halfWing = 1.95*sqrt(max(0.0,(16.0-q.x)/6.5));
      float wing = max(abs(q.y)-halfWing,max(-15.3-q.x,q.x-16.0));
      vec2 spine = footprint19(p,ray,h,0.8);
      float centre = length(spine/vec2(15.0,2.15));
      float shadow = min(wing,2.0*(centre-1.0));
      float tyre = wheels(footprint19(p,ray,h,-2.48))-0.56;
      return smoothstep(-edge,edge,min(shadow,tyre));
    }
  #endif

  void main() {
    #include <logdepthbuf_fragment>
    vec3 east = normalize(vEast19), north = normalize(vNorth19);
    vec3 up = normalize(cross(east,north));
    vec3 albedo = texture2D(uAlbedo19,vFace19).rgb;
    vec2 slopes = (2.0*texture2D(uSlopes19,vFace19).rg-1.0)*1.6;
    vec2 region = vFace19*vec2(1.0,0.5);
    // Integer numbers of periods in longitude. No scar splits at 180°.
    const mat2 turn = mat2(0.8,0.6,-0.6,0.8);
    const mat2 turnBack = mat2(0.6,-0.8,0.8,0.6);
    vec3 large = scar(24.0*region,mat2(1.0));
    vec3 medium = scar(340.0*region+0.13,turn);
    vec3 detail;
    #ifdef BASIN19
      float r = length(vGround19);
      // Keep fine coordinates close to zero. Whole-globe UVs would lose
      // more than half a metre of precision on the approach.
      vec2 soil = -vGround19;
      vec3 small = scar(soil/2037.0+0.71,turnBack);
      vec3 gravel = scar(soil/132.0+0.17,mat2(1.0));
      vec3 dust = scar(soil/9.73+0.41,turn);
      slopes *= smoothstep(2400.0,32000.0,r);
      detail = 0.82*large*smoothstep(1800.0,13000.0,r)
        + 0.82*medium*smoothstep(160.0,1650.0,r)
        + 0.83*small*smoothstep(25.0,180.0,r)
        + mix(0.21,0.73,smoothstep(23.0,53.0,r))*gravel + 0.48*dust;
    #else
      detail = 0.82*(large+medium)*smoothstep(0.015,0.14,min(vFace19.y,1.0-vFace19.y));
    #endif
    // Less small-scale relief in the basalt plains. A restrained blend of
    // diffuse and Lommel-Seeliger scattering keeps rims legible at grazing
    // angles without giving the airless horizon an atmospheric glow.
    float upland = smoothstep(0.18,0.42,albedo.g);
    slopes += mix(0.59,0.97,upland)*detail.xy;
    vec3 n = normalize(vNormal19 - slopes.x*east - slopes.y*north);
    vec3 eye = normalize(vEye19);
    float mu = max(dot(n,eye),0.035);
    albedo *= clamp(1.0+0.78*detail.z,0.56,1.52);
    vec3 fill = ambientLightColor;
    #if NUM_HEMI_LIGHTS > 0
      fill += getHemisphereLightIrradiance(hemisphereLights[0],n);
    #endif
    #if NUM_DIR_LIGHTS > 0
      vec3 sun = directionalLights[0].direction;
      vec3 sunlight = directionalLights[0].color;
    #else
      vec3 sun = normalize(mat3(viewMatrix)*vec3(0.74,0.44,-0.52));
      vec3 sunlight = vec3(4.0,3.8,3.5);
      fill += vec3(0.07);
    #endif
    float mu0 = max(0.0,dot(n,sun));
    float elevation = dot(up,sun);
    float lit = mu0*(0.72+0.48/(mu+mu0+0.045))*smoothstep(-0.025,0.04,elevation);
    #ifdef BASIN19
      float h = uShip19.y;
      if (h<64.0) {
        vec2 p = vGround19 - vec2(uShip19.x,0.0);
        vec2 ray = vec2(-dot(east,sun),dot(north,sun))/max(elevation,0.17);
        float edge = 0.045+0.006*h+0.45*length(fwidth(p));
        float shade = shade19(p,ray,h,edge);
        lit *= mix(shade,1.0,smoothstep(29.0,64.0,h));
        float contact = (1.0-smoothstep(0.15,1.19,wheels(p)))*(1.0-smoothstep(3.0,4.2,h));
        fill *= 1.0-0.82*contact;
        lit *= 1.0-0.78*contact;
      }
    #endif
    gl_FragColor = vec4(albedo*(fill+lit*sunlight)*RECIPROCAL_PI,1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

function body(geometry, sky, local) {
  const stone = regolith19(sky);
  const uniforms = {
    ...THREE.UniformsUtils.clone(THREE.UniformsLib.lights),
    ...stone.uniforms,
    uSite19:{value:0}, uShip19:{value:new THREE.Vector4(0,1e6,1,0)},
  };
  const surface = new THREE.Mesh(geometry,new THREE.ShaderMaterial({
    vertexShader:vertex,fragmentShader:fragment,lights:true,
    defines:local ? {BASIN19:1} : {},uniforms,
  }));
  surface.name = local ? 'Lunar basin' : 'Lunar sphere';
  const group = new THREE.Group();
  group.add(surface);
  group.dispose = () => {
    group.traverse(o => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) o.material.dispose();
    });
    group.clear();
    stone.release();
  };
  return {group,surface,uniforms};
}

// Unit radius. +X faces Earth, +Y is north, -Z is 90 degrees east.
export function makeMoon19(sky) {
  return body(new THREE.SphereGeometry(1,160,80),sky,false).group;
}

// Sparse ballistic grains. On the Moon the three impinging jets loft low
// fans of material, without smoke, turbulent drift or a hanging haze. Use
// the displayed simulation epoch, so pause, time warp and review agree.
function spray19(heightAt) {
  const rand = drawing(130562), grains = [];
  const gravity = MM/(RM+WHEEL)**2;
  for (let i=0; i<264; i++) {
    const a = rand()*2*Math.PI, speed = 7+19*rand(), lift = .34+1.26*rand();
    grains.push({
      x:i%3 ? -16.5 : 6.48, y:i%3 ? -2.2 : -1, z:[0,-1.35,1.35][i%3],
      vx:speed*Math.cos(a), vz:speed*Math.sin(a), life:2*lift/gravity,
      offset:rand(), opacity:.21+.5*rand(),
    });
  }
  const g = new THREE.BufferGeometry();
  const position = new THREE.BufferAttribute(new Float32Array(6*grains.length),3);
  const color = new THREE.BufferAttribute(new Float32Array(8*grains.length),4);
  g.setAttribute('position',position.setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('color',color.setUsage(THREE.DynamicDrawUsage));
  g.setDrawRange(0,0);
  const material = new THREE.LineBasicMaterial({vertexColors:true,transparent:true,depthWrite:false});
  const fan = new THREE.LineSegments(g,material);
  fan.name = 'Lunar ejecta';
  fan.visible = false;
  fan.frustumCulled = false;
  function update(s,x,c,sn,deflect) {
    fan.visible = false;
    g.setDrawRange(0,0);
    if (s.done || s.moonAlt>46) return;
    const last = s.events?.at(-1);
    const since = s.phase==='ascent' && last?.kind==='ascent' ? s.t-last.t : Infinity;
    // On engine cut the grains already in flight complete their free arcs.
    // Reconstruct only the old support thrust for the fraction still aloft.
    const settling = s.phase==='surface' && last?.kind==='touchdown';
    const cutoff = settling ? s.t-last.t : 0;
    if ((!settling && s.phase!=='ascent' && s.phase!=='descent') || cutoff>2) return;
    const altitude = Math.max(0,s.moonAlt-WHEEL);
    const throttle = settling ? gravity*s.mass/MAX : s.throttle;
    if (!(throttle>0)) return;
    material.opacity = Math.min(1,throttle*8.4);
    let i=0;
    for (const dart of grains) {
      const age = (s.t/dart.life+dart.offset)%1, t = age*dart.life;
      if (t>since || t<cutoff) continue;
      // Estimate the impact point at launch from the recent local velocity,
      // so a moving nozzle cannot drag all the airborne grains along with it.
      const gap = Math.max(0,altitude-(s.moonRadial || 0)*t);
      if (gap>=24) continue;
      const drop = gap+WHEEL+sn*dart.x+c*dart.y;
      const origin = x+(s.groundSpeed || 0)*t+c*dart.x-sn*dart.y+deflect*drop;
      const x1 = origin+t*dart.vx, z1 = dart.z+t*dart.vz;
      const y1 = .025+heightAt(origin,dart.z)+.5*gravity*t*(dart.life-t);
      if (y1<heightAt(x1,z1)) continue;
      const brightness = dart.opacity*(1-age)*(1-gap/24)**2;
      position.setXYZ(i,x1,y1,z1);
      color.setXYZW(i++,.75,.705,.62,brightness);
      position.setXYZ(i,x1-.014*dart.vx,y1-.007*gravity*(dart.life-2*t),z1-.014*dart.vz);
      color.setXYZW(i++,.61,.57,.51,0);
    }
    fan.visible = i>0;
    g.setDrawRange(0,i);
    position.needsUpdate = color.needsUpdate = true;
  }
  return {fan,update};
}

// Origin is the current subship point, +X west (along the retrograde leg),
// +Y radial, +Z north. Place the craft at (0,snapshot.moonAlt,0). A host
// using a camera-centred origin can translate this entire group externally.
export function makeSurface19(sky) {
  const {geometry,heightAt} = basin19();
  const {group,surface,uniforms} = body(geometry,sky,true);
  const rocks = outcrop19(heightAt), dust = spray19(heightAt);
  surface.add(rocks,dust.fan);
  group.update = (s,targetLongitude) => {
    const angle = targetLongitude-s.moonLongitude;
    const west = RM*Math.sin(angle);
    // Rotate the site about the Moon's centre, retaining the small
    // displacement in doubles until the final camera-relative transform.
    surface.rotation.z = angle;
    surface.position.set(-west,-2*RM*Math.sin(.5*angle)**2,0);
    uniforms.uSite19.value = targetLongitude/(Math.PI*2);
    const radial = Math.atan2(s.y-s.my,s.x-s.mx);
    const pitch = Number.isFinite(s.heading-radial) ? s.heading-radial+Math.PI/2 : 0;
    const c = Math.cos(pitch), sn = Math.sin(pitch);
    const deflect = Number.isFinite(s.thrustHeading) && Number.isFinite(radial) ? Math.tan(s.thrustHeading-radial) : 0;
    uniforms.uShip19.value.set(west,s.moonAlt,c,sn);
    rocks.visible = s.moonAlt<1900;
    dust.update(s,west,c,sn,deflect);
  };
  return group;
}
