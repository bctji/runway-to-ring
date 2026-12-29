// Brookhaven · joinery and moving parts of the street furniture. MIT.
import {post24,paths24,turn24,stop24} from './court24-plan.js';
import {X,Y,Z,sides,mul,add,mix,tau} from './detail26-mesh.js';
import {cross,roll24} from './house24-mesh.js';
const {PI,sin,cos}=Math;
const downZ=mul(Z,-1);
const black=0x232526,rubber=0x303233,zinc=0x687077,bright=0xd0d3c9,brass=0xcba268,
  red=0xb3291d,scarlet=0xf4642f,white=0xffeed3,ink=0x1e2a35;

function mailbox(g){
  // Rolled rear seam, striker tongue, hinge barrels and slotted screws.
  const navy=0x52606c;
  for(let i=0;i<14;i++){
    const p=k=>[.161*cos(PI*k/14),1.295+.161*sin(PI*k/14),-.282];
    g.rod(p(i),p(i+1),.0047,navy,0,5,.0047,false);
  }
  g.b(0,1.457,.328,.083,.023,.054,brass);
  g.b(0,1.436,.348,.036,.008,.014,0x554333);
  g.rod([0,1.405,.344],[0,1.405,.35],.008,0xf4d7a7);
  for(const s of sides){
    g.b(.162*s,1.193,-.281,.006,.201,.009,navy);
    g.b(.112*s,1.145,.301,.04,.041,.005,0x848989);
    g.rod([s*.023,1.113,.307],[s*.105,1.113,.307],.013,zinc,0,9);
    for(const x of [.021,.051,.078,.102])
      g.rod([s*x,1.113,.307],[s*(x+.007),1.113,.307],.0145,bright);
    for(const y of [1.206,1.289]){
      const x=s*.128;
      g.rod([x,y,.305],[x,y,.309],.0063,0x978776);
      g.b(x,y,.31,.008,.0019,.0014,ink,0,roll24(.45*s));
    }
    g.b(s*.064,1.069,0,.011,.074,.42,0x756453);
    for(const d of [-.152,.008,.164]){
      g.rod([s*.067,1.059,d],[s*.073,1.059,d],.014,zinc);
      g.rod([s*.073,1.059,d],[s*.079,1.059,d],.0095,bright,0,6);
    }
  }
  // Folded flag and spring washer. Leave the raised address uncovered.
  g.b(.182,1.508,.064,.012,.009,.146,0xb22b1e);
  g.b(.184,1.469,.002,.011,.071,.009,scarlet);
  g.b(.184,1.349,.132,.007,.139,.006,red);
  g.rim([.19,1.242,.12],Y,Z,.021,.005,zinc,12);
  g.rod([.193,1.242,.12],[.2,1.242,.12],.009,bright,0,6);
  g.place(post24);
}

