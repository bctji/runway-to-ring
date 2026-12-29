import {p22} from './pilot22-labels.js';
import {ink20} from './xr-text20.js';
import {drawEntry20} from './xr-language20.js';
// One seat-relative plane serves the flight panel, mission controls and chart.
// Both eyes use the same pixels and simulated instant. No time advances here.
import {PANEL,surfaceHit} from './xr-seat.js';
import {heldReason} from './xr-pilot08.js';
import {elapsed19,label19} from './expedition19.js';

const BACK=15;
const actions=new Set(['fuel','depart','normal','fast','start','entry','run']);
// A new headset session normally starts on Pad 2. Do not replace this
// aircraft while the player is away from the controls or reviewing a stop.
export function resumeLunar19(op){
  const m=op?.m;
  if(!m)return false;
  if(m.owns||m.staging||m.fueling)return true;
  return !!(op.open&&m.ctxReady&&!op.freight?.remote&&(m.ok||m.log?.length&&m.core.ret?.stopped));
}
export function lunarTile19(i){
  if(i===BACK)return {x:1066,y:24,w:344,h:89};
  return {x:30+464*(i%3),y:283+124*Math.floor(i/3),w:452,h:111};
}
export function lunarHit19(o,d){
  const hit=surfaceHit(o,d,PANEL);
  if(!hit)return null;
  for(let i=0;i<=BACK;i++){
    const {x,y,w,h}=lunarTile19(i);
    if(hit.x>=x&&hit.x<x+w&&hit.y>=y&&hit.y<y+h)return {...hit,index:i,lunar:true};
  }
  return {...hit,index:-1,lunar:true};
}
export function interruptLunar19(op){
  if(!op?.m)return;
  cancelConfirm19(op);
  if(op.interrupt){op.interrupt();return;}
  op.accelerate=false;
  op.m.running=false;
}
// A confirmation must be a fresh second press in one uninterrupted panel visit.
function cancelConfirm19(op){
  op.warned=null;op.m.confirm=false;
}
export function lunarLock19(xr){
  if(!xr.left?.axes||!xr.right?.axes)return 'Both controllers needed. Restore tracking to continue.';
  return heldReason(xr.left,xr.right,true,'lunar')||
    (!xr.left.ray||!xr.right.ray?'Restore both controller pointers to continue.':'');
}

// All accepted changes originate at the shared action handler. Only one
// fresh edge, including when two triggers arrive on the same frame.
export function pressLunar19(xr,L,R,now){
  const op=xr.ctx.moon19,m=op.m;
  const hit=(R.trigger?xr.right:L.trigger?xr.left:null)?.hit;
  if(R.secondary||L.secondary||hit?.lunar&&hit.index===BACK)cancelConfirm19(op);
  if(op.lab22){
    if(L.secondary)xr.dispatch('center',now);
    else if(R.secondary||hit?.lunar&&hit.index===BACK){op.act(op.labChart?'nav-show':'nav-close');xr.note=''}
    else if(!op.labChart&&hit?.lunar&&hit.index>=0&&!lunarLock19(xr)){
      const key=op.panel().keys[hit.index];if(key?.enabled)op.act(key.id)
    }return
  }
  if(!m.owns&&op.review){
    if(L.secondary)xr.dispatch('center',now);
    else if(R.secondary||hit?.lunar&&hit.index===BACK){op.act('map');xr.note='';}
    return;
  }
  if(R.secondary){xr.dispatch(xr.menu?'resume':'panel',now);return;}
  if(L.secondary){xr.dispatch('center',now);return;}
  if(!xr.menu){
    const id=R.primary?'next':L.primary?'camera':R.thumb?'run':'';
    if(id)xr.message(op.act(id),now);
    return;
  }
  if(!hit?.lunar||hit.index<0)return;
  if(hit.index===BACK){
    if(m.owns)xr.dispatch('resume',now);
    else{xr.moonPage=false;xr.note='';}
    return;
  }
  const key=op.panel().keys[hit.index];
  if(!key?.enabled)return;
  const {id}=key;
  if(id==='off'){
    if(!m.owns){xr.moonPage=false;xr.note='';}
    return;
  }
  const lock=lunarLock19(xr);
  if(lock){xr.message(lock,now);return;}
  const msg=op.act(id);
  if(op.lastOK){
    if(xr.ctx.moon21?.active||xr.ctx.pilot22?.active)return;
    if(id==='end'&&!m.owns){
      xr.moonOwned=xr.moonPage=xr.wasAirborne=false;
      xr.outcome=null;xr.reset(msg||'Flight ended');return;
    }
    if(actions.has(id)||m.owns&&(id==='camera'||id==='map')){
      if(id==='start'){xr.outcome=null;xr.wasAirborne=false;}
      xr.dispatch('resume',now);
    }
  }
  xr.message(msg,now);
}

