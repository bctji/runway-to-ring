// Prairie Field 17. Original miniature software 3D scenery viewed from
// the moving trainer. All ground marks and lights share the flight datum.
// Faces are clipped at the eye and viewport before going to the CRT. MIT.
import {field24} from './desktop24-flight.js';
import {rect,disk,clip,polygon} from './desktop24-ink.js';
const {sin,cos,max,min,abs,PI}=Math;
const focal=565,midX=320,midY=168,near=.65;

function view(s) {
  const yaw=s.yaw,pitch=s.pitch-.041,roll=s.bank;
  const A=sin(yaw),B=cos(yaw),P=sin(pitch),Q=cos(pitch),R=sin(roll),S=cos(roll);
  const camera=([x,y,z])=>{
    x-=s.x;
    y-=s.h+field24.eye;
    z-=s.z;
    const a=x*B-z*A,b=x*A+z*B,u=y*Q-b*P;
    return [a*S-u*R,a*R+u*S,b*Q+y*P];
  };
  return {camera,pitch,roll};
}
const screen=([x,y,z])=>[midX+focal*x/z,midY-focal*y/z];
export function prairieProject24(s,x,y,z) {
  const v=view(s).camera([x,y,z]);
  return v[2]<near?null:screen(v);
}

function chop(points,axis,edge,sign) {
  const out=[];
  let a=points.at(-1);
  if(!a) return out;
  for(const b of points) {
    const keep=sign*(b[axis]-edge)>=0;
    if(keep!==(sign*(a[axis]-edge)>=0)) {
      const t=(edge-a[axis])/(b[axis]-a[axis]);
      out.push(a.map((v,k)=>v+t*(b[k]-v)));
    }
    if(keep) out.push(b);
    a=b;
  }
  return out;
}
function drawFace(c,points,color) {
  if(points.every(p=>p[2]<near)) return;
  if(points.some(p=>p[2]<near)) points=chop(points,2,near,1);
  let xy=points.map(screen);
  for(const [i,bound,dir] of [[0,-1,1],[0,641,-1],[1,-1,1],[1,338,-1]]) {
    if(xy.some(q=>dir*(q[i]-bound)<0)) xy=chop(xy,i,bound,dir);
    if(xy.length<3) return;
  }
  polygon(c,xy.flat(),color);
}

