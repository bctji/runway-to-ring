// Topic selection and page turns are local to this instrument. A command
// can only be dispatched from a separate named button in the current view.
import {goals25,advise25} from './advice25.js';
import {local25} from './advice25-intents.js';

export const sections25=[
 ['brief','crew','guard','trajectory'],
 ['moon','return','arrival','radio'],
 ['gear','heat','power','fuel','boost'],
 ['suit','eva','hab','airlock'],
 ['history','service']
];
const sectionNames=['Flight|飞行|Vuelo','Mission|任务|Misión','Ship|飞船|Nave','Outside|舱外|Exterior','Review|复核|Revisión'];
const copy={
 title:'Copilot|副驾驶|Copiloto',
 offline:'Offline|离线|Sin conexión',
 advisory:'Read only|只读|Solo lectura',
 close:'Close|关闭|Cerrar',
 language:'Language|语言|Idioma',
 center:'Recenter|重新居中|Centrar',
 leave:'Exit VR|退出 VR|Salir de RV',
 enter:'Enter VR|进入 VR|Entrar en RV',
 topic:'Topics|选择主题|Temas',
 source:'Readings|仪表读数|Lecturas',
 next:'Next step|下一步|Siguiente paso',
 all:'Checklist|检查清单|Lista de control',
 showAll:'Show checklist|查看清单|Ver lista',
 previous:'Previous|上一步|Anterior',
 forward:'Next|下一步|Siguiente',
 one:'One step|单步查看|Paso a paso',
 related:'Also check|另请查看|Consulta también',
 service:'Open inspection|打开检查面板|Abrir inspección',
 standby:'Inspection unavailable here.|这里无法检查。|Inspección no disponible aquí.',
 info:'Briefing|简报|Informe',hold:'Hold|暂缓|Espera',watch:'Check|请核对|Revisar',unknown:'Unconfirmed|未确认|Sin confirmar',
 back:'Previous topic|上一主题|Tema anterior',
 ask:'Ask|询问|Preguntar',
 placeholder:'Try “Can I come home?”|试问“我能回家吗？”|Prueba «¿Puedo volver a casa?»',
 hint:'Short questions match local topics. Text never moves a control.|简短问题仅匹配本机主题，文字不会触发操纵。|Las preguntas breves buscan temas locales. El texto no acciona mandos.',
 spoken:'Topic matched|已匹配主题|Tema encontrado',
 unmatched:'No match|无法匹配|Sin coincidencia',
 choose:'Choose a topic or ask a short question.|选择主题或输入简短问题。|Elige un tema o haz una pregunta breve.',
 point:'Aim either hand and press the trigger.|用任一手柄指向按钮，再按扳机。|Apunta con cualquier mando y pulsa el gatillo.',
 only:'Advice only. Use the flight panel to operate the ship.|仅供参考。请在飞行面板操纵飞船。|Solo consejos. Usa el panel de vuelo para pilotar.',
 tracking:'Restore both hands and pointers.|请恢复双手柄和指针的追踪。|Recupera ambos mandos y punteros.',
 events:'Recent observations on this clock.|当前时钟的近期观测。|Observaciones recientes de este reloj.',
 verify:'Check the readings after every request.|每次请求后再核对读数。|Verifica las lecturas tras cada solicitud.',
 grips:'Release both grips.|松开两个握把。|Suelta ambos agarres.',
 sticks:'Center both sticks.|让两个摇杆回中。|Centra ambas palancas.',
 release:'Release triggers and buttons.|松开扳机和按钮。|Suelta gatillos y botones.',
};
export const group25=id=>Math.max(0,sections25.findIndex(s=>s.includes(id)));
const labels=new Map();
function words(lang){
 if(!labels.has(lang)){
   const t=local25(lang);
   labels.set(lang,{
    w:Object.fromEntries(Object.entries(copy).map(([k,line])=>[k,t(line)])),
    sections:sectionNames.map(line=>t(line)),goals:Object.fromEntries(goals25(lang).map(g=>[g.id,g.label]))
   });
 }
 return labels.get(lang);
}
const action=(id,label,kind,options)=>({id,label,kind,disabled:false,selected:false,...options});
export function fields25(ui,snapshot,extras={},lang='en'){
 const {w,sections,goals}=words(lang);
 const card=advise25(snapshot,ui.goal,lang);
 const section=group25(card.id),steps=card.steps;
 const index=Math.max(0,Math.min(steps.length-1,ui.index)),full=ui.full&&steps.length>1;
 const language={en:'English','zh-Hans':'简体中文',es:'Español'}[lang]||'English';
 const tabs=sections.map((name,i)=>action('tab-'+i,name,'tab',{selected:section===i}));
 const topic=id=>action('topic-'+id,goals[id],'topic',{selected:id===card.id});
 const topics=sections25[section].map(topic);
 const links=card.related.filter(id=>Object.hasOwn(goals,id)).map(id=>action('see-'+id,goals[id],'related'));
 const help=card.id==='service';
 const allowed=!!(help&&extras.canService===true&&snapshot?.live===true&&!snapshot.practice&&
   ['flight','walk'].includes(snapshot.mode)&&!snapshot.flight?.hit);
 const reason=help&&!allowed?(typeof extras.reason==='string'&&extras.reason.trim()||w.standby):'';
 const mode=ui.immersive?'leave':'enter';
 const commands=[action('language',language,'host'),action(mode,w[mode],'host',{disabled:!ui.immersive&&!extras.canXR}),
  action('close',w.close,'host')];
 if(ui.immersive)commands.push(action('center',w.center,'host'));
 if(help)commands.push(action('service',w.service,'host',{disabled:!allowed}));
 const tools=[];
 if(steps.length>1){
   tools.push(action('toggle',full?w.one:w.showAll,'display'));
   if(!full){
     tools.push(action('previous',w.previous,'display',{disabled:index===0}),
       action('next',w.forward,'display',{disabled:index===steps.length-1}));
   }
 }
 if(ui.previous&&ui.previous!==card.id)tools.push(action('back',w.back,'display'));
 const buttons=Object.fromEntries([...tabs,...topics,...links,...commands,...tools].map(b=>[b.id,b]));
 const rows=card.evidence.slice(1);
 // Optional, already-localized task observations. Ignore other clocks and
 // future or malformed events. No question text is retained or displayed.
 if(card.id==='history'&&snapshot?.live&&Array.isArray(extras.history)){
   const records=extras.history.filter(e=>Number.isFinite(e?.t)&&e.t<=snapshot.t&&
     (!e.clock||e.clock===snapshot.clock)&&typeof e.text==='string'&&e.text.trim()).slice(-3);
   if(records.length&&['history','missing'].includes(card.code)){
     rows.splice(0,rows.length,...records.map(e=>(e.t<0?'T−':'T+')+Math.abs(e.t).toFixed(2)+' s · '+e.text.trim()));
     Object.assign(card,{summary:w.events,level:'info',code:'history.local',steps:[w.verify],
       evidence:[card.evidence[0],...rows]});
   }
 }
 return {lang,w,card,section,tabs,topics,links,buttons,help,reason,mode,language,clock:card.evidence[0],rows,
   status:w[card.level],index,full,feedback:ui.typed?card.id==='unknown'?w.unmatched:w.spoken:'',
   line:full?w.all:steps.length>1?w.next+'   '+(index+1)+' / '+steps.length:w.next,
   shown:full?steps:[steps[index]],immersive:ui.immersive};
}