const mint='#86edda',sky='#84cdfb',gold='#ffd177',white='#f6fbff',dim='#bacfdc';
const dark='#081824',edge='#456479',warn='#ff9c85';
const mono='Consolas, "Roboto Mono", monospace',sans='Arial, sans-serif';
function text(g,s,x,y,size,width,color=white,face=sans,weight=600,align='left'){
  g.font=weight+' '+size+'px '+face;g.fillStyle=color;
  g.textAlign=align;g.textBaseline='middle';ink20(g,s,x,y,width);
}
function box(g,x,y,w,h,bg,stroke,r=13){
  g.beginPath();g.roundRect(x,y,w,h,r);
  g.fillStyle=bg;g.fill();
  if(stroke){g.strokeStyle=stroke;g.lineWidth=2;g.stroke();}
}
function drawKey(g,key,i,hover){
  const {x,y,w,h}=lunarTile19(i),{enabled,id,name,sub}=key;
  const hot=enabled&&hover.includes(i),accent=actions.has(id),quit=id==='end';
  const border=hot?gold:!enabled?'#2a4251':quit?warn:accent?mint:edge;
  const fill=hot?gold:!enabled?'#101f2c':quit?'#462634':accent?'#164447':'#16364c';
  const title=hot?dark:!enabled?'#89a4b5':quit?warn:accent?mint:white;
  box(g,x,y,w,h,fill,border);
  text(g,name,x+20,y+h*.32,31,w-40,title,sans,700);
  text(g,sub,x+20,y+h*.71,24,w-40,hot?dark:enabled?'#d3ecfa':'#8ca5b7');
}

