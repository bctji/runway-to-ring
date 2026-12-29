// Common instrument model. Pilot sight lines follow the ship's nose, never
// the chase camera or the pilot's head. Positive lateral is starboard. MIT.
import {LIMIT22} from './pilot22-ground.js';
export const panelIds22=['manual','assist','crew','hover','gear','guard','abort','launch',
  'home','next','camera','language','eva','lift','continue','retry','exit'];
const terms={
  near:['Near side','月球正面','Cara visible'],far:['Far side','月球背面','Cara oculta'],
  practice:['Practice','训练','Práctica'],mission:['Expedition','探月任务','Expedición'],
  panel:['Lunar flight deck','月球驾驶舱','Cabina lunar'],menu:['Menu','菜单','Menú'],
  paused:['Paused','暂停','En pausa'],resume:['Resume','继续','Reanudar'],
  enter:['Enter VR','进入虚拟现实','Entrar en RV'],leave:['Exit VR','退出虚拟现实','Salir de RV'],
  center:['Recenter','重设中心','Recentrar'],language:['Language','语言','Idioma'],
  camera:['View','视角','Vista'],cockpit:['Cockpit','驾驶舱','Cabina'],down:['Look down','俯视','Hacia abajo'],
  chase:['Chase','跟随','Seguimiento'],map:['Map','地图','Mapa'],
  manual:['Manual','手动','Manual'],assist:['Assist','辅助','Asistencia'],crew:['Crew','机组','Tripulación'],
  approach:['Approach','进近','Aproximación'],hold:['Holding','悬停中','En suspensión'],
  hover:['Hover','悬停','Mantener altura'],abort:['Go around','复飞','Remontar'],launch:['Launch','起飞','Despegar'],
  lift:['Lift','升起','Elevar'],shortClimb:['Hold at 20 m','悬停在 20 米','Mantener 20 m'],
  gear:['Gear','起落架','Tren'],up:['Up','收起','Arriba'],deployed:['Down','放下','Abajo'],
  guard:['Guard','保护','Guard'],armed:['Armed','待命','Armado'],off:['Off','关闭','Desactivado'],
  takeover:['In control','已接管','Al mando'],unreachable:['No recovery predicted','预测无法挽回','Sin recuperación prevista'],
  unsafe:['Braking margin low','制动余量不足','Margen de frenado bajo'],
  home:['Home','原点','Inicio'],next:['Cycle target','切换目标','Cambiar objetivo'],
  apron:['Main apron','主停机坪','Plataforma central'],
  target:['Target','目标','Objetivo'],survey:['Survey site','勘测点','Zona de estudio'],
  eva:['Step outside','出舱','Salir a pie'],continue:['Continue trip','继续任务','Seguir viaje'],
  retry:['Retry','重试','Reintentar'],exit:['Exit','退出','Salir'],confirm:['Confirm','确认','Confirmar'],
  test:['Guard test · 44 m','保护测试 · 44 米','Prueba de Guard · 44 m'],
  normal:['Landing practice','着陆练习','Práctica de descenso'],
  landed:['Landed','已着陆','En tierra'],departed:['Climb complete','爬升完成','Ascenso completo'],
  crashed:['Ship lost','飞船损毁','Nave perdida'],flying:['Flying','飞行中','En vuelo'],
  agl:['Height','离地高度','Altura'],vertical:['Vertical','垂直速度','Vertical'],
  drift:['Drift','漂移','Deriva'],pitch:['Pitch','俯仰','Cabeceo'],roll:['Bank','坡度','Alabeo'],
  margin:['Brake margin','制动余量','Margen de frenado'],fuel:['Fuel','燃料','Combustible'],
  touchV:['Sink at contact','接地下沉率','Descenso al tocar'],
  sinkMargin:['Sink margin','下沉率余量','Margen vertical'],
  driftMargin:['Drift margin','漂移余量','Margen lateral'],
  impact:['At contact','接地时','Al tocar'],
  predicted:['Guard forecast','保护预测','Pronóstico de Guard'],
  without:['Off','关闭','Desactivado'],with:['On','开启','Activado'],
  burn:['Burn','消耗','Consumo'],gate:['120 m gate','120 米交接点','Umbral de 120 m'],
  reserve:['Reserve','返航储备','Reserva'],spent:['Used','消耗','Consumo'],
  power:['Throttle','油门','Acelerador'],actual:['Actual','实际','Real'],command:['Set','设定','Orden'],
  hoverPower:['Level hover','水平悬停','Suspensión'],brake:['Brake','制动','Frenar'],
  thrust:['Thrust','推力','Empuje'],ballistic:['Free fall','自由落体','Caída libre'],
  tracking:['Restore tracking on both controllers','请恢复双手柄追踪','Recupera el seguimiento de ambos mandos'],
  grips:['Release both grips','松开两个握把','Suelta ambos agarres'],
  sticks:['Center the sticks','让两个摇杆回中','Centra las palancas'],
  release:['Release triggers and buttons','松开扳机和按钮','Suelta gatillos y botones'],
  trim:['Set thrust yourself','自行设定推力','Ajusta el empuje'],
  settle:['Release to brake','松开自动制动','Suelta para frenar'],
  auto:['Fly to target','自动飞向目标','Volar al objetivo'],
  stop:['Brake and hold','制动并悬停','Frenar y sostener'],
  climb:['Climb and hold','爬升并悬停','Subir y sostener'],
  departure:['Climb to 120 m','爬升至 120 米','Subir a 120 m'],
  surface:['Lunar EVA','月面活动','Paseo lunar'],path:['Resume route','返回航线','Retomar ruta'],
  again:['Restart segment','重新开始此段','Repetir tramo'],
  quit:['Leave practice','结束训练','Fin de práctica'],end:['Leave flight','结束飞行','Salir del vuelo'],
  laser:['Aim either pointer and pull the trigger.','用任一手柄指向菜单并扣动扳机。','Apunta con cualquier mando y pulsa el gatillo.'],
  keys:['WASD translate · Q/E yaw · R/F rise or descend · Space brakes','WASD 平移 · Q/E 偏航 · R/F 升降 · 空格制动','WASD mover · Q/E girar · R/F subir o bajar · Espacio frena'],
  keyTilt:['Arrows pitch and bank · Shift fine · R/F adjusts manual throttle','方向键控制俯仰与坡度 · Shift 微调 · 手动模式用 R/F 调油门','Flechas para cabeceo y alabeo · Mayús para precisión · R/F regula el empuje manual'],
  touch:['Left pad moves · Right pad turns and lifts · Drag the sky to tilt','左盘平移 · 右盘偏航与升降 · 拖动画面调整姿态','Mueve con el pad izquierdo · Gira y sube con el derecho · Arrastra para inclinar'],
  sticksFly:['Left stick moves · Right turns and lifts · Hold A to brake · X gear','左摇杆平移 · 右摇杆偏航与升降 · 按住 A 制动 · X 起落架','Izquierda mueve · Derecha gira y sube · Mantén A para frenar · X tren'],
  grab:['Grip anywhere · Slide left hand for throttle · Tilt right hand to steer','随处握住 · 前后移动左手调油门 · 倾斜右手控制姿态','Agarra donde quieras · Desliza la izquierda para acelerar · Inclina la derecha para pilotar'],
  fine:['Hold the trigger before gripping for fine control','先扣扳机再握住可微调','Pulsa el gatillo antes de agarrar para ajustar con precisión'],
  takeoverHelp:['Move a stick for assist. Moving the throttle selects manual.','推摇杆切换到辅助模式，移动油门切换到手动模式。','Mueve un mando para recibir asistencia. El acelerador activa el modo manual.'],
  crewHelp:['Crew is flying. Select Assist to fly by hand.','机组正在驾驶，选择辅助即可接管。','La tripulación pilota. Elige Asistencia para tomar el mando.'],
  align:['1   Steer toward the amber diamond. The blue arrow shows drift.','1   朝琥珀色菱形移动。蓝色箭头表示漂移。','1   Ve al rombo ámbar. La flecha azul indica la deriva.'],
  slow:['2   Brake until drift is near zero. Lower the gear.','2   制动至漂移接近零，放下起落架。','2   Frena hasta anular la deriva y baja el tren.'],
  land:['3   Hold Shift + F for a gentle final descent.','3   按住 Shift + F 缓慢着陆。','3   Mantén Mayús + F para bajar con suavidad.'],
  landPad:['3   Ease the right stick back. Aim for 1 m/s down.','3   轻轻后拉右摇杆，保持约 1 米/秒下降。','3   Tira un poco del mando derecho. Baja a 1 m/s.'],
  manualHelp:['Manual holds throttle. Match hover thrust, then ease off to descend.','手动模式保持油门。先调至悬停推力，再略减油门下降。','El mando manual mantiene el empuje. Iguala la suspensión y reduce un poco para bajar.'],
  assistHelp:['Release the controls to brake. Hovering burns fuel.','松开控制即可制动。悬停消耗燃料。','Suelta los mandos para frenar. Mantener altura consume combustible.'],
  guarded:['Guard has control. Disarm to change pilot mode.','保护已接管，关闭保护可切换驾驶模式。','Guard tiene el mando. Desactívalo para cambiar de modo.'],
  disarm:['Confirm Guard to stop the recovery.','再次选择保护以停止自动救援。','Confirma Guard para detener la recuperación.'],
  short:['Below return reserve','低于返航储备','Por debajo de la reserva de regreso'],
  returnHome:['Return to the apron · Lift, choose Home, then Crew.','返回主停机坪 · 先升起，选择原点，再选择机组。','Vuelve a la plataforma · Elige Elevar, Inicio y Tripulación.'],
  back:['Choose Crew to descend again.','选择机组再次下降。','Elige Tripulación para volver a descender.'],
  landing:['Open the menu to choose your next step.','打开菜单选择下一步。','Abre el menú para elegir el siguiente paso.']
};
const notes={
  rock:['Obstacle','障碍物','Obstáculo'],slope:['Steep terrain','坡度过大','Pendiente excesiva'],
  gear:['Gear unlocked','起落架未锁定','Tren sin bloquear'],attitude:['Excessive tilt','倾角过大','Inclinación excesiva'],
  sink:['Hard impact','下降过快','Impacto fuerte'],drift:['Excessive drift','漂移过快','Deriva excesiva'],
  dry:['Out of fuel','燃料耗尽','Sin combustible'],hull:['Hull strike','机身触地','Golpe en el fuselaje'],
  down:['Gear lowering','起落架放下中','Bajando el tren'],up:['Gear retracting','起落架收起中','Recogiendo el tren'],
  armed:['Guard armed','保护待命','Guard armado'],off:['Guard off','保护关闭','Guard desactivado'],
  manual:terms.manualHelp,assist:terms.assistHelp,crew:terms.crewHelp,takeover:terms.guarded,
  abort:terms.climb,launch:terms.departure
};
const copy=[0,1,2].map(i=>Object.fromEntries(Object.entries(terms).map(([id,row])=>[id,row[i]])));
const f=Number.isFinite;
const fmt=(x,n=1)=>f(x)?x.toFixed(n):'—';
const m=x=>fmt(x,Math.abs(x)<10?1:0)+' m';
const pct=x=>fmt(x*100,1)+'%';
const signed=x=>(x>=.05?'+':'')+fmt(Math.abs(x)<.05?0:x);
const degrees=x=>signed(x*180/Math.PI)+'°';
const time=v=>String(Math.floor(v)).padStart(2,'0');
const direction=(x,pos,neg)=>!f(x)?'—':(Math.abs(x)<.05?'':x>0?pos:neg)+fmt(Math.abs(x));
export function navigation22(s){
  const c=Math.cos(s.yaw),a=Math.sin(s.yaw),x=s.target.x-s.x,z=s.target.z-s.z;
  const forward=c*x+a*z,right=c*z-a*x,range=Math.hypot(x,z);
  const vx=s.contact?.vx??s.vx,vz=s.contact?.vz??s.vz;
  const ahead=c*vx+a*vz,across=c*vz-a*vx;
  return {forward,right,range,ahead,across,
    offset:direction(forward,'↑','↓')+'  '+direction(right,'→','←')+' m',
    motion:direction(ahead,'↑','↓')+'  '+direction(across,'→','←')+' m/s'};
}
export function field22(s,d,e={}){
  const i=({'zh-Hans':1,es:2})[e.lang]??0;
  const l=s.contact&&s.mode!=='flying'?{...copy[i],vertical:copy[i].touchV,margin:copy[i].sinkMargin}:copy[i];
  const note=id=>notes[id]?.[i]||l[id]||'';
  const nav=navigation22(s),home=Math.hypot(s.target.x,s.target.z)<.1;
  const flying=s.mode==='flying',landed=s.mode==='landed',departed=s.mode==='departed',available=flying&&!s.taken;
  const contact=!flying&&s.contact,vy=contact?.vy??s.vy;
  const camera=l[e.camera]||l.chase;
  const guard=l[s.taken&&flying?'takeover':s.guard?'armed':'off'];
  const gear=s.gear<=0?l.up:s.gear>=1?l.deployed:(s.gearDown?'↓ ':'↑ ')+Math.round(s.gear*100)+'%';
  const site=l[s.site]+'  ·  '+l[e.practice?'practice':'mission'];
  const phase=!flying?l[s.mode]:s.taken?l.guard+' · '+l.takeover:
    s.phase==='abort'?l.climb:l[s.phase]||l[s.pilot];
  const target=home?l.apron:l.survey;
  const tiny=f(s.prop)&&s.prop<e.reserve,failed=s.mode==='crashed';
  const risk=flying&&(s.guardLost?'unreachable':d.risk);
  const alert=failed||!!risk||tiny||flying&&s.prop<=0;
  const warning=failed?l.crashed+'  ·  '+note(s.reason):flying&&s.prop<=0?note('dry'):
    risk==='unsafe'&&d.hazard?l.target+' · '+note(d.hazard):risk?note(risk):tiny?l.short:'';
  const away=landed&&!e.canContinue&&Math.hypot(s.x,s.z)>3;
  const cue=away?l.returnHome:departed?l.back:!flying?l.landing:s.taken?l.guarded:
    s.launchArmed?l.gate+' · '+l.departure:s.pilot==='crew'?l.crewHelp:
    s.pilot==='manual'?l.manualHelp:nav.range>8?l.align:d.horizontal>.5||s.gear<1?l.slow:
    e.controller?l.landPad:l.land;
  const status=l[e.lock]||(e.confirm==='guard'&&l.disarm)||e.status||warning||e.tip||
    (flying&&s.elapsed<s.noticeUntil&&note(s.note))||cue;
  const sub={manual:l.trim,assist:l.settle,crew:l.auto,hover:l.stop,abort:l.climb,launch:l.departure,
    gear:gear,guard:guard,home:l.apron,lift:l.shortClimb,next:fmt(s.target.x,0)+' / '+fmt(s.target.z,0)+' m',
    camera,language:['English','简体中文','Español'][i],eva:l.surface,continue:l.path,
    retry:l.again,exit:l[e.practice?'quit':'end']};
  const disabled={manual:!available,assist:!available,crew:!available&&!departed,guard:!flying,
    gear:!available||s.onSupport,hover:!available,abort:!available&&!landed,launch:e.canLaunch===false||!landed,
    lift:!landed||!s.prop,test:!e.practice,
    home:!available,next:!available,eva:!e.canEVA,continue:!e.canContinue,retry:e.canRetry===false,exit:e.canExit===false};
  const selected={manual:s.pilot==='manual'&&available,assist:s.pilot==='assist'&&available,
    crew:s.pilot==='crew'&&available,hover:s.phase==='hold'&&available,guard:s.guard,gear:s.gearDown,home};
  const buttons=Object.fromEntries([...panelIds22,'resume','center','leave','enter','menu','brake','test'].map(id=>[id,{
    name:e.confirm===id?l.confirm+' · '+l[id]:id==='test'&&(e.danger||e.kind==='danger')?l.normal:l[id],
    sub:sub[id]||'',disabled:!!disabled[id],
    active:!!selected[id],main:id==='resume'||id==='eva'&&e.canEVA||id==='continue'&&!e.canEVA&&e.canContinue,
    warn:e.confirm===id
  }]));
  const kg=x=>fmt(x,x<10?1:0)+' kg',proof=s.guardProof;
  const forecast=proof?[l.predicted,l.without+' · '+l[proof.loss.mode],l.with+' · '+l[proof.recovery.mode],
    l.burn+' '+kg(proof.prop-proof.recovery.prop)].join('   /   '):'';
  const impact=contact?[l.impact,l.drift+' '+fmt(contact.horizontal,2)+' m/s',
    l.driftMargin+' '+fmt(LIMIT22.drift-contact.horizontal,2)+' m/s'].join('   /   '):'';
  return {l,site,clock:time(s.elapsed/60)+':'+time(s.elapsed%60),phase,flying,landed,failed,buttons,nav,target,
    gear,guard,camera,alert,risk,warning,status,cue,contact,manual:s.pilot==='manual',forecast,impact,
    agl:m(d.agl),vertical:contact?fmt(contact.sink,2)+' m/s':direction(vy,'↑ ','↓ ')+' m/s',
    drift:fmt(contact?.horizontal??d.horizontal)+' m/s',
    pitch:degrees(s.pitch),bank:degrees(s.roll),range:m(nav.range),
    margin:contact?fmt(LIMIT22.sink-contact.sink,2)+' m/s':flying?m(d.margin):'—',
    prop:kg(s.prop),spent:kg(s.spent),reserve:f(e.reserve)&&e.reserve>0?kg(e.reserve):'',
    power:pct(s.throttle),command:pct(s.throttleCommand),hover:pct(d.hover),
    actual:s.throttle,cmd:s.throttleCommand,reference:d.hover,
    hazard:note(d.hazard),thrust:fmt(d.thrust/1000,0)+' kN',eta:flying&&f(d.eta)?fmt(d.eta)+' s':'—'
  };
}
