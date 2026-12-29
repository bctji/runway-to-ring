// R-25. Local U points toward the nose along the swept carbon, V is up,
// and W is the outward normal at the centre of the starboard edge. MIT.
import * as T from 'three';
import {edgeAt} from './craft-shape.js';
import {unit3,cross3} from './craft-mesh.js';
import {Case25,paint as P,X,Y,Z,sides,add,move,crest25} from './service25-art-kit.js';

const {PI,cos,sin,abs,hypot,sqrt,atan2,acos}=Math;
const station=-5.4,centre=edgeAt(station,PI/2);
const high=edgeAt(station,0),low=edgeAt(station,PI),rise=(high[1]-low[1])*.5;
const slope=(edgeAt(station-.05,PI/2)[2]-edgeAt(station+.05,PI/2)[2])/.1;
const tangent=unit3([1,0,-slope]),normal=unit3([slope,0,1]);
const run=(centre[2]-high[2])*normal[2];
export const SERVICE25=Object.freeze({
  centre:Object.freeze(centre),normal:Object.freeze(normal),tangent:Object.freeze(tangent),
  width:.8,height:.18,turn:atan2(normal[0],normal[2]),droneRadius:.32,standoff:.006,
});

// Orthogonal projection into the section normal to the swept edge.
// Within these stations edgeAt has constant section and linear sweep.
export const depth25=v=>(edgeAt(station,acos(v/rise))[2]-centre[2])*normal[2];
export const curve25=(u,v,d=0)=>[u,v,d+depth25(v)];
export const localNormal25=v=>unit3([0,run*v/(rise*sqrt(rise*rise-v*v)),1]);
export function onHull25(u,v,d=0){
  return add(move(centre,tangent,u,Y,v),normal,depth25(v)+d);
}

// Extrude a patch between two possibly ragged edges. Subdivide in V so
// the top, lip and mounting skirt meet exactly, even at a chipped edge.
function skin(a,u0,u1,v0,v1,bottom,top,colour,lip=P.coal,steps=Math.ceil((v1-v0)/.005)){
  const at=(x,v)=>typeof x==='function'?x(v):x;
  let prev;
  for(let i=0;i<=steps;i++){
    const v=v0+i*(v1-v0)/steps,l=at(u0,v),r=at(u1,v),d=at(top,v),n=localNormal25(v);
    const p=curve25(l,v,d),q=curve25(r,v,d),m=curve25(l,v,bottom),k=curve25(r,v,bottom);
    const left=a.corner(p,n,[l,v],colour),right=a.corner(q,n,[r,v],colour);
    if(prev){
      a.tri(prev.left,prev.right,left);
      a.tri(left,prev.right,right);
      a.quad([prev.p,p,m,prev.m],[-1,0,0],lip);
      a.quad([prev.q,q,k,prev.k],X,lip);
    }
    if(i===0||i===steps)a.quad([p,q,k,m],i===0?[0,-1,0]:Y,lip);
    prev={p,q,k,m,left,right};
  }
}
function stripe(a,u0,u1,v0,v1,d,c){
  const steps=Math.max(1,Math.ceil((v1-v0)/.004));
  for(let i=0;i<steps;i++){
    const v=v0+(v1-v0)*i/steps,w=v0+(v1-v0)*(i+1)/steps;
    a.quad([curve25(u0,v,d),curve25(u1,v,d),curve25(u1,w,d),curve25(u0,w,d)],Z,c);
  }
}
function fastener(a,u,v,r,d){
  const p=curve25(u,v,d),n=localNormal25(v),up=cross3(n,X);
  a.pin(add(p,n,-.0015),add(p,n,.0013),r,P.coal,10);
  a.pin(add(p,n,.0013),add(p,n,.0027),r*.77,P.nickel,8);
  a.block(add(p,n,.00286),[r*.968,r*.19,.00046],P.coal,[X,up,n]);
}

// Fair a flat receptacle into the continuously curving shell instead of
// leaving the upper and lower shoulders unsupported on side views.
function cradle(a,u,v,w,h,plane){
  const left=u-w/2,right=u+w/2;
  const rim=(x,y)=>curve25(x,y,.014);
  const front=(x,y)=>[x,y,plane];
  for(const s of sides){
    const y=v+h*.5*s;
    a.quad([rim(left,y),rim(right,y),front(right,y),front(left,y)],[0,s,0],P.coal);
    const x=u+w*.5*s;
    for(let i=0;i<12;i++){
      const lo=v+h*(i/12-.5),hi=lo+h/12;
      a.quad([rim(x,lo),rim(x,hi),front(x,hi),front(x,lo)],[s,0,0],P.slate);
    }
  }
}

