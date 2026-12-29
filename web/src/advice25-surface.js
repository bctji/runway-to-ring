// The Ring pack, lunar suit, habitat and spacecraft have separate stores.
const ladder='At the ladder, choose Board Zero-One.|在舷梯旁选择登上 Zero-One。|Junto a la escalera elige Subir a Zero-One.';
const verify='Check both doors and pressure after the cycle.|循环后核对两扇门和压力。|Comprueba ambas puertas y la presión al terminar.';
const tasks={
 cache:'Check supplies at the gold lander.|在金色着陆器旁查看补给。|Revisa suministros junto al módulo dorado.',
 rover:'Deploy or board the rover at the marker.|在标记处展开或登上月球车。|Despliega o aborda el vehículo en la marca.',
 sample:'Walk to a marked rock and take a sample.|走到标记岩石旁采集样本。|Acércate a una roca marcada y toma una muestra.',
 science:'Set out the science kit beyond the 24 m zone.|在 24 米着陆区外部署科学仪器。|Instala el instrumento fuera de la zona de 24 m.',
 solar:'Place the solar array near the science unit.|在科学仪器附近部署太阳能板。|Coloca el panel solar junto al instrumento.',
 beacon:'Check the beacon marker near the array.|检查太阳能板旁的信标标记。|Revisa la marca de la baliza junto al panel.',
 habitat:'Place the habitat shell on level ground.|在平地上部署居住舱外壳。|Instala el hábitat en suelo llano.',
 board:ladder
};
function ring({a,id,t,card,missing,pct,unit,n}){
 const e=a.eva,s=a.suit;
 if(!e)return missing();
 if(e.rescue||e.earth)return card('walk.rescue','watch','On foot after escape.|逃生后步行中。|A pie tras el rescate.',
   'Use the recovery panel. The ship is separate.|请查看救援面板。飞船状态独立。|Consulta el panel de rescate. La nave está separada.');
 if(!s)return card('walk.boots',e.canArm?'info':'watch',
   e.open?'On foot on the open Ring.|正在开放环站步行。|A pie en el Anillo abierto.':
    'The powered pack needs the open Ring.|动力背包需要开放环站。|La mochila requiere el Anillo abierto.',
   [id==='return'||id==='crew'||id==='moon'?'Use the ship ladder to board before departure.|出发前请沿舷梯登机。|Sube a la nave por la escalera antes de partir.':
    e.canArm?'Choose Arm pack (P) or Pack flight in VR.|选择启用背包（P），或在 VR 选择背包飞行。|Elige Activar mochila (P) o Vuelo con mochila en RV.':
     'Stand clear of doors and ladders on dry ground.|在干地站稳，远离门和舷梯。|Párate en suelo seco lejos de puertas y escaleras.',
    e.craft&&'At the ladder choose Use to board.|在舷梯处选择使用登机。|En la escalera elige Usar para subir.'],
   [e.t!=null&&t('Walk clock $0 s|步行时钟 $0 秒|Reloj a pie $0 s',n(e.t,1))],['suit','arrival']);
 const rows=[t('Pack $0 · air $1|背包 $0 · 供气 $1|Mochila $0 · aire $1',unit(s.fuel,'kg',2),unit(s.air,'s')),
   t('Charge $0 · heat $1|电量 $0 · 热量 $1|Carga $0 · calor $1',pct(s.charge),pct(s.heat)),
   s.line?unit(s.line,'m',1)+' · '+unit(s.tension,'N'):s.protect?'Pack Guard on|背包保护开启|Guard de mochila activo':'Pack Guard off|背包保护关闭|Guard de mochila apagado'];
 const danger=s.failed||s.snag||s.limited||s.blocked||s.guard;
 return card('pack.'+(s.failed?'failed':s.snag?'snag':danger?'risk':s.grounded?'down':'flight'),
   s.failed?'hold':danger?'watch':'info',
   s.failed?'Pack flight ended.|背包飞行已结束。|Terminó el vuelo con mochila.':
   s.snag?'The line is snagged.|系绳被卡住。|Cable enganchado.':
   s.guard||s.blocked?'Pack Guard is braking.|背包保护正在制动。|Guard de mochila está frenando.':
   s.limited?'Pack output limited.|背包输出受限。|Empuje de mochila limitado.':
   s.broken?'Tether broken.|系绳断裂。|Cable roto.':
   s.assist?'Pack route assist active.|背包航线辅助已开启。|Asistencia de ruta activa.':'Pack instruments active.|背包仪表已开启。|Instrumentos de mochila activos.',
   s.failed?'Retry starts a new practice.|重试开始新练习。|Reintentar inicia otra práctica.':
   [s.snag?'Pay out line (X). Recheck tension.|放绳（X），再次查看张力。|Suelta cable (X) y comprueba tensión.':
    !s.grounded?'Brake and settle upright before stowing.|收起前请制动并保持直立落地。|Frena y apóyate erguido antes de guardar la mochila.':
    s.shot||s.line?'Release the line before stowing.|收起背包前先释放系绳。|Suelta el cable antes de guardar la mochila.':
    s.canStow?'Stow pack (P) to walk and board.|收起背包（P）后步行登机。|Guarda la mochila (P) para ir a pie y subir.':
    'Let thrust settle with both feet down.|双脚落地后等待推力稳定。|Apoya los pies y espera a que se estabilice el empuje.',
    'Check return reserves before another hop.|再次起跳前检查返程余量。|Revisa las reservas de vuelta antes de otro salto.'],rows,['suit','eva','arrival']);
}
function housing({a,id,t,card,missing,unit,n,pct}){
 const h=a.hab,e=a.eva;
 if(!h)return missing('No habitat instruments at this location.|此处没有居住舱仪表。|Sin instrumentos del hábitat aquí.',
    tasks[e?.next]||'Check the four surface kits.|检查四套月面设备。|Revisa los cuatro kits de superficie.',['eva','suit']);
 const lock=id==='airlock'||h.where==='lock'||id==='return';
 const rows=[t('Cabin $0 · lock $1|居住舱 $0 · 气闸 $1|Cabina $0 · esclusa $1',unit(h.pressureKPa,'kPa',1),unit(h.lockKPa,'kPa',1)),
   lock?t('Inner $0 · outer $1 open|内门开度 $0 · 外门 $1|Apertura int. $0 · ext. $1',pct(h.inner),pct(h.outer)):
    t('O₂ $0 · CO₂ $1 · $2',unit(h.oxygenKPa,'kPa',1),unit(h.co2KPa,'kPa',2),unit(h.tempC,'°C',1)),
   t('Solar $0 · load $1 · $2|光伏 $0 · 负荷 $1 · $2|Solar $0 · uso $1 · $2',unit(h.solarW,'W'),unit(h.loadW,'W'),unit(h.batteryWh,'Wh'))];
 const say=(code,level,msg,step)=>card('hab.'+code,level,msg,step,rows,['airlock','hab','suit']);
 if(h.tripped||h.brown||!h.powered)return say('power','hold',
   h.tripped?'Habitat bus tripped.|居住舱母线跳闸。|Circuito del hábitat abierto.':'Habitat power unavailable.|居住舱供电不可用。|Hábitat sin energía.',
   [h.tripped?'Housing → Reset bus. Check the power reading.|居住舱 → 重接母线。查看供电读数。|Hábitat → Rearmar circuito. Verifica la energía.':
    h.shaded?'Uncover the array. Check battery recovery.|移开遮挡，检查电量恢复情况。|Destapa el panel y verifica la recarga.':
    'Watch solar input. Recovery requires 36 Wh.|观察光伏功率，恢复供电需 36 Wh。|Comprueba la entrada solar. Se requieren 36 Wh.',
    h.where!=='outside'&&'Suit escape vents lock gas.|应急出舱会排空气闸。|La salida de emergencia purga la esclusa.']);
 if(h.leak)return say('leak','hold','Seal leak. Stay on suit air.|密封泄漏。请使用航天服供氧。|Fuga de aire. Usa el aire del traje.',
   [h.kits>0?h.can?.repair?'Housing → Repair seal consumes one kit.|居住舱 → 修复密封消耗一个维修件。|Hábitat → Reparar sello consume un kit.':
    'On foot, approach the outer hatch with a kit.|携带维修件步行靠近外舱门。|Acércate a pie a la puerta exterior con un kit.':
    'No seal kit. Check freight supplies.|没有维修件。请查看货运补给。|Sin kit. Comprueba los suministros.',
    'Verify pressure and oxygen before trusting cabin air.|先核对气压和氧气再使用舱内供氧。|Comprueba presión y O₂ antes de usar el aire de cabina.']);
 if(!h.pump||h.isolated&&h.cycle!=='out'&&h.where!=='inside')
   return say('pump','hold','Habitat gas flow restricted.|居住舱供气受限。|Suministro de gas limitado.',
    [h.pump?'Check Restore gas in Housing.|请在居住舱面板查看恢复供气。|Revisa Conectar gas en Hábitat.':
      'Check Start pump in Housing.|请在居住舱面板查看开启气泵。|Revisa Activar bomba en Hábitat.',verify]);
 if(h.work!=='idle')return say('work','watch',h.obstructed?'Annex clearance blocked.|附舱位置被占用。|Zona del anexo bloqueada.':
    h.work==='expand'?'Annex assembly in progress.|正在扩建附舱。|Montaje del anexo en curso.':
    'Cabin pressurization in progress.|居住舱正在加压。|Presurización en curso.',
    h.obstructed?'Keep the annex site clear.|请清空附舱位置。|Despeja la zona del anexo.':
    t('Work $0 s. Resume and check completion.|已工作 $0 秒。继续后确认完工。|Trabajo $0 s. Reanuda y verifica el final.',n(h.workTime,1)));
 if(!h.commissioned)return say('empty','watch','The shell is unpressurized.|居住舱外壳尚未加压。|Módulo sin presurizar.',
    [!h.nearDoor?'Approach the outer hatch on foot.|步行靠近外舱门。|Acércate a pie a la puerta exterior.':
     h.can?.commission?'Housing → Pressurize. Allow 8 powered seconds.|居住舱 → 加压。需供电运行 8 秒。|Hábitat → Presurizar. Requiere 8 s con energía.':
      'Check stored gas, EVA time and suit reserves.|检查储气、舱外时间和航天服余量。|Revisa gas, tiempo y reservas del traje.',verify]);
 if(!h.safe)return say('unsafe','hold','Cabin air outside limits.|舱内空气超限。|Aire de cabina fuera de límites.',
   ['Keep suit air. Check pressure, O₂, CO₂ and heat.|保持航天服供氧。查看气压、氧气、二氧化碳和温度。|Usa el traje. Revisa presión, O₂, CO₂ y temperatura.',
    h.where!=='outside'&&'Suit escape vents lock gas.|应急出舱会排空气闸。|La salida de emergencia purga la esclusa.']);
 if(h.cycle!=='idle')return say('cycle','watch',h.cycle==='in'?'Inbound lock cycle.|气闸正在进舱循环。|Esclusa en ciclo de entrada.':
    'Outbound lock cycle.|气闸正在出舱循环。|Esclusa en ciclo de salida.',
    [t('$0 / 6 s. Resume and check motion.|$0 / 6 秒，继续后检查进度。|$0 / 6 s. Reanuda y comprueba el avance.',n(h.cycleTime,1)),verify]);
 if(lock){
  const inside=h.where==='inside',can=inside?h.can?.exit:h.can?.enter;
  return say('hatch',can?'info':'watch',inside?'Inside Homestead One.|已在家园一号舱内。|Dentro de Homestead One.':
    'Outside the habitat.|在居住舱外。|Fuera del hábitat.',
    [can?inside?'Choose Step outside for a normal cycle.|选择返回舱外，开始正常循环。|Elige Salir al exterior para el ciclo normal.':
      'Choose Enter cabin and wait for equalization.|选择进入居住舱并等待气压平衡。|Elige Entrar en cabina y espera la igualación.':
      !h.door?'Check obstructions at the outer door.|检查外舱门前的障碍。|Revisa obstáculos junto a la puerta exterior.':
      !h.nearDoor?inside?'Walk to the inner hatch.|请走到内舱门。|Camina a la puerta interior.':'Approach the outer hatch on foot.|步行靠近外舱门。|Acércate a pie a la puerta exterior.':
      'Check gas, equalization and EVA time.|检查储气、均压和舱外时间。|Revisa gas, igualación y tiempo de EVA.',verify]);
 }
 const cargo=h.cargo;
 const next=cargo==='landed'||cargo==='delivered'?h.nearCargo?
    cargo==='landed'?'Choose Unload at the lander.|在着陆器旁选择卸下货物。|Elige Descargar junto al módulo.':
    'Claim pallet to receive the supplies.|领取货物后补给才会入库。|Elige Recibir carga para sumarla al inventario.':
    'Walk to the cargo lander to collect supplies.|步行到货运着陆器旁领取物资。|Ve a pie al módulo de carga para recoger suministros.':
    cargo==='unloading'?'Wait for unloading before claiming.|卸货结束后再领取。|Espera la descarga antes de recoger.':
    ['queued','flight'].includes(cargo)?'Keep the landing area clear.|请保持着陆区域畅通。|Deja libre la zona de aterrizaje.':
    h.expanded?'Use Next station to visit the lab.|选择下一处前往研究舱。|Usa Siguiente puesto para visitar el laboratorio.':
    h.modules>0?h.can?.expand?'Housing → Add annex. Recheck air afterward.|居住舱 → 扩建附舱。之后复查空气。|Hábitat → Añadir anexo. Vuelve a comprobar el aire.':
    'Check annex clearance and gas inside the cabin.|在舱内检查附舱净空和储气。|Comprueba espacio y gas del anexo en cabina.':
    h.can?.dispatch?'Request a module, two kits and gas with Send supplies.|派送补给可运来舱段、两个维修件和气体。|Pide un módulo, dos kits y gas con Enviar suministros.':
    'Check remaining flights and landing clearance.|核对剩余货运次数和着陆净空。|Verifica vuelos restantes y zona de aterrizaje.';
 return say('safe','info','Cabin air within limits.|舱内空气在限值内。|Aire de cabina dentro de límites.',
   [t('Kits $0 · modules $1 · flights $2|维修件 $0 · 舱段 $1 · 货运 $2|Kits $0 · módulos $1 · vuelos $2',h.kits,h.modules,h.flights),next]);
}
export function surface25(q){
 const {a,id,t,card,missing,pct,n,unit,dist}=q;
 if(a.mode==='walk')return ['hab','airlock'].includes(id)?missing():ring(q);
 if(a.mode!=='surface'){
   if(id==='eva'&&(a.moon?.canEVA||a.pilot?.canEVA))return card('eva.exit','info','Lunar EVA option indicated.|已显示月面出舱选项。|Opción de EVA lunar disponible.',
    a.pilot?'Step outside checks the handoff first.|出舱前系统会检查交接。|Salir a pie verifica el enlace primero.':
      'Choose Leave the ship and check suit reserves.|选择出舱探索并检查航天服余量。|Elige Salir de la nave y revisa las reservas.',[],['suit','hab']);
   if(id==='eva'&&a.flight?.deck?.onDeck&&a.flight.open)return card('eva.pad','watch','On the open Ring deck.|已在开放环站甲板上。|En cubierta del Anillo abierto.',
    ['Park, idle and disconnect first.|先停稳、推力归零并断开连接。|Estaciona, corta empuje y desconecta.',
     'Walk (Enter) uses the ladder. Check gear before leaving.|步行键 Enter 使用舷梯。离开前检查起落架。|Caminar (Enter) usa la escalera. Comprueba el tren.'],[],['service','gear','suit']);
   return missing('No active surface feed.|没有当前地面活动数据。|Sin datos de superficie activos.',
    'Check the surface panel after stepping outside.|出舱后查看地面活动面板。|Consulta el panel de superficie al salir.',['moon','return']);
 }
 if(['gear','radio','boost','crew','guard','trajectory','moon','history'].includes(id))return missing('The pilot is on lunar EVA.|驾驶员正在月面活动。|El piloto está en EVA lunar.',ladder,['suit','return']);
 const s=a.suit,e=a.eva,h=a.hab;
 if(!s||!e)return missing();
 const inside=h&&h.where!=='outside',low=s.left<90||s.oxygen<.13||s.power<.13||s.heat>.9;
 if(['hab','airlock'].includes(id)||inside&&['brief','eva','return','power','heat'].includes(id))return housing(q);
 const home=id==='return'||low;
 const rows=[t('Suit O₂ $0 · power $1|航天服氧气 $0 · 电量 $1|Traje O₂ $0 · carga $1',pct(s.oxygen),pct(s.power)),
  t('Jet fuel $0 · heat $1|喷气燃料 $0 · 热量 $1|Propulsor $0 · calor $1',pct(s.prop),pct(s.heat)),
  t('Ladder $0 · time left $1|舷梯 $0 · 剩余 $1|Escalera $0 · queda $1',dist(e.ladder),unit(s.left,'s'))];
 const need=e.mode==='rover'?'Brake to a stop and step out.|刹停后再下车。|Frena hasta detenerte y baja del vehículo.':
   e.mode==='jet'?'Descend gently and settle on foot.|缓慢下降，双脚站稳。|Desciende suavemente y apóyate a pie.':
   !e.board?'Walk back to the ladder.|走回舷梯。|Vuelve a pie a la escalera.':null;
 if(home)return card('eva.return',low?'hold':'watch',low?'Suit or time reserve low.|航天服余量或时间不足。|Queda poco tiempo o reserva de traje.':
   'Board before planning departure.|登机后再规划出发。|Sube a bordo antes de planear la salida.',
   [inside?'Use the Airlock checklist first.|先查看气闸清单。|Revisa primero la esclusa.':need,ladder,
    a.practice?'Boarding ends practice.|登机结束练习。|Subir finaliza la práctica.':'Recheck lift time and ship fuel aboard.|登机后复查起飞时间和飞船燃料。|A bordo revisa la hora de salida y el combustible.'],rows,['airlock','suit']);
 if(id==='suit'||id==='fuel'||id==='heat'||id==='power')return card('suit','info','Lunar suit readings.|月面航天服读数。|Lecturas del traje lunar.',
   ['Hovering uses jet fuel. Watch heat and time.|悬停消耗背包燃料，注意热量和时间。|Flotar gasta combustible. Vigila calor y tiempo.',
    'Check charging while stopped near the array.|在太阳能板旁停稳，检查充电情况。|Detente junto al panel y verifica la recarga.'],rows,['return','hab']);
 const task=Object.hasOwn(tasks,e.next)?tasks[e.next]:ladder;
 return card('eva.'+e.next,'info',t('Samples $0 · structures $1/4|样本 $0 · 设施 $1/4|Muestras $0 · estructuras $1/4',n(e.samples),n(e.kits)),
   [e.mode==='rover'||e.mode==='jet'?need:null,task,t('Marker $0. Check Interact on arrival.|标记距离 $0。抵达后查看互动提示。|Marca a $0. Revisa Interactuar al llegar.',dist(e.distance))],rows,['suit','hab','return']);
}
