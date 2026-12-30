// A presentation-only layer. A language choice never goes through command(),
// modeTo(), reset(), an EVA request, the recorder or the flight time controls.
import {locale,style,setLocale,setStyle,useBrowserLanguage} from './i18n/index.js';
import {ink20} from './xr-text20.js';

import {sheets20,caption20,local20} from './i18n/kneeboard20.js';
const target=(id,x,y,w,h)=>Object.freeze({id,x,y,w,h});
const button=(x,y,w,h)=>target('language-open',x,y,w,h);
// All coordinates use the host texture, including the yawed EVA panel.
// Keep these out of the indexed cockpit / lunar / replay command tables.
export const entry20=Object.freeze({
  seat:button(635,14,270,86),lunar:button(1040,916,330,82),
  box31:button(693,26,269,84),walk:button(523,27,276,86),list:button(448,32,276,86),film:button(589,19,270,76)
});
const langs=[['en','English'],['zh-Hans','简体中文'],['es','Español']];
const styles=[['aviation','Aviation','Standard legends'],['native','Native labels','Original on focus'],
  ['bilingual','Bilingual','Translated help on focus']];
export const options20=Object.freeze([
  ...langs.map(([code],i)=>target('lang-'+code,90+432*i,184,396,160)),
  ...styles.map(([name],i)=>target('style-'+name,90+432*i,456,396,160)),
  target('browser',90,718,423,132),target('back',966,718,384,132),target('reference',531,718,417,132)
]);
export const pageButtons20=Object.freeze([
  target('previous',90,732,396,120),target('back',522,732,396,120),target('next',954,732,396,120)
]);
const inside=(p,b)=>p&&b&&p.x>=b.x&&p.x<b.x+b.w&&p.y>=b.y&&p.y<b.y+b.h;
export function languageHit20(p,page,opening){
  if(!p)return null;
  if(page)return (Number.isInteger(page)?pageButtons20:options20).find(b=>inside(p,b))?.id??null;
  return inside(p,entry20[opening])?'language-open':null;
}
export function replayEntry20(view){
  return view?.mode==='list'?'list':view?.mode==='film'&&view.controls!==false&&view.paused?'film':null;
}

// Called after tracking checks and before the underlying panel. The first
// release after a transition is consumed too. A second controller or held B
// cannot resume the plane, cut a tether or select a tile through this page.
export function readLanguage20(xr,L,R,left,right){
  if(xr.languageRelease){
    if(![xr.left,xr.right].some(h=>h?.trigger||h?.secondary))xr.languageRelease=false;
    return true;
  }
  const id=R.trigger?right:L.trigger?left:null;
  if(!xr.languagePage){
    if(id!=='language-open')return false;
    xr.languagePage=true;
    if(xr.review?.active){
      // Re-arm only on a centered sample from the transport after Back.
      xr.review.heldRay=null;
      xr.review.stickReady=false;
    }
    if(xr.foot)xr.foot.drag=null;
  }else if(Number.isInteger(xr.languagePage)){
    if(R.secondary||id==='back')xr.languagePage=true;
    else if(id==='next'||id==='previous'){
      const total=sheets20.length;
      xr.languagePage=(xr.languagePage-1+total+(id==='next'?1:-1))%total+1;
    }else return true;
  }else if(id==='reference'){
    xr.languagePage=1;
  }else if(R.secondary||id==='back'){
    xr.languagePage=false;
  }else if(id==='browser'){
    useBrowserLanguage();
  }else if(id?.startsWith('lang-')){
    setLocale(id.slice(5));
  }else if(id?.startsWith('style-')){
    setStyle(id.slice(6));
  }else return true;
  xr.languageRelease=true;
  return true;
}

const blue='#a3d9ff',mint='#7cebd8',gold='#ffd484',dark='#071825',white='#f4faff';
function box(g,b,bg,edge){
  g.beginPath();g.roundRect(b.x,b.y,b.w,b.h,15);
  g.fillStyle=bg;g.fill();
  if(edge){g.strokeStyle=edge;g.lineWidth=3;g.stroke();}
}
function label(g,s,x,y,px,width,color,plain=false,align='center'){
  g.font='700 '+px+'px Arial, sans-serif';
  g.fillStyle=color;g.textAlign=align;g.textBaseline='middle';
  ink20(g,s,x,y,width,plain?false:'xr');
}
const title='Language · 语言 · Idioma';
export function drawEntry20(g,opening,hot){
  const b=entry20[opening];
  if(!b)return;
  box(g,b,hot?gold:'#11384a',hot?gold:mint);
  label(g,title,b.x+b.w/2,b.y+b.h/2,24,b.w-22,hot?dark:mint,true);
}
export function drawLanguage20(g,hot,height=1024,page=true){
  g.clearRect(0,0,1440,height);
  box(g,{x:2,y:2,w:1436,h:height-4},'#0a1d2e','#608298');
  if(Number.isInteger(page)){
    const guide=sheets20[page-1];
    label(g,local20(guide[0]),90,101,51,1080,white,true,'left');
    label(g,page+' / '+sheets20.length,1260,101,38,200,gold,true);
    for(let i=0;i<5;i++){
      const y=147+110*i;
      box(g,{x:90,y,w:1260,h:96},i%2?'#0d2435':'#142f44');
      label(g,local20(guide[2*i+1]),115,y+48,32,298,mint,true,'left');
      label(g,local20(guide[2*i+2]),440,y+48,34,878,white,true,'left');
    }
    pageButtons20.forEach((b,i)=>{
      const over=hot.includes(b.id);
      box(g,b,over?gold:'#13344a',over?gold:'#598097');
      label(g,[caption20(2),'B  ·  '+caption20(4),caption20(3)][i],b.x+b.w/2,b.y+60,35,b.w-42,over?dark:white,true);
    });
    label(g,caption20(5),720,908,27,1260,blue,true);
    return;
  }
  label(g,title,90,93,46,990,white,true,'left');
  label(g,'B  ·  Back',1208,93,29,278,blue);
  const button=(b,main,sub,selected,plain)=>{
    const hovered=hot.includes(b.id);
    const color=hovered||selected?dark:white;
    box(g,b,hovered?gold:selected?mint:'#13344a',hovered?gold:selected?mint:'#598097');
    const x=b.x+b.w/2,y=b.y+b.h/2;
    if(plain)label(g,(selected?'✓  ':'')+main,x,y,40,b.w-46,color,true);
    else if(selected)label(g,'✓',b.x+35,y-22,31,39,color,true);
    if(!plain){
      label(g,main,x+(selected?16:0),y-(sub?22:0),sub?35:38,b.w-(selected?87:42),color);
      if(sub)label(g,sub,x,y+33,26,b.w-28,hovered||selected?dark:blue);
    }
  };
  langs.forEach(([code,name],i)=>button(options20[i],name,'',locale()===code,true));
  label(g,'Cockpit labels',90,404,32,1210,mint,false,'left');
  styles.forEach(([id,name,sub],i)=>button(options20[3+i],name,sub,style()===id,false));
  button(options20[6],'Use browser language');
  button(options20[7],'Back');
  button(options20[8],caption20(1),'',false,true);
  label(g,'Release the trigger before the next selection.',720,908,26,1230,blue);
}