export function lunarPanel19(op,xr,waiting){
  const p=op.panel(),lock=lunarLock19(xr),owns=op.m.owns;
  return {...p,owns,lock,notice:waiting||lock||xr.note||p.note,
    keys:p.keys.slice(0,BACK).map(key=>({...key,enabled:!!key.enabled&&!lock&&!(owns&&key.id==='off')}))};
}
export function drawLunarPanel19(g,p,hover,op){
  g.clearRect(0,0,1440,1024);
  if(op.lab22&&op.labChart){
    box(g,4,0,1432,126,'#0b2133','#688a9e',20);
    text(g,p.title,40,55,32,587,mint,mono);
    text(g,p22('labHint'),40,99,20,782,dim);
    drawKey(g,{id:'nav-show',name:p22('labBack'),sub:'',enabled:true},BACK,hover);
    g.save();try{g.translate(0,142);op.chart(g,1440,840)}finally{g.restore()}
    return
  }
  if(!p.owns&&op.review){
    box(g,2,2,1436,128,'#0b2133','#688a9e',20);
    text(g,op.m.result?'LUNAR   /   FLIGHT LOG':'LUNAR   /   PREVIEW',32,64,30,474,mint,mono);
    text(g,'B    Return to the planner',515,64,26,510,white);
    drawKey(g,{id:'map',name:'LUNAR PANEL',sub:'Back to planning',enabled:true},BACK,hover);
    g.save();
    try{g.translate(0,145);op.chart(g,1440,755);}finally{g.restore();}
    drawEntry20(g,'lunar',hover.includes('language-open'));
    return;
  }
  const grad=g.createLinearGradient(0,0,1440,1024);
  grad.addColorStop(0,'#163c50');grad.addColorStop(.52,'#091a29');grad.addColorStop(1,'#102638');
  box(g,2,2,1436,1020,grad,'#688a9e',28);
  text(g,'LUNAR',32,48,29,135,mint,mono,700);
  text(g,p.title,192,48,36,846,white,sans,700);
  text(g,p.sub+'    /    Paused',33,96,26,1006,dim);
  drawKey(g,op.lab22?{id:'nav-close',name:p22('returnLab'),sub:p22('labBack'),enabled:true}:p.owns?{id:'view',name:'RETURN TO VIEW',sub:'B   Close panel',enabled:!p.lock}:
    {id:'off',name:'FLIGHT PANEL',sub:'Back to controls',enabled:true},BACK,hover);
  box(g,30,132,1380,92,'#081d2c','#31526a');
  p.heads.slice(0,4).forEach(([k,v],i)=>{
    const x=50+345*i;
    text(g,k,x,157,21,304,sky,mono);
    text(g,v,x,196,32,304,white,mono,700);
  });
  text(g,p.notice,33,254,26,1370,p.lock?warn:gold);
  p.keys.forEach((key,i)=>drawKey(g,key,i,hover));
  text(g,op.lab22?p22('labHint'):p.owns?'A   Next event      X   Camera      Right stick click   Play / pause':
    'Aim with either controller and squeeze the index trigger',31,936,26,986,white,sans);
  text(g,op.lab22?p22('labBack'):'B   Return to view      ·      Y   Recenter seat',31,980,25,986,mint);
  drawEntry20(g,'lunar',hover.includes('language-open'));
}

const number=(v,d=0)=>Number.isFinite(v)?(Math.abs(v)<.5*10**-d?0:v).toFixed(d):'—';
const altitude=h=>Math.abs(h)<1000?number(h,1)+' m':number(h/1000,h<1e6?1:0)+' km';
export function drawLunarStrip19(g,m,note){
  const r=m.result||{},wait=m.wait>0,lunar=r.moonAlt<r.earthAlt;
  const ground=lunar&&Number.isFinite(r.groundAlt)&&r.moonAlt<10000;
  const phase=wait?'Departure window':label19(r.phase)||'Lunar flight';
  const status=m.lost?'STOPPED':r.done?'AT GATE':m.running?number(m.rateNow())+'×':'PAUSED';
  const next=wait?'Injection':label19(r.nextEvent?.kind);
  const cue=m.lost?(r.reason||m.message||'B   Review flight'):r.done?'B   Select Earth entry':
    next?next+'  −'+elapsed19(wait?m.wait:r.eta):'';
  g.clearRect(0,0,1060,162);
  box(g,1,1,1058,160,'rgba(5,20,32,.94)','#567991',18);
  text(g,phase,22,31,29,290,mint);
  text(g,status,325,31,25,140,m.lost?warn:gold,mono);
  text(g,r.done||m.lost?cue:note||cue,1038,31,25,550,white,sans,600,'right');
  const height=ground?r.groundAlt:lunar?r.moonAlt:r.earthAlt;
  const speed=ground?r.moonRadial:lunar?r.moonSpeed:r.earthSpeed;
  text(g,(ground?'WHEELS  ':lunar?'MOON  ':'EARTH  ')+altitude(height),22,81,25,269,white,mono);
  text(g,(ground?'V/S  ':'')+number(speed,Math.abs(speed)<100?1:0)+' m/s',307,81,25,213,white,mono);
  text(g,'FUEL  '+number(r.prop)+' kg',542,81,25,249,mint,mono);
  text(g,(wait?'T− ':'T+ ')+elapsed19(wait?m.wait:r.t),1038,81,25,226,white,mono,600,'right');
  text(g,'A   Next event       X   Camera       Right stick click   '+(m.running?'Pause':'Play')+'       B   Controls',22,130,24,1016,sky);
}
