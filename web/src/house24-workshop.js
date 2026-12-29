// Balsa ribs in the garage, a striped chair and a telescope above the
// covered patio. All are owned furnishings, separate from live RC flight.
// MIT.
import {C,F,Y,Z,add,sides,pitch24,roll24} from './house24-mesh.js';
import {down24 as D,up24 as U} from './house24-plan.js';
import {table24,model24} from './house24-props.js';
const {PI,sin,cos}=Math;

function bench(a){
  const base=.04,y=.944;
  table24(a,5.339,base,-5.736,4.871,.902,y-base);
  a.b(5.334,.389,-5.75,4.718,.073,.737,C.walnut,F.wood);
  for(let j=0;j<4;j++){
    const q=3.603+.817*j;
    a.b(q,.587,-5.658,.691,.312,.562,j%2?0x846646:0xb08d5c,F.cloth);
    a.b(q,.573,-5.373,.244,.087,.019,C.trim);
    a.b(q,.591,-5.361,.164,.011,.009,C.blue);
    a.b(q,.501,-5.363,.106,.047,.008,C.black);
  }
  a.b(4.729,1.819,-6.17,2.901,1.381,.057,C.walnut,F.wood);
  a.b(4.729,1.819,-6.133,2.813,1.293,.028,0xa97f50,F.cloth);
  for(let i=0;i<18;i++)for(let j=0;j<8;j++){
    const x=3.463+.149*i,v=1.296+.151*j;
    a.face([[x-.011,v-.011,-6.112],[x+.011,v-.011,-6.112],
      [x+.011,v+.011,-6.112],[x-.011,v+.011,-6.112]],C.walnut,0,Z);
  }
  // A saw, a hammer, socket rail and graduated open-end spanners.
  a.b(3.681,1.896,-6.067,.066,.64,.068,C.maple,F.wood,roll24(.065));
  a.b(3.669,2.181,-6.019,.298,.149,.126,C.steel,F.metal);
  a.b(4.06,2.091,-6.064,.129,.216,.065,C.red,0,roll24(-.185));
  a.face([[3.985,2.06,-6.031],[4.128,2.06,-6.031],[4.177,1.462,-6.031],[4.102,1.462,-6.031]],C.chrome,F.metal,Z);
  for(let j=0;j<7;j++){
    const x=4.38+.154*j,y=1.638+.044*j;
    a.b(x,(y+2.24)/2,-6.074,.033,2.24-y,.037,C.steel,F.metal);
    for(const v of [y,2.24]){
      a.rod([x,v,-6.09],[x,v,-6.038],.052,C.chrome,F.metal,8);
      a.rod([x,v,-6.037],[x,v,-6.034],.028,C.walnut,0,6);
    }
    a.rod([x,1.535,-6.087],[x,1.535,-6.009],.044,C.chrome,F.metal,8);
  }
  for(let j=0;j<5;j++){
    const x=5.469+.126*j;
    a.rod([x,1.824,-6.074],[x,2.181,-6.074],.014,C.chrome,F.metal,6);
    a.rod([x,2.068,-6.074],[x,2.217,-6.074],.033,j%2?C.red:C.blue,0,6);
  }
  a.b(4.729,2.607,-6.047,2.975,.112,.273,C.steel,F.metal);
  a.b(4.729,2.539,-5.989,2.817,.044,.113,C.warm,F.light);
  a.b(4.613,y+.003,-5.678,1.725,.009,.724,0x5285a3);
  // A line drawing laid under an incomplete wooden trainer.
  for(let i=0;i<11;i++)a.b(4.613+(i-5)*.143,y+.008,-5.678,.003,.002,.697,C.aqua);
  for(let i=0;i<5;i++)a.b(4.613,y+.009,-5.678+(i-2)*.143,1.642,.002,.003,C.aqua);
  model24(a,4.631,y+.198,-5.706,.974,PI/2,C.butter,true);
  a.b(5.632,y+.067,-5.583,.333,.132,.242,C.black,F.metal,pitch24(.126));
  for(const i of sides){
    const x=5.632+.091*i;
    a.rod([x,y+.117,-5.571],[x,y+.162,-5.57],.054,C.steel);
    a.rod([x,y+.151,-5.571],[x,y+.217,-5.555],.013,C.black);
  }
  a.rod([5.632,y+.109,-5.669],[5.722,y+.499,-5.837],.005,C.chrome,F.metal);
  // Paint swatches, keys and three matching tins on the reachable end.
  for(let i=0;i<3;i++){
    const x=6.299+.239*i,c=[C.sage,0x374760,0x873b32][i];
    a.rod([x,y,-5.828],[x,y+.229,-5.828],.103,c,0,12);
    a.rod([x,y+.229,-5.828],[x,y+.239,-5.828],.105,C.chrome,F.metal,12);
    a.b(x,y+.004,-5.489,.176,.009,.209,c);
    a.b(x,y+.108,-5.728,.126,.089,.019,C.cream);
  }
  a.b(7.304,y+.127,-5.719,.624,.261,.404,C.red,F.metal);
  a.b(7.304,y+.277,-5.719,.637,.048,.411,C.black);
  a.b(7.304,y+.343,-5.719,.279,.051,.054,C.steel,F.metal);
  for(const s of sides)a.b(7.304+s*.18,y+.211,-5.509,.051,.119,.017,C.brass,F.metal);
  for(let j=0;j<3;j++){
    const t=j*2*PI/3;
    a.rod([3.193+.201*cos(t),base,-4.708+.201*sin(t)],[3.193+.134*cos(t),.647,-4.708+.134*sin(t)],.018,C.chrome,F.metal);
  }
  a.rod([3.193,.647,-4.708],[3.193,.742,-4.708],.217,C.red,F.cloth,14);
}

