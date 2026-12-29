// Corner stateroom, looking out along the Ring and across the band.
import {A,T,Mason24,tex24,floor24,palm24,ring24,star24,roll24,pitch24,X,Y,Z,mul,tau} from './riviera24-kit.js';
import {suite24 as S,elevator24 as E,pots24} from './riviera24-plan.js';
const {PI,sin,cos}=Math,H=S.ceiling;
const W=S.x1-S.x0,D=S.z1-S.z0;
function room(b){
  const {solid:g,metal:m,glass}=b;
  floor24(b,S.x0,S.z0,S.x1,S.z1);
  g.b((S.x0+S.x1)/2,H+.081,(S.z0+S.z1)/2,W+.18,.162,D+.05,A.ivory);
  g.b(S.x0-.096,H*.5,(S.z0+S.z1)*.5,.192,H,D,A.plaster);
  for(let j=0;j<2;j++){
    const u=j?E.right:S.x0,v=j?S.x1:E.left;
    g.b((u+v)*.5,H*.5,7.879,v-u,H,.17,A.plaster);
    g.b((u+v)*.5,.129,7.735,v-u,.246,.131,A.walnut);
    g.b((u+v)*.5,H-.174,7.72,v-u,.162,.167,A.wood);
  }
  for(const east of [false,true]){
    const u=east?S.x1:S.x0,v=S.z0,n=east?6:5;
    const w=east?0:W,d=east?D:0;
    for(const y of [.187,H-.186]){
      g.b(u+w*.5,y,v+d*.5,w+.134,.372,d+.131,A.limestone);
      m.b(u+w*.5,y,v+d*.5,w+.221,.052,d+.197,A.brass);
    }
    for(let i=0;i<=n;i++){
      const x=u+w*i/n,z=v+d*i/n;
      m.b(x,H*.5,z,.081,H,.083,A.bronze);
      if(i===n)continue;
      glass.face([[x,.312,z],[x+w/n,.312,z+d/n],[x+w/n,H-.314,z+d/n],[x,H-.314,z]],A.sky);
    }
    // Continuous view at eye height. Narrow transoms catch the light.
    m.b(u+w*.5,H-.713,v+d*.5,w+.071,.048,d+.074,A.brass);
  }
  for(const x of [S.x0+.331,S.x1-.382]){
    for(let k=-4;k<=4;k++){
      const u=x+.073*k;
      g.b(u,1.913,S.z0+.282+(k%2)*.056,.089,3.512,.182,k%2?A.linen:A.flax);
      m.b(u,1.576,S.z0+.283+(k%2)*.056,.091,.095,.197,A.brass);
    }
  }
  g.b(9.513,3.575,-1.17,.192,.318,17.099,A.shell);
  for(let j=0;j<5;j++){
    const x=-4.36+j*2.8;
    for(const z of [-6.72,4.91]){
      m.rod([x,H-.064,z],[x,H-.001,z],.144,A.bronze,0,14);
      b.bright.rod([x,H-.066,z],[x,H-.063,z],.109,A.ivory,0,12);
    }
  }
  for(let j=0;j<17;j++){
    const z=1.589+j*.226;
    g.b(1.228,1.684,z,.102,3.375,.092,j%4?A.wood:A.walnut);
  }
  g.b(1.228,.654,3.446,.216,1.306,3.917,A.wood);
  m.b(1.228,1.348,3.446,.254,.074,3.971,A.brass);
  g.b(1.228,3.367,3.446,.166,.142,3.927,A.walnut);
  for(let i=0;i<5;i++){
    const z=2.24+i*.93;
    g.b(-4.969,1.541,z,.938,3.078,.914,i%2?A.wood:A.oak);
    for(let j=-3;j<=3;j++)g.b(-4.492,2.19+j*.141,z,.033,.047,.798,A.walnut);
    m.b(-4.458,1.096,z-.297,.089,.288,.032,A.brass);
  }
  g.b(-4.96,3.126,4.094,1.073,.146,4.671,A.walnut);
}
function lamp(b,x,z,h,scale=1){
  const {metal:m,solid:g,bright}=b;
  m.rod([x,h,z],[x,h+.032,z],.154*scale,A.brass,0,14);
  g.rod([x,h+.033,z],[x,h+.359*scale,z],.076*scale,A.jade,0,13,.046*scale);
  g.ball([x,h+.168*scale,z],[.114*scale,.132*scale,.114*scale],A.jade,0,10);
  m.rod([x,h+.275*scale,z],[x,h+.806*scale,z],.019,A.brass);
  bright.rod([x,h+.406*scale,z],[x,h+.747*scale,z],.265*scale,A.linen,0,18,.166*scale);
  for(const [v,r] of [[.407,.265],[.745,.167]])ring24(m,x,h+v*scale,z,r*scale,.011,A.brass,false,18,4);
}
function bed(b){
  const {solid:g,metal:m}=b;
  const z=-5.104;
  g.pad([-3.554,.014,z],[3.711,.028,4.29],A.lagoon,0,.014);
  for(const s of [-1,1]){
    g.b(-3.554,.031,z+s*1.992,3.555,.008,.051,A.flax);
    g.b(-3.554,.031,z+s*1.882,3.555,.008,.012,A.flax);
  }
  g.b(-5.417,.931,z,.217,1.863,4.928,A.walnut);
  m.b(-5.296,1.802,z,.038,.063,4.917,A.brass);
  // Enamel compass plaque, centred over the quilted headboard.
  m.rod([-5.543,2.57,z],[-5.476,2.57,z],.54,A.brass,0,28);
  g.rod([-5.477,2.57,z],[-5.454,2.57,z],.501,A.navy,0,28);
  star24(m,-5.449,2.57,z,.394,A.polish,mul(Z,-1),Y);
  for(let i=0;i<12;i++){
    const a=i*tau/12;
    m.rod([-5.443,2.57+.411*cos(a),z+.411*sin(a)],[-5.443,2.57+.476*cos(a),z+.476*sin(a)],.009,A.shell,0,4,.009,false);
  }
  for(let i=-5;i<=5;i++)g.pad([-5.235,1.153,z+i*.412],[.122,1.053,.397],i%2?A.jade:A.teal,0,.051);
  g.pad([-4.049,.241,z],[2.469,.436,2.202],A.walnut,0,.058);
  m.b(-2.809,.347,z,.028,.042,2.13,A.brass);
  g.pad([-4.021,.496,z],[2.584,.292,2.345],A.ivory,0,.094);
  g.pad([-3.643,.657,z],[1.824,.175,2.425],A.white,0,.083);
  g.pad([-4.321,.734,z],[.343,.118,2.418],A.linen,0,.047);
  g.pad([-3.102,.755,z],[.567,.048,2.435],A.coral,0,.019);
  for(const x of [-3.336,-2.873])g.b(x,.782,z,.021,.009,2.418,A.lemon);
  for(const s of [-1,1]){
    const p=z+s*.539;
    g.pad([-4.825,.776,p],[.594,.239,.963],A.white,0,.09,roll24(-.17));
    g.pad([-4.569,.848,p],[.454,.153,.851],A.ivory,0,.071,roll24(-.127));
    g.pad([-4.322,.941,z+.934*s],[.194,.413,.4],A.aqua,0,.052,roll24(.117));
    const t=z+s*1.745;
    g.pad([-4.738,.344,t],[.902,.682,.797],A.wood,0,.028);
    g.b(-4.273,.394,t,.038,.219,.694,A.walnut);
    m.b(-4.245,.39,t,.033,.031,.233,A.brass);
    g.b(-4.738,.711,t,.941,.063,.831,A.limestone);
    lamp(b,-4.897,t,.746,.96);
  }
  // Clock face and braided telephone cord on opposite nightstands.
  const x=-4.404;
  g.pad([x,.835,-6.849],[.174,.165,.321],A.charcoal,0,.022);
  for(let i=0;i<4;i++)b.bright.b(x+.089,.838,-6.941+.059*i,.012,.059,.023,A.apricot);
  g.pad([x,.791,-3.357],[.181,.111,.364],A.ivory,0,.024);
  g.pad([x-.038,.868,-3.357],[.064,.061,.362],A.linen,0,.019);
  for(const s of [-1,1])g.ball([x-.044,.863,-3.358+s*.137],[.045,.034,.056],A.linen,0,9);
  for(let j=0;j<5;j++)ring24(g,x+.031,.798,-3.221+j*.022,.039,.007,A.flax,true,10,4);
  // A reading switch is reachable from the open side of the bed.
  g.b(-4.278,.61,-3.359,.038,.078,.118,A.ivory);
  m.b(-4.255,.61,-3.359,.032,.044,.043,A.brass);
}
function lounge(b){
  const {solid:g,metal:m}=b;
  const x=5.691;
  g.pad([x,.023,-3.509],[5.885,.047,4.981],A.ocean,0,.021);
  for(const s of [-1,1]){
    for(const t of [0,.091]){
      g.b(x,.049,-3.509+s*(2.268+t),5.523,.008,.038,A.flax);
      g.b(x+s*(2.653+t),.049,-3.509,.038,.008,4.651,A.flax);
    }
  }
  for(let j=-4;j<=4;j++)for(const s of [-1,1])star24(g,x+j*.559,.057,-3.502+s*1.851,.17,A.mist,X,mul(Z,-1));
  g.pad([x,.29,-1.428],[3.951,.369,1.174],A.lagoon);
  g.pad([x,.74,-.962],[3.911,.789,.288],A.jade);
  for(let i=-1;i<=1;i++){
    g.pad([x+i*1.101,.517,-1.495],[1.082,.199,.914],A.teal);
    g.pad([x+i*1.105,.861,-1.186],[1.091,.591,.283],A.teal,0,.084,pitch24(.157));
  }
  for(const s of [-1,1]){
    g.pad([x+s*1.827,.616,-1.426],[.274,.456,1.081],A.jade);
    g.pad([x+s*1.383,.853,-1.515],[.441,.461,.173],s>0?A.apricot:A.coral,0,.071,roll24(s*.217));
  }
  g.pad([5.85,.477,-3.773],[2.279,.125,1.053],A.shell);
  for(const s of [-1,1])g.b(5.85+.883*s,.251,-3.773,.127,.421,.909,A.walnut);
  g.b(5.43,.586,-3.776,.62,.102,.49,A.wood);
  g.b(5.491,.657,-3.793,.566,.055,.418,A.coral);
  g.b(5.491,.686,-3.793,.568,.013,.419,A.navy);
  star24(m,5.491,.699,-3.793,.125,A.polish,X,mul(Z,-1));
  g.rod([6.436,.545,-3.751],[6.436,.685,-3.751],.156,A.wood,0,15,.268);
  for(let k=0;k<7;k++){
    const a=k*tau/7;
    g.ball([6.436+.148*cos(a),.713,-3.751+.148*sin(a)],[.076,.072,.078],k%3?A.orange:A.lemon,0,8);
  }
  g.pad([7.775,.368,-5.36],[1.235,.599,1.219],A.wood,0,.112);
  g.pad([8.241,.825,-5.36],[.349,.821,1.221],A.coral,0,.119);
  g.pad([7.637,.688,-5.36],[.99,.198,1.164],A.coral);
  for(const s of [-1,1])g.pad([7.775,.776,-5.36+s*.53],[1.174,.381,.223],A.red);
  g.pad([-.414,.481,-8.551],[2.31,.129,.665],A.teal);
  for(const x of [-1.325,.497])g.b(x,.205,-8.551,.073,.426,.545,A.wood);
}
function writingDesk(b){
  const {solid:g,metal:m}=b;
  const x=8.997,z=4.914;
  g.pad([x,.821,z],[1.27,.118,3.276],A.wood,0,.039);
  for(const s of [-1,1])g.b(x,.397,z+s*1.414,1.093,.792,.126,A.walnut);
  g.pad([x-.077,.891,z],[.793,.019,1.054],A.jade,0,.009);
  g.b(8.878,.908,4.94,.33,.012,.49,A.ivory);
  for(let i=0;i<9;i++)g.b(8.786+i*.026,.917,4.916,.002,.003,.299,A.ocean);
  m.rod([8.747,.926,4.64],[8.993,.926,4.634],.011,A.brass);
  lamp(b,9.042,3.8,.878,.781);
  g.pad([7.568,.534,4.81],[.875,.152,.926],A.jade);
  g.pad([7.214,.884,4.81],[.147,.769,.928],A.lagoon);
  for(const a of [-1,1])for(const s of [-1,1])g.b(7.565+.345*a,.238,4.809+.385*s,.074,.476,.072,A.wood);
  // Binoculars waiting on the sill.
  for(const s of [-1,1]){
    m.rod([8.852,.968,5.884+.072*s],[9.156,.968,5.895+.079*s],.037,A.charcoal,0,11,.077);
    m.rod([9.157,.968,5.896+.079*s],[9.164,.968,5.896+.079*s],.056,A.teal,0,11);
  }
  m.b(8.963,.975,5.884,.075,.056,.161,A.bronze);
  // Valet cabinet and a brass-trimmed travelling case.
  g.pad([4.803,.414,7.238],[3.07,.813,.992],A.wood);
  g.b(4.804,.854,7.233,3.194,.094,1.097,A.shell);
  for(const c of [-1,1]){
    g.b(4.803+c*.743,.474,6.717,1.413,.627,.068,A.walnut);
    m.b(4.803+c*.743,.494,6.644,.291,.038,.089,A.brass);
  }
  g.pad([4.713,1.076,7.101],[1.18,.348,.656],A.red);
  for(const s of [-1,1])m.pad([4.714+s*.378,1.079,7.101],[.066,.361,.666],A.brass,0,.025);
  m.b(4.717,1.103,6.721,.351,.059,.083,A.bronze);
  // Framed sun and crescent over the console.
  g.b(4.81,2.271,7.714,2.844,1.634,.138,A.wood);
  g.b(4.81,2.271,7.638,2.716,1.506,.041,A.ivory);
  g.b(4.81,2.271,7.614,2.473,1.292,.019,A.navy);
  g.rod([4.583,2.23,7.602],[4.583,2.23,7.595],.527,A.apricot,0,32);
  g.rod([4.687,2.337,7.591],[4.687,2.337,7.584],.464,A.navy,0,32);
  star24(m,5.333,2.431,7.581,.274,A.polish,mul(X,-1),Y);
  g.b(-.134,1.271,7.648,.171,.187,.049,A.white);
  m.b(-.134,1.271,7.608,.077,.112,.033,A.brass);
}
export function suiteScene24(b){
  room(b);bed(b);lounge(b);writingDesk(b);
  pots24.suite.forEach(([x,z],i)=>palm24(b,x,z,i+10));
}

