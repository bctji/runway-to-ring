// Brookhaven · detailed home hardware and a hand-drawn set of wings. MIT.
import {C,F,roll24,yaw24} from './house24-mesh.js';
import {X,Y,Z,sides,mul,add,mix,tau} from './detail26-mesh.js';
import {down24 as D,up24 as U,stair24 as S,portals24,posts24} from './house24-plan.js';
import {desktop24} from './house24-computer.js';
const {sin,cos,PI}=Math;
const back=mul(Z,-1),left=mul(X,-1);
function wings(g,x,y,z,s,col,f=0){
  g.rim([x,y,z],X,back,s*.169,.047*s,col,16,f);
  for(const sign of sides)for(let i=0;i<3;i++){
    const p=(u,v)=>[x+s*sign*u,y,z+s*(v+.087*i)];
    const r=.76-i*.129;
    g.strip(p(.175,-.132),p(r,-.132),p(r-.071,-.072),p(.194,-.072),col,Y,f);
  }
  g.face([[x,y,z-.119*s],[x+s*.064,y,z+.063*s],[x-s*.064,y,z+.063*s]],col,f,Y);
}
function frontDoor(g){
  const {w,h}=portals24.front;
  // The leaf pivots about the hinge, so the escutcheons and receiving
  // plate move through the full arc with it. Nothing spans the opening.
  for(const s of sides){
    const u=w-.124;
    g.rim([u,1.041,s*.048],X,mul(Y,s),.035,.005,C.bronze);
    g.rim([.558,1.563,s*.051],X,mul(Y,s),.013,.003,0xfad985);
    for(const y of [1.008,1.175]){
      g.rod([u,y,.046*s],[u,y,.05*s],.0048,C.brown);
      g.b(u,y,.05*s,.007,.0014,.0015,C.brass,0,roll24(-.84));
    }
  }
  g.rod([.555,1.566,.048],[.555,1.566,.051],.002,C.chrome);
  for(const y of [.219,1.091,h-.245]){
    g.b(.036,y+.067,-.035,.059,.12,.005,C.brass);
    for(const j of [0,.044,.088,.132])
      g.rod([.008,y+j,-.034],[.008,y+j+.008,-.034],.0134,C.brown,0,8);
    for(const j of [.03,.103])g.rod([.043,y+j,-.038],[.043,y+j,-.041],.005,C.bronze);
  }
  // Rebated moulding catches the sun along all eight panel rails.
  for(const s of sides)for(const x of [.277,w-.277])for(const y of [.541,h-.524]){
    for(const k of sides){
      g.b(x+.193*k,y,s*.049,.012,.78,.017,0x223331);
      g.b(x,y+.386*k,s*.049,.391,.012,.016,0x243734);
    }
  }
  g.b(.558,1.383,.038,.065,.142,.008,0x87602f);
  g.rod([.558,1.411,.041],[.558,1.411,.061],.022,C.brass,0,12,.017);
  g.rod([.558,1.324,.041],[.558,1.324,.06],.014,C.brass,0,8);
  const loop=Array.from({length:15},(_,i)=>[.558+.039*sin(i*tau/14),1.37+.047*cos(i*tau/14),.065]);
  g.line(loop,.006,0xe5b957,0,6);
  g.b(w*.5,.079,.036,.96,.078,.004,0xb68748);
  for(let i=0;i<5;i++)for(const y of [.051,.107])
    g.rod([.098+i*.231,y,.038],[.098+i*.231,y,.041],.0044,C.bronze,0,5);
}

