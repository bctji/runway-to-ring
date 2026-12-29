// Court 24. The survey, hard surfaces and collision solids are independent
// of Three, frame rate, visual detail and renderer state. Units are metres.
// Positive Three yaw turns the local front (+Z) toward +X. MIT.
const {sin,cos,abs,max,min,hypot,PI}=Math;
const freeze=Object.freeze;
export const turn24=freeze({x:1.6,z:-10.5,r:9.3,lane:3.8,road:-.057,curb:.079,walk:.024});
export const home24=freeze({x:7.24,z:-29.42,yaw:-Math.atan2(5.64,18.92)});
export const bounds24=freeze({left:-55,right:36,back:-51,front:32});
export const patch24=freeze({left:-85,right:54,back:-96,front:72});
const {x:cx,z:cz,r:R,lane:H,walk:SW,road:RD}=turn24;
export function offset24(q,x,z){
  const c=cos(q.yaw),s=sin(q.yaw);
  return [q.x+c*x+s*z,q.z-s*x+c*z];
}
export const polar24=(a,r)=>[cx+sin(a)*r,cz-cos(a)*r];
export const origin24=(a,r)=>{const [x,z]=polar24(a,r);return {x,z,yaw:-a}};
const atHome=(x,y,z)=>{const [u,v]=offset24(home24,x,z);return [u,y,v]};
export const post24=origin24(.118,R+.566);
export const court24Anchors=freeze(Object.fromEntries(Object.entries({
  eye:[3.22,1.74,-2.25],bulb:[cx,RD,cz],transit:[-51,SW,-5.2],
  strip:[-20,.018,17],charge:[-8,.9,11],pilot:[-6,SW,11],threshold:[-40,.018,17],
  lawn:atHome(-2.8,0,6.2),sprinkler:atHome(-5.4,.2,5.88),mailbox:[post24.x,1.27,post24.z],
  porch:atHome(-.54,.04,2.59),garage:atHome(5.14,.04,2.20),
  drive:[...polar24(.669,R+.8)],bike:atHome(-3.76,.34,4.08),
  sock:[-13.25,3.08,11.8],yard:atHome(-.97,0,-15.22)
}).map(([k,p])=>[k,freeze(k==='drive'?[p[0],.04,p[1]]:p)])));

