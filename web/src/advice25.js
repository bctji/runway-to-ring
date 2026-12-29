// One immutable reading -> one answer. No control callbacks or stored text.
import {goals25,local25} from './advice25-intents.js';
import {ship25} from './advice25-ship.js';
import {route25} from './advice25-route.js';
import {surface25} from './advice25-surface.js';
import {report25} from './coach25-report.js';
export {snapshot25} from './advice25-snapshot.js';
export {intent25,goals25} from './advice25-intents.js';

const clocks={flight:'Ship|飞船|Nave',pilot:'Moon pilot|月球驾驶|Piloto lunar',mission:'Moon|月球任务|Luna',
 eva:'EVA|舱外|EVA',district:'District|街区|Barrio',escape:'E-01'};
const finite=Number.isFinite;
const stamp=t=>finite(t)?(t<0?'T−':'T+')+Math.abs(t).toFixed(2)+' s':'—';
const n=(v,d=0)=>finite(v)?v.toFixed(d):'—';
const pct=v=>finite(v)?n(100*v)+'%':'—';
const unit=(v,u,d=0)=>finite(v)?n(v,d)+' '+u:'—';
const kg=v=>unit(v,'kg');
const dist=v=>finite(v)&&Math.abs(v)>=1000?unit(v/1000,'km',1):unit(v,'m',1);

