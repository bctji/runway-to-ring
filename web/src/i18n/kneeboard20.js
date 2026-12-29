// The in-headset field cards are bundled and never open a URL or advance the flight.
import { locale,bookURL } from './registry.js';
const copy=[
  ["Pilot’s handbook","飞行员手册","Manual del piloto"],
  ["Quick cards","速查卡","Fichas"],
  ["Previous","上一页","Anterior"],
  ["Next","下一页","Siguiente"],
  ["Back","返回","Volver"],
  ["Full PDF available after Exit VR · Web 30","退出 VR 后可下载完整手册 · Web 30","PDF completo al salir de VR · Web 30"]
];
export const local20=row=>row[locale()==='zh-Hans'?1:locale()==='es'?2:0];
export const caption20=i=>local20(copy[i]);
export const sheets20=[
  [
    ["Flight controls","飞行操纵","Mandos de vuelo"],
    ["Left grip","左握把键","Agarre izquierdo"],
    ["Slide forward for power. Release to hold.","前推加油门。松开保持。","Adelanta la mano para acelerar. Suelta para fijar."],
    ["Right grip","右握把键","Agarre derecho"],
    ["Tilt back to pull up. Tilt sideways to roll.","后倾拉起，侧倾滚转。","Inclina atrás para subir el morro o de lado para alabear."],
    ["Stick clicks","按下摇杆","Pulsar las palancas"],
    ["Left toggles brakes. Right sets idle.","左摇杆切换刹车，右摇杆收至慢车。","Izquierda para frenos. Derecha para ralentí."],
    ["X  /  Y","X  /  Y","X  /  Y"],
    ["X gear. Tap Y to recenter. Hold Y for Chase.","X 收放起落架。轻按 Y 重置视角，长按 Y 跟随。","X tren. Toca Y para centrar. Mantén Y para seguimiento."],
    ["Switches","开关","Interruptores"],
    ["Release the grip, touch a key and tap the trigger.","松开握把键，用指尖触碰开关，轻扣扳机键。","Suelta el agarre, toca el botón y pulsa el gatillo."]
  ],
  [
    ["Fly the guide · 17C to Pad 2","飞行指引 · 17C 至 2 号坪","Vuelo guiado · 17C a Pad 2"],
    ["Departure","起飞","Salida"],
    ["Wait for brake release. Match the blue power target.","等松刹车提示，再对准蓝色功率目标。","Espera el aviso de frenos. Sigue la potencia en azul."],
    ["Rotation","抬轮","Rotación"],
    ["No fine grip. Pull 25% on cue and hold to liftoff.","不用微调。按提示后拉 25%，保持到离地。","Sin ajuste fino. Al aviso tira un 25% hasta despegar."],
    ["A  /  2 · 3","A  /  2 · 3","A  /  2 · 3"],
    ["Arm each mode on cue. Release tilted to keep trim.","按提示预位。保持倾角松手，保留速度配平。","Arma cada modo al aviso. Suelta inclinado para fijar."],
    ["A  /  6","A  /  6","A  /  6"],
    ["Lower gear on X cue. Re-grip at deck hold.","按 X 提示放轮。进入甲板保持时重新握杆。","Baja el tren al aviso X. Vuelve a agarrar en Deck hold."],
    ["Guard","防撞保护","Guard"],
    ["FLY means Guard is flying. Wait for PILOT.","FLY 表示已接管，等 PILOT 出现再握杆。","FLY indica que pilota Guard. Espera a ver PILOT."]
  ],
  [
    ["On foot and in the EVA pack","步行与喷气背包","A pie y con la mochila"],
    ["On foot","步行","A pie"],
    ["Left stick walks. Right turns. A uses the lift.","左摇杆行走，右摇杆转向，A 乘电梯。","Camina con la izquierda. Gira con la derecha. A ascensor."],
    ["At the window","在窗前","En el mirador"],
    ["X opens your watch. Choose your arrival replay.","按 X 打开腕表，选择回看着陆。","X abre el reloj. Elige la repetición de tu llegada."],
    ["EVA · Default","舱外服 · 默认","Mochila · normal"],
    ["Left trigger to rise. Left grip to descend.","左扳机键上升，左握把键下降。","Gatillo izquierdo para subir. Agarre izquierdo para bajar."],
    ["Brake","制动","Freno"],
    ["Hold left stick click. Check fuel and suit air.","按住左摇杆制动。留意推进剂和供气。","Mantén pulsada la palanca izquierda. Vigila aire y carga."],
    ["Tether","系绳","Cable"],
    ["Right trigger fires. Squeeze again to reel. A releases.","右扳机键发射，再扣一次收绳，A 解开。","Gatillo derecho para lanzar y recoger. A suelta."]
  ],
  [
    ["Replay and lunar flight","回放与月球任务","Repetición y vuelo lunar"],
    ["Black box","黑匣子","Caja negra"],
    ["Select a clip. A plays or pauses. X changes view.","选择片段，A 播放或暂停，X 换视角。","Elige un clip. A reproduce o pausa. X cambia de vista."],
    ["Replay","回放","Repetición"],
    ["Move the left stick sideways to seek.","左右拨动左摇杆可调整播放进度。","Mueve la palanca izquierda de lado para buscar."],
    ["Pad 2","2 号坪","Pad 2"],
    ["Exit the guide. Check fuel in the Lunar panel.","先退出引导，再到月球面板检查燃料。","Sal de la guía. Revisa el combustible en el panel lunar."],
    ["In space","太空航段","En el espacio"],
    ["A advances to the next event. X changes view.","A 飞至下一节点，X 切换视角。","A avanza al evento siguiente. X cambia de vista."],
    ["Right stick","右摇杆","Palanca derecha"],
    ["Click to play or pause. B opens the lunar panel.","按下播放或暂停，B 打开月球面板。","Pulsa para iniciar o pausar. B abre el panel lunar."]
  ]
];
// On return to a browser display, present the matching handbook without redirecting
// a running session or relying on a browser accepting popup gestures from WebXR.
export function offerBook20(dialog){
  const a=document.createElement('a');
  a.setAttribute('data-i18n-skip','');a.id='exit-handbook20';
  a.href=bookURL(locale());a.target='_blank';a.rel='noopener noreferrer';
  a.textContent=caption20(0)+' · Web 30 PDF ↗';
  a.style.cssText='display:block;margin-top:18px;color:#89efdc;text-underline-offset:4px;font-family:var(--sans)';
  dialog.append(a);
}
