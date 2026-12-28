import { words20 } from './i18n/canvas20.js';
// Flight director chart. Distances in metres and time from injection in seconds.
// No flight step, sim timer or persistent history. The solid portion is the
// elapsed PLAN. Only event fixes and the current ship are observations. MIT.
import { RE, RM, ENTRY, moon19 } from './lunar-dynamics19.js';
import { INJECTION_PHASE19 } from './lunar-window19.js';

const TAU=2*Math.PI, EARTH_SPIN=7.2921159e-5;
const white='#f4fbff', mint='#74e6cc', gold='#ffca66', blue='#72c7f8', dim='#abc6d6';
const dark='#061420', rule='#37576b', red='#ff977f', grid='#183445';
const mono='Consolas,"Roboto Mono",monospace', sans='Arial,sans-serif';
const valid=Number.isFinite, located=p=>p&&valid(p.t)&&valid(p.x)&&valid(p.y);
const norm=p=>Math.hypot(p.x,p.y);
const moon=p=>valid(p.mx)&&valid(p.my)?p:moon19({phase0:INJECTION_PHASE19,t:p.t});
const elapsed=t=>valid(t)&&t>=0?
  [Math.floor(t/3600),Math.floor(t/60)%60,Math.floor(t)%60].map(n=>String(n).padStart(2,'0')).join(':'):'—';
const number=(n,d=0)=>valid(n)?n.toFixed(d).replace(/\B(?=(\d{3})+(?!\d))/g,','):'—';
const qty=(n,u,d=0)=>valid(n)?number(n,d)+' '+u:'—';
const alt=h=>valid(h)&&Math.abs(h)<1000?qty(Math.abs(h)<.05?0:h,'m',1):qty(h/1000,'km',Math.abs(h)<1e6?1:0);
const phase={
  injection:'Injection',outbound:'Outbound coast',correction:'Course correction',closing:'Closing drift',
  trim:'Course trim',approach:'Lunar approach',capture:'Capture burn',orbit:'Lunar orbit',
  descent:'Powered descent',surface:'On the Moon',ascent:'Powered ascent',parking:'Parking orbit',
  transEarth:'Earth departure',flyby:'Outbound from Moon',inbound:'Earthbound',earthBrake:'Earth braking',
  entryCoast:'Entry coast',atmosphere:'Atmospheric flight',entry:'Entry interface',
  terminal:'Terminal gate',failed:'Flight stopped'
};
const eventName={...phase,cutoff:'Cutoff',correctionCutoff:'Correction cutoff',trimCutoff:'Trim cutoff',
  uncorrected:'No correction',perilune:'Closest pass',departure:'Lunar departure',escape:'Escape cutoff',
  touchdown:'Touchdown',brakeCutoff:'Brake cutoff',failed:'Flight limit'};
const titles={system:'Earth–Moon transfer',moon:'Lunar encounter',entry:'Earth return'};
const routeName=p=>p?.route==='land'?(p.site==='near'?'Near side':p.site==='far'?'Far side':'Lunar')+' landing':
  p?.route==='orbit'?'Lunar orbit':p?.route==='free'?'Free return':'Lunar mission';

