// Local interaction and swept boot motion. These functions have no scene,
// renderer, keyboard, headset, account, history or timer. MIT.
import {dimensions24 as dim,down24 as D,up24 as U,stair24 as stair,portals24 as doors,
  doorIds24 as ids,walls24,furniture24,posts24} from './house24-plan.js';

const {PI,min,max,abs,sin,cos,hypot,floor}=Math;
const inside=(x,a,b)=>a<=x&&x<=b;
const clamp=(n,a,b)=>min(b,max(a,n));
const r=dim.radius;
const distSq=(p,x,z)=>(p.x-x)**2+(p.z-z)**2;
const has=(o,id)=>Object.hasOwn(o,id);
const records=x=>Object.fromEntries(ids.map(id=>[id,x]));

export function createHouse24(){
  return {version:24,doors:records(false),travel:records(0),lights:true,paint:0,pc:false};
}
const sameKeys=(o,names)=>o&&typeof o==='object'&&!Array.isArray(o)&&
  Object.keys(o).length===names.length&&names.every(k=>has(o,k));
export function restoreHouse24(input){
  let o=input;
  if(typeof o==='string'){
    if(o.length>1024)return null;
    try{o=JSON.parse(o)}catch{return null}
  }
  if(!sameKeys(o,Object.keys(createHouse24()))||o.version!==24||
    !sameKeys(o.doors,ids)||!sameKeys(o.travel,ids)||
    typeof o.lights!=='boolean'||typeof o.pc!=='boolean'||
    !Number.isInteger(o.paint)||!inside(o.paint,0,2))return null;
  for(const id of ids){
    if(typeof o.doors[id]!=='boolean'||!Number.isFinite(o.travel[id])||
      !inside(o.travel[id],0,1))return null;
  }
  return {...o,doors:{...o.doors},travel:{...o.travel}};
}

const bars=[[],[]];
function rect(k,name,x0,z0,x1,z1){
  bars[k].push({name,x0,z0,x1,z1});
}
const solid=(k,name,x,z,w,d)=>rect(k,name,x-w/2,z-d/2,x+w/2,z+d/2);
for(const wall of walls24){
  const {floor:k,axis,n,at,a,b,t,name}=wall;
  const low=min(at,at-n*t),high=max(at,at-n*t);
  function occlude(x,y){
    if(y<=x)return;
    if(axis==='x')rect(k%2,name,low,x,high,y);else rect(k%2,name,x,low,y,high);
  }
  let u=a;
  const holes=wall.holes.filter(c=>c.kind==='pass'||has(doors,c.kind)).sort((a,b)=>a.x-b.x);
  for(const c of holes){
    occlude(u,c.x-c.w/2);u=c.x+c.w/2;
  }
  occlude(u,b);
}
for(let k=0;k<2;k++){
  for(const item of furniture24[k])solid(k,...item);
  for(const x of [stair.left,stair.right])solid(k,'Stair rail',x,(stair.start+stair.end)/2,.112,stair.start-stair.end);
}
for(const [x,z,w] of posts24)solid(0,'Post',x,z,w,w);
solid(0,'Under the stairs',stair.x,stair.end,1.529,.085);
solid(1,'Stair void',stair.x,stair.start,1.529,.107);
solid(1,'Balcony',-2.45,-13.26,7.26,.12);
for(const x of [-5.999,1.099])solid(1,'Balcony',x,-11.764,.12,3.018);
export const blockers24=Object.freeze(bars);

function collides(x,z,b,radius=r){
  const dx=x-clamp(x,b.x0,b.x1),dz=z-clamp(z,b.z0,b.z1);
  return dx*dx+dz*dz<radius*radius;
}
function onSteps(x,z){
  return inside(x,stair.left,stair.right)&&inside(z,stair.end,stair.start+stair.lip);
}
export function floorHouse24(x,z,previous=0){
  if(onSteps(x,z)){
    const step=min(stair.count,1+floor((stair.start+stair.lip-z)/stair.run));
    return step===stair.count?U:D+stair.rise*step;
  }
  if(previous>U-.42){
    const home=inside(x,-8.50,2.18)&&inside(z,-10.3,x< -3.51?1.24:0);
    return home||inside(x,-6.10,1.20)&&inside(z,-13.35,-10.3)?U:NaN;
  }
  if(inside(x,-8.50,2.18)&&inside(z,-10.30,x< -3.51?1.24:0))return D;
  if(inside(x,-3.51,1.8)&&inside(z,0,1.954))return D;
  if(abs(x+.54)<=1.324&&inside(z,1.954,2.59))return z<2.27?.216:.108;
  if(inside(x,-6.1,1.2)&&inside(z,-13.35,-10.3))return D;
  if(abs(x+.97)<=1.276&&inside(z,-14,-13.35))return z> -13.675?.216:.108;
  if(inside(x,2.18,2.82)&&abs(z+2.42)<.788)return x<2.5?.23:.135;
  if(inside(x,2.18,8.48)&&inside(z,-6.4,2.20)||inside(x,1.8,2.18)&&inside(z,0,2.20))return .04;
  return 0;
}

