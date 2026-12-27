// 17C and the terminal ramps. All offsets below are paint, pavement finish,
// or light from the airport's existing fittings. No new runway or obstacles.
import * as THREE from 'three';
import KDFW from '../../vendor/flight-web/data/kdfw.json' with { type: 'json' };
import { FAA, Y, layoutBuildings, layoutRunway, runwayExtent, runwayFrame, validateAirport } from '../../vendor/flight-web/src/airport-layout.js';
import { origin } from '../../vendor/flight-web/src/scene-math.js';
import { morning, smooth } from './airfield-math.js';
import { OVERRUN } from './airfield-plan.js';

export function fieldPlan(start) {
  const o = origin(start.lat, start.lon);
  const a = validateAirport(KDFW), r = a.runways.find((q) => q.ends[0].id === '17C'), side = a.taxiwaySide['17C'];
  const f = runwayFrame(o,r), surfaces = layoutRunway(r, a.arrivals, side);
  return { frame:f, side, extent:runwayExtent(r), buildings:layoutBuildings(a,o),
    lamps:surfaces.lights.filter((l) => !l.flash && l.z < 0.1 && l.z > -r.lengthM && Math.abs(l.x) < r.widthM/2 + FAA.shoulderM),
    links:surfaces.rects.filter((b) => b.kind === 'taxiway' && b.x1 - b.x0 > 2 * FAA.taxiway.width) };
}

const pavementVS = /* glsl */ `
  attribute float aLink;
  varying vec3 vAt;
  varying float vD;
  void main() {
    vec4 p = modelViewMatrix * vec4(position,1.0);
    vAt = vec3(position.x, -position.z, aLink);
    vD = length(p.xyz);
    gl_Position = projectionMatrix*p;
  }
`;
const pavementFS = /* glsl */ `
  uniform float uHalf, uSide, uHold, uDay, uLength;
  varying vec3 vAt;
  varying float vD;
  float seed(vec2 p) {
    vec3 q = fract(vec3(p.xyx)*vec3(.1031,.0973,.1099));
    q += dot(q,q.yzx + 33.33);
    return fract((q.x+q.y)*q.z);
  }
  float noise2d(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f*f*(3.-2.*f);
    return mix(mix(seed(i),seed(i+vec2(1.,0.)),f.x),mix(seed(i+vec2(0.,1.)),seed(i+vec2(1.,1.)),f.x),f.y);
  }
  float ink(float d, float aa) { return 1. - smoothstep(-aa,aa,d); }
  void main() {
    float range = 1. - smoothstep(850.,2350.,vD);
    if (range < .005) discard;
    float x = vAt.x, along = vAt.y, a = abs(x);
    float px = max(.001,fwidth(x)), py = max(.001,fwidth(along));
    vec2 q = vAt.xy;
    // Repaired slabs, bitumen in the joints and darkened corners. Edges
    // vanish into their mean long before they can beat against the pixels.
    vec2 inside = abs(fract(q / 7.5) - .5);
    vec2 margin = (.5 - inside) * 7.5;
    float id = seed(floor(q/7.5) + 17.);
    float joint = max(ink(margin.x-.039,px)*(1.-smoothstep(.05,.45,px)),ink(margin.y-.043,py)*(1.-smoothstep(.05,.45,py)));
    float weather = noise2d(q*vec2(.23,.052));
    float fine = 1.-smoothstep(.025,.14,max(px,py));
    float stain = .04+.085*weather + .22*joint + .07*step(.89,id);
    float paint = 0., edgeLight = 0.;
    if (vAt.z < .5) {
      // The broad existing touchdown rubber is broken into shaded paired
      // tyre paths. They start and fade at different places down the strip.
      float d = min(along,uLength-along);
      float offset = a-.35*(weather-.5);
      float wheel = exp(-abs(offset-3.62)*1.5) + .72*exp(-abs(offset-5.48)*1.6) + .36*exp(-abs(offset-.42)*3.);
      float work = smoothstep(94.,335.,d)*(1.-smoothstep(537.,1045.,d));
      float grooves = noise2d(q*vec2(7.,.045));
      stain += work * (wheel*.38 + .12*grooves) * (1.-smoothstep(7.,12.,a)) * (.65+.6*weather);
      stain += .08 * fine * seed(floor(q*vec2(72.,42.)));
      // The slotted drainage strip lies beyond the edge lights. Occasional
      // concrete access plates break up its long steel rim.
      if (a > uHalf && along > .1) {
        float gutter = abs(a-uHalf-4.55);
        float slot = (1.-smoothstep(.01,.11,py)) * step(.48,fract(along*6.));
        float lid = ink(abs(fract(along/30.5)-.5)*30.5-.58,py);
        float drain = ink(gutter-.31,px);
        stain += drain*(.31+.28*slot)* (1.-lid) + lid*ink(gutter-.55,px)*.21;
        edgeLight = ink(abs(gutter-.35)-.037,px) * (1.-smoothstep(.12,.37,px));
      }
    } else {
      // Crossing bars on the taxi side of the existing red stop lamps.
      float across = abs(along-vAt.z);
      float z = uSide*x-uHalf-uHold;
      float pair = ink(abs(abs(z-1.1)-.32)-.14,px);
      float breaks = mix(step(.48,fract((along+.43)/1.7)),.52,smoothstep(.17,.74,py));
      float split = ink(abs(abs(z+.68)-.32)-.14,px)*breaks;
      float border = ink(abs(across-10.8)-.12,py);
      paint = max(max(pair,split),border*.78)*(1.-smoothstep(.24,.83,px));
      stain += ink(abs(z-.25)-1.88,px) * .38;
    }
    float trim = max(edgeLight*.44,paint*.95);
    vec3 tint = mix(vec3(.007,.009,.014),vec3(.51,.54,.55),edgeLight);
    tint = mix(tint,vec3(.92,.57,.072),paint);
    gl_FragColor = vec4(tint*mix(.07,.94,uDay),range*max(trim,min(.56,stain)));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

// Each damp reflection points back towards the observer. Its colour, direction
// and falloff read the actual fixture, including a bidirectional lamp's reverse.
const poolVS = /* glsl */ `
  uniform vec3 uLocalEye;
  uniform float uWet, uDay;
  attribute vec3 aFront, aBack;
  attribute vec3 aAim;
  varying vec2 vFoot;
  varying vec3 vPool;
  void main() {
    vec3 toEye = uLocalEye - position;
    float d = max(.01,length(toEye));
    vec2 along = toEye.xz / max(.01,length(toEye.xz));
    vec2 right = vec2(along.y,-along.x);
    float angle = aAim.z * toEye.z / d, low = 1.-smoothstep(.035,.42,abs(toEye.y)/d);
    float beam = smoothstep(aAim.y,aAim.x,abs(angle));
    float seen = (1.-smoothstep(145.,560.,d)) * (1.-.73*uDay);
    vPool = (angle >= 0. ? aFront : aBack) * beam * seen * (.28+.72*low) * (.18+.82*uWet);
    vFoot = uv;
    vec2 moved = position.xz + right*uv.x + along*uv.y;
    gl_Position = projectionMatrix*modelViewMatrix*vec4(moved.x, position.y, moved.y, 1.);
  }
