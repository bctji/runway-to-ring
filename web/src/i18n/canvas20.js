import {t,fontStack,locale,onChange} from './index.js';
const fonts=new Map(),widths=new Map();
onChange(()=>{fonts.clear();widths.clear();});
// Translate on the canvas, leaving instrument model values and device-independent tests untouched.
export function words20(g,method,raw,...args){
  if(locale()==='en'||typeof raw!=='string'||!/[a-z]/i.test(raw))return g[method](raw,...args);
  const value=t(raw,'flight');
  if(value===raw)return g[method](raw,...args);
  const save=g.font;
  let face=fonts.get(save);
  if(!face){
    const m=/^(.*?\d+(?:\.\d+)?px\s+)(.*)$/.exec(save);
    if(!m)return g[method](value,...args);
    face=m[1]+fontStack(m[2]);
    if(fonts.size>=100)fonts.clear();fonts.set(save,face);
  }
  g.font=face;
  if(method!=='measureText'&&args[2]>0&&typeof g.measureText==='function'){
    const key=face+'\0'+value;
    let wide=widths.get(key);
    if(wide===undefined){
      wide=g.measureText(value)?.width;
      if(widths.size>=1024)widths.clear();
      widths.set(key,wide);
    }
    if(wide>args[2])g.font=face.replace(/(\d+(?:\.\d+)?)px/,(_,s)=>Math.max(1,Math.floor(+s*(args[2]-1)/wide))+'px');
  }
  const result=g[method](value,...args);g.font=save;return result;
}