// Front centres of the surrounding houses. Elevations share a building
// language, while depth, material, height, shutters and porches vary.
export const homes24=[
  {...origin24(-.792,17.95),h:5.66,paint:0,garage:true},
  {...origin24(1.466,19.7),h:3.23,paint:1,garage:true},
  {x:-34,z:-21.7,yaw:0,h:3.28,paint:2,garage:true},
  {x:-51,z:-22.7,yaw:0,h:5.87,paint:1,garage:true},
  {x:-28,z:2.1,yaw:PI,h:5.65,paint:3,garage:true},
  {x:24,z:5.5,yaw:-PI/2,h:3.47,paint:2,garage:false},
  ...[-64,-46,-28,-10,8,26,44].map((x,i)=>({x,z:-58-(i%3)*2.5,yaw:.12*sin(i*5),h:i%2?3.34:5.59,paint:(i+2)%4})),
  ...[-68,-47,-26,-5,16,37].map((x,i)=>({x,z:43+(i%2)*3,yaw:PI+.07*sin(i*3),h:i%3?3.3:5.61,paint:i%4})),
  {x:-67,z:-22.45,yaw:0,h:3.34,paint:0},
  {x:45,z:-32,yaw:-1.71,h:3.5,paint:1}
].map(freeze);
export const beds24=[
  // local x, z, width, depth, shrub height
  [-6.114,2.245,5.32,1.95,.93],[-2.78,2.676,1.37,1.225,.73],
  [1.133,2.677,1.28,1.226,.66],[8.933,1.674,.919,2.875,.8],
  [-8.96,-2.025,.907,6.9,.75],[8.978,-2.928,.917,5.46,.74],
  [-8.938,-9.3,.854,4.13,.85],[4.63,-7.095,4.57,1.28,.83],
  [4.4,-17.12,4.38,1.21,.74]
];
// The corner trees frame the gable rather than crossing the sky lane.
// Last flag selects the close range crowns in both rendering modes.
export const trees24=[
  [-7.62,-1.92,8.13,1],[-6.46,-20.77,9.35,1],[16.43,-20,8.28,1],
  [-14,-3.18,7.88,1],[16.4,-4.77,7.41,1],[-2.13,-43.67,9.12,1],
  [...offset24(home24,7.548,-13.47),8.43,1],[-20.4,-17.54,7.93],
  [-24.61,-19.37,9.4],[-37.38,-18.07,7.76],[-24.21,-2.1,7.41],
  [-49.59,-18.82,8.1],[-22.37,-39.83,9.23],
  [-36.81,-40.41,11.42],[30.86,-28.12,9.66],[17.41,4.56,7.87],
  [12.16,28.37,9.1],[-8,29.3,8.13],[-25.8,28.97,8.4],[-41.04,30.84,8.6],
  ...Array.from({length:13},(_,i)=>[-61+8.2*i,-51.12+2.1*sin(i*3.5),6.05+2.6*cos(i*4.2)]),
  ...Array.from({length:12},(_,i)=>[-68+9.6*i,37.2+1.44*sin(i*2.65),6.9+2.41*sin(i*3)]),
];
// Shrubs along the shaded verge, clear of the walk centre and exits.
// Each record is a true ground obstruction, independent of bloom detail.
export const verge24=[
  [-6.38,-19.69,.43,.58],[-6.95,-19.97,.59,.72],[-7.49,-20.49,.56,.77],
  [-8.02,-20.92,.59,.69],[-8.61,-21.51,.48,.6],
  [16.66,-18.74,.51,.69],[17.28,-18.62,.69,.9],[17.99,-18.55,.67,.81],
  [18.68,-18.59,.69,.74],[19.35,-18.63,.51,.59],
  [15.65,-4.63,.56,.72],[15.99,-3.99,.67,.78],[16.36,-3.25,.53,.71],
  [-12.64,-3.24,.64,.73],[-13.38,-2.85,.66,.83],[-14.03,-2.38,.56,.65],
  [-8.39,-1.55,.58,.71],[-8.86,-1.02,.57,.74],[-9.52,-.87,.53,.72],
  [-10.41,10.02,.48,.49],[-10.84,9.35,.56,.59],[-11.44,8.92,.63,.68],
  [3.21,8.19,.77,.81],[3.46,8.97,.57,.71],[3.97,9.69,.77,.84]
];
export const fences24=[
  [home24,-11.82,-19,-11.82,-3.2],[home24,11.72,-19,11.72,-4.18],
  [home24,-11.82,-19,11.72,-19],
  [homes24[0],-8.57,-11.8,-8.57,-2.8],
  [homes24[1],7.73,-12.3,7.73,-3.99],
  [homes24[4],-8.96,-10.13,8.68,-10.13]
];
export const car24={x:-11.36,z:-12.73,yaw:.047};
export const stop24={x:-15.96,z:-6.12,yaw:0};

// Shared cross sections for construction and collision. Each pair holds
// [x,y,z] left-to-right when walking out. Keep drainage ramps explicit.
const section=(q,x,z,w,y)=>{
  const pt=d=>{const [a,b]=offset24(q,x+d,z);return [a,y,b]};
  return [pt(-w/2),pt(w/2)]
};
export const arcCuts24=[],laneCuts24=[],paths24=[];
function ribbon(rows,drive=false){
  const minX=min(...rows.flat().map(p=>p[0])),minZ=min(...rows.flat().map(p=>p[2]));
  const maxX=max(...rows.flat().map(p=>p[0])),maxZ=max(...rows.flat().map(p=>p[2]));
  paths24.push({rows,drive,minX,minZ,maxX,maxZ});
}
function drive(q,x,z,w,b,span){
  const start=section(q,x,z,w,.04);
  const ring=(r,y)=>Array.from({length:7},(_,j)=>{
    const a=b+span*(j/3-1),[u,v]=polar24(a,r);return [u,y,v]});
  const end=ring(R+1,.04);
  // Keep the apron width as it crosses the sidewalk.
  const mid=end.map(([u,y,v],i)=>{
    const t=i/6;return [(u+start[0][0]*(1-t)+start[1][0]*t)/2,y,(v+start[0][2]*(1-t)+start[1][2]*t)/2]});
  const top=mid.map((_,i)=>start[0].map((v,k)=>v+(start[1][k]-v)*i/6));
  const drain=ring(R+.30,.04),lip=ring(R,RD+.002);
  for(let i=0;i<6;i++)ribbon([top,mid,end,drain,lip].map(a=>[a[i],a[i+1]]),true);
  arcCuts24.push([b-span,b+span]);
}
function front(q,x,z,d,w=1.54){
  ribbon([section(q,x,z,w,.04),section(q,x,d,w,.031)]);
}
drive(home24,5.14,2.174,5.72,.669,.298);
front(home24,-.54,2.56,8.615,1.77);
drive(homes24[0],4.22,0,3.23,-.449,.158);front(homes24[0],-.88,1.16,6.83);
drive(homes24[1],4.22,0,3.23,1.749,.162);front(homes24[1],-.88,1.16,8.65);
for(const i of [2,3,4]){
  const q=homes24[i],s=i===4?1:-1,d=abs(q.z-cz)-H;
  front(q,-.88,1.16,d-1.83);
  const rows=[[0,.04],[d-.30,.04],[d,RD+.002]].map(([z,y])=>section(q,4.22,z,3.55,y));
  ribbon(rows,true);laneCuts24.push([q.x-s*4.22,s,1.775]);
}
front(homes24[5],-.88,1.16,6.16);
// Lower the curb only on the two pedestrian connections. From the
// entrance the long axis leads through the bulb to the model field.
export const curbRamps24=[-home24.yaw+Math.atan2(-.54,R+1),PI];
for(const centre of curbRamps24){
  const half=.083;
  const row=(offset,y)=>[-1,1].map(s=>{
    const [u,v]=polar24(centre+s*half,R+offset);return [u,y,v]});
  arcCuts24.push([centre-half,centre+half]);
  ribbon([row(0,RD+.002),row(.24,.021),row(.94,.026)]);
}
const flat=(x0,x1,z0,z1,y)=>ribbon([[[x0,y,z0],[x1,y,z0]],[[x0,y,z1],[x1,y,z1]]]);
flat(-9.96,-5.15,9.65,12.62,SW);
flat(-5.97,1.51,9.84,11.31,.022);
flat(.82,2.38,.725,11.31,.026);
flat(-6.82,-5.15,12.43,14.501,.022);
flat(-54.95,-49.2,-6.5,-6.01,.023);
flat(-54.95,-49.2,-4.49,-3.6,.023);

