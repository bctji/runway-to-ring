// Flight-independent traffic probes. Body coordinates are forward, right,
// down. DFW observations live in local ENU, Ring observations in arc/cross/h.
// The native sweep uses the previous and current probes on one interval. MIT.
const rad=Math.PI/180;
const profiles=new Map();
import {dimensions15,fleetAnchors15,wingPlan15} from './fleet-view15-geometry.js';
function shape(kind){
  if(profiles.has(kind))return profiles.get(kind);
  const {length,span,height:high,center,radius,halfDepth,tyre}=dimensions15(kind),craft=kind==='transfer'||kind==='cargo';
  const r=Math.max(radius,halfDepth), parts=[],anchors=fleetAnchors15(kind);
  function row(start,end,radius,spacing=1.5){
    const n=Math.ceil(Math.hypot(...start.map((x,i)=>x-end[i]))/(spacing*radius));
    for(let i=0;i<=n;i++)parts.push([...start.map((x,j)=>x+(end[j]-x)*i/n),radius]);
  }
  row([length*.5-r,0,0],[-length*.5+r,0,0],r);
  for(const sign of [-1,1]){
    // Stagger samples over the entire chord, including the trailing root.
    // Wider, long-span aircraft use more probes. Don't let the centreline
    // stand in for either a wing or the gap between an engine and the tail.
    const plan=wingPlan15(kind);
    const radius=kind==='heavy'?1.37:1.06;
    for(let i=1;i<plan.length;i++){
      const a=plan[i-1],b=plan[i];
      const n=Math.ceil((b[0]-a[0])/(radius*1.18));
      for(let k=i===1?0:1;k<=n;k++){
        const [y,f,aft,z]=a.map((v,j)=>v+(b[j]-v)*k/n);
        const inset=Math.min((f-aft)/2,.5*radius);
        row([f-inset,y*sign,z],[aft+inset,y*sign,z],radius,1.22);
      }
    }
    row([-length*.34,sign*r*.7,-.7],[-length*.45,sign*span*.17,-1.25],1.05);
    const y=sign*(kind==='cargo'?8.57:craft?4.2:0);
    if(craft||sign===1)row([-length*.32,y,-r*.6],[-length*.42,y,-high+center+1.05],1.05);
    if(kind==='regional')row([-.438*length,0,-6.1],[-.438*length,sign*4.62,-6.1],.7);
  }
  for(const {at:[x,y,z],radius:r,length:l} of anchors.engines)row([x-l*.5+r,y,z],[x+l*.5-r,y,z],r);
  for(const [x,y,z] of anchors.gear)parts.push([x,y,z-tyre,tyre+.09,true]);
  if(parts.length>=384)throw Error('Fleet probe range exceeded');
  profiles.set(kind,parts);return parts;
}
// Heading from north clockwise at DFW, from +s toward +c on the Ring.
export function axes15(heading,pitch=0,bank=0){
  const a=heading*rad,b=pitch*rad,c=bank*rad,
    sa=Math.sin(a),ca=Math.cos(a),sb=Math.sin(b),cb=Math.cos(b),sc=Math.sin(c),cc=Math.cos(c);
  return [[sa*cb,ca*cb,sb],[ca*cc+sa*sb*sc,-sa*cc+ca*sb*sc,-cb*sc],
    [sa*sb*cc-ca*sc,ca*sb*cc+sa*sc,-cb*cc]];
}
export function visitHull15(a,ring,send){
  const [f,r,d]=axes15(a.heading,a.pitch,a.bank), probes=shape(a.kind);
  const base=ring?710000+a.id*384:510000+(a.id-1500)*384;
  const forward=a.vsAlong??(a.speed||0)*Math.cos(a.heading*rad);
  const lateral=a.vsAcross??(a.speed||0)*Math.sin(a.heading*rad);
  const k=ring?5000/(5000-a.h):1;
  for(let i=0;i<probes.length;i++){
    const [x,y,z,rad,leg]=probes[i];if(leg&&a.gear<.5)continue;
    const e=f[0]*x+r[0]*y+d[0]*z,n=f[1]*x+r[1]*y+d[1]*z,u=f[2]*x+r[2]*y+d[2]*z;
    if(ring)send(base+i,a.s+k*n,a.c+e,a.h+u,k*forward,lateral,a.vh||0,rad,'spacecraft');
    else send(base+i,a.e+e,a.n+n,a.h+u,a.ve??lateral,a.vn??forward,a.vh??a.vz??0,rad,'aircraft');
  }
}