const marks=[],buildings=[],lights=[];
function paint(x,z,w,d,day,night) {
  marks.push({pts:[[x,0,z],[x+w,0,z],[x+w,0,z+d],[x,0,z+d]],day,night});
}
function lamp(x,y,z,day,night=day,size=.15) {
  lights.push({p:[x,y,z],day,night,size});
}
function box(x,y,z,w,h,d,front,side,top,night='#252c49') {
  const u=x-w/2,v=x+w/2,a=z-d/2,b=z+d/2,t=y+h;
  const face=(day,n,pts)=>buildings.push({day,night:n,pts});
  face(front,night,[[u,y,a],[v,y,a],[v,t,a],[u,t,a]]);
  face(side,night,[[u,y,b],[v,y,b],[v,t,b],[u,t,b]]);
  face(side,night,[[u,y,b],[u,y,a],[u,t,a],[u,t,b]]);
  face(side,night,[[v,y,a],[v,y,b],[v,t,b],[v,t,a]]);
  face(top,'#444866',[[u,t,a],[v,t,a],[v,t,b],[u,t,b]]);
}
function roundTank(x,z,y,h,r,r2,tones,night) {
  const ring=(d,a,t)=>[x+d*sin(a),t,z-d*cos(a)];
  const n=14;
  for(let j=0;j<n;j++) {
    const a=j*2*PI/n,b=(j+1)*2*PI/n;
    const level=cos(a+.88)>.48?0:cos(a+.88)>-.4?1:2;
    buildings.push({day:tones[level],night,pts:[
      ring(r,a,y),ring(r,b,y),ring(r2,b,y+h),ring(r2,a,y+h)
    ]});
  }
}
function landscape() {
  const fields=['#657245','#92905a','#7a8949','#9e935e','#a5a167','#738447'];
  paint(-24000,-2000,48000,33000,'#899366','#1b2935');
  for(const side of [-1,1]) {
    for(let z=-775,j=0;j<2250;z+=175,j++) {
      for(let m=0;m<3;m++) {
        const x=117+m*167;
        paint(side*x,z,side*162,169,fields[(m*5+j*7+side+1)%6],j%2?'#24333a':'#212e3b');
      }
    }
    paint(side*246,-640,side*12,2890,'#716968','#39404b');
    paint(side*254,-640,side*.8,2890,'#c4af82','#867f6e');
    for(let z=-448;z<1460;z+=137) {
      box(side*185,0,z,4,5,4,'#66533d','#4e5842','#6a6147');
      box(side*185,4,z,15,7,14,'#61703c','#485435','#7c8744','#1d2e36');
      lamp(side*240,2,z,'#ffe2ae');
    }
  }
  // A shallow reservoir and the two east-west roads below the approach.
  paint(82,-405,140,156,'#5b95a5','#3c5979');
  paint(102,-249,111,38,'#71a1af','#405c80');
  for(const z of [-296,-116,1325]) {
    paint(-680,z,1360,11,'#615d55','#383744');
    paint(-680,z+4.4,1360,.55,'#dcb578','#b79f69');
    for(let j=-400;j<411;j+=40) if(abs(j)>45) lamp(j,1,z+2,'#fff4bc');
  }
}
function runway() {
  const L=field24.length,W=field24.halfWidth;
  const white='#f7efd4',silver='#b8c5cb',pave='#5b5c5e',asphalt='#353947';
  paint(-83,-16,143,L+50,'#8f9759','#33413b');
  paint(-173,125,114,454,'#a29a88','#595a67');
  paint(-70,15,16,L-30,'#827f77','#494c5f');
  paint(-62,21,.46,L-42,'#f8c762','#dca338');
  for(const z of [20,339,576,981,L-32]) {
    paint(-70,z,49,15,'#858379','#464858');
    paint(-62,z+7,36,.45,'#e4bc62','#c8ac46');
    for(let j=0;j<2;j++) paint(-41-j,z,.46,15,'#f9d448','#ceaa5b');
  }
  paint(-W-4,0,2*W+8,L,'#948773','#554c49');
  paint(-W,0,2*W,L,pave,asphalt);
  for(let i=0;i<8;i++) paint(-W+2+i*5,0,2,L,i%2?'#565659':'#58585b',i%2?'#333744':'#383945');
  for(const side of [-1,1]) {
    paint(side*(W-1.3)-.28,0,.56,L,white,silver);
    for(let i=0;i<6;i++) {
      const x=side*(3.3+2.75*i)-.85;
      paint(x,5,1.7,24,white,silver);
      paint(x,L-29,1.7,24,white,silver);
    }
    for(const z of [92,220,329]) {
      paint(side*11-2.4,z,4.8,z===92?35:18,white,silver);
    }
    for(let z=0;z<=L;z+=42) lamp(side*(W+.46),.37,z,'#fff3b8',z>L-220?'#ffc652':'#ffeec1',.19);
  }
  for(let z=83;z<=L-62;z+=48) {
    paint(-.75,z,1.5,20,white,silver);
    lamp(0,.04,z+33,'#ebebcb','#b8d9ff',.085);
  }
  // Runway number 17, readable in the direction of travel.
  paint(-5.9,38,2.8,30,white,silver);
  paint(-8,63,3.5,4,white,silver);
  paint(1.1,64,9,4,white,silver);
  marks.push({day:white,night:silver,pts:[[7,0,65],[10,0,65],[4.1,0,38],[1,0,38]]});
  for(let x=-21;x<=21;x+=3) {
    lamp(x,.22,1,'#72f8b1','#58ffc5',.23);
    lamp(x,.22,L,'#ff774c','#ff3b2a',.22);
  }
  for(let z=-25;z>=-305;z-=28) {
    for(let x=-1;x<=1;x++) lamp(x*1.7,.34,z,'#ffeaa7','#fff1ca',.13);
    if(z===-137 || z===-249) {
      for(const x of [-14,-9,9,14]) lamp(x,.34,z,'#ffd45b','#ffdb66',.16);
    }
  }
}

