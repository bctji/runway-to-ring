// An upstairs window, a family's first beige PC, and the landing between
// a child's desk and a full-sized bed. MIT.
import {C,F,Y,Z,sides,add,yaw24,pitch24,roll24} from './house24-mesh.js';
import {up24 as B} from './house24-plan.js';
import {desktop24 as crt} from './house24-computer.js';
import {table24,cabinet24,books24,print24,curtains24,lamp24,mug24,model24} from './house24-props.js';
const {PI,sin,cos}=Math;
const desk=B+.763;

function computer(a){
  const {x,y,z,w,h}=crt;
  // Raised swivel foot, tapered CRT shell, recessed face and the curved
  // active surface in house24-computer.js. Screen faces toward local −Z.
  a.rod([x,desk,.465],[x,desk+.054,.465],.151,C.stone,0,14,.142);
  a.pad([x,desk+.061,.469],[.379,.037,.306],C.linen,F.plain,.015);
  a.pad([x,y,.579],[.373,.302,.319],0xc2b799,F.plain,.034);
  a.b(x,y,.714,.255,.247,.163,C.linen);
  a.pad([x,y-.013,.389],[.462,.406,.149],0xdaceb3,F.plain,.023);
  // A graphite screen remains when the computer is turned off.
  a.b(x,y,.314,w+.014,h+.017,.003,0x16262b,F.screen);
  for(const i of sides){
    a.b(x+i*(w*.5+.023),y,.306,.046,h+.064,.038,C.sand);
    a.b(x,y+i*(h*.5+.017),.305,w+.015,.036,.038,C.sand);
    for(let k=0;k<8;k++)a.b(x+i*.192,y+.092,.472+k*.022,.012,.076,.008,C.brown);
  }
  a.b(x,y-.188,.31,.438,.049,.037,C.linen);
  a.b(x-.164,y-.186,.289,.03,.019,.011,C.stone);
  const power=a.count;
  a.b(x-.127,y-.186,.289,.015,.009,.006,0x7e5433,F.screen);
  for(let i=0;i<5;i++)a.b(x+.036+i*.026,y-.186,.288,.019,.009,.011,C.stone);
  a.b(x,y+.184,.307,.138,.016,.024,0xad9a78);
  // Twin magnetic speakers with separate tweeter and volume knob.
  for(const s of sides){
    const u=x+s*.312;
    a.pad([u,desk+.113,.437],[.119,.226,.151],C.sand,F.plain,.013);
    a.b(u,desk+.132,.357,.096,.166,.007,0x857f69,F.cloth);
    for(const [cy,r] of [[.106,.039],[.181,.021]])
      a.rod([u,desk+cy,.352],[u,desk+cy,.347],r,0x5a554b,F.cloth,12);
    a.rod([u+.024,desk+.026,.36],[u+.024,desk+.026,.351],.011,C.brown);
  }
  // A 5.25-inch tray, 3.5-inch drive, reset pin and a genuine ridge of vents.
  const t=-5.512;
  a.pad([t,desk+.228,.564],[.201,.452,.454],0xd0c5a8,F.plain,.014);
  a.b(t,desk+.226,.331,.198,.446,.024,C.sand);
  a.b(t,desk+.373,.316,.178,.05,.008,0xbfb59d);
  a.b(t,desk+.383,.309,.15,.017,.007,0x726c5b);
  a.b(t-.066,desk+.358,.309,.021,.009,.009,C.cream);
  a.b(t,desk+.308,.315,.127,.041,.009,C.stone);
  a.b(t,desk+.314,.308,.106,.007,.009,C.black);
  a.b(t-.046,desk+.298,.309,.016,.008,.01,C.cream);
  a.b(t+.049,desk+.229,.314,.044,.034,.014,0x45746f);
  for(let j=0;j<10;j++)a.b(t,desk+.04+j*.011,.315,.145,.005,.009,0x6a6559);

  // Keycaps, spacebar, cursor island and a ball mouse on a blue mat.
  a.b(x,desk+.016,.175,.429,.031,.156,C.stone);
  for(let row=0;row<5;row++)for(let col=0;col<14;col++){
    if(row===0&&col>3&&col<10)continue;
    const u=x+(col-6.5)*.028+(row%2)*.005;
    a.b(u,desk+.038+.002*row,.119+row*.027,.025,.017,.024,
      col>10||row===4?0xbfb8a5:C.cream);
  }
  a.b(x,desk+.038,.119,.155,.017,.024,C.cream);
  a.b(x-.356,desk+.005,.185,.226,.011,.223,0x284470,F.cloth);
  a.ball([x-.353,desk+.034,.181],[.045,.035,.068],C.sand,0,10);
  a.b(x-.353,desk+.067,.196,.004,.002,.043,C.stone);
  // Cable channels beside the monitor foot and behind the tower. Keep
  // the cords on the desktop until they actually pass its back edge.
  function wire(points,colour){
    const p=points.map(([u,v,w])=>[x+u,desk+v,w]);
    for(let i=1;i<p.length;i++)a.rod(p[i-1],p[i],.004,colour,0,5,.004,false);
  }
  wire([[-.353,.031,.236],[-.372,.016,.291],[-.41,.005,.346],
    [-.424,.005,.59],[-.35,.005,.794],[.31,.005,.884],[.47,.046,.779]],C.stone);
  wire([[.159,.018,.245],[.211,.009,.288],[.226,.005,.372],
    [.223,.005,.579],[.26,.005,.721],[.411,.068,.802],[.44,.069,.779]],C.stone);
  wire([[.494,.051,.239],[.591,.019,.284],[.644,.006,.348],
    [.671,.006,.695],[.629,.007,.829],[.549,.071,.78]],C.black);
  a.b(-5.677,B+.318,1.026,.107,.158,.03,C.cream);
  a.b(-5.677,B+.335,.981,.046,.039,.063,C.brown);
  wire([[.49,.118,.777],[.434,.014,.923],[.428,.012,.981],
    [.414,-.013,.994],[.401,-.287,.993],[.351,-.414,.96],[.327,-.43,.962]],0x403731);
  // Trigger stick, red hat and throttle.
  a.pad([x+.495,desk+.041,.171],[.155,.081,.176],C.black,F.plain,.021);
  a.rod([x+.495,desk+.062,.166],[x+.492,desk+.15,.169],.047,0x41444b,0,8,.023);
  a.rod([x+.492,desk+.133,.169],[x+.523,desk+.235,.183],.026,C.black);
  a.b(x+.528,desk+.224,.191,.074,.059,.059,C.black);
  a.b(x+.554,desk+.256,.182,.023,.013,.025,C.red);
  a.b(x+.472,desk+.088,.109,.039,.017,.021,C.red);
  a.b(x+.478,desk+.171,.175,.019,.046,.018,C.red);
  // A small stack of labelled floppies and a dot matrix printer.
  for(let i=0;i<3;i++){
    const z=.224+.036*i;
    a.b(-6.658,desk+.006+i*.006,z,.095,.006,.093,i===2?C.navy:C.black);
    a.b(-6.658,desk+.01+i*.006,z-.011,.077,.001,.043,C.paper);
    a.b(-6.66,desk+.01+i*.006,z+.031,.046,.002,.019,C.steel,F.metal);
  }
  a.pad([-7.115,desk+.105,.527],[.497,.211,.311],C.sand,F.plain,.023);
  a.b(-7.115,desk+.216,.549,.396,.011,.106,C.shade);
  const paper=pitch24(.121),page=[-7.115,desk+.318,.598];
  const ink=(dx,dy)=>add(add(add(page,paper[0],dx),paper[1],dy),paper[2],-.0055);
  a.box(page,[.326,.248,.009],C.paper,0,paper);
  for(let i=0;i<7;i++)a.box(ink(.005,.067-i*.016),[.234,.005,.002],C.steel,0,paper);
  for(const s of sides)for(let i=0;i<8;i++)
    a.box(ink(.151*s,-.088+i*.027),[.006,.007,.002],C.stone,0,paper);
  a.b(-7.115,desk+.134,.368,.377,.037,.013,C.shade);
  a.b(-7.255,desk+.068,.365,.069,.022,.015,C.teal);
  return power;
}

