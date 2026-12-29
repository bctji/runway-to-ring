// R-25 reports are observations, never a diagnosis from the exercise choice.
// The loop alone cannot identify the defect. A past test is not a work order.
import {words25} from './service25-ui-words.js';

export function report25({a,t,card,stamp},lang){
  const h=a.service,w=words25(lang),tick=Math.round(a.t*50);
  const linked=['service','heat','history'];
  const current=Number.isSafeInteger(h.tick)&&h.tick===tick;
  const loop=current&&[0,1].includes(h.alert)?h.alert:null;
  const result=(value,at,title,good,bad)=>{
    const valid=current&&Number.isSafeInteger(at)&&at>0&&at<=tick&&[1,2].includes(value);
    const old=valid&&tick-at>15000;
    const label=!valid?w.unavailable:old?w.old:value===1?good:bad;
    const row=[title,label,valid&&stamp(at/50)].filter(Boolean).join(' · ');
    return {code:valid&&!old?value:0,row};
  };
  const tile=result(h.tileReport,h.tileTick,w.optical,w.intact,w.gap);
  const lead=result(h.sensorReport,h.sensorTick,w.sensor,w.good,w.loose);
  const rows=['R-25 · '+w.loop+' · '+(loop===1?w.alert:loop===0?w.clear:w.unavailable),tile.row,lead.row];
  const say=(code,level,msg,step)=>card('service.'+code,level,msg,step,rows,linked);
  if(loop===null)return say('unavailable','unknown',w.source,
    'Check power and the data channels.|请检查供电和数据通道。|Revisa la alimentación y los canales de datos.');
  const gap=tile.code===2,loose=lead.code===2;
  if(loop===0&&(gap||loose)||loop===1&&tile.code===1&&lead.code===1)
    return say('conflict','hold',w.review,w.revisit);
  if(!tile.code||!lead.code)return say(loop?'warning':'unverified',loop?'hold':'watch',
    loop?'R-25 warning. The loop cannot locate the fault.|R-25 警报。监测回路无法定位故障。|Alerta R-25. El circuito no localiza el fallo.':
      'R-25 needs two independent checks.|R-25 需要两项独立检查。|R-25 requiere dos pruebas independientes.',
    !tile.code?'At Pad 2, align the lens and scan the seam.|在 2 号坪对准镜头，扫描接缝。|En la plataforma 2, alinea la cámara y escanea la junta.':
      'At Pad 2, take the kit and test the lead.|在 2 号坪领取工具包，再测试导线。|En la plataforma 2, toma el equipo y prueba el cable.');
  if(gap&&loose)return say('both','hold',
    'R-25 has two separate faults.|R-25 有两处独立故障。|R-25 tiene dos fallos independientes.',w.brief3);
  if(gap)return say('gap','hold','R-25 · '+w.gap,w.repairHint);
  if(loose)return say('loose','hold','R-25 · '+w.loose,w.calHint);
  return say('checked','info',
    'Both R-25 readings were normal.|R-25 两项检查读数均正常。|Las dos pruebas de R-25 dieron valores normales.',
    'Check flight readiness separately.|请另行确认飞行准备情况。|Verifica por separado la preparación para el vuelo.');
}

// These fixed labels are the only history text crossing the service boundary.
export function events25(service,snapshot,lang){
  const h=snapshot.service;
  if(snapshot.mode!=='flight'||!snapshot.live||!h?.enabled||h.tick!==Math.round(snapshot.t*50))return;
  const w=words25(lang),events=service?.events;
  if(!Array.isArray(events))return;
  const labels={
    installed:w.training,drone:w.remote,walk:w.pilot,kit:w.tools,home:w.returning,cancel:w.cancel,
    reserve:w.reserve,docked:w.aboard,board:w.aboard,'scan-complete':w.optical,
    'probe-complete':w.sensor,'seal-complete':w.sealed,'calibrate-complete':w.calibrated
  };
  const rows=[];
  for(const e of events.slice(-32)){
    if(!Number.isSafeInteger(e?.tick)||e.tick<0||e.tick>h.tick||
       typeof e.id!=='string'||!Object.hasOwn(labels,e.id))continue;
    rows.push({clock:'flight',t:e.tick/50,text:'R-25 · '+labels[e.id]});
  }
  return rows.filter(e=>h.active||!snapshot.history?.some(other=>other.t>e.t)).slice(-3);
}