function text(g,s,x,y,w,size,c=white,align='left',font=sans,weight=600){
  g.font=weight+' '+size+'px '+font;g.textBaseline='middle';g.textAlign=align;g.fillStyle=c;
  words20(g,'fillText',s,x,y,w);
}
function panel(g,x,y,w,h,fill,edge,r=14){
  g.beginPath();g.roundRect(x,y,w,h,r);g.fillStyle=fill;g.fill();
  if(edge){g.lineWidth=2;g.strokeStyle=edge;g.stroke();}
}
function line(g,c,n,x,y,u,v,dash=[]){
  g.beginPath();g.moveTo(x,y);g.lineTo(u,v);stroke(g,c,n,dash);
}
function stroke(g,c,n,dash=[]){
  g.lineWidth=n;g.strokeStyle=c;g.setLineDash(dash);g.stroke();g.setLineDash([]);
}
function circle(g,c,x,y,r,n=0){
  g.beginPath();g.arc(x,y,r,0,TAU);
  if(n)stroke(g,c,n);
  else {g.fillStyle=c;g.fill();}
}
function fix(g,x,y,actual,c=actual?white:gold){
  if(actual){circle(g,dark,x,y,8);circle(g,c,x,y,5);return;}
  g.beginPath();g.moveTo(x-7,y);g.lineTo(x,y-7);g.lineTo(x+7,y);g.lineTo(x,y+7);
  g.closePath();g.fillStyle=dark;g.fill();stroke(g,c,3);
}
function arrow(g,x,y,a,c,r){
  const dx=r*Math.cos(a),dy=r*Math.sin(a);
  g.beginPath();g.moveTo(x+dx,y+dy);g.lineTo(x-dx*.78-dy*.72,y-dy*.78+dx*.72);
  g.lineTo(x-dx*.35,y-dy*.35);g.lineTo(x-dx*.78+dy*.72,y-dy*.78-dx*.72);
  g.closePath();stroke(g,dark,4);g.fillStyle=c;g.fill();
}
function ship(g,p,heading){
  circle(g,dark,p.x,p.y,19);circle(g,mint,p.x,p.y,19,3);
  if(valid(heading))arrow(g,p.x,p.y,heading,white,14);
  else circle(g,white,p.x,p.y,7);
}
function inside(p){return p&&p.x>50&&p.x<905&&p.y>152&&p.y<635;}
function clip(g){
  g.save();g.beginPath();g.rect(31,136,891,512);g.clip();
}

