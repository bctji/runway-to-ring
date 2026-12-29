// Brookhaven floor plates and the 17-rise flight. Upper deck and ground
// ceiling use exactly the same stairwell opening, including its landing. MIT.
import {X,Y,Z,sides,pitch24,C,F} from './house24-mesh.js';
import {down24 as D,up24 as U,stair24 as S} from './house24-plan.js';
import {tracks24} from './house24-door.js';

function plates({rooms:a,upper:b,shop:g}){
  const slab=(o,x0,x1,y,z0,z1,hex,kind,thick=.037)=>
    o.b((x0+x1)/2,y-thick/2,(z0+z1)/2,x1-x0,thick,z1-z0,hex,kind);
  const frame=[-8.32,1.992,-10.102,-.194];
  const bay=[-8.32,-3.692,-.194,1.052];
  const area=(o,x0,x1,z0,z1,hi,col,kind,t=.037)=>slab(o,x0,x1,hi,z0,z1,col,kind,t);
  area(a,...frame,D,0xb2794a,F.oak);
  area(a,...bay,D,0xb2794a,F.oak);
  area(a,-8.313,-2.798,-10.102,-4.697,D+.002,0xd4c3a4,F.tile,.009);
  area(a,-1.114,.035,-.265,.059,D-.001,C.oak,F.wood);
  area(a,-1.578,-.362,-10.316,-10.029,D-.001,C.oak,F.wood);
  area(a,1.961,2.18,-3.04,-1.801,D-.001,C.oak,F.wood);
  area(g,2.178,8.287,-6.208,2.204,.04,0xb5aaa0,F.concrete,.126);
  area(g,1.989,2.178,0,1.953,.04,0xb5aaa0,F.concrete,.124);
  area(g,2.177,2.499,-3.208,-1.632,.23,C.stone,F.concrete,.19);
  area(g,2.499,2.821,-3.208,-1.632,.135,C.stone,F.concrete,.095);
  // The hall is tiled on both sides of the garden doors.
  const top=(x0,x1,z0,z1)=>{
    area(b,x0,x1,z0,z1,U,0xd2bda0,F.carpet);
    area(a,x0,x1,z0,z1,U-.037,C.cream,F.ceiling,.18);
  };
  top(-8.321,S.left,-10.108,-.192);
  top(...bay);
  top(S.right,1.994,-10.108,-.192);
  top(S.left,S.right,-10.108,S.end);
  top(S.left,S.right,S.start,-.192);
  area(b,-1.583,-.362,-10.318,-10.02,U-.001,C.oak,F.wood);
  area(b,...frame,6.309,C.cream,F.ceiling,.157);
  area(b,...bay,6.309,C.cream,F.ceiling,.157);
  area(g,2.164,8.295,-6.207,1.973,3.448,C.cream,F.ceiling,.165);
}

