// Display preferences belong to this tab and origin, never to the flight.
export const languages = Object.freeze({
  en:{name:'English',tag:'en',code:'EN',dir:'ltr',edition:'22',suffix:''},
  'zh-Hans':{name:'简体中文',tag:'zh-Hans',code:'简',dir:'ltr',edition:'22',suffix:'-zh-Hans'},
  es:{name:'Español',tag:'es',code:'ES',dir:'ltr',edition:'22',suffix:'-es'}
});
export const styles = Object.freeze(['aviation','native','bilingual']);
export const bookURL=(id)=>'https://github.com/bctji/runway-to-ring/releases/download/web-22/Runway-to-Ring-Quest-3-Master-Pilots-Handbook-22'+languages[id].suffix+'.pdf';
export function resolveLanguage(id){
  if(typeof id!=='string'||id.length>80)return null;
  try{
    const {language,script,region}=new Intl.Locale(id);
    if(language==='zh'){
      if(script)return script==='Hans'?'zh-Hans':null;
      return ['TW','HK','MO'].includes(region)?null:'zh-Hans';
    }
    return Object.hasOwn(languages,language)?language:null;
  }catch{return null;}
}
export function preferredLanguage(list=[]){
  for(const id of list){const lang=resolveLanguage(id);if(lang)return lang;}
  return 'en';
}
export function chooseLanguage(search,saved,list){
  const q=new URLSearchParams(search).getAll('lang');
  return (q.length===1&&resolveLanguage(q[0]))||resolveLanguage(saved)||preferredLanguage(list);
}
const key='runway-to-ring.ui.language.v1',labelKey='runway-to-ring.ui.cockpit.v1';
const tab=typeof window!=='undefined'&&!!window.document;
function read(k){try{return tab?window.localStorage.getItem(k):null;}catch{return null;}}
function write(k,v){try{if(tab){if(v===null)window.localStorage.removeItem(k);else window.localStorage.setItem(k,v);}}catch{}}
function list(){return tab?(window.navigator?.languages||[window.navigator?.language]):[];}
const query=tab?window.location?.search:'';
let active=chooseLanguage(query,read(key),list());
const choice=read(labelKey);
let cockpit=styles.includes(choice)?choice:'aviation',stamp=0;
const listeners=new Set();
export const locale=()=>active,style=()=>cockpit,revision=()=>stamp;
export function onChange(fn){listeners.add(fn);return ()=>listeners.delete(fn);}
function update(){
  stamp++;
  if(tab&&window.document?.documentElement){
    window.document.documentElement.lang=active;
    window.document.documentElement.dir=languages[active].dir;
  }
  for(const fn of [...listeners]){try{fn(active,cockpit,stamp);}catch(e){console.warn('Display preference',e);}}
}
function forgetOverride(){
  if(!tab)return;
  try{
    const u=new URL(window.location.href);
    if(!u.searchParams.has('lang'))return;
    // Preserve even bare flags such as ?vr and all non-language values verbatim.
    u.search=u.search.slice(1).split('&').filter(p=>!new URLSearchParams(p).has('lang')).join('&');
    window.history.replaceState(window.history.state,'',u.href);
  }catch{}
}
function apply(next){
  if(!next)return false;
  if(next!==active){active=next;update();}
  return true;
}
export function setLocale(id){
  const next=resolveLanguage(id);
  if(!next)return false;
  write(key,next);forgetOverride();return apply(next);
}
export function useBrowserLanguage(){
  write(key,null);forgetOverride();return apply(preferredLanguage(list()));
}
export function setStyle(name){
  if(!styles.includes(name))return false;
  write(labelKey,name);if(name!==cockpit){cockpit=name;update();}return true;
}
export function fontStack(face='Arial,sans-serif'){
  if(face.includes('Ring CJK'))return face;
  return /(?:^|,)\s*(sans-serif|serif|monospace|system-ui|ui-monospace)\s*$/.test(face)?
    face.replace(/(^|,)\s*(sans-serif|serif|monospace|system-ui|ui-monospace)\s*$/,'$1"Ring CJK",$2'):face+',"Ring CJK"';
}
export function preloadGlyphs(){
  if(!tab||!document.fonts?.load)return;
  document.fonts.load('16px "Ring CJK"','飞行员简体中文').then(()=>update()).catch(()=>{ /* use system fallback */ });
}
