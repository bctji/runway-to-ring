// Presentation consumes only the public hull observations and actor telemetry.
// Never retain a training choice or infer a repair from elapsed wall time.
import {words25,refusal25} from './service25-ui-words.js';

const names=('version tick enabled eligible alert op actor elapsedMs targetMs seals calKits tileReport tileTick '+
  'tileActor sensorReport sensorTick sealTick calTick startedTick lastOp lastTick spentMs').split(' ');
export const cases25=['start-0','start-1','start-2','start-3','start-blind'];
export const tools25=['drone','walk','home','camera','kit','lamp','aim','cancel','scan','probe','seal','calibrate'];
export const work25=['','scan','probe','seal','calibrate'];
const durations=[0,1200,1600,4800,2600];
const finite=Number.isFinite;
const bit=x=>x===true||x===1;
const fmt=(v,d=0)=>finite(v)?v.toFixed(d):'—';
const ratio=(value,capacity)=>finite(value)&&finite(capacity)&&capacity>0?Math.max(0,Math.min(1,value/capacity)):null;
const percent=x=>finite(x)?fmt(x*100)+'%':'—';
const mix=(...parts)=>parts.filter(Boolean).join('  ·  ');
const stamp=tick=>finite(tick)&&tick>=0?'T+'+fmt(tick*.02,2)+' s':'—';
const deg=Math.PI/180;
const degrees=v=>finite(v)?fmt(Math.acos(Math.min(1,Math.max(-1,v)))/deg)+'°':'—';
function reading25(input){
  const indexed=Array.isArray(input)||ArrayBuffer.isView(input);
  const r={};
  for(let i=0;i<names.length;i++)r[names[i]]=input?.[indexed?i:names[i]];
  return r;
}
function report(h,tile,w){
  const [value,tick,repair,actor]=tile?
    [h.tileReport,h.tileTick,h.sealTick,h.tileActor]:[h.sensorReport,h.sensorTick,h.calTick,2];
  const valid=bit(h.enabled)&&Number.isSafeInteger(h.tick)&&Number.isSafeInteger(tick)&&tick>0&&tick<=h.tick&&
    (!finite(h.startedTick)||tick>=h.startedTick);
  const worked=bit(h.enabled)&&Number.isSafeInteger(repair)&&repair>0&&repair<=h.tick&&
    (!finite(h.startedTick)||repair>=h.startedTick);
  const fresh=valid&&(!worked||tick>repair)&&[1,2].includes(value);
  const code=fresh?value:0;
  const old=fresh&&h.tick-tick>15000;
  const title=tile?w.optical:w.sensor;
  const label=code===2?(tile?w.gap:w.loose):code===1?(tile?w.intact:w.good):worked?w.recheck:w.unknown;
  const source=actor===1?w.remote:actor===2?w.pilot:'';
  const sub=code?mix(old?w.old:source,stamp(tick)):worked?mix(tile?w.sealed:w.calibrated,stamp(repair)):tile?w.seam:w.lead;
  return {title,label,sub,old,code,worked,tick:code?tick:null,
    kind:old?'muted':code===2?'warn':code===1?'good':worked?'watch':'muted'};
}
function advise(h,t,f){
  const w=f.w,actor=f.actor;
  const result=(key,choice='')=>({message:w[key],choice});
  if(!f.enabled)return result('choose','start-blind');
  if(f.task)return result('holdStill','cancel');
  if(t.mode==='home'||t.mode==='reserve')return result('comingBack');
  if(t.blocked)return result('blocked');
  if(t.mode==='guide')return result('approaching');
  const scan=!f.tile.code||f.tile.old,probe=!f.lead.code||f.lead.old;
  const gap=f.tile.code===2&&!f.tile.old,loose=f.lead.code===2&&!f.lead.old;
  const done=!scan&&!probe&&!gap&&!loose;
  if(done){
    if(h.alert!==0)return result(h.alert===1?'review':'source');
    return result('resolved',actor?'home':'exit');
  }
  if(!actor){
    if(scan&&!t.kit&&t.canLaunch!==false&&f.dronePower!==0)return result('goDrone','drone');
    if(!t.kit)return result('goKit','kit');
    return result('goWalk','walk');
  }
  if(actor===1&&!scan)return result('goRecall','home');
  if(actor===1&&f.external)return result('switchView','camera');
  if(actor===2&&!t.kit)return result('goHome','home');
  if((actor===1?f.dronePower:f.kitPower)===0)return result('needPower','home');
  if(t.speed>0||t.mode==='manual')return result('steady','cancel');
  const limit=scan?3.2:1.65;
  if(!finite(t.range)||t.range<.35||t.range>limit)
    return {message:w.rangeHint+'   0.35–'+limit+' m',choice:actor===2?'walk':''};
  if(!finite(t.facing)||t.facing<.5)return result('angleHint');
  if(!finite(t.aim)||t.aim<.9)return result('aimHint','aim');
  if(!bit(t.sight)||!finite(t.light)||t.light<.55)return result('lightHint',!t.lamp?'lamp':'');
  if(scan)return result('scanHint','scan');
  if(probe)return result('probeHint','probe');
  if(gap)return h.seals>0?result('repairHint','seal'):result('spent');
  if(loose)return h.calKits>0?result('calHint','calibrate'):result('spent');
  return result('revisit');
}
const column={en:'English','zh-Hans':'简体中文',es:'Español'};
function controls(snapshot,h,t,f,immersive){
  const {w,enabled,actor}=f;
  const allow=snapshot.allow;
  const allowed=id=>{
    if(id==='menu')return true;
    const permission=typeof allow==='function'?allow(id):allow?.[id];
    if(permission===undefined)return ['language','leave','center','resume','menu','interrupt','cancel'].includes(id);
    return bit(permission);
  };
  const buttons={};
  const button=(id,label,sub='',gate=true)=>{
    buttons[id]={id,label,sub,disabled:!gate||!allowed(id),accent:id===f.choice};
  };
  button('language',column[f.lang]||column.en);
  button('center',w.center,'',immersive);
  button(immersive?'leave':'enter',immersive?w.leave:w.enter);
  button('resume',w.resume,'',enabled);
  button('exit',w.exit,'',actor===0);
  button('menu',w.menu);
  cases25.forEach((id,i)=>button(id,w[i===4?'blind':'pick'+i],i===4?w.unknownCase:'',!enabled));
  button('drone',w.drone,mix(percent(f.dronePower),f.reserve),enabled&&!actor&&t.canLaunch!==false);
  button('walk',w.walk,w.patch,enabled&&actor!==1);
  button('home',actor===1?w.recall:w.home,actor===1?w.remote:w.ladder,enabled&&!!actor);
  button('camera',w.camera,f.external?w.lens:w.external,actor===1);
  button('kit',t.kit?w.stow:w.kit,percent(f.kitPower),enabled&&!actor);
  button('lamp',t.lamp?w.dark:w.lamp,mix(w.light,f.light),!!actor);
  button('aim',w.align,mix(w.range,f.distance),!!actor);
  button('cancel',w.cancel,f.task||f.mode,enabled);
  for(let i=1;i<=4;i++){
    const id=work25[i];
    const label=i===1&&f.tile.worked&&!f.tile.code?w.scanAgain:i===2&&f.lead.worked&&!f.lead.code?w.probeAgain:w[id];
    const sub=mix(fmt(durations[i]/1000,1)+' s',i===1?'0.35–3.20 m':i===2?'0.35–1.65 m':
      (i===3?w.seals:w.packs)+' '+fmt(i===3?h.seals:h.calKits));
    const evidence=i<3||i===3&&h.seals>0&&!f.tile.old&&f.tile.code===2||
      i===4&&h.calKits>0&&!f.lead.old&&f.lead.code===2;
    button(id,label,sub,enabled&&!f.task&&!!actor&&evidence&&
      (i===1?bit(t.canScan):actor===2&&t.kit&&bit(t.canTool)));
  }
  return buttons;
}