// Quiet light on the bedside panels and contact shade on the woven
// rugs. Keep the lamp switch local to this room and both eyes.
export function lampPools24(room){
  const n=96,data=new Uint8ClampedArray(n*n*4);
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const f=Math.max(0,1-((x+.5-n/2)/(n*.5))**2-((y+.5-n/2)/(n*.5))**2);
    const k=(y*n+x)*4;
    data[k]=data[k+1]=data[k+2]=255;data[k+3]=255*f*f;
  }
  const map=tex24(data,n,{wrap:false});
  const light=new Mason24([1,1]),shade=new Mason24([1,1]);
  const uv=[[0,0],[1,0],[1,1],[0,1]];
  const slab=(g,x,y,z,a,d,c)=>g.face([[x-a,y,z-d],[x-a,y,z+d],[x+a,y,z+d],[x+a,y,z-d]],c,0,Y,uv);
  for(const z of [-3.359,-6.849]){
    light.face([[-5.152,.619,z-.88],[-5.152,.619,z+.88],[-5.152,2.601,z+.88],[-5.152,2.601,z-.88]],A.apricot,0,X,uv);
    slab(light,-4.84,.749,z,.469,.376,A.lemon);
    slab(shade,-4.737,.036,z,.673,.683,A.shadow);
  }
  slab(light,9.049,.888,3.821,.577,.586,A.lemon);
  slab(shade,-4.024,.037,-5.104,2.336,1.882,A.shadow);
  slab(shade,5.692,.058,-1.428,3.054,1.264,A.shadow);
  slab(shade,5.85,.059,-3.773,1.944,.989,A.shadow);
  slab(shade,7.76,.057,-5.369,1.071,1.096,A.shadow);
  const mat=new T.MeshBasicMaterial({transparent:true,vertexColors:true,depthWrite:false,map});
  mat.opacity=.78;
  const warm=mat.clone();warm.blending=T.AdditiveBlending;
  room.add(shade.mesh('Riviera · wool rug contact',mat),light.mesh('Riviera · reading lamps',warm));
  return warm;
}