function stores(a){
  const x=7.902;
  for(const i of sides)for(const j of sides)
    a.b(x+.311*i,1.051,-2.151+j*1.468,.034,2.034,.053,C.steel,F.metal);
  for(let j=0;j<5;j++)a.b(x,.144+j*.459,-2.151,.704,.048,3.066,C.blue,F.metal);
  for(let i=0;i<4;i++)for(let j=0;j<4;j++){
    const z=-3.281+j*.741,y=.174+i*.459;
    a.b(x,y+.172,z,.523,.331,.643,[C.blue,C.sage,C.cork,C.sand][(i+j)%4]);
    a.b(x,y+.339,z,.541,.042,.662,C.linen);
    a.b(x-.264,y+.189,z,.016,.076,.211,C.cream);
    a.b(x-.271,y+.22,z,.016,.019,.097,C.black);
  }
  for(const s of sides){
    const z=-4.647+.334*s;
    a.rod([2.606,.082,z],[2.606,.987,z],.245,C.sage,0,10,.286);
    a.rod([2.606,.988,z],[2.606,1.068,z],.304,C.black);
  }
  // Hardware and two spare tyres leave the garage aisle free.
  for(const z of [-.095,.494]){
    a.rod([2.533,.345,z],[2.908,.345,z],.284,C.black,0,16);
    a.rod([2.907,.345,z],[2.925,.345,z],.16,C.steel,F.metal,12);
    a.rod([2.926,.345,z],[2.929,.345,z],.078,C.black,0,10);
  }
  const x0=5.93,z0=-3.252;
  model24(a,x0,2.529,z0,1.663,-.423,0xc6d7d6);
  for(const s of sides)a.rod([x0+.294*s,3.283,z0],[x0+.294*s,2.676,z0],.004,C.bronze,0,5);
}

