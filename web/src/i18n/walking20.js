// Walk, transit, traffic and EVA presentation. English values remain the canonical observations.
export const walking20 = [
  ['LIFT','电梯','ASCENSOR'],
  // On-foot replay and arrival controls
  ["Watch my arrival","观看我的到达","Ver mi llegada"],
  ["Expand arrival controls","展开到达回放控件","Ampliar controles de llegada"],
  ["Minimize arrival controls","收起到达回放控件","Minimizar controles de llegada"],
  ["Minimize · I","收起 · I","Minimizar · I"],
  ["Choose a recording","选择飞行记录","Elige una grabación"],
  ["Available recordings","可用记录","Grabaciones disponibles"],
  ["Start before touchdown","从接地前开始","Empezar antes del contacto"],
  ["Full recording or time before touchdown","完整记录或接地前时长","Grabación completa o tiempo antes del contacto"],
  ["Play the complete recording, including rollout","播放完整记录，包括着陆滑跑","Reproducir toda la grabación, incluido el rodaje"],
  ["Full clip","完整片段","Vídeo entero"],
  ["Closest pass here","此处最近通场","Paso más cercano aquí"],
  ["Play the closest pass to where you are now","播放离当前位置最近的通场","Reproducir el paso más próximo a tu posición"],
  ["Closest","此处最近","Ver"],
  ["pass","通场","paso"],
  ["here","回放","más cercano"],
  ["Position in recording","记录中的位置","Posición en la grabación"],
  ["Recorded aircraft","记录中的飞船","Nave grabada"],
  ["Skip back ten seconds","后退十秒","Retroceder diez segundos"],
  ["Skip back 10 seconds","后退 10 秒","Retroceder 10 segundos"],
  ["Play again from the selected start","从所选起点重播","Repetir desde el inicio elegido"],
  ["Again from the selected start","从所选起点重播","Repetir desde el inicio elegido"],
  ["Look toward the aircraft once · L","看向飞船一次 · L","Mirar hacia la nave una vez · L"],
  ["Look","看向飞船","Mirar"],
  ["Stop playback and restore the parked ship","停止回放并恢复停稳的飞船","Detener la repetición y restaurar la nave estacionada"],
  ["Restore the parked ship · U","恢复停稳的飞船 · U","Restaurar la nave estacionada · U"],
  ["Local archive unavailable","本地存档不可用","Archivo local no disponible"],
  ["Checking your flight recordings…","正在检查飞行记录…","Revisando tus grabaciones…"],
  ["Recorder off. Enable it before your next flight.","记录器已关闭。请在下次飞行前启用。","Grabadora desactivada. Actívala antes del próximo vuelo."],
  ["Land on the strip or bookmark a Ring flight first.","请先在跑道着陆，或为一次星环飞行添加书签。","Aterriza en la pista o marca primero un vuelo al Anillo."],
  ["W to walk","按 W 行走","W para caminar"],
  ["Playback finished · Sound still arriving","回放结束 · 声音仍在传来","Repetición finalizada · Aún llega el sonido"],
  ["No airborne pass in this recording.","此记录没有空中通场。","No hay pasada aérea en esta grabación."],
  ["Playback finished · Ship restored","回放结束 · 飞船已恢复","Repetición finalizada · Nave restaurada"],
  ["No compatible recording available yet.","暂无兼容的飞行记录。","Todavía no hay grabaciones compatibles."],
  ["Ahead","正前方","Adelante"],
  ["Behind","后方","Detrás"],
  ["Touchdown","接地","Contacto"],
  ["Play recorded aircraft","播放飞船回放","Reproducir la nave grabada"],
  ["Replay recorded aircraft","重播飞船回放","Repetir la nave grabada"],
  ["Resume recorded aircraft","继续飞船回放","Reanudar la nave grabada"],
  ["Pause recorded aircraft","暂停飞船回放","Pausar la nave grabada"],
  ["Replay","回放","Repetir"],
  ["Resume","继续","Reanudar"],
  ["Play","播放","Reproducir"],
  ["Pause","暂停","Pausa"],
  // EVA controls, routes and equipment
  ["EVA pack","舱外背包","Mochila EVA"],
  ["Arm EVA pack · P","预位舱外背包 · P","Armar mochila EVA · P"],
  ["EVA / PACK 16","舱外活动 / 背包 16","EVA / MOCHILA 16"],
  ["WASD move · Space rise · Shift descend","WASD 移动 · Space 上升 · Shift 下降","WASD mover · Space subir · Shift bajar"],
  ["Arrows steer · Q/E roll · Ctrl brake","方向键操纵 · Q/E 滚转 · Ctrl 刹车","Flechas dirigir · Q/E alabeo · Ctrl frenar"],
  ["F fire or reel · X pay out · C release","F 发射或收绳 · X 放绳 · C 解缆","F lanzar o recoger · X dar cable · C soltar"],
  ["SNAG · X pay out · C release","卡住 · X 放绳 · C 解缆","ATASCO · X dar cable · C soltar"],
  ["Automatic burns · steer to take over","自动点火 · 操纵即可接管","Encendido automático · Maniobra para tomar el mando"],
  ["Guidance only · fly by hand","仅提供指引 · 手动驾驶","Solo guía · Pilota a mano"],
  ["‹ Previous","‹ 上一个","‹ Anterior"],
  ["Next ›","下一个 ›","Siguiente ›"],
  ["Director on","指引已开","Director activo"],
  ["Director","飞行指引","Director"],
  ["Cancel auto","取消自动飞行","Cancelar auto"],
  ["Auto flight","自动飞行","Vuelo auto"],
  ["Guard on","Guard 已开","Guard activo"],
  ["Guard off","Guard 已关","Guard inactivo"],
  ["Release line","解开系绳","Soltar cable"],
  ["Save log","保存日志","Guardar registro"],
  ["Retry at ladder","在舷梯处重试","Reintentar en la escalera"],
  ["Stow pack · P","收起背包 · P","Guardar mochila · P"],
  ["P to retry at the ladder","按 P 在舷梯处重试","P para reintentar en la escalera"],
  ["V or steer to take over","按 V 或操纵即可接管","Pulsa V o maniobra para tomar el mando"],
  ["Space to rise · V to fly route · P to stow","Space 上升 · V 按航线飞行 · P 收起背包","Space subir · V volar ruta · P guardar"],
  ["Hold Ctrl to brake · Land upright to stow","按住 Ctrl 刹车 · 直立着陆后收起背包","Mantén Ctrl para frenar · Aterriza de pie para guardar"],
  ["Economy","节能","Económica"],
  ["Brake for coast","减速进入滑行","Frena para seguir por inercia"],
  ["Match the floor","匹配地面速度","Iguala la velocidad del suelo"],
  ["Lower boots","双脚向下","Baja los pies"],
  ["Rise clear","上升至安全高度","Gana altura libre"],
  ["Cross","横越","Cruzar"],
  ["Pass the hub","飞过轮毂","Pasa el eje"],
  ["Brake for arrival","制动进场","Frena para llegar"],
  ["Settle","平稳着地","Posarse"],
  ["Start on firm ground","请从坚实地面起飞","Empieza en suelo firme"],
  ["Release the line","解开系绳","Libera la línea"],
  ["Unknown landing site","未知着陆点","Destino desconocido"],
  ["Already here","已在此处","Ya estás aquí"],
  ["Outside route corridor","偏离航线走廊","Fuera del corredor"],
  ["Hop to the launch terrace first","先短飞至出发平台","Vuela primero a la terraza de salida"],
  ["Scenic","观光","Panorámica"],
  ["Hop","短飞","Salto"],
  ["Insufficient propellant for landing reserve","推进剂不足以保留着陆储备","Falta propelente para la reserva de aterrizaje"],
  ["Check air and charge","检查空气和电量","Comprueba el aire y la carga"],
  ["Insufficient thrust margin","推力余量不足","Margen de empuje insuficiente"],
  ["Director off","指引已关","Director inactivo"],
  ["Flight interrupted","飞行中断","Vuelo interrumpido"],
  ["Line connected","系绳已连接","Cable conectado"],
  ["No landing confirmed","尚未确认着陆","Aterrizaje sin confirmar"],
  ["Landed","已着陆","En tierra"],
  ["Boots down","双脚着地","Pies en tierra"],
  ["Unexpected contact","意外接触","Contacto imprevisto"],
  ["Jets unavailable","喷口不可用","Propulsores no disponibles"],
  ["EVA · live navigation","舱外活动 · 实时导航","EVA · Navegación en vivo"],
  ["Launch terrace","出发平台","Terraza de salida"],
  ["Across · Scenic","横越 · 观光","Cruce · Panorámica"],
  ["Canal bank","运河岸边","Orilla del canal"],
  ["Ship ladder","飞船舷梯","Escalera de la nave"],
  ["Across · Economy","横越 · 节能","Cruce · Económica"],
  ["Far terrace","对面平台","Terraza opuesta"],
  ["Hook","挂钩","Gancho"],
  ["Gantry","支架","Pórtico"],
  ["Structure","结构","Estructura"],
  ["Assisted","辅助","Asistido"],
  ["Sport","运动","Deportivo"],
  ["Direct","直接","Directo"],
  ["Assisted control","辅助操纵","Control asistido"],
  ["Sport control","运动操纵","Control deportivo"],
  ["Direct control","直接操纵","Control directo"],
  ["Step onto the open Ring","请踏上开放式星环地面","Pisa el suelo del Anillo abierto"],
  ["Stand still on clear, dry ground","请在干燥空地上站稳","Quédate quieto en terreno seco y despejado"],
  ["Clear the ladder or doorway and stop","离开舷梯或门口后停下","Aléjate de la escalera o la puerta y detente"],
  ["Armed · Ready for flight","已预位 · 可以起飞","Armada · Lista para volar"],
  ["New practice · pack replenished","新练习 · 背包已补给","Nueva práctica · Mochila recargada"],
  ["Guard armed","防撞保护已预位","Guard armado"],
  ["Guard off · contact active","Guard 已关 · 碰撞仍生效","Guard inactivo · Contacto activo"],
  ["Disengage assist first","请先关闭辅助","Desactiva la asistencia primero"],
  ["Arm the pack first","请先预位背包","Arma la mochila primero"],
  ["Flight ended · Retry at ladder","飞行结束 · 在舷梯处重试","Fin del vuelo · Reintentar en la escalera"],
  ["Release line first","请先解开系绳","Suelta el cable primero"],
  ["Land upright and let the jets settle","直立着陆并等喷口停稳","Aterriza de pie y espera a que se estabilicen los propulsores"],
  ["Pack stowed · walking","背包已收起 · 步行","Mochila guardada · A pie"],
  ["Release on resume","继续时解缆","Soltar al reanudar"],
  ["Land and settle to start a route","着陆站稳后开始航线","Aterriza y detente para empezar una ruta"],
  ["Release the line first","请先解开系绳","Suelta el cable primero"],
  ["Choose Across for the far side","前往对侧请选择「横越」","Elige Cruce para ir al otro lado"],
  ["Hop to the far terrace first","先短飞至对面平台","Vuela primero a la terraza opuesta"],
  ["Hop to Launch terrace first","先短飞至出发平台","Vuela primero a la terraza de salida"],
  ["Route unavailable","航线不可用","Ruta no disponible"],
  ["Line broken · return for service","系绳断裂 · 返回检修","Cable roto · Regresa para repararlo"],
  ["Line blocked or beyond 35 m","系绳受阻或距离超过 35 m","Cable bloqueado o a más de 35 m"],
  ["Aim at a gold anchor","瞄准金色固定点","Apunta a un anclaje dorado"],
  ["Choose Across from a terrace","在平台上选择「横越」","Elige Cruce desde una terraza"],
  ["Fly to Far terrace first","请先飞往对面平台","Vuela primero a la terraza opuesta"],
  ["Fly to Launch terrace first","请先飞往出发平台","Vuela primero a la terraza de salida"],
  ["Economy return possible","可沿节能航线返回","Posible regreso por ruta económica"],
  ["Spends return reserve","将动用返程储备","Consume la reserva de regreso"],
  ["One way on current reserves","当前储备仅够单程","Solo ida con las reservas actuales"],
  ["Line broken","系绳断裂","Cable roto"],
  ["Snag · pay out","卡住 · 放绳","Atasco · Da cable"],
  ["Tether secured","系绳已固定","Cable asegurado"],
  ["Hook in flight","挂钩飞行中","Gancho en vuelo"],
  ["Blocked","受阻","Bloqueado"],
  ["Latch","锁扣","Enganchar"],
  ["Suit air depleted","航天服空气耗尽","Traje sin aire"],
  ["Guard · brake","Guard · 制动","Guard · Frena"],
  ["Guard active","Guard 正在干预","Guard activo"],
  ["Ready · Lift or stow","已就绪 · 起飞或收起","Listo · Despega o guarda"],
  ["Vacuum","真空","Vacío"],
  ["Free flight","自由飞行","Vuelo libre"],
  ["Economy home · side trips use reserve","节能返程 · 绕行会消耗储备","Regreso económico · Los desvíos consumen reserva"],
  ["One way · stow to explore","仅够单程 · 收起背包后探索","Solo ida · Guarda la mochila para explorar"],
  ["Stow and walk back to the ship","收起背包，步行返回飞船","Guarda la mochila y vuelve a pie a la nave"],
  ["Terrace reached","已到达平台","Terraza alcanzada"],
  ["Hook blocked","挂钩受阻","Gancho bloqueado"],
  ["Latched · squeeze again to reel","已扣紧 · 再次按下收绳","Enganchado · Vuelve a pulsar para recoger"],
  ["Hook missed","挂钩未命中","Gancho fallido"],
  ["Route blocked · braking","航线受阻 · 正在制动","Ruta bloqueada · Frenando"],
  ["Contact","接触","Contacto"],
  ["Line released · overload","过载 · 已解缆","Cable liberado · Sobrecarga"],
  // Walk, help and controls
  ["walk forward / back","前进 / 后退","Caminar adelante / atrás"],
  ["step left / right","向左 / 右移步","Paso a izquierda / derecha"],
  ["turn","转身","Girar"],
  ["drag, or click","拖动或单击","Arrastrar o hacer clic"],
  ["look; a click holds the mouse, Esc lets go","环顾。单击锁定鼠标，按 Esc 释放","Mirar. Un clic captura el ratón y Esc lo libera"],
  ["run","奔跑","Correr"],
  ["Ring Line · select a district, Enter to arrive early, Esc to return","环线 · 选择城区，Enter 提前到达，Esc 返回","Línea del Anillo · Elige distrito, Enter para llegar antes y Esc para volver"],
  ["arm or stow the EVA pack on dry open ground. B opens Pack flight in VR","在干燥空地上预位或收起舱外背包。VR 中按 B 打开背包飞行","Arma o guarda la mochila EVA en terreno seco y despejado. B abre el vuelo con mochila en VR"],
  ["walking motion · Natural, Reduced or Steady","行走动态 · 自然、减弱或平稳","Movimiento al caminar · Natural, reducido o estable"],
  ["Watch my arrival · open or fold the recording controls","观看我的到达 · 展开或收起回放控件","Ver mi llegada · Abrir o plegar los controles"],
  ["play or pause the ship, look at it, or restore the parked aircraft","播放或暂停飞船回放、看向飞船或恢复停稳的飞船","Reproducir o pausar la nave, mirarla o restaurar la nave estacionada"],
  ["use the glass lift at the amber Gateway entrance","使用门户站琥珀色入口旁的观光电梯","Usa el ascensor de cristal de la entrada ámbar de Gateway"],
  ["jump","跳跃","Saltar"],
  ["use: a lift, its call, the hatch or the ladder to the craft","使用或呼叫电梯，打开舱门，或沿舷梯登船","Usar o llamar al ascensor, usar la escotilla o subir por la escalera"],
  ["drop a ball; throw one, harder the longer G is held","让球落下或抛球。按住 G 越久，抛得越用力","Soltar o lanzar una pelota. Mantén G más tiempo para lanzarla con más fuerza"],
  ["time slower / faster","时间减速 / 加速","Ralentizar / acelerar tiempo"],
  ["back to where the walk began","返回步行起点","Volver al inicio del paseo"],
  ["this help","显示帮助","Mostrar esta ayuda"],
  ["step away from the aircraft, then choose your recording","远离飞船后选择飞行记录","Aléjate de la nave y elige una grabación"],
  ["the stick","摇杆","Palanca"],
  ["walk; to the sides, step aside","行走。横推可侧移","Caminar. Mueve de lado para dar un paso lateral"],
  ["drag","拖动","Arrastrar"],
  ["turn and look","转身环顾","Girar y mirar"],
  ["RUN","奔跑","CORRER"],
  ["run, or walk again","奔跑或恢复行走","Correr o volver a caminar"],
  ["JUMP","跳跃","SALTAR"],
  ["USE","使用","USAR"],
  ["a lift, its call, the hatch or the ladder to the craft","使用或呼叫电梯、使用舱门或舷梯","Ascensor, llamada, escotilla o escalera de la nave"],
  ["BALL","球","PELOTA"],
  ["a tap drops a ball; held, it throws one, harder the longer","轻触让球落下。按住可抛球，越久越用力","Toca para soltar. Mantén pulsado para lanzar con más fuerza"],
  ["TIME − +","时间 − +","TIEMPO − +"],
  ["a tap on this help puts it away","轻触帮助即可收起","Toca esta ayuda para cerrarla"],
  ["A walk cannot start there","此处无法开始行走","No se puede empezar a caminar ahí"],
  ["Aboard the Ring: the hub's hall, at three hundredths of a g. The blue line leads out onto glass: look down. The yellow one leads to the lift, round the far side.","已进入星环轮毂大厅，重力为 0.03 g。沿蓝线来到玻璃地面，向下看。沿黄线绕到另一侧可到达电梯。","En el vestíbulo del eje del Anillo hay 0.03 g. Sigue la línea azul hasta el cristal y mira hacia abajo. La amarilla rodea el eje hasta el ascensor."],
  ["On the floor, at one g, by lift 1.","位于 1 号电梯旁的地面，重力为 1 g。","En el suelo, a 1 g, junto al ascensor 1."],
  ["On foot beside E-01 · B for walk options","在 E-01 旁步行 · B 打开行走选项","A pie junto a E-01 · B para opciones"],
  ["Walking motion","行走动态","Movimiento al caminar"],
  ["Natural","自然","Natural"],
  ["Reduced","减弱","Reducido"],
  ["Steady","平稳","Estable"],
  ["J to cycle","按 J 切换","J para cambiar"],
  ["Arrive now","立即到达","Llegar ahora"],
  ["Ring Line · T","环线 · T","Línea del Anillo · T"],
  ["Back at the craft's ladder","已回到飞船舷梯","De vuelta en la escalera"],
  ["Back at the hatch","已回到舱门","De vuelta en la escotilla"],
  ["Back aboard, and the craft is as you left it","已登船，飞船保持离开时的状态","De vuelta a bordo. La nave está como la dejaste"],
  ["Back aboard the craft","已回到飞船上","De vuelta a bordo"],
  ["The crew is still bringing the craft to rest","机组仍在将飞船停稳","La tripulación sigue frenando la nave"],
  ["This Ring's deck is in a vacuum: nobody steps out onto it. The open Ring has air on its floor (?world=open in the address, before you fly)","当前星环甲板处于真空，无法离船。开放式星环地面有空气，飞行前在地址中加入 ?world=open","La cubierta de este Anillo está en el vacío. No se puede salir. El Anillo abierto tiene aire en el suelo. Añade ?world=open a la URL antes de volar"],
  ["No breath left: your hands are bringing you down","已无法呼吸，正用双手向下爬","Sin aire. Desciendes con las manos"],
  ["Your hands will not take you higher: go down and breathe","双手无法继续攀爬。请下降呼吸","Las manos no te llevarán más alto. Baja para respirar"],
  ["Thin air: your breath is going. Look round, and go down","空气稀薄，呼吸困难。环顾四周后下降","Aire tenue. Te falta el aliento. Mira alrededor y baja"],
  ["The top of the air: it thins fast from here","已到大气层顶部，继续上升空气会迅速变稀","Límite del aire. A partir de aquí se vuelve muy tenue"],
  ["the stick: up and down","摇杆 上下移动","Palanca para subir y bajar"],
  ["W S: up and down","W S 上下移动","W S para subir y bajar"],
  ["stick: walk · drag: look · JUMP · RUN · BALL: hold to throw","摇杆 行走 · 拖动 环顾 · 跳跃 · 奔跑 · 按住「球」抛出","Palanca caminar · Arrastra para mirar · SALTAR · CORRER · Mantén PELOTA para lanzar"],
  ["W A S D: walk · drag or click: look · Shift: run · Space: jump · G held: throw","W A S D 行走 · 拖动或单击 环顾 · Shift 奔跑 · Space 跳跃 · 按住 G 抛球","W A S D andar · Arrastra o pulsa para mirar · Shift correr · Space saltar · Mantén G para lanzar"],
  ["stick: walk · drag: look · JUMP · RUN","摇杆 行走 · 拖动 环顾 · 跳跃 · 奔跑","Palanca caminar · Arrastra para mirar · SALTAR · CORRER"],
  ["W A S D: walk · drag or click: look · Shift: run · Space: jump","W A S D 行走 · 拖动或单击 环顾 · Shift 奔跑 · Space 跳跃","W A S D andar · Arrastra o pulsa para mirar · Shift correr · Space saltar"],
  ["the stick: walk · drag: look","摇杆 行走 · 拖动 环顾","Palanca caminar · Arrastra para mirar"],
  ["W A S D: walk · drag: look · Shift: run","W A S D 行走 · 拖动 环顾 · Shift 奔跑","W A S D andar · Arrastra para mirar · Shift correr"],
  ["the stick: walk","摇杆 行走","Palanca para caminar"],
  ["stick: walk","摇杆 行走","Palanca para caminar"],
  ["drag: look","拖动 环顾","Arrastra para mirar"],
  ["W A S D: walk","W A S D 行走","W A S D caminar"],
  ["Shift: run","Shift 奔跑","Shift correr"],
  ["Space: jump","Space 跳跃","Space saltar"],
  ["G held: throw","按住 G 抛球","Mantén G para lanzar"],
  [".: time faster","按 . 加速时间","Pulsa . para acelerar"],
  ["TIME +: faster","时间 + 加速","TIEMPO + para acelerar"],
  ["holding the rail","握住扶手","Agarrado al pasamanos"],
  ["the lift's door is on the far side: follow the yellow line round","电梯门在另一侧，沿黄线绕过去","La puerta del ascensor está al otro lado. Sigue la línea amarilla"],
  ["A SCREEN","终端屏幕","PANTALLA"],
  ["HOME, TO THE LAST BIT","逐位恢复原状","DE VUELTA HASTA EL ÚLTIMO BIT"],
  ["SPACE: scatter and run · R: reverse","SPACE 打散并运行 · R 反向","SPACE dispersar y ejecutar · R invertir"],
  ["Space: scatter and run · R: reverse · E: step back","Space 打散并运行 · R 反向 · E 后退","Space dispersar y ejecutar · R invertir · E volver"],
  // Station stops, directions and signs
  ["Gateway","门户站","Gateway"],
  ["Pad 2, glass lift and the arrivals lookout","2 号坪、观光电梯和到达观景台","Pad 2, ascensor de cristal y mirador de llegadas"],
  ["Exchange","商务区","Exchange"],
  ["Corporate towers, skybridges and light wells","办公楼、空中连廊和采光井","Torres de oficinas, pasarelas y patios de luz"],
  ["Riviera","湖滨区","Riviera"],
  ["Lake hotels, terraced pools and islands","湖畔酒店、阶梯泳池和岛屿","Hoteles junto al lago, piscinas en terrazas e islas"],
  ["Spectacle","景观区","Spectacle"],
  ["The luminous sphere and observation wheel","发光球体与摩天轮","La esfera luminosa y la noria"],
  ["Arcades","拱廊区","Arcades"],
  ["Stacked shopping streets and roof gardens","多层商业街和屋顶花园","Calles comerciales a varios niveles y jardines en las azoteas"],
  ["Academy","学院区","Academy"],
  ["Sculptural galleries and the observatory","雕塑展厅与天文台","Galerías escultóricas y observatorio"],
  ["Conservatory","植物园区","Conservatory"],
  ["Glasshouses and the forest reserve","玻璃温室和森林保护区","Invernaderos y reserva forestal"],
  ["Homestead","家园区","Homestead"],
  ["Waterfront neighborhoods and quiet courtyards","滨水社区与宁静庭院","Barrios junto al agua y patios tranquilos"],
  ["No Ring Line ride in progress","当前未乘坐环线","No hay viaje en curso"],
  ["Stow the EVA pack first","请先收起舱外背包","Guarda primero la mochila EVA"],
  ["Step outside onto the Ring floor to ride","请先走到星环地面再乘车","Sal al suelo del Anillo para viajar"],
  ["Stand on dry, open ground to board","请在干燥空地上站稳后乘车","Ponte en terreno seco y despejado para subir"],
  ["Exit the lift at ground level first","请先在地面层走出电梯","Sal primero del ascensor en la planta baja"],
  ["Finish this ride before starting another","请先结束当前行程","Termina el viaje actual antes de iniciar otro"],
  ["Unknown Ring Line stop","未知环线车站","Parada desconocida de la Línea del Anillo"],
  ["Stand clear of the wall to board","请远离墙壁后乘车","Aléjate del muro para subir"],
  ["RING LINE","环线","LÍNEA DEL ANILLO"],
  ["Ring Line","环线","Línea del Anillo"],
  ["Drag to look · USE to arrive","拖动环顾 · 按「使用」到达","Arrastra para mirar · USAR para llegar"],
  ["Drag to look · . faster · Enter to arrive · Esc to return","拖动环顾 · 按 . 加速 · Enter 到达 · Esc 返回","Arrastra para mirar · . acelerar · Enter llegar · Esc volver"],
  ["Street exit","街道出口","Salida a la calle"],
  ["Exit blocked · Back at the boarding point","出口受阻 · 已返回上车点","Salida bloqueada · De vuelta en el punto de embarque"],
  ["Ring Line · Back at the boarding point","环线 · 已返回上车点","Línea del Anillo · De vuelta en el punto de embarque"],
  ["GATEWAY","门户站","GATEWAY"],
  ["LOOKOUT","观景台","MIRADOR"],
  ["PANORAMA","全景","PANORÁMICA"],
  ["ARRIVALS","到达","LLEGADAS"],
  ["SHIP VIEW","飞船观景区","VISTA DE NAVES"],
  ["Gateway Lookout","门户站观景台","Mirador de Gateway"],
  ["Turn around","转身","Da media vuelta"],
  ["Straight ahead","直行","Sigue recto"],
  ["PAD 2 · SHIP LADDER","2 号坪 · 飞船舷梯","PAD 2 · ESCALERA"],
  ["GATEWAY · LOOKOUT LIFT","门户站 · 观景台电梯","GATEWAY · ASCENSOR AL MIRADOR"],
  ["Amber entrance","琥珀色入口","Entrada ámbar"],
  ["GLASS LIFT","观光电梯","ASCENSOR DE CRISTAL"],
  ["Lift arriving","电梯即将到达","Ascensor llegando"],
  ["Doors closing","正在关门","Cerrando puertas"],
  ["Doors opening","正在开门","Abriendo puertas"],
  ["Look around · doors open toward the pad","环顾四周 · 电梯门朝停机坪打开","Mira alrededor · Las puertas se abren hacia la plataforma"],
  ["GATEWAY · GLASS LIFT","门户站 · 观光电梯","GATEWAY · ASCENSOR DE CRISTAL"],
  ["Exit","出口","Salida"],
  ["LOOKOUT · RETURN LIFT","观景台 · 返程电梯","MIRADOR · ASCENSOR DE REGRESO"],
  ["Step inside","请进入","Entra"],
  ["LOOKOUT · 18 m ABOVE THE DECK","观景台 · 甲板上方 18 m","MIRADOR · 18 m SOBRE LA CUBIERTA"],
  ["Ship","飞船","Nave"],
  ["Look down","向下看","Mira abajo"],
  ["Pad 2 window","2 号坪观景窗","Ventana de Pad 2"],
  ["GATEWAY · PAD 2","门户站 · 2 号坪","GATEWAY · PAD 2"],
  ["GATEWAY · ARRIVALS","门户站 · 到达","GATEWAY · LLEGADAS"],
  ["Entrance","入口","Entrada"],
  ["Glass lift","观光电梯","Ascensor de cristal"],
  ["THE WHEEL NOW","星环现况","EL ANILLO AHORA"],
  ["ARRIVALS · RING TIME","到达 · 星环时间","LLEGADAS · HORA DEL ANILLO"],
  ["STOW WHAT FLOATS","收好漂浮物","GUARDA LOS OBJETOS SUELTOS"],
  ["THE PORT","太空港","EL PUERTO"],
  ["ZERO-ONE · DOCKED · SEALED","ZERO-ONE · 已对接 · 已密封","ZERO-ONE · ACOPLADA · SELLADA"],
  ["PORT CLEAR · NOTHING DOCKED","港口空闲 · 无飞船对接","PUERTO LIBRE · SIN NAVES ACOPLADAS"],
  ["THE CRAFT","飞船","LA NAVE"],
  ["LIFT · round here →","电梯 · 从这里绕行 →","ASCENSOR · Por aquí →"],
  ["HANGAR 1","1 号机库","HANGAR 1"],
  ["TILES","隔热瓦","LOSETA TÉRMICA"],
  ["HOSE","软管","MANGUERA"],
  ["SEALS","密封件","JUNTAS"],
  ["FLIGHT DECK","飞行甲板","CUBIERTA DE VUELO"],
  ["WALK · BACK ABOARD","步行 · 已登船","A PIE · DE VUELTA A BORDO"],
  ["THE HUB","轮毂","EL EJE"],
  ["THE FLOOR","星环地面","EL SUELO"],
  ["AT THE HUB","在轮毂","EN EL EJE"],
  ["AT THE FLOOR","在星环地面","EN EL SUELO"],
  ["at the hub","在轮毂","en el eje"],
  ["at the floor","在星环地面","en el suelo"],
  ["going down","下行","bajando"],
  ["going up","上行","subiendo"],
  ["in the air","在空中","en el aire"],
  ["THE MAST","桅杆","EL MÁSTIL"],
  ["THE HANGAR","机库","EL HANGAR"],
  ["in the hangar","在机库中","dentro del hangar"],
  ["THE DECK","飞行甲板","LA CUBIERTA"],
  ["THE LAND","陆地","TIERRA FIRME"],
  ["the land","陆地","tierra firme"],
  ["spinward","顺旋向","a favor del giro"],
  ["antispinward","逆旋向","contra el giro"],
  ["spinward and the +c wall","顺旋向偏 +c 侧壁","a favor del giro hacia el muro +c"],
  ["the +c wall","+c 侧壁","muro +c"],
  ["antispinward and the +c wall","逆旋向偏 +c 侧壁","contra el giro hacia el muro +c"],
  ["antispinward and the −c wall","逆旋向偏 −c 侧壁","contra el giro hacia el muro −c"],
  ["the −c wall","−c 侧壁","muro −c"],
  ["spinward and the −c wall","顺旋向偏 −c 侧壁","a favor del giro hacia el muro −c"],
  ["in the canal","在运河中","en el canal"],
  ["over the canal","在运河上方","sobre el canal"],
  ["by the canal","在运河旁","junto al canal"],
  ["on the canal's promenade","在运河步道上","en el paseo del canal"],
  ["on a cross street","在横街上","en una calle transversal"],
  ["on a lane","在小巷里","en un callejón"],
  ["under the rim wall","在边缘侧壁下方","bajo el muro del borde"],
  ["on the flight deck","在飞行甲板上","en la cubierta de vuelo"],
  ["in a bulkhead","在隔舱壁内","en un mamparo"],
  ["CORIOLIS none: at rest in the ring","科里奥利加速度为零，与星环相对静止","CORIOLIS nulo, en reposo respecto al Anillo"],
  ["BALL falling","球 正在下落","PELOTA en caída"],
  ["shining in","阳光照入","entra luz"],
  ["the ring's night","星环夜间","noche del Anillo"],
  ["in shade","在阴影中","a la sombra"],
  // Traffic board and radio
  ["All","全部","Todos"],
  ["Arrivals","到达","Llegadas"],
  ["Departures","出发","Salidas"],
  ["Ground","地面","Tierra"],
  ["Simulation time","模拟时间","Tiempo de simulación"],
  ["Close traffic board","关闭交通面板","Cerrar panel de tráfico"],
  ["Filter flights","筛选航班","Filtrar vuelos"],
  ["Live traffic","实时交通","Tráfico en vivo"],
  ["Flight","航班","Vuelo"],
  ["RWY","跑道","PISTA"],
  ["Movement","动态","Movimiento"],
  ["ETA / GS","到达 / 地速","ETA / GS"],
  ["Time to touchdown or ground speed","距接地时间或地速","Tiempo hasta el contacto o velocidad en tierra"],
  ["Cycle spotting views · V to return","切换观机视角 · 按 V 返回","Cambiar vista de observación · V para volver"],
  ["Spot next","下一视角","Otra vista"],
  ["Ring traffic","星环交通","Tráfico del Anillo"],
  ["DFW traffic","DFW 交通","Tráfico DFW"],
  ["Pad","停机坪","Plataforma"],
  ["Traffic is off.","交通已关闭。","Tráfico desactivado."],
  ["No flights in this group.","此组没有航班。","No hay vuelos en este grupo."],
  ["No current tracks.","当前无航迹。","Sin trazas actuales."],
  ["Operations","运行调度","Operaciones"],
  ["Pilot","飞行员","Piloto"],
  ["Tower","塔台","Torre"],
  ["Arrival","到达","Llegada"],
  ["Departure","出发","Salida"],
  ["Surface","地面","Superficie"],
  ["Takeoff roll","起飞滑跑","Carrera"],
  ["Line up","对正跑道","Alinearse"],
  ["Hold short","跑道外等待","Antes de pista"],
  ["Holding","等待中","En espera"],
  ["Held at pad","停机坪等待","En plataforma"],
  ["Go around","复飞","Motor y al aire"],
  ["Rollout","着陆滑跑","Rodaje"],
  ["Inbound","进场","En llegada"],
  ["Lowering","下降中","Bajando"],
  ["Transfer","转移","Transferencia"],
  ["Vacating","脱离跑道","Despejando"],
  ["Climb","爬升","Ascenso"],
  ["Final","最后进近","Final"],
  ["Flare","拉平","Recogida"],
  ["Downwind","下风边","Viento en cola"],
  ["Base turn","转入基线","Viraje a base"],
  ["Crosswind","侧风边","Viento cruzado"],
  ["Servicing","地勤保障","En servicio"],
  ["Ready","就绪","Listo"],
  ["Taxi","滑行","Rodaje"],
  ["Braking","制动中","Frenando"],
  ["Stopped","已停止","Detenido"],
  ["Parked","已停稳","Estacionado"],
  ["Acknowledged","已确认","Confirmado"],
  ["Clearance issued","许可已发布","Autorización emitida"],
  ["Hold north","在北侧等待","Espera al norte"],
  ["Cleared to land","允许着陆","Aterrizaje autorizado"],
  ["Cleared for takeoff","允许起飞","Despegue autorizado"],
  ["Emergency braking","紧急制动","Frenado de emergencia"],
  ["Runway blocked","跑道受阻","Pista bloqueada"],
  ["Vacate","脱离跑道","Despejar pista"],
  ["Circuit","起落航线","Circuito"],
  ["Cancel clearance","取消许可","Autorización cancelada"],
  ["Rejecting takeoff","中断起飞","Abortando despegue"],
  ["Braking · runway occupied","制动中 · 跑道被占用","Frenando · Pista ocupada"],
  ["Airborne","已离地","En vuelo"],
  ["Runway vacated","已脱离跑道","Pista libre"],
  ["Established on final","已建立最后进近","Establecido en final"],
  ["Ground recovery required","需要地面救援","Requiere asistencia en tierra"],
  ["Resuming departure","恢复出发","Reanudando salida"],
  ["Taxi to exit","滑向出口","Rodando a la salida"],
  ["Going around","正在复飞","Motor y al aire"],
  ["Protected path occupied","受保护航路已占用","Ruta protegida ocupada"],
  ["Exit occupied","出口已占用","Salida ocupada"],
  ["missed approach complete","复飞完成","Aproximación frustrada completada"],
  ["cleared out","允许离场","Salida autorizada"],
  ["cleared in","允许进场","Entrada autorizada"],
  ["Departure held","出发等待","Salida en espera"],
  ["GO-AROUND","复飞","MOTOR Y AL AIRE"],
  ["Ignition","点火","Encendido"],
  ["Coast","无动力滑行","Inercia"],
  ["Handover","交接","Entrega"],
  ["Waiting","等待","En espera"],
  ["Transfer complete","转移完成","Transferencia completa"],
  ["Find delivery","查找运送飞船","Buscar entrega"],
  ["On request","按需调度","A petición"],
  ["Request","请求","Solicitar"],
  ["Track","跟踪","Seguir"],
  ["Requested","已请求","Solicitado"],
  ["B resumes","按 B 继续","B para reanudar"],
  // Landscape
  ["THE LANDING","着陆区","ZONA DE LLEGADA"],
  ["the Landing","着陆区","la zona de llegada"],
  ["the Lakes","湖区","los lagos"],
  ["the Fields","农田区","los campos"],
  ["the Round Town","环形城","la ciudad circular"],
  ["the Woods","林区","el bosque"],
  ["the Gardens","花园区","los jardines"],
  ["the basin","水池","el estanque"],
  ["the Long Water","长湖","el lago largo"],
  ["Broad Lake","宽湖","Lago Ancho"],
  ["Little Lake","小湖","Lago Pequeño"],
  ["the mill pond","磨坊池塘","el estanque del molino"],
  ["the park lake","公园湖","el lago del parque"],
  ["the round basin","圆池","el estanque circular"],
  ["the east water","东湖","el lago oriental"],
  ["a tarn","山池","una laguna"],
  ["Garden Lake","花园湖","Lago del Jardín"],
  ["a pool","水池","una piscina"],
  ["the river","河流","el río"],
  ["the flight deck","飞行甲板","la cubierta de vuelo"],
  ["in the water","在水中","en el agua"],
  ["on the river walk","在河畔步道上","en el paseo fluvial"],
  ["on a street","在街道上","en una calle"],
  ["on the quay","在码头上","en el muelle"],
  ["on a path","在小路上","en un sendero"],
  ["on a bridge","在桥上","en un puente"],
  ["on a jetty","在栈桥上","en un embarcadero"],
  ["on the running track","在跑道上","en la pista de atletismo"],
  ["on a pitch","在球场上","en el campo de juego"],
  ["on the courts","在球场上","en las canchas"],
  ["on the turn clock's dial","在旋转时钟的表盘上","sobre la esfera del reloj de giro"],
  ["on the maze","在迷宫中","en el laberinto"],
  ["on the rose garden","在玫瑰园中","en la rosaleda"],
  ["on the open-air theatre","在露天剧场","en el teatro al aire libre"],
  ["on the games ground","在运动场上","en el campo deportivo"],
  ["in a meadow","在草地上","en un prado"],
  ["in a wood","在树林中","en el bosque"],
  ["among the houses","在房屋之间","entre las casas"],
  ["in the park","在公园里","en el parque"],
  ["on the heath","在荒原上","en el brezal"],
  ["in the gardens","在花园中","en los jardines"],
  ["in an orchard","在果园里","en un huerto"],
  ["on the shingle","在卵石滩上","en la playa de guijarros"],
  ["on the terraces","在梯田上","en las terrazas"],
  ["by a house","在房屋旁","junto a una casa"],
  ["on the land","在陆地上","en tierra"],
];

