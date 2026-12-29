// Small, reusable household pieces. Original aircraft silhouettes and
// prints are drawn in the same local units as the rooms. MIT.
import {X,Y,Z,sides,add,mul,yaw24,pitch24,roll24,oval,C,F,stain} from './house24-mesh.js';
const {sin,cos,PI}=Math;
export function table24(a,x,y,z,w,d,h,colour=C.oak){
  a.b(x,y+h-.036,z,w,.072,d,colour,F.wood);
  a.b(x,y+h-.093,z,w-.086,.067,d-.082,C.walnut,F.wood);
  for(const i of sides)for(const j of sides){
    const u=x+i*(w/2-.082),v=z+j*(d/2-.082);
    a.b(u,y+h*.451,v,.076,h*.902,.076,colour,F.wood);
    a.b(u,y+.037,v,.085,.046,.085,C.brown,F.wood);
  }
}
export function cabinet24(a,x,y,z,w,h,d,turn=0,rows=3){
  const f=yaw24(turn);
  a.b(x,y+h*.476,z,w-.054,h*.934,d-.031,C.walnut,F.wood,f);
  a.b(x,y+h-.03,z,w,.06,d,C.oak,F.wood,f);
  const at=(u,v,q)=>add(add([x,y+v,z],f[0],u),f[2],d/2+q);
  const slot=(h-.121)/rows;
  for(let i=0;i<rows;i++){
    const v=.046+slot*(i+.5);
    a.box(at(0,v,-.001),[w-.094,slot-.013,.04],C.oak,F.wood,f);
    a.box(at(0,v,.018),[w-.165,slot-.058,.013],0x976039,F.wood,f);
    for(const s of sides)a.box(at(w*.279*s,v,.041),[.105,.019,.036],C.brass,F.metal,f);
  }
}

export function lamp24(a,x,y,z,k=1){
  const post=(h,H,r,c,f=F.metal,n=10,other=r)=>a.rod([x,y+h*k,z],[x,y+H*k,z],r*k,c,f,n,other*k);
  post(0,.027,.125,C.brass);
  post(.027,.065,.103,C.walnut,F.wood,10,.06);
  post(.059,.403,.024,C.brass);
  a.ball([x,y+.189*k,z],[.076*k,.108*k,.076*k],C.teal,F.plain,10);
  post(.322,.527,.191,0xffdb9c,F.shade,14,.109);
  post(.318,.333,.194,C.brass,F.metal,14);
  post(.522,.534,.116,C.walnut,F.wood,14);
  post(.533,.569,.013,C.brass);
}
export function pot24(a,x,y,z,r=.213){
  a.rod([x,y,z],[x,y+r*1.19,z],r*.68,C.clay,F.plain,10,r);
  a.rod([x,y+r*1.06,z],[x,y+r*1.239,z],r*1.036,0xbf744e,F.plain,10);
  a.rod([x,y+r*1.24,z],[x,y+r*1.25,z],r*.912,C.brown,F.plain,10);
  for(let j=0;j<16;j++){
    const t=j*2.39996,dir=[cos(t),0,sin(t)],side=[-sin(t),0,cos(t)];
    const root=add([x,y+1.239*r,z],dir,.217*r);
    const pivot=add(add(root,Y,r*(.495+2.3*(j%7)/7)),dir,.423*r);
    const tip=add(add(pivot,dir,(1.144-j%3*.16)*r),Y,r*(.34-.55*(j%2)));
    a.rod(root,pivot,.023*r,C.green,F.plain,4,.014*r,false);
    const mid=add(add(pivot,dir,.421*r),Y,.369*r);
    for(const i of sides){
      const points=[pivot,add(mid,side,r*.284*i),tip,add(mid,Y,.043*r)];
      const green=[0x47713e,0x608348,0x325432,0x759347][j%4];
      a.face(points,green,F.grass,Y);
      a.face(points,stain(green,.7),F.grass,[0,-1,0]);
    }
  }
}
export function mug24(a,x,y,z,c=C.cream){
  a.rod([x,y,z],[x,y+.095,z],.041,c,F.plain,10,.048);
  a.rod([x,y+.096,z],[x,y+.097,z],.04,0x4d3021,F.plain,10);
  a.b(x+.059,y+.054,z,.054,.06,.021,c);
  a.b(x+.058,y+.054,z,.021,.029,.022,C.brown);
}

const covers=[0x955039,0x253854,0xd2b275,0x496e62,0xb8793e,0xf6ead0,0x633244,0x617b8f];
export function books24(a,x,y,z,count,turn=0){
  const f=yaw24(turn);
  for(let i=0;i<count;i++){
    const q=add([x,y,z],f[0],(i-(count-1)*.5)*.064);
    const h=.202+.018*((i*7)%6),cover=covers[(i*17+Math.round(Math.abs(x+y)*10))%covers.length];
    a.box(add(q,Y,h*.5),[.057,h,.201],cover,F.cloth,f);
    a.box(add(add(q,Y,h*.789),f[2],.102),[.044,.027,.006],C.linen,0,f);
    a.box(add(add(q,Y,.025),f[2],.102),[.05,.009,.006],C.brass,0,f);
  }
}