// Project into a triangle in the XZ plane, retaining ramp heights.
function onTriangle(x,z,a,b,c){
  const bx=b[0]-a[0],bz=b[2]-a[2],cx=c[0]-a[0],cz=c[2]-a[2];
  const area=bx*cz-bz*cx;
  if(abs(area)<1e-9)return -Infinity;
  const u=((x-a[0])*cz-(z-a[2])*cx)/area,v=((z-a[2])*bx-(x-a[0])*bz)/area;
  return u>=-1e-7&&v>=-1e-7&&u+v<=1.0000001?a[1]+u*(b[1]-a[1])+v*(c[1]-a[1]):-Infinity;
}
function paving(x,z){
  let y=-Infinity;
  for(const p of paths24){
    if(x<p.minX-1e-7||x>p.maxX+1e-7||z<p.minZ-1e-7||z>p.maxZ+1e-7)continue;
    for(let i=1;i<p.rows.length;i++){
      const [a,b]=p.rows[i-1],[d,c]=p.rows[i];
      y=max(y,onTriangle(x,z,a,b,c),onTriangle(x,z,c,d,a));
    }
  }
  return y;
}
function terrain(x,z,surface){
  if(x>=-42&&x<=2&&abs(z-17)<=2.5)return surface?'strip':.018;
  const y=paving(x,z);
  if(y!==-Infinity)return surface?'concrete':y;
  const offset=min(hypot(x-cx,z-cz)-R,x<cx?abs(z-cz)-H:Infinity);
  if(offset<0)return surface?'asphalt':RD;
  if(offset<=.19)return surface?'curb':turn24.curb;
  if(offset>=.89&&offset<=2.24)return surface?'concrete':SW;
  return surface?'grass':0;
}
export const court24Ground=(x,z)=>terrain(x,z,false);
export const court24Surface=(x,z)=>terrain(x,z,true);

