// A small local index. The output vocabulary contains only desk topics.
// Commands and questions go through exactly the same lookup. No execution.
const topics={
 brief:'Flight brief|飞行简报|Resumen de vuelo',
 crew:'Who’s flying?|谁在驾驶？|¿Quién pilota?',
 guard:'Guard|保护系统|Guard',
 trajectory:'Trajectory|轨迹|Trayectoria',
 moon:'Moon departure|飞往月球|Salida hacia la Luna',
 return:'Come home|返回地球|Volver a casa',
 arrival:'Landing clearance|着陆许可|Permiso de aterrizaje',
 radio:'Radio calls|无线电通话|Radio',
 gear:'Landing gear|起落架|Tren de aterrizaje',
 heat:'Heat & cooling|隔热与冷却|Calor y refrigeración',
 power:'Electrical power|供电|Sistema eléctrico',
 fuel:'Propellant|推进剂|Combustible',
 boost:'Freight boosters|货运助推器|Cohetes de carga',
 suit:'Suit reserves|航天服余量|Reservas del traje',
 eva:'Outside|舱外活动|Actividad exterior',
 hab:'Lunar habitat|月面居住舱|Hábitat lunar',
 airlock:'Airlock|气闸舱|Esclusa',
 history:'Recent events|最近事件|Sucesos recientes',
 service:'Inspect the ship|检查飞船|Inspeccionar la nave'
};
export const local25=lang=>{
 const i=/^zh(?:\b|_)/i.test(lang)?1:/^es(?:\b|_)/i.test(lang)?2:0;
 return (line,...v)=>{
  const options=line.split('|');
  return (options[i]??options[0]).replace(/\$(\d)/g,(_,k)=>v[k]??'—');
 };
};
export function goals25(lang='en'){
 const t=local25(lang);
 return Object.entries(topics).map(([id,label])=>({id,label:t(label)}));
}
const normalize=s=>s.normalize('NFKD').toLowerCase().replace(/\p{M}/gu,'')
 .replace(/[^a-z0-9\p{Script=Han}]+/gu,' ').trim();
