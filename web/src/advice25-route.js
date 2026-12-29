// Transfer, pilot segment, and native return never share a fuel balance.
import {delta17} from './surface17.js';
import {traffic25} from './advice25-traffic.js';
const routes={free:'Free return|自由返回|Retorno libre',orbit:'Lunar orbit|绕月|Órbita lunar',land:'Land & return|登月返航|Alunizar y volver'};
const phases=['Hold|等待|Espera','Takeoff roll|起飞滑跑|Carrera','Rotation|抬轮|Rotación','Climb|爬升|Ascenso',
 'Ascent|上升|Ascenso','Insertion|入轨|Inserción','Orbit|在轨|Órbita'];
const home=['','Leaving the Ring|离开环站|Salida del Anillo','Waiting for a pass|等待窗口|Esperando paso',
 'Deorbit burn|离轨点火|Frenado orbital','Entry coast|再入滑行|Hacia reentrada','Reentry|再入|Reentrada',
 'Terminal area|终端区|Área terminal','Approach|进近|Aproximación','Flare|拉平|Recogida','Rollout|滑跑|Rodaje','Stopped|停稳|Parada'];
const lunar={
 window:'Departure window|出发窗口|Ventana de salida',injection:'Injection|注入|Inyección',outbound:'Outbound|飞往月球|Ida',
 correction:'Correction|修正|Corrección',closing:'Drift correction|漂移修正|Corrección de deriva',trim:'Trim burn|微调点火|Ajuste',
 approach:'Lunar approach|接近月球|Llegada lunar',capture:'Lunar capture|月球捕获|Captura lunar',orbit:routes.orbit,
 descent:'Powered descent|动力下降|Descenso propulsado',surface:'Landed|月面停靠|En superficie',ascent:'Ascent|上升|Ascenso',
 parking:'Parking orbit|停泊轨道|Órbita de espera',transEarth:'Return burn|返航点火|Quema de regreso',flyby:'Lunar pass|飞掠月球|Sobrevuelo',
 inbound:'Earthbound|飞往地球|Hacia la Tierra',earthBrake:'Earth braking|地球制动|Frenado terrestre',
 entryCoast:'Approach to entry|接近再入|Hacia reentrada',entry:'Entry interface|再入界面|Interfaz de entrada',
 atmosphere:'Entry heating|再入加热|Calentamiento',terminal:'Terminal area|终端区|Área terminal',failed:'Flight ended|飞行结束|Vuelo terminado'
};
const recheck='After any change, recheck the plan and the tank.|操作后重新核对计划和油量。|Tras cada cambio, revisa el plan y el tanque.';
const hose='Disconnect the hose and verify zero flow.|断开油管并确认流量归零。|Desconecta la manguera y confirma caudal cero.';
const gate='The crew checks the corridor again at entry.|再入时机组会复核走廊。|La tripulación revisa el corredor al entrar.';
const radio='Check the approach again on Traffic.|再次在交通面板检查进近。|Vuelve a revisar la aproximación en Tráfico.';
function budgets({a,t,kg}){
 const m=a.moon,p=m?.plan;
 return [t('Tank $0 · Depot $1|油箱 $0 · 储库 $1|Tanque $0 · Depósito $1',kg(a.fuel?.prop),kg(a.fuel?.stock)),
   m&&t('$0 · target $1|$0 · 目标 $1|$0 · objetivo $1',t(routes[m.route]||'—'),kg(m.wanted)),
   p&&t('Plan $0 · entry est. $1|计划需 $0 · 再入预计 $1|Plan $0 · entrada est. $1',kg(p.required),kg(p.reserve))];
}
function depart(q){
 const {a,t,card,kg,missing,finite}=q,m=a.moon,f=a.flight,p=m?.plan,u=a.fuel;
 if(!m||!f)return missing('Moon desk unavailable.|月球面板不可用。|Panel lunar no disponible.');
 const say=(code,level,msg,steps)=>card('depart.'+code,level,msg,steps,budgets(q),['fuel','trajectory','boost']);
 if(m.returning)return nativeReturn(q);
 if(m.departing)return say('lift','info','Crew climbing to the hold.|机组正在爬升至等待点。|La tripulación asciende al punto de espera.',
   'Check measured fuel at the hold before injection.|到达等待点后核实注入前的实测油量。|En espera verifica el combustible antes de la inyección.');
 if(m.fueling||u?.open)return say('load','hold',u?.open?'The hose is connected.|油管仍连接。|Manguera conectada.':
   'Loading sequence active.|加注流程进行中。|Secuencia de carga activa.',
   [m.fueling?'Watch T1 and fuel flow. Wait for disconnect.|观察 T1 和流量，等待断开。|Observa T1 y el caudal hasta la desconexión.':hose,recheck]);
 if(!m.ready||a.boost?.remote||a.service?.active)return say('busy','hold','Return to ordinary flight first.|请先回到正常飞行。|Vuelve al vuelo normal.',
   a.boost?.remote?'Select Zero-One to leave remote view.|选择 Zero-One 退出遥控视图。|Elige Zero-One para salir del mando remoto.':
    'Finish the current activity and check Moon again.|结束当前活动后再查月球面板。|Termina la actividad y revisa Luna de nuevo.');
 if(!m.docked&&!m.atHold)return say('location','hold','Start parked on the open Ring or at port hold.|从开放环站停机坪或端口等待点出发。|Parte desde el Anillo abierto o el punto de espera.',
   'Pad 2 on the Moon desk starts a new flight.|月球面板的 2 号坪会开始新飞行。|Plataforma 2 en Luna inicia otro vuelo.');
 if(m.entryMode==='direct'||m.bias&&m.correct===false)return say('exercise','hold',
   m.entryMode==='direct'?'Direct entry is a heat test only.|直接再入仅用于热测试。|La entrada directa solo prueba el calor.':
    'Uncorrected injection can miss Earth.|未修正的注入可能错过地球。|La inyección sin corregir puede perder la Tierra.',
   [m.entryMode==='direct'?'Select Brake at Earth for 17C.|返回 17C 请选择地球制动。|Elige Frenar en la Tierra para 17C.':
   'Use Correct drift or nominal injection.|选择修正漂移或正常注入。|Elige Corregir deriva o inyección nominal.',recheck]);
 if(m.docked&&f.ground!==0)return say('ground','hold','Pad departure interlock.|停机坪出发条件未满足。|Salida de plataforma bloqueada.',
   [ground(f.ground),recheck]);
 if(a.oldTick!=null||a.power&&(a.power.authority<=.99||a.power.fault||a.gear.legs.some(x=>!x||x.state>0||x.doorLost)))
   return say('system','hold','Check ship systems before departure.|出发前请检查飞船系统。|Revisa los sistemas antes de salir.',
    ['Check both drives and gear retraction.|检查两台发动机和收轮能力。|Comprueba ambos motores y la retracción del tren.',recheck]);
 if(!finite(u?.prop)||u.open==null||!p||!finite(p.required)||!finite(p.reserve))
   return say('preview','unknown','No matching fuel forecast.|没有匹配的燃料预测。|No hay previsión de combustible vigente.',
    ['Open Moon and choose a route for this load.|打开月球面板，按当前载荷选择航线。|Abre Luna y elige una ruta para esta carga.',recheck]);
 if(p.shortfall>0||p.required>u.prop){
   const need=Math.ceil(Math.max(p.required-u.prop,p.shortfall||0));
   return say('short','hold',t('At least $0 more for this plan.|该计划还需 $0。|Faltan $0 para este plan.',kg(need)),
     [m.atHold?'Check a shorter route or return to a pad.|请查看较短航线或返回停机坪。|Revisa una ruta más corta o vuelve a la plataforma.':
       u.stock<m.wanted-u.prop?a.boost?.enabled?
         'Call & load waits for the T1 delivery.|呼叫并加注会等待 T1 交付。|Llamar y cargar espera la entrega de T1.':
         'No tanker feed. Check a shorter route.|加油船不可用。请查看较短航线。|Sin cisterna. Revisa una ruta más corta.':
         'Choose Load fuel and let the clock run.|选择加注燃料并让时钟运行。|Elige Cargar y deja avanzar el reloj.',recheck]);
 }
 if(!p.ok||p.safe!==true||p.reserve<p.minimumReserve)return say('plan','hold','No protected return shown.|未显示可用的受保护返航。|No consta un regreso protegido.',
  ['Review the route and entry reserve in Moon.|在月球面板查看航线和再入余量。|Revisa la ruta y la reserva de entrada en Luna.',recheck]);
 return say('review','watch','The fuel estimate covers this route.|预计燃料满足该航线。|La estimación cubre esta ruta.',
   [m.atHold?'Hold estimate uses measured fuel.|等待点预测采用实测油量。|El cálculo en espera usa combustible medido.':
   'Plan allows 550 m/s for lift. Recheck at hold.|计划为升空预留 550 m/s，到等待点再核对。|El plan prevé 550 m/s de salida. Revisa en espera.',
   t('Entry floor $0. Verify drive and gear.|再入最低储备 $0，确认推力和起落架。|Mínimo al entrar $0. Revisa motores y tren.',kg(p.minimumReserve)),
   'Depart requests crew checks. Confirm the new phase.|出发会请求机组检查。请确认新阶段。|Salir pide verificación. Confirma la nueva fase.']);
}
function ground(reason){
 return ({
  3:'Check the damage report.|请查看损伤报告。|Consulta los daños.',
  4:'Stop and let the ship settle.|停稳飞船。|Detén la nave y deja que se estabilice.',
  5:'Set the parking brake.|请设置驻车制动。|Activa el freno de estacionamiento.',
  6:'Idle the drive and wait.|推力归零后稍候。|Corta empuje y espera.',
  7:'Check the locks and wheel loads.|检查锁定和轮载。|Verifica seguros y carga de ruedas.'
 })[reason]||'Check the open pad in Spaceport.|在航天港查看开放停机坪。|Comprueba la plataforma en el puerto.';
}
function flightPlan({a,t,card,kg,dist,n,unit,missing}){
 const m=a.moon;
 if(!m?.phase)return missing();
 const phase=t(lunar[m.phase]||'—');
 const rows=[t('$0 · tank $1|$0 · 油箱 $1|$0 · tanque $1',phase,kg(m.prop)),
   m.phase==='entry'?t('Projected path $0|预计航程 $0|Trayecto estimado $0',dist(m.distanceToGo)):
   m.phase==='surface'?t('To lift window $0|距起飞窗口 $0|Ventana en $0',unit(m.eta,'s')):
   m.moonAlt<66000000?t('Moon $0 · V/S $1|月面 $0 · 垂速 $1|Luna $0 · V/S $1',dist(m.groundAlt),unit(m.moonRadial,'m/s',1)):
     t('Earth $0 · next ≈ $1 s|地球 $0 · 下次约 $1 秒|Tierra $0 · próximo ≈ $1 s',dist(m.earthAlt),n(m.eta)),
   m.entryMode==='brake-interface'&&m.reserve!=null&&t('Plan at entry $0 · min $1|计划再入 $0 · 最低 $1|Plan al entrar $0 · mín. $1',kg(m.reserve),kg(m.minimumReserve))];
 const say=(code,level,msg,steps)=>card('lunar.'+code,level,msg,steps,rows,['guard','fuel','history']);
 if(m.lost||m.phase==='failed')return say('loss','hold','No return from this branch.|此航段无法返航。|Este vuelo no puede volver.',
  'Review the flight log. Ending forfeits the tank.|请查看日志。结束任务会放弃剩余燃料。|Revisa el registro. Finalizar pierde el combustible.');
 if(m.entryMode!=='brake-interface')return say('direct','hold','No 17C handoff on direct entry.|直接再入无法交接至 17C。|La entrada directa no enlaza con 17C.',
   ['Check Brake at Earth while the choice is available.|若仍可选，请检查地球制动。|Revisa Frenar en la Tierra si aún se permite.',recheck]);
 if(m.bias&&!m.correct)return say('drift','hold','Injection drift uncorrected.|注入偏差未修正。|Deriva sin corregir.',
   ['Check Correct drift before the correction window closes.|在修正窗口关闭前检查修正漂移。|Revisa Corregir deriva antes del cierre.',recheck]);
 if(m.done){
  const candidate=m.success&&m.handoff&&m.phase==='entry'&&Number.isFinite(m.distanceToGo)&&Number.isFinite(m.prop)&&
    Number.isFinite(m.minimumReserve)&&m.prop>=m.minimumReserve;
  return say('entry',candidate?'watch':'hold',candidate?'At 120 km. Crew acceptance still pending.|已到 120 km。等待机组验收。|A 120 km. Falta aceptación de la tripulación.':
    'Entry handoff unconfirmed.|再入交接未确认。|Enlace de entrada sin confirmar.',
    candidate?['Use Return to 17C for the crew check.|选择返回 17C，请机组核验。|Usa Volver a 17C para la verificación.',
     'Verify native return and fuel on the new clock.|在新时钟上核对返航和燃料。|Verifica regreso y combustible en el nuevo reloj.']:gate);
 }
 if(m.phase==='surface')return say('surface','watch','On the Moon. A lift window remains.|已在月面，等待起飞窗口。|En la Luna. Queda una ventana de despegue.',
   ['Liftoff continues with the crew. Pilot ascent opens local flight.|选择起飞由机组驾驶。手动起飞进入局部驾驶。|Despegue sigue con tripulación. Pilotar ascenso abre vuelo local.',recheck]);
 return say(m.phase,'info',phase,[m.phase==='window'?'Play or Injection advances to the burn.|播放或注入可推进至点火。|Reproducir o Inyección avanza al encendido.':
   'Play flies the plan. Chart shows the next event.|播放按计划飞行。图表显示下一事件。|Reproducir sigue el plan. El gráfico muestra el próximo suceso.',gate]);
}
function nativeReturn({a,card,t,kg,dist,unit,missing}){
 const f=a.flight,r=f?.ret,u=a.fuel;
 if(!f||!r)return missing();
 const rows=[t('Tank $0|油箱 $0|Tanque $0',kg(u?.prop)),
   f.auto===3&&t(home[r.phase]||'—'),r.touched?t('Contact $0|触地 $0|Contacto $0',unit(r.tdSink,'m/s',1)):
   f.auto===3&&r.phase>=5&&t('To go $0|剩余 $0|Faltan $0',dist(r.togo))];
 const say=(code,level,msg,steps)=>card('return.'+code,level,msg,steps,rows,['arrival','fuel','gear']);
 if(f.onGround&&r.stopped)return say('stopped','info','17C · stop recorded.|17C · 已记录停稳。|17C · parada registrada.',
  'Check Black Box for touchdown and stop.|在黑匣子查看接地和停稳。|Consulta contacto y parada en la caja negra.');
 if(f.auto===3){
  if(r.phase===2&&![2,7].includes(r.event))return say('wait','watch','Crew has no pass in reach yet.|机组尚未找到可达窗口。|Aún no hay un paso al alcance.',
    'Watch for the next crew search.|等待机组再次搜索。|Espera la próxima búsqueda de la tripulación.');
  const block=conflict(a.arrival);
  return say('flying',block||r.over?'hold':'watch',block?'17C conflict during return.|返航时 17C 有冲突。|Conflicto en 17C durante el regreso.':
    r.over?'Return limits exceeded.|超出返航限制。|Límites de regreso superados.':
    r.touched?'Contact recorded. Verify the stop.|已接地，仍需确认停稳。|Contacto registrado. Comprueba la parada.':
    'Crew is flying the return.|机组正在驾驶返航。|La tripulación pilota el regreso.',
    [radio,r.touched?'Monitor speed, support and brakes.|观察速度、支撑和制动。|Vigila velocidad, apoyo y frenos.':
     'Check gear and heat before final.|最后进近前检查起落架和温度。|Comprueba tren y calor antes de la final.']);
 }
 if(a.service?.active||a.boost?.remote||a.moon?.fueling||u?.open||f.engaged)return say('busy','hold',
  'Finish the current operation first.|先结束当前操作。|Termina primero la operación actual.',u?.open?hose:recheck);
 if(f.deck?.onDeck)return say('deck','hold','Return starts off the deck.|需先离开甲板再返航。|El regreso empieza fuera de cubierta.',
  [u?.prop<500?'Check propellant before lift.|起飞前检查推进剂。|Revisa el combustible antes de despegar.':
   'After preflight, Take off (7) requests crew lift.|完成检查后，起飞键 7 请求机组升空。|Tras revisar, Despegar (7) solicita el ascenso.',
   'At the hold, check fuel and Return again.|到等待点复查燃料和返航条件。|En espera, revisa combustible y Regreso.']);
 if(f.canReturn==null||!Number.isFinite(u?.prop)||a.oldTick!=null)return missing();
 if(!f.canReturn)return say('outside','hold','Return is outside its start conditions.|当前不满足返航初始条件。|No se cumplen las condiciones de regreso.',
  ['Check orbit and speed relative to the Ring.|核对轨道和相对环站的速度。|Revisa órbita y velocidad respecto al Anillo.','Near the Ring, settle at the port hold.|靠近环站时请在端口等待点稳定。|Cerca del Anillo estabilízate en espera.']);
 if(!u.prop||a.power&&(a.power.fault||a.power.authority<.99)||a.gear?.legs.some(x=>!x||x.state>0)||conflict(a.arrival))
   return say('risk','hold','Return needs a closer check.|返航前需进一步检查。|Revisa el regreso con más detalle.',
    ['Review fuel, ship faults and 17C traffic.|检查燃料、飞船故障和 17C 交通。|Revisa combustible, fallos y tráfico en 17C.',recheck]);
 return say('ask','watch','Crew return request available.|可以请求机组返航。|Puedes solicitar el regreso.',
    ['Return (R) asks the crew. It can undock.|返航键 R 请求机组驾驶，可能解除对接。|Regreso (R) solicita a la tripulación y puede desacoplar.',
     'Confirm the new phase, fuel and 17C slot.|核对新阶段、油量和 17C 预约。|Confirma fase, combustible y reserva de 17C.']);
}
function conflict(a){
 const r=a?.current&&a.runway;
 return !!(r&&(r.traffic!=null||r.stopped!=null||r.approach!=null||r.occupied&&!r.player));
}
function fuel(q){
 const {a,t,card,missing,finite,kg,unit,pct}=q,u=a.fuel,f=a.flight;
 if(!finite(u?.prop))return missing();
 if(!f){
  const p=a.pilot;
  return card('fuel.leg',u.prop?'info':'hold',p?'Local tank. The transfer clock is paused.|局部油箱。转移时钟已暂停。|Tanque local. El reloj de traslado está en pausa.':
   'The transfer owns the tank.|转移航段使用此油箱。|El traslado usa este tanque.',
   p?'Continue trip rechecks the return reserve.|继续任务会复核返航余量。|Seguir viaje vuelve a revisar la reserva.':gate,
   [kg(u.prop)+' · '+unit(p?u.flow:u.fuelRate,'kg/s',2),
    !a.practice&&(p?t('Plan at takeover $0|接管时计划量 $0|Plan al tomar control $0',kg(p.reserve)):
      t('Plan at entry $0|预计再入 $0|Plan al entrar $0',kg(a.moon?.reserve)))],['trajectory','return']);
 }
 const load=u.open===true,low=!u.prop;
 const rows=[t('Tank $0 · thrust $1|油箱 $0 · 推力 $1|Tanque $0 · empuje $1',kg(u.prop),pct(f.throttle)),
  u.stock!=null&&t('Depot $0 · flow $1|储库 $0 · 流量 $1|Depósito $0 · caudal $1',kg(u.stock),unit(u.flow,'kg/s')),
  load?t('Load target $0|目标加注量 $0|Objetivo $0',kg(u.target)):
   t('Ideal vacuum Δv $0|理想真空 Δv $0|Δv ideal en vacío $0',unit(delta17(u.prop),'m/s'))];
 return card('fuel',low?'hold':load?'watch':'info',load?'Refuel hose connected.|加注管已连接。|Manguera conectada.':
   low?'Main tank empty.|主油箱已空。|Tanque principal vacío.':'Main tank reading.|主油箱读数。|Lectura del tanque principal.',
   load?['Let time run and check actual flow.|让时钟运行并检查实际流量。|Deja avanzar el tiempo y comprueba el caudal.',hose]:
   [f.deck?.onDeck?(f.ground===0?'Spaceport → choose a target, then Refuel.|航天港 → 选择目标，再加注。|Puerto → elige el objetivo y luego Repostar.':ground(f.ground)):
    'Ideal Δv excludes drag, gravity losses and reserve.|理想速度增量不计阻力、重力损失和储备。|Δv ideal excluye resistencia, pérdidas por gravedad y reserva.',recheck],
   rows,['moon','boost','return']);
}
function localFlight({a,id,t,card,unit,kg,dist}){
 const p=a.pilot;
 const rows=[t('Height $0 · V/S $1|高度 $0 · 垂速 $1|Altura $0 · V/S $1',dist(p.agl),unit(p.vy,'m/s',1)),
  t('Drift $0 · target $1|水平 $0 · 距目标 $1|Deriva $0 · objetivo $1',unit(p.horizontal,'m/s',1),dist(p.range)),kg(a.fuel?.prop)];
 const say=(code,level,msg,steps)=>card('pilot.'+code,level,msg,steps,rows,['guard','gear','fuel']);
 if(p.mode==='crashed')return say('loss','hold','Lunar impact.|月面撞击。|Impacto lunar.',
   a.practice?'Retry restarts practice.|重试会重新开始练习。|Reintentar reinicia la práctica.':
    'Review contact. Exit forfeits the flight.|请查看接地记录。退出会放弃飞行。|Revisa el contacto. Salir abandona el vuelo.');
 if(a.practice&&['return','moon'].includes(id))return say('practice','info','Practice has no Earth return.|练习无法接入地球返航。|La práctica no enlaza con la Tierra.',
   'Exit practice to return to your ship.|退出练习后返回飞船。|Sal de la práctica para volver a tu nave.');
 if(p.refusal==='low'||p.refusal==='envelope'||a.fuel?.prop===0)
   return say('refused','hold','Fuel or flight envelope prevents handoff.|燃料或飞行包线限制交接。|Combustible o límites de vuelo impiden el enlace.',
     'Check the Moon pilot alert and remaining fuel.|检查月球驾驶警报和剩余燃料。|Revisa el aviso de pilotaje lunar y el combustible.');
 if(p.mode==='landed'&&p.release)return say('launch','watch','Ascent controls are ready.|上升控制已就绪。|Mandos de ascenso disponibles.',
   ['Launch commands a climb to the 120 m gate.|起飞会请求爬升至 120 m 门限。|Despegar solicita ascenso al umbral de 120 m.',recheck]);
 if(p.mode==='departed'||p.mode==='landed'&&p.canEVA)return say('join','watch',
   p.mode==='departed'?'Climb gate crossed.|已越过爬升门限。|Umbral alcanzado.':'On the equipment apron.|已停在设备坪。|En la plataforma de equipos.',
   p.canContinue?['Continue trip checks the powered handoff and reserve.|继续任务会检查动力交接与储备。|Seguir viaje verifica la maniobra y la reserva.',recheck]:
    p.canEVA?'Step outside opens a practice EVA.|出舱进入舱外练习。|Salir a pie abre una práctica.':'Use Crew to return to the apron.|选择机组返回停机坪。|Elige Tripulación para volver a la plataforma.');
 if(p.mode==='landed')return say('off','hold','Outside the handoff apron.|不在交接坪内。|Fuera de la plataforma de enlace.',
    'Check fuel. Lift → Home → Crew targets the apron.|检查燃料。升起 → 原点 → 机组飞回停机坪。|Revisa combustible. Elevar → Inicio → Tripulación.');
 if(p.taken)return say('guard',p.guardLost?'hold':'watch',p.guardLost?'No recovery predicted.|预测无法挽回。|Sin recuperación prevista.':
    'Guard is flying the recovery.|保护系统正在接管。|Guard pilota la recuperación.','Wait for measured contact.|等待实际接地读数。|Espera el contacto medido.');
 if(p.phase==='launch')return say('climb','watch','Flying toward the climb gate.|正在飞向上升门限。|Hacia el umbral de ascenso.',
   'Verify the 120 m crossing before Continue trip.|请在越过 120 m 后再继续任务。|Confirma el paso a 120 m antes de Seguir viaje.');
 return say('final',p.hazard||p.margin<0?'hold':'watch',p.hazard?'Target site hazard.|目标场地有危险。|Riesgo en el objetivo.':
   p.margin<0?'Braking margin negative.|制动余量为负。|Margen de frenado negativo.':'Lunar final · watch the wheels.|月面进近 · 注意机轮。|Final lunar · vigila las ruedas.',
   [p.hazard?'Review Go around and choose a clear target.|查看复飞选项，另选空旷目标。|Revisa Remontar y elige un objetivo libre.':
    'Crew can fly the approach to a clear site.|机组可飞向无障碍着陆点。|La tripulación puede aproximarse a una zona libre.',
    'Aim below 1.6 m/s sink and 0.9 m/s drift. Gear down.|下沉低于 1.6 m/s，水平低于 0.9 m/s，放轮。|Descenso bajo 1.6 m/s y deriva bajo 0.9 m/s. Tren abajo.']);
}
export function route25(q){
 const {a,id,t,unit,kg,dist,card,missing}=q,f=a.flight,l=a.lab;
 if(id==='fuel')return fuel(q);
 if(a.pilot)return ['radio','boost'].includes(id)?missing():localFlight(q);
 if(id==='trajectory'&&l)return l.invalid?missing('Orbit Lab has no current forecast.|轨道实验室预测无效。|Sin previsión vigente en el laboratorio.',
   'Reopen the lab from this flight.|请从当前飞行重新进入实验室。|Vuelve a abrirlo desde este vuelo.'):
   card('lab','watch','Orbit Lab · disposable forecast.|轨道实验室 · 临时预测。|Laboratorio orbital · simulación.',
    'Lab burns never change the flight. Check the live chart.|实验点火不改变飞行。请看实时图表。|La simulación no cambia el vuelo. Revisa la carta actual.',
    ['Δv '+unit(l.dv,'m/s'),t('Closest lunar altitude $0|月球最近高度 $0|Altitud lunar mínima $0',dist(l.closest)),
     t('Study balance $0|模拟剩余 $0|Saldo simulado $0',kg(l.prop))],['fuel','moon']);
 if(a.mode==='lunar')return ['radio','boost'].includes(id)?missing():flightPlan(q);
 if(['arrival','boost','radio'].includes(id))return traffic25(q);
 if(!f)return missing();
 if(id==='moon')return depart(q);
 if(id==='return'||f.auto===3)return nativeReturn(q);
 if(!finitePhase(f.phase))return missing();
 const on=f.deck?.onDeck;
 const pad=on&&f.deck.pad>=0?f.deck.pad+1:'—';
 const msg=on?t('Pad $0 · on deck|$0 号坪 · 已在甲板|Plataforma $0 · en cubierta',pad):
  f.auto===7?'Ring autoland.|环站自动着陆。|Aterrizaje automático en el Anillo.':
  f.auto===6?'Lifting to the hold.|正在升往等待点。|Ascenso al punto de espera.':
  f.auto===5?'Crew deck approach.|机组甲板进近。|Aproximación a cubierta.':t(phases[f.phase]);
 const ready=on&&f.open&&f.deck.pad===1&&f.ground===0&&f.throttle===0&&a.fuel?.open===false&&!f.auto;
 const steps=on?[a.fuel?.open?hose:ready?'Check fuel or request an optional inspection.|检查燃料，或申请检查飞船。|Revisa combustible o solicita una inspección.':ground(f.ground),
  'For Earth, Take off (7) first. For the Moon, open Moon.|去地球先起飞（7），去月球打开月球面板。|Para la Tierra, Despegar (7). Para la Luna, abre Luna.']:
  f.nearRing?['Check Traffic and relative speed.|查看交通与相对速度。|Consulta Tráfico y la velocidad relativa.',
   'Approach (T) targets the hold. Check before landing.|进近键 T 指向等待点。着陆前复核。|Aproximación (T) apunta a la espera. Verifica antes de bajar.']:
  [f.phase===6?'Compare apsides. Check relative speed near the Ring.|核对远近地点，接近环站时查看相对速度。|Compara ápsides y velocidad relativa cerca del Anillo.':
    'Watch the director and gear. Verify orbit before transfer.|看指引和起落架。转移前先核实入轨。|Revisa director y tren. Verifica órbita antes del traslado.'];
 return card('flight',a.fuel?.open?'watch':'info',msg,steps,
  [f.nearRing?t('Hub hold $0|距等待点 $0|A espera $0',dist(f.portRange)):
     t('Altitude $0 · V/S $1|高度 $0 · 垂速 $1|Altitud $0 · V/S $1',dist(f.alt),unit(f.vs,'m/s',1)),
    t('Tank $0|油箱 $0|Tanque $0',kg(f.prop)),f.phase===6&&!on&&t('Peri $0 · Apo $1|近地点 $0 · 远地点 $1|Peri $0 · Apo $1',dist(f.peri),dist(f.apo))],
  ready?['service','moon','return']:['crew','fuel','arrival']);
}
function finitePhase(n){return Number.isInteger(n)&&n>=0&&n<phases.length}