// Keep exact foot contacts for play and saves. This optional eye datum
// follows the pitch line to avoid a 0.18 m headset jump every tread.
export function smoothFloor24(p){
  const {x,y,z}=p;
  if(onSteps(x,z))return D+clamp((stair.start-z)/(stair.start-stair.end),0,1)*(U-D);
  if(y<=D+.001){
    if(abs(x+.54)<1.32&&inside(z,1.91,2.62))return D*clamp((2.62-z)/.71,0,1);
    if(abs(x+.97)<1.27&&inside(z,-14.04,-13.31))return D*clamp((z+14.04)/.73,0,1);
    if(abs(z+2.42)<.787&&inside(x,2.17,2.86))return .04+(D-.04)*clamp((2.86-x)/.69,0,1);
  }
  return y;
}
export const open24=t=>t*t*(3-2*t);
export function leaf24(id,travel){
  const d=doors[id],f=open24(travel),w=d.w;
  if(id==='front'){
    const a=f*PI/2;
    return {x:d.x-w/2,z:d.z,dx:w*cos(a),dz:-w*sin(a),a};
  }
  if(id==='utility'){
    const a=f*PI/2;
    return {x:d.x,z:d.z-w/2,dx:w*sin(a),dz:w*cos(a),a};
  }
  return {x:d.x-w/2+(d.slider?f*w:0),z:d.z,dx:w,dz:0,a:0};
}
function against(p,id,t){
  const door=doors[id];
  if(p.y>door.y+door.h-.045||p.y+1.94<door.y)return false;
  if(id==='garage'&&open24(t)>.782)return false;
  const {x,z,dx,dz}=leaf24(id,t),u=clamp(((p.x-x)*dx+(p.z-z)*dz)/(dx*dx+dz*dz),0,1);
  return distSq(p,x+u*dx,z+u*dz)<(r+.069)**2;
}
function occupied(p,h){
  const k=p.y>U-.426?1:0;
  for(const b of bars[k])if(collides(p.x,p.z,b))return true;
  for(const id of ids)if(against(p,id,h.travel[id]))return true;
  return false;
}
export function validFeet24(p,h){
  if(!p||![p.x,p.y,p.z].every(Number.isFinite))return false;
  const y=floorHouse24(p.x,p.z,p.y);
  return Number.isFinite(y)&&abs(p.y-y)<(y===0?.132:.012)&&!occupied(p,h);
}

export function walkHouse24(p,dx,dz,h){
  const q={x:p.x,y:p.y,z:p.z};
  const span=hypot(dx,dz);
  if(!span||!Number.isFinite(span))return q;
  const scale=min(1,64/span),n=Math.ceil(span*scale/.044);
  function step(x,z){
    const y=floorHouse24(x,z,q.y);
    if(!Number.isFinite(y)||abs(y-q.y)>.189||occupied({x,y,z},h))return;
    q.x=x;q.y=y;q.z=z;
  }
  for(let i=0;i<n;i++){
    step(q.x+dx*scale/n,q.z);
    step(q.x,q.z+dz*scale/n);
  }
  return q;
}

const switches=[
  ['front',-.54,D,-.062,2.16],['utility',2.106,D,-2.42,2.12],
  ['back',-.97,D,-10.218,2.3],['balcony',-.97,U,-10.218,2.3],
  ['pc',-6,U,-.093,1.58],['paint',6.62,.04,-5.32,2.11],
  ['paint',-1.558,D,.113,1.85],['lights',.585,D,-.227,1.89],
  ['lights',-.537,U,-.232,1.89],['lights',-3.71,U,-1.03,1.78],
  ['lights',-3.71,D,-.56,1.78],['lights',-3.71,U,-6.071,1.74],
  ['lights',-2.24,D,-10.079,1.75],['lights',2.34,.04,-1.56,1.78],
];
export function nearHouse24(p,h){
  const hits=new Map();
  for(const [id,x,y,z,reach] of switches){
    const d=hypot(p.x-x,p.z-z);
    if(d<=reach&&abs(y-p.y)<.61)hits.set(id,min(hits.get(id)??Infinity,d));
  }
  const g=doors.garage;
  if(p.y<.6&&abs(p.z-g.z)<3.21&&abs(p.x-g.x)<3.201)hits.set('garage',abs(p.z-g.z));
  return [...hits].sort((a,b)=>a[1]-b[1]).map(a=>a[0]);
}
export function actHouse24(h,id,p){
  if(!p||!nearHouse24(p,h).includes(id))return false;
  if(has(doors,id)){
    h.doors[id]=!h.doors[id];
  }else if(id==='paint')h.paint=(h.paint+1)%3;
  else if(id==='pc'||id==='lights')h[id]=!h[id];
  else return false;
  return true;
}

// A hinge stops short of the occupant. A closing door reverses, while an
// opening door waits for the user to clear its sweep. No actor is pushed.
export function stepHouse24(h,dt,p){
  if(!Number.isFinite(dt)||dt<=0)return h;
  for(const id of ids){
    const target=h.doors[id]?1:0,old=h.travel[id];
    if(target===old)continue;
    const next=clamp(old+Math.sign(target-old)*dt/(id==='garage'?2.72:.76),0,1);
    const n=Math.ceil(abs(next-old)*50);
    for(let i=1;i<=n;i++){
      const t=old+(next-old)*i/n;
      if(p&&against(p,id,t)){
        if(!target)h.doors[id]=true;
        break;
      }
      h.travel[id]=t;
    }
  }
  return h;
}
