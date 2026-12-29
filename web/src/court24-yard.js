import {home24,post24,stop24} from './court24-plan.js';
import {tau24} from './court24-kit.js';
import {numeral24} from './court24-street.js';
const {PI,sin,cos}=Math;
const ivory=0xfcf0d7,bronze=0x2e302d,silver=0xbabcd0,aluminum=0x919795,red=0xd84727;

function mailbox(kit){
  const {box,line,ball,face,pool}=kit.frame(post24);
  const ink=0x24303b,steel=0x39424a,cypress=0xb88351;
  pool(0,0,1.25,1.67,.612);
  box('wood',cypress,0,.544,0,.127,1.091,.127);
  box('wood',0xb37844,0,1.055,.011,.138,.104,.577);
  line('wood',0xbd925c,[0,.767,.046],[0,1.048,.257],.049,.048,5);
  for(const side of [-1,1])line('gloss',0xb6a07c,[side*.068,1.035,.117],[side*.074,1.035,.117],.012,.012);
  // Rolled sheet and arched end plates. Keep the flag on the right and
  // the four raised numerals large enough to read from across the walk.
  box('gloss',ink,0,1.196,0,.322,.205,.573);
  const point=(i,z,r=.161)=>[cos(i*PI/14)*r,1.295+sin(i*PI/14)*r,z];
  for(let i=0;i<14;i++){
    face('gloss',ink,[point(i,-.286),point(i+1,-.286),point(i+1,.286),point(i,.286)]);
    face('gloss',steel,[[0,1.294,.287],point(i,.287),point(i+1,.287)]);
    face('gloss',ink,[[0,1.294,-.287],point(i+1,-.287),point(i,-.287)]);
    line('gloss',aluminum,point(i,.287),point(i+1,.287),.007,.007,5,true);
  }
  box('gloss',steel,0,1.196,.289,.32,.204,.017);
  box('detail',ivory,0,1.246,.302,.278,.134,.008);
  for(let i=0;i<4;i++)numeral24(kit.frame(post24),i===0?1:9,-.105+i*.065,1.246,.309,.091,.038,.009,ink);
  for(const s of [-1,1]){
    box('gloss',0x575c62,s*.162,1.19,.292,.013,.195,.022);
    box('gloss',aluminum,s*.065,1.118,.297,.076,.017,.021);
  }
  box('gloss',0x9b8c67,0,1.452,.261,.064,.023,.148);
  box('gloss',0x9b8c67,0,1.426,.332,.062,.067,.027);
  box('gloss',red,.174,1.354,.121,.018,.282,.034);
  box('gloss',0xef5531,.174,1.475,.068,.022,.074,.138);
  line('gloss',0xe1d3ac,[.157,1.242,.12],[.189,1.242,.12],.028,.029,9);
  ball('detail',ink,.191,1.242,.12,.009,.009,.009,6);
}