const exact=new Map(Object.entries(topics).flatMap(([id,row])=>[id,...row.split('|')].map(x=>[normalize(x),id])));
// Specific physical requests precede generic words such as "Moon" and "home".
const hints=[
 ['arrival',/\b(hold short|short final|runway clearance|autorizacion de pista)\b/],
 ['moon',/\b(salir (hacia|para|a) (la )?luna|free return|retorno libre)\b|自由返回/],
 ['history',/\b(why (are you|did you|the|am i|that) (calling|call|alert|warning|alarm|beep|hearing|getting|ringing)|what happened to me|alerts?|warnings?|alarm|beeping|calling me|por que (me |la )?(llam|avis)\w*|alarma|avisos?|alertas?)\b|为什么.*(叫|喊|呼|找|报警|提示)|警报|告警|提醒/],
 ['airlock',/\b(air ?lock|cycle (in|out)|outer hatch|inner hatch|esclusa|compuerta|puerta (exterior|interior))\b|气闸|内舱门|外舱门|气密门/],
 ['service',/\b(inspect\w*|repair\w*|service|drone|tile\w*|sensor\w*|calibr\w*|patch|fix|maintenance|walk ?around|repar\w*|inspe\w*|baldosa\w*|loseta\w*|dron|mantenimiento|arregl\w*)\b|维修|检修|修好|修理|修补|巡检|无人机|检查.*(飞船|外壳|表面)|传感器|校准|隔热瓦/],
 ['gear',/\b(gear|wheels?|legs?|downlocks?|struts?|undercarriage|tren|ruedas?|patas?|puntales?)\b|起落架|轮子|机轮|支柱|轮胎|前轮|主轮/],
 ['hab',/\b(habitat|hab|housing|homestead|outpost|annex|seal|pressuri[sz]\w*|solar|moon base|lunar base|base lunar|anexo|sello|fuga|presuriz\w*|vivienda)\b|家园一号|居住舱|住房|月球基地|附舱|太阳能|加压|密封|漏气/],
 ['suit',/\b(suit|spacesuit|jet ?pack|tether|scrubber|o2|oxygen|air supply|traje|mochila|oxigeno|cable)\b|航天服|宇航服|氧气|背包|系绳|缆绳/],
 ['boost',/\b(booster\w*|tanker|freight|cargo|t1|c2|brine|cisterna|carguero|carga util|cohete\w*|entrega|abastecimiento)\b|助推|加油船|油船|补给船|货运|货船/],
 ['guard',/\b(guard|protection|take ?over|handback|avert|salvar\w*|protec\w*|interven\w*|recuperacion)\b|保护|防撞|接管|干预|救援/],
 ['heat',/\b(heat\w*|cool\w*|thermal|temperatur\w*|hot|pump|overheat\w*|calor|calent\w*|sobrecal\w*|termic\w*|enfria\w*|refriger\w*|bomba)\b|温度|冷却|散热|隔热|过热|热量|热防护|高温|泵/],
 ['power',/\b(power|electric\w*|bus|battery|batteries|tie|short|generator|voltage|bateria\w*|corriente|energia|cortocircuito|voltaje)\b|电力|电池|电源|供电|发电|母线|电压|短路/],
 ['fuel',/\b(fuel\w*|propellant|propulsion|thrust|refuel\w*|delta v|gas|tank|engines?|combustible|tanque|repost\w*|propelente|propulsion|empuje|motor\w*)\b|燃料|燃油|推进剂|加油|推力|发动机|油量/],
 ['radio',/\b(tower|radio|atc|transmission\w*|readback|who called|what did .*say|dispatch\w*|torre|mensaje\w*|llamada\w*|quien llamo)\b|塔台|无线电|通话|呼叫|电台|调度|复诵/],
 ['return',/\b(home|return\w*|back to earth|reentry|re entry|earthbound|volver|volvemos|vuelvo|regres\w*|retorn\w*|a casa|a la tierra|de vuelta|reentrada)\b|回家|回地球|返航|回航|返回|回去|再入/],
 ['trajectory',/\b(trajector\w*|orbit\w*|course|burn\w*|perigee|apogee|periapsis|apoapsis|path|drift|chart|eta|navigation|trayectoria|rumbo|navegacion|ruta|grafico|encendido|apogeo|perigeo)\b|轨道|轨迹|航线|航向|路线|点火|远地点|近地点|导航|航迹/],
 ['eva',/\b(eva|outside|spacewalk|walk\w*|rover|samples?|step out|go out|disembark|explor\w*|salir|afuera|fuera|exterior|paseo|camina\w*|vehiculo|muestras?)\b|舱外|出舱|外面|外边|月球车|采样|样本|步行|探索|散步/],
 ['arrival',/\b(traffic|clear\w*|runway|approach|arriv\w*|landing|land|taxi|pad|17c|35c|blocked|tr[aá]fico|pista|autoriz\w*|aterriz\w*|aproximacion|llegada|bloque\w*|plataforma)\b|许可|净空|跑道|停机坪|进近|着陆|降落|交通|占用|冲突|阻塞/],
 ['moon',/\b(moon|lunar|luna|depart\w*|expedition|launch|lanz\w*|despeg\w*|partir|expedicion)\b|月球|去月|登月|出发|起飞|发射|远征/],
 ['crew',/\b(crew|autopilot|director|pilot\w*|who s flying|who (is|has|flies|controls)|manual|cab(in|ina)|tripulacion|mando|quien vuela|quien (tiene|lleva))\b|机组|谁在|驾驶|指引|飞行员|座舱|手动/],
 ['history',/\b(events?|last|log|history|black box|what happened|historia|historial|que paso|que ha pasado|registro|caja negra|ultim\w*)\b|发生|最近|记录|历史|黑匣子|日志/],
 ['brief',/\b(status|summary|brief\w*|report|help|what now|where are we|what s next|what next|what should i do|estado|resumen|informe|ayuda|que (hago|sigue|ahora)|donde estamos|como vamos)\b|状态|简报|汇报|接下来|下一步|现在|怎么办|在哪|帮助/]
];
export function intent25(text){
 if(typeof text!=='string'||text.length>240)return 'unknown';
 const s=normalize(text);
 return exact.get(s)??hints.find(([,words])=>words.test(s))?.[0]??'unknown';
}
