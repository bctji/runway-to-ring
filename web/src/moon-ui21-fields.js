// Shared readings, labels and actions for both surfaces. Stable ids never go
// through the language layer. Read current supplies, never estimate future ones.
import {closeEnough21} from './moon21.js';
import {housing23} from './cabin-ui23.js';
const words={
  near:['Near side','月球正面','Cara visible'],far:['Far side','月球背面','Cara oculta'],
  practice:['Practice','练习','Práctica'],mission:['Expedition','任务','Expedición'],
  walk:['On foot','步行','A pie'],jet:['Jet pack','喷气背包','Propulsor'],rover:['Rover','月球车','Vehículo'],
  boarded:['Aboard','已登机','A bordo'],panel:['Surface controls','月面控制','Controles lunares'],
  menu:['Menu','菜单','Menú'],paused:['Paused','已暂停','Pausa'],resume:['Resume','继续','Continuar'],
  left:['Time left','剩余时间','Tiempo restante'],power:['Power','电量','Energía'],
  prop:['Fuel','燃料','Combustible'],heat:['Heat','热量','Calor'],samples:['Samples','样本','Muestras'],
  kits:['Kits','套件','Kits'],home:['Ladder','舷梯','Escalera'],cache:['Supply cache','补给箱','Suministros'],
  sample:['Rock sample','岩石样本','Muestra de roca'],science:['Science unit','科学仪器','Instrumento'],
  solar:['Solar array','太阳能板','Panel solar'],beacon:['Beacon','信标','Baliza'],
  habitat:['Habitat shell','居住舱外壳','Módulo habitable'],board:['Board Zero-One','登上 Zero-One','Subir a Zero-One'],
  use:['Interact','互动','Interactuar'],jump:['Jump','跳跃','Saltar'],recover:['Return to ladder','返回舷梯','Volver a la escalera'],
  inspect:['Check supplies','查看补给','Ver suministros'],collect:['Take sample','采集样本','Tomar muestra'],
  deploy:['Deploy rover','展开月球车','Desplegar vehículo'],drive:['Drive rover','驾驶月球车','Subir al vehículo'],
  park:['Step out','下车','Bajar del vehículo'],rise:['Ascend','上升','Subir'],descend:['Descend','下降','Bajar'],
  brake:['Brake','刹车','Frenar'],land:['Cut jets','关闭喷气','Apagar propulsor'],
  lift:['Start jets','启动喷气','Encender propulsor'],run:['Run','跑步','Correr'],
  laser:['Point with either hand and press the trigger','用任一手柄指向按钮，再按扳机','Apunta con cualquier mando y pulsa el gatillo'],
  save:['Save here','保存进度','Guardar aquí'],saved:['Saved locally','已在本机保存','Guardado local'],
  saveError:['Save failed. You can still board.','保存失败，仍可登机。','Falló el guardado. Puedes volver a bordo.'],
  device:['On this device','保存在本机','En este dispositivo'],
  replay:['Replay landing','回放着陆','Ver aterrizaje'],stopReplay:['End replay','结束回放','Detener repetición'],
  replaying:['Landing replay','着陆回放','Repetición'],
  recording:['Your recorded descent','你的着陆记录','Tu descenso grabado'],
  practiceReplay:['Practice descent','练习着陆','Descenso de práctica'],
  noReplay:['No descent recorded here','此处无着陆记录','Sin descenso grabado'],
  language:['Language','语言','Idioma'],leave:['Exit VR','退出虚拟现实','Salir de RV'],
  screen:['Return to screen','返回屏幕','Volver a la pantalla'],enter:['Enter VR','进入虚拟现实','Entrar en RV'],
  export:['Export backup','导出备份','Exportar copia'],import:['Import backup','导入备份','Importar copia'],
  snap:['Snap turn 30°','分段转向 30°','Giro de 30°'],smooth:['Smooth turn','连续转向','Giro continuo'],
  tracking:['Restore both controllers and pointers','请恢复双手柄和指针的追踪','Recupera ambos mandos y punteros'],
  releaseGrip:['Release both grips','松开两个握把','Suelta ambos agarres'],
  centerStick:['Center both sticks','让两个摇杆回中','Centra ambas palancas'],
  releaseAll:['Release triggers and buttons','松开扳机和按钮','Suelta los gatillos y botones'],
  jumpHelp:['Left trigger','左扳机','Gatillo izquierdo'],jetHelp:['Click right stick','按下右摇杆','Pulsa la palanca derecha'],
  roverHelp:['Brake with right grip','右握把刹车','Frena con el agarre derecho'],
  cacheHelp:['One rover and four kits','一辆车和四个套件','Un vehículo y cuatro kits'],
  sampleHelp:['Stand by a marked rock','靠近标记的岩石','Junto a una roca marcada'],
  boardHelp:['At the ladder','在舷梯旁','Junto a la escalera'],
  returnHelp:['End practice','结束练习','Terminar práctica'],
  rescueHelp:['Suit recovery','紧急返回','Rescate del piloto'],
  scienceHelp:['Needs a sample','需要样本','Requiere una muestra'],
  solarHelp:['Charges within 8 m','8 米内充电','Recarga a 8 m'],
  beaconHelp:['Extends charge to 16 m','充电范围增至 16 米','Amplía la carga a 16 m'],
  habitatHelp:['Cools suit within 8 m','8 米内给航天服降温','Enfría el traje a 8 m'],
  built:['Installed','已安装','Instalado'],
  moveHelp:['WASD move · Drag or arrows to look','WASD 移动 · 拖动或用方向键环顾','WASD moverse · Arrastra o usa las flechas para mirar'],
  walkHelp:['Shift run · Space jump · J jets · E interact','Shift 跑步 · 空格跳跃 · J 喷气 · E 互动','Shift correr · Espacio saltar · J propulsor · E usar'],
  jetKey:['Space ascend · Q descend · J cut jets','空格上升 · Q 下降 · J 关闭喷气','Espacio subir · Q bajar · J apagar propulsor'],
  driveKey:['WASD drive · Space brake · R step out · Drag to look','WASD 驾车 · 空格刹车 · R 下车 · 拖动环顾','WASD conducir · Espacio frenar · R bajar · Arrastra para mirar'],
  touchHelp:['Left pad to move · Drag the view to look','左侧摇杆移动 · 拖动画面环顾','Mueve el control izquierdo · Arrastra para mirar'],
  xrMove:['Left stick to move · Right stick to turn','左摇杆移动 · 右摇杆转向','Palanca izquierda para moverte · Derecha para girar'],
  xrJet:['Left trigger to rise · Left grip to descend','左扳机上升 · 左握把下降','Gatillo izquierdo para subir · Agarre izquierdo para bajar'],
  xrWalk:['Left trigger to jump · Left grip to run','左扳机跳跃 · 左握把跑步','Gatillo izquierdo para saltar · Agarre izquierdo para correr'],
  xrRover:['Left stick to drive · Right grip to brake','左摇杆驾车 · 右握把刹车','Palanca izquierda para conducir · Agarre derecho para frenar'],
  xrExit:['Stop completely, then press A to step out','刹停后按 A 下车','Detente y pulsa A para bajar del vehículo'],
  center:['Recenter','重设中心','Recentrar'],next:['Next','下一步','Objetivo'],
  route:['Route help','路线提示','Ver ruta'],gold:['Gold lander','金色着陆器','Módulo dorado'],
  find:['Find supplies','寻找补给','Buscar suministros'],
  goLeft:['Turn left','向左转','Gira a la izquierda'],goRight:['Turn right','向右转','Gira a la derecha'],
  ahead:['Walk ahead','向前走','Avanza'],failed:['Unsaved','未保存','Sin guardar'],
  supply:['Check the supplies at the gold lander','前往金色着陆器查看补给','Busca suministros junto al módulo dorado'],
  space:['Space','空格','Espacio'],waiting:['Move closer','请靠近目标','Acércate'],
  navBuild:['Build on clear ground outside the 24 m landing zone','请在距飞船中心 24 米外的空地建造','Construye fuera de la zona de aterrizaje de 24 m']
};
const notes={
  cache:['Supplies checked','已查看补给','Suministros revisados'],
  jump:['Jump','跳跃','Salto'],jet:['Jets on. Hovering uses fuel.','喷气已开启，悬停会消耗燃料。','Propulsor activo. Flotar consume combustible.'],
  walk:['Jets off','喷气已关闭','Propulsor apagado'],dry:['Jet pack empty','喷气背包燃料耗尽','Propulsor sin combustible'],
  recover:['Back at the ladder','已返回舷梯','De vuelta a la escalera'],board:['Aboard Zero-One','已登上 Zero-One','A bordo de Zero-One'],
  timeout:['Time up. Returning to ship.','时间已到，正在返回飞船。','Sin tiempo. Volviendo a la nave.'],
  reserve:['Reserve reached. Returning to ship.','已达储备下限，正在返回飞船。','En reserva. Volviendo a la nave.'],
  low:['Life support low. Return to Zero-One.','生命保障余量低，请返回 Zero-One。','Soporte vital bajo. Vuelve a Zero-One.'],
  edge:['Travel limit reached','已达活动范围边界','Límite de recorrido'],
  impact:['Hard impact. Check equipment.','冲击较大，请检查设备。','Impacto fuerte. Revisa el equipo.'],
  deploy:['Rover ready','月球车已展开','Vehículo listo'],drive:['Driving. Brake before stepping out.','正在驾车，下车前请先刹车。','Al volante. Frena antes de bajar.'],
  park:['Rover parked','月球车已停好','Vehículo estacionado'],brake:['Brake to a stop before stepping out','刹停后再下车','Detente antes de bajar'],
  battery:['Rover battery depleted','月球车电量耗尽','Batería del vehículo agotada'],
  sample:['Sample collected','已采集样本','Muestra recogida'],science:['Science unit installed','科学仪器已安装','Instrumento instalado'],
  solar:['Solar array online','太阳能板已启用','Panel solar activo'],beacon:['Beacon online','信标已启用','Baliza activa'],
  habitat:['Habitat shell installed','居住舱外壳已安装','Módulo instalado'],used:['Kit already installed','此套件已安装','Kit ya instalado'],
  closer:words.waiting,inspect:['Check the supply cache first','请先查看补给箱','Primero revisa los suministros'],
  land:['Land and stand on the surface','请先落地并站稳','Aterriza y ponte de pie'],clear:['Find open ground','请前往空地','Busca un espacio libre'],
  rock:['Collect a rock sample first','请先采集岩石样本','Primero toma una muestra de roca'],
  grid:['Keep equipment within 30 m of the solar array','设备须在太阳能板 30 米内','Mantén el equipo a 30 m o menos del panel solar'],
  survey:['Install the science unit and beacon first','请先安装科学仪器和信标','Instala primero el instrumento y la baliza'],
  aboard:['Step out of the rover first','请先下车','Primero baja del vehículo']
};