// Static obstacle envelopes. Every coordinate is shared by foot blocking
// and swept model flight. The hero residence owns its own portals.
const solids=[];
function obstacle(kind,q,x,z,w,d,y0,y1){
  const [x0,z0]=offset24(q,x,z);
  solids.push({kind,x:x0,z:z0,rx:w*.5,rz:d*.5,c:cos(q.yaw),s:sin(q.yaw),y0,y1});
}
const world={x:0,z:0,yaw:0};
for(const [x,z,h] of trees24){
  obstacle('trunk',world,x,z,h*.065,h*.065,0,h*.71);
  obstacle('roots',world,x,z,h*.117,h*.117,0,h*.037);
  obstacle('crown',world,x,z,h*.696,h*.696,h*.319,h*1.064);
}
for(const [i,h] of homes24.entries()){
  obstacle('neighbour',h,0,-4.6,13.48,9.2,0,h.h);
  // Graduated roof bounds leave clear air above the front eave.
  for(let k=0;k<4;k++)obstacle('roof',h,0,-4.6,14.42,10.18-k*2.45,h.h-.1+k*.595,h.h+.51+k*.595);
  if(i%3!==2)obstacle('chimney',h,i%2===0?-4.366:3.679,-5.986,1.38,.966,h.h+1.59,h.h+3.11);
  obstacle('porch',h,-.88,.81,3.83,1.62,0,h.h>5?3.57:3.13);
  if(h.garage!==undefined)obstacle('shrub',h,-4.762,.615,3.757,1.2,0,.89);
}
for(const [q,x,z,u,v] of fences24)obstacle('fence',q,(x+u)/2,(z+v)/2,abs(u-x)+.142,abs(v-z)+.142,0,1.81);
for(const [x,z,w,d,h] of beds24)obstacle('flowers',home24,x,z,w,d,0,h);
for(const [x,z,r,h] of verge24)obstacle('shrub',world,x,z,1.76*r,1.76*r,0,h);
obstacle('bike',home24,-3.76,4.08,1.747,.57,0,1.022);
obstacle('sprinkler',home24,-5.4,5.88,.29,.27,0,.251);
obstacle('mailbox',post24,0,0,.35,.58,0,1.515);
obstacle('ball',home24,6.87,4.07,.25,.25,0,.292);
obstacle('post',home24,8.812,4.62,.164,.164,0,3.58);
obstacle('hoop',home24,8.15,4.62,1.37,1.87,2.59,4.07);
obstacle('wagon',car24,0,0,4.921,1.92,RD,1.69);
obstacle('hydrant',stop24,0,0,.504,.38,0,.87);
obstacle('bench',world,-8,11,2.4,1,0,.9);
obstacle('charger',world,-9.046,10.854,.24,.36,.9,1.085);
const [mastX,,mastZ]=court24Anchors.sock;
obstacle('windsock',world,mastX,mastZ,.14,.14,0,3.4);
obstacle('sock',world,mastX,mastZ,2.46,2.46,2.18,3.41);
obstacle('seat',world,-15.69,10.39,2.29,.782,0,.969);
obstacle('swing',home24,5.872,-13.6,1.006,.56,0,3.57);
obstacle('sandbox',home24,2.04,-11.73,1.45,1.59,0,.337);

// Slab clipping in the obstacle frame, with conservative radius-expanded
// corners so an RC propeller cannot slip through on a long physics step.
function clip(x,y,z,dx,dy,dz,r,feet,objects=solids){
  let first=Infinity,kind=null;
  for(const b of objects){
    if(min(y,y+dy)-r>b.y1||max(y,y+dy)+r<b.y0)continue;
    const u=(x-b.x)*b.c-(z-b.z)*b.s,v=(x-b.x)*b.s+(z-b.z)*b.c;
    const du=dx*b.c-dz*b.s,dv=dx*b.s+dz*b.c;
    let start=0,end=1;
    for(let k=0;k<3;k++){
      const p=k===0?u:k===1?v:y,d=k===0?du:k===1?dv:dy;
      const lo=(k===0?-b.rx:k===1?-b.rz:b.y0)-r,hi=(k===0?b.rx:k===1?b.rz:b.y1)+r;
      if(abs(d)<1e-10){if(p<lo||p>hi){end=-1;break}}
      else{
        const t0=(lo-p)/d,t1=(hi-p)/d;
        start=max(start,min(t0,t1));end=min(end,max(t0,t1));
      }
      if(start>end)break;
    }
    if(start<=end&&start<first){
      if(feet)return true;
      kind=b.kind;first=start;
    }
  }
  return feet?false:kind===null?null:{kind,t:first};
}
export function grove24Sweep(trees){
  const objects=[];
  for(const [x,z,h] of trees){
    const stem={x,z,c:1,s:0};
    objects.push({...stem,kind:'trunk',rx:h*.034,rz:h*.034,y0:0,y1:h*.71},
      {...stem,kind:'crown',rx:h*.36,rz:h*.36,y0:h*.31,y1:h*1.07});
  }
  return (x,y,z,u,v,w,r=.28)=>clip(x,y,z,u-x,v-y,w-z,r,false,objects);
}
export function court24Sweep(ax,ay,az,bx,by,bz,r=.28){
  if(![ax,ay,az,bx,by,bz,r].every(Number.isFinite)||r<0)return {kind:'invalid',t:0};
  return clip(ax,ay,az,bx-ax,by-ay,bz-az,r,false);
}
export function court24Hit(x,y,z,r=.28){return court24Sweep(x,y,z,x,y,z,r)?.kind??null}
export function court24Blocked(x,z,r=.28){
  const b=bounds24;
  if(![x,z,r].every(Number.isFinite)||r<0||x-r<b.left||x+r>b.right||z-r<b.back||z+r>b.front)return true;
  return clip(x,.08,z,0,1.525,0,r,true);
}
