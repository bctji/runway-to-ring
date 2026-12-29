// Homestead One. Metres from the centre of the habitat floor. MIT.
const {cos,sin,min,max,hypot,PI}=Math;
const clamp=(x,a,b)=>max(a,min(x,b));
const pose=(x,z,yaw,pitch=0)=>Object.freeze({x,y:0,z,yaw,pitch});
export const dimensions23=Object.freeze({
  floor:.56, eye:1.55, radius:.26,
  entry:pose(.54,0,PI), lock:pose(1.56,0,PI),
  outside:Object.freeze({x:3.32,y:-.56,z:0,yaw:0}),
  expansion:Object.freeze({x:-4,z:0,r:2.5,h:3.2}),
  // Local horizontal limits, and vertical limits relative to b.y on site.
  envelope:Object.freeze({x0:-2.17,x1:2.69,z0:-1.55,z1:1.55,y0:-.215,y1:3.2}),
  annex:Object.freeze({x0:-5.96,x1:-2.05,z0:-1.55,z1:1.55,y0:-.215,y1:3.2}),
});
export const stations23=Object.freeze({
  console:pose(-.80,0,-PI/2,-.45), bunk:pose(-.54,0,PI/2,-.86),
  storage:pose(.16,0,-PI/2,-.74), window:pose(-.81,0,PI/2,-.12),
  lock:pose(.54,0,0,-.09), module:pose(-1.3,0,PI,-.2), lab:pose(-4,0,PI,-.18),
});

export function toSite23(b,p) {
  const c=cos(b.yaw),s=sin(b.yaw);
  return {x:b.x+c*p.x-s*p.z,y:b.y+dimensions23.floor+(p.y??0),
    z:b.z+s*p.x+c*p.z,yaw:b.yaw+(p.yaw??0)};
}
export function fromSite23(b,p) {
  const c=cos(b.yaw),s=sin(b.yaw),x=p.x-b.x,z=p.z-b.z;
  return {x:c*x+s*z,y:p.y-b.y-dimensions23.floor,z:c*z-s*x,yaw:(p.yaw??0)-b.yaw};
}

// The lock controls both leaves. These interpolation knots keep a suited
// pilot clear of the leaves until the 0.5 s full-open dwell at either end.
// Position is a function of accepted cycle time, including after restore.
const knots=[
  [0,3.32,-.56],[.47,2.843,-.56],[.68,2.63,-.39],[.94,2.30,0],[1.25,1.81,0],[2,1.56,0],
  [4,1.56,0],[4.75,1.26,0],[5.25,.66,0],[6,.54,0],
];
export function transit23(h) {
  if(h.where==='inside')return {...dimensions23.entry};
  if(h.where==='outside')return {...dimensions23.outside};
  const out=h.cycle==='out', t=clamp(out?6-h.cycleTime:h.cycleTime,0,6);
  let i=1;
  while(i<knots.length-1&&knots[i][0]<t)i++;
  const [a,x,y]=knots[i-1],[b,u,v]=knots[i], f=(t-a)/(b-a);
  return {x:x+(u-x)*f, y:y+(v-y)*f, z:0, yaw:out?0:PI};
}

// Free centre interval after inflating the bunk, storage, desk and both
// jambs by the suit radius. The lip of each hatch stays outside this strip.
function lane(x) {
  if(x>=-1.62)return [-.34,.17];
  if(x>=-2.49)return [-.19,.17];
  if(x>=-4.7)return [-.48,.43];
  return [-.31,.31];
}
export function walk23(feet,dx,dz,h) {
  const {entry,lock,outside}=dimensions23;
  if(h.where==='outside')return {x:outside.x,z:outside.z};
  if(h.where==='lock')return {x:lock.x,z:lock.z};
  const aft=h.expanded?-4.97:-1.68;
  let x=clamp(Number.isFinite(feet.x)?feet.x:entry.x,aft,.61);
  let z=clamp(Number.isFinite(feet.z)?feet.z:entry.z,...lane(x));
  const length=hypot(dx,dz);
  if(!Number.isFinite(length)||!length)return {x,z};
  // A large input must not leap straight through the narrow connector.
  // The longest diagonal of the connected rooms fits in this bound.
  const scale=min(1,8/length),n=Math.ceil(length*scale/.04);
  for(let i=0;i<n;i++){
    const u=clamp(x+dx*scale/n,aft,.61), [lo,hi]=lane(u);
    if(z>=lo&&z<=hi)x=u;
    z=clamp(z+dz*scale/n,...lane(x));
  }
  return {x,z};
}