function bike(g,compact){
  const {ring,line,box,ball,curve,pool}=g.child(-3.76,4.08,-.029);
  const frame=0xda3527,rubber=0x202226;
  for(const s of [-1,1]){
    const x=s*.52;
    ring('detail',rubber,x,.342,0,.314,.032,0,0,0,compact?24:36);
    ring('gloss',0xcabda4,x,.342,0,.287,.011,0,0,0,compact?24:36);
    const n=compact?11:18;
    for(let i=0;i<n;i++){
      const a=i*tau24/n;
      line('gloss',silver,[x+.013*sin(a-.21),.342+.013*cos(a-.21),i%2?.028:-.028],
        [x+.284*sin(a),.342+.284*cos(a),0],.0028,.0028,3,true);
    }
    line('gloss',aluminum,[x,.342,-.062],[x,.342,.064],.028,.026,10);
    box('gloss',0xe87821,x+s*.207,.494,0,.062,.027,.018,0,0,s*.615);
    pool(x,0,.74,.36,.764);
  }
  const BB=[-.102,.337,0],head=[.327,.83,0],steer=[.371,.712,0],saddle=[-.197,.779,0];
  for(const [a,b,w] of [[BB,saddle,.023],[BB,steer,.026],[saddle,head,.021],[steer,head,.025]]){
    line('gloss',frame,a,b,w,w,8);
  }
  for(const s of [-1,1]){
    const rear=[-.52,.342,s*.054];
    line('gloss',frame,rear,[-.102,.337,s*.024],.013,.014);
    line('gloss',frame,rear,saddle,.013,.013);
    line('gloss',frame,[.52,.342,s*.057],[.373,.713,s*.042],.013,.021);
    line('gloss',frame,[.378,.695,s*.047],[.36,.743,0],.018,.024);
    line('gloss',silver,[-.102,.337,s*.07],[-.034*s-.102,.337+s*.143,s*.077],.012,.011);
    box('detail',rubber,-.102-s*.034,.337+s*.143,s*.128,.079,.017,.13);
    box('gloss',0xf5972c,-.102-s*.034,.341+s*.143,s*.191,.042,.012,.013);
    box('gloss',ivory,.213,.813,s*.019,.132,.02,.005,0,0,.096);
    box('gloss',0xf7d978,.255,.813,s*.021,.018,.021,.007,0,0,.095);
  }
  line('gloss',aluminum,saddle,[-.218,.913,0],.016,.016);
  ball('detail',0x292525,-.22,.927,0,.114,.046,.082,10);
  ball('detail',rubber,-.128,.917,0,.091,.031,.042,8);
  line('gloss',aluminum,head,[.306,.97,0],.018,.018);
  line('gloss',silver,[.306,.945,0],[.374,.979,0],.017,.019);
  curve('gloss',silver,[[.309,1.012,-.291],[.371,1,-.175],[.371,.976,0],[.371,1,.175],[.309,1.012,.291]],.013);
  for(const s of [-1,1]){
    line('detail',rubber,[.309,1.012,s*.291],[.36,1.007,s*.183],.022,.022,8);
    line('gloss',aluminum,[.354,.993,s*.182],[.294,.952,s*.236],.006,.006);
  }
  curve('detail',rubber,[[.362,.986,.162],[.493,.77,.122],[.348,.742,.091],[.402,.662,.058]],.004,4);
  ring('gloss',0x756657,-.101,.337,.052,.086,.012,0,0,0,17);
  for(const s of [-1,1])line('detail',bronze,[-.52,.342+s*.028,.058],[-.101,.337+s*.089,.058],.006,.006,4,true);
  line('detail',rubber,[-.145,.338,.044],[-.221,.021,.243],.009,.008,5);
  box('detail',rubber,-.221,.011,.243,.048,.018,.039);
  box('gloss',red,-.294,.873,0,.033,.042,.039);
}
function hoop(g){
  const {box,line,ring,pool}=g.child(8.812,4.62,-PI/2);
  pool(0,0,.95,.95,.702);
  box('gloss',bronze,0,1.817,0,.141,3.628,.141);
  box('gloss',0x42474b,0,.051,0,.336,.102,.333);
  box('detail',bronze,0,3.418,.298,.149,.129,.72);
  for(const s of [-1,1])line('detail',bronze,[0,2.732,0],[s*.518,3.52,.646],.036,.039);
  box('gloss',ivory,0,3.49,.674,1.814,1.074,.081);
  for(const s of [-1,1]){
    box('detail',bronze,s*.858,3.487,.719,.039,1.009,.012);
    box('detail',bronze,0,3.487+s*.484,.719,1.759,.039,.012);
    box('detail',red,s*.293,3.294,.727,.044,.509,.015);
    box('detail',red,0,3.294+s*.233,.727,.626,.044,.015);
  }
  box('detail',red,0,3.054,.789,.155,.048,.16);
  ring('gloss',red,0,3.054,1.072,.234,.014,0,PI/2);
  const loop=(i,y,r)=>[r*sin(i*tau24/12),y,1.072+r*cos(i*tau24/12)];
  for(let i=0;i<12;i++){
    for(const s of [-1,1])line('detail',ivory,loop(i,3.05,.231),loop(i+s*2.1,2.678,.143),.0041,.0041,3,true);
    line('detail',ivory,loop(i,2.678,.143),loop(i+1,2.678,.143),.0038,.0038,3,true);
  }
  g.ball('detail',0xc14f24,6.87,.164,4.07,.124,.124,.124,15);
  for(const [pitch,yaw] of [[0,.31],[PI/2,.03],[.12,-1.25]])g.ring('detail',0x412e26,6.87,.164,4.07,.123,.0034,yaw,pitch,.235,22);
  g.pool(6.87,4.07,.539,.538,.786);
}
function spigot(g){
  const {line,curve,box,ring,pool}=g;
  const hose=0x296348,brass=0xc29548;
  line('gloss',brass,[-8.5,.73,.69],[-8.82,.73,.69],.029,.029,8);
  ring('gloss',red,-8.678,.81,.69,.068,.011,0,PI/2,0,14);
  line('gloss',brass,[-8.678,.718,.69],[-8.678,.807,.69],.013);
  line('gloss',brass,[-8.82,.73,.69],[-8.882,.644,.69],.032,.034);
  curve('detail',hose,[[-8.882,.645,.69],[-9.415,.218,.768],[-9.701,.037,1.446],
    [-9.324,.021,3.313],[-7.981,.021,4.87],[-6.417,.023,5.521],[-5.627,.024,5.416],
    [-5.184,.028,4.95],[-5.989,.028,4.732],[-6.178,.054,5.353],[-5.675,.032,5.811],[-5.4,.051,5.88]],.017);
  const a=[-5.4,.035,5.88],b=[-5.4,.188,5.88];
  line('gloss',bronze,a,b,.068,.055,10);
  box('gloss',0xecac36,-5.4,.196,5.88,.201,.063,.116);
  line('gloss',brass,[-5.419,.215,5.87],[-5.399,.233,5.948],.031,.023,8);
  pool(-5.4,5.88,.682,.641,.72);pool(-5.4,8.79,6.11,4.12,.263);
}
function play(g){
  // A plank seat with two loops, rope knots and a late afternoon shadow.
  const rope=0xd6b991;
  g.line('wood',0x68482e,[7.548,2.86,-13.47],[6.976,3.54,-13.61],.109,.091,8);
  g.line('wood',0x68482e,[6.976,3.54,-13.61],[5.032,3.72,-13.57],.091,.042,8);
  for(const s of [-1,1]){
    const x=5.872+s*.371;
    g.line('detail',rope,[x,.48,-13.6],[x,3.663-.034*s,-13.594],.012,.012,6);
    g.ring('detail',rope,x,3.64-.034*s,-13.604,.074,.013,PI/2,0,0,12);
    g.ball('detail',rope,x,.44,-13.6,.033,.039,.033,6);
  }
  g.box('wood',0xc8904f,5.872,.502,-13.6,.93,.069,.298);
  g.pool(5.872,-13.6,1.456,.96,.413);
  const p=g.child(2.04,-11.73);
  p.box('detail',0xdfc390,0,.078,0,1.379,.141,1.51);
  for(const s of [-1,1]){
    p.box('wood',0xb78053,s*.679,.108,0,.092,.214,1.599);
    p.box('wood',0xbd8a5e,0,.108,s*.737,1.316,.214,.11);
  }
  p.line('gloss',0xb9502d,[-.226,.146,.389],[-.226,.331,.389],.092,.122,10);
  p.line('detail',0x8c4125,[-.226,.331,.389],[-.226,.336,.389],.102,.107,10);
  p.line('detail',0x406e8d,[.341,.163,.176],[.246,.169,-.291],.021,.021);
  p.box('gloss',0x668fb2,.217,.164,-.314,.131,.031,.158,.201);
}
function hydrant(kit){
  const {line,ball,pool}=kit.frame(stop24);
  const H=0xb53d2c;
  line('gloss',H,[0,0,0],[0,.676,0],.129,.122,10);
  for(const y of [.092,.601])line('detail',0x942f22,[0,y,0],[0,y+.03,0],.148,.148,12);
  ball('gloss',H,0,.68,0,.149,.121,.149,10);
  line('gloss',0x824336,[0,.762,0],[0,.849,0],.047,.046,5);
  for(const s of [-1,1]){
    line('gloss',H,[s*.09,.438,0],[s*.215,.438,0],.071,.071,10);
    line('detail',0xc49447,[s*.209,.438,0],[s*.244,.438,0],.079,.067,10);
  }
  line('gloss',H,[0,.464,-.08],[0,.464,-.183],.114,.114,12);
  pool(0,0,.993,.891,.68);
}
export function yard24(kit){
  const h=kit.frame(home24);
  mailbox(kit);bike(h,kit.compact);hoop(h);spigot(h);play(h);hydrant(kit);
}
