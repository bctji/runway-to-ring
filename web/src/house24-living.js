// The family room, kitchen and breakfast table. The sofa faces the front
// bay and the stereo is on the inside of the west wall. MIT.
import {C,F,X,Y,Z,sides,add,roll24,yaw24,pitch24,stain} from './house24-mesh.js';
import {down24 as D} from './house24-plan.js';
import {lamp24,pot24,print24,curtains24,books24,mug24,table24} from './house24-props.js';
const {PI,cos,sin}=Math;

function sofa(a){
  const x=-5.946,z=-3.502;
  const base=0x64837b,top=0x74998b;
  for(const i of sides)for(const j of sides)a.b(x+i*1.172,D+.098,z+j*.366,.109,.196,.117,C.walnut,F.wood);
  a.pad([x,D+.246,z],[2.691,.277,.965],base);
  a.pad([x,D+.512,z-.373],[2.648,.715,.226],base);
  for(let j=-1;j<=1;j++){
    const u=x+.735*j;
    a.pad([u,D+.441,z+.105],[.731,.195,.69],stain(top,1+.021*j));
    a.pad([u,D+.732,z-.219],[.729,.491,.238],stain(base,1.081+.014*j),F.cloth,.073,pitch24(-.186));
  }
  for(const s of sides){
    const u=x+1.225*s;
    a.pad([u,D+.503,z],[.289,.399,.925],base,F.cloth,.113);
    a.rod([u,D+.674,z-.367],[u,D+.674,z+.342],.139,top,F.cloth,12);
    a.ball([u,D+.674,z+.345],[.135,.136,.113],top,F.cloth,10);
    const f=roll24(s*.29),cx=x+.819*s;
    a.pad([cx,D+.726,z-.002],[.45,.422,.179],s>0?0xb04e3c:0xe8cc9a,F.cloth,.068,f);
    for(let j=-1;j<=1;j++)a.box(add([cx,D+.73,z+.098],f[0],.077*j),
      [.022,.321,.013],s>0?C.sand:C.teal,F.cloth,f);
  }
  a.b(x-.397,D+.554,z+.123,.412,.026,.658,0xab704f,F.cloth);
  a.b(x-.397,D+.393,z+.457,.409,.339,.023,0xa65c42,F.cloth);
  for(let i=0;i<10;i++)a.b(x-.579+i*.04,D+.192,z+.46,.012,.063,.015,C.linen,F.cloth);
}
function armchair(a){
  const x=-7.612,z=-.478,b=0xad7045;
  a.pad([x,D+.285,z],[.975,.383,.934],b);
  a.pad([x+.088,D+.483,z],[.723,.164,.718],0xc68b59);
  a.pad([x-.337,D+.727,z],[.269,.721,.887],b,F.cloth,.111,roll24(.15));
  for(const i of sides){
    a.pad([x,D+.532,z+i*.411],[.95,.342,.179],b,F.cloth,.081);
    a.b(x+.013,D+.167,z+.313*i,.801,.164,.063,C.walnut,F.wood);
  }
}
function television(a){
  const x=-7.934,z=-2.349;
  a.b(x,D+.309,z,.732,.533,1.764,C.walnut,F.wood);
  a.b(x,D+.563,z,.757,.062,1.768,C.oak,F.wood);
  a.b(x+.365,D+.341,z,.019,.279,.876,0x1c1617);
  // Stacked VHS player and receiver with a tuner scale.
  for(const i of sides){
    a.b(x+.394,D+.343+i*.066,z,.045,.113,.764,i>0?C.black:0x666362,F.metal);
    a.b(x+.419,D+.341+i*.066,z,.009,.043,.317,0x101822);
    a.b(x+.426,D+.343+i*.066,z,.005,.008,.17,0x71b99b,F.screen);
    for(let k=0;k<4;k++)a.b(x+.427,D+.34+i*.066,z+.211+.037*k,.012,.019,.02,C.chrome,F.metal);
    a.rod([x+.408,D+.346+i*.066,z-.269],[x+.44,D+.346+i*.066,z-.269],.03,C.steel,F.metal);
  }
  for(const s of sides){
    const r=z+s*.676;
    a.b(x+.011,D+.347,r,.735,.403,.341,C.oak,F.wood);
    a.b(x+.387,D+.346,r,.023,.319,.26,C.sand,F.cloth);
    a.b(x+.047,D+.967,r,.337,.755,.251,C.black,F.cloth);
    for(const [h,w] of [[.809,.095],[1.093,.066],[1.241,.033]]){
      a.rod([x+.213,D+h,r],[x+.238,D+h,r],w,0x555051,F.metal,12);
      a.rod([x+.239,D+h,r],[x+.244,D+h,r],.79*w,0x202027,F.cloth,12);
    }
  }
  a.b(x,D+1.023,z,.645,.839,1.035,0x29282c);
  a.b(x+.324,D+1.049,z,.037,.696,.943,C.steel,F.metal);
  a.pad([x+.342,D+1.052,z],[.048,.622,.864],0x18242d,F.screen,.021);
  a.b(x+.342,D+.661,z-.376,.032,.011,.021,0xb13226,F.screen);
  for(let i=0;i<8;i++)a.b(x+.342,D+.659,z+.105+i*.032,.027,.019,.022,C.black);
  // Worn tape boxes just beside the receiver.
  for(let i=0;i<3;i++)a.b(x+.122,D+1.462+i*.029,z+.194,.164,.027,.246,
    [0x9b3e36,0x759777,0xd7b677][i],F.cloth,yaw24(.09*i));
}

