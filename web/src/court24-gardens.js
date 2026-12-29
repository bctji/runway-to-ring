import {Vector3} from 'three';
import {tau24} from './court24-kit.js';
import {home24,homes24,beds24,trees24,verge24,fences24} from './court24-plan.js';
const {sin,cos,PI,hypot,round}=Math;
const V=(x=0,y=0,z=0)=>new Vector3(x,y,z);
function leaves(g,c,x,y,z,r,n,rnd){
  // Irregular, fully three-dimensional whorls. Faces use the outward
  // normal of the canopy, with a slight upward bias on the sunlit tips.
  for(let i=0;i<n;i++){
    const a=i*2.399963+rnd()*.78,lat=rnd()*1.91-.71;
    const side=cos(lat),sn=sin(lat);
    const d=V(side*cos(a),sn,side*sin(a));
    const middle=V(x,y,z).addScaledVector(d,r*(.38+rnd()*.39));
    const u=V(-sin(a),.7*(rnd()-.5),cos(a)).normalize();
    const v=V().crossVectors(d,u).normalize();
    const scale=(.42+rnd()*.51)*r;
    const p=(s,t)=>middle.clone().addScaledVector(u,s*scale).addScaledVector(v,t*scale*.87).toArray();
    d.y+=.39;d.normalize();
    g.face('leaves',c,[p(-1,-1),p(1,-1),p(1,1),p(-1,1)],null,false,d);
  }
}
export function tree24(kit,x,z,h,near){
  const {rnd,pick,compact}=kit,g=kit.frame().child(x,z);
  const bark=pick([0x76624d,0x695340,0x665345,0x60462c]);
  const hue=pick([
    [0x485c2f,0x688436,0x88a440],[0x3d5b2a,0x648339,0x84a135],
    [0x4a602b,0x70873a,0x93a947],[0x375923,0x5a8038,0x87a53a]
  ]);
  g.pool(0,0,h*.59,h*.57,.55);g.pool(0,0,h*.206,h*.206,.71);
  const start=[0,-.04,0],ankle=[h*.011,h*.147,-h*.008],knot=[.022*h,h*.323,.005*h];
  const tip=[-.021*h,h*.754,-h*.012];
  g.line('wood',bark,start,ankle,.042*h,.026*h,near?10:6,true);
  g.line('wood',bark,ankle,knot,.027*h,.019*h,near?10:6,true);
  g.line('wood',bark,knot,tip,.021*h,.006*h,near?8:5,true);
  if(near)for(let i=0;i<5;i++){
    const a=i*1.256+rnd()*.42;
    g.line('wood',bark,[0,h*.081,0],[sin(a)*h*.096,-.025,cos(a)*h*.096],h*.024,.019,6,true);
  }
  const levels=near?3:2,spokes=near?4:3;
  for(let level=0;level<levels;level++)for(let i=0;i<spokes;i++){
    const v=level/(levels-1),a=2*PI*i/spokes+v*2.18+rnd()*.29+x*.47;
    const dx=sin(a),dz=cos(a),distance=h*(.201-.106*v)*(.81+rnd()*.29);
    const top=h*(.576+.256*v+rnd()*.058);
    const b=[h*(.022-.029*v),h*(.32+v*.307),h*.003];
    const elbow=[dx*distance*.641,top-h*.113,dz*distance*.641];
    const left=[dx*distance+h*.04*dz,top,dz*distance-h*.04*dx];
    g.line('wood',bark,b,elbow,h*.011,h*.006,near?7:5,true);
    g.line('wood',bark,elbow,left,h*.006,h*.0025,5,true);
    const spread=h*(.106+rnd()*.034);
    const side=near?2:1;
    for(let k=0;k<side;k++){
      const p=k?[dx*distance-h*.07*dz,top+h*(rnd()*.10-.047),dz*distance+h*.07*dx]:left;
      if(k)g.line('wood',bark,elbow,p,h*.005,h*.0025,5,true);
      const r=spread*(k?.935:1.02);
      // Use a small, darker heart. The silhouette is carried by sprays
      // and sparse twigs instead of a smooth spherical crown.
      const core=near?.49:.616;
      g.ball('green',hue[0],...p,r*core,r*core*.83,r*core,5);
      const color=pick(level===0?[hue[0],hue[1],hue[1],hue[2]]:[hue[1],hue[2],hue[2]]);
      leaves(g,color,...p,r,near?(compact?9:17):(compact?3:6),rnd);
      if(near&&!k){
        const twist=.048*h,off=[elbow[0]+twist*dz,elbow[1]+twist*.53,elbow[2]-twist*dx];
        g.line('wood',bark,elbow,off,h*.004,h*.0017,4,true);
        leaves(g,hue[1],...off,r*.827,compact?4:8,rnd);
      }
    }
  }
  // Fill the otherwise hollow crown while keeping the fork visible.
  leaves(g,hue[1],0,h*.716,0,h*.197,near?21:12,rnd);
  if(!near){
    g.ball('green',hue[0],0,h*.669,0,h*.128,h*.193,h*.132,5);
    leaves(g,hue[1],-.031*h,h*.569,.038*h,h*.166,compact?6:10,rnd);
  }
}
function flower(g,x,y,z,col,r){
  // An open corolla at the leading edge of the bed.
  const c=0xeab948;
  for(let i=0;i<5;i++){
    const a=i*tau24/5,z1=z+.014*sin(a);
    g.face('green',col,[[x,y,z],[x+r*cos(a-.52),y+r*sin(a-.52)*.73,z1-.013],[x+r*cos(a+.5),y+r*sin(a+.5)*.73,z1+.008]]);
  }
  g.face('green',c,[[x-r*.39,y,z+.004],[x+r*.35,y-r*.38,z+.01],[x,y+r*.38,z+.009]]);
}
function shrub(kit,g,x,z,r,h,flowering,near){
  const {rnd,pick,compact}=kit;
  const c=pick([0x659344,0x507838,0x89a750,0x4d843c,0x709832]);
  g.ball('green',0x345724,x,h*.496,z,r*.83,h*.438,r*.77,7);
  leaves(g,c,x,h*.536,z,r,near?(compact?10:21):7,rnd);
  g.pool(x,z,3.26*r,3.15*r,.591);
  if(!flowering)return;
  const hue=pick([0xffcaa2,0xffdeac,0xec7551,0xe5945c,0xdb5c51,0xf5b198]);
  for(let i=0;i<(compact?5:11);i++){
    const a=i*2.4+z,v=.1+.81*rnd(),d=r*.998*cos(v);
    flower(g,x+d*sin(a),h*(.63+.31*sin(v)),z+d*cos(a),hue,.043+rnd()*.033);
  }
}
function bed(kit,g,[x,z,w,d,h],j){
  const {box}=g;
  box('wood',0x68432a,x,.04,z,w,.078,d);
  const deep=d>w,along=deep?d:w,n=Math.max(2,round(along/.73));
  const count=round(along/.28);
  for(let k=0;k<count;k++){
    const L=along/count,q=-along*.5+(k+.5)*L;
    const color=kit.pick([0xab765a,0xc39269,0xbb8357,0xa87755]);
    if(deep)box('detail',color,x+(x<0?-1:1)*w*.5,.091,z+q,.119,.131,L-.008);
    else box('detail',color,x+q,.091,z+d*.5,L-.008,.131,.119);
  }
  for(const side of [-1,1]){
    if(deep)box('detail',0xae7d5b,x,.091,z+side*d*.5,w,.131,.119);
    else box('detail',0xae7d5b,x+side*w*.5,.091,z,.119,.131,d);
  }
  for(let i=0;i<n;i++){
    const v=(i+.55)*along/n-along*.5,r=.406+kit.rnd()*.116;
    shrub(kit,g,x+(deep?0:v),z+(deep?v:j===0?-.311:0),r,h*(.82+kit.rnd()*.18),j<4||j>6,true);
  }
  if(j===0)for(let i=0;i<10;i++)shrub(kit,g,x+(i+.55)*w/10-w*.5,z+.538,.248+.055*kit.rnd(),.454,true,true);
}
function fence(kit,q,x,z,u,v){
  const {pick,rnd,compact}=kit;
  const d=hypot(u-x,v-z),n=round(d/.192),step=d/n;
  const g=kit.frame(q).child(x,z,-Math.atan2(v-z,u-x));
  for(let i=0;i<n;i++){
    const h=1.661+rnd()*.056,a=(i+.5)*step;
    const c=pick([0xb3784f,0xb7885a,0xa97751,0xac7c5c,0x9e694d,0x96603f]);
    g.box('wood',c,a,h*.5,0,step-.009,h,.061);
    if(!compact&&q===home24){
      // Two small cuts on the top edge of every cedar picket.
      const p=step*.5-.004,t=.041;
      for(const s of [-1,1]){
        const v=[[a-p,h,s*.03],[a+p,h,s*.03],[a+p-t,h+t,s*.03],[a-p+t,h+t,s*.03]];
        g.face('wood',c,s>0?v:v.reverse());
      }
      g.box('wood',0xc79469,a,h+.035,0,step-.083,.013,.061);
    }
  }
  for(const y of [.387,1.319])g.box('wood',0x936443,d*.5,y,.056,d,.11,.061);
  const posts=Math.ceil(d/2.28);
  for(let k=0;k<=posts;k++){
    g.box('wood',0x795734,d*k/posts,.884,.047,.143,1.77,.144);
    g.box('wood',0xbb895f,d*k/posts,1.787,.047,.163,.045,.161);
    g.pool(d*k/posts,0,3.24,3.24,.25);
  }
}
function tufts(kit,g){
  const {rnd,pick,compact}=kit;
  // Only where a visitor can get close. A few bluebonnet spires among
  // the broad leaves brighten the darker understory along the fence.
  for(const [x,z,w,d] of [[-5.58,3.56,5.9,.25],[-8.69,4.6,.56,2.28],[8.692,5.4,.43,3.87],[-11.48,-11,.51,14.83],[11.35,-12,.48,12],[1.28,-18.55,20.1,.53]]){
    const n=round((w+d)*(compact?3:7));
    for(let i=0;i<n;i++){
      const a=x+(rnd()-.5)*w,b=z+(rnd()-.5)*d;
      for(let k=0;k<4;k++){
        const t=rnd()*tau24,f=rnd()*.13;
        g.face('green',pick([0x8aa334,0xb3b249,0x607d30,0x4d772e]),
          [[a-.014,.005,b],[a+.014,.005,b+.033],[a+sin(t)*f,.096+f,b+cos(t)*f]]);
      }
      if(z<0&&i%4===0){
        g.line('green',0x6a8838,[a,0,b],[a,.388,b+.046],.012,.004,4,true);
        for(let k=0;k<4;k++)flower(g,a,.195+k*.054,b+.041,k<3?0x52629f:0xe4ecdb,.071-.009*k);
      }
    }
  }
}
export function gardens24(kit,grove=[]){
  const g=kit.frame(home24);
  beds24.forEach((b,i)=>bed(kit,g,b,i));
  for(const line of fences24)fence(kit,...line);
  for(const t of trees24)tree24(kit,...t);
  const world=kit.frame();
  for(const [i,[x,z,r,h]] of verge24.entries())shrub(kit,world,x,z,r,h,i%3===0,true);
  for(const q of homes24.slice(0,6)){
    const h=kit.frame(q);
    for(let i=0;i<5;i++)shrub(kit,h,-6.22+i*.734,.615,.54,.767,i===2||i===4,false);
  }
  tufts(kit,g);
  for(const t of grove)tree24(kit,...t);
}
