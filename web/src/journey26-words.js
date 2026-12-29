// Public signs and directional cues. Only the label changes with language.
import {locale} from './i18n/registry.js';
import {lineWords26} from './line26-words.js';
const dictionary={
  en:{ladder:'Boarding ladder',outside:'Outside',cabin:'Cabin',height:'Floor clearance',start:'Walk the Ring',exit:'Front door',porch:'Front path',street:'Brookhaven Court',west:'Follow the road',
    lift:'Lobby lift',hotel:'Hotel entrance',steps:'Walk to the car',walk:'Continue on foot',
    aboard:'Board Zero-One',inspect:'Walk under the wing',gear:'Gear locks',fuel:'Propellant',unknown:'No reading',
    trigger:'Right trigger',cross:'Check the crossing',wait:'Path blocked · Step back',hold:'Hold at the line',
    resume:'Resume the ride',paused:'Ride paused',open:'Exit',turn:'Turn around',front:'Foyer',main:'Front desk',
    house:'1999 Brookhaven',track:'Follow the studs',status:'Live inspection',train:'Walk to the station',trip:'Walk to the lift',
    out:'Leave the car',deck:'Pad 2',speed:'Ride speed',ride:'Ring Line'},
  'zh-Hans':{ladder:'登机梯',outside:'车外',cabin:'车内',height:'离地',start:'漫步环城',exit:'前门',porch:'门前小径',street:'布鲁克黑文街',west:'沿街前行',
    lift:'大堂电梯',hotel:'酒店入口',steps:'走进车厢',walk:'继续步行',aboard:'登上零一号',inspect:'走到机翼下方',
    gear:'起落架锁定',fuel:'推进剂',unknown:'暂无读数',trigger:'右扳机',cross:'观察路口',wait:'前路受阻，请后退',
    hold:'在停止线等候',resume:'继续乘车',paused:'行程暂停',open:'出口',turn:'请转身',front:'门厅',main:'接待台',
    house:'布鲁克黑文街 1999 号',track:'沿路灯前行',status:'实时检查',train:'步行前往车站',trip:'步行前往电梯',
    out:'走出车厢',deck:'2 号坪',speed:'行程速度',ride:'环线'},
  es:{ladder:'Escalerilla',outside:'Exterior',cabin:'Cabina',height:'Altura',start:'Recorre el Anillo',exit:'Puerta principal',porch:'Sendero de entrada',street:'Calle Brookhaven',west:'Sigue la calle',
    lift:'Ascensor del vestíbulo',hotel:'Entrada del hotel',steps:'Entra en el vagón',walk:'Sigue a pie',
    aboard:'Sube a la Cero Uno',inspect:'Pasa bajo el ala',gear:'Trenes bloqueados',fuel:'Propelente',unknown:'Sin lectura',
    trigger:'Gatillo derecho',cross:'Mira antes de cruzar',wait:'Paso bloqueado · Retrocede',hold:'Espera en la línea',
    resume:'Continuar el viaje',paused:'Viaje en pausa',open:'Salida',turn:'Date la vuelta',front:'Recibidor',main:'Recepción',
    house:'Brookhaven 1999',track:'Sigue las balizas',status:'Inspección en vivo',train:'Ve a la estación',trip:'Ve al ascensor',
    out:'Sal del vagón',deck:'Plataforma 2',speed:'Velocidad',ride:'Línea del Anillo'}
};
export const words26=(lang=locale())=>({...lineWords26(lang),...dictionary[lang]});
export function point26(label,bearing,range){
  const arrows=['↑','↗','→','↘','↓','↙','←','↖'];
  return arrows[(Math.round(bearing/45)+16)%8]+'  '+label+'  ·  '+Math.ceil(range)+' m'
}