function family(a){
  sofa(a);armchair(a);television(a);
  curtains24(a,-6,D,.899);
  const x=-5.946,z=-1.464;
  a.b(x,D+.005,-1.749,3.59,.01,3.364,0x993f37,F.rug);
  for(const s of sides){
    for(const [i,w,c] of [[1.704,.028,C.sand],[1.636,.018,C.navy],[1.526,.054,C.walnut]]){
      a.b(x+i*s,D+.011,-1.749,w,.003,3.184,c,F.cloth);
      a.b(x,D+.011,-1.749+(i-.107)*s,3.406,.003,w,c,F.cloth);
    }
    a.b(x,D+.012,-1.749+1.693*s,3.466,.004,.064,0xd5b57f,F.cloth);
  }
  table24(a,x,D+.01,z,1.541,.775,.427);
  a.b(x,D+.196,z,1.452,.04,.668,C.oak,F.wood);
  a.b(x+.415,D+.252,z-.119,.318,.069,.211,C.sage,F.cloth);
  const book=yaw24(-.196);
  a.b(x-.364,D+.456,z,.304,.032,.379,C.navy,F.cloth,book);
  a.b(x-.364,D+.474,z,.278,.006,.353,C.sky,F.plain,book);
  a.b(x-.364,D+.478,z,.227,.006,.054,C.trim,0,book);
  a.b(x-.364,D+.478,z,.042,.006,.258,C.cream,0,book);
  a.b(x+.222,D+.458,z+.141,.073,.037,.227,C.black);
  for(let i=0;i<6;i++)a.b(x+.224,D+.48,z+.053+i*.034,.045,.009,.014,i?C.steel:C.red);
  mug24(a,x+.477,D+.438,z-.127,C.teal);
  table24(a,-4.234,D,-3.871,.565,.563,.55);lamp24(a,-4.234,D+.55,-3.871);
  print24(a,[-5.946,D+1.842,-4.501],2.156,1.12,0);
  pot24(a,-4.188,D,.466,.208);
}

