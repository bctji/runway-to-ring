// Web 31. One physical surface and one set of actions for either eye or hand.
// The desktop flight-history model owns every selection and simulation change.
import {locale} from './i18n/index.js';
import {w31,time31,kind31} from './words31.js';
import {w24} from './district24-words.js';
import {ink20} from './xr-text20.js';
import {PANEL,surfaceHit,pointing,pressEdges,seatOrigin} from './xr-seat.js';
import {readLanguage20,drawEntry20,languageHit20} from './xr-language20.js';

const words={
  hold:['Release both grips and center the sticks','松开两侧握把并将摇杆回中','Suelta los agarres y centra los mandos'],
  link:['Check controller tracking and release the buttons','检查控制器跟踪并松开按键','Comprueba el seguimiento y suelta los botones'],
  arm:['Release the buttons before continuing','继续前请松开按键','Suelta los botones para continuar'],
  step:['Aim to seek   ·   Left stick ±0.02 s   ·   Right stick ±1 s','指向时间轴定位   ·   左摇杆 ±0.02 秒   ·   右摇杆 ±1 秒','Apunta a la barra   ·   Izquierda ±0,02 s   ·   Derecha ±1 s'],
  hands:['Right grip to steer   ·   Left grip for power   ·   B to pause','右握把操纵   ·   左握把控制推力   ·   B 暂停','Agarre derecho para dirigir   ·   Izquierdo para potencia   ·   B para pausar'],
  aim:['Aim and squeeze the trigger','瞄准并按下扳机','Apunta y pulsa el gatillo'],
  resume:['B   Resume','B   继续','B   Continuar'],
  playback:['Replay   ·   B   Pause     Y   View','回放   ·   B   暂停     Y   视角','Repetición   ·   B   Pausa     Y   Vista'],
};
export const boxWord31=id=>words[id]?.[locale()==='zh-Hans'?1:locale()==='es'?2:0]??w31(id);
export const owner31=b=>kind31(b.take?.kind||'pilot')+'   ·   B   '+w31('pause');
const clamp=x=>Math.max(0,Math.min(1,x));
const aim=(id,x,y,w,h,enabled=true)=>({id,x,y,w,h,enabled});
export const panel31=b=>!!(b?.active&&(!b.flying||b.busy||b.paused));
const resumable=(b,v)=>{
  const fly=v.rows?.find(r=>r.id==='fly');
  return b.flying&&!b.busy&&(fly?fly.enabled!==false:b.reviewing&&!b.take?.done);
};

export function boxTargets31(v) {
  const a=[aim('leave31',978,26,200,84),aim('close',1194,26,208,84)];
  if(v.slider){
    a.push(aim('prevTick',39,189,117,90),aim('nextTick',1284,189,117,90),
      aim('seek',188,185,1064,98,Number.isFinite(v.slider.value)));
  }
  const rows=v.rows?.slice(0,9)||[],n=rows.length>6?3:rows.length>1?2:1;
  const top=(v.slider?303:200)+(v.metrics?.length?78:0),lines=Math.ceil(rows.length/n),gap=16,w=(1362-gap*(n-1))/n;
  const height=Math.min(207,(842-top-gap*(lines-1))/Math.max(1,lines));
  for(const [i,item] of rows.entries()){
    const count=Math.min(n,rows.length-Math.floor(i/n)*n);
    a.push({...aim(item.id,39+(n-count)*(w+gap)/2+(w+gap)*(i%n),top+Math.floor(i/n)*(height+gap),
      w,height,item.enabled!==false),item});
  }
  return a;
}
export function boxHit31(o,d,v,language=false) {
  const hit=surfaceHit(o,d,PANEL);
  if(!hit)return null;
  const languageID=languageHit20(hit,language,'box31');
  if(languageID||language)return {...hit,id:languageID};
  const b=boxTargets31(v).find(r=>r.enabled&&hit.x>=r.x-(r.id==='seek'?12:0)&&
    hit.x<r.x+r.w+(r.id==='seek'?12:0)&&hit.y>=r.y&&hit.y<r.y+r.h);
  return {...hit,id:b?.id||null,fraction:b?.id==='seek'?clamp((hit.x-b.x)/b.w):null};
}

