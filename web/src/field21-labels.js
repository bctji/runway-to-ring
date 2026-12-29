import {locale} from './i18n/registry.js';
const labels={
 explore:['Leave the ship','出舱探索','Salir de la nave'],
 outside:['Surface EVA','月面舱外活动','Explorar a pie'],
 practice:['Moon walk','月面体验','Paseo lunar'],
 practiceNear:['Near side · Practice','近侧 · 练习','Cara visible · Práctica'],
 practiceFar:['Far side · Practice','背侧 · 练习','Cara oculta · Práctica'],
 locked:['No time remains','停留时间已用完','Sin tiempo disponible'],
 go:['Landed · Explore on foot or choose Liftoff.','已着陆 · 可出舱探索或选择起飞。','En superficie · Sal a explorar o elige Despegue.'],
 saved:['Site saved on this device','已在本机保存基地','Base guardada en el dispositivo'],
 failed:['Save unavailable · Export a backup','无法保存 · 请导出备份','Sin guardado · Exporta una copia'],
 incompatible:['Choose a valid backup of this site','请选择此处的有效备份','Elige una copia válida de este lugar'],
 restored:['Survey restored','已恢复勘测记录','Exploración restaurada'],
 training:['Use Moon walk to import a survey','请从月面体验导入勘测记录','Importa la copia desde Paseo lunar'],
 replay:['Your landing · Look above the ship','着陆回放 · 请抬头看飞船上空','Tu aterrizaje · Mira por encima de la nave'],
 demo:['Practice landing · Look above the ship','练习回放 · 请抬头看飞船上空','Práctica · Mira por encima de la nave'],
 unsaved:['Aboard · Site stored in this tab only','已登船 · 仅本页面保留基地','A bordo · Base solo en esta pestaña'],
 safe:['Expedition back aboard','已安全返回飞船','De nuevo a bordo'],
 recall:['Suit recovery · Back aboard','应急回收 · 已登船','Rescate del traje · A bordo']
};
export function word21(key){return labels[key][{'zh-Hans':1,es:2}[locale()]||0]}