function cycle(g){
  // The original tyres have six tube facets. Keep the sidewall stripe
  // directly against the outer facet even on a low-segment rim.
  const n=g.compact?24:36;
  for(const x of [-.52,.52]){
    for(const s of sides){
      const axis=mul(Y,s);
      g.rim([x,.342,s*.0288],X,axis,.318,.006,0xe0bb81,n);
      g.rim([x,.342,s*.029],X,axis,.308,.0028,0x756558,n);
      g.rod([x,.342,.061*s],[x,.342,.07*s],.031,zinc,0,10);
      g.rod([x,.342,.07*s],[x,.342,.081*s],.021,bright,0,6);
      g.rod([x,.342,.081*s],[x,.342,.084*s],.011,black);
      // Brake shoes on the upper fork and seat stays.
      const px=x+(x>0?-.103:.171),py=x>0?.605:.572;
      g.b(px,py,s*.019,.068,.017,.019,rubber,0,roll24(x>0?.37:-.62));
      g.rod([px,py,s*.024],[px,py,s*.066],.009,zinc);
      const hinge=[px+(x>0?-.026:.023),py+.059,s*.053];
      g.rod([px,py,s*.058],hinge,.011,bright);
      g.rod(hinge,[hinge[0],hinge[1]+.035,0],.01,zinc);
    }
    const valve=[x+.142,.342-.247,.003],top=[x+.126,.342-.219,.003];
    g.rod(valve,top,.0055,brass);
    g.rod(top,add(top,[-.004,.008,0]),.007,black);
    for(let j=0;j<n;j++){
      const a=j*tau/n,frame=roll24(a);
      const point=(r,z)=>[x+r*cos(a),.342+r*sin(a),z];
      g.b(...point(.345,0),.006,.018,.033,rubber,0,frame);
      if(j%3===0)for(const s of sides)g.b(...point(.318,s*.0295),.007,.019,.0023,white,0,frame);
    }
  }
  // Chainset spider, fixing bolts, small freewheel and alternating links
  // riding the two chain runs that are already on the bike.
  g.rod([-.102,.337,-.049],[-.102,.337,.07],.028,zinc,0,12);
  g.rod([-.52,.342,.037],[-.52,.342,.058],.042,0x61533e,0,15);
  for(let j=0;j<5;j++){
    const a=j*tau/5,p=r=>[-.101+r*cos(a),.337+r*sin(a),.051];
    g.rod(p(.015),p(.084),.009,bright,0,6,.012);
    const [x,y]=p(.073);
    g.rod([x,y,.058],[x,y,.066],.008,brass,0,6);
  }
  for(const s of sides){
    const start=[-.52,.342+s*.028,.063],end=[-.101,.337+s*.089,.063];
    for(let i=0;i<22;i++){
      const p=mix(start,end,(i+.5)/22);
      g.b(...p,.017,.009,.003,i%2?zinc:0xa5967d,0,roll24(.147*s-.011));
      if(!g.compact)g.rod(p,add(p,Z,.003),.0026,black,0,5);
    }
    const u=-.102-s*.034,v=.337+s*.143;
    for(const sign of sides)for(let i=-1;i<=1;i++)
      g.b(u+.026*i,v+sign*.01,s*.129,.004,.004,.093,0x454645);
    g.rod([u,v,s*.071],[u,v,s*.186],.009,zinc);
    for(let j=0;j<4;j++){
      const t=(j+.6)/5;
      const a=mix([.309,1.012,s*.291],[.36,1.007,s*.183],t);
      g.rod(a,add(a,[.002,0,-s*.004]),.024,0x454342);
    }
    g.rod([.309,1.012,s*.29],[.305,1.012,s*.298],.021,brass,0,9);
    g.rod([-.283,.901,s*.054],[-.189,.87,s*.036],.006,bright);
    g.rod([-.189,.87,s*.036],[-.122,.896,s*.026],.006,bright);
    g.b(.207,.811,s*.023,.069,.005,.003,red,0,roll24(.096));
    g.b(.184,.811,s*.023,.007,.017,.0035,scarlet,0,roll24(-.36));
  }
  for(const k of [.147,.197,.68,.73]){
    const p=[-.102+.473*k,.337+.375*k,0];
    g.rod(p,add(p,[.012,.0095,0]),.0278,k>.5?white:scarlet,0,10);
  }
  // The bell, thumb lever and second brake cable follow the real bars.
  g.rod([.369,.987,-.123],[.369,1.038,-.123],.013,zinc);
  g.rod([.369,1.021,-.123],[.369,1.031,-.123],.036,black,0,12);
  g.ball([.369,1.034,-.123],[.035,.027,.035],0xe4b562,0,12);
  g.rod([.369,1.058,-.123],[.369,1.065,-.123],.006,bright);
  g.rod([.363,1.027,-.124],[.313,1.025,-.164],.005,black);
  g.b(.313,1.025,-.164,.019,.01,.022,rubber);
  g.line([[.349,.992,-.191],[.384,.963,-.177],[.421,.912,-.163],[.438,.864,-.145],
    [.371,.811,-.093],[.276,.79,-.047],[-.189,.756,-.022],[-.266,.738,-.023],[-.326,.668,0]],.0035,black);
  g.rod([-.282,.878,0],[-.338,.87,0],.024,red);
  g.rod([-.338,.87,0],[-.342,.869,0],.019,scarlet);
  g.place({x:-3.76,z:4.08,yaw:-.029});
}

function basket(g){
  const board=0x9b9886;
  // Concrete anchors, regulator clamp, carriage bolts and a folded
  // backplate holding the painted rim to the board.
  for(const s of sides){
    for(const t of sides){
      const x=s*.123,z=t*.121;
      g.rod([x,.101,z],[x,.112,z],.023,zinc);
      g.rod([x,.111,z],[x,.128,z],.016,bright,0,6);
      const bolt=[.521*s,3.491+t*.427,.715];
      g.rod(bolt,add(bolt,Z,.013),.019,board,0,7);
      g.rod(add(bolt,Z,.013),add(bolt,Z,.019),.012,bright,0,6);
    }
    g.b(s*.896,3.49,.677,.027,1.068,.086,zinc);
    g.b(0,3.49+s*.526,.677,1.799,.026,.087,zinc);
    g.rod([s*.068,3.054,.767],[s*.134,3.054,.886],.013,red);
  }
  g.b(0,3.081,.745,.22,.177,.026,red);
  g.b(0,2.604,0,.166,.069,.16,zinc);
  g.rod([-.092,2.606,.011],[.092,2.606,.011],.016,bright,0,6);
  for(let i=0;i<12;i++){
    const a=i*tau/12;
    const p=(a,y,r)=>[sin(a)*r,y,1.072+cos(a)*r];
    g.rod(p(a,3.053,.233),p(a,3.027,.224),.006,red);
    for(const j of [1,2,3]){
      // Knots occur at the crossings of the actual straight net strands.
      const t=j/4.2;
      const v=mix(p(a,3.05,.231),p(a+2.1*tau/12,2.678,.143),t);
      g.rod(add(v,Y,-.006),add(v,Y,.005),.0072,white,0,5);
    }
  }
  g.place({x:8.812,z:4.62,yaw:-PI/2});
}