const left=-.179,right=.087;
function backbone(a){
  // At low detail the four-chord skin is recessed by up to 37.38 mm.
  // A 6 mm standoff also clears the coarse swept chords, which can stand
  // 6.39 mm proud of edgeAt. The 4 mm backing lies above this standoff.
  skin(a,-.4,.4,-.09,.09,-.048,.004,P.shadow,P.coal,48);
  for(const s of sides){
    const u=s*.389;
    skin(a,u-.011,u+.011,-.09,.09,.003,.012,P.steel,P.slate);
    skin(a,u-.004,u+.004,-.074,.074,.011,.014,P.bright,P.steel);
    const v=.082*s;
    skin(a,-.378,.378,v-.008,v+.008,.003,.012,P.steel,P.coal);
    stripe(a,-.376,.376,v-.002,v+.002,.013,P.nickel);
    for(const j of sides)fastener(a,u,j*.046,.006,.014);
    fastener(a,u,0,.006,.014);
  }
  skin(a,-.375,left-.004,-.073,.073,.003,.016,P.graphite);
  skin(a,right+.004,.375,-.073,.073,.003,.016,P.graphite);
  for(const x of [left-.002,right+.002])
    stripe(a,x-.0012,x+.0012,-.067,.067,.007,P.copper);
  for(const x of [-.357,-.198,.109,.357])for(const s of sides)fastener(a,x,s*.056,.007,.016);
  // Orange witness marks, calibrated scribe lines, and a recessed serial
  // plate. Its height is small enough to sit tangent to the central crown.
  for(const s of sides){
    const v=.039*s;
    stripe(a,-.357,-.214,v-.003,v+.003,.017,P.orange);
    stripe(a,.135,.344,s*.054-.002,s*.054+.002,.017,P.rail);
    for(let j=0;j<10;j++){
      const x=-.338+j*.013;
      stripe(a,x-.00114,x+.00114,.045,.045+(j%3?.004:.009),.0172,P.linen);
    }
  }
  cradle(a,-.276,-.002,.152,.042,.017);
  a.case([-.276,-.002,.014],[.16,.048,.011],.007,P.coal);
  a.block([-.277,-.002,.0202],[.153,.043,.0017],P.steel);
  a.block([-.277,-.002,.0213],[.147,.038,.0011],P.slate);
  a.label([-.254,-.002,.0222],X,Y,.022,'R-25',P.white);
  crest25(a,[-.329,-.002,.0222],X,Y,.0137,P.orange);
  stripe(a,-.367,-.356,-.033,.033,.0175,P.orange);
  for(const s of sides){
    const v=s*.06;
    for(let j=0;j<4;j++)stripe(a,-.155+.011*j,-.15+.011*j,v-.003,v+.003,.0175,P.amber);
  }
}

export const socket25=[.183,-.004,.028];
export const anchor25=[.338,.004,.035];
function receptacle(a){
  // The two exposed test posts form a separate circuit from the optical
  // opening. They are part of the hardware in every exercise condition.
  cradle(a,.115,0,.03,.052,.017);
  a.case([.115,0,.014],[.034,.057,.015],.004,P.coal);
  for(const s of sides){
    a.pin([.115,s*.014,.021],[.115,s*.014,.023],.009,P.steel,12);
    a.pin([.115,s*.014,.023],[.115,s*.014,.0245],.0063,P.pin,12);
  }
  const [x,y]=socket25;
  cradle(a,x,y,.079,.078,.019);
  a.case([x,y,.014],[.088,.086,.018],.008,P.steel,[X,Y,Z],P.nickel);
  a.pin([x,y,.023],[x,y,.024],.032,P.shadow,24);
  a.ring([x,y,.023],Z,.025,.031,.006,P.bright,24);
  a.ring([x,y,.024],Z,.021,.024,.003,P.amber,24);
  for(let i=0;i<3;i++){
    const t=PI/2+i*PI*2/3;
    const p=[x+.011*cos(t),y+.011*sin(t),.024];
    a.pin(p,add(p,Z,.006),.00345,P.pin,8);
  }
  for(const i of sides)for(const j of sides){
    a.pin([x+.035*i,y+.034*j,.023],[x+.035*i,y+.034*j,.0247],.0037,P.coal,6);
  }
  a.block([x,y+.032,.029],[.004,.009,.0017],P.lacquer);
  cradle(a,.338,.004,.038,.063,.019);
  a.case([.338,.004,.016],[.043,.068,.019],.006,P.slate);
  a.ring([.338,.004,.025],Z,.009,.016,.006,P.nickel,14);
  a.pin([.338,.004,.026],anchor25,.0095,P.rubber,12);
  for(const s of sides)a.pin([.338,.004+s*.024,.025],[.338,.004+s*.024,.026],.004,P.bright,8);
  // A chevron on the harness bracket indicates the physical seating axis.
  for(const s of sides){
    const v=s*.024;
    stripe(a,.295,.313,v-.002,v+.002,.0168,P.linen);
  }
}