function terminals() {
  // North Texas hangars. Palette keeps the field visible under a late sun.
  for(const z of [194,273,458,531]) {
    box(-137,0,z,50,12,50,'#e3d7b7','#b79b81','#f6e3c5');
    box(-137,12,z,54,1.4,53,'#b75f3b','#9d4237','#c26450');
    box(-111.5,.1,z,1,10,38,'#ba9e83','#8e8d8a','#ded6c9');
    for(const dz of [-16,12]) lamp(-110,10.6,z+dz,'#ffedb5');
  }
  box(-99,0,340,11,31,12,'#e8ddc1','#998f80','#aa9686');
  box(-99,30,340,17,6,18,'#a3b2bd','#456a76','#53647a','#586782');
  box(-99,36,340,19,1.5,20,'#363d54','#444d61','#5c6579');
  box(-99,37.5,340,1,8,1,'#c3b4a7','#6e7078','#b58b77');
  lamp(-99,46.7,340,'#fa4c26','#ff4118',.38);
  for(let i=0;i<16;i++) {
    const z=60+i*75,x=114+(i%3)*25;
    box(x,0,z,26,5,16,'#c96647','#904539','#695247');
    box(x,5,z,28,1.9,18,'#786454','#685745','#957f71');
    lamp(x-10,4,z-8.2,'#ffca68');
  }
  // A banded water tower with a conical base and shallow pitched roof.
  for(const x of [83,96]) for(const z of [61,73])
    box(x,0,z,1.5,20,1.5,'#c8bfa9','#afada5','#ebcca2');
  const ivory=['#fee3bf','#edcbaa','#b7a69d'],crimson=['#eb7758','#d65338','#a1454b'];
  for(const [y,h,a,b,col] of [[13,6,3,11,ivory],[19,4,11,11,ivory],
    [23,2.7,11,11,crimson],[25.7,4,11,11,ivory],[29.7,2.7,11,.2,ivory]])
    roundTank(89.5,67,y,h,a,b,col,col===ivory?'#47537a':'#7c3947');
  lamp(89.5,33,67,'#ff4323','#ff4221',.35);
  // An irregular skyline to the west, with an observation deck on the
  // edge of downtown. Windows belong to a face, behind the nearer scenery.
  const offices=[
    [-1620,70,43],[-1320,114,91],[-1150,86,65],[-1072,122,94],[-984,71,171],
    [-919,80,114],[-850,105,213],[-758,59,117],[-708,76,159],[-628,61,94],
    [-574,67,83],[-496,127,58],[-298,70,53],[-197,59,42],
    [571,103,81],[665,83,58],[710,64,112],[782,89,75],[921,77,54]
  ];
  for(let i=0;i<offices.length;i++) {
    const [x,w,h]=offices[i],z=2920+(i*479)%673;
    const front=['#786e80','#868599','#65738e'][i%3];
    box(x,0,z,w,h,66,front,'#645a71','#aba3a2',i%2?'#373a5e':'#282b4d');
    if(h>125) {
      box(x,h,z,w*.72,14,47,front,'#645a71','#9a94a1');
      box(x,h+14,z,w*.48,8,30,front,'#645a71','#aba8a1');
      box(x-w*.22,h+21,z,4,27,4,front,'#645a71','#aba8a1');
    }
    for(let j=0;j<4;j++) {
      const a=x+w*((i*19+7*j)%9-4)*.092,b=h*(.33+((i*59+j*17)%44)*.013);
      buildings.push({day:front,night:i%2?'#efd58d':'#9bb3dd',pts:[
        [a,b,z-34],[a+8,b,z-34],[a+8,b+7,z-34],[a,b+7,z-34]
      ]});
    }
  }
  box(-1460,0,3070,17,156,16,'#6c6983','#534f69','#6c6983');
  const blue=['#807c8f','#75708b','#645975'];
  for(const [y,h,a,b] of [[125,12,5,28],[137,21,28,28],[158,11,28,5]])
    roundTank(-1460,3070,y,h,a,b,blue,'#706694');
  lamp(-1460,171,3070,'#ffc87d','#ffd87f',.24);
  for(let j=0;j<4;j++) {
    const x=150+j*11;
    roundTank(x,510,0,17,5,5,ivory,'#435478');
    roundTank(x,510,17,4,5,.3,crimson,'#363e5c');
  }
}
landscape();
runway();
terminals();

