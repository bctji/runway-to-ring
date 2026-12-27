// The same survey informs paving, lighting and shade in flight and on foot.
// Red = height, green = paving, blue = warm to cool, alpha = edge light or
// closeness to the centre of a road. All cameras use the same survey. MIT.
import * as THREE from 'three';
import { BUILDINGS } from './city-plan.js';
import { ROUND } from './ring-land.js';
import { crossStreets, density, streetAt, streetTint } from './city-lanes.js';

const ring = ROUND;
const saturate = (v) => Math.max(0,Math.min(1,v));

// The promenades follow both banks of the actual watercourse, including the lakes.
// In a city these widen into a two-way boulevard. A service road runs by the wall
// alongside the tram. Cross streets lead from each plaza to the nearer through route.
function boulevards(texels, w, h, dx, dy) {
  // Road samples carry their direction in the cool/warm channel too. This keeps
  // dashes parallel in a turn and across junctions, without a second road map.
  const route = (x,y,d,width,cool,light,through=false) => {
    if (y < 0 || y >= h || x < 0 || x >= w || d > width+dx) return;
    const k = 4*(y*w+x);
    if (texels[k] > 0) return;
    const lane = Math.round(255*saturate(1-d/(width*1.32)));
    const cover = Math.round(255*saturate((width+0.5*dx-d)/dx));
    texels[k+1] = Math.max(texels[k+1],cover);
    if (lane > texels[k+3]) {
      texels[k+2] = Math.round((through ? 143 : 9) + 0.40*cool + light);
      texels[k+3] = lane;
    }
  };
  for (const b of crossStreets()) {
    for (let x = Math.floor((b.s-b.w)/dx)-1; x < Math.ceil((b.s+b.w)/dx)+1; x++) {
      const a = Math.abs((x+0.5)*dx-b.s);
      for (let y = Math.floor((470+b.lo)/dy); y < Math.ceil((470+b.hi)/dy); y++) route(x,y,a,b.w,b.cool,0);
    }
  }
  for (const side of [-1,1]) {
    for (let x=0; x<w; x++) {
      const s = (x+0.5)*dx, lane = streetAt(s,side);
      if (!lane) continue;
      for (const bank of [true,false]) {
        const c = bank ? lane.bank : lane.wall;
        const wide = bank ? lane.bankW : lane.wallW;
        const low = Math.floor((470+c-wide)/dy)-1, high = Math.ceil((470+c+wide)/dy)+1;
        const lamp = Math.round(12*Math.sin(s*0.14));
        for (let y=low; y<high; y++) route(x,y,Math.abs((y+0.5)*dy-470-c),wide,lane.cool,lamp,true);
      }
    }
  }
}

export function blockTexture(maxSide = 8192){
  const w=Math.min(8192,maxSide),h=Math.max(1,Math.round(w/32)),dx=ring/w,dy=940/h;
  const texels=new Uint8Array(w*h*4);
  for(const b of BUILDINGS){
    const gap=4+13*density[b.zone];
    const cx=b.s/dx-.5,cy=(470+b.c)/dy-.5;
    const tail=(b.l*.5+gap+36)/dx,side=(b.w*.5+gap+36)/dy;
    for(let y=Math.max(0,Math.floor(cy-side));y<Math.min(h,cy+side+1);y++)for(let x=Math.max(0,Math.floor(cx-tail));x<Math.min(w,cx+tail+1);x++){
      const a=Math.abs(x-cx)*dx,d=Math.abs(y-cy)*dy;
      const rad=Math.hypot(a/(.5*b.l),d/(.5*b.w));
      const arched=b.kind==='sphere'||b.kind==='dome';
      const u = a-b.l*.5,v = d-b.w*.5;
      const dist=arched?(rad-1)*Math.min(b.l,b.w)*.5:Math.max(u,v);
      const radius = Math.hypot(Math.max(0,u),Math.max(0,v));
      const k=(w*y+x)*4;
      const roof=b.h*(arched?Math.sqrt(Math.max(.01,1-rad*rad*.85)):1);
      if(dist<0)texels[k]=Math.max(texels[k],Math.round(roof));
      texels[k+1]=Math.max(texels[k+1],Math.round(255*saturate((gap+dx*0.5-radius)/dx)));
      const reach=Math.round(75*Math.exp(-radius/16));
      if(reach>texels[k+3]){texels[k+2]=streetTint(b);texels[k+3]=reach;}
    }
  }
  boulevards(texels,w,h,dx,dy);
  const tex=new THREE.DataTexture(texels,w,h,THREE.RGBAFormat,THREE.UnsignedByteType);
  tex.wrapS=THREE.RepeatWrapping;tex.minFilter=THREE.LinearMipmapLinearFilter;
  tex.magFilter=THREE.LinearFilter;tex.generateMipmaps=true;tex.needsUpdate=true;
  return tex;
}

