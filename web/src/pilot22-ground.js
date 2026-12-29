// Zero-One, lunar tangent frame (+X nose, +Y up, +Z right at zero pose).
// Physical contacts use the same gear, swivel, ground and rocks as the art. MIT.
import {GEAR, GROUND, BELL, gearTravel, mouth} from './craft-shape.js';
import {height21, obstacles21, sites21} from './moon21-world.js';

const {sin,cos,hypot,abs,max,min} = Math;
export const LIMIT22 = Object.freeze({
  sink:1.6, drift:.9, bank:.075, pitch:.06, slope:.085, spread:.56, rate:.10,
});

export function basis22({yaw,pitch,roll}) {
  const c=cos(yaw),s=sin(yaw),u=cos(pitch),v=sin(pitch),a=cos(roll),b=sin(roll);
  return {
    f:[c*u,v,s*u],
    u:[-c*v*a-s*b,u*a,-s*v*a+c*b],
    r:[c*v*b-s*a,-u*b,s*v*b+c*a],
  };
}

const fields=new Map();
function rocks(site) {
  if (!fields.has(site)) {
    const l=sites21(site);
    fields.set(site, [l.cache,l.garage,...l.rocks,...obstacles21(site)].map(p=>({
      x:p.x,z:p.z,r:p.r,top:p.h+height21(p.x,p.z,site),
    })));
  }
  return fields.get(site);
}

// Contact disks cover wheels, the belly, wing edges, fins and duct lips.
// Conservative solid columns at field objects, sampled terrain elsewhere.
const hard=[
  [16,0,0,1.1], [12,-.75,0,2], [8,-1,0,2.5], [4,-1,0,2.5], [0,-1,0,2.5],
  [-4,-1,0,2.5],[-8,-1,0,2.5],[-12,-1,0,2.5],[-15,-1,0,2.5],
];
for(const k of [-1,1]) hard.push(
  [-15,5.5,k*4,1], [-14,-.6,k*9,1.1],[-13,-.85,k*6.3,2],
  [-9,-.85,k*7,1.7],[-9,-.95,k*4,2],[-5,-.9,k*4,2],[0,-.8,k*3,1.6],
);

export function footprint22(s) {
  const {f,u,r}=basis22(s);
  const wheels=[];
  const close=p=>abs(p.x-s.x)<23&&abs(p.z-s.z)<23;
  const nearby=rocks(s.site).filter(close);
  if(s.structures)for(const p of s.structures)if(close(p))nearby.push(p);
  let first=null,highest=-Infinity,clear=Infinity,rock=Infinity,low=Infinity;
  function test(a,b,c,radius,part,compression=0) {
    const x=s.x+f[0]*a+u[0]*b+r[0]*c, z=s.z+f[2]*a+u[2]*b+r[2]*c;
    const y=s.y+f[1]*a+u[1]*b+r[1]*c+compression;
    const ground=height21(x,z,s.site);
    let top=ground;
    for(const p of nearby) {
      const dx=x-p.x,dz=z-p.z;
      if(dx*dx+dz*dz<(radius+p.r)**2)top=max(top,p.top);
    }
    const hit=top>ground, gap=y-top;
    if(hit)rock=min(rock,gap);
    if(part==='wheel'){
      highest=max(highest,ground);
      low=min(low,gap);
      wheels.push({x,y,z,ground,gap,hit});
    } else clear=min(clear,gap);
    if(!first||gap<first.gap)first={x,y,z,ground,top,gap,part,hit,a,b,c};
  }
  const {leg,stretch}=gearTravel(s.gear);
  for(const p of GEAR) {
    const h=GROUND+p.wheel+.32*(1-stretch)-p.trunnion;
    const d=Math.PI/2*(1-leg), off=h*sin(d);
    test(p.x+(p.z?0:off),p.trunnion+h*cos(d)-p.wheel,p.z+Math.sign(p.z)*off,
      p.wheel,'wheel',s.compress?.[wheels.length]??0);
  }
  for(const [x,y,z,w] of hard)test(x,y,z,w,'hull');
  const pose={swivel:s.nozzle,gimbalPitch:s.gimbalPitch||0,gimbalYaw:s.gimbalYaw||0};
  for(const side of [-1,1]){
    const {p,d}=mouth(side,pose), dy=f[1]*d[0]+u[1]*d[1]+r[1]*d[2];
    // A tilted circular exhaust rim contacts before its centre.
    test(p[0],p[1]-BELL.exit*Math.sqrt(max(0,1-dy*dy)),p[2],BELL.exit,'duct');
  }
  const [n,l,h]=wheels;
  const slope=Math.atan(hypot((n.ground-(l.ground+h.ground)/2)/13,(h.ground-l.ground)/7));
  return {first,wheels,slope,highest,clear,rock,low,spread:max(n.gap,l.gap,h.gap)-low};
}