const ink='#eef8ff',mint='#70eed7',gold='#ffd18e',sky='#b4d1e3',dark='#081d2d';
function card(g,{x,y,w,h},fill,edge){
  g.beginPath();g.roundRect(x,y,w,h,15);g.fillStyle=fill;g.fill();
  if(edge){g.strokeStyle=edge;g.lineWidth=2.5;g.stroke()}
}
function text(g,s,x,y,w,size,color,align='left'){
  g.fillStyle=color;g.font='700 '+size+'px Arial, sans-serif';g.textAlign=align;g.textBaseline='middle';
  ink20(g,s,x,y,w,false);
}
function lines(g,s,x,y,w,size,color){
  const words=String(s||'').trim();
  g.font='700 '+size+'px Arial, sans-serif';
  if(!g.measureText||g.measureText(words).width<=w)return text(g,words,x,y,w,size,color);
  const items=words.includes(' ')?words.split(' '):Array.from(words),join=words.includes(' ')?' ':'';
  let split=1,error=Infinity;
  for(let i=1;i<items.length;i++){
    const d=Math.abs(items.slice(0,i).join(join).length-words.length/2);
    if(d>=error)break;
    split=i;error=d;
  }
  text(g,items.slice(0,split).join(join),x,y-size*.57,w,size,color);
  text(g,items.slice(split).join(join),x,y+size*.57,w,size,color);
}
function pointer(g,x,y,color){g.fillStyle=color;g.beginPath();g.arc(x,y,13,0,Math.PI*2);g.fill()}

export function drawBox31(g,b,v,hot,fraction,notice){
  g.clearRect(0,0,1440,1024);
  card(g,{x:2,y:2,w:1436,h:1020},'#0b2031','#608298');
  text(g,v.title||w31('history'),42,69,622,46,mint);
  drawEntry20(g,'box31',hot==='language-open');
  text(g,v.subtitle||'',42,148,1356,31,ink);
  if(v.metrics?.length){
    const y=v.slider?297:188,span=1362/v.metrics.length;
    for(const [i,[label,value]] of v.metrics.entries()){
      const x=39+i*span;
      card(g,{x:x+2,y,w:span-4,h:68},'#071926');
      text(g,label,x+span/2,y+18,span-22,22,sky,'center');
      text(g,value,x+span/2,y+48,span-22,26,mint,'center');
    }
  }
  for(const t of boxTargets31(v)){
    const over=t.id===hot&&t.enabled;
    if(t.id==='seek'){
      const value=Number.isFinite(v.slider.value)?clamp(v.slider.value):0,at=t.x+t.w*value;
      text(g,v.slider.label||'',720,207,t.w-402,30,over?gold:ink,'center');
      card(g,{x:t.x,y:248,w:t.w,h:13},'#34596e');
      if(value>0)card(g,{x:t.x,y:248,w:at-t.x,h:13},mint);
      const span=b.row?.last-b.first;
      if(span>0){
        text(g,time31(b.first),t.x,207,195,24,sky);
        text(g,time31(b.row.last),t.x+t.w,207,195,24,sky,'right');
        let last=-8;
        for(const {tick,id} of b.row?.data?.events||[]){
          if(tick<b.first||tick>b.row.last)continue;
          const x=t.x+(tick-b.first)/span*t.w;
          if(x-last<6)continue;
          card(g,{x:x-2,y:266,w:5,h:11},id==='impact'?'#ff8e73':gold);last=x;
        }
      }
      pointer(g,at,254,ink);
      if(over&&Number.isFinite(fraction))pointer(g,t.x+clamp(fraction)*t.w,254,gold);
      continue;
    }
    const row=t.item,main=t.enabled&&row?.main,up=main||over;
    const fg=up?dark:t.enabled?ink:'#92a9b9';
    card(g,t,over?gold:main?mint:t.enabled?'#15364c':'#0b1925',up?'#efffff':t.enabled?'#53768a':'#1e4054');
    const y=t.y+t.h/2;
    if(!row){
      const key=t.id==='close'?w31(resumable(b,v)?'back':'close'):t.id==='leave31'?w24('leave'):t.id==='prevTick'?'−1':'+1';
      text(g,key,t.x+t.w/2,y,t.w-22,32,fg,'center');
    }else{
      const detail=row.id==='fly'?'B':row.id==='view'?'':row.detail;
      lines(g,row.label,t.x+24,y-(detail?31:0),t.w-48,33,fg);
      if(detail)lines(g,detail,t.x+24,y+36,t.w-48,25,up?'#173d51':sky);
    }
  }
  const help=v.note===w31('input')?boxWord31('hands'):String(v.note||'').replace(w31('ratesHint'),'').trim();
  lines(g,notice||help,42,898,1356,29,notice?gold:ink);
  text(g,boxWord31(v.slider?'step':b.flying&&!b.reviewing?'hands':'aim'),42,978,880,28,sky);
  text(g,'Y   '+w24('center')+'     '+(resumable(b,v)?boxWord31('resume'):'B  ·  '+boxWord31('back')),
    1398,978,455,27,mint,'right');
}

