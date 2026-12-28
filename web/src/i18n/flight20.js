import { flightRows, terms } from './messages20.js';
export const flight20=flightRows;
export const terms20=terms;
// Parameter slots are substituted at the display boundary. They never become commands.
const table=[];
const quoted=s=>s.replace(/[.*+?^$\u007b\u007d()|[\]\\]/g,'\\$&');
for(const row of flight20){
  if(!row[0].includes('§'))continue;
  const p=row[0].split('§');
  const re=new RegExp('^'+p.map(quoted).join('([+−–~\\-]?\\d+(?:[.,:]\\d+)*(?:%|°|×)?)')+'$','i');
  table.push([re,row]);
}
export function flightDynamic(s,lang,ctx){
  if(!/[0-9]/.test(s))return null;
  for(const [re,row] of table){
    const m=s.match(re);if(!m)continue;
    let i=1;return row[lang==='es'?2:1].replaceAll('§',()=>m[i++]);
  }
  return null;
}