function porch(g){
  for(const [x,z] of posts24.slice(0,4)){
    for(const y of [1.226,2.71]){
      g.b(x,y,z,.239,.033,.239,0xdac8ac);
      g.b(x,y+.022,z,.211,.014,.211,C.trim);
    }
    for(const s of sides){
      g.b(x+.077*s,1.978,z+.096,.015,1.433,.009,0xe5d9c6);
      g.b(x+.096*s,1.978,z+.076,.008,1.433,.016,0xe3d2b6);
    }
  }
  // Roll over the step noses without changing their rise.
  for(const [y,z] of [[.324,1.956],[.216,2.27],[.108,2.589]]){
    g.b(-.54,y-.009,z+.015,2.584,.013,.023,C.linen);
    g.b(-.54,y-.035,z+.017,2.589,.009,.011,0x90785d);
  }
  // Bands hold the four original downpipes against their masonry.
  for(const [x,h,z] of [[-8.488,6.28,1.308],[-3.517,6.28,1.312],[8.456,3.424,2.216],[1.821,3.36,2.211]]){
    for(let y=.423;y<h-.16;y+=1.347){
      g.rod([x,y,z],[x,y+.029,z],.055,0xd2c1a4,0,10);
      g.b(x,y+.014,z-.052,.122,.026,.038,C.steel);
    }
    g.rod([x,.119,z+.249],[x,.109,z+.265],.059,0x7c7366,0,9);
    g.rod([x,.111,z+.262],[x,.107,z+.269],.046,0x383534,0,9);
  }
  for(const [x,y,z] of [[-1.707,2.108,0],[.618,2.108,0],[2.037,2.263,2.148],[8.243,2.263,2.148]]){
    for(const j of [-.148,-.022])g.b(x,y+j,z+.248,.146,.009,.146,C.bronze);
    g.rod([x,y-.211,z+.248],[x,y-.244,z+.248],.022,C.brass,0,8,.006);
    g.b(x,y-.174,z+.248,.152,.012,.152,C.brass);
  }
}
function mat(g){
  const x=-.54,z=.432;
  for(const s of sides){
    g.b(x+s*.388,.346,z,.014,.002,.438,C.brown);
    g.b(x,.346,z+s*.212,.767,.002,.014,C.brown);
  }
  for(let i=0;i<44;i++){
    const t=i/43;
    g.b(x-.421+.842*t,.3462,z,.003,.0017,.493,i%3?0xac7844:0x97693b);
  }
  wings(g,x,.348,z,.43,0x503427);
}

