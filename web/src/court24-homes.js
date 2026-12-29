// Family resemblance, with a mix of one- and two-storey neighbours.
import {homes24} from './court24-plan.js';
const ivory=0xf7e7cb,shadow=0x433835,drip=0xae977d;
const colors=[
  [0xc07859,0x945b4e,0x665a53,0x374a43],
  [0xe7d6b6,0xbeaf99,0x716455,0x334b59],
  [0xc7a48b,0xcca789,0x60575b,0x67433b],
  [0xd3a075,0xb17a55,0x695950,0x41453e]
];
function window24(g,x,y,w,h,finish,close,shutters=false){
  const {box,face}=g;
  if(close)box('trim',shadow,x,y,.047,w+.19,h+.21,.09);
  box('trim',ivory,x,y,.092,w+.136,h+.142,.077);
  // High and low lights pick up different parts of the street. Recess
  // the lower section behind the projected sash and sill.
  const sheet=(a,b,c)=>face('gloss',c,[
    [x-w*.5,y+h*a,.139],[x+w*.5,y+h*a,.139],[x+w*.5,y+h*b,.139],[x-w*.5,y+h*b,.139]
  ]);
  sheet(-.5,.036,0x253a3d);sheet(.036,.177,0x394d50);
  sheet(.177,.34,0x476574);sheet(.34,.5,0x5f8093);
  if(!close)return;
  box('trim',ivory,x,y+.047,.152,w,.055,.044);
  box('trim',ivory,x,y,.158,.058,h,.054);
  box('trim',ivory,x,y-h/2-.104,.11,w+.294,.089,.222);
  if(w>1.3)for(const s of [-1,1])box('trim',0xe2d7c2,x+s*.248*w,y,.15,.027,h,.034);
  if(shutters)for(const s of [-1,1]){
    const a=x+s*(w*.5+.281);
    box('trim',finish,a,y,.092,.367,h+.162,.083);
    for(const k of [-1,1])box('trim',0x292e2b,a,y+k*.36*h,.138,.241,.047,.013);
  }
}
function porch(g,finish,deeper){
  const {box,line,face}=g;
  const x=-.88;
  box('trim',0xc4b29a,x,.077,.686,3.77,.158,1.44);
  box('trim',0xb7a083,x,.04,1.55,1.484,.084,.346);
  box('trim',ivory,x,1.32,.107,1.24,2.46,.204);
  box('trim',finish,x,1.303,.207,1.05,2.286,.094);
  for(const i of [0,1])for(const s of [-1,1])box('trim',0x283534,x+s*.241,.735+i*.647,.267,.354,.496,.034);
  box('gloss',0x445963,x,2.047,.269,.729,.468,.032);
  box('trim',ivory,x,2.046,.292,.046,.468,.022);
  line('gloss',0xdd9e43,[x-.383,1.18,.294],[x-.383,1.18,.377],.041,.045,8);
  for(const s of [-1,1]){
    const a=x+s*1.71;
    box('trim',ivory,a,1.473,1.243,.14,2.626,.144);
    box('trim',ivory,a,.364,1.243,.214,.398,.21);
    box('trim',ivory,a,2.689,1.243,.261,.181,.253);
    line('trim',ivory,[a,2.241,1.25],[a-s*.44,2.713,1.25],.051,.046,5);
    box('trim',0x483f35,x+s*.859,1.941,.172,.174,.357,.206);
    box('trim',0xf7df9d,x+s*.859,1.943,.228,.131,.249,.13);
  }
  box('trim',ivory,x,2.736,.78,3.825,.166,1.722);
  if(deeper){
    face('trim',0xe5d6bf,[[x-1.84,2.77,1.601],[x+1.84,2.77,1.601],[x,3.55,1.601]]);
    for(const s of [-1,1]){
      box('roof',0x655a55,x+s*.979,3.13,.739,2.193,.158,1.851,0,0,-s*.399);
      box('trim',ivory,x+s*.979,3.128,1.667,2.194,.128,.092,0,0,-s*.399);
    }
  }else box('roof',0x6d655c,x,2.964,.74,4.03,.174,1.946,0,.163);
}
function garage(g,finish){
  const {box}=g,c=0xe9dbc5;
  box('trim',ivory,4.22,1.285,.06,3.792,2.664,.132);
  box('trim',shadow,4.22,1.22,.114,3.482,2.445,.091);
  box('trim',c,4.22,1.211,.159,3.302,2.374,.052);
  for(let i=0;i<4;i++){
    const x=3.002+.812*i;
    for(let j=0;j<3;j++)box('trim',0xcab79c,x,.365+j*.583,.194,.674,.411,.029);
    box('gloss',0x38515a,x,2.084,.196,.668,.271,.025);
    box('trim',ivory,x,2.084,.214,.033,.271,.022);
  }
  box('trim',finish,4.22,.89,.225,.335,.049,.054);
  box('trim',ivory,4.22,2.656,.21,3.979,.173,.47);
}
function house(kit,q,index){
  const g=kit.frame(q),close=index<6,deep=q.h>5;
  const {box,face}=g;
  const [wall,side,roof,finish]=colors[q.paint];
  const h=q.h;
  g.pool(0,-4.6,21.42,15.3,.643);g.pool(-.88,.44,8.65,4.61,.55);
  box('brick',wall,0,h*.5,-4.6,13.48,h,9.2);
  box('trim',0x9c826b,0,.107,-4.6,13.51,.213,9.25);
  for(const s of [-1,1]){
    box('roof',roof,0,h+1.144,-4.6+s*2.546,14.38,.198,5.675,0,s*.421);
    const e=-4.6+s*5.14;
    box('trim',ivory,0,h-.048,e,14.38,.183,.106);
    box('trim',drip,0,h-.095,e-.261*s,14.28,.102,.536);
    const z=s>0?[0,-9.2]:[-9.2,0],x=s*6.754;
    face('trim',side,[[x,h-.02,z[0]],[x,h-.02,z[1]],[x,h+2.28,-4.6]]);
    if(close){
      const a=g.child(x,-4.6,s*Math.PI/2);
      for(const t of [-1,1]){
        a.box('trim',ivory,t*2.584,h+1.121,.438,5.726,.185,.123,0,0,-.418*t);
        for(let y=1.646;y<h-.49;y+=2.58)window24(a,t*2.304,y,1.181,1.383,finish,!kit.compact);
      }
      a.box('trim',ivory,0,h+.694,.052,.88,.525,.067);
      a.box('trim',shadow,0,h+.694,.1,.731,.416,.051);
      for(let k=0;k<3;k++)a.box('trim',ivory,0,h+.567+k*.124,.134,.759,.029,.074);
    }
  }
  box('trim',0x5a514b,0,h+2.344,-4.6,14.29,.121,.29);
  if(index%3!==2){
    const X=index%2===0?-4.366:3.679;
    box('brick',wall,X,h+1.444,-5.986,1.157,2.811,.742);
    box('trim',0x98846e,X,h+2.857,-5.986,1.384,.143,.961);
    box('trim',0x403937,X,h+3.001,-5.986,1.056,.188,.586);
  }
  for(const x of [-5.539,-3.684])window24(g,x,1.642,1.28,1.626,finish,close);
  if(!q.garage)for(const x of [2.36,4.824])window24(g,x,1.642,1.39,1.626,finish,close,close);
  if(deep)for(const x of [-4.78,-1.21,1.618,4.69])window24(g,x,4.246,1.386,1.514,finish,close,close&&(x<-4||x>4));
  if(close){
    for(const s of [-1,1]){
      box('trim',ivory,s*6.669,h*.495,.052,.142,h,.162);
      box('trim',drip,s*6.641,h*.485,.185,.081,h*.979,.087);
    }
    porch(g,finish,deep);if(q.garage)garage(g,finish);
    const rear=g.child(0,-9.2,Math.PI);
    for(const x of [-4.8,-2.1,2.2,4.79]){
      window24(rear,x,1.67,1.4,1.49,finish,true);
      if(deep)window24(rear,x,4.229,1.298,1.51,finish,!kit.compact);
    }
    rear.box('trim',ivory,0,1.117,.06,1.169,2.283,.163);
    rear.box('trim',finish,0,1.067,.136,1.02,2.107,.098);
    rear.box('gloss',0x34444b,0,1.503,.19,.777,.849,.043);
  }else{
    box('trim',ivory,-.88,1.273,.085,1.292,2.57,.165);
    box('trim',finish,-.88,1.222,.168,1.075,2.445,.057);
    box('roof',roof,-.88,2.813,.694,3.79,.226,1.698,0,.187);
    for(const s of [-1,1])box('trim',ivory,-.88+s*1.662,1.375,1.286,.145,2.75,.145);
  }
}
export function homesScene24(kit){homes24.forEach((q,j)=>house(kit,q,j))}