export function serviceFields25(snapshot={},immersive=false,lang='en'){
  const h=reading25(snapshot.hull),t=snapshot.tech||{},w=words25(lang);
  if(h.version!=null&&h.version!==1)h.enabled=false;
  const enabled=bit(h.enabled),actor=t.actor===1||t.actor===2?t.actor:0;
  const operator=actor===1?w.remote:actor===2?w.pilot:w.aboard;
  const mode=actor?(t.mode==='home'?w.returning:['guide','reserve','hold','manual'].includes(t.mode)?w[t.mode]:operator):w.aboard;
  const tile=report(h,true,w),lead=report(h,false,w);
  const pending=typeof snapshot.pending==='string'?work25.indexOf(snapshot.pending):snapshot.pending;
  const op=enabled&&work25[h.op]?h.op:enabled&&work25[pending]?pending:0;
  const duration=op?(h.op===op&&h.targetMs>0?h.targetMs:durations[op]):0;
  const paid=op&&h.op===op&&finite(h.elapsedMs)?Math.max(0,Math.min(duration,h.elapsedMs)):0;
  const task=op?w[work25[op]]:'';
  const loop=enabled&&h.alert===1?w.alert:enabled&&h.alert===0?w.clear:w.unavailable;
  const dronePower=ratio(t.droneJ,t.droneMaxJ),kitPower=ratio(t.kitJ,t.kitMaxJ);
  const power=actor===2?kitPower:dronePower;
  const clock=stamp(h.tick);
  const external=actor===0||snapshot.camera==='external';
  const light=percent(t.light),distance=finite(t.range)?fmt(t.range,2)+' m':'—';
  const bearing=finite(snapshot.bearing)?snapshot.bearing:t.bearing;
  const elevation=finite(snapshot.elevation)?snapshot.elevation:t.elevation;
  const direction=finite(bearing)&&finite(elevation)?[
    Math.abs(bearing)>=.5*deg?(bearing<0?'←':'→')+fmt(Math.abs(bearing)/deg)+'°':'',
    Math.abs(elevation)>=.5*deg?(elevation<0?'↓':'↑')+fmt(Math.abs(elevation)/deg)+'°':''
  ].filter(Boolean).join('   ')||w.centered:'';
  const sight=enabled&&!!actor&&!external&&finite(t.range)&&finite(t.aim);
  const aligned=!!actor&&bit(t.canScan);
  const focus=actor===1?w.remote:actor===2?w.tools:w.remote;
  const reserveFraction=ratio(t.reserveJ,t.droneMaxJ);
  const reserve=reserveFraction!==null?w.reserveLabel+' '+percent(reserveFraction):'';
  const f={w,lang,paused:!!snapshot.paused,enabled,operator,mode,actor,external,power,dronePower,kitPower,reserve,
    tile,lead,loop,clock,task,light,distance,direction,aligned,sight,range:finite(t.range)?t.range:null,
    rig:mix(focus,percent(power),actor===1?reserve:''),local:mix(actor===1?'EM-2 · '+(external?w.external:w.lens):operator,mode===operator?'':mode,t.atPatch?w.patch:t.atLadder?w.ladder:''),
    geometries:[{label:w.range,value:distance},{label:w.aim,value:degrees(t.aim)},
      {label:w.angle,value:degrees(t.facing)},{label:w.light,value:light}],
    progress:task?fmt(paid/1000,2)+' / '+fmt(duration/1000,2)+' s':'',fraction:duration?paid/duration:0,
    cards:[{title:w.loop,label:loop,sub:clock,kind:h.alert===1?'warn':h.alert===0?'good':'muted'},
      tile,lead,{title:w.spares,label:fmt(h.seals)+' / '+fmt(h.calKits),sub:mix(w.tools,t.kit?w.on:w.off),kind:'neutral'}]};
  Object.assign(f,advise(h,t,f));
  f.notice=typeof snapshot.notice==='string'?snapshot.notice:refusal25(snapshot.notice,w);
  if(!f.notice&&h.eligible<0)f.notice=refusal25(h.eligible,w);
  f.buttons=controls(snapshot,h,t,f,immersive);
  if((f.choice==='seal'||f.choice==='calibrate')&&f.buttons[f.choice].disabled){
    f.message=w.revisit;
    f.choice=f.choice==='seal'?'scan':'probe';
    f.buttons[f.choice].accent=true;
  }
  f.live=task?mix(task,f.progress):f.notice||f.message;
  f.help=immersive?(actor===1?w.xrDrone:w.xrWork):mix(w.keys,actor===1?w.height:'');
  return f;
}