`;
const poolFS = /* glsl */ `
  varying vec2 vFoot;
  varying vec3 vPool;
  void main() {
    float core = exp(-dot(vFoot,vFoot)*9.0);
    float fall = exp(-abs(vFoot.y)*.8);
    float ripple = .92+.08*cos(vFoot.y*26.);
    float smear = exp(-abs(vFoot.x)*5.6)*fall*ripple*smoothstep(-.5,0.,vFoot.y);
    vec3 glow = vPool*(.48*core + .21*smear);
    gl_FragColor = vec4(glow,.75);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

// Windows stay on the supplied terminal outlines. Each pane shares part of
// the outer sky with its neighbour; partition lights vary by gate, not pixel.
const terminalVS = /* glsl */ `
  attribute float aSeed;
  varying vec2 vWall;
  varying float vSeed, vDistance;
  void main() {
    vWall = uv;
    vSeed = aSeed;
    vec4 p = modelViewMatrix*vec4(position,1.);
    vDistance = length(p.xyz);
    gl_Position = projectionMatrix*p;
  }
`;
const terminalFS = /* glsl */ `
  uniform float uDay;
  varying vec2 vWall;
  varying float vSeed, vDistance;
  void main() {
    float d = 1.-smoothstep(4400.,7800.,vDistance);
    if (d < .004) discard;
    vec3 colour;
    float opacity = .96;
    if (vSeed < 0.) {
      // Sill, stopping marks and a turning clearance arc on the ramp.
      vec2 q = vWall;
      vec2 span = max(vec2(.005),fwidth(q));
      float coat = 1.-smoothstep(.04,.19+span.x, abs(q.x));
      float radius = length(q-vec2(0.,16.));
      float ring = (1.-smoothstep(.05,.16+max(span.x,span.y),abs(radius-12.)))*step(q.y,16.);
      float bar = (1.-smoothstep(.08,.24+span.y,abs(abs(q.y-10.)-1.5)))*step(abs(q.x),2.);
      float edge = 1.-smoothstep(.04,.18+span.x,abs(abs(q.x)-13.65));
      float mark = max(max(coat,bar),max(ring,edge))*(1.-smoothstep(.25,.72,max(span.x,span.y)));
      colour = mix(vec3(.015,.012,.011),vec3(.63,.43,.12),mark)*(.14+.85*uDay);
      opacity = max(mark*.92,.08*exp(-abs(q.x)*.25));
    } else {
      float x = vWall.x + vSeed, h = vWall.y;
      float block = floor(x/12.) + vSeed*2.73;
      float warm = step(.38,fract(sin(block)*184.32));
      float fine = 1.-smoothstep(.3,2.8,fwidth(x));
      float bar = abs(fract(x/3.1)-.5);
      float windowPane = .87 + fine*(smoothstep(.04,.09,bar)-.87);
      float band = smoothstep(.13,.17,h)*(1.-smoothstep(.73,.78,h));
      float rim = 1.-smoothstep(.016,.045,abs(h-.90));
      vec3 tint = mix(vec3(.016,.034,.048),vec3(.11,.22,.27),uDay);
      vec3 golden = vec3(1.,.54,.18) * warm * (.42-.31*uDay) * (.56+.44*windowPane);
      vec3 facade = mix(vec3(.034,.041,.046),vec3(.34,.34,.32),uDay);
      colour = mix(facade, tint*(.55+.55*h) + golden, windowPane*band);
      colour += rim*vec3(.88,.64,.39)*(.26-.14*uDay);
    }
    gl_FragColor = vec4(colour,opacity*d);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

function batch(fields) {
  const list = Object.entries(fields);
  const buffers = list.map(() => []), index = [];
  return {
    quad(points, uv, ...data) {
      const n = buffers[0].length/3;
      for (let i=0; i<4; i++) {
        buffers[0].push(...points[i]); buffers[1].push(...uv[i]);
        data.forEach((v,k) => buffers[k+2].push(...v));
      }
      index.push(n,n+1,n+2,n,n+2,n+3);
    },
    geometry() {
      const g = new THREE.BufferGeometry();
      list.forEach(([key,size],i) => g.setAttribute(key,new THREE.Float32BufferAttribute(buffers[i],size)));
      return g.setIndex(index);
    },
  };
}
const rect = (left,near,right,far) => [[left,near],[right,near],[right,far],[left,far]];

function pavement(plan) {
  const g = batch({position:3,uv:2,aLink:1});
  const lay = (q,y,link) => g.quad(q.map(([x,z])=>[x,y,z]),q,[link]);
  const { start, end, half } = plan.extent, edge = half + FAA.shoulderM;
  lay(rect(-edge,start,edge,start+OVERRUN.long),Y.asphalt+.009,0);
  for (let z=start; z>end; z-=120) lay(rect(-edge,z,edge,Math.max(end,z-120)),Y.rubber+.008,0);
  for (const link of plan.links) {
    const a = plan.side*(half + FAA.shoulderM), b = plan.side*FAA.taxiway.offset;
    lay(rect(a,link.z0,b,link.z1),link.y+.012,-(link.z0+link.z1)/2);
  }
  return g.geometry();
}

function reflections(plan) {
  const g = batch({ position:3, uv:2, aFront:3, aBack:3, aAim:3 });
  for (const l of plan.lamps) {
    const p = [l.x,Y.paint+.014,l.z];
    g.quad([p,p,p,p],rect(-.92,-.9,.92,5.6),l.colour || [0,0,0],l.back || [0,0,0],[...l.beam,l.axis?.[2] || 1]);
  }
  return g.geometry();
}

function inside(polygon,x,z) {
  let result=false;
  for (let i=0,j=polygon.length-1; i<polygon.length; j=i++) {
    const [a,b]=polygon[i], [c,d]=polygon[j];
    if ((b>z)!==(d>z) && x < a+(c-a)*(z-b)/(d-b)) result=!result;
  }
  return result;
}

function terminalFaces({terminals, ramps}) {
  const g = batch({position:3,uv:2,aSeed:1});
  const onRamp = (x,z) => ramps.some((p)=>inside(p,x,z)) && !terminals.some((b)=>inside(b.points,x,z));
  terminals.forEach(({points,height},k) => {
    let offset=0;
    for (let j=0;j<points.length;j++) {
      const [x,z] = points[j], [xx,zz]=points[(j+1)%points.length];
      const len=Math.hypot(xx-x,zz-z);
      if (len<.05) continue;
      const dx=(xx-x)/len, dz=(zz-z)/len;
      const low=height*.16, high=height-.85;
      g.quad([[x,low,z],[xx,low,zz],[xx,high,zz],[x,high,z]],rect(offset,0,offset+len,1),[k*21.71]);
      // Fit a stand only when its four corners and centre lie on the apron.
      // All paint lies below taxi lines and the terminal walls retain their footprint.
      for (let s=20;s<len-15;s+=46) {
        const a=x+dx*s,b=z+dz*s;
        const side=inside(points,a-dz*2,b+dx*2) ? -1 : 1;
        const at=(u,v)=>[a+u*dx-(v+9)*side*dz,Y.asphalt-.013,b+u*dz+(v+9)*side*dx];
        const uv=rect(-14,0,14,54), corner=uv.map(([u,v])=>at(u,v));
        if ([...corner,at(0,27)].every(([u,,v])=>onRamp(u,v))) g.quad(corner,uv,[-1]);
      }
      offset+=len;
    }
  });
  return g.geometry();
}

export class DFWDetail {
  constructor(ctx) {
    const plan=fieldPlan(ctx.START);
    this.plan=plan;
    this.group = new THREE.Group();
    this.group.name = 'KDFW.17C';
    ctx.airport.group.add(this.group);
    this.field = new THREE.Group();
    this.field.position.set(plan.frame.x,0,plan.frame.z);
    this.field.rotation.y = -plan.frame.headingDeg*Math.PI/180;
    this.group.add(this.field);
    this.local = new THREE.Vector3();
    this.day = { value:.3 };
    this.wet = { value:1 };
    const add = (parent, name, geo, vertexShader, fragmentShader, uniforms, rank, order, glow=false) => {
      const m = new THREE.ShaderMaterial({
        vertexShader,fragmentShader,uniforms:{...uniforms,uDay:this.day},
        transparent:true,depthWrite:false,side:THREE.DoubleSide,forceSinglePass:true,
        blending:glow ? THREE.AdditiveBlending : THREE.NormalBlending,
        polygonOffset:true,polygonOffsetFactor:-rank,polygonOffsetUnits:-2*rank,
      });
      const mesh=new THREE.Mesh(geo,m);
      mesh.name='dfw.'+name;
      mesh.renderOrder=order;
      parent.add(mesh);
      return mesh;
    };
    this.surface = add(this.field,'slabs',pavement(plan),pavementVS,pavementFS,{
      uHalf:{value:plan.extent.half}, uSide:{value:plan.side}, uHold:{value:FAA.taxiway.holdShort}, uLength:{value:-plan.extent.end}
    },5,.23);
    this.pools = add(this.field,'lens-spill',reflections(plan),poolVS,poolFS,{uWet:this.wet,uLocalEye:{value:this.local}},7,.72,true);
    this.faces = add(this.group,'terminal-ribbons',terminalFaces(plan.buildings),terminalVS,terminalFS,{},2.5,.16);
  }

  update(ctx) {
    const [east,north,up]=ctx.cam;
    const distance=Math.hypot(east,north,up);
    this.group.visible = ctx.airport.group.visible && distance < 11200 && ctx.alt < 4400;
    if (!this.group.visible) return;
    const f=this.plan.frame, a=f.headingDeg*Math.PI/180, d=east-f.x, z=-north-f.z;
    this.local.set(d*Math.cos(a)+z*Math.sin(a), up, z*Math.cos(a)-d*Math.sin(a));
    this.day.value = smooth(-.035,.35,ctx.s.sunU);
    this.wet.value = morning(ctx.s.sunU,ctx.s.sunE).damp;
    this.field.visible = Math.abs(this.local.x) < 2450 && ctx.alt<2350;
    this.pools.visible = ctx.alt < 520 && Math.abs(this.local.x)<620;
  }
  dispose() {
    this.group.parent?.remove(this.group);
    for (const m of [this.surface,this.pools,this.faces]) { m.geometry.dispose(); m.material.dispose(); }
  }
}
