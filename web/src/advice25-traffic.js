// The airport's blocked bit protects the strip from *other* traffic too.
// Report a player's reservation separately from aircraft that must roll clear.
const ops={
 clearance:'Clearance|许可|Permiso',readback:'Readback|复诵|Colación',hold:'Hold|等待|Espera',
 held:'Held|等待|En espera',holding:'Holding|等待|Espera','departure held':'Departure held|暂缓起飞|Salida retenida',
 short:'Hold short|跑道外等待|Esperar fuera',north:'Hold north|北侧等待|Esperar al norte',cancel:'Cancelled|取消许可|Cancelado',
 land:'Land|着陆|Aterrizar',depart:'Depart|起飞|Despegar',reject:'Reject|中断起飞|Abortar',vacate:'Taxi clear|滑离|Desalojar',
 'go-around':'Go around|复飞|Remontar',touchdown:'Touchdown|接地|Contacto',airborne:'Airborne|离地|En vuelo',
 release:'Moving|移动中|En marcha',vacated:'Vacated|已滑离|Pista libre',stopped:'Stopped|已停|Detenido',opening:'Active|运行中|Activo',
 lift:'Liftoff|离地|Despegue','cleared in':'Inbound slot|进场许可|Entrada autorizada','cleared out':'Exit slot|离场许可|Salida autorizada',
 'missed approach complete':'Miss complete|复飞完成|Maniobra completa',supported:'On pad|已停靠|En plataforma',
 inbound:'Inbound|进场|En llegada',final:'Final|最后进近|Final',lowering:'Descending|下降|Descenso',parked:'Parked|停靠|Estacionado',
 service:'Service|服务|Servicio',ready:'Ready|就绪|Listo',climb:'Climb|爬升|Ascenso',transfer:'Transfer|转移|Traslado',
 braking:'Braking|制动|Frenado',settling:'Settling|稳定中|Estabilizando',connecting:'Connecting|连接中|Conectando',
 paused:'Paused|暂停|En pausa',delivered:'Delivered|已卸载|Descargado',missed:'Diverted|备降|Desviado',impact:'Impact|撞击|Impacto',
 handover:'Handover|交接|Traspaso',coast:'Coast|滑行|Inercia',ignition:'Ignition|点火|Encendido',disconnecting:'Disconnect|断开中|Desconexión'
};
const op=(k,t)=>t(Object.hasOwn(ops,k)?ops[k]:'—');
const check='Review Traffic again before committing.|决定着陆前再查交通面板。|Revisa Tráfico antes de comprometerte.';
const noSlot='A slot never proves physical clearance.|预约无法证明场地已经清空。|Una reserva no garantiza pista libre.';
function calls({a,card,t,stamp,missing}){
 const d=a.radio?.dispatch;
 if(d)return card('radio.dispatch','info',d.saved?'Dispatcher reports a Guard intervention.|调度员报告保护系统干预。|Despacho informa de la intervención de Guard.':
  'The job dispatcher is calling.|任务调度员正在呼叫。|Te llama el despacho de la misión.',
  'Read the current task. This call cannot clear a runway.|请查看当前任务。此呼叫不授予着陆许可。|Lee la tarea. Esta llamada no autoriza la pista.',
  [t('Job $0 · task $1|任务 $0 · 项目 $1|Misión $0 · tarea $1',stamp(d.t),d.task||'—')],['guard','arrival']);
 const events=a.radio?.events;
 if(!events?.length)return missing(a.arrival?.enabled?'No recent operations call.|暂无近期调度通话。|Sin llamadas recientes.':
  'Traffic feed unavailable.|没有交通数据。|Sin datos de tráfico.',check,['arrival','history']);
 const rows=events.map(e=>{
   const label=e.pad!=null?'P'+e.pad+' · #'+e.id:e.runway+' · '+e.callsign;
   const msg=e.kind==='readback'?op('readback',t):op(e.order||e.kind,t);
   return [stamp(e.t),label,msg].join(' · ');
 });
 return card('radio','info','Those calls address other traffic.|这些通话是给其他飞行器的。|Esas llamadas son para otras aeronaves.',
  ['Match the callsign and check the current strip.|请核对呼号和跑道当前状态。|Comprueba indicativo y pista actual.',noSlot],rows,['arrival','history']);
}
function freight({a,card,t,kg,unit,stamp,missing}){
 const f=a.boost;
 if(!f?.enabled)return missing('No freight traffic feed.|没有货运交通数据。|Sin datos de tráfico de carga.',
   'Check that traffic is enabled.|请确认已开启交通。|Comprueba si el tráfico está activo.');
 const b=f.actors.find(q=>q.kind===f.selected&&f.remote)||f.actors.find(q=>q.kind==='tanker')||f.actors[0];
 if(!b)return card('boost.none','info','No booster in this feed.|当前未观测到助推器。|Sin cohetes en esta lectura.',
   [!f.parked?'Park, idle and set the brake on the open Ring.|在开放环站停稳、推力归零并设置刹车。|Estaciona en el Anillo abierto sin empuje y con freno.':
    'Spaceport → Freight offers T1 and C2 when available.|航天港 → 货运，可查看 T1 和 C2。|Puerto → Carga muestra T1 y C2 cuando estén disponibles.',
    'T1 fills the depot. C2 delivers cargo.|T1 向储库加油，C2 交付货物。|T1 llena el depósito. C2 trae carga.'],
    [t('Depot $0|储库 $0|Depósito $0',kg(a.fuel?.stock))],['fuel','moon']);
 const blocked=['held','go-around','departure held','paused'].includes(b.phase);
 const failed=b.divert||['missed','impact'].includes(b.phase);
 const stale=!Number.isFinite(b.clock)||Math.round(b.clock*50)!==Math.round(a.t*50);
 const where=b.kind==='tanker'?'T1':'C2';
 const rows=[where+' · '+op(b.phase,t)+' · '+stamp(b.clock),
   t('Flight fuel $0 · load $1|本机燃料 $0 · 载荷 $1|Propulsión $0 · carga $1',kg(b.prop),kg(b.payload)),
   t('Delivered $0 · V/S $1|已交付 $0 · 垂速 $1|Entregado $0 · V/S $1',kg(b.delivered),unit(b.vh,'m/s',1))];
 return card('boost.'+b.phase,stale?'unknown':failed||blocked?'hold':'info',
   stale?'Last booster report only.|仅有上次助推器报告。|Solo consta el último informe.':
   failed?'Check actual delivery before counting supplies.|先核对实收量再计入物资。|Verifica la entrega antes de contar las reservas.':
   blocked?'Booster movement or transfer interrupted.|助推器运行或交付中断。|Movimiento o descarga interrumpidos.':
   t('$0 · $1|$0 · $1|$0 · $1',where,b.phase==='transfer'?t('Unloading|卸载中|Descargando'):op(b.phase,t)),
   [blocked?'Check the stand and crossing traffic. Keep the path clear.|查看货运坪和穿越交通，保持通道畅通。|Revisa el puesto y el tráfico. Deja libre el paso.':
     'Only delivered cargo counts. Flight fuel stays aboard.|以实际交付为准，助推器自用燃料留在机上。|Solo cuenta lo entregado. El combustible de vuelo se queda a bordo.',
    f.remote&&'Select Zero-One to return to your ship.|选择 Zero-One 返回飞船。|Elige Zero-One para volver a tu nave.'],rows,['fuel','radio','moon']);
}
export function traffic25(q){
 const {a,id,card,t,stamp,missing,unit}=q,s=a.arrival;
 if(id==='radio')return calls(q);
 if(id==='boost')return freight(q);
 if(!s?.enabled)return missing('No traffic feed. Clearance unknown.|交通数据不可用，无法确认净空。|Sin datos de tráfico. Paso sin confirmar.',check);
 if(!s.current)return card('arrival.stale','unknown','No current traffic sample.|缺少当前交通样本。|Sin lectura actual de tráfico.',
   check,[s.t!=null&&s.t>=0&&t('Last sample $0|上次采样 $0|Última lectura $0',stamp(s.t))],['radio']);
 if(s.ring){
  const rows=s.neighbors??[],conflict=rows.some(r=>['holding','go-around','departure held'].includes(r.phase));
  return card('arrival.ring',conflict?'watch':'info',conflict?'A station flight is holding or going around.|环站有飞行器等待或复飞。|Hay tráfico en espera o en maniobra.':
   'No personal pad clearance on this feed.|此频道不提供你的停机坪许可。|Este canal no autoriza tu plataforma.',
   ['Check the pad, crossing traffic and exit.|核对停机坪、穿越交通和出口。|Verifica plataforma, cruces y salida.',check],
   rows.map(r=>'P'+r.pad+' · '+r.callsign+' · '+op(r.phase,t)),['gear','radio','guard']);
 }
 const r=s.runway;
 if(!r||r.occupied==null||r.blocked==null||r.arrivalSlot==null)return missing();
 const traffic=r.traffic!=null||r.stopped!=null||r.occupied&&!r.player;
 const inbound=r.approach!=null;
 const wake=r.wakeUntil>a.t,reserved=r.reservedUntil>a.t;
 const other=traffic||inbound||wake||reserved||r.blocked&&!r.arrivalSlot&&!r.player;
 const rows=[r.arrivalSlot?'17C/35C · your slot|17C/35C · 已为你预约|17C/35C · tu reserva':
    '17C/35C · no personal slot|17C/35C · 无个人预约|17C/35C · sin reserva propia',
   traffic?t('Traffic #$0|交通 #$0|Tráfico #$0',r.stopped??r.traffic):
    r.player?'Your ship in the protected area|你的飞船在保护区内|Tu nave en zona protegida':
    'No reported strip occupant|未报告跑道占用|Sin ocupante indicado',
   inbound?t('Approach #$0|进近 #$0|Aproximación #$0',r.approach):
    wake?t('Wake buffer $0|尾流间隔 $0|Margen de estela $0',unit(r.wakeUntil-a.t,'s',1)):
    reserved&&t('Reserved to $0|预约至 $0|Reservada hasta $0',stamp(r.reservedUntil))];
 return card('arrival.'+(other?'conflict':r.player?'own':r.arrivalSlot?'slot':'unassigned'),
  other?'hold':'watch',traffic?'17C has another aircraft or obstruction.|17C 有其他飞行器或障碍。|Otra aeronave u obstáculo en 17C.':
  inbound?'Another approach is committed.|已有其他飞行器进近。|Otra aproximación está comprometida.':
  other?'17C has a traffic restriction.|17C 仍受交通限制。|Hay una restricción de tráfico en 17C.':
  r.player?'You are inside the protected area.|你已进入跑道保护区。|Estás dentro de la zona protegida.':
  r.arrivalSlot?'Your approach holds other traffic.|你的进近使其他交通等待。|Tu aproximación retiene a otros.':
  'No personal slot indicated.|未显示个人预约。|No se indica una reserva propia.',
  [noSlot,check],rows,['radio','gear','guard']);
}