// Split at the elapsed time, interpolating only the line in display space.
// A displaced live fix must never pull a forecast onto the ship.
function trace(g,points,time){
  let ahead=false,started=false,prev;
  const flush=()=>{if(started)stroke(g,ahead?gold:mint,4.5,ahead?[13,10]:[]);};
  g.beginPath();
  for(const p of points){
    if(!p){prev=null;continue;}
    if(!ahead&&p.t>time){
      if(prev&&prev.t<time){
        const f=(time-prev.t)/(p.t-prev.t);
        prev={x:prev.x+f*(p.x-prev.x),y:prev.y+f*(p.y-prev.y)};
        g.lineTo(prev.x,prev.y);
      }
      flush();ahead=true;g.beginPath();
      if(prev)g.moveTo(prev.x,prev.y);
    }
    if(prev)g.lineTo(p.x,p.y);else g.moveTo(p.x,p.y);
    prev=p;started=true;
  }
  flush();
}
function legend(g){
  line(g,gold,4.5,48,682,106,682,[12,9]);text(g,'Forecast',122,683,117,23,gold);
  line(g,mint,4.5,267,682,318,682);text(g,'Elapsed plan',334,683,150,23,mint);
  fix(g,522,682,true);text(g,'Event fix',541,683,112,23);
  ship(g,{x:707,y:682},-.45);text(g,'Ship velocity',739,683,163,23);
}
function mapFrame(g,lunar,k){
  text(g,(lunar?'MOON':'EARTH')+'  /  INERTIAL AXES',49,115,326,22,dim);
  text(g,'Symbols enlarged',400,115,205,22,dim);
  const km=lunar?1000:100000,len=km*1000*k;
  line(g,dim,3,635,114,635+len,114);
  for(const x of [635,635+len])line(g,dim,3,x,109,x,119);
  text(g,qty(km,'km'),903,115,903-646-len,22,white,'right',mono);
}
function orbital(g,m){
  const {p,s,path,events,time}=m,lunar=m.mode==='moon';
  const ox=lunar?474:672,oy=394,k=lunar?204/RM:1e-6;
  const project=q=>{
    if(!located(q))return null;
    const o=lunar?moon(q):null;
    return {x:ox+(q.x-(o?.mx??0))*k,y:oy-(q.y-(o?.my??0))*k,t:q.t};
  };
  const now=located(s)?project(s):null;
  const focus=valid(s?.t)?s:p;
  const body=focus&&moon(focus);
  mapFrame(g,lunar,k);
  clip(g);
  const spacing=(lunar?1e6:1e8)*k;
  for(let i=-6;i<=6;i++){
    line(g,grid,1,ox+i*spacing,138,ox+i*spacing,649);
    line(g,grid,1,31,oy+i*spacing,923,oy+i*spacing);
  }
  if(lunar){
    // The projected Moon has its physical radius. Its near-side indicator
    // turns with the current Earth direction, never with the camera.
    const r=RM*k,grad=g.createLinearGradient(ox-r,oy-r,ox+r,oy+r);
    grad.addColorStop(0,'#527684');grad.addColorStop(.6,'#233e51');grad.addColorStop(1,'#122c3c');
    circle(g,grad,ox,oy,r);circle(g,'#90afbd',ox,oy,r,2);
    circle(g,'#3e6073',ox,oy,r*.8,1.5);
    text(g,'MOON',ox-39,oy,110,30,white,'center');
    if(body){
      const a=Math.atan2(body.my,-body.mx),u=Math.cos(a),v=Math.sin(a);
      line(g,blue,4,ox+159*u,oy+159*v,ox+195*u,oy+195*v);
      arrow(g,ox+186*u,oy+186*v,a,blue,10);
      text(g,'To Earth',ox+100*u,oy+100*v,101,23,blue,'center');
    }
  }else{
    // Sample the ephemeris at each forecast time, not at a frozen epoch.
    g.beginPath();let first=true;
    for(const q of path){
      if(!located(q))continue;
      const b=moon(q),x=ox+b.mx*k,y=oy-b.my*k;
      if(first)g.moveTo(x,y);else g.lineTo(x,y);
      first=false;
    }
    stroke(g,'#609ab8',3,[3,8]);
    if(p?.t===0){
      const a=moon(p),x=ox+a.mx*k,y=oy-a.my*k;
      circle(g,blue,x,y,7,2);
      text(g,'Moon at injection',x+28,167,229,23,blue);
    }
    const gate=events.find(e=>e.kind==='entry');
    if(gate){
      const b=moon(gate),x=ox+b.mx*k,y=oy-b.my*k;
      circle(g,blue,x,y,7,2);
      text(g,'Moon at entry',x+28,619,229,23,blue);
    }
    circle(g,'#174569',ox,oy,RE*k);circle(g,blue,ox,oy,RE*k,2);
    circle(g,'#447a96',ox,oy,24,1.5);
    line(g,'#769fb4',2,ox+18,oy-18,744,320);
    text(g,'EARTH',750,314,146,26,blue);
    if(path.some(q=>q?.phase==='outbound'))text(g,'OUTBOUND',489,305,173,22,dim,'center');
    if(path.some(q=>q?.phase==='inbound'))text(g,'INBOUND',489,486,173,22,dim,'center');
    if(body){
      const x=ox+body.mx*k,y=oy-body.my*k,ty=Math.max(181,Math.min(607,y));
      line(g,'#82a5ba',2,222,ty,x-16,y);
      circle(g,white,x,y,RM*k);circle(g,white,x,y,12,2.5);
      text(g,valid(s?.t)?'MOON NOW':'MOON',48,ty,165,22,white);
    }
  }
  const points=path.map(project);
  if(lunar){
    // Avoid stroking about 90,000 invisible pixels of dashes in each XR
    // refresh. Keep one sample outside either side of the encounter.
    const near=q=>q&&Math.abs(q.x-ox)<500&&Math.abs(q.y-oy)<300;
    const i=points.findIndex(near);
    if(i>=0){
      let j=points.length-1;
      while(j>i&&!near(points[j]))j--;
      trace(g,points.slice(Math.max(0,i-1),j+2),time);
    }
  }else{
    trace(g,points,time);
    for(const f of ['inbound','outbound']){
      const i=path.findIndex((q,i)=>q?.phase===f&&points[i]&&Math.abs(points[i].x-500)<6);
      const z=points[i],v=points[i+1];
      if(z&&v)arrow(g,z.x,z.y,Math.atan2(v.y-z.y,v.x-z.x),z.t<=time?mint:gold,11);
    }
  }
  const encounter=events.find(e=>e.kind==='perilune'||e.kind==='orbit');
  const site=events.find(e=>e.kind==='touchdown');
  if(lunar&&encounter){
    const q=project(encounter);
    if(inside(q)){
      line(g,dim,2,202,oy-58,q.x-9,q.y);
      text(g,encounter.kind==='orbit'?'LUNAR ORBIT':'CLOSEST PASS',48,oy-76,182,22,dim);
      text(g,alt(encounter.moonAlt),48,oy-42,149,26,white,'left',mono);
    }
  }
  if(lunar&&site){
    const q=project(site);
    if(inside(q)){
      const right=q.x>ox,x=right?735:49;
      line(g,dim,2,right?x-5:x+151,218,q.x,q.y);
      text(g,'TOUCHDOWN',x,203,157,22,dim);
    }
  }
  const markers=lunar?[encounter,site]:[events.find(e=>e.kind==='injection'),encounter];
  for(const e of markers){
    const q=project(e);
    if(inside(q))fix(g,q.x,q.y,e.fix);
  }
  if(inside(now)){
    const a=moon(s);
    const vx=s.vx-(lunar?a.mvx:0),vy=s.vy-(lunar?a.mvy:0);
    ship(g,now,Math.hypot(vx,vy)>.01?Math.atan2(-vy,vx):null);
  }else if(now&&lunar){
    arrow(g,700,615,Math.atan2(now.y-oy,now.x-ox),mint,12);
    text(g,'Ship off chart',900,616,173,22,mint,'right');
  }
  g.restore();
}