function study(a){
  table24(a,-6.44,B,.506,2.386,.925,.763);
  const power=computer(a);
  // The desk chair has been pushed over to the printer, leaving the
  // control position clear for a standing pilot or a seated eye.
  const x=-7.051,z=-.53;
  a.rod([x,B+.049,z],[x,B+.484,z],.046,C.steel,F.metal);
  for(let i=0;i<5;i++){
    const u=x+.287*cos(2*PI*i/5),v=z+.287*sin(2*PI*i/5);
    a.rod([x,B+.106,z],[u,B+.069,v],.026,C.black);
    a.rod([u-.025,B+.043,v],[u+.025,B+.043,v],.043,C.black);
  }
  a.pad([x,B+.519,z],[.577,.141,.543],C.teal);
  a.b(x,B+.716,z-.271,.064,.447,.043,C.black);
  a.pad([x,B+.946,z-.263],[.531,.454,.136],C.teal,F.cloth,.051,pitch24(-.126));
  for(const s of sides){
    a.b(x+.29*s,B+.62,z,.036,.267,.041,C.black);
    a.b(x+.29*s,B+.763,z,.067,.043,.349,C.black);
  }
  // Books with bright spines, and a flying model on its display plinth.
  const sx=-8.054,sz=-1.203;
  for(const i of sides)a.b(sx,B+.909,sz+i*1.252,.423,1.817,.061,C.walnut,F.wood);
  for(let j=0;j<5;j++)a.b(sx,B+.11+.423*j,sz,.414,.057,2.553,C.oak,F.wood);
  for(const [z,h,n] of [[-1.83,.139,11],[-.632,.561,15],[-1.892,.985,11],[-.882,1.406,17]])
    books24(a,sx+.083,B+h,z,n,PI/2);
  a.b(sx,B+1.851,sz,.332,.043,.533,C.walnut,F.wood);
  a.rod([sx+.056,B+1.84,sz],[sx+.056,B+2.053,sz],.016,C.brass,F.metal);
  model24(a,sx+.056,B+2.041,sz,.527,.227,C.gold);
  cabinet24(a,-6.77,B,-4.251,2.83,.87,.547);
  print24(a,[-6.778,B+1.806,-4.38],1.642,.867,0,true);
  mug24(a,-6.659,B+.87,-4.157,C.red);
  lamp24(a,-7.676,B+.871,-4.26);
  a.pad([-4.64,B+.321,-3.684],[.909,.465,.895],0x905548);
  a.pad([-4.64,B+.739,-4.011],[.866,.641,.196],0x774537);
  for(const s of sides)a.pad([-4.64+s*.386,B+.521,-3.636],[.171,.37,.787],0x774537);
  // A flight log and pinned, hand-drafted wing sections.
  a.b(-3.689,B+1.609,-3.686,.052,.754,1.118,C.oak,F.wood);
  a.b(-3.721,B+1.609,-3.686,.016,.698,1.058,C.cork,F.cloth);
  for(let i=0;i<4;i++){
    const cy=B+1.618+.139*sin(i*3.4),cz=-4.056+i*.242;
    a.b(-3.738,cy,cz,.011,.301,.213,i===2?C.aqua:C.paper);
    for(let j=0;j<5;j++)a.b(-3.748,cy+.057-j*.026,cz,.003,.007,.163,C.steel);
    a.b(-3.756,cy+.127,cz,.019,.023,.022,i%2?C.red:C.sage);
  }
  return power;
}

