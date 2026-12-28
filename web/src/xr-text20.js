// Translate at the last possible point. The flight, recorder and command hooks
// keep their original values. No lookup or font measurement per stereo eye.
import {t,fontStack} from './i18n/index.js';

// Size before drawing. Never crop the last word, unit or controller prompt.
// Some CPU-only test canvases deliberately supply no measureText.
export function ink20(g,value,x,y,width,context='xr'){
  const raw=String(value??'');
  const text=context===false?raw:t(raw,context);
  const saved=g.font;
  const match=/^(.*?)([\d.]+)px\s+(.+)$/.exec(saved);
  if(match){
    const [,weight,px,face]=match;
    const font=fontStack(face);
    let size=Number(px);
    g.font=weight+size+'px '+font;
    if(width>0&&typeof g.measureText==='function'){
      const span=g.measureText(text)?.width;
      if(span>width){
        size=Math.max(1,Math.floor(size*(width-1)/span));
        g.font=weight+size+'px '+font;
      }
    }
  }
  g.fillText(text,x,y,width);
  g.font=saved;
}