// The final arc is too shallow to read on the transfer scale. For this
// profile unwrap the short inbound geocentric arc and remove Earth spin.
// It ends at the last calculated state. No coast beyond the handoff.
function entryProfile(g,m){
  const {events,path,s,time}=m;
  const brake=events.find(e=>e.kind==='earthBrake');
  const start=brake??path.find(q=>located(q)&&q.phase==='inbound'&&norm(q)-RE<=500000);
  const inbound=start?path.filter(q=>located(q)&&q.t>=start.t):[];
  if(inbound.length<2){
    text(g,'No Earth approach to plot',476,393,785,34,dim,'center');
    return;
  }
  const left=142,right=882,top=191,base=590;
  const arc=q=>RE*(Math.atan2(start.x*q.y-start.y*q.x,start.x*q.x+start.y*q.y)-EARTH_SPIN*(q.t-start.t));
  const range=arc(inbound.at(-1)),high=Math.max(norm(start)-RE,ENTRY-RE);
  if(!(range>0)){
    text(g,'Ground arc unavailable',476,393,785,34,dim,'center');
    return;
  }
  const sx=(right-left)/range,sy=(base-top)/high;
  const project=q=>({x:left+sx*arc(q),y:base-sy*(norm(q)-RE),t:q.t});
  text(g,'GROUND ARC FROM '+(brake?'BRAKE BURN':'APPROACH'),49,115,458,22,dim);
  text(g,'Vertical scale ×'+number(sy/sx,1),903,115,323,22,dim,'right');
  const gate=ENTRY-RE,level=base-gate*sy;
  g.fillStyle='#103348';g.fillRect(left,level,right-left,base-level);
  for(const h of [0,gate,high/2,high]){
    const y=base-sy*h;
    if(h!==gate&&Math.abs(y-level)<33)continue;
    line(g,h===gate?blue:rule,2,left,y,right,y,h===gate?[6,9]:[]);
    text(g,qty(h/1000,'km'),left-13,y,92,21,h===gate?blue:dim,'right',mono);
  }
  for(let i=0;i<=4;i++){
    const x=left+(right-left)*i/4;
    line(g,rule,1.5,x,top,x,base+8);
    text(g,qty(range*i/4000,'km'),x,621,140,21,dim,'center',mono);
  }
  text(g,'ATMOSPHERE',left+18,base-27,183,21,blue);
  trace(g,inbound.map(project),time);
  for(const e of events){
    if(!located(e)||e.t<start.t||e.t>inbound.at(-1).t)continue;
    const q=project(e);
    if(inside(q))fix(g,q.x,q.y,e.fix);
  }
  if(located(s)&&s.t>=start.t&&s.t<=inbound.at(-1).t){
    const q=project(s),r=norm(s),v=(s.x*s.vy-s.y*s.vx)/(r*r)-EARTH_SPIN;
    const dy=(s.x*s.vx+s.y*s.vy)/r;
    if(inside(q))ship(g,q,Math.atan2(-sy*dy,sx*RE*v));
  }else if(located(s))text(g,'Ship out of view',902,157,200,22,mint,'right');
}

