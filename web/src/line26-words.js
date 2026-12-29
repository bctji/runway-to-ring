// Passenger information. Names match the district names on the original line.
import {locale} from './i18n/registry.js';
const dictionary={
  en:{
    homestead:'Homestead',gateway:'Gateway',riviera:'Riviera',line:'Ring Line',
    close:'Doors closing',rise:'Ascending',join:'Joining the line',rail:'En route',
    exit:'Leaving the line',lower:'Descending',open:'Doors opening',
    hold:'Waiting for clearance',blocked:'Keep clear of the doors',
    ready:'Walk into the cabin',inside:'Choose a destination',rest:'Stay inside until the doors open',
    invalid:'Choose another station',occupied:'Finish the current activity first',
    arrived:'Walk out through the open doors',empty:'Out of service',to:'To',minutes:'min'
  },
  'zh-Hans':{
    homestead:'家园区',gateway:'门户站',riviera:'湖滨区',line:'环线',
    close:'正在关门',rise:'正在上升',join:'驶入环线',rail:'行驶中',
    exit:'驶离环线',lower:'正在下降',open:'正在开门',
    hold:'等待通行许可',blocked:'请远离车门',
    ready:'请步入车厢',inside:'请选择目的地',rest:'开门前请留在车厢内',
    invalid:'请选择其他车站',occupied:'请先结束当前活动',
    arrived:'请从开启的车门下车',empty:'暂停服务',to:'开往',minutes:'分'
  },
  es:{
    homestead:'Homestead',gateway:'Gateway',riviera:'Riviera',line:'Línea del Anillo',
    close:'Cerrando puertas',rise:'Subiendo',join:'Enlace con la línea',rail:'En ruta',
    exit:'Salida de la línea',lower:'Bajando',open:'Abriendo puertas',
    hold:'A la espera de autorización',blocked:'Aléjate de las puertas',
    ready:'Entra en la cabina',inside:'Elige un destino',rest:'Espera dentro hasta que se abran las puertas',
    invalid:'Elige otra estación',occupied:'Termina primero la actividad actual',
    arrived:'Sal por las puertas abiertas',empty:'Fuera de servicio',to:'Destino',minutes:'min'
  }
};
export const lineWords26=(lang=locale())=>dictionary[lang]??dictionary.en;
export function clock26(seconds){
  const n=Math.max(0,Math.ceil(seconds));
  return Math.floor(n/60)+':'+String(n%60).padStart(2,'0');
}