function atmosphere(c,s,v,dark) {
  const bands=dark?['#0e1635','#121d43','#17264e','#1b315b','#293d6a','#394b7a','#505983','#66618b','#926e96']:
    ['#33579b','#4673b7','#5489c5','#6396ca','#7aa9d5','#96bedb','#b7d2dd','#f9deb7','#ffc28c'];
  c.save();
  c.translate(midX,midY);
  c.rotate(-v.roll);
  const edge=focal*Math.tan(v.pitch);
  rect(c,-700,-900,1400,1800,bands[0]);
  for(let j=0;j<bands.length;j++) {
    const start=edge-270+j*30;
    rect(c,-700,start,1400,31,bands[j]);
  }
  rect(c,-700,edge,1400,820,dark?'#202c37':'#889364');
  const shift=focal*s.yaw;
  disk(c,156-shift,edge-52,dark?15:24,dark?'#eae6cd':'#fff7c4');
  if(dark) {
    disk(c,149-shift,edge-57,13,'#394b7a');
    for(let i=0;i<142;i++) {
      const x=(i*191)%1280-640-shift;
      rect(c,x,edge-44-(i*85)%276,i%4===0?2:1,1,'#cabee1');
    }
  } else {
    for(let n=0;n<12;n++) {
      const x=n*131-745-shift,y=edge-35-((n*67)%129),w=74+(n*51)%90;
      rect(c,x,y,w,6,'#dde3e7');
      rect(c,x+w*.17,y-6,w*.64,7,'#f4eadc');
      rect(c,x+w*.35,y-10,w*.24,5,'#fff4e0');
    }
  }
  c.restore();
}

export function drawPrairie24(c,s) {
  const dark=s.course===2,v=view(s);
  c.save();
  clip(c,0,0,640,337);
  atmosphere(c,s,v,dark);
  for(const face of marks) drawFace(c,face.pts.map(v.camera),dark?face.night:face.day);
  const faces=[];
  for(const face of buildings) {
    const pts=face.pts.map(v.camera);
    if(pts.every(([x,y,z])=>z<near) || pts.every(([x,y,z])=>x>z*.57) ||
       pts.every(([x,y,z])=>x<-z*.57)) continue;
    const d=pts.reduce((n,p)=>n+p[2],0)/pts.length;
    faces.push({pts,d,tone:dark?face.night:face.day});
  }
  faces.sort((a,b)=>b.d-a.d);
  for(const f of faces) drawFace(c,f.pts,f.tone);
  function light(point,col,size) {
    const q=v.camera(point);
    if(q[2]<1.4) return;
    const [x,y]=screen(q);
    if(x< -5 || x>645 || y< -5 || y>340) return;
    const r=min(4,max(dark?1.16:.72,focal*size/q[2]));
    if(dark) {
      c.globalAlpha=.21;
      disk(c,x,y,r*2.4,col);
      c.globalAlpha=1;
    }
    disk(c,x,y,r,col);
  }
  for(const l of lights) light(l.p,dark?l.night:l.day,l.size);
  const theta=Math.atan2(s.h+field24.eye,field24.aim-s.z);
  for(let j=0;j<4;j++) {
    light([-47+j*5,.9,field24.aim],theta>.05+.005*j?'#fffad4':'#ff3932',.68);
  }
  c.restore();
}