export function playback31(panel,b,now){
  const key=[locale(),b.tick,b.row?.id].join('|');
  if(panel.mode==='box31-play'&&(panel.key===key||now-panel.last<80))return;
  const {mesh,g,map}=panel.hud;
  panel.mode='box31-play';panel.key=key;panel.last=now;
  mesh.position.y=-.57;mesh.scale.setScalar(1);
  g.clearRect(0,0,1060,162);
  card(g,{x:62,y:34,w:936,h:93},'rgba(5,21,33,.92)',sky);
  text(g,boxWord31('playback'),94,81,595,32,mint);
  const gap=b.separation?.(),show=Number.isFinite(gap);
  text(g,'T '+(b.tick/50).toFixed(2)+' s',962,show?63:81,249,30,ink,'right');
  if(show)text(g,'Δ '+gap.toFixed(1)+' m',962,101,249,27,gold,'right');
  map.needsUpdate=true;
}
function release(x){
  x.cancelViewPress();x.touch.cancel(x);
  x.languagePage=x.languageRelease=false;
  x.left=x.right=null;x.lastRead=undefined;
  x.blocked=new Set(['left','right']);
}
export function leaveBox31(x){
  x.boxInput31=null;release(x);x.menu=true;
  Object.assign(x.ctx.state,{warp:0,running:0,debt:0,skipping:false});
}

