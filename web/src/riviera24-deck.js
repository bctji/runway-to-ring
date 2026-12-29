// Sun terrace. The basin is an opening with a sloping mosaic floor,
// spill lip and tile-lined cheeks. All heights are relative to the roof.
import {A,floor24,glassRail24,palm24,ring24,star24,pitch24,roll24,
  X,Y,Z,mul,tau,stain} from './riviera24-kit.js';
import {pool24 as P,roof24 as R,pots24,cots24,umbrellas24,elevator24 as E} from './riviera24-plan.js';
const {sin,cos,PI}=Math;
function deck(b){
  const {solid:g,metal:m}=b;
  floor24(b,R.x0,R.z0,R.x1,P.far);
  floor24(b,R.x0,P.far,P.left,P.lip);
  floor24(b,P.right,P.far,R.x1,P.lip);
  floor24(b,R.x0,P.lip,R.x1,E.front);
  floor24(b,R.x0,E.front,E.left,E.back);
  floor24(b,E.right,E.front,R.x1,E.back);
  floor24(b,R.x0,E.back,R.x1,R.z1);
  const W=P.right-P.left,D=P.lip-P.far,x=(P.left+P.right)*.5,z=(P.lip+P.far)*.5;
  for(const side of [-1,1]){
    const a=side<0?P.left:P.right;
    g.b(a+side*.065,-.968,z,.13,1.928,D,A.lagoon);
    g.b(a+side*.124,.009,z,.251,.021,D,A.limestone);
    g.b(a+side*.216,.021,z,.033,.009,D,A.lagoon);
    // Handrail follows the ramp without fencing off the swim route.
    const at=a-side*.111;
    m.rod([at,.728,-1.452],[at,-.409,-4.37],.029,A.chrome);
    m.rod([at,-.014,-1.452],[at,.73,-1.452],.029,A.chrome);
    m.rod([at,-1.194,-4.37],[at,-.406,-4.37],.029,A.chrome);
    g.b(side*15.79,-.137,-.861,.126,.321,26.991,A.shell);
    g.b(side*15.705,.009,-.861,.023,.014,26.816,A.brass);
    glassRail24(b,side*15.766,R.z0,side*15.766,R.z1,1.075,7,side===1);
  }
  g.b(x,-.968,P.far-.058,W,1.928,.116,A.lagoon);
  g.b(x,.009,P.far-.124,W+.498,.022,.248,A.limestone);
  // Glazed mosaic just at the waterline, pale bullnose coping above it.
  // Keep the submerged cheeks free of straight, high-contrast stripes.
  const glaze=[0x35949e,0x236b7d,0x377e89,0x5ea4a8,0x3f8c92,A.teal,0x438895];
  for(const side of [-1,0,1]){
    const w=side?D:W,n=Math.round(w/.126),edge=side===-1?P.left:P.right;
    const p=(d,h,r)=>side?[edge-r*side,h,P.far+d]:[P.left+d,h,P.far+r];
    const out=side?[-side,0,0]:Z;
    for(let k=0;k<n;k++){
      const u=k*w/n+.002,v=(k+1)*w/n-.002;
      for(let j=0;j<2;j++){
        const y=-.027-.108*j;
        g.face([p(u,y,.006),p(v,y,.006),p(v,y-.103,.006),p(u,y-.103,.006)],
          glaze[(k*3+j*2+Math.floor(k/3))%glaze.length],0,out);
      }
      if(k%5===0){
        const t=Math.min(w,(k+5)*w/n)-.002;
        const c=k%3?A.shell:A.linen;
        g.face([p(u,-.031,.008),p(t,-.031,.008),p(t,.012,.018),p(u,.012,.018)],c,0,out);
        g.face([p(u,.012,.018),p(t,.012,.018),p(t,.026,-.211),p(u,.026,-.211)],c,0,Y);
      }
    }
  }
  g.b(x,.006,P.lip+.108,W+.5,.019,.215,A.ivory);
  g.b(x,.018,P.lip+.191,W+.514,.009,.032,A.teal);
  for(let j=0;j<62;j++){
    g.b(P.left+.16+j*.323,.011,P.lip+.409,.253,.018,.123,j%4===0?A.pool:A.limestone);
  }
  for(const end of [R.z0,R.z1]){
    g.b(0,-.119,end,31.714,.303,.11,A.limestone);
    glassRail24(b,R.x0,end,R.x1,end,1.08,8,end===R.z0);
  }
  // A bronze ribbon marks the path back to the lift.
  for(const s of [-1,1])g.b(E.x+.869*s,.006,4.894,.031,.011,5.628,A.brass);
  star24(m,E.x,.013,2.123,.726,A.brass,X,mul(Z,-1));
  ring24(m,E.x,.012,2.123,.814,.016,A.polish,false,36,4);
}
function parasol(b,x,z,color){
  const {solid:g,metal:m}=b;
  g.rod([x,.031,z],[x,.115,z],.344,A.limestone,0,14,.294);
  if(x>0){
    // Move the canopy *towards* the afternoon sun. The mast is still
    // at the table. The underside, arm and shade all move together.
    const mount=[x,2.421,z];
    g.rod([x,.118,z],mount,.057,A.wood,0,10,.052);
    x-=1.88;z+=2.97;
    const high=[x,3.413,z],elbow=[x+.624,3.432,z-.957];
    m.rod(mount,elbow,.047,A.brass,0,8,.044);
    m.rod(elbow,high,.044,A.brass,0,8,.044);
    m.rod(high,[x,2.118,z],.044,A.bronze,0,8,.037);
    m.rod([mount[0],2.106,mount[2]],[x+1.527,2.763,z-2.418],.027,A.bronze);
    g.ball(mount,[.079,.079,.079],A.bronze,0,8);
  }else g.rod([x,.118,z],[x,3.096,z],.043,A.wood,0,9,.037);
  m.rod([x,2.966,z],[x,3.148,z],.082,A.brass,0,10,.054);
  const n=12;
  const at=(i,r,h)=>[x+r*cos(i*tau/n),h,z+r*sin(i*tau/n)];
  for(let i=0;i<n;i++){
    const c=i%2?color:A.ivory;
    for(const [u,v,h,k] of [[.021,1.052,3.067,2.845],[1.052,2.328,2.845,2.301]]){
      const q=[at(i,u,h),at(i+1,u,h),at(i+1,v,k),at(i,v,k)];
      g.face(q,c,0,Y);g.face(q,stain(c,.813),0,mul(Y,-1));
    }
    for(let j=0;j<4;j++){
      const edge=(j,h)=>{
        const a=at(i,2.328,h),d=at(i+1,2.328,h);
        return a.map((v,k)=>v+(d[k]-v)*j*.25);
      };
      const q=[edge(j,2.301),edge(j+1,2.301),edge(j+1,2.209-.101*sin((j+1)*PI/4)),edge(j,2.209-.101*sin(j*PI/4))];
      g.face(q,c);g.face(q.slice().reverse(),c);
      m.rod(q[2],q[3],.0085,A.shell,0,4,.0085,false);
    }
    m.rod(at(i,.027,3.0),at(i,1.052,2.815),.012,A.bronze,0,4,.011,false);
    m.rod(at(i,1.052,2.815),at(i,2.319,2.28),.011,A.bronze,0,4,.008,false);
    m.rod([x,2.215,z],at(i,1.16,2.726),.011,A.bronze,0,4,.011,false);
  }
  m.rod([x,2.124,z],[x,2.26,z],.073,A.brass,0,10,.083);
}
function drink(b,x,y,z){
  const {solid:g,metal:m,glass}=b;
  g.rod([x,y,z],[x,y+.011,z],.089,A.wood,0,16,.087);
  g.rod([x,y+.019,z],[x,y+.182,z],.045,A.orange,0,13,.061);
  g.rod([x,y+.182,z],[x,y+.194,z],.061,A.lemon,0,13,.061);
  glass.rod([x,y+.014,z],[x,y+.228,z],.052,0xf9ffff,0,15,.071,false);
  ring24(m,x,y+.229,z,.07,.003,A.white,false,17,4);
  for(const s of [-1,1])g.pad([x+.025*s,y+.197,z-.012*s],[.035,.036,.032],A.foam,0,.006);
  g.rod([x-.032,y+.184,z],[x-.077,y+.346,z],.005,A.red,0,6);
  g.rod([x-.077,y+.346,z],[x-.121,y+.376,z],.005,A.red,0,6);
  const u=x+.053,v=y+.226;
  g.rod([u,v,z-.041],[u,v,z-.033],.043,A.lemon,0,14);
  g.rod([u,v,z-.033],[u,v,z-.03],.036,A.apricot,0,14);
  for(let j=0;j<7;j++)g.rod([u,v,z-.028],[u+.033*cos(tau*j/7),v+.033*sin(tau*j/7),z-.028],.0015,A.ivory,0,4);
}
function table(b,x,z){
  const g=b.solid;
  g.rod([x,.509,z],[x,.576,z],.416,A.oak,0,22);
  g.rod([x,.574,z],[x,.588,z],.378,A.ivory,0,22);
  ring24(b.metal,x,.569,z,.408,.014,A.brass,false,24,4);
  drink(b,x+.184,.588,z-.178);
  g.pad([x-.148,.607,z+.145],[.212,.034,.206],A.shell,0,.009);
  g.b(x-.149,.627,z+.145,.213,.008,.206,A.ocean);
  star24(g,x-.143,.633,z+.147,.069,A.yellow,X,mul(Z,-1));
  for(const s of [-1,1]){
    g.b(x+.271*s,.274,z,.041,.483,.044,A.wood);
    g.b(x,.274,z+.271*s,.044,.483,.041,A.wood);
  }
}
function cot(b,x,z,index){
  const {solid:g,metal:m}=b;
  const accent=index%2?A.teal:A.coral;
  for(const s of [-1,1]){
    g.b(x+s*.447,.313,z,.079,.093,2.161,A.wood);
    for(const t of [-1,1])g.b(x+s*.415,.163,z+t*.783,.079,.311,.081,A.wood);
    m.b(x+s*.448,.319,z-1.077,.076,.067,.015,A.brass);
    g.rod([x+s*.427,.318,z+.898],[x+s*.427,.808,z+.805],.018,A.oak,0,5);
  }
  for(let i=0;i<11;i++)g.b(x,.329,z-.997+i*.195,.892,.054,.171,A.oak);
  g.pad([x,.425,z-.381],[.874,.151,1.359],A.linen,0,.048);
  const back=pitch24(-.691);
  g.pad([x,.683,z+.644],[.874,.155,.932],A.ivory,0,.058,back);
  g.pad([x,.983,z+.785],[.639,.161,.234],accent,0,.052,back);
  for(const s of [-1,1])g.b(x+s*.208,1.046,z+.728,.032,.009,.193,A.ivory,0,back);
  // A striped bath sheet folds over the foot rail.
  const top=z-.737;
  g.pad([x,.519,top],[.696,.034,.587],accent,0,.014);
  for(let j=-2;j<=2;j++)g.b(x,.538,top+j*.117,.688,.006,.037,A.ivory);
  g.b(x,.414,z-1.043,.694,.221,.032,accent);
  for(let j=-7;j<=7;j++)g.b(x+.043*j,.282,z-1.047,.016,.055,.017,A.ivory);
  if(index===1){
    // Straw hat and coral ribbon.
    g.rod([x,.506,z-.108],[x,.531,z-.108],.229,A.flax,0,19,.221);
    g.rod([x,.521,z-.108],[x,.621,z-.108],.139,A.flax,0,18,.107);
    g.rod([x,.542,z-.108],[x,.572,z-.108],.135,A.coral,0,18,.129);
  }
}
function racks(b){
  const {solid:g,metal:m}=b;
  for(const s of [-1,1]){
    m.rod([-6.211+s*.977,0,9.922],[-6.211+s*.977,1.493,9.922],.032,A.brass);
    m.b(-6.211+s*.977,.071,9.922,.178,.143,.538,A.brass);
  }
  m.rod([-7.215,1.442,9.923],[-5.201,1.442,9.923],.032,A.brass);
  for(let j=0;j<3;j++){
    const x=-6.789+j*.568;
    g.pad([x,.954,9.923],[.544,1.066,.134],j===1?A.aqua:A.ivory,0,.043);
    for(const y of [.527,.574])g.b(x,y,9.85,.541,.017,.014,j===1?A.lagoon:A.teal);
  }
  g.pad([4.455,.51,10.146],[1.986,1.009,1.017],A.wood,0,.023);
  g.b(4.455,1.04,10.146,2.133,.095,1.128,A.shell);
  for(let i=0;i<5;i++)for(let j=0;j<3;j++){
    const x=3.753+i*.352,y=1.21+.231*j;
    g.rod([x,y,9.849],[x,y,10.439],.122,j===2?A.foam:A.white,0,10);
    g.rod([x,y,9.84],[x,y,9.849],.073,A.flax,0,10);
  }
  // Slatted pavilion and open-air shower.
  for(const x of [-14.34,-7.31])for(const z of [5.924,10.899]){
    g.b(x,1.431,z,.224,2.862,.224,A.wood);
    m.b(x,.181,z,.238,.36,.239,A.bronze);
  }
  for(const x of [-14.34,-7.31])g.b(x,2.861,8.417,.232,.176,5.52,A.wood);
  for(let j=0;j<14;j++)g.b(-10.826,3.031,5.741+.395*j,7.749,.179,.232,A.oak);
  g.pad([-10.68,.327,9.937],[4.083,.592,1.053],A.teal);
  g.pad([-10.68,.773,10.279],[4.079,.596,.372],A.teal);
  for(const s of [-1,1])g.pad([-10.68+s*1.468,.817,9.918],[.418,.429,.172],A.ivory,0,.05,roll24(.13*s));
  g.pad([-10.68,.455,7.871],[2.266,.111,1.229],A.shell);
  for(const s of [-1,1])g.b(-10.68+s*.848,.21,7.871,.127,.42,.969,A.oak);
  drink(b,-10.91,.511,7.618);
  for(let j=0;j<12;j++)g.b(-13.986,1.125,4.021+j*.171,.078,2.251,.144,j%3?A.wood:A.oak);
  m.rod([-13.861,.12,4.997],[-13.861,2.377,4.997],.027,A.chrome);
  m.rod([-13.861,2.377,4.997],[-13.252,2.377,4.997],.027,A.chrome);
  m.rod([-13.252,2.333,4.997],[-13.252,2.387,4.997],.143,A.chrome,0,16);
  m.rod([-13.865,1.189,4.999],[-13.738,1.189,4.999],.063,A.chrome,0,10);
  g.b(-6.907,.791,-11.847,.112,1.582,.121,A.wood);
  ring24(g,-6.907,1.135,-11.734,.392,.089,A.coral,true,30,7);
  for(const side of [-1,1]){
    g.pad([-6.907+side*.39,1.135,-11.731],[.184,.153,.192],A.white,0,.038);
    g.pad([-6.907,1.135+side*.39,-11.731],[.153,.184,.192],A.white,0,.038);
  }
}
function poolBag24(b){
  // Leave the thongs under a lounger and a canvas bag on the adjacent
  // chair. These stay inside the furniture and never block the ramp.
  const {solid:g,metal:m}=b;
  for(const s of [-1,1]){
    const x=-8.26+s*.089,z=-6.2;
    g.pad([x,.037,z],[.127,.052,.29],A.teal,0,.021);
    for(const t of [-1,1])g.rod([x,.093,z-.083],[x+t*.052,.057,z+.015],.011,A.lemon,0,5);
  }
  const x=-11.452,z=-6.821;
  g.pad([x,.705,z],[.412,.38,.234],A.flax,0,.052);
  for(let k=0;k<3;k++)g.b(x,.595+.048*k,z,.411,.023,.239,A.teal);
  for(const s of [-1,1]){
    for(let k=0;k<10;k++){
      const a=k*PI/10,t=(k+1)*PI/10,v=z+s*.079;
      g.rod([x+.116*cos(a),.864+.141*sin(a),v],[x+.116*cos(t),.864+.141*sin(t),v],.014,A.bronze,0,5,.014,false);
    }
  }
  g.b(x,.898,z,.341,.023,.135,A.navy);
  g.rod([x+.079,.876,z],[x+.097,.988,z],.047,A.ivory,0,9,.051);
  g.rod([x+.097,.983,z],[x+.097,1.007,z],.034,A.yellow,0,10);
  star24(m,x,.78,z+.124,.047,A.polish);
}
export function terrace24(b){
  deck(b);
  for(const [x,z,c] of umbrellas24){parasol(b,x,z,c);table(b,x,z)}
  for(const [i,[x,z]] of cots24.entries())cot(b,x,z,i);
  poolBag24(b);racks(b);pots24.roof.forEach(([x,z],i)=>palm24(b,x,z,i));
}
