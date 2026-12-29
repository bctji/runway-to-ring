// Zero-One on the flat Pad 2 apron. Aircraft metres, X forward, Y up,
// Z starboard. The inspection lane excludes the entire wing plan, even
// where a shorter person or the camera might fit underneath it. MIT.
export const PATCH25 = Object.freeze({x:-5.4,y:-.6,z:6.01254});
export const LADDER25 = Object.freeze({x:10.4,y:-1.35,z:-3.7});
export const DOCK25 = Object.freeze({x:10.4,y:-.68,z:2.72});
export const STAND25 = Object.freeze({x:-4.9,y:-1.35,z:7.05});
export const LENS25 = Object.freeze({x:-5.013,y:-.6,z:6.869});
export const distance25 = (a,b) => Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);

// Vertices of a conservative keep-out region around craft-shape.halfSpan,
// including the probe at full extension and the port boarding ladder.
// [x, starboard extent, optional larger port extent]. Includes 0.32 m
// swept radius and margin for fittings. Tests compare the real wing.
const hull=[
  [-10,8.85],[-4,6.1],[0,4.77],[8,2.94],
  [9.66,2.61,3.5],[11.14,2.32,3.5],[12.5,2],[15.45,1.15],
  [16.55,.8],[18.7,.8],
];
const width=(p,side)=>side<0&&p[2]!==undefined?p[2]:p[1];
const apron=p=>p.x>=-10&&p.x<=21&&Math.abs(p.z)<=11&&p.y>=-2.58&&p.y<=1.6;
function edge(x,side){
  for(let i=1;i<hull.length;i++){
    const a=hull[i-1],b=hull[i];
    if(x<=b[0])return width(a,side)+(width(b,side)-width(a,side))*(x-a[0])/(b[0]-a[0]);
  }
  return 0;
}

// On each linear interval the minimum separation is at an endpoint.
// Check the whole segment, including interior vertices and the probe cap.
export function clear25(a,b){
  if(!apron(a)||!apron(b))return false;
  if(a.x>b.x)[a,b]=[b,a];
  const nose=hull[hull.length-1][0];
  if(a.x>nose)return true;
  const side=a.z<0?-1:1;
  if(a.z*side<edge(a.x,side)||b.x<=nose&&b.z*side<edge(b.x,side))return false;
  for(const p of hull){
    if(p[0]<=a.x||p[0]>=b.x)continue;
    const z=a.z+(b.z-a.z)*(p[0]-a.x)/(b.x-a.x);
    if(z*side<width(p,side))return false;
  }
  return true;
}

// A view ray has no suit radius. Use the swept edge through the actual
// patch, with an upper bound on the wing and strake in front of it.
// Do not award a look through the hull from the opposite side.
const skin=[[-4.74,5.713824],[-4,5.393],[-3,5.002],[-2,4.661],
  [-1,4.369],[0,4.126],[9.5,1.95],[12.5,1.4],[15.5,.5],[16,.36],[18.25,.18]];
export function sight25(eye){
  const dx=eye.x-PATCH25.x,dz=eye.z-PATCH25.z;
  if(.4526*dx+dz<=0)return false;
  for(const [x,z] of skin){
    if(x>=eye.x)break;
    if(PATCH25.z+dz*(x-PATCH25.x)/dx<=z)return false;
  }
  return true;
}

// Deterministic shortest route among visible waypoints. Include an
// outboard escape at the current X so even a manual stop in the ladder
// recess has a clear way back. Only planned on a command, never per draw.
export function route25(start,goal){
  if(clear25(start,goal))return [{...goal}];
  const points=[start,goal];
  const add=(x,z)=>points.push({x,y:start.y,z});
  add(start.x,start.z<0?-10.8:10.8);
  for(const s of [-1,1]){
    add(19.55,s*10.8);
    add(19.55,s*1.12);
    add(16.2,s*1.8);
    add(11.58,s*3.8);
    add(9.2,s*3.8);
    add(0,s*5.2);
    add(-9.8,s*9.4);
  }
  const cost=points.map(()=>Infinity),prev=[],done=[];
  cost[0]=0;
  for(;;){
    let k=-1;
    for(let i=0;i<points.length;i++){
      if(!done[i]&&Number.isFinite(cost[i])&&(k<0||cost[i]<cost[k]))k=i;
    }
    if(k<0)return [];
    if(k===1)break;
    done[k]=true;
    for(let i=1;i<points.length;i++){
      if(done[i])continue;
      const d=cost[k]+distance25(points[k],points[i]);
      if(d<cost[i]&&clear25(points[k],points[i])){cost[i]=d;prev[i]=k;}
    }
  }
  const path=[];
  for(let i=1;i!==0;i=prev[i])path.unshift({...points[i]});
  return path;
}
