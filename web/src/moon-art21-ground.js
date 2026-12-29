// Nested square grids. Every second vertex on the fine edge is exactly on
// the parent edge. Only the strip that changed ownership is re-indexed. MIT.
import * as THREE from 'three';
import {height21} from './moon21-world.js';
import {regolith19} from './selenography19-paint.js';

const {abs,floor,max,min,sin,cos}=Math;
function mineral(x,z) {
  let n=Math.imul(x,731123)^Math.imul(z,812291);
  n=Math.imul(n^(n>>>16),134775813);
  return ((n^(n>>>15))>>>0)/2147483648-1;
}
function ridge(x,z) {
  const u=floor(x),v=floor(z),f=x-u,g=z-v;
  const a=f*f*(3-2*f),b=g*g*(3-2*g);
  return (1-b)*((1-a)*mineral(u,v)+a*mineral(u+1,v))
    +b*((1-a)*mineral(u,v+1)+a*mineral(u+1,v+1));
}
function relief(x,z,site) {
  const h=height21(x,z,site);
  const d=x*x+z*z;
  if(d<490000)return h;
  // Beyond the 600 m survey radius the massif is scenery. The lower
  // spurs follow the same basin and peter out before the playable edge.
  const r=Math.sqrt(d), v=site==='far'?-.0038:.0034;
  const a=(x*.73+z)*v,b=(z*.84-x)*v;
  const spur=(1-abs(.68*sin(a+sin(b))+.32*cos(2.52*b+sin(3.6*a))))**2;
  const peak=75+159*spur+51*sin(a*.72)+26*cos(2*b-a)+15*sin(4*a+3*b)
      +49*ridge(x/159,z/146)+24*ridge(z/74,x/82)+12*ridge(x/37,z/34);
  return h+peak*THREE.MathUtils.smoothstep(r,700,1420)*(1-.67*THREE.MathUtils.smoothstep(r,2030,2900));
}

function band(step,N,site,material,sunlight) {
  const HALF=N/2,STRIDE=N+1;
  const size=STRIDE*STRIDE, geometry=new THREE.BufferGeometry();
  const P=new THREE.BufferAttribute(new Float32Array(3*size),3);
  const tone=new THREE.BufferAttribute(new Uint8Array(3*size),3,true);
  const I=new THREE.BufferAttribute(new Uint16Array(N*N*6),1);
  geometry.setAttribute('position',P);
  geometry.setAttribute('stone',tone);
  geometry.setIndex(I);
  const surface=new THREE.Mesh(geometry,material);
  surface.name='Basin · '+step+' m';
  let left=NaN,top=NaN,ix=NaN,iz=NaN;
  const y=(i,j)=>P.getY(i+STRIDE*j);
  function update(x,z,child) {
    // High levels are fixed once there is no possible shift in the survey.
    const snap=t=>step>=32?0:Math.round(t/(step*8))*8*step;
    const l=snap(x)-HALF*step, t=snap(z)-HALF*step;
    const moved=l!==left||t!==top;
    if(moved){
      left=l; top=t;
      for(let j=0;j<=N;j++)for(let i=0;i<=N;i++) {
        const u=l+i*step, v=t+j*step;
        P.setXYZ(i+j*STRIDE,u,relief(u,v,site),v);
      }
      for(let j=1;j<N;j+=2)for(const end of [0,N]) {
        P.setY(j+end*STRIDE,(y(j-1,end)+y(j+1,end))/2);
        P.setY(end+j*STRIDE,(y(end,j-1)+y(end,j+1))/2);
      }
      P.needsUpdate=true;
      geometry.computeBoundingSphere();
    }
    const a=child?(child.left-l)/step:-N,b=child?(child.top-t)/step:-N;
    const gap=child?child.count/2:0;
    if(a!==ix||b!==iz){
      ix=a;iz=b;
      let k=0;
      for(let j=0;j<N;j++)for(let i=0;i<N;i++){
        if(i>=a&&i<a+gap&&j>=b&&j<b+gap)continue;
        const h=i+STRIDE*j;
        I.array[k++]=h; I.array[k++]=h+STRIDE; I.array[k++]=h+1;
        I.array[k++]=h+1; I.array[k++]=h+STRIDE; I.array[k++]=h+STRIDE+1;
      }
      I.needsUpdate=true;
      geometry.setDrawRange(0,k);
    }
    if(moved||!geometry.attributes.normal){
      // Compute using the complete sheet so the moving inner boundary
      // doesn't change the tint of stationary triangles.
      const normals=geometry.getAttribute('normal')||new THREE.BufferAttribute(new Float32Array(size*3),3);
      for(let j=0;j<=N;j++)for(let i=0;i<=N;i++){
        const p=max(0,i-1), q=min(N,i+1), r=max(0,j-1), s=min(N,j+1);
        normals.setXYZ(i+j*STRIDE,(y(p,j)-y(q,j))/(step*(q-p)),1,(y(i,r)-y(i,s))/(step*(s-r)));
        const k=i+j*STRIDE, x=P.getX(k), z=P.getZ(k), h=P.getY(k);
        const range=x*x+z*z;
        if(range<330000){
          tone.setXYZ(k,.5,1,.5);
          continue;
        }
        // Local occlusion by the next ridgeline. Sample the same profile
        // towards the sun, including relief just outside this band.
        let horizon=-1;
        const blend=THREE.MathUtils.smoothstep(range,330000,1070000);
        for(const d of [46,93,181,358])horizon=max(horizon,
          (relief(x+d*sunlight.x,z+d*sunlight.z,site)-h)/d-sunlight.y);
        const shade=THREE.MathUtils.smoothstep(horizon,-.06,.021);
        const tint=.53*ridge(x*.0031,z*.0037)+.33*ridge(z*.011,x*.009)+.14*ridge(x*.028,z*.031);
        const valley=min(1,max(-1,(y(i,r)+y(i,s)+y(p,j)+y(q,j)-4*h)/step));
        tone.setXYZ(k,.5+.5*tint*blend,1-blend*shade,.5+.5*valley*blend);
      }
      normals.needsUpdate=true;
      tone.needsUpdate=true;
      geometry.setAttribute('normal',normals);
    }
    return {left,top,moved,count:N};
  }
  function height(x,z){
    const u=(x-left)/step,v=(z-top)/step,i=floor(u),j=floor(v);
    if(i<0||j<0||i>=N||j>=N)return;
    const f=u-i,g=v-j,p=y(i+1,j),q=y(i,j+1);
    return f+g<=1 ? (1-f-g)*y(i,j)+f*p+g*q : (f+g-1)*y(i+1,j+1)+(1-g)*p+(1-f)*q;
  }
  return {surface,update,height};
}