function entry(g){
  // Cordless handset keys, earpiece, and two worn keys in the hall bowl.
  for(let i=-1;i<=1;i++){
    g.b(1.625,D+1.107+.009*i,-1.227,.004,.004,.04,C.brown);
    for(let j=0;j<4;j++)g.b(1.626,D+.94+.021*j,-1.227+.019*i,.006,.012,.013,C.steel);
  }
  g.b(1.625,D+1.052,-1.226,.006,.033,.066,0x789884);
  g.rim([1.572,D+.88,-.812],X,back,.046,.007,C.chrome,16,F.metal);
  for(const s of sides){
    const o=[1.57+s*.041,D+.885,-.813],frame=yaw24(s*.491);
    g.rim(o,X,back,.013,.006,C.brass,10,F.metal);
    g.box(add(o,frame[2],.036),[.014,.005,.052],C.brass,F.metal,frame);
    for(let i=0;i<3;i++)g.box(add(add(o,frame[2],.043+.008*i),frame[0],.008),
      [.011,.005,.005],C.brass,F.metal,frame);
  }
}
function runner(g){
  const x=(S.left+S.right)/2;
  for(let i=0;i<S.count;i++){
    const z=S.start-S.run*(i+.5),y=D+S.rise*(i+1);
    for(const s of sides){
      const u=x+s*.394;
      g.b(u,y+.005,z+.01,.021,.002,S.run+.006,0xd1a963,F.cloth);
      g.b(u,y-.11,z+S.run*.5+.013,.021,.131,.004,0xc29652,F.cloth);
      if(!g.compact)g.b(u-.027*s,y+.005,z+.01,.008,.002,S.run+.004,0x472e27,F.cloth);
    }
    const r=[x-.491,y-.161,z+S.run*.5+.02];
    g.rod(r,add(r,X,.982),.006,C.brass,F.metal,6);
    for(const s of sides)g.b(x+.474*s,y-.16,z+S.run*.5+.015,.024,.031,.03,C.brass,F.metal);
  }
}
function breakfast(g){
  // A strainer in each of the real bowls and a lid band on the kettle.
  for(const s of sides){
    const x=-3.962+.291*s,z=-9.669;
    for(let i=0;i<6;i++){
      const p=[x+.022*cos(i*tau/6),D+.736,z+.022*sin(i*tau/6)];
      g.rod([x,D+.736,z],p,.003,C.chrome,F.metal,4);
    }
    g.rim([x,D+.737,z],X,back,.029,.006,C.steel,12,F.metal);
    g.rim([-3.962+.142*s,D+.925,-9.918],X,back,.034,.011,C.steel,14,F.metal);
  }
  for(const z of [-6.904,-7.324])for(const x of [-7.774,-8.09])
    g.rim([x,D+.947,z],X,back,.069,.008,C.black,16,F.metal);
  g.rim([-7.774,D+1.138,-6.904],X,back,.081,.009,C.chrome,18,F.metal);
  const at=i=>[-7.774,D+1.069+.202*sin(i*PI/12),-6.904+.112*cos(i*PI/12)];
  g.line(Array.from({length:13},(_,i)=>at(i)),.011,C.black,F.plain,6);
  for(const s of sides)for(const t of sides){
    const u=-5.343+.633*s,v=-7.015+.242*t;
    g.rim([u,D+.816,v],X,back,.131,.008,C.brass,14,F.metal);
    g.rim([u,D+.818,v],X,back,.099,.006,C.cream,14);
    for(let j=0;j<4;j++)
      g.b(u+.181+(j-1.5)*.006,D+.805,v-.107*t,.003,.004,.041,C.chrome,F.metal);
    g.b(u-.177,D+.801,v,.015,.007,.174,C.steel,F.metal);
    g.ball([u-.177,D+.805,v-.084*t],[.022,.006,.032],C.chrome,F.metal,8);
  }
  for(let i=0;i<6;i++){
    const x=-5.343+.097*cos(i*PI/3),z=-7.015+.097*sin(i*PI/3);
    const p=[x,D+.973+.025*(i%2),z];
    g.rod(p,add(p,[.007,.024,.008]),.004,C.walnut,0,5);
    g.face([add(p,Y,.013),add(p,[.022,.034,.032]),add(p,[.032,.024,.012])],C.green,0,Y);
  }
}
function family(g){
  const x=-5.946,z=-1.464;
  // Side piping around the throw, loose rug tassels and a brass pin
  // on each sofa arm. Stitches are flush with the existing fabric.
  for(const s of sides){
    g.rim([x+s*1.225,D+.674,-3.063],X,Y,.042,.006,0x78938b,12,F.cloth);
    for(let i=0;i<41;i++)
      g.b(x-1.65+.082*i,D+.013,-1.749+s*1.741,.018,.004,.067,C.linen,F.cloth,yaw24(.146*sin(i*6.18)));
    g.b(x-.397+.177*s,D+.569,-3.379,.013,.003,.643,C.linen,F.cloth);
    g.b(x-.397+.177*s,D+.393,-3.031,.013,.324,.004,C.linen,F.cloth);
  }
  // An IR window, direction pad and a printed, folded corner.
  g.b(x+.222,D+.459,z+.258,.043,.013,.006,C.navy,F.screen);
  for(let i=-1;i<=1;i++)g.b(x+.222+.017*i,D+.486,z+.121,.004,.002,.009,C.cream);
  const q=yaw24(-.196);
  const at=(u,w)=>add(add([x-.364,D+.483,z],q[0],u),q[2],w);
  g.face([at(.139,.175),at(.139,.112),at(.074,.175)],C.paper,0,Y);
  for(const s of sides)g.box(at(.09*s,-.077),[.012,.003,.072],C.navy,0,q);
  g.rim([x+.477,D+.536,z-.127],X,back,.044,.004,C.cream,14);
}