export function advise25(snapshot,goal='brief',lang='en'){
 const a=snapshot??{},t=local25(lang);
 const item=goals25(lang).find(x=>x.id===goal);
 const id=item?.id??'unknown',title=item?.label??t('Choose a topic|选择主题|Elige un tema');
 const text=x=>x?.includes('|')?t(x):x;
 const lines=x=>[x].flat().filter(Boolean).map(text);
 const card=(code,level,summary,steps,cues=[],related=[])=>{
   const clock=Object.hasOwn(clocks,a.clock)?t(clocks[a.clock]):'';
   const first=a.live&&finite(a.t)?[a.practice&&t('Practice|练习|Práctica'),clock,stamp(a.t)].filter(Boolean).join(' · '):
     t('No live timestamp|无实时时间戳|Sin hora en vivo');
   return {id,title,code,level,summary:text(summary),steps:lines(steps).slice(0,4),
    evidence:lines([first,...lines(cues)]).slice(0,4),related:related.filter(k=>k!==id).slice(0,3)};
 };
 const missing=(summary,step,related=['brief','history'])=>card('missing','unknown',
   summary||'No current reading here.|这里没有当前读数。|Sin lectura actual aquí.',
   step||'Check the active panel, then ask again.|请查看当前面板后再询问。|Consulta el panel activo y vuelve a preguntar.',[],related);
 if(!item)return card('unknown','unknown','I match short topics offline.|我只能离线识别简短主题。|Reconozco temas breves sin conexión.',
   ['Try “gear” or “come home”.|试试“起落架”或“回家”。|Prueba «tren» o «volver a casa».',
    'Text never moves a control.|文字不会操纵飞船。|El texto nunca acciona mandos.'],[],['brief','return','gear']);
 if(a.mode==='review')return card('review','unknown','These are recorded images.|这是录像画面。|Estas imágenes son una grabación.',
   'Exit review for current readings.|退出回放后查看当前读数。|Cierra la repetición para ver datos actuales.');
 if(!a.live||!finite(a.t))return missing('No flight clock.|没有飞行时钟。|Sin reloj de vuelo.',
   'Open a flight to read its instruments.|请进入飞行，再查看仪表。|Abre un vuelo para leer sus instrumentos.');
 const q={a,id,t,n,unit,pct,kg,dist,stamp,card,missing,finite};
 if(a.mode==='home')return card('district','info',
   a.location==='riviera'?'Riviera · on foot.|里维埃拉 · 步行中。|Riviera · a pie.':'At home on the Ring.|环站家中。|En casa en el Anillo.',
   ['Choose Return to station.|选择“返回车站”。|Elige Volver a la estación.',
    'Check the ship after boarding.|登机后再查看飞船。|Revisa la nave al volver a bordo.']);
 if(a.mode==='escape')return escape(q);
 if(a.mode==='flight'&&a.flight?.hit&&['brief','crew','return','moon','arrival','trajectory','service'].includes(id))
   return card('impact','hold','The ship has struck a surface.|飞船已发生碰撞。|La nave ha sufrido un impacto.',
     'Open Black Box to review contact.|打开黑匣子回看撞击。|Revisa el impacto en la caja negra.',[],['history','gear']);
 if(id==='service'&&a.service?.enabled)return report25(q,lang);
 if(id==='service')return card('service','watch',
   'Inspection starts on Pad 2.|在 2 号停机坪开始检查。|La inspección empieza en la plataforma 2.',
   'Open Service for its current checks.|打开维修面板查看当前条件。|Consulta las condiciones en Servicio.',[],['heat','power']);
 // A surface or training activity owns its own vehicle and instruments.
 if(['suit','eva','hab','airlock'].includes(id)||a.mode==='surface'||
    a.mode==='walk'&&['brief','return','crew','guard','moon'].includes(id))return surface25(q);
 if(id==='brief'&&a.mode==='flight'){
   const focus=alert25(a);
   if(focus)return ship25({...q,id:focus});
   if(a.service?.enabled&&(a.service.active||a.service.alert===1))return report25(q,lang);
   if(a.boost?.remote)return route25({...q,id:'boost'});
   if(a.moon?.fueling||a.moon?.departing)return route25({...q,id:'moon'});
   if(a.flight?.auto===3)return route25({...q,id:'return'});
 }
 if(id==='history'){
   const focus=alert25(a);
   if(focus)return ship25({...q,id:focus,why:true});
   if(a.radio?.dispatch)return route25({...q,id:'radio'});
   return history(q);
 }
 if(['power','heat','gear','guard','crew'].includes(id))return ship25(q);
 return route25(q);
}
function alert25(a){
 const p=a.power,g=a.guard;
 if(a.mode==='pilot')return a.pilot?.mode==='flying'&&g?.taken?'guard':null;
 if(g?.flying||g?.city)return 'guard';
 if(p&&(p.control===0||p.fault&8192))return 'power';
 if(a.gear?.legs?.some(x=>x&&x.state>=3&&x.state<=6))return 'gear';
 if(p?.fault&128||a.heat?.zones?.some(z=>z.damage>0||z.skin>900))return 'heat';
 if(p&&(p.fault||finite(p.authority)&&p.authority<.99||p.denied))return 'power';
 if(a.gear?.inhibit||a.gear?.legs?.some(x=>x?.state>0))return 'gear';
 return null;
}
function escape({a,card,dist,unit}){
 const s=a.cell;
 return card('escape',s?.phase===6?'hold':'watch',
  s?.phase===6?'E-01 · impact.|E-01 · 撞击。|E-01 · impacto.':s?.phase===5?'E-01 · landed.|E-01 · 已着陆。|E-01 · en tierra.':
  s?.clear?'E-01 is clear of the mount.|E-01 已脱离支架。|E-01 se separó del soporte.':'E-01 · clearance unconfirmed.|E-01 · 尚未确认脱离。|E-01 · separación sin confirmar.',
  'Check the rescue cell separately from the hull.|请分开查看救生舱和机身。|Comprueba la cápsula y el fuselaje por separado.',
  [dist(s?.height)+' · V/S '+unit(s?.vertical,'m/s',1)]);
}
const eventNames={
 Start:'Flight start|开始飞行|Inicio',Guard:'Guard|保护系统|Guard',Takeover:'Takeover|接管|Intervención',Handback:'Handback|交还控制权|Cesión',
 Authority:'Pilot change|驾驶权变更|Cambio de mando',Recovery:'Recovery|救援|Recuperación',Response:'Guard action|保护动作|Acción de Guard',
 Switch:'Switch request|开关请求|Solicitud',Power:'Power change|供电变化|Cambio eléctrico',Sensor:'Sensor|传感器|Sensor',
 'Gear command':'Gear request|起落架指令|Orden del tren','Gear damage':'Gear damage|起落架受损|Daño del tren',
 'Gear lock':'Gear lock|起落架锁|Bloqueo del tren','Gear limit':'Gear limit|起落架限制|Límite del tren',
 'Heat damage':'Heat damage|热损伤|Daño térmico',Limit:'Drive limit|推力限制|Límite de empuje',
 'Dry tank':'Dry tank|燃料耗尽|Sin combustible',Liftoff:'Liftoff|离地|Despegue',Touchdown:'Touchdown|接地|Contacto',
 Parked:'Parked|停稳|Estacionada',Impact:'Impact|撞击|Impacto','Wheel contact':'Wheel contact|机轮接地|Contacto de ruedas',
 'Service start':'Hose connected|油管已连接|Conexión','Service end':'Hose off|油管已断开|Desconexión',
 Freight:'Freight|货运|Carga',Delivery:'Delivery|交付|Entrega',Mode:'Mode change|模式变化|Cambio de modo',
 gate:'Climb gate|上升门限|Umbral',injection:'Injection|注入|Inyección',cutoff:'Cutoff|关机|Corte',capture:'Capture|捕获|Captura',
 orbit:'Orbit|入轨|Órbita',touchdown:'Touchdown|着陆|Alunizaje',descent:'Descent|下降|Descenso',ascent:'Ascent|上升|Ascenso',
 transEarth:'Earth burn|返航点火|Retorno',earthBrake:'Earth braking|地球制动|Frenado',entry:'Entry|再入|Reentrada',failed:'Lost|失败|Pérdida'
};
function history({a,t,stamp,kg,card,missing}){
 const rows=a.history??[];
 if(!rows.length)return missing(a.recording===false?'Black Box is off.|黑匣子已关闭。|La caja negra está apagada.':
  'No recent event on this clock.|当前时钟没有近期事件。|Sin sucesos en este reloj.',
  'Check the current instruments.|请查看当前仪表。|Consulta los instrumentos actuales.');
 const cues=rows.map(e=>[stamp(e.t),t(Object.hasOwn(eventNames,e.kind)?eventNames[e.kind]:'Event|事件|Suceso'),
  e.prop!=null&&kg(e.prop)].filter(Boolean).join(' · '));
 return card('history','info',a.mode==='lunar'?'Moon flight log.|月球飞行日志。|Registro lunar.':
  a.mode==='pilot'?'Moon pilot events.|月球驾驶事件。|Sucesos del piloto lunar.':'Black Box · recent events.|黑匣子 · 近期事件。|Caja negra · sucesos recientes.',
  'Check indications after each request.|每次请求后，请再检查实际读数。|Verifica las lecturas tras cada solicitud.',cues,['radio','guard','brief']);
}