const columns={en:0,'zh-Hans':1,es:2};
const copy=[0,1,2].map(i=>Object.fromEntries(Object.entries(words).map(([id,row])=>[id,row[i]])));
const fmt=n=>String(n).padStart(2,'0');
const percent=x=>Math.round(Math.min(1,Math.max(0,x))*100);
export const panelIds21=['use','jump','jet','rover','cache','sample','board','recover',
  'science','solar','beacon','habitat','save','replay','language','leave'];
export function bearing21(s,target,look=0){
  const x=target.x-s.x,z=target.z-s.z,d=Math.hypot(x,z);
  const a=Math.atan2(z,x)-s.yaw-look;
  const angle=d<.08?0:Math.atan2(Math.sin(a),Math.cos(a));
  const degrees=Math.round(angle*180/Math.PI);
  return {degrees,metres:d,range:(d<10?d.toFixed(1):Math.round(d))+' m',
    direction:(degrees>0?'→ ':degrees<0?'← ':'↑ ')+Math.abs(degrees)+'°'};
}

export function field21(s,extras,{nav,home,use,look=0,smooth,lock}){
  const {lang,practice,canReplay,replaying,saved,saveError,tip}=extras;
  const column=columns[lang]??0,labels=copy[column],w=id=>labels[id]||'';
  const riding=s.mode==='rover',flying=s.mode==='jet';
  const seconds=Math.ceil(Math.max(0,(s.limit??1800)-s.elapsed));
  const clock=fmt(Math.floor(seconds/60))+':'+fmt(seconds%60);
  const navId=nav?.id||'board';
  const built=new Set(s.builds.map(b=>b.id));
  const action=id=>w(id==='rover'?riding?'park':s.rover?'drive':'deploy':id==='jet'?flying?'land':'lift':
    id==='cache'?'inspect':id==='sample'?'collect':id==='replay'&&replaying?'stopReplay':id);
  const target=bearing21(s,nav||home,look),ladder=bearing21(s,home,look);
  const approach=s.mode==='walk'&&!closeEnough21(s,use);
  const title=navId==='board'?'Zero-One':w(navId)||w('next');
  const primary=approach?w(use==='cache'?'find':'route'):action(use)||w('use');
  const guide=(Math.abs(target.degrees)<12?w('ahead'):
    w(target.degrees>0?'goRight':'goLeft')+' '+Math.abs(target.degrees)+'°')+
    '   ·   '+(use==='cache'?w('gold'):title)+'   '+target.range;
  const note=s.note==='closer'&&approach?guide:notes[s.note]?.[column];
  const status=w(lock)||tip||(s.elapsed<s.noticeUntil&&note)||(saveError?w('saveError'):'')||
    (s.note==='ready'&&!s.inspected&&s.elapsed<s.noticeUntil?w('supply'):'');
  const vitals=[['O₂',s.oxygen],[w('power'),s.power],[w('prop'),s.prop],[w('heat'),s.heat]];
  if(riding&&s.rover)vitals.push([w('rover'),s.rover.power]);
  const meter=vitals.map(([name,value],i)=>({name,value:percent(value),alert:i===3?value>.8:value<.2}));
  const site=w(s.site)+'  ·  '+w(practice?'practice':'mission');
  const kitCount=s.inspected?Math.max(0,4-built.size):'—';
  const supplies=w('kits')+' '+kitCount+'/4  ·  '+w('samples')+' '+s.samples;
  const speed=(riding?s.rover.speed:Math.hypot(s.vx,s.vz)).toFixed(1)+' m/s';
  const vertical=(s.vy>0?'↑ ':s.vy<0?'↓ ':'')+Math.abs(s.vy).toFixed(1)+' m/s';
  const sub={
    use:'A  ·  '+w('use'),jump:w('jumpHelp'),jet:w('jetHelp'),rover:w('roverHelp'),
    cache:s.inspected?w('kits')+' '+kitCount+'/4':w('cacheHelp'),
    sample:w('sampleHelp'),board:w(practice?'returnHelp':'boardHelp'),recover:w('rescueHelp'),
    science:w('scienceHelp'),solar:w('solarHelp'),beacon:w('beaconHelp'),habitat:w('habitatHelp'),
    save:w(saveError?'failed':saved?'saved':'device'),replay:w(canReplay||replaying?practice?'practiceReplay':'recording':'noReplay'),
    language:['English','简体中文','Español'][column],leave:w('screen')
  };
  const buttons=Object.fromEntries([...panelIds21,'resume','menu','enter','export','import'].map(id=>[id,{
    name:id==='use'?primary:action(id),sub:built.has(id)?w('built'):sub[id]||'',
    disabled:built.has(id)||id==='replay'&&!canReplay&&!replaying||
      id==='jump'&&s.mode!=='walk'||id==='jet'&&riding,
    done:built.has(id),main:id==='resume'||id==='use'||id===navId&&!approach
  }]));
  const field={labels,site,clock,alert:seconds<=120||meter.some(m=>m.alert),mode:w(s.mode),riding,flying,
    meter,target,ladder,navId,title,primary,buttons,status,supplies,speed,vertical,practice,replaying,approach,
    turn:w(smooth?'smooth':'snap'),controls:w(riding?'xrRover':flying?'xrJet':'xrWalk')};
  if(!extras.hab)return field;
  const hab=field.hab=housing23(extras,seconds);
  const nearItem=['rover','sample','cache','board'].includes(use)&&closeEnough21(s,use);
  const door=extras.nearDoor&&s.mode==='walk'&&s.grounded&&!nearItem;
  if(extras.action23||hab.occupied||door){
    field.primary=buttons.use.name=extras.action23||hab.t.housing;
    hab.intent=extras.action23?(extras.command23||''):'open';
    field.approach=false;
  }
  const target23=extras.target23;
  if(target23&&Number.isFinite(target23.x)&&Number.isFinite(target23.z)){
    hab.hasTarget=true;
    field.target=bearing21(s,target23,look);
    field.title=extras.targetName23||hab.t.housing;
  }
  if(hab.occupied){
    field.mode=hab.whereName;
    field.controls=hab.compact;
    field.title=extras.targetName23||hab.whereName;
    for(const id of ['jump','jet','rover','cache','sample','board','replay','science','solar','beacon','habitat']){
      buttons[id].disabled=true;
    }
  }
  hab.notice=w(lock)||extras.status23||extras.tip||(saveError?w('saveError'):'');
  field.status=hab.notice||hab.cycle||(hab.occupied?'':field.status);
  return field;
}
