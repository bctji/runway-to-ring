// Pedestrian centre lines in metres on the public Ring floor, s spinward,
// c across. Use the same survey for the paving, the compass and QC. MIT.
import {STOPS26} from './line26-plan.js';
import {sites24} from './site24-plan.js';
import {turn24} from './court24-plan.js';
import {elevator24} from './riviera24-plan.js';
import {PAD} from './visit-plan.js';
import {WALK} from './walk-core.js';
import {RING} from './core.js';

const {abs,atan2,cos,sin,PI,hypot,min,max}=Math;
const R=RING.floor;
const point=(s,c)=>({s,c});
const dist=(a,b)=>hypot(a.s-b.s,a.c-b.c);
const mix=(a,b,t)=>point(a.s+(b.s-a.s)*t,a.c+(b.c-a.c)*t);
const anchor=(site,x,y,z)=>point(site.s+R*atan2(-z,R-y),site.c+x);
const freeze=a=>Object.freeze(a.map(p=>Object.freeze({...p})));
const home=anchor(sites24.homestead,-54.55,turn24.road,turn24.z);
const hotel=anchor(sites24.riviera,elevator24.x,0,-20.65);
const {homestead:H,riviera:V,gateway:G}=STOPS26;

// Quarter-turns match the straight walks at both ends. The first bend at
// Brookhaven stays in the street until clear of the kerb at c=221, then
// passes *inside* the trees. Riviera crosses the existing drive squarely.
function arc(s,c,r,start,sign){
  return Array.from({length:13},(_,j)=>{
    const a=start+sign*j*PI/24;
    return point(s+r*cos(a),c+r*sin(a));
  });
}
const homeWalk=freeze([home,
  ...arc(home.s-3.3,222.9,3.3,0,-1),
  ...arc(H.s+3.3,216.3,3.3,PI/2,1),H.approach,H.toe,H.board]);
const hotelWalk=freeze([hotel,
  ...arc(V.s-2.85,hotel.c+2.85,2.85,-PI/2,1),V.approach,V.toe,V.board]);

// The painted hold line is at c=44.5. Keep to the side of the taxi light
// row, on the outside of the blast fence until the ship is available.
const hold=point(PAD+1.45,45.45);
const apron=freeze([hold,point(PAD+4.8,46.2),point(G.s,49.6),G.approach,G.toe,G.board]);

// A lead-in for the actual parked aeroplane. The safe side is the left
// side of the body, even after an arrival from the other direction. Walk
// around the nose when the ladder faces away from the entrance. The
// offsets leave the gear, ladder, chocks, service crew and power cart free.
export function atPad26(o){
  return !!(o?.craft>.5&&Number.isFinite(o.craftTurn)&&hypot(o.craftS-PAD,o.craftC)<9);
}
function aircraft(o){
  const a=cos(o.craftTurn),b=sin(o.craftTurn);
  const ship=(x,left)=>point(o.craftS+a*x+b*left,o.craftC+b*x-a*left);
  const route=[ship(WALK.ladderX,WALK.ladderY+.7),ship(.3,3.6),ship(.3,6.65),ship(-9.6,6.65)];
  if(a>0)route.push(ship(-9.6,8.55),ship(19.75,8.55),ship(19.75,-11));
  return route;
}

export function path26(id,o){
  switch(id){
    case 'homestead':return homeWalk;
    case 'riviera':return hotelWalk;
    case 'gateway':return atPad26(o)?[...aircraft(o),point(PAD+1.45,23),
      point(PAD+1.45,37),...apron]:apron;
    default:return null;
  }
}
export function pathLength26(path){
  let d=0;
  for(let i=1;i<path.length;i++)d+=dist(path[i-1],path[i]);
  return d;
}

// Aim a short distance along the nearest segment, never directly through
// the blast fence to the cabin. When off the path, lead back to it first.
// No state accumulates between presentations, eyes or changes of direction.
export function pathFix26(id,o,toLine=true){
  const walk=path26(id,o);
  if(!walk||!Number.isFinite(o?.s)||!Number.isFinite(o?.c))return null;
  // The measured way ends on the platform. The last direction continues
  // through the open doors. In reverse walk into the local handoff band
  // instead of turning back toward the surveyed edge. Native collision
  // and the transfer checks still decide whether the next step is legal.
  let path=walk;
  if(toLine){
    const stop=STOPS26[id];
    path=[...walk,stop.threshold,point(stop.s,stop.c)];
  }else if(id!=='gateway'){
    const a=walk[0];
    path=[id==='homestead'?point(a.s,a.c+.34):point(a.s-.135,a.c),...walk];
  }
  const first=toLine?0:path.length-1,step=toLine?1:-1;
  let near=Infinity,along=0,index=first,passed=0,join;
  for(let j=first;path[j+step];j+=step){
    const a=path[j],b=path[j+step],d=dist(a,b);
    const f=max(0,min(1,((o.s-a.s)*(b.s-a.s)+(o.c-a.c)*(b.c-a.c))/(d*d)));
    const p=mix(a,b,f),e=dist(p,o);
    if(e<near){near=e;index=j;join=p;along=passed+d*f}
    passed+=d;
  }
  const range=id==='gateway'&&o.c<20?1.25:2.6;
  let lead=near>1.2?0:min(range,passed-along),aim=join;
  for(let j=index;lead>0&&path[j+step];j+=step){
    const b=path[j+step],d=dist(b,aim);
    aim=d>lead?mix(aim,b,lead/d):b;
    lead-=d;
  }
  const a=path[index],b=path[index+step];
  const heading=dist(o,aim)<1e-5?atan2(b.c-a.c,b.s-a.s):atan2(aim.c-o.c,aim.s-o.s);
  return {s:aim.s,c:aim.c,heading,remaining:near+max(0,passed-along)};
}

// Only the west end of the street and the station extend off a property
// surface. Suppress grass there in the same ground shader as the site
// plots. Leave the original lawns, tree register and trail untouched.
const gl=n=>n.toFixed(7);
export const PATH_BLADES26=/* glsl */`
    if(blades&&p.y>${gl(H.c-2.56)}&&p.y<221.15&&p.z>0.0){
      vec2 way26=vec2(${gl(cos(H.s/R))},${gl(-sin(H.s/R))});
      float s26=dot(p.xz,way26);
      if(abs(s26)<4.66&&p.y<${gl(H.toe.c+.04)})return true;
      if(abs(s26)<1.27&&p.y>=${gl(H.toe.c)}&&p.y<216.3)return true;
      if(p.y>=216.3&&s26<3.3&&abs(length(vec2(s26-3.3,p.y-216.3))-3.3)<1.27)return true;
      if(p.y>=218.33&&s26>=3.3&&s26<6.2&&p.y<220.87)return true;
      if(s26>=6.2&&abs(length(vec2(s26-6.2,p.y-222.9))-3.3)<1.27)return true;
    }`;