// Only player-facing values reach this adapter. The observation, action ID,
// time sample, callsign and route state are left untouched.
const exactWalk=new Map(walking20.map(row=>[row[0],row]));
const looseWalk=new Map(walking20.map(row=>[row[0].toLowerCase(),row]));
const plants={
  wheat:['小麦','trigo'],barley:['大麦','cebada'],green:['青苗','brotes'],ploughed:['已耕地','tierra arada'],
  rape:['油菜','colza'],lavender:['薰衣草','lavanda'],pasture:['牧草','pasto'],orchard:['果树','frutales'],
  vines:['葡萄','vides'],flowers:['花卉','flores']
};
const useHints={
  'up the ladder, back aboard':['沿舷梯登船','Subir por la escalera y embarcar'],
  'climb the mast':['爬上桅杆','Subir al mástil'],
  'step off the ladder':['离开梯子','Bajar de la escalera'],
  'look at the screen':['查看屏幕','Mirar la pantalla'],
  'go back aboard the craft':['返回飞船','Volver a bordo'],
  'call the lift':['呼叫电梯','Llamar al ascensor'],
  'ride down to the floor':['乘梯下到地面','Bajar al suelo'],
  'ride up to the hub':['乘梯上到轮毂','Subir al eje'],
  'to board':['登船','Embarcar'],'boards the ship':['登船','Embarcar'],
  'to descend':['下行','Bajar'],'to go up':['上行','Subir'],
  'to ride to the lookout':['乘梯前往观景台','Subir al mirador']
};
const radioPhrases={
  'Hold north of':['在北侧等待','Espera al norte de'],'Hold short of':['在跑道外等待','Mantén antes de'],
  'Cleared to land':['允许着陆','Aterrizaje autorizado en'],'Line up and depart':['对正跑道并起飞','Alinearse y despegar por'],
  'Cleared for takeoff':['允许起飞','Despegue autorizado en'],'Entering':['进入','Entrando en'],
  'Stopped on':['停在跑道','Detenido en']
};
function positionWalk(s,zh,word){
  let p;
  const distance=(n,k)=>zh?'距 '+k+' 号坪 '+n:n+' de Pad '+k;
  if((p=/^on pad (\d+)$/.exec(s)))return zh?'在 '+p[1]+' 号坪':'en Pad '+p[1];
  if((p=/^on the mast's (ladder|grating), (.+ m) up$/.exec(s)))
    return (p[1]==='ladder'?(zh?'在桅杆梯子上，高 ':'escalera del mástil a '):(zh?'在桅杆格栅上，高 ':'rejilla del mástil a '))+p[2];
  if((p=/^by the craft, (.+ m) from its middle$/.exec(s)))return zh?'飞船旁，距中心 '+p[1]:'junto a la nave, a '+p[1]+' del centro';
  if((p=/^on the flight deck, at its (\w+) end$/.exec(s)))return (zh?'飞行甲板':'cubierta de vuelo, extremo ')+word(p[1])+(zh?'端':'');
  if((p=/^on the flight deck, (.+ m) from pad (\d+)$/.exec(s)))return word('on the flight deck')+(zh?'，':', a ')+distance(p[1],p[2]);
  if((p=/^on the land, c (.+)$/.exec(s)))return word('on the land')+', c '+p[1];
  if((p=/^the hub's lobby, (.+ m) from the axis$/.exec(s)))return zh?'轮毂大厅，距轴线 '+p[1]:'vestíbulo del eje, a '+p[1]+' del eje';
  if((p=/^lift (\d+)'s car, (.+) from the axis$/.exec(s)))return zh?p[1]+' 号电梯轿厢，距轴线 '+p[2]:'cabina del ascensor '+p[1]+', a '+p[2]+' del eje';
  if((p=/^the floor, (?:at spoke (\d+)'s plaza|(.+?) (spinward|antispinward) of spoke (\d+)), c ([+−-]?\d+ m)(?: ([^,]+))?(?:, (\d+ m) from the flight deck's bulkhead)?$/.exec(s))){
    const spot=p[1]?(zh?p[1]+' 号辐条广场':'plaza del radio '+p[1]):
      (zh?p[4]+' 号辐条'+word(p[3])+' '+p[2]:p[2]+' '+word(p[3])+' desde el radio '+p[4]);
    return (zh?'地面 · ':'suelo · ')+spot+' · c '+p[5]+(p[6]?' · '+word(p[6]):'')+
      (p[7]?(zh?' · 距飞行甲板隔舱壁 '+p[7]:' · a '+p[7]+' del mamparo de la cubierta'):'');
  }
  if((p=/^([^,]+), (.+)$/.exec(s))){
    const crop=p[2].startsWith('in a field: ')&&plants[p[2].slice(12)];
    const what=crop?(zh?'田地 · '+crop[0]:'campo de '+crop[1]):word(p[2]);
    if(what!==p[2]||word(p[1])!==p[1])return word(p[1])+' · '+what;
  }
  return word(s);
}

export function walkingDynamic(s,lang,ctx){
  if(lang==='en'||!s)return null;
  const zh=lang==='zh-Hans',i=zh?1:2;
  const word=v=>(exactWalk.get(v)||looseWalk.get(v.toLowerCase()))?.[i]??v;
  const key=v=>v==='E'?'E':word('USE');
  let m;
  if((m=/^(E|USE):? (.+)$/.exec(s))&&Object.hasOwn(useHints,m[2]))return key(m[1])+' · '+useHints[m[2]][i-1];
  if((m=/^Walk (\d+ m) farther from the ship\.( W to walk)?$/.exec(s)))
    return (zh?'再远离飞船 '+m[1]+'。':'Aléjate '+m[1]+' más de la nave.')+(m[2]?' '+word('W to walk'):'');
  if((m=/^Play from (\d+) seconds before touchdown$/.exec(s)))return zh?'从接地前 '+m[1]+' 秒开始播放':'Reproducir desde '+m[1]+' segundos antes del contacto';
  if((m=/^Touchdown in ([\d:.]+)$/.exec(s)))return (zh?'距接地 ':'Contacto en ')+m[1];
  if((m=/^([\d:.]+) after touchdown$/.exec(s)))return zh?'接地后 '+m[1]:m[1]+' tras el contacto';
  if((m=/^([\d:.]+) of ([\d:.]+)$/.exec(s)))return m[1]+(zh?' / ':' de ')+m[2];
  if((m=/^([\d:.]+) recorded$/.exec(s)))return (zh?'已录制 ':'Grabado ')+m[1];
  if((m=/^(\d+°) (right|left)$/.exec(s)))return zh?(m[2]==='right'?'右 ':'左 ')+m[1]:m[1]+(m[2]==='right'?' a la derecha':' a la izquierda');
  if((m=/^Turn (right|left) (\d+°)$/.exec(s)))return (m[1]==='right'?(zh?'右转 ':'Gira a la derecha '):(zh?'左转 ':'Gira a la izquierda '))+m[2];
  if((m=/^(?:Recording|Flight) (\d+)$/.exec(s)))return (s.startsWith('Recording')?(zh?'记录 ':'Grabación '):(zh?'飞行 ':'Vuelo '))+m[1];
  if((m=/^GLASS LIFT · (UP|DOWN) · (.+ m)$/.exec(s)))return word('GLASS LIFT')+' · '+word(m[1]==='UP'?'going up':'going down')+' · '+m[2];
  if((m=/^Ring Line · (\w+) to (\w+)$/.exec(s)))return word('Ring Line')+' · '+word(m[1])+' → '+word(m[2]);
  if((m=/^RING LINE · ([A-Z]+) · ([\d.]+ k?m)( · [\d.]+×)?$/.exec(s)))
    return word('RING LINE')+' · '+word(m[1]).toUpperCase()+' · '+m[2]+(m[3]||'');
  if((m=/^(\d+ m) ALONG THE AXIS$/.exec(s)))return zh?'沿轴线 '+m[1]:m[1]+' A LO LARGO DEL EJE';
  if((m=/^GATE (\d+)( (THE LAND|FLIGHT DECK))?$/.exec(s)))return (zh?m[1]+' 号门':'PUERTA '+m[1])+(m[3]?' · '+word(m[3]):'');
  if((m=/^LIFT (\d+) · (UP TO THE HUB|DOWN)$/.exec(s)))
    return (zh?m[1]+' 号电梯':'ASCENSOR '+m[1])+' · '+(m[2]==='DOWN'?(zh?'下行':'BAJAR'):(zh?'上行至轮毂':'SUBIR AL EJE'));
  if((m=/^TO THE FLOOR · ([\d,]+ m) · (\d+½) MIN · ONE g THERE$/.exec(s)))
    return (zh?'前往地面':'AL SUELO')+' · '+m[1]+' · '+m[2]+' min · 1 g';
  if((m=/^Time ([\d.]+×)$/.exec(s)))return (zh?'时间 ':'Tiempo ')+m[1];
  if((m=/^STEP ([\d,]+)$/.exec(s)))return (zh?'步数 ':'PASO ')+m[1];
  if((m=/^In lift 1's car, at the hub\. (E|USE): ride down\.$/.exec(s)))
    return zh?'在轮毂的 1 号电梯轿厢内。按 '+key(m[1])+' 下行。':'En el ascensor 1 del eje. Pulsa '+key(m[1])+' para bajar.';
  if((m=/^Down on the deck, in the open air\. The ladder, and (E|USE), take you back aboard$/.exec(s)))
    return zh?'已到露天甲板。在舷梯旁按 '+key(m[1])+' 重新登船。':'En la cubierta al aire libre. Pulsa '+key(m[1])+' junto a la escalera para volver a bordo.';
  if((m=/^(Out of the craft|Aboard the Ring): the flight's (buttons|keys) wait until you are back aboard \((USE|E) at the (craft's ladder|hatch)\)$/.exec(s))){
    const spot=m[4]==='hatch'?(zh?'舱门':'la escotilla'):(zh?'舷梯':'la escalera');
    return zh?'飞行操纵暂停。在'+spot+'旁按 '+key(m[3])+' 登船后恢复。':'Controles de vuelo en espera. Pulsa '+key(m[3])+' en '+spot+' para volver a bordo.';
  }
  if((m=/^The drive is lit: shut it down first, then step out \((.+)\)$/.exec(s)))
    return zh?'发动机仍在运转。先关闭再离船（'+(m[1]==='X'?'X':'THR 拉到底')+'）。':'Motor encendido. Apágalo antes de salir ('+(m[1]==='X'?'X':'THR al mínimo')+').';
  if((m=/^The walk starts at the Ring's hub: dock there first \((.+)\); or on a pad of the open Ring, the drive off$/.exec(s)))
    return zh?'先对接星环轮毂（'+(m[1].startsWith('T,')?'T 再 P':'进近再对接')+'），或在开放式星环的停机坪上关闭发动机。':
      'Acóplate al eje del Anillo ('+(m[1].startsWith('T,')?'T y luego P':'Aproximación y luego Acoplar')+') o apaga el motor en una plataforma del Anillo abierto.';
  if((m=/^(Assisted|Sport|Direct) control$/i.exec(s)))return (zh?word(m[1])+'操纵':'Control '+word(m[1]).toLowerCase());
  if((m=/^([\d.]+ kg) (estimated|left)$/.exec(s)))return (m[2]==='left'?(zh?'剩余 ':'Quedan '):(zh?'预计消耗 ':'Consumo previsto '))+m[1];
  if((m=/^(Hook|Gantry) (\d+)$/.exec(s)))return word(m[1])+' '+m[2];
  if((m=/^(?:EVA \/ (ASSISTED|SPORT|DIRECT|AUTO) · )?A · Cut line$/.exec(s))){
    const law=m[1]==='AUTO'?(zh?'自动':'AUTO'):m[1]&&word(m[1]);
    const cmd=String(ctx).startsWith('xr')?'A':'C';
    return (law?'EVA / '+law+' · ':'')+cmd+(zh?' · 解开系绳':' · Soltar cable');
  }
  if((m=/^ALT (.+ m) (.+ m\/s)$/.exec(s)))return (zh?'高度 ':'ALT ')+m[1]+'    '+m[2];
  if((m=/^PROP (.+ kg) AIR (.+ min)$/.exec(s)))return (zh?'推进剂 ':'PROP ')+m[1]+(zh?'   空气 ':'   AIRE ')+m[2];
  if((m=/^PWR (\d+%) (.+ kPa)$/.exec(s)))return (zh?'电量 ':'BAT ')+m[1]+'    '+m[2];
  if((m=/^LINE (.+ m) (.+ N)$/.exec(s)))return (zh?'系绳 ':'CABLE ')+m[1]+'   '+m[2];
  if((m=/^HEAT (\d+%) (.+ N)$/.exec(s)))return (zh?'热量 ':'CALOR ')+m[1]+'   '+m[2];
  if((m=/^(Hold north of|Hold short of|Cleared to land|Line up and depart|Cleared for takeoff|Entering|Stopped on) (\d{2}[LRC]?)$/.exec(s)))
    return radioPhrases[m[1]][i-1]+' '+m[2];
  if((m=/^(\d{2}[LRC]?) (blocked|occupied|reserved)$/.exec(s)))return m[1]+' '+({
    blocked:zh?'受阻':'bloqueada',occupied:zh?'已占用':'ocupada',reserved:zh?'已预留':'reservada'
  })[m[2]];
  if((m=/^(\d+) flights?$/.exec(s)))return m[1]+(zh?' 个航班':m[1]==='1'?' vuelo':' vuelos');
  if((m=/^(arrival|departure|surface), ([^,]+)(?:, (.+))?$/.exec(s)))return [word(m[1]),word(m[2]),m[3]&&word(m[3])].filter(Boolean).join(zh?'，':', ');
  if((m=/^In (\d+ s)$/.exec(s)))return zh?m[1]+' 后':'En '+m[1];
  if((m=/^Call (Tanker|Cargo|Booster|Freight|Heavy|Courier)$/i.exec(s)))return (zh?'呼叫':'Solicitar ')+word(m[1]);

  // The Ring readouts use deliberate signs and SI units in all languages.
  if((m=/^WALK · ([A-Z ]+)( · [\d.]+ m up)? · ([\d.]+ g|in the air)(?: · AIR ([\d.]+ kPa))?$/.exec(s))){
    const h=m[2]?.slice(3,-3);
    return (zh?'步行 · ':'A PIE · ')+word(m[1])+(h?(zh?' · 高度 ':' · altura ')+h:'')+' · '+word(m[3])+
      (m[4]?(zh?' · 空气 ':' · AIRE ')+m[4]:'');
  }
  if((m=/^WALK T\+([\d:.]+) TIME (.+?×)(?: the ring turns once in (.+ s))?$/.exec(s)))
    return (zh?'步行':'A PIE')+'   T+'+m[1]+(zh?'   时间 ':'   TIEMPO ')+m[2]+(m[3]?(zh?'   星环每 '+m[3]+' 旋转一周':'   Una vuelta del Anillo cada '+m[3]):'');
  if((m=/^WALK · LIFT (\d+) · (UP|DOWN) · (.+) from the axis · (.+)$/.exec(s)))
    return (zh?'步行 · '+m[1]+' 号电梯':'A PIE · ASCENSOR '+m[1])+' · '+word(m[2]==='UP'?'going up':'going down')+
      (zh?' · 距轴线 '+m[3]:' · a '+m[3]+' del eje')+' · '+m[4];
  if((m=/^LIFT (\d+)$/.exec(s)))return zh?m[1]+' 号电梯':'ASCENSOR '+m[1];
  if((m=/^([\d.]+ m) up$/.exec(s)))return zh?'高度 '+m[1]:m[1]+' de altura';
  if((m=/^PLACE (.+)$/.exec(s)))return (zh?'位置  ':'LUGAR  ')+positionWalk(m[1],zh,word);
  if((m=/^WEIGHT (in the air|[\d.]+ g)(?: ω²r (.+? m\/s²)(?: (wading, .+ m|\d+° off the floor's up))?)?$/.exec(s))){
    let tail='';
    if(m[3])tail=m[3].startsWith('wading')?(zh?'   涉水 ':'   en agua ')+m[3].slice(8):
      (zh?'   偏离地面法线 ':'   ángulo con la vertical ')+m[3].split(' ')[0];
    return (zh?'体感重力 ':'PESO ')+word(m[1])+(m[2]?'   ω²r '+m[2]:'')+tail;
  }
  if((m=/^AIR ([\d.]+ kPa)(?:, (\d+%) of the floor's| ·)?(?: (breath|breeze) (.+))?$/.exec(s))){
    const extra=m[3]==='breath'?(zh?'   呼吸余量 ':'   aire restante ')+m[4]:m[3]==='breeze'?(zh?'   微风 ':'   brisa ')+
      m[4].replace(/(anti)?spinward|and/g,v=>v==='and'?(zh?'和':'y'):word(v)):'';
    return (zh?'空气 ':'AIRE ')+m[1]+(m[2]?(zh?'，地面的 '+m[2]:', '+m[2]+' del suelo'):'')+extra;
  }
  if((m=/^SPEED ([\d.]+ m\/s) spinward (\S+) along the axis (\S+)(?: up (\S+))?$/.exec(s)))
    return (zh?'速度 ':'VELOCIDAD ')+m[1]+'   '+word('spinward')+' '+m[2]+(zh?'   轴向 ':'   axial ')+m[3]+(m[4]?(zh?'   向上 ':'   vertical ')+m[4]:'');
  if((m=/^CRAFT (.+)$/.exec(s)))return (zh?'飞船  ':'NAVE  ')+m[1].replace(/(anti)?spinward|and|away/g,v=>v==='away'?(zh?'远':'de distancia'):v==='and'?(zh?'和':'y'):word(v));
  if((m=/^CORIOLIS (.+ m\/s²) (up|down|spinward|antispinward)(?:: (heavier|lighter) by (.+ %))?$/.exec(s))){
    const direction=m[2]==='up'?(zh?'向上':'arriba'):m[2]==='down'?(zh?'向下':'abajo'):word(m[2]);
    const change=m[3]?(m[3]==='heavier'?(zh?' · 增重 ':' · más peso '):(zh?' · 减重 ':' · menos peso '))+m[4]:'';
    return (zh?'科里奥利加速度 ':'CORIOLIS ')+m[1]+' '+direction+change;
  }
  if((m=/^JUMP (.+ m) up, (.+ s), came down (.+ mm) (\w+)$/.exec(s)))
    return (zh?'跳跃   高度 ':'SALTO   altura ')+m[1]+' · '+m[2]+(zh?' · 落点偏移 ':' · desplazamiento ')+m[3]+' '+word(m[4]);
  if((m=/^BALL fell (.+ s), came down (.+ mm) (\w+) of straight below$/.exec(s)))
    return (zh?'球   下落 ':'PELOTA   caída ')+m[1]+(zh?' · 偏离正下方 ':' · respecto a la vertical ')+m[2]+' '+word(m[3]);
  if((m=/^(.+ m) in (.+ s): down (.+? c?m) (spinward|antispinward) of where the Earth would have put it$/.exec(s)))
    return zh?m[2]+' 内飞行 '+m[1]+' · 与地球落点相比，'+word(m[4])+'偏移 '+m[3]:
      m[1]+' en '+m[2]+' · cayó '+m[3]+' '+word(m[4])+' respecto al punto de caída en la Tierra';
  if((m=/^LIFT (\d+): ([^,]+), (.+?) from the axis, (.+ m\/s)$/.exec(s)))
    return (zh?m[1]+' 号电梯':'ASCENSOR '+m[1])+' · '+word(m[2])+(zh?' · 距轴线 '+m[3]:' · a '+m[3]+' del eje')+' · '+m[4];
  if((m=/^SUN (?:(\d+°) (below the level|up, toward (.+?)): )?(shining in|the ring's night|in shade)(?: · (sets|shines in) in (\d+ s))?$/.exec(s))){
    const where=m[1]?m[3]?(zh?'仰角 ':'elevación ')+m[1]+' · '+word(m[3])+' · ':m[1]+(zh?' 低于地平线 · ':' bajo el horizonte · '):'';
    const next=m[5]?(m[5]==='sets'?(zh?' · 日落倒计时 ':' · se pone en '):(zh?' · 照入倒计时 ':' · entra en '))+m[6]:'';
    return (zh?'太阳   ':'SOL   ')+where+word(m[4])+next;
  }
  return null;
}