function bedroom(a){
  const x=-6.026,z=-5.963;
  a.b(-6.02,B+.006,-6.64,3.64,.011,3.72,0x91665a,F.rug);
  a.b(x,B+.256,z,2.047,.411,2.407,C.walnut,F.wood);
  a.b(x,B+.712,-4.833,2.083,1.365,.142,C.oak,F.wood);
  for(const i of sides){
    a.b(x+.487*i,B+.951,-4.92,.897,.679,.047,C.walnut,F.wood);
    a.b(x+.487*i,B+.951,-4.957,.812,.577,.051,C.oak,F.wood);
  }
  a.b(x,B+1.419,-4.857,2.124,.088,.195,C.walnut,F.wood);
  a.pad([x,B+.511,z-.046],[2.045,.264,2.29],C.linen,F.cloth,.087);
  for(const s of sides){
    a.pad([x+.487*s,B+.778,-5.347],[.876,.242,.598],C.cream,F.cloth,.098,pitch24(.236));
    a.pad([x+.467*s,B+.857,-5.637],[.509,.391,.202],s>0?C.teal:C.navy,F.cloth,.074,pitch24(.225));
  }
  // A patchwork quilt with a turned-down edge and a folded wool blanket.
  a.pad([x,B+.675,-6.381],[2.074,.117,1.593],0x566f87);
  for(let i=0;i<8;i++)for(let j=0;j<6;j++){
    const shade=[C.sand,0x4f7283,0x8eaaa4,0x974e3f,0xdaba83,0x3f5668][(i+3*j+(j%2)*2)%6];
    const u=x+(i-3.5)*.248,v=-6.381+(j-2.5)*.248;
    a.face([[u-.121,B+.736,v-.121],[u+.121,B+.736,v-.121],
      [u+.121,B+.736,v+.121],[u-.121,B+.736,v+.121]],shade,F.cloth,Y);
  }
  a.pad([x,B+.756,-5.748],[2.051,.077,.249],C.cream);
  a.pad([x,B+.774,-6.959],[2.074,.093,.434],C.navy);
  for(const i of sides)a.b(x+i*.729,B+.822,-6.961,.046,.009,.401,C.sand,F.cloth);
  for(const u of [-7.512,-4.538]){
    cabinet24(a,u,B,-5.154,.736,.681,.694,PI,2);
    lamp24(a,u,B+.681,-5.064,.956);
  }
  // The cabinet carries the alarm clock and a stack of library books.
  cabinet24(a,-7.943,B,-8.208,2.16,.978,.617,PI/2,4);
  print24(a,[-8.249,B+1.716,-7.205],1.24,.833,PI/2);
  for(let i=0;i<3;i++)a.b(-7.914,B+.995+i*.036,-7.633,.263,.034,.381,
    [C.navy,C.sage,C.gold][i],F.cloth,yaw24(i*.043));
  cabinet24(a,-5.918,B,-9.611,1.672,.476,.668,0,2);
  a.pad([-5.918,B+.522,-9.611],[1.686,.104,.691],0x577574);
  curtains24(a,-6.77,B,-9.95,true);
}