function back(a){
  // A timber bench with painted slats and a hinged kettle grill.
  for(const i of sides){
    const x=-4.278+.811*i;
    a.b(x,D+.227,-12.673,.082,.451,.644,C.walnut,F.wood);
    a.b(x,D+.689,-12.953,.082,.716,.081,C.walnut,F.wood);
  }
  for(let i=0;i<5;i++)a.b(-4.278,D+.43,-12.658+(i-2)*.133,1.916,.068,.124,C.oak,F.wood);
  for(let i=0;i<4;i++)a.b(-4.278,D+.637+i*.11,-12.966,1.916,.093,.047,C.sage);
  a.pad([-4.278,D+.515,-12.661],[1.741,.115,.597],0xb88c5b);
  for(const i of sides)a.pad([-4.278+i*.58,D+.727,-12.806],[.399,.394,.147],i>0?C.red:C.teal,F.cloth,.06,pitch24(-.184));
  for(const s of sides)for(const i of sides)
    a.b(-5.409+.436*s,D+.468,-10.888+.251*i,.05,.926,.051,C.steel,F.metal);
  a.b(-5.409,D+.812,-10.888,1.152,.296,.641,C.black,F.metal);
  a.pad([-5.409,D+1.096,-10.888],[1.133,.281,.628],C.sage,F.metal,.104);
  a.b(-5.409,D+1.1,-11.246,.712,.039,.041,C.chrome,F.metal);
  for(const i of sides){
    a.rod([-5.409+.201*i,D+.811,-11.19],[-5.409+.201*i,D+.811,-11.256],.048,C.chrome,F.metal);
    a.rod([-5.409+i*.422,D+.137,-11.125],[-5.409+i*.422,D+.137,-11.232],.121,C.black);
  }
}
function telescope(a){
  const cx=-4.889,cz=-12.131;
  const c=[cx,U+1.432,cz],point=[-.633,.441,-.635];
  const tube=(l,r,w,col,end=w)=>a.rod(add(c,point,l),add(c,point,r),w,col,F.metal,16,end);
  for(let j=0;j<3;j++){
    const phi=PI*2*j/3,p=[cx+.525*cos(phi),U+.025,cz+.525*sin(phi)];
    const top=[cx+.083*cos(phi),U+1.282,cz+.083*sin(phi)];
    a.rod(p,top,.026,C.steel,F.metal,8,.047);
    a.rod([cx,U+.612,cz],[cx+.314*cos(phi),U+.612,cz+.314*sin(phi)],.011,C.bronze);
    a.rod(p,add(p,Y,.057),.041,C.black);
  }
  a.b(cx,U+1.25,cz,.293,.176,.227,C.black,F.metal);
  tube(-.474,.508,.126,C.cream,.164);
  tube(.488,.585,.173,C.black);tube(.581,.589,.136,C.sky);
  tube(-.499,-.434,.138,C.bronze);tube(-.637,-.482,.047,C.steel);
  tube(-.691,-.617,.056,C.black);
  for(const i of sides)tube(.137*i,.137*i+.039,.161,C.bronze);
  const front=add(c,point,.237),rear=add(c,point,-.227);
  a.rod(add(front,Y,.216),add(rear,Y,.216),.028,C.black);
  a.rod(front,add(front,Y,.217),.014,C.brass);
  a.rod(rear,add(rear,Y,.217),.014,C.brass);
  // Tripod's observer chair, facing the river.
  const x=-3.121,z=-11.846;
  for(const i of sides){
    const cx=x+.426*i;
    for(const s of sides)a.rod([cx,U+.015,z+.394*s],[cx,U+.797,z-.283*s],.019,C.steel,F.metal);
    a.b(cx,U+.744,z,.058,.041,.807,C.oak,F.wood);
    a.rod([cx,U+.317,z+.264],[cx,U+1.117,z+.491],.018,C.steel,F.metal);
  }
  for(let j=-4;j<=4;j++){
    const u=x+j*.089,col=j%2?C.cream:C.teal;
    a.b(u,U+.501,z,.089,.042,.684,col,F.cloth);
    a.b(u,U+.807,z+.383,.089,.634,.032,col,F.cloth,pitch24(.269));
  }
}
export function workshop24(b){
  bench(b.shop);stores(b.shop);back(b.rooms);telescope(b.upper);
}