export const BLOCKS = /* glsl */ `
  uniform sampler2D uLots;
  const vec2 cityScale = vec2(0.0000318309886184,0.00106382978723);
  // Sample against the local tangent. At distance d the band curves back by d²/2R.
  float towerLight(vec2 uv, vec2 way, float elevation, float alt) {
    if(elevation<0.015)return 1.0;
    float m=length(way);
    if(m<.06)return 1.0;
    float slope=elevation/m;
    vec2 uvStep=way*(cityScale/m);
    float block=0.0;
    float d=8.0;
    for(int i=0;i<12;i++){
      float y=alt+d*(slope-d*.0001);
      if(y>252.0)break;
      float top=textureLod(uLots,uv+d*uvStep,0.0).r*255.0;
      block=max(block,smoothstep(y-4.0,y+6.0,top)*smoothstep(0.0,8.0,top));
      d+=12.0+float(i)*3.5;
    }
    return 1.0-.86*block;
  }
  vec3 paving(vec3 base, vec4 lot, vec2 metre, float foot) {
    if(lot.g<.01)return base;
    vec2 joint=abs(fract(metre/3.0)-.5);
    float line=(1.0-smoothstep(.006,.008+max(.001,foot*.33),min(joint.x,joint.y)))*(1.0-smoothstep(.08,2.0,foot));
    float urban = smoothstep(.07,.33,lot.a);
    vec3 stone=mix(vec3(.35,.30,.215),vec3(.18,.225,.25),lot.b);
    float grout = min(0.22,foot*0.04);
    vec2 edge = abs(fract(metre/12.0)-0.5);
    float tile = 1.0-smoothstep(0.02,0.038+grout,min(edge.x,edge.y));
    stone *= 1.0 - 0.34*line - 0.23*urban - 0.21*tile;
    if (lot.a>0.30) {
      float at = lot.b>0.5 ? metre.x : metre.y;
      float road = smoothstep(0.42,0.54,lot.a);
      vec3 asphalt = mix(vec3(.055,.058,.061),vec3(.051,.070,.093),lot.b);
      float kerb = 1.0-smoothstep(.009,.017+grout*0.48,abs(lot.a-.49));
      float lane = 1.0-smoothstep(.007,.014+grout*0.41,abs(lot.a-.715));
      float dash = 1.0-smoothstep(.13,.185+grout,abs(fract(at/12.0)-0.5));
      float near_ = 1.0-smoothstep(1.5,11.0,foot);
      stone = mix(stone,asphalt,road);
      stone += (vec3(.28,.27,.23)*kerb+vec3(.24,.23,.17)*lane*dash)*near_;
      // Travelling lights along the recessed guide rail. Driven by the flight clock
      // so a replay, a stopped clock and a walk beside it see the same procession.
      float flow = abs(fract((at-9.6*uTime)/56.0)-0.5);
      float spark = 1.0-smoothstep(0.006,0.057+grout*0.33,flow);
      stone += kerb*near_*spark*mix(vec3(1.32,.63,.17),vec3(.25,.9,1.48),lot.b);
    }
    return mix(base,stone,smoothstep(.15,.84,lot.g));
  }
  vec3 plazaLamp(vec4 lot, float night){
    vec3 tone=mix(vec3(1.,.57,.21),vec3(.28,.72,1.),lot.b);
    float curb = 1.0-smoothstep(0.019,0.068,abs(lot.a-0.49));
    float plaza = min(1.0,lot.a*3.1)*(1.0-smoothstep(0.30,0.62,lot.a));
    return tone*night*(.063*plaza+.083*max(0.,1.-abs(lot.g-.48)*2.1)+0.25*curb);
  }
`;
