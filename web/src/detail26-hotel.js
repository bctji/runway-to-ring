// Riviera · brasswork, woven fabric and the glazed perimeter of the pool.
// All coordinates belong to the fitted floor, or the moving lift. MIT.
import {A} from './riviera24-kit.js';
import {pool24 as P,elevator24 as E,cots24,levels24,poolGrade24} from './riviera24-plan.js';
import {X,Y,Z,add,mix,mul,tau,sides} from './detail26-mesh.js';
import {pitch24,roll24,yaw24} from './house24-mesh.js';
const {sin,cos,PI}=Math;
const downZ=mul(Z,-1),downY=mul(Y,-1);
function rose(g,p,u,v,r,c){
  // Fluted eight-point inlay used on luggage, thresholds and ledgers.
  const tip=i=>add(add(p,u,r*cos(i*PI/8)),v,r*sin(i*PI/8));
  for(let i=0;i<16;i++){
    const point=j=>mix(p,tip(j),j%2?.207:j%4?.684:1);
    g.face([p,point(i),point(i+1)],i%2?c:A.brass);
  }
}
function portico(g){
  // The illuminated floor numerals and lanterns stay uncovered.
  for(const s of sides){
    const u=E.x+s*1.374;
    g.rim([u,1.171,7.651],X,downY,.051,.008,A.polish,14);
    g.rod([u,1.171,7.663],[u,1.171,7.648],.044,A.brass,0,12);
    for(const j of [-1,1]){
      g.rod([u,1.277+.179*j,7.663],[u,1.277+.179*j,7.656],.008,A.polish,0,6);
      g.b(E.x+s*1.607+.053*j,1.427,7.625,.012,2.744,.013,A.brass);
    }
    for(let j=0;j<3;j++){
      const h=2.703+.047*j;
      g.b(E.x+s*(.7-j*.052),h,7.679,.78-.104*j,.013,.055,j===1?A.brass:A.polish);
    }
    g.b(E.x+1.298*s,.107,7.65,.351,.183,.097,A.bronze);
    g.b(E.x+1.298*s,.197,7.651,.347,.016,.105,A.brass);
    g.b(E.x+1.096*s,.308,7.601,.139,.018,.017,A.polish);
  }
  // Fixed tracks lie on the landing, never under the moving cabin.
  for(const z of [7.68,7.742])g.b(E.x,.006,z,2.067,.01,.022,A.brass);
  for(let i=0;i<22;i++)g.b(E.x-.99+i*.094,.005,7.711,.003,.006,.035,A.bronze);
}
function cabin(g){
  // Knurled trim follows the buttons, and the floor-position ruler
  // aligns with the existing dot's 0.83 to 2.107 m travel.
  for(let i=0;i<=20;i++){
    const y=.83+1.277*i/20,main=i===0||i===16||i===20;
    g.b(-2.685,y,8.102,main?.071:.036,main?.012:.006,.017,main?A.polish:A.brass);
  }
  for(let i=0;i<3;i++){
    const y=1.734-.312*i;
    g.rim([-.067,y,8.156],X,Y,.104,.008,A.polish,22);
    g.rim([-.067,y,8.155],X,Y,.094,.003,A.brass,22);
  }
  for(const s of sides){
    for(const t of sides){
      const x=-.066+s*.104,y=1.416+t*.551;
      g.rod([x,y,8.144],[x,y,8.148],.009,A.brass,0,8);
      g.b(x,y,8.149,.01,.002,.002,A.shadow,0,roll24(.61));
    }
    for(const z of [8.272,10.56]){
      const u=E.x+1.574*s;
      g.rod([u,.986,z],[E.x+1.677*s,.986,z],.023,A.brass);
      g.rod([E.x+s*1.64,.986,z],[E.x+s*1.673,.986,z],.046,A.bronze);
      g.rod([u,.986,z-.012],[u,.986,z+.012],.037,A.polish);
    }
    const u=E.x+s*1.578;
    g.rod([u,.998,10.558],[u,.998,10.713],.019,A.brass);
    g.rod([u,.998,10.689],[u,.998,10.713],.041,A.bronze);
    g.b(E.x+s*1.612,.285,9.36,.012,.019,2.619,A.brass);
    g.b(E.x+s*1.612,2.367,9.36,.012,.019,2.611,A.brass);
    for(const r of [.0,.042]){
      g.b(E.x+s*(1.515-r),.014,9.358,.013,.004,2.507-2*r,A.brass);
      g.b(E.x,.014,9.358+s*(1.251-r),3.034-2*r,.004,.013,A.brass);
    }
  }
  for(let i=0;i<32;i++){
    const a=tau*i/32,p=[E.x+.752*cos(a),.014,9.386+.752*sin(a)];
    g.b(...p,i%4?.031:.077,.006,.012,i%4?A.brass:A.polish,0,yaw24(-a));
  }
  for(const s of sides){
    g.b(E.x,2.639,9.355+s*1.155,2.897,.019,.021,A.brass);
    g.b(E.x+s*1.431,2.639,9.355,.021,.019,2.296,A.brass);
  }
}
function entrance(g){
  // Sunburst on the canopy edge, above the clear headroom. The small
  // pendant fins follow the two limestone columns, clear of glass.
  const x=-.83;
  for(let j=0;j<=16;j++){
    const a=PI*j/16;
    const pt=r=>[x+r*cos(a),3.241+r*sin(a),-15.247];
    g.rod(pt(.047),pt(.197),.009,A.brass,0,5,.014);
  }
  for(const s of sides){
    for(let j=0;j<3;j++){
      const d=3.806-j*.397;
      g.b(x+s*(.231+.5*d),3.347+j*.037,-15.232,d,.013,.023,j%2?A.brass:A.teal);
    }
    const u=s<0?-7.985:6.03;
    for(let i=-3;i<=3;i++){
      g.b(u+i*.063,1.592,-13.795,.018,2.513,.019,i%3?A.shell:A.brass);
      g.b(u-s*.26,1.592,-13.53+i*.062,.014,2.513,.024,A.shell);
    }
    for(const y of [.264,2.896]){
      g.b(u,y,-13.533,.547,.039,.549,A.brass);
      g.b(u,y+.039,-13.533,.581,.039,.58,A.shell);
    }
  }
  // A brass and teal compass set between the two existing floor strips.
  const p=[E.x,.005,-11.504];
  g.rim(p,X,downZ,.849,.029,A.teal,48);
  g.rim(p,X,downZ,.786,.012,A.brass,48);
  rose(g,p,X,downZ,.649,A.polish);
  for(let j=0;j<24;j++){
    const a=tau*j/24;
    g.b(p[0]+.716*cos(a),p[1],p[2]+.716*sin(a),j%3?.052:.098,.004,.015,A.teal,0,yaw24(-a));
  }
}
function register(g){
  // The service bell's plunger and a half-open register with laid paper,
  // binding, bookmark and one brass pen at reception.
  g.rod([-7.344,1.46,-.927],[-7.344,1.491,-.927],.009,A.bronze);
  g.rod([-7.344,1.49,-.927],[-7.344,1.498,-.927],.022,A.polish,0,12);
  g.rim([-7.344,1.402,-.927],X,downZ,.093,.007,A.brass,16);
  const x=-8.135,z=-.826;
  g.pad([x,1.359,z],[.705,.019,.471],A.lagoon,0,.007);
  g.b(x,1.375,z,.022,.032,.459,A.bronze);
  for(const s of sides){
    const frame=roll24(-s*.053);
    g.pad([x+.168*s,1.383,z],[.318,.023,.427],A.ivory,0,.007,frame);
    const at=(a,d)=>add(add([x+.168*s,1.395,z],frame[0],a),Z,d);
    for(let j=0;j<12;j++)
      g.box(at(0,-.167+.027*j),[.268,.0017,.002],A.stone,0,frame);
    g.box(at(s*.075,-.03),[.002,.0019,.314],A.coral,0,frame);
    g.box(at(0,.166),[.159,.002,.012],A.navy,0,frame);
  }
  g.b(x-.012,1.407,z-.119,.013,.003,.229,A.coral);
  g.rod([x+.384,1.36,z-.133],[x+.462,1.36,z+.027],.011,A.navy);
  g.rod([x+.462,1.36,z+.027],[x+.471,1.36,z+.045],.011,A.brass,0,7,.0015);
  g.rod([x+.38,1.36,z-.139],[x+.404,1.36,z-.091],.012,A.brass);
  for(let i=0;i<16;i++){
    const u=-10.027+.279*i;
    g.b(u,1.208,-1.19,.094,.025,.023,A.walnut);
    if(i%4===0)rose(g,[u,1.069,-1.192],mul(X,-1),Y,.086,A.polish);
  }
}
function travel(g){
  for(const [x,y,z,w,h,d] of [[3.451,.503,3.833,1.099,.421,.736],[3.553,.851,3.844,.849,.29,.656]]){
    for(const s of sides){
      const u=x+s*w*.316;
      g.b(u,y,z,.044,h+.012,d+.011,A.bronze);
      g.b(u,y+.018,z-d*.5-.008,.057,.065,.021,A.brass);
      g.b(u,y+.019,z-d*.5-.018,.031,.036,.008,A.walnut);
      g.b(u,y+.041,z-d*.5-.022,.009,.043,.009,A.polish);
      g.b(x+.094*s,y,z-d*.5-.022,.036,.035,.048,A.brass);
    }
    g.b(x,y,z-d*.5-.051,.201,.029,.027,A.walnut);
    g.b(x+.128,y+.031,z-d*.5-.016,.074,.124,.013,A.ivory,0,roll24(-.363));
    rose(g,[x+.128,y+.031,z-d*.5-.024],mul(X,-1),Y,.028,A.teal);
  }
  for(const s of sides)for(const d of sides){
    const p=[3.545+.645*s,.119,3.842+.335*d];
    g.rod(add(p,Z,.034*d),add(p,Z,.051*d),.052,A.brass,0,9);
    g.rod(add(p,Z,.049*d),add(p,Z,.059*d),.017,A.bronze,0,6);
  }
}
function linens(g){
  // Quilted panels and a cutwork runner. The switch stays clear at
  // the right nightstand. Wind, weather and the lift cannot move it.
  const z=-5.104;
  for(let j=-5;j<=5;j++){
    const v=z+j*.412;
    for(const s of sides){
      g.rod([-5.179,1.153+s*.21,v],[-5.162,1.153+s*.21,v],.017,A.brass);
      g.b(-5.171,1.16,v+.145*s,.008,.889,.007,A.lagoon);
    }
  }
  for(const x of [-3.291,-2.917]){
    g.b(x,.78,z,.009,.003,2.408,A.linen);
  }
  for(let i=-4;i<=4;i++){
    const q=[-3.102,.782,z+i*.249];
    rose(g,q,X,downZ,.087,A.ivory);
  }
  for(const s of sides){
    const v=z+1.745*s;
    for(let j=0;j<18;j++){
      const a=tau*j/18,pt=(r,y)=>[-4.897+r*cos(a),y,v+r*sin(a)];
      g.rod(pt(.254,1.137),pt(.161,1.46),.0038,A.flax,0,4,.0038,false);
    }
    g.rod([-4.897,1.507,v],[-4.897,1.547,v],.013,A.polish);
  }
}
function writing(g){
  // Knurled eyecups and focusing wheel on the actual binoculars.
  for(const s of sides){
    const z=5.884+.072*s;
    g.rod([8.824,.968,z],[8.858,.968,z],.041,A.charcoal,0,12);
    g.rod([8.818,.968,z],[8.825,.968,z],.03,A.teal,0,12);
    g.rim([8.817,.968,z],Z,Y,.024,.004,A.chrome,14);
    g.rod([9.101,.968,5.89+.079*s],[9.126,.968,5.89+.079*s],.074,A.bronze,0,12);
  }
  g.rod([8.942,.998,5.884],[8.981,.998,5.884],.029,A.brass,0,12);
  for(let i=0;i<4;i++)g.rod([8.943+i*.01,.998,5.884],[8.946+i*.01,.998,5.884],.032,A.walnut,0,12);
  g.rod([8.728,.926,4.64],[8.747,.926,4.64],.002,A.bronze,0,6,.01);
  g.rod([8.934,.926,4.635],[8.986,.926,4.634],.012,A.navy);
  g.b(8.756,.916,4.947,.004,.003,.417,A.coral);
  for(const s of sides){
    const x=4.714+.378*s;
    g.b(x,1.086,6.757,.091,.103,.034,A.bronze);
    g.b(x,1.084,6.735,.064,.079,.016,A.brass);
    g.rod([x,1.079,6.729],[x,1.079,6.723],.013,A.shadow);
  }
}
function rail(g){
  for(const s of sides){
    const x=(s<0?P.left:P.right)-.111*s;
    // Match the surveyed grade, including the inset shoe on the ramp.
    for(const z of [-1.452,-4.37]){
      const y=poolGrade24(z)-levels24.roof;
      g.rod([x,y-.017,z],[x,y+.021,z],.083,A.chrome,0,14,.069);
      for(let j=0;j<3;j++){
        const u=x+.054*sin(tau*j/3),v=z+.054*cos(tau*j/3);
        g.rod([u,y+.019,v],[u,y+.026,v],.008,A.bronze,0,6);
      }
      const tip=z===-1.452?.728:-.409;
      g.ball([x,tip,z],[.031,.031,.031],A.chrome);
    }
    const a=[x,.728,-1.452],b=[x,-.409,-4.37];
    for(const t of [.061,.111,.752,.819]){
      g.rod(mix(a,b,t),mix(a,b,t+.028),.031,A.lagoon,0,10);
      for(let j=0;j<4;j++)g.rod(mix(a,b,t+.008*j),mix(a,b,t+.008*j+.003),.033,A.teal,0,9);
    }
  }
}
function lip(g){
  // Flutes are individually pitched to the 62 actual coping insets.
  // No rails, steps or alternate water plane are placed across the lip.
  const z=P.lip+.409;
  for(let j=0;j<62;j++){
    const x=P.left+.16+j*.323;
    for(let k=-3;k<=3;k++){
      const u=x+.031*k,c=j%4===0?A.lagoon:0x928269;
      g.strip([u-.004,.022,z-.047],[u-.004,.022,z+.047],[u+.004,.022,z+.047],[u+.004,.022,z-.047],c);
    }
  }
}
function rescue(g){
  // A grab rope in four hanging bights on the existing life ring.
  const x=-6.907,y=1.135,z=-11.657;
  const p=(a,r)=>[x+r*cos(a),y+r*sin(a),z];
  for(let j=0;j<4;j++){
    const rope=[];
    for(let k=0;k<=7;k++){
      const t=k/7,a=(j+t)*PI*.5;
      const q=p(a,.437+.065*sin(t*PI));q[1]-=.044*sin(t*PI);
      rope.push(q);
    }
    g.line(rope,.008,A.flax);
    for(const k of [.051,.949]){
      const a=(j+k)*PI*.5;
      g.rod(p(a,.433),p(a,.464),.013,A.ivory,0,5);
    }
  }
  g.b(x,1.596,-11.843,.143,.039,.152,A.brass);
  g.rim([x,1.134,-11.646],X,Y,.341,.006,A.apricot,36);
}
function linen(g,i){
  const [x,z]=cots24[i],accent=i%2?A.lagoon:A.red;
  for(const s of sides){
    const u=x+s*.422;
    g.b(u,.429,z-.381,.009,.007,1.312,A.flax);
    g.b(x+.322*s,.543,z-.737,.007,.002,.559,accent);
    g.b(x+.322*s,.416,z-1.061,.007,.215,.003,A.ivory);
    for(const d of [-.78,.78]){
      g.rod([u+s*.063,.317,z+d],[u+s*.071,.317,z+d],.022,A.brass,0,8);
      g.rod([u+s*.069,.317,z+d],[u+s*.075,.317,z+d],.011,A.bronze,0,6);
    }
    const frame=pitch24(-.691);
    g.box(add([x+s*.39,.683,z+.644],frame[1],.079),[.01,.005,.803],A.flax,0,frame);
  }
  if(i===1)for(let j=0;j<4;j++)g.rim([x,.533,z-.108],X,downZ,.151+j*.02,.004,A.oak,20);
}
function shower(g){
  // Radial jet plate and a removable circular grate below the shower.
  for(const [r,n] of [[.066,10],[.103,15]])for(let j=0;j<n;j++){
    const x=-13.252+r*cos(j*tau/n),z=4.997+r*sin(j*tau/n);
    g.rod([x,2.333,z],[x,2.329,z],.008,A.bronze,0,6);
  }
  g.rod([-13.252,0,4.997],[-13.252,.006,4.997],.151,A.chrome,0,20);
  g.rim([-13.252,.008,4.997],X,downZ,.126,.012,A.bronze,20);
  for(let i=-5;i<=5;i++){
    const d=.019*i;
    g.b(-13.252+d,.007,4.997,.007,.002,2*Math.sqrt(.108**2-d**2),A.shadow);
  }
  for(let i=0;i<3;i++){
    const x=-6.789+i*.568;
    for(let j=-8;j<=8;j++)g.b(x+j*.03,.402,9.882,.009,.065,.008,i===1?A.aqua:A.ivory);
  }
}
export function hotel26(group,batch){
  const anchor=k=>group.getObjectByName('Riviera · '+k);
  for(const k of Object.keys(levels24)){
    const room=anchor(k),source=k==='suite'?anchor('suite / metal').material:null;
    const put=(name,width,draw,metal=false)=>batch(room,name,width,metal?'metal':'matte',draw,source);
    put('Lift threshold · '+k,.009,portico,true);
    if(k==='lobby'){
      put('Arrival · fan and compass',.014,entrance,true);
      put('Reception · bell and register',.009,register);
      put('Cart · luggage hardware',.011,travel,true);
    }
    if(k==='suite'){
      put('Suite · embroidery and lamps',.008,linens);
      put('Suite · travel accessories',.008,writing,true);
    }
    if(k==='roof'){
      put('Pool · rail shoes and grips',.012,rail,true);
      put('Pool · fluted drainage',.008,lip);
      put('Pool · grab rope',.009,rescue);
      put('Pavilion · shower and towels',.009,shower);
      for(const i of [0,2])put('Terrace · stitching '+i,.007,g=>{linen(g,i);linen(g,i+1)});
    }
  }
  batch(anchor('panoramic lift'),'Cabin · instruments and rail fittings',.008,'metal',cabin);
}