// Target surveys assume an upright, gear-locked final with the forward axis
// aligned to the apron. The real touchdown is measured again at actual pose.
export function survey22(site,x,z,structures) {
  const q=footprint22({site,x,y:3,z,structures,pitch:0,yaw:0,roll:0,nozzle:Math.PI/2,gear:1});
  const rest=q.low+q.spread;
  const hazard=q.rock<=rest+.10 ? 'rock' :
    q.slope>LIMIT22.slope || q.spread>LIMIT22.spread || q.clear<=rest+.10 ? 'slope' : '';
  return {x,z,slope:q.slope,hazard,ground:q.highest,clearance:q.clear-rest};
}

function wheelSpeed(s,p) {
  // Differentiate the actual rotating frame at the contact, including yaw.
  const eps=1e-5,{f,u,r}=basis22(s), next=basis22({
    yaw:s.yaw+s.yawRate*eps,roll:s.roll+s.rollRate*eps,pitch:s.pitch+s.pitchRate*eps,
  });
  const v=[s.vx,s.vy,s.vz].map((v,i)=>v+(
    p.a*(next.f[i]-f[i])+p.b*(next.u[i]-u[i])+p.c*(next.r[i]-r[i])
  )/eps);
  const h=(x,z)=>height21(p.x+x,p.z+z,s.site);
  const dx=(h(.1,0)-h(-.1,0))/.2, dz=(h(0,.1)-h(0,-.1))/.2;
  const sink=(v[0]*dx+v[2]*dz-v[1])/hypot(dx,1,dz);
  return {vx:v[0],vy:v[1],vz:v[2],sink,horizontal:Math.sqrt(max(0,v[0]**2+v[1]**2+v[2]**2-sink**2))};
}

export function contact22(s,q) {
  const {x,y,z,vx,vy,vz,pitch,yaw,roll,elapsed,prop,throttle,gear,pitchRate,yawRate,rollRate}=s;
  const {first,wheels,slope,spread}=q;
  const local=wheelSpeed(s,first);
  const sink=max(-vy,local.sink), horizontal=max(hypot(vx,vz),local.horizontal);
  const k=LIMIT22;
  // A supported state needs all three tires within the available vertical
  // stroke. Verify the intervening settle cannot put a duct onto a rock.
  const drop=max(0,...wheels.map(w=>w.gap));
  const compress=wheels.map((w,i)=>(s.compress[i]??0)+drop-w.gap);
  const cause=first.hit||q.rock<=drop ? 'rock' : gear<1 ? 'gear' :
    first.part!=='wheel' ? 'hull' :
    abs(pitch)>k.pitch||abs(roll)>k.bank||hypot(yawRate,pitchRate,rollRate)>k.rate ? 'attitude' :
    slope>k.slope || max(...compress)>k.spread || q.clear<=drop ? 'slope' :
    sink>k.sink ? 'sink' : horizontal>k.drift ? 'drift' : '';
  return {x,y,z,vx,vy,vz,pitch,yaw,roll,pitchRate,yawRate,rollRate,elapsed,prop,throttle,gear,
    first,wheels,local,sink,horizontal,slope,spread,drop,compress,cause,reason:cause&&!prop?'dry':cause};
}