// The keys face the same person as the CRT. Three by five stamped
// capitals are physical key legends, independent of the menu language.
const marks={
 A:'25755',B:'65656',C:'34443',D:'65556',E:'74647',F:'74644',G:'34553',H:'55755',
 I:'72227',J:'11152',K:'55655',L:'44447',M:'57755',N:'57775',O:'25552',P:'65644',
 Q:'25573',R:'65655',S:'34216',T:'72222',U:'55557',V:'55552',W:'55775',X:'55255',
 Y:'55222',Z:'71247',0:'75557',1:'26227',2:'71247',3:'71217',4:'55711',5:'74617',
 6:'74757',7:'71122',8:'75757',9:'75711',',':'00024','.':'00002','/':'11244','-':'00700',
 '^':'27522','>':'12721','<':'42724','v':'22572','+':'02720','*':'05250'
};
function desk(g){
  const {x,y}=desktop24,h=U+.763;
  const rows=['  <          >','  ZXCVBNM,./v ',' ASDFGHJKL  ^ ',' QWERTYUIOP-+ ',' 1234567890 * '];
  for(const [row,letters] of rows.entries())for(let col=0;col<14;col++){
    const key=marks[letters[13-col]];
    if(!key)continue;
    const cx=x+(col-6.5)*.028+(row%2)*.005;
    const cy=h+.0477+row*.002,cz=.119+row*.027;
    for(let j=0;j<5;j++)for(let i=0;i<3;i++)if(key[j]&(4>>i)){
      const p=[cx+(1-i)*.0029,cy,cz+(2-j)*.0025];
      const at=(a,b)=>add(p,[a*.00146,0,b*.00126]);
      g.strip(at(-1,1),at(1,1),at(1,-1),at(-1,-1),C.brown);
    }
  }
  for(const i of sides){
    const u=x+i*.312;
    for(const [v,r] of [[.106,.039],[.181,.021]]){
      g.rim([u,h+v,.346],X,mul(Y,-1),r*.762,.003,C.black,14);
      g.ball([u,h+v,.346],[r*.43,r*.43,r*.178],C.brown,F.cloth,8);
    }
    g.b(u+.024,h+.03,.35,.002,.007,.004,C.paper);
  }
  for(let i=0;i<3;i++)g.b(x-.164+.007*i,y-.186,.282,.002,.012,.002,C.brown);
  for(const t of [-.07,-.039,-.009])g.b(x+t,y-.186,.291,.018,.003,.002,C.steel);
  // Silver shutter, write protect window and a striped label on the
  // top 3½-inch floppy. Keep it well outside the live screen plane.
  for(let i=0;i<3;i++)g.b(-6.658,h+.023,.275+.008*i,.064,.001,.003,i===2?C.red:C.blue);
  g.b(-6.658,h+.024,.326,.014,.002,.018,C.black);
  for(const s of sides)g.b(-6.658+.038*s,h+.022,.259,.007,.002,.008,C.black);
}
function workshop(g){
  // Steel square, graduated rule and saw kerf at the balsa bench.
  const y=.958;
  g.b(4.608,y,-5.369,1.606,.005,.055,C.steel,F.metal);
  g.b(3.822,y,-5.671,.034,.005,.564,C.chrome,F.metal);
  for(let i=0;i<79;i++){
    const d=i%5?.013:.03;
    g.b(3.834+i*.02,y+.003,-5.394+d*.5,.002,.0015,d,C.black);
  }
  for(let i=0;i<22;i++){
    const p=mix([3.985,2.06,-6.031],[4.102,1.462,-6.031],i/22);
    g.face([p,add(p,[-.013,-.018,0]),add(p,[.005,-.028,0])],C.steel,F.metal,Z);
  }
  for(let i=0;i<7;i++){
    const x=4.38+.154*i;
    g.rod([x,1.535,-6.011],[x,1.535,-6.005],.026,C.black,F.plain,6);
    g.rod([x,1.535,-6.006],[x,1.535,-6.001],.018,C.brown,F.plain,6);
  }
  for(let i=0;i<3;i++){
    const x=6.299+.239*i;
    g.rim([x,1.184,-5.828],X,back,.083,.006,C.walnut,12);
    const pts=Array.from({length:13},(_,k)=>[x+.107*cos(k*PI/12),1.113-.047*sin(k*PI/12),-5.828+.108*sin(k*PI/12)]);
    g.line(pts,.004,C.chrome,F.metal);
    for(const s of sides)g.b(x+.106*s,1.112,-5.828,.011,.026,.025,C.steel,F.metal);
  }
}
export function house26(group,batch){
  const home=group.getObjectByName('Brookhaven · 1999');
  const shade=home.getObjectByName('Brookhaven · ground floor').material;
  const room=(name,width,draw)=>batch(home,name,width,'room',draw,shade);
  batch(home.getObjectByName('front · raised panels'),'Front leaf · mortise and brass knocker',.009,'metal',frontDoor);
  batch(home,'Portico · trim, lights and spouts',.012,'matte',porch);
  batch(home,'Doorstep · coir wings',.006,'matte',mat);
  room('Hall · phone and keys',.006,entry);
  room('Stair · runner and brass stays',.009,runner);
  room('Kitchen · settings and fittings',.008,breakfast);
  room('Family room · textiles and table',.007,family);
  room('Study · keycaps and speakers',.003,desk);
  room('Workshop · balsa tools and paint',.006,workshop);
}
