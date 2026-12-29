// Ship instruments are associated with their accepted 50 Hz tick. A lock,
// an extension request and weight on a wheel are three different signals.
import {ACTION12} from './systems12.js';
const legs=['Nose|前轮|Nariz','Left|左轮|Izq.','Right|右轮|Der.'];
const damage=['','Inhibited|受限|Inhibido','Stalled|堵转|Atascado','Bent|弯曲|Doblado','Jammed|卡死|Trabado',
 'Lost|脱落|Perdido','Collapsed|折断|Colapsado','No power|断电|Sin energía'];
const zones=['Nose|机头|Nariz','Belly|腹部|Vientre','Dorsal|背部|Dorso','Left|左侧|Izq.','Right|右侧|Der.',
 'Nose bay|前舱|Pozo frontal','Left bay|左舱|Pozo izq.','Right bay|右舱|Pozo der.'];
const check='Check again after the next flight tick.|飞行时钟前进后再检查。|Comprueba de nuevo al avanzar el vuelo.';
const noData='No data|无数据|Sin datos';
const roles={
 manual:'You have the controls.|由你操纵。|Tienes los mandos.',
 assist:'You steer with assistance.|你在辅助模式下操纵。|Pilotas con asistencia.',
 crew:'The crew has the controls.|机组正在驾驶。|Pilota la tripulación.',
 guard:'Guard is intervening.|保护系统正在干预。|Guard está interviniendo.',
 cruise:'Cruise is flying.|巡航系统正在驾驶。|Pilota el sistema de crucero.',
 sonic:'Speed flight assistance is active.|高速飞行辅助已开启。|Asistencia de velocidad activa.',
 demo:'The guide is demonstrating.|正在演示飞行。|El guía está haciendo una demostración.',
 planar:'The crew flies the planar transfer.|机组驾驶平面转移航段。|La tripulación pilota el traslado en el plano.'
};
export function ship25(q){
 const {a,id,card,missing,unit,pct,t,finite}=q;
 if(id==='guard')return guard(q);
 if(id==='crew'){
  const c=a.crew,f=a.flight;
  if(a.boost?.remote)return card('remote','watch','The remote controls a booster.|遥控器正在控制助推器。|El mando controla un cohete.',
   'Choose Zero-One to return to the ship.|选择 Zero-One 返回飞船。|Elige Zero-One para volver a la nave.',[],['boost']);
  if(!Object.hasOwn(roles,c?.owner))return missing();
  const cabin=c.cabin,fd=f&&f.fdValid&&f.fdOn;
  return card('crew.'+c.owner,c.owner==='guard'?'watch':'info',roles[c.owner],
   c.owner==='guard'?'Watch for handback before steering.|等待交还控制权再操纵。|Espera la devolución del mando.':
   a.mode==='lunar'?'Play flies the plan. Orbit Lab only forecasts.|播放执行计划。轨道实验室仅供预测。|Reproducir sigue el plan. El laboratorio solo simula.':
   a.mode==='pilot'?'Manual, Assist and Crew choose who flies.|手动、辅助和机组可切换驾驶方式。|Elige Manual, Asistencia o Tripulación.':
   ['The director shows cues. Guard can intervene.|飞行指引提供提示，保护系统可以干预。|El director indica. Guard puede intervenir.',
   'Crew switches control. Check who has it afterward.|机组键切换驾驶权。切换后请确认。|Tripulación cambia el mando. Verifica quién pilota.'],
   [f&&(fd?'Director · valid|指引 · 有效|Director · válido':'Director · no active cue|指引 · 暂无提示|Director · sin indicación'),
    cabin?t('Cabin $0 · $1|座舱 $0 · $1|Cabina $0 · $1',unit(cabin.kpa,'kPa',1),unit(cabin.tempK,'K')):
    f&&'Cabin · no data|座舱 · 无数据|Cabina · sin datos'],['guard','trajectory']);
 }
 if(id==='gear'&&(a.pilot||a.mode==='lunar')){
  const g=a.pilot??a.moon;
  if(!finite(g?.gear))return missing();
  return card('lunar.gear',a.pilot?.mode==='flying'&&g.gear<1?'watch':'info',
   g.gear===1?'Gear travel complete.|起落架已完全放下。|Tren extendido.':'Gear is short of full travel.|起落架未完全放下。|El tren no está extendido del todo.',
   a.pilot?'Check Gear before wheel contact.|接地前检查起落架。|Comprueba el tren antes del contacto.':
    'The lunar crew schedules gear travel.|月球航段由机组控制收放。|La tripulación programa el tren.',
   [t('Travel $0 · no leg sensors|行程 $0 · 无单腿读数|Recorrido $0 · sin datos por pata',pct(g.gear))],['arrival','guard']);
 }
 if(id==='heat'&&a.mode==='lunar'&&finite(a.moon?.heatFlux))
  return card('transfer.heat','watch','Trajectory heat indication only.|仅表示轨迹热流。|Solo flujo térmico de trayectoria.',
   'Use Brake at Earth for runway return.|返航着陆需选择地球制动。|Usa Frenar en la Tierra para volver a pista.',
   [unit(a.moon.heatFlux/1000,'kW/m²',1),'No panel temperatures|无面板温度|Sin temperaturas de panel'],['return']);
 if(!a.power)return missing(a.oldTick!=null?'Equipment reading is stale.|设备读数已过期。|Lectura de equipo antigua.':
  'No current ship systems feed.|没有当前飞船系统数据。|Sin datos actuales de los sistemas.',
  a.flight?'Check Ship systems. Use the current flight if offered.|查看飞船系统。若可用，选择当前航班。|Consulta Sistemas y elige el vuelo actual si se ofrece.':
    'Use this leg’s own instruments.|请查看当前航段的仪表。|Usa los instrumentos de este tramo.');
 if(id==='gear')return gear(q);
 if(id==='heat')return heat(q);
 return power(q);
}
function gear({a,card,t,pct,unit,finite}){
 const g=a.gear,p=a.power;
 const rows=legs.map((name,i)=>{
  const x=g.legs[i],state=x&&damage[x.state],locked=x&&x.locked;
  const indication=!x||locked===null?t(noData):locked?t('Locked|已锁定|Bloqueado'):x.pos===0?t('Up|收起|Arriba'):pct(x.pos);
  const load=x&&x.force>0?unit(x.force/1000,'kN',1):x&&finite(x.q)?unit(x.q/1000,'kPa',1):'';
  return [t(name),indication,state&&t(state),load].filter(Boolean).join(' · ');
 });
 const say=(code,level,msg,step)=>card('gear.'+code,level,msg,step,rows,['power','arrival','history']);
 if(g.legs.some(x=>x?.state===5||x?.state===6))
  return say('lost','hold','Wheel support is lost.|机轮已失去支撑能力。|Falta apoyo en el tren.',
    'A motor reset cannot restore that leg.|重置电机无法恢复这条支柱。|Rearmar motores no recupera esa pata.');
 if(g.legs.some(x=>!x||!finite(x.state)||x.locked==null))
  return say('blind','unknown','I can’t confirm all three locks.|无法确认三处锁定。|No puedo confirmar los tres seguros.',
    [p.switches&ACTION12.dataOff?'Use Restore data in Ship systems.|在飞船系统中选择恢复数据。|Usa Restaurar datos en Sistemas.':
    'Check both data channels in Power.|在电源页检查两个数据通道。|Comprueba ambos canales en Energía.',check]);
 if(g.legs.some(x=>x.state===3||x.state===4||x.doorLost))
  return say('damage','hold','Damaged gear or door.|起落架或舱门受损。|Daño en tren o compuerta.',
   'Check each lock and the damage event in Black Box.|逐项检查锁定和黑匣子损伤记录。|Revisa cada seguro y los daños en la caja negra.');
 if(g.inhibit)return say('limit','hold',g.inhibit===1?'Air load blocked extension.|气动载荷阻止放下。|La presión bloqueó el tren.':
    'Pressure data blocked extension.|压力信号无效，无法放下。|Falta una lectura válida de presión.',
   ['Keep protection on. Check local q below 16 kPa.|保持保护开启。确认局部动压低于 16 kPa。|Mantén la protección. Comprueba q local bajo 16 kPa.',
    'In manual flight, select up, then down to retry.|手动飞行时先收起再放下重试。|En vuelo manual, retrae y vuelve a extender.',check]);
 if(g.legs.some(x=>x.state===7||x.state===2)||p.fault&7168)
  return say('motor','hold','Check gear drive power.|检查起落架驱动电源。|Revisa la alimentación del tren.',
   'Check the left bus and motor trips before a reset.|重置前检查左母线和电机跳闸情况。|Antes de rearmar revisa la barra izq. y los motores.');
 const full=g.legs.every(x=>x.locked),up=g.legs.every(x=>x.pos===0);
 return say(g.override?'override':full?'down':up?'up':'transit',g.override||!full&&g.gear?'watch':'info',
   g.override?'Gear limit bypassed.|起落架保护已旁路。|Límite del tren anulado.':
   full?'Three downlocks indicated.|三处均显示放下锁定。|Tres seguros de extensión indicados.':
   up&&!g.gear?'Gear stowed.|起落架已收起。|Tren retraído.':'Travel incomplete.|收放未完成。|Recorrido incompleto.',
   g.override?'Check Rearm limit in Gear.|检查起落架页的恢复限制。|Revisa Reactivar límite en Tren.':
   full?'Check wheel loads separately at contact.|接地时另行核对轮载。|Comprueba la carga de las ruedas al tocar.':
    'Confirm all three locks before touchdown.|接地前确认三处锁定。|Verifica los tres seguros antes del contacto.');
}
function heat({a,t,card,pct,unit}){
 const p=a.power,z=a.heat.zones;
 const max=k=>z.reduce((i,q,j)=>q[k]!=null&&(i<0||q[k]>z[i][k])?j:i,-1);
 const skin=max('skin'),box=max('inside'),worn=max('damage');
 const wear=z[worn]?.damage>0;
 const rows=[t('Pump delivery $0|冷却供给 $0|Caudal de bomba $0',pct(p.cooling)),
  skin<0?t(noData):t('$0 skin $1|$0蒙皮 $1|Piel $0 $1',t(zones[skin]),unit(z[skin].skin,'K')),
  wear?t('$0 wear $1|$0损伤 $1|Desgaste $0 $1',t(zones[worn]),pct(z[worn].damage)):
   box>=0&&t('$0 inside $1|$0内部 $1|Interior $0 $1',t(zones[box]),unit(z[box].inside,'K'))];
 const lag='Internal heat can rise after the skin cools.|蒙皮降温后内部仍可能升温。|El interior puede calentarse aunque la piel se enfríe.';
 const say=(code,level,msg,step)=>card('heat.'+code,level,msg,step,rows,['power','history','service']);
 if(p.switches&ACTION12.pumpOff)return say('switch','hold','Pump switch is off.|冷却泵开关已关闭。|El interruptor de la bomba está apagado.',
  ['Check Start pump in Heat. Verify actual delivery.|在热量页检查启动冷却泵。再确认实际供给。|Revisa Activar bomba en Calor y verifica el caudal.',lag]);
 if(p.fault&128)return say('loss','hold','Cooling fault with the pump switch on.|泵开关开启但冷却故障。|Fallo de refrigeración con bomba activada.',
   ['Review the first fault in Black Box.|在黑匣子查看首次故障。|Revisa el primer fallo en la caja negra.',lag]);
 if(p.cooling!=null&&p.cooling<.99)return say('low','hold','Reduced coolant delivery.|冷却供给不足。|Caudal de refrigeración reducido.',
   ['Compare bus power with pump delivery.|对比母线供电和冷却供给。|Compara la alimentación y el caudal.',lag]);
 if(skin<0||box<0||p.cooling==null)return say('blind','unknown','Incomplete heat telemetry.|热量遥测不完整。|Faltan lecturas térmicas.',
   'Check Power and the data channels.|检查供电和数据通道。|Revisa la alimentación y los canales de datos.');
 if(wear)return say('wear','hold','Heat damage is recorded.|已记录热损伤。|Se registraron daños térmicos.',
   [lag,'Compare Heat with First damage in Black Box.|对照热量页和黑匣子首次损伤。|Compara Calor con el primer daño en la caja negra.']);
 return say('read',z[skin].skin>900?'watch':'info','Cooling flow indicated.|有冷却供给读数。|Hay caudal de refrigeración.',lag);
}
function power({a,card,t,pct,unit,finite,missing}){
 const p=a.power,f=p.fault;
 if(!finite(f)||!finite(p.control)||!finite(p.authority))return missing();
 const rows=[t('Bus L $0 · R $1|母线 左 $0 · 右 $1|Barra I $0 · D $1',...p.feed.map(v=>unit(v,'V'))),
  t('Battery $0 · Drive $1|电池 $0 · 推力上限 $1|Batería $0 · Motor $1',pct(p.battery),pct(p.authority)),
  p.denied?t('Request #$0 refused|请求 #$0 被拒绝|Solicitud #$0 denegada',p.serial):
  p.tie?'Bus tie closed|母联闭合|Barras unidas':'Bus tie open|母联断开|Barras separadas'];
 const say=(code,level,msg,steps)=>card('power.'+code,level,msg,steps,rows,['gear','heat','history']);
 const side=mask=>t(mask===3?'Both|两侧|Ambos':mask===1?'Left|左侧|Izq.':'Right|右侧|Der.');
 if(f&8192||p.control===0)return say('loss','hold','Control power unavailable.|控制供电不可用。|Sin energía de control.',
   ['Check both feeds and the battery.|检查两路电源和电池。|Revisa las dos fuentes y la batería.',check]);
 if(f&12)return say('short','hold',t('$0 · bus short|$0母线短路|$0 · cortocircuito',side(f>>2&3)),
   ['Keep the fault isolated. A tie cannot feed a short.|保持故障隔离。母联不能给短路供电。|Mantén el fallo aislado. No puentes un corto.',
    f&4?'Gear motors use the left bus. Check all locks.|起落架电机用左母线。请确认三处锁定。|El tren usa la barra izquierda. Revisa los seguros.':check]);
 if(f&48||p.authority<.99)return say('drive','hold',f&48?t('$0 · drive feed lost|$0推进供给丢失|$0 · sin suministro al motor',side(f>>4&3)):
    'Drive output limited.|推力受限。|Empuje limitado.',
   'Check drive switches, control power and Heat.|检查发动机开关、控制供电和温度。|Revisa motores, alimentación de control y calor.');
 if(f&192)return say('data','watch',f&128?'Cooling alarm.|冷却警报。|Alarma de refrigeración.':'Data channel alarm.|数据通道警报。|Alarma de datos.',
    'Check Heat and the Power channels.|检查热量和供电通道。|Revisa Calor y los canales eléctricos.');
 if(f&3||f&768||p.online.some(x=>x===false))return say('source','watch',
   f&3?t('$0 · source tripped|$0电源跳闸|$0 · fuente disparada',side(f&3)):'Source offline.|电源离线。|Fuente desconectada.',
   ['Check tie and both bus voltages.|检查母联和两侧母线电压。|Comprueba el enlace y ambas tensiones.',
    'A source trip alone does not cut thrust.|单独的电源跳闸不会切断推力。|Un fallo eléctrico por sí solo no corta el empuje.']);
 if(f&7168)return say('motor','watch','Gear motor trip.|起落架电机跳闸。|Protección de motor del tren activada.',
   'Check Gear before resetting motors.|重置电机前检查起落架。|Revisa el tren antes de rearmar los motores.');
 if(!p.feed.every(finite)||p.battery==null)return missing();
 return say('feed',p.denied||p.shed?'watch':'info',p.ground?'Ground power connected.|已接地面电源。|Alimentación externa conectada.':
    p.shed?'Load shedding active.|正在卸载负荷。|Cargas desconectadas.':'Electrical readings available.|可查看电气读数。|Lecturas eléctricas disponibles.',
   'Compare the voltages again after a switch change.|切换开关后再次核对电压。|Comprueba las tensiones tras cambiar un interruptor.');
}
function guard({a,card,t,n,unit,missing}){
 const g=a.guard,p=a.pilot;
 const limits='Recovery depends on fuel, height and control.|恢复取决于燃料、高度和操纵能力。|La recuperación depende de combustible, altura y control.';
 if(a.mode==='lunar')return card('guard.planar','info','Crew transfer has no local Guard.|平面转移由机组驾驶，没有局部保护。|El traslado con tripulación no usa Guard local.',
  ['Hand fly final opens a separate lunar predictor.|手动着陆会启用独立月面预测器。|Pilotar descenso abre el predictor lunar independiente.',
   'Check Guard on the Moon pilot panel.|请在月球驾驶面板确认保护状态。|Revisa Guard en el panel de pilotaje lunar.'],[],['crew','trajectory']);
 if(!g)return missing();
 if(p){
  const flying=p.mode==='flying',taken=flying&&g.taken;
  const msg=!flying?'Local flight is stopped.|局部飞行已停止。|Vuelo local detenido.':g.guardLost?
   'Guard found no recovery.|保护系统未找到救援方案。|Guard no encontró recuperación.':
   taken?'Lunar Guard is flying the recovery.|月面保护正在接管救援。|Guard pilota la recuperación lunar.':
   g.guard?'Lunar Guard is armed.|月面保护已待命。|Guard lunar armado.':'Lunar Guard is off.|月面保护已关闭。|Guard lunar desactivado.';
  return card('guard.'+(!flying?'stop':g.guardLost?'lost':taken?'taken':g.guard?'armed':'off'),
   p.mode==='crashed'||flying&&g.guardLost?'hold':taken||!g.guard?'watch':'info',msg,
   [taken?'Watch the actual contact result.|观察实际接地结果。|Observa el resultado real del contacto.':
    'Guard checks a held-input descent on a copy.|保护系统在副本上预测保持操纵的下降。|Guard prueba el descenso en una copia con mandos fijos.',limits],
   [t('Height $0 · V/S $1|高度 $0 · 垂速 $1|Altura $0 · V/S $1',unit(p.agl,'m',1),unit(p.vy,'m/s',1)),
    t('Ideal braking margin $0|理想制动余量 $0|Margen ideal de frenado $0',unit(p.margin,'m',1))],['arrival','fuel']);
 }
 if(g.on==null)return missing();
 const active=g.flying||g.city,lost=g.flying&&g.hopeless;
 return card('guard.'+(lost?'lost':active?'active':!g.on?'off':g.silent?'idle':'armed'),lost?'hold':active||!g.on?'watch':'info',
  lost?'Guard cannot confirm recovery.|保护系统无法确认可挽回。|Guard no puede confirmar la recuperación.':
  active?g.flying?'Flight Guard is flying.|飞行保护正在接管。|Guard de vuelo al mando.':'Obstacle avoidance active.|正在避障。|Evasión de obstáculos activa.':
  !g.on?'Flight Guard is off.|飞行保护已关闭。|Guard de vuelo desactivado.':
  g.silent?'Guard on standby for this phase.|此阶段保护系统待机。|Guard en espera en esta fase.':'Flight Guard is armed.|飞行保护已待命。|Guard de vuelo armado.',
  [active?'Wait for handback. Check who takes over.|等待交还，确认接手者。|Espera la devolución y verifica quién pilota.':
   'Check Guard separately from Crew and director cues.|保护、机组和飞行指引分别确认。|Comprueba Guard aparte de Tripulación y del director.',limits],
  [t('Interventions $0|干预次数 $0|Intervenciones $0',n(g.saves)),
   g.on&&!g.silent&&!a.flight?.deck?.onDeck&&!a.flight?.onGround&&g.low!=null&&g.low<1000&&t('Predicted clearance $0|预测净距 $0|Separación prevista $0',unit(g.low,'m',1))],['crew','fuel','history']);
}