function detail(e,p){
  switch(e.kind){
    case 'injection':return 'Δv '+qty(p?.tliDv,'m/s')+'   ·   '+qty(p?.burnTime,'s',1);
    case 'perilune':case 'orbit':case 'capture':case 'departure':case 'approach':
      return alt(e.moonAlt)+' above Moon';
    case 'touchdown':return 'Sink '+qty(e.sink,'m/s',2);
    case 'ascent':case 'transEarth':return qty(e.prop,'kg')+' propellant';
    case 'earthBrake':return alt(e.earthAlt)+'   ·   Δv '+qty(p?.brakeDv,'m/s');
    case 'entry':case 'terminal':case 'brakeCutoff':return alt(e.earthAlt)+'   ·   '+qty(Math.hypot(e.vx,e.vy),'m/s');
    case 'failed':return qty(e.prop,'kg')+' remaining';
    default:return '';
  }
}
function schedule(g,m){
  const {plan,s,events,mode,stale}=m;
  const live=valid(s?.t),next=s?.nextEvent;
  const note=stale?'Plan changed. Forecast unavailable':s?.reason||plan?.reason||s?.warning||plan?.warning;
  const list=mode==='entry'?['earthBrake','brakeCutoff','entry','terminal','failed']:
    mode==='moon'?(plan?.route==='free'?['approach','perilune','departure','failed']:
      ['orbit','touchdown','ascent','transEarth','failed']):
    ['injection','perilune','orbit','touchdown','entry','failed'];
  const rows=events.filter(e=>list.includes(e.kind));
  if(rows.length>4)rows.splice(rows.length-2,rows.length-4);
  text(g,live?'FLIGHT PHASE':'PLANNED START',977,119,421,22,dim);
  text(g,live?(phase[s.phase]??'Awaiting telemetry'):m.p?'Injection':'No trajectory',976,161,424,35,white);
  const cue=next&&!s.done?'Next   '+(eventName[next.kind]??'Event')+'   −'+elapsed(s.eta):
    s?.done?s.success?'Flight director handoff':'Flight stopped':
    live?'No next event':plan?.ok===false?'Departure unavailable':'Forecast only';
  text(g,cue,977,206,423,25,s?.done&&!s.success||plan?.ok===false?red:mint);
  line(g,rule,2,977,238,1397,238);
  text(g,'EVENTS',978,269,145,22,dim);
  text(g,'T+  h:mm:ss',1398,269,248,22,dim,'right',mono);
  for(const [i,e] of rows.entries()){
    const y=317+i*81,c=e.kind==='failed'?red:e.fix?mint:gold;
    fix(g,987,y,e.fix,c);
    text(g,eventName[e.kind]??'Event',1008,y,225,25,c);
    text(g,elapsed(e.t),1398,y,157,26,white,'right',mono);
    text(g,stale?qty(e.prop,'kg')+' recorded':detail(e,plan),1008,y+32,389,22,dim,'left',mono);
  }
  line(g,rule,2,977,633,1397,633);
  const last=events.at(-1)?.kind;
  const end=last==='entry'?'Ends at the entry interface':last==='terminal'?'Ends at the airborne gate':
    last==='failed'?'Predicted flight limit':'No return prediction';
  text(g,note||end,977,674,421,24,note?red:dim);
}
function instruments(g,m){
  const {s,p,mode}=m,q=valid(s?.t)?s:p,lunar=mode==='moon';
  const b=located(q)?moon(q):null;
  const earth=q?.earthAlt??(located(q)?norm(q)-RE:NaN);
  const moonAlt=q?.moonAlt??(b?Math.hypot(q.x-b.mx,q.y-b.my)-RM:NaN);
  const speed=lunar?q?.moonSpeed??Math.hypot(q?.vx-b?.mvx,q?.vy-b?.mvy):
    q?.earthSpeed??Math.hypot(q?.vx,q?.vy);
  const agl=lunar&&valid(q?.groundAlt)&&moonAlt<10000;
  const pairs=[['EARTH ALT',alt(earth)],[agl?'WHEEL HEIGHT':'MOON ALT',alt(agl?q.groundAlt:moonAlt)],
    [lunar?'MOON REL SPEED':'EARTH SPEED',qty(speed,'m/s',speed<100?1:0)],
    ['PROPELLANT',qty(q?.prop,'kg')],['Δv USED',qty(q?.dv,'m/s',1)]];
  for(const [i,[label,n]] of pairs.entries()){
    const x=50+i*279;
    if(i)line(g,rule,2,x-25,749,x-25,807);
    text(g,label,x,756,236,22,dim);
    text(g,n,x,796,237,32,i===3?mint:white,'left',mono,700);
  }
}
function chartModel(plan,s,mode){
  const stale=!!s&&!!plan&&['route','site','epoch','entryMode','bias','correct'].some(key=>
    s[key]!=null&&plan[key]!=null&&s[key]!==plan[key]);
  const path=stale?[]:plan?.path??[],p=path.find(located);
  const fixes=new Map((s?.events??[]).filter(located).map(e=>[e.kind,e]));
  const events=(stale?[]:plan?.events??[]).filter(located).map(e=>{
    const actual=fixes.get(e.kind);
    if(actual)fixes.delete(e.kind);
    return actual?{...actual,fix:true}:e;
  });
  for(const e of fixes.values())events.push({...e,fix:true});
  return {plan,s,p,path,events,mode,stale,time:valid(s?.t)?s.t:-Infinity};
}