export const fracture25=v=>-.046+.008*sin(v*178)+.005*cos(v*417)+.005*sin(v*47);
const width=v=>.021+.006*sin(v*231)+.003*cos(v*542);
function torn(a){
  // A darker recessed bed, the torn barrier and exposed cell walls. No
  // glow or heat is implied. They take the lamp like the surrounding skin.
  skin(a,left,right,-.073,.073,.0035,.0055,P.coal,P.rubber,40);
  skin(a,-.098,.009,-.071,.071,.005,.0068,P.weave,P.rubber,32);
  for(let j=-4;j<=4;j++)for(let k=-3;k<=3;k++){
    const u=-.046+.0133*k+(j%2)*.00665,v=j*.0114;
    const point=t=>curve25(u+.0075*cos(t),v+.0075*sin(t),.0087);
    for(let i=0;i<3;i++)a.pin(point(PI*i/3),point(PI*(i+1)/3),.00069,P.gold,4,.00069,false);
  }
  for(const s of sides){
    const edge=v=>fracture25(v)+s*width(v);
    const lip=v=>.017+.005*Math.max(0,cos(v*205+s));
    skin(a,s<0?left:edge,s<0?edge:right,-.073,.073,.0055,lip,P.carbon,P.weather,38);
    // A friable chipped bevel along the exposed edge, with narrow dark
    // delaminations interspersed with remnants of the backing.
    const n=38;
    for(let j=0;j<n;j++){
      const v=-.073+.146*j/n,w=-.073+.146*(j+1)/n;
      const side=(t,f)=>curve25(edge(t)+s*f,t,lip(t)+.0007);
      a.quad([side(v,0),side(w,0),side(w,.003+.003*abs(sin(j*32))),side(v,.002)],Z,
        [P.weather,P.rubber,P.steel,P.copper,P.coal][j%5]);
    }
  }
}
function continuous(a,repaired){
  skin(a,left,right,-.073,.073,.0035,.016,repaired?P.ceramic:P.carbon,P.coal,40);
  for(const s of sides){
    const v=s*.054;
    stripe(a,-.092,.007,v-.0011,v+.0011,.0169,P.steel);
    fastener(a,.067,v,.006,.016);
  }
  if(repaired){
    skin(a,-.058,-.035,-.073,.073,.015,.0177,P.nickel,P.steel);
    for(const s of sides){
      const v=.031*s;
      stripe(a,-.069,-.024,v-.0023,v+.0023,.0187,P.lacquer);
    }
    a.label([.025,0,.0187],X,Y,.012,'25',P.white);
  }
}

export function patch25(mat){
  const a=new Case25();
  backbone(a);receptacle(a);
  const support=a.mesh('R-25 · saddle',mat);
  const plates=[0,1,2].map(k=>{
    const face=new Case25();
    if(k===1)torn(face);else continuous(face,k===2);
    return face.mesh('R-25 · thermal panel',mat);
  });
  // Only the current skin is drawn, including immediately after restore.
  function update(open,repaired){
    const selected=open?1:repaired?2:0;
    for(let i=0;i<plates.length;i++)plates[i].visible=i===selected;
  }
  return {support,plates,update};
}