const vertex=`
  #include <common>
  #include <logdepthbuf_pars_vertex>
  attribute vec3 stone;
  varying vec3 vSite, vNormal, vStone;
  void main(){
    vSite=position; vNormal=normal; vStone=stone;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);
    #include <logdepthbuf_vertex>
  }
`;

// Coordinates are always site metres even when the observer is recentered.
// The land, stones, equipment and occupant use the same solar direction.
const fragment=`
  #include <common>
  #include <logdepthbuf_pars_fragment>
  uniform sampler2D soil, masks, carMask;
  uniform vec3 sun, observer, basalt;
  uniform vec4 walker, car, plots[4];
  uniform vec4 aircraft;
  uniform vec2 attitude;
  uniform float onFoot,aircraftPresent;
  uniform float carYaw, inCar, stepping, pallet;
  varying vec3 vSite,vNormal,vStone;
  vec3 sampleRock(vec2 p,mat2 m) {
    vec3 f=2.0*texture2D(soil,m*p).rgb-vec3(1.0,1.0,1.072);
    return vec3(f.xy*m,f.z);
  }
  float segment(vec2 p, vec2 a, vec2 b){
    vec2 d=b-a;
    return length(p-a-d*clamp(dot(p-a,d)/max(0.00001,dot(d,d)),0.0,1.0));
  }
  mat2 localAxes(float yaw){return mat2(cos(yaw),-sin(yaw),sin(yaw),cos(yaw));}
  float crew(vec2 p,vec2 ray){
    mat2 rot=localAxes(walker.w);
    p=rot*p;
    vec2 r=rot*ray;
    float d=segment(p,r*.83,r*1.38)-.304;
    d=min(d,length(p-1.64*r)-.20);
    d=min(d,segment(p,r*.8-vec2(.19,0.),r*1.46-vec2(.19,0.))-.23);
    for(int i=0;i<2;i++){
      float signSide=i==0?-1.:1.;
      float s=signSide*stepping;
      vec2 foot=vec2(s,.161*signSide);
      d=min(d,segment(p,foot,vec2(.0,foot.y)+r*.877)-.117);
      d=min(d,segment(p,foot,foot+vec2(.172,0.))-.108);
      d=min(d,segment(p,vec2(0.,signSide*.26)+1.33*r,
        vec2(.128-.55*s,signSide*.397)+r*.909)-.101);
    }
    return d;
  }
  float vehicle(vec2 p,vec2 ray) {
    float f=texture2D(carMask,(p+vec2(3.1,3.2))*.125).r;
    if(inCar>.5){
      float d=segment(p,ray*.72,ray*1.35)-.275;
      d=min(d,length(p-ray*1.50)-.20);
      f=max(f,1.-smoothstep(-.019,.019,d));
    }
    return f;
  }
  float equipment(vec2 p,vec2 ray) {
    float shade=0.;
    // Red channel, 1024 square atlas. Upper half for the whole ship,
    // including its swept fins and the ladder. Lower rows for each kit.
    // Slide the projected silhouette over the ground as the recorded
    // approach descends. Invert the two projected body axes at the
    // centreline plane. The cached atlas uses the original sun direction.
    mat2 turn=localAxes(attitude.x);
    vec2 d=turn*(p-aircraft.xz-ray*aircraft.y);
    vec2 light=turn*ray;
    float c=cos(aircraft.w),s=sin(aircraft.w),r=sin(attitude.y);
    vec2 f=vec2(c,0.)+s*light;
    vec2 b=vec2(s*r,cos(attitude.y))-c*r*light;
    float det=f.x*b.y-f.y*b.x;
    vec2 local=vec2(d.x*b.y-d.y*b.x,d.y*f.x-d.x*f.y)/(det<0.?min(-.045,det):max(.045,det));
    vec2 uv=(local+ray*3.+vec2(22.,11.))/vec2(52.,26.);
    if(aircraftPresent>.5&&all(lessThan(abs(uv-.5),vec2(.5))))shade=texture2D(masks,uv*vec2(1.,.5)).r
      *(1.-smoothstep(29.,64.,aircraft.y));
    vec2 q=(p-vec2(18.,-10.))/12.+.5;
    if(all(lessThan(abs(q-.5),vec2(.5))))shade=max(shade,texture2D(masks,q*.25+vec2(0.,.5)).r);
    q=(p-vec2(10.,-14.))/8.+.5;
    if(pallet>.5&&all(lessThan(abs(q-.5),vec2(.5))))
      shade=max(shade,texture2D(masks,q*.25+vec2(.25,.5)).r);
    for(int i=0;i<4;i++){
      q=(p-plots[i].xy)/16.+.5;
      if(plots[i].w>.5&&all(lessThan(abs(q-.5),vec2(.5))))
        shade=max(shade,textureLod(masks,q*.25+vec2(.25*float(i),.75),0.0).r);
    }
    return shade;
  }
  void main(){
    #include <logdepthbuf_fragment>
    const mat2 turn=mat2(.8,.6,-.6,.8);
    const mat2 crosscut=mat2(.6,-.8,.8,.6);
    vec2 p=vSite.xz;
    vec3 diff=observer-vSite;
    float range=length(diff);
    float alpine=smoothstep(590.,1010.,length(p));
    vec3 view=diff/max(range,.01);
    vec3 detail=.64*sampleRock(p/2.177,crosscut)
        +.69*sampleRock(p/9.73+.41,turn)
        +.53*sampleRock(p/57.17+.61,mat2(1.))
        +.68*sampleRock(p/263.11+.23,crosscut)
        +.49*sampleRock(p/1538.13,turn);
    if(alpine>.001){
      vec2 wall=vec2(p.x-p.y*.44,p.y+p.x*.36)+vSite.y*vec2(.13,1.18);
      vec3 rubble=.72*sampleRock(wall/134.,turn)+.61*sampleRock(wall/443.,crosscut);
      detail=mix(detail,detail*.62+rubble,alpine);
    }
    vec3 n=normalize(vNormal+vec3(-detail.x,0.,detail.y)*1.23);
    float lit=max(dot(n,sun),0.);
    float mu=max(dot(view,n),.05);
    vec3 albedo=basalt*clamp(1.+detail.z*.913,.43,1.67);
    albedo*=mix(vec3(1.),vec3(.85,.849,.854),alpine);
    albedo*=1.+.63*(vStone.x-.5)-.44*(vStone.z-.5);
    // A restrained backscatter lobe, with no fog towards the horizon.
    float reflectance=lit*(.72+.48/(mu+lit+.045))*(1.+.39*pow(max(dot(view,sun),0.),15.));
    vec2 ray=-sun.xz/max(.18,sun.y);
    vec2 plane=p+ray*vSite.y;
    float shade=max(1.-vStone.y,equipment(plane,ray));
    float ao=1.;
    vec2 foot=localAxes(attitude.x)*(p-aircraft.xz);
    if(aircraftPresent>.5&&abs(foot.x)<19.&&abs(foot.y)<12.){
      float wheel=min(length(foot-vec2(10.,0.)),length(vec2(foot.x+3.,abs(foot.y)-3.5)));
      ao*=1.-.76*(1.-smoothstep(.06,1.,wheel))*(1.-smoothstep(3.,3.4,aircraft.y-vSite.y));
    }
    if(abs(p.x)<19.&&abs(p.y)<12.){
      // The three light scour centres remain after shutdown.
      float plume=min(length(p-vec2(6.48,0.)),length(vec2(p.x+16.5,abs(p.y)-1.35)));
      albedo*=1.-.16*(1.-smoothstep(.43,4.,plume));
    }
    float edge=.024+min(.14,.45*length(fwidth(p)));
    vec2 q=plane-(car.xz+ray*car.y);
    if(car.w>.5&&dot(q,q)<36.){
      shade=max(shade,vehicle(q,ray));
      vec2 w=abs(localAxes(carYaw)*(p-car.xz))-vec2(1.,.85);
      float contact=length(w*vec2(.94,1.3));
      ao*=.07+.93*smoothstep(.12,.63,contact);
      shade=max(shade,1.-smoothstep(.1,.24,contact));
    }
    q=plane-(walker.xz+ray*walker.y);
    if(onFoot>.5&&inCar<.5&&dot(q,q)<36.)
      shade=max(shade,1.-smoothstep(-edge,edge,crew(q,ray)));
    vec3 light=vec3(.06,.069,.084)+vec3(1.26,1.186,1.08)*reflectance*(1.-shade);
    gl_FragColor=vec4(albedo*light*ao,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export function terrain21(parent,site,masks,carMask,sunlight) {
  const stone=regolith19();
  const far=site==='far';
  const u={
    soil:stone.uniforms.uSoil19,masks:{value:masks},carMask:{value:carMask},sun:{value:new THREE.Vector3()},
    observer:{value:new THREE.Vector3()},basalt:{value:new THREE.Color(...(far?[.38,.371,.36]:[.321,.321,.33]))},
    walker:{value:new THREE.Vector4()},car:{value:new THREE.Vector4()},aircraft:{value:new THREE.Vector4()},aircraftPresent:{value:1},
    plots:{value:Array.from({length:4},()=>new THREE.Vector4(0,0,0,0))},
    attitude:{value:new THREE.Vector2()},onFoot:{value:1},stepping:{value:0},inCar:{value:0},carYaw:{value:0},pallet:{value:1},
  };
  const material=new THREE.ShaderMaterial({vertexShader:vertex,fragmentShader:fragment,uniforms:u});
  const sheets=[.5,1,2,4,8,16,32,64].map(step=>
    band(step,step===32?104:step===64?80:48,site,material,sunlight));
  for(const b of sheets)parent.add(b.surface);
  function update(s,eye,sun,indoors=false) {
    let inner=null, changed=false;
    for(const b of sheets){inner=b.update(s.x,s.z,inner);changed||=inner.moved;}
    u.observer.value.fromArray(eye);u.sun.value.copy(sun);
    u.walker.value.set(s.x,s.y,s.z,s.yaw);
    u.onFoot.value=+(s.mode!=='flight'&&!indoors);
    u.stepping.value=s.grounded?min(.26,Math.hypot(s.vx,s.vz)*.112)*sin(s.elapsed*8):0;
    u.inCar.value=+(s.mode==='rover');
    u.pallet.value=+!s.rover;
    const r=s.rover;
    if(r){
      u.car.value.set(r.x,r.y,r.z,1);
      u.carYaw.value=r.yaw;
    }else u.car.value.w=0;
    return changed;
  }
  function y(x,z){
    for(const b of sheets){
      const v=b.height(x,z);
      if(v!==undefined)return v;
    }
    return height21(x,z,site);
  }
  return {update,y,plots:u.plots.value,paint:u.soil,aircraft:u.aircraft.value,aircraftPresent:u.aircraftPresent,attitude:u.attitude.value,release:stone.release};
}