// Supply a planLunar19 projection and, once flying, a readLunar19 snapshot.
// The host owns elapsed time, hold state, input and mode switching.
export function drawChart19(g,{plan,snapshot,mode='system',width=1440,height=840,paused=false}={}){
  if(!valid(width)||!valid(height)||width<=0||height<=0)return;
  if(!Object.hasOwn(titles,mode))mode='system';
  const m=chartModel(plan,snapshot,mode),s=m.s,live=valid(s?.t);
  const status=s?.done?(s.success?'AT GATE':'STOPPED'):!live?(plan?.ok===false?'BLOCKED':'PREVIEW'):
    paused||s.paused?'PAUSED':'LIVE';
  const accent=s?.done&&!s.success||!live&&plan?.ok===false?red:status==='LIVE'||status==='AT GATE'?mint:gold;
  const k=Math.min(width/1440,height/840);
  g.save();
  try{
    g.clearRect(0,0,width,height);
    g.translate((width-k*1440)/2,(height-k*840)/2);g.scale(k,k);
    g.lineJoin=g.lineCap='round';g.setLineDash([]);
    const grad=g.createLinearGradient(0,0,1250,840);
    grad.addColorStop(0,'#143347');grad.addColorStop(.55,'#091b29');grad.addColorStop(1,'#102c3c');
    panel(g,2,2,1436,836,grad,'#597a8d',26);
    circle(g,mint,54,45,17,3);circle(g,mint,54,45,5);circle(g,gold,68,35,6);
    text(g,titles[mode],94,46,430,37,white);
    text(g,routeName(s??plan).toUpperCase(),914,46,364,25,mint,'right');
    panel(g,963,24,151,43,accent,null,9);
    text(g,status,1038,47,135,23,dark,'center',sans,800);
    text(g,'T+ '+elapsed(live?s.t:m.p?.t),1400,47,265,34,white,'right',mono);
    panel(g,25,87,905,626,dark,rule);
    panel(g,951,87,464,626,'#0b1e2d',rule);
    line(g,rule,2,40,653,914,653);
    if(!m.p)text(g,m.stale?'Awaiting updated plan':'Trajectory unavailable',477,389,812,35,dim,'center');
    else if(mode==='entry')entryProfile(g,m);
    else orbital(g,m);
    legend(g);schedule(g,m);instruments(g,m);
  }finally{g.restore();}
}