function taps(g){
  const tap=[-8.678,.81,.69];
  for(let j=0;j<5;j++){
    const a=j*tau/5;
    g.rod(tap,add(tap,[.067*cos(a),0,.067*sin(a)]),.007,red);
  }
  g.rod(tap,add(tap,Y,.018),.016,zinc,0,6);
  g.rod([-8.527,.73,.69],[-8.584,.73,.69],.056,brass,0,6);
  const neck=[-8.82,.73,.69],tip=[-8.882,.644,.69];
  for(let j=0;j<4;j++)
    g.rod(mix(neck,tip,.406+.159*j),mix(neck,tip,.512+.159*j),.038,brass,0,10);
}

function pavement(g){
  const {rows}=paths24.find(p=>!p.drive);
  // Follow the actual approach grade and cut spacing used by street24.
  // Bevels and pebbles stop at the last section, above the lowered curb.
  const [[a,b],[c,d]]=rows;
  const edge=(k,t,y)=>add(mix(mix(a,b,k),mix(c,d,k),t),Y,y);
  for(let i=0;i<5;i++){
    const near=i/5+.0035,far=(i+1)/5-.0007;
    for(const k of [.008,.992]){
      const s=k<.5?.004:-.004;
      g.strip(edge(k,near,.002),edge(k,far,.002),edge(k+s,far,.002),edge(k+s,near,.002),0xbeac94);
    }
    if(!i)continue;
    const t=i/5;
    g.strip(edge(.004,t+.002,.002),edge(.996,t+.002,.002),edge(.996,t+.003,.002),edge(.004,t+.003,.002),0xe5dacc);
  }
  // Fasteners on the shallow drain just beyond the curb cut.
  for(const p of paths24.slice(0,6)){
    const [u,v]=p.rows[3],[r,t]=p.rows[4];
    const at=(k,f)=>add(mix(mix(u,v,k),mix(r,t,k),f),Y,.0035);
    for(const f of [.088,.754])g.strip(at(.026,f),at(.974,f),at(.974,f+.038),at(.026,f+.038),0x8f8574);
    const n=cross(add(v,u,-1),add(r,u,-1));
    const up=mul(n,Math.sign(n[1])/Math.hypot(...n));
    for(const s of [.066,.934]){
      const p=at(s,.135);
      g.rod(add(p,up,-.003),add(p,up,.002),.012,zinc,0,6);
    }
  }
}

function hydrant(g){
  for(let j=0;j<8;j++){
    const a=j*tau/8,x=.133*sin(a),z=.133*cos(a);
    for(const y of [.122,.631])g.rod([x,y,z],[x,y+.018,z],.013,0xdf8051,0,6);
  }
  for(const s of sides){
    g.rod([s*.242,.438,0],[s*.264,.438,0],.031,0x8e532b,0,5);
    const p=t=>[s*(.228-.085*t),.434-.29*sin(t*PI*.86),.082*sin(t*PI*.86)];
    for(let i=0;i<14;i++)g.rod(p(i/14),p((i+1)/14),i%2?.007:.009,i%2?brass:zinc,0,5);
  }
  g.place(stop24);
}
function sewer(g){
  const {x,z,road:y}=turn24;
  const center=[x-1.18,y+.018,z-.85];
  for(let i=0;i<12;i++){
    const a=tau*i/12,p=add(center,[.328*cos(a),0,.328*sin(a)]);
    g.rod(add(p,Y,-.007),p,.01,zinc,0,6);
  }
  g.rim(center,X,downZ,.357,.004,0x7c7160,34);
}
export function court26(group,addBatch){
  const home=group.getObjectByName('Brookhaven · 1999');
  addBatch(home,'Bicycle · gearing, bell and brakes',.007,'metal',cycle);
  addBatch(home,'Basket · hoop anchors and knots',.012,'metal',basket);
  addBatch(home,'Garden tap · coupling and valve',.008,'metal',taps);
  addBatch(group,'Mailbox · folded steel and pivots',.009,'metal',mailbox);
  addBatch(group,'Walk and apron · edged joints',.007,'matte',pavement);
  addBatch(group,'Hydrant · chains and caps',.012,'metal',hydrant);
  addBatch(group,'Turning head · drain cover',.006,'metal',sewer);
}