export function print24(a,center,w,h,turn=0,night=false){
  const f=yaw24(turn),[u,v,n]=f;
  const point=(x,y,d)=>add(add(add(center,u,x*w),v,y*h),n,d);
  const rect=(x,y,z,width,height,depth,c,k=F.plain)=>a.box(point(x,y,z),[width*w,height*h,depth],c,k,f);
  const shape=(xy,d,c)=>a.face(xy.map(([x,y])=>point(x,y,d)),c,F.plain,n);
  rect(0,0,0,1,1,.056,C.walnut,F.wood);
  rect(0,0,.031,.959,.943,.011,C.sand);
  rect(0,0,.038,.856,.779,.005,night?0x22344e:0xa1bfcd);
  rect(0,-.147,.042,.856,.176,.002,night?0x4a6684:0xd5c2a0);
  rect(0,-.304,.043,.856,.164,.002,night?0x23334a:0x778360);
  a.face(oval(point(-.256,.19,.046),u,v,h*.107,h*.107,24),night?0xe8e1c4:0xffeab3,0,n);
  for(let i=0;i<7;i++){
    const q=-.426+.118*i;
    shape([[q,-.221],[q+.067,-.108-.062*sin(i*21)],[q+.145,-.221]],.047,night?0x374962:0x78897c);
  }
  // A single aircraft, each outline split into convex surfaces.
  const col=night?0xf2e0b5:0x30445a;
  shape([[-.221,.014],[.262,.088],[.326,.135],[.245,.147],[-.209,.071]],.051,col);
  shape([[-.217,.034],[-.077,.072],[-.202,.209],[-.26,.212]],.051,col);
  shape([[.019,.105],[.16,.12],[-.049,.273],[-.089,.262]],.052,col);
  shape([[.02,.07],[.157,.083],[-.037,-.147],[-.095,-.157]],.052,col);
  shape([[.141,.126],[.224,.139],[.166,.178],[.127,.167]],.052,col);
  shape([[-.115,.054],[.214,.103],[.21,.117],[-.112,.066]],.054,night?C.clay:C.gold);
}

export function curtains24(a,x,base,z,rear=false){
  const r=rear?-1:1;
  const w=rear?.824:1.588;
  a.rod([x-w-.144,base+2.538,z],[x+w+.144,base+2.538,z],.018,C.brass,F.metal,8);
  for(const s of sides){
    for(let i=0;i<7;i++){
      const u=x+s*(w+(i-3)*.053),v=z+r*.024*(i%2);
      const pts=[0,.651,1.15,2.184,2.4].map((height,k)=>
        [u+(k===2?.072*s:0),base+.112+height,v]);
      for(let j=1;j<pts.length;j++){
        const next=pts[j],low=pts[j-1];
        const band=[low,add(low,X,.054),add(next,X,.054),next];
        const colour=stain(rear?0x869b99:0xd4b78f,.902+.092*(i%2));
        a.face(band,colour,F.cloth,Z);
        a.face(band,colour,F.cloth,[0,0,-1]);
      }
    }
    a.b(x+s*(w+.071),base+1.29,z,.432,.076,.114,C.brass,F.cloth);
  }
}

export function model24(a,x,y,z,scale,turn,colour=C.butter,open=false){
  const f=yaw24(turn),[u,v,w]=f;
  const at=(i,j,k)=>add(add(add([x,y,z],u,i*scale),v,j*scale),w,k*scale);
  const block=(i,j,k,l,h,d,c,t=0)=>a.box(at(i,j,k),[l*scale,h*scale,d*scale],c,t,f);
  const rod=(p,q,r,c,kind=0,tip=r,n=8)=>a.rod(at(...p),at(...q),scale*r,c,kind,n,tip*scale);
  rod([-.52,.044,0],[.166,.013,0],.024,open?C.maple:colour,0,.073,10);
  rod([.166,.013,0],[.354,.014,0],.074,colour,0,.058,10);
  rod([.354,.014,0],[.384,.014,0],.056,C.navy,0,.036);
  rod([.389,.014,0],[.428,.014,0],.029,C.red,0,.007);
  rod([.386,-.123,.039],[.386,.153,-.039],.013,C.black,F.wood);
  block(-.427,.056,0,.143,.021,.407,colour);
  block(-.469,.116,0,.121,.151,.019,colour);
  block(-.469,.147,0,.122,.024,.022,C.red);
  if(open){
    for(const d of [-.06,.166])block(d,.106,0,.014,.027,1.258,C.maple,F.wood);
    for(let i=-6;i<=6;i++)block(.05,.107,.1*i,.246,.014,.017,C.maple,F.wood);
  }else{
    block(.054,.114,0,.243,.027,1.268,colour);
    block(.078,.126,0,.079,.009,1.271,C.cream);
    for(const i of sides)block(.054,.115,.572*i,.246,.029,.048,C.red);
  }
  block(.117,.069,0,.136,.068,.091,C.navy);
  for(const i of sides){
    rod([.137,-.017,.038*i],[.166,-.143,.132*i],.009,C.steel,F.metal);
    rod([.165,-.146,.119*i],[.165,-.146,.149*i],.045,C.black,0,.045,10);
    rod([.165,-.146,.148*i],[.165,-.146,.155*i],.018,C.chrome,F.metal);
    rod([.021,.004,.058*i],[.069,.113,.464*i],.006,C.steel,F.metal);
  }
  rod([-.473,.021,0],[-.44,-.075,0],.009,C.steel);
}