function alarmClock(a){
  const cx=-4.506,cy=B+.742;
  a.b(cx,cy,-5.39,.239,.122,.082,C.black);
  a.b(cx,cy,-5.432,.223,.099,.004,0x180f14);
  a.b(cx,cy+.063,-5.39,.127,.012,.032,0x45434b);
  const start=a.count;
  // Facing −Z, so the leftmost digit has the largest local X.
  function led(x,y,w,h){
    a.face([[-w,-h],[w,-h],[w,h],[-w,h]].map(([u,v])=>
      [cx+x+.5*u,cy+y+.5*v,-5.435]),0x461e23,F.screen,[0,0,-1]);
  }
  for(const x of [.075,.031,-.031,-.075]){
    led(x,.031,.027,.0055);
    for(const y of [.0155,-.0155])led(x-.015,y,.0055,.025);
    led(x,-.031,.027,.0055);
    for(const y of [-.0155,.0155])led(x+.015,y,.0055,.025);
    led(x,0,.027,.0055);
  }
  led(0,.012,.006,.006);led(0,-.012,.006,.006);
  led(.103,.023,.006,.006);
  return start;
}

const masks=[63,6,91,79,102,109,125,7,127,111];
// This is the town's fictional afternoon. Only the host's accepted
// simulation time changes the clock, including on pause, reload and seek.
export function indicators24(o,h,time){
  const minute=(990+Math.floor(Math.max(0,Number.isFinite(time)?time:0)/60))%1440;
  if(o.minute===minute&&o.pc===h.pc)return;
  const ink=o.mesh.geometry.attributes.ink;
  function paint(i,count,color){
    for(let j=i;j<i+count;j++){
      const n=j*4;
      ink.array[n]=color>>16;ink.array[n+1]=(color>>8)&255;ink.array[n+2]=color&255;
    }
  }
  const digit=(n,on)=>paint(o.clock+n*4,4,on?0xff5739:0x461e23);
  const hour=Math.floor(minute/60)%12||12;
  const numbers=[hour<10?-1:1,hour%10,Math.floor((minute%60)/10),minute%10];
  for(let i=0;i<4;i++)for(let j=0;j<7;j++)
    digit(i*7+j,(masks[numbers[i]]??0)&(1<<j));
  digit(28,true);digit(29,true);digit(30,minute>=720);
  paint(o.power,24,h.pc?0x7ae57d:0x7e5433);
  ink.needsUpdate=true;o.minute=minute;o.pc=h.pc;
}

export function upstairs24(a){
  const power=study(a);
  bedroom(a);
  const clock=alarmClock(a);
  a.pad([.971,B+.341,-1.445],[1.041,.487,.997],0x496f77);
  a.pad([.971,B+.721,-1.04],[1.032,.817,.207],0x345f6c);
  for(const s of sides)a.pad([.971+.43*s,B+.537,-1.453],[.189,.394,.888],0x345f6c);
  cabinet24(a,-2.346,B,-.446,1.792,.644,.437,PI,2);
  books24(a,-2.661,B+.644,-.448,8,PI);
  lamp24(a,-1.769,B+.644,-.445,.884);
  cabinet24(a,-2.199,B,-5.747,1.773,.749,.686,PI/2,3);
  print24(a,[-3.436,B+1.687,-5.37],1.088,.766,PI/2);
  print24(a,[1.932,B+1.567,-7.069],1.136,.763,-PI/2,true);
  return {clock,power};
}