function stairs(a,b){
  const length=S.start-S.end,w=S.right-S.left,center=(S.right+S.left)/2;
  for(let i=0;i<S.count;i++){
    const z=S.start-S.run*(i+.5),y=D+S.rise*(i+1);
    a.b(center,(y+D-.042)*.5,z,w,y-D-.042,S.run,C.wall,F.wall);
    a.b(center,y-.021,z+S.lip*.5,w+.021,.042,S.run+S.lip,C.oak,F.wood);
    a.b(center,y+.002,z+.01,.882,.005,S.run+.012,0x745846,F.cloth);
    a.b(center,y-S.rise*.5,z+S.run*.5+.006,.882,S.rise,.011,0x745846,F.cloth);
  }
  const angle=Math.atan2(U-D,length),chord=Math.hypot(U-D,length);
  for(const x of [S.left,S.right]){
    const slope=(h,thickness,c)=>a.b(x,(U+D)/2+h,S.start-length*.5,
      thickness,.086,chord+.011,c,F.wood,pitch24(angle));
    slope(.087,.092,C.soffit);
    slope(1.008,.087,C.walnut);
    for(let i=0;i<S.count;i++){
      const y=D+(i+1)*S.rise;
      for(const j of [.249,.744]){
        const z=S.start-(i+j)*S.run;
        const span=1.008-S.rise*(1-j);
        a.b(x,y+span/2,z,.027,span,.027,C.trim);
      }
    }
    for(const [y,z] of [[D,S.start],[U,S.end]]){
      a.b(x,y+.539,z,.116,1.102,.116,C.trim);
      a.b(x,y+1.09,z,.152,.058,.152,C.walnut,F.wood);
      a.ball([x,y+1.177,z],[.062,.067,.062],C.oak,F.wood,8);
    }
    // The exposed stairwell has a level guard as well as a pitched rail.
    if(x===S.left){
      b.b(x,U+1.008,S.start-length*.5,.084,.078,length,C.walnut,F.wood);
      b.b(x,U+.056,S.start-length*.5,.096,.114,length,C.trim);
      for(let i=0;i<34;i++){
        const z=S.start-(i+.5)*length/34;
        b.b(x,U+.509,z,.032,.979,.032,C.trim);
      }
    }
    a.b(x,D+.533,S.start,.126,1.071,.126,C.trim);
  }
  b.b(center,U+1.008,S.start,w,.078,.077,C.walnut,F.wood);
  for(let i=0;i<11;i++)b.b(S.left+(i+.5)*w/11,U+.521,S.start,.029,.996,.029,C.trim);
  for(const x of [S.left,S.right])b.b(x,U+.551,S.start,.106,1.108,.106,C.trim);
  // An oak casing conceals the exposed floor sandwich around the cut.
  b.b(center,U-.109,S.start+.009,w,.222,.025,C.oak,F.wood);
  b.b(center,U-.126,S.end-.013,w,.216,.03,C.oak,F.wood);
}

function fixtures(o,x,y,z,fan=false){
  o.rod([x,y,z],[x,y-.049,z],.124,C.brass,F.metal,10);
  o.rod([x,y-.039,z],[x,y-.383,z],.018,C.bronze,F.metal);
  if(fan){
    o.rod([x,y-.191,z],[x,y-.313,z],.152,C.brass,F.metal,12);
    for(let j=0;j<5;j++){
      const a=j*Math.PI*.4,u=[Math.cos(a),0,Math.sin(a)],w=[-Math.sin(a),0,Math.cos(a)];
      o.b(x+.458*u[0],y-.26,z+.458*u[2],.644,.029,.138,C.oak,F.wood,[u,Y,w]);
    }
    o.rod([x+.081,y-.302,z],[x+.081,y-.677,z],.003,C.bronze,0,5);
    o.rod([x+.081,y-.677,z],[x+.081,y-.717,z],.011,C.walnut);
  }
  o.ball([x,y-.401,z],[.153,.111,.153],C.warm,F.light,10);
  o.rod([x,y-.474,z],[x,y-.497,z],.09,C.brass,F.metal);
}
export function structure24(b){
  plates(b);stairs(b.rooms,b.upper);tracks24(b.shop);
  for(const [o,y] of [[b.rooms,3.163],[b.upper,6.142]]){
    fixtures(o,-5.961,y,-1.743,true);
    fixtures(o,-.773,y,-1.85);
    fixtures(o,-.93,y,-7.473);
  }
  fixtures(b.upper,-6.078,6.147,-6.957,true);
  for(const x of [3.566,6.93]){
    b.shop.b(x,3.236,-2.835,.279,.094,2.408,C.steel,F.metal);
    for(const s of sides)b.shop.b(x+.071*s,3.182,-2.835,.054,.043,2.294,C.white,F.light);
  }
  // Physical toggle plates are where the proximity commands can be found.
  for(const [o,x,y,z,axis] of [[b.rooms,.585,D,-.226,0],[b.upper,-.537,U,-.226,0],
    [b.rooms,-3.681,D,-.56,1],[b.upper,-3.681,U,-1.03,1],
    [b.upper,-3.681,U,-6.071,1],[b.rooms,-2.24,D,-10.078,0],[b.shop,2.212,.04,-1.56,1]]){
    o.b(x,y+1.209,z,axis?.054:.11,.171,axis?.11:.055,C.cream);
    o.b(x,y+1.214,z,axis?.072:.03,.069,axis?.03:.072,C.white,F.shade);
  }
}