// No transfer until a fresh centered sample. Ignore edges that survive a
// page change, returning tracking, or a switch back to the seated pilot.
function resting(h){
  return h?.ray&&!h.rawSqueeze&&!h.squeeze&&!h.primary&&!h.secondary&&!h.thumb&&!h.trigger&&
    Math.hypot(...h.axes)<=.14&&[0,1,3,4,5].every(i=>{
      const key=h.source?.gamepad?.buttons?.[i];
      return key&&!key.pressed&&(key.value==null||Number.isFinite(key.value)&&key.value>=0&&key.value<=.08)
    });
}
function clearGrip(h){
  const b=h?.source?.gamepad?.buttons?.[1];
  return h?.ray&&!h.rawSqueeze&&!h.squeeze&&b&&!b.pressed&&
    (b.value==null||Number.isFinite(b.value)&&b.value>=0&&b.value<=.08)&&Math.hypot(...h.axes)<=.14;
}
export function readBox31(x,frame,now){
  const b=x.ctx.box31;
  if(!b?.active){
    if(!x.boxInput31)return false;
    leaveBox31(x);return true;
  }
  const panel=panel31(b),manual=!panel&&!b.reviewing;
  if(manual&&x.ctx.pilotHost30?.running){
    // The flight host samples both hands once and takes over from here.
    if(x.boxInput31){
      const host=x.ctx.pilotHost30;
      host.xrTime=undefined;host.leftHand=host.rightHand=null;host.armed=false;
      x.boxInput31=null;
    }
    return false;
  }
  const previous=x.boxInput31;
  const state=x.boxInput31??={armed:false,drag:null};
  const oldL=x.left,oldR=x.right,was=x.lastRead;
  x.lastRead=now;x.menu=panel;
  x.sample(frame,false);
  const l=x.left,r=x.right;
  const lost=(a,h)=>a&&(a.source!==h?.source||a.ray&&!h?.ray);
  const reset=previous&&(lost(oldL,l)||lost(oldR,r)||now<was||now-was>500);
  if(reset||!x.pose||x.pose.emulatedPosition||x.session?.visibilityState!=='visible'||(!l?.ray&&!r?.ray)||
      (!panel&&(!l?.ray||!r?.ray))||manual){
    if(!state.lost)b.interrupt();
    state.lost=true;state.drag=null;state.armed=false;state.prompt='link';x.menu=true;
    x.languagePage=x.languageRelease=false;
    return true;
  }
  state.lost=false;
  // The paused list still admits a single hand. Adding the missing one
  // invalidates that arming sample on BOTH hands. B may already be held
  // on the controller whose pose the headset never lost.
  if((l?.ray&&!oldL?.ray)||(r?.ray&&!oldR?.ray)){
    state.armed=false;state.drag=null;
  }
  const v=panel?b.view():null;
  const section=panel?(v.page||'menu')+(b.busy?'#wait':''):'#play';
  if(state.section!==section){
    state.section=section;state.armed=false;state.drag=null;
  }
  if(v)for(const h of [l,r])if(h?.ray)h.hit=boxHit31(h.ray.pos,pointing(h.ray.quat),v,x.languagePage);
  if(!state.armed){
    state.armed=(!l||resting(l))&&(!r||resting(r));
    state.prompt=state.armed?'':([l,r].some(h=>h&&!clearGrip(h))?'hold':'arm');
    return true;
  }
  const L=pressEdges(oldL,l),R=pressEdges(oldR,r);
  const act=(id,fraction)=>{
    if(id!=='seek'){state.armed=false;state.drag=null}
    b.act(id,fraction);
    if(!b.active)leaveBox31(x);
    else x.menu=panel31(b);
  };
  if(!panel){
    if(R.secondary)act('pause');
    else if(L.secondary)act('view');
    return true;
  }
  if(readLanguage20(x,L,R,l?.hit?.id,r?.hit?.id)){
    state.drag=null;return true;
  }
  // A scrub belongs to one ray. A second trigger cannot turn that
  // drag into flight authority, and one physical chord is never two taps.
  if(state.drag){
    const h=[l,r].find(q=>q?.source===state.drag.source&&q.trigger);
    if(!h){state.drag=null;state.armed=false}
    else if(h.hit?.id==='seek'&&h.hit.fraction!==state.drag.value){
      state.drag.value=h.hit.fraction;act('seek',state.drag.value);
    }
    return true;
  }
  const clicked=R.trigger?r:L.trigger?l:null;
  const id=R.secondary?(resumable(b,v)?'fly':'close'):L.secondary?'center':clicked?.hit?.id;
  if(id){
    if(id==='leave31'){state.armed=false;x.end()}
    else if(id==='center'){
      x.origin=seatOrigin(x.pose.transform);state.armed=false;state.drag=null;
    }else if(['fly','pilot','crew','guard','original'].includes(id)&&(!clearGrip(l)||!clearGrip(r))){
      state.prompt=l?.ray&&r?.ray?'hold':'link';state.armed=false;state.drag=null;
    }else if(id==='seek'){
      const t=clicked.hit.fraction;
      state.drag={source:clicked.source,value:t};act('seek',t);
    }else act(id);
  }else if(v.slider&&Math.abs(l?.axes[0]||0)>.47){
    act(l.axes[0]<0?'prevTick':'nextTick');
  }else if(v.slider&&Math.abs(r?.axes[0]||0)>.47&&b.row?.last>b.first){
    const target=b.tick+(r.axes[0]<0?-50:50);
    state.armed=false;act('seek',clamp((target-b.first)/(b.row.last-b.first)));
  }
  return true;
}
