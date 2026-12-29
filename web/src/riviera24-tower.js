// The cabin rides behind the glazed tower. Its guide rails and rear
// horizon remain visible during every trip, including after restoration.
import {A,part24,finish24,floor24,palm24,star24,ring24,Y,X,Z,mul,tau} from './riviera24-kit.js';
import {levels24,elevator24 as E,roof24 as R,lobby24 as L,pots24,rideRiviera24} from './riviera24-plan.js';
const number=['abcdef','bc','abdeg','abcdg','bcfg','acdfg','acdefg','abc','abcdefg','abcdfg'];
function digits(g,n,x,y,z,size,c,sign=1){
  for(let j=0;j<2;j++){
    const d=j===0?Math.floor(n/10):n%10;
    const u=x+sign*(j-.5)*size*.893;
    for(const s of number[d]){
      const flat='adg'.includes(s);
      const offset='bc'.includes(s)?.286:'ef'.includes(s)?-.286:0;
      const v=s==='a'?.5:s==='d'?-.5:'fb'.includes(s)?.25:'ec'.includes(s)?-.25:0;
      g.b(u+offset*size*sign,y+v*size,z,(flat?.641:.082)*size,(flat?.081:.43)*size,.007,c);
    }
  }
}
function portico(b,k){
  const {solid:g,metal:m,bright:l}=b;
  for(const s of [-1,1]){
    g.b(E.x+s*1.439,1.453,E.front,.821,2.91,.193,A.walnut);
    m.b(E.x+s*1.096,1.341,7.683,.118,2.68,.152,A.brass);
    g.b(E.x+s*1.604,1.45,7.673,.187,2.9,.086,A.wood);
    m.b(E.x+s*1.374,1.274,7.687,.173,.423,.049,A.bronze);
    l.b(E.x+s*1.374,1.31,7.652,.093,.059,.026,A.apricot);
  }
  g.b(E.x,2.81,E.front,2.473,.364,.191,A.walnut);
  m.b(E.x,2.65,7.675,2.37,.095,.101,A.brass);
  g.b(E.x,2.851,7.689,.582,.253,.051,A.ink);
  digits(l,Math.round(levels24[k]/3.6),E.x,2.846,7.65,.149,A.polish,-1);
  g.b(E.x,2.987,7.744,3.821,.148,.538,A.shell);
  if(k==='roof'){
    for(const s of [-1,1]){
      m.b(E.x+s*1.754,1.546,9.329,.096,3.117,3.082,A.bronze);
      g.b(E.x+s*1.82,1.501,9.33,.068,3,3.088,A.teal);
    }
    g.b(E.x,3.11,9.361,3.91,.188,3.501,A.limestone);
    g.b(E.x,3.208,9.361,3.933,.045,3.525,A.teal);
    g.b(E.x,2.856,10.79,3.481,.502,.212,A.bronze);
  }else{
    const h=k==='suite'?3.85:5.27;
    g.b(E.x,3.054+(h-3.054)/2,7.682,3.871,h-3.054,.197,A.plaster);
  }
}
export function landing24(b,key){portico(b,key)}
export function tower24(b){
  const {solid:g,metal:m}=b;
  const W=L.x1-L.x0,D=L.z1-L.z0,x=(L.x0+L.x1)*.5,z=(L.z0+L.z1)*.5;
  const bay=(y0,y1,count)=>{
    const h=(y1-y0)/count;
    g.b(x,(y0+y1)*.5,z,W,y1-y0,D,A.ocean);
    for(let i=0;i<count;i++){
      const y=y0+i*h;
      // Let the reveal project toward the avenue. The rear face must
      // stay flush with the lift shaft for the full height of the ride.
      g.b(x,y+.241,z-.214,W+.42,.472,D+.428,A.shell);
      m.b(x,y+.54,z-.225,W+.44,.071,D+.45,A.brass);
      g.b(x,y+.811,z-.05,W+.098,.21,D+.1,A.navy);
      g.b(x,y+h-.29,z-.05,W+.098,.199,D+.1,A.mist);
    }
    for(const a of [-1,1]){
      for(let i=0;i<=8;i++){
        const u=L.x0+W*i/8;
        if(a>0&&u>E.left&&u<E.right)continue;
        m.b(u,(y0+y1)/2,z+a*D*.5,.146,y1-y0,.19,A.bronze);
      }
      for(let i=0;i<=7;i++)m.b(x+a*W*.5,(y0+y1)/2,L.z0+D*i/7,.192,y1-y0,.157,A.bronze);
    }
  };
  bay(5.31,57.547,13);bay(61.538,69.896,2);
  g.b(x,57.468,z-.288,W+.568,.231,D+.576,A.limestone);
  g.b(-8.541,59.563,z,5.841,3.999,D,A.ocean);
  // The roof is wider than its supporting tower. The slab stops below
  // the submerged floor and leaves a continuous vertical shaft opening.
  for(const [x0,z0,x1,z1] of [
    [R.x0,R.z0,R.x1,E.front],[R.x0,E.front,E.left,R.z1],
    [E.right,E.front,R.x1,R.z1],[E.left,E.back,E.right,R.z1]
  ]){
    g.b((x0+x1)*.5,69.884,(z0+z1)*.5,x1-x0,.237,z1-z0,A.shell);
  }
  for(const s of [-1,1]){
    g.b(s*15.761,70.911,-.86,.131,2.07,26.848,A.ocean);
    g.b(0,70.911,-.86+s*13.343,31.581,2.069,.174,A.ocean);
    for(const y of [69.94,70.374,71.62]){
      g.b(s*15.796,y,-.86,.189,.161,26.936,A.limestone);
      g.b(0,y,-.86+s*13.381,31.667,.161,.186,A.limestone);
    }
    for(const z of [7.992,10.79]){
      g.b(E.x+s*1.788,37.54,z,.164,75.08,.197,A.bronze);
      m.b(E.x+s*1.794,37.54,z+.114,.191,75.08,.047,A.brass);
    }
  }
  for(let i=1;i<20;i++){
    const y=3.6*i;
    for(const s of [-1,1])g.b(E.x+1.794*s,y,9.289,.157,.129,3.011,A.bronze);
    m.b(E.x,y,10.862,3.787,.078,.131,A.bronze);
  }
  g.b(x,5.281,z-.052,W+.264,.097,D+.104,A.plaster);
  // Ground promenade and shuttle approach. These are local scenery.
  g.b(-5,-.206,-4,82,.317,91,A.green);
  g.b(.555,-.117,-5.778,34,.191,35,A.stone);
  g.b(-4,-.079,-24.961,72,.106,7.926,A.ocean);
  g.b(-4,-.011,-25.124,72,.012,.164,A.saffron);
  for(const s of [-1,1]){
    g.b(-4,-.011,-24.961+s*3.43,72,.012,.211,A.shell);
    g.b(s*13.34,.284,-.963,1.408,.568,31.982,A.limestone);
    for(let k=0;k<10;k++)g.b(s*13.34,.599,-15.124+k*3.118,1.12,.219,2.89,A.palm);
    for(const k of [-1,1])g.b(s*14.32,1.28,-.98+k*14.79,.112,2.56,.11,A.bronze);
  }
  // The avenue uses the same rooted trees as the Ring and the court.
}
export function lobbyScene24(b){
  const {solid:g,metal:m,glass}=b;
  floor24(b,-11.45,-10.03,9.89,7.806,46);
  floor24(b,-9.76,-20.998,7.86,-10.03,46);
  const W=L.x1-L.x0,D=L.z1-L.z0;
  for(const s of [-1,1]){
    const x=s<0?L.x0:L.x1;
    g.b(x,2.661,-1.04,.223,5.324,D,A.plaster);
    const a=s<0?L.x0:.519,d=s<0?-3.225:L.x1;
    for(const y of [.357,4.89])g.b((a+d)*.5,y,-9.96,d-a,.72,.18,A.limestone);
    for(let i=0;i<=4;i++)m.b(a+(d-a)*i/4,2.661,-9.96,.14,5.299,.17,A.bronze);
    glass.face([[a,.61,-9.96],[d,.61,-9.96],[d,4.79,-9.96],[a,4.79,-9.96]],A.sky);
    const u=s<0?L.x0:E.right,v=s<0?E.left:L.x1;
    g.b((u+v)*.5,2.661,7.866,v-u,5.324,.146,A.shell);
  }
  g.b(-1.364,4.211,-9.96,4.11,2.153,.181,A.lagoon);
  g.b(-.83,3.327,-12.518,W*.877,.261,5.428,A.shell);
  for(const x of [-7.985,6.03])g.b(x,1.631,-13.533,.508,3.27,.508,A.limestone);
  m.b(-.83,3.291,-15.239,18.602,.087,.081,A.brass);
  star24(m,-1.4,3.672,-10.063,.38,A.polish,mul(X,-1),Y);
  for(const s of [-1,1])g.b(E.x+s*1.127,.011,-5.36,.044,.012,26.179,A.brass);
  g.pad([-7.932,.629,-.416],[4.988,1.238,1.537],A.wood);
  g.b(-7.932,1.278,-.416,5.184,.142,1.709,A.shell);
  for(let i=0;i<17;i++)m.b(-10.167+i*.279,.688,-1.197,.031,1.092,.047,A.brass);
  m.rod([-7.344,1.341,-.927],[-7.344,1.379,-.927],.101,A.brass,0,13);
  m.ball([-7.344,1.403,-.927],[.093,.062,.093],A.polish,0,12);
  g.pad([-8.231,.897,6.837],[4.768,1.792,.982],A.walnut);
  for(let i=0;i<9;i++)for(let j=0;j<4;j++){
    g.b(-10.289+i*.513,.291+j*.391,6.328,.472,.363,.051,A.wood);
    m.b(-10.289+i*.513,.28+j*.391,6.293,.133,.053,.038,A.brass);
  }
  g.pad([6.667,.297,-1.909],[3.913,.584,1.106],A.jade);
  g.pad([6.667,.817,-1.483],[3.906,.877,.286],A.teal);
  for(let i=-1;i<=1;i++)g.pad([6.667+1.148*i,.583,-1.974],[1.132,.143,.874],A.teal);
  g.b(6.665,.507,-4.117,2.184,.118,1.215,A.walnut);
  for(const s of [-1,1])g.b(6.665+.729*s,.247,-4.117,.073,.494,.984,A.wood);
  g.b(3.545,.235,3.841,1.51,.117,.977,A.red);
  for(const a of [-1,1]){
    m.rod([3.545+.668*a,.244,3.842],[3.545+.668*a,1.71,3.842],.046,A.brass);
    m.rod([3.545+.668*a,1.71,3.842],[3.545,2.06,3.842],.046,A.brass);
    for(const d of [-1,1])g.ball([3.545+.645*a,.119,3.842+d*.335],[.106,.107,.043],A.charcoal,0,8);
  }
  g.pad([3.451,.503,3.833],[1.099,.421,.736],A.wood);
  g.pad([3.553,.851,3.844],[.849,.29,.656],A.ocean);
  // Open shuttle stop with a boarding stripe, shelter and route map.
  g.b(-.852,3.224,-18.391,10.12,.146,3.559,A.teal);
  for(const x of [-4.783,3.928])m.b(x,1.672,-18.369,.164,3.215,.164,A.bronze);
  g.pad([2.56,.468,-18.341],[3.513,.136,1.032],A.wood);
  for(const s of [-1,1])g.b(2.56+1.2*s,.212,-18.34,.083,.432,.89,A.bronze);
  g.b(-4.783,1.551,-18.29,.164,1.688,1.525,A.navy);
  for(let j=0;j<3;j++){
    const y=1.181+j*.37;
    m.b(-4.683,y,-18.29,.066,.048,1.29,j===0?A.apricot:j===1?A.aqua:A.coral);
    for(let k=0;k<4;k++)m.rod([-4.661,y,-18.777+.306*k],[-4.628,y,-18.777+.306*k],.061,A.ivory,0,9);
  }
  g.b(-.96,.006,-20.147,8.027,.011,.159,A.saffron);
  for(const s of [-1,1])m.rod([E.x,.017,-20.01],[E.x+.476*s,.017,-19.582],.031,A.shell);
  pots24.lobby.forEach(([x,z],i)=>palm24(b,x,z,i+20));
}
function cabin24(b){
  const {solid:g,metal:m,glass,bright:l}=b;
  g.b(E.x,-.076,9.316,3.48,.154,3.017,A.wood);
  g.b(E.x,.004,9.358,3.168,.012,2.654,A.lagoon);
  ring24(m,E.x,.019,9.386,.818,.018,A.brass,false,32,5);
  star24(m,E.x,.026,9.386,.681,A.polish,X,mul(Z,-1));
  g.b(E.x,2.76,9.355,3.496,.187,3.047,A.walnut);
  l.b(E.x,2.658,9.359,2.881,.029,2.317,A.linen);
  for(const s of [-1,1]){
    const x=E.x+s*1.674;
    for(const z of [8.049,10.711])g.b(x,1.336,z,.124,2.674,.167,A.bronze);
    for(const y of [.151,2.506])g.b(x,y,9.372,.125,.299,2.866,A.wood);
    m.rod([x-.103*s,.986,8.271],[x-.103*s,.986,10.606],.033,A.brass);
    glass.face([[x,.238,8.1],[x,.238,10.697],[x,2.489,10.697],[x,2.489,8.1]],A.sky);
    g.b(E.x+s*1.357,1.336,8.036,.674,2.673,.114,A.wood);
    m.b(E.x+s*1.092,1.333,8.109,.132,2.667,.043,A.brass);
  }
  glass.face([[E.x-1.677,.227,10.716],[E.x+1.677,.227,10.716],[E.x+1.677,2.472,10.716],[E.x-1.677,2.472,10.716]],A.sky);
  m.rod([E.x-1.624,.998,10.59],[E.x+1.624,.998,10.59],.034,A.brass);
  for(const y of [.134,2.511])g.b(E.x,y,10.715,3.428,.266,.112,A.wood);
  m.b(-.066,1.416,8.115,.274,1.174,.059,A.bronze);
  for(const [j,n] of [20,16,0].entries()){
    m.rod([-.067,1.734-.312*j,8.139],[-.067,1.734-.312*j,8.154],.112,A.navy,0,17);
    digits(l,n,-.066,1.734-.312*j,8.161,.094,A.polish);
  }
  m.b(-2.753,1.471,8.121,.071,1.292,.042,A.bronze);
}
export function lift24(group,mats){
  const b=part24('panoramic lift');cabin24(b);
  const cabin=finish24(b,mats),leaves=[];
  for(const s of [-1,1])for(let k=0;k<2;k++){
    const door=part24('sliding leaf');
    door.solid.b(0,1.32,0,.534,2.64,.043,k===0?A.jade:A.lagoon);
    for(const a of [-1,1])door.solid.b(a*.222,1.329,0,.012,2.598,.051,A.brass);
    door.solid.b(0,1.347,0,.521,.018,.058,A.brass);
    const mesh=finish24(door,mats);cabin.add(mesh);
    leaves.push({s,k,mesh});
  }
  const indicator=part24('lift indicator');
  indicator.bright.b(-2.751,0,8.153,.119,.079,.021,A.polish);
  const dot=finish24(indicator,mats);cabin.add(dot);
  group.add(cabin);
  return h=>{
    const {y,gate}=rideRiviera24(h);cabin.position.y=y;
    dot.position.y=.83+1.277*y/levels24.roof;
    for(const {s,k,mesh} of leaves){
      mesh.position.set(E.x+s*(.259+.52*k+gate*(1.044-k*.52)),0,7.901+k*.058);
    }
  };
}