function dining(a){
  const x=-5.343,z=-7.015;
  table24(a,x,D,z,2.033,.972,.786);
  a.b(x,D+.789,z,.468,.012,1.022,0xa95339,F.cloth);
  for(const s of sides){
    for(const j of sides){
      const cx=x+.633*j,cz=z+.858*s;
      for(const i of sides)for(const k of sides)a.b(cx+.189*i,D+.22,cz+.179*k,.042,.437,.042,C.oak,F.wood);
      a.pad([cx,D+.478,cz],[.507,.086,.492],0x517771,F.cloth,.036);
      for(let k=-2;k<=2;k++)a.b(cx+.097*k,D+.724,cz+.216*s,.031,.518,.029,C.oak,F.wood);
      a.b(cx,D+.971,cz+.216*s,.481,.124,.058,C.oak,F.wood);
      a.b(cx,D+.791,z+.242*s,.479,.01,.368,0x837353,F.cloth);
      a.rod([cx,D+.797,z+.242*s],[cx,D+.814,z+.242*s],.147,C.cream,0,14);
      a.rod([cx,D+.815,z+.242*s],[cx,D+.817,z+.242*s],.116,0x8db6a9,0,14);
      a.b(cx+.181,D+.802,z+.252*s,.013,.008,.183,C.chrome,F.metal);
    }
  }
  a.rod([x,D+.796,z],[x,D+.897,z],.116,C.teal,0,14,.196);
  for(let i=0;i<6;i++)a.ball([x+.097*cos(i*PI/3),D+.915+.025*(i%2),z+.097*sin(i*PI/3)],
    [.068,.067,.069],i%3===0?C.red:i%3===1?C.gold:C.leaf,0,8);
  a.rod([x,3.168,z],[x,2.468,z],.021,C.brass,F.metal);
  a.rod([x,2.23,z],[x,2.533,z],.364,C.teal,F.shade,14,.083);
  a.rod([x,2.214,z],[x,2.243,z],.37,C.brass,F.metal,16);
  a.ball([x,2.229,z],[.199,.076,.199],C.warm,F.light);
}
function kitchen(a){
  const base=D,oak=0xaa6b40;
  // Leave a cavity below the bowls. A toe kick and front apron carry
  // the cabinet doors without sealing the interiors of the basins.
  a.b(-5.363,base+.058,-9.786,4.71,.116,.523,C.brown,F.wood);
  a.b(-5.363,base+.397,-9.746,4.731,.6,.652,C.walnut,F.wood);
  a.b(-5.363,base+.769,-9.45,4.731,.157,.069,C.walnut,F.wood);
  for(const x of [-7.708,-3.018])a.b(x,base+.769,-9.746,.04,.157,.651,oak,F.wood);
  // One continuous cutout, shared by the work surface and rolled steel
  // rim. The bridge between the two bowls has no exposed counter edge.
  const center=-3.962,bowl=-9.669,left=center-.594,right=center+.594;
  const top=(x0,x1,z0=-10.1015,z1=-9.3825)=>
    a.b((x0+x1)/2,base+.881,(z0+z1)/2,x1-x0,.076,z1-z0,0xe1d0b0,F.tile);
  top(-7.75,left);top(right,-2.97);
  top(left,right,-10.1015,bowl-.233);top(left,right,bowl+.233,-9.3825);
  for(const s of sides){
    a.b(center,base+.921,bowl+s*.221,1.202,.015,.032,C.chrome,F.metal);
    a.b(center+s*.581,base+.921,bowl,.036,.015,.413,C.chrome,F.metal);
    const x=center+.291*s;
    const profile=(y,w,d)=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>[x+w*i,base+y,bowl+d*j]);
    const rim=profile(.929,.273,.206),bottom=profile(.729,.213,.152);
    a.band(rim,bottom,C.steel,F.metal,true);
    a.face(bottom,0x5b6368,F.metal,Y);
    a.rod([x,base+.729,bowl],[x,base+.733,bowl],.049,C.chrome,F.metal,14);
    a.rod([x,base+.733,bowl],[x,base+.735,bowl],.035,C.black,F.metal,14);
  }
  a.b(center,base+.921,bowl,.039,.015,.413,C.chrome,F.metal);
  // Keep the faucet in front of the sill. Its old vertical pipe crossed
  // the wood trim and appeared to have a gap halfway up.
  const pipe=(u,v,r)=>a.rod([center,base+u[0],u[1]],[center,base+v[0],v[1]],r,C.chrome,F.metal,10);
  const path=[[.945,-9.924],[1.141,-9.924],[1.203,-9.896],
    [1.244,-9.846],[1.244,-9.744],[1.219,-9.698],[1.166,-9.689]];
  pipe([.917,-9.924],[.956,-9.924],.045);
  for(let j=1;j<path.length;j++)pipe(path[j-1],path[j],.018);
  pipe(path.at(-1),[1.14,-9.689],.024);
  for(const s of sides){
    const x=center+.142*s;
    a.rod([x,base+.917,-9.918],[x,base+.99,-9.918],.03,C.chrome,F.metal);
    a.b(x+.033*s,base+.993,-9.915,.106,.019,.027,C.chrome,F.metal);
    a.rod([x,base+1.002,-9.918],[x,base+1.006,-9.918],.011,s<0?C.red:C.blue);
  }
  for(let j=0;j<8;j++){
    const x=-7.411+.582*j;
    a.b(x,base+.449,-9.411,.564,.751,.047,oak,F.wood);
    a.b(x,base+.418,-9.381,.477,.513,.023,0xba8056,F.wood);
    a.b(x,base+.761,-9.372,.159,.026,.047,C.brass,F.metal);
  }
  // Two-door cabinet and spice rack between the windows.
  a.b(-5.394,base+1.941,-9.923,1.376,1.095,.337,C.walnut,F.wood);
  for(const i of sides){
    a.b(-5.394+i*.336,base+1.948,-9.749,.648,1.062,.044,oak,F.wood);
    a.b(-5.394+i*.336,base+1.948,-9.72,.541,.942,.022,C.maple,F.wood);
    a.b(-5.394+i*.053,base+1.572,-9.69,.034,.141,.039,C.brass,F.metal);
  }
  a.b(-5.394,base+1.369,-9.897,1.352,.059,.476,C.oak,F.wood);
  a.b(-5.394,base+1.337,-9.726,1.209,.021,.073,C.warm,F.light);
  for(let j=0;j<4;j++){
    const x=-5.841+j*.231,h=.181+.03*(j%3);
    a.rod([x,base+.92,-9.862],[x,base+.92+h,-9.862],.091,C.cream);
    a.rod([x,base+.92+h,-9.862],[x,base+.957+h,-9.862],.096,j%2?C.sage:C.clay);
  }
  // Side range, drip pans, oven door and a red kettle.
  a.b(-7.996,base+.046,-7.964,.532,.092,3.859,C.brown,F.wood);
  a.b(-7.973,base+.438,-7.964,.639,.838,3.918,oak,F.wood);
  a.b(-7.961,base+.876,-7.964,.693,.084,3.898,C.linen,F.tile);
  for(const z of [-8.967,-8.435,-7.903,-6.313]){
    a.b(-7.647,base+.456,z,.035,.749,.507,0x935736,F.wood);
    a.b(-7.622,base+.427,z,.018,.521,.423,0xb47a4e,F.wood);
    a.b(-7.593,base+.765,z,.047,.025,.149,C.brass,F.metal);
  }
  a.b(-7.931,base+.497,-7.114,.693,.86,1.013,C.cream);
  a.b(-7.573,base+.414,-7.114,.039,.48,.816,C.black);
  a.b(-7.544,base+.733,-7.114,.051,.048,.899,C.steel,F.metal);
  for(let j=0;j<5;j++)a.rod([-7.59,base+.853,-7.452+.169*j],[-7.521,base+.853,-7.452+.169*j],.032,C.black,0,8);
  for(const i of sides)for(const j of sides){
    const x=-7.932+i*.158,z=-7.114+j*.21;
    a.rod([x,base+.93,z],[x,base+.943,z],.131,C.black,F.metal,12);
    a.rod([x,base+.942,z],[x,base+.946,z],.086,C.steel,F.metal,12);
  }
  a.ball([-7.774,base+1.044,-6.904],[.119,.127,.124],C.red,F.metal,10);
  a.rod([-7.773,base+1.159,-6.904],[-7.773,base+1.211,-6.904],.035,C.black);
  a.rod([-7.759,base+1.046,-6.841],[-7.671,base+1.125,-6.719],.043,C.red,F.metal,8,.025);
  a.b(-8.067,base+1.935,-7.114,.471,1.155,1.344,oak,F.wood);
  a.b(-7.983,base+1.434,-7.114,.651,.183,1.367,C.cream);
  a.b(-7.718,base+1.336,-7.114,.148,.021,.951,C.warm,F.light);
  // The family refrigerator and held notes in a shared room, not decals
  // floating in front of the eye.
  a.pad([-7.83,base+1.008,-5.419],[.911,1.998,1.047],0xe8debf,F.plain,.041);
  for(const s of sides){
    a.b(-7.371,base+1.027,-5.419+.251*s,.046,1.916,.495,C.cream);
    a.b(-7.312,base+1.215,-5.419+.051*s,.044,.732,.043,C.steel,F.metal);
    a.b(-7.338,base+1.52,-5.419+s*.292,.011,.294,.229,s>0?C.paper:C.aqua);
    for(let i=0;i<4;i++)a.b(-7.328,base+1.564-.031*i,-5.419+.29*s,.005,.006,.152,C.navy);
    a.rod([-7.343,base+1.647,-5.419+.271*s],[-7.315,base+1.647,-5.419+.271*s],.027,s>0?C.red:C.gold);
  }
  pot24(a,-3.189,base+.918,-9.78,.098);
  dining(a);
}
function entry(a){
  // Wall console, a cordless phone, the key bowl and the porch planter.
  table24(a,1.609,D,-1.037,.537,1.009,.795);
  a.b(1.632,D+.846,-1.23,.184,.104,.212,C.cream);
  a.b(1.664,D+1.009,-1.228,.073,.297,.094,C.sand);
  a.rod([1.669,D+1.154,-1.241],[1.669,D+1.286,-1.241],.011,C.black);
  a.rod([1.566,D+.797,-.81],[1.566,D+.877,-.81],.067,C.teal,0,12,.132);
  print24(a,[1.947,D+1.719,-1.029],.886,.676,-PI/2,true);
  table24(a,-.031,D,-5.876,.419,1.694,.829);
  lamp24(a,-.027,D+.83,-6.367,.79);
  books24(a,-.056,D+.831,-5.551,7,-PI/2);
  pot24(a,-2.943,D,.596,.186);
}
export function downstairs24(a){
  family(a);kitchen(a);entry(a);
}
