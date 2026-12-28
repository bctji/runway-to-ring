import { surfaceOptions20 } from './extra20.js';
// Observe display nodes only. No HTML round-trip, replacing elements, changing commands,
// translating key codes or intercepting DOM/Canvas prototypes. Source values survive a switch.
import {locale,style,setLocale,setStyle,onChange,useBrowserLanguage,preloadGlyphs,languages,styles,bookURL,t} from './index.js';
const originals=new WeakMap(), attributes=new WeakMap();
const ignore='style,script,noscript,code,input,svg,[data-i18n-skip],#first h1,[contenteditable="true"]';
const keys=['title','aria-label','aria-description','alt','placeholder','data-name','data-more','label'];
export function sourceText(el){
  if(!el?.childNodes)return el?.textContent;
  const n=el.firstChild, value=originals.get(n);
  return n&&n===el.lastChild&&value&&value.display===n.data?value.raw:el.textContent;
}
function context(el){
  if(el.closest('#walk-touch,#walk11,#eva16,#transit,#arrival-panel,#traffic-board15,body.walking #top,body.walking #readouts'))return 'walk';
  return el.closest('#first,#help,#scenes,#sticks,#buttons,#score,.game-log,#challenges')?'desktop':'flight';
}
function translateNode(node){
  if(!node?.parentElement||!node.data||!node.data.trim())return;
  const el=node.parentElement;
  if(el.closest(ignore))return;
  let prev=originals.get(node);
  const raw=prev?.display===node.data?prev.raw:node.data;
  const keycap=el.closest('kbd')&&/^(?:[a-z0-9]|[+←↑↓→ ]+|Enter|Space|Esc|Backspace|Home|End|Tab|Ctrl|Alt|Start|Back|Shift|THR|F\d+|Shift\S+)$/i.test(raw.trim());
  const action=el.matches('button[data-e="handle"]')&&locale()!=='en'&&/^Gear (down|up)$/.test(raw);
  const display=keycap?raw:action?t(raw,'xr'):t(raw,context(el));
  if(display!==node.data){
    originals.set(node,{raw,display});
    node.data=display;
  }else if(prev&&prev.display!==node.data)originals.delete(node);
}
function translateAttr(el,key){
  if(key==='data-name'&&!el.matches('.group'))return;
  const current=el.getAttribute(key);
  const bag=attributes.get(el);
  if(!current){bag?.delete(key);return;}
  if(el.closest(ignore))return;
  const old=bag?.get(key);
  const raw=old?.display===current?old.raw:current;
  const display=t(raw,context(el));
  if(display!==current){
    const next=bag||new Map();next.set(key,{raw,display});attributes.set(el,next);
    el.setAttribute(key,display);
  }else if(old&&old.display!==current)bag.delete(key);
}
function subtree(root){
  if(root.nodeType===3){translateNode(root);return;}
  if(root.nodeType!==1||root.matches(ignore))return;
  for(const k of keys)if(root.hasAttribute(k))translateAttr(root,k);
  for(let child=root.firstChild;child;child=child.nextSibling)subtree(child);
}
const globe='<svg aria-hidden="true" viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="12" cy="12" r="9.5"/><ellipse cx="12" cy="12" rx="4.4" ry="9.5"/><path d="M2 12h20M4 6.5q8 3 16 0M4 17.5q8-3 16 0"/></svg>';
const copy={
  en:['Language','Cockpit labels in VR','Aviation','Native','Bilingual','Standard abbreviations. Guidance follows your language.','Translated labels. Point to see the original name.','Standard labels with a translation on focus.','Use browser language','Pilot’s handbook','English','Done','Language and handbook','Web 20 · Set your language with either controller in VR.','Live flight continues while this panel is open.','Cockpit reference','Guide'],
  'zh-Hans':['语言','VR 座舱标识','航空缩写','本地语言','双语','保留航空缩写，飞行指引使用所选语言。','显示译名。指向开关查看原文。','保留原文，指向开关显示译名。','跟随浏览器语言','飞行员手册','简体中文','完成','语言与手册','Web 20 · 在 VR 中可用任一手柄切换语言。','打开此面板不会暂停当前飞行。','座舱速查','指引'],
  es:['Idioma','Rótulos de cabina en VR','Aviación','Traducidos','Bilingües','Siglas estándar e instrucciones en tu idioma.','Rótulos traducidos. Apunta para ver el original.','Siglas estándar con traducción al apuntar.','Usar el idioma del navegador','Manual del piloto','Español','Listo','Idioma y manual','Web 20 · En VR, cambia el idioma con cualquiera de los mandos.','El vuelo en curso continúa mientras el panel está abierto.','Referencia de cabina','Guía']
};
const label='Language · 语言 · Idioma';
export function install20(){
  const doc=document;
  if(!doc.body||!doc.querySelector('#first .tools'))return;
  const sheet=doc.createElement('dialog');
  sheet.id='languages20';sheet.setAttribute('data-i18n-skip','');sheet.setAttribute('aria-labelledby','l20heading');
  sheet.innerHTML='<header><small>RUNWAY TO RING &nbsp; / &nbsp; 20</small><button type="button" class="close-lang" data-close>×</button></header>'+
    '<h2 id="l20heading"></h2><div class="l20grid" id="l20langs" role="group">'+Object.entries(languages).map(([id,v])=>'<button type="button" data-locale="'+id+'" lang="'+id+'">'+v.name+'</button>').join('')+'</div>'+
    '<button type="button" class="l20auto" data-browser></button>'+
    '<h3 id="l20label"></h3><div class="l20grid" role="group" aria-labelledby="l20label">'+styles.map(id=>'<button type="button" data-style="'+id+'"></button>').join('')+'</div>'+
    '<p id="l20description"></p><div class="l20book"><a id="handbook20" target="_blank" rel="noopener noreferrer"></a><span></span></div>'+
    '<footer><p></p><button type="button" class="l20done" data-close></button></footer>';
  doc.body.append(sheet);
  const triggers=[];
  for(const [host,id] of [['#first .tools','language20'],['#controls-strip','language20-flight']]){
    const el=doc.querySelector(host);if(!el)continue;
    const b=doc.createElement('button');b.id=id;b.type='button';b.className='lang20';
    b.setAttribute('data-i18n-skip','');b.setAttribute('aria-haspopup','dialog');b.setAttribute('aria-controls',sheet.id);
    b.innerHTML=globe+'<span></span>';b.title=label;
    el.prepend(b);triggers.push(b);
    b.addEventListener('click',event=>{event.stopPropagation();if(event.detail)b.blur();show();});
  }
  const select=s=>sheet.querySelector(s);
  function refresh(){
    const id=locale(),words=copy[id];
    doc.documentElement.lang=id;doc.documentElement.dir=languages[id].dir;
    sheet.lang=id;
    for(const trigger of triggers){
      trigger.querySelector('span').textContent=trigger.id==='language20'?languages[id].name:languages[id].code;
      trigger.setAttribute('aria-label',label+' · '+words[12]);
    }
    select('#l20heading').textContent=words[0];
    select('#l20langs').setAttribute('aria-label',words[0]);
    select('#l20label').textContent=words[1];
    select('[data-browser]').textContent=words[8];
    for(const b of sheet.querySelectorAll('[data-locale]'))b.setAttribute('aria-pressed',String(b.dataset.locale===id));
    for(const b of sheet.querySelectorAll('[data-style]')){
      b.setAttribute('aria-pressed',String(b.dataset.style===style()));b.textContent=words[2+styles.indexOf(b.dataset.style)];
    }
    select('#l20description').textContent=words[5+styles.indexOf(style())];
    select('#handbook20').textContent=words[9]+' ↗';
    select('#handbook20').href=bookURL(id);
    select('.l20book span').textContent=words[10]+'   /   WEB 19 · PDF';
    select('.l20done').textContent=words[11];
    select('.close-lang').setAttribute('aria-label',words[11]);
    select('footer p').textContent=words[doc.body.classList.contains('first')?13:14];
  }
  function show(){
    refresh();
    if(!sheet.open)sheet.showModal();
    select('[data-locale][aria-pressed=true]').focus({preventScroll:true});
  }
  // Capture only keys whose initial press belongs to this UI. If a flight key was
  // already down when the pilot opened settings, the release must still reach it.
  const heldByUI=new Set();
  window.addEventListener('blur',()=>heldByUI.clear());
  window.addEventListener('keyup',e=>{
    if(heldByUI.delete(e.code))e.stopImmediatePropagation();
  },true);
  window.addEventListener('keydown',e=>{
    if(e.repeat&&heldByUI.has(e.code)){
      e.stopImmediatePropagation();e.preventDefault();return;
    }
    const openKey=e.altKey&&e.code==='KeyL'&&!e.ctrlKey&&!e.metaKey&&!e.repeat&&!window.orbitSketch?.ctx?.xr?.active;
    const opener=e.target?.closest?.('[aria-controls="languages20"]');
    if(sheet.open||openKey||(opener&&(e.key===' '||e.key==='Enter'))){
      e.stopImmediatePropagation();
      if(!e.repeat)heldByUI.add(e.code);
      if(sheet.open){
        if(e.key==='Escape'){e.preventDefault();sheet.close();}
      }else if(openKey){e.preventDefault();show();}
    }
  },true);
  sheet.addEventListener('click',e=>{
    const target=e.target.closest('button');
    if(!target)return;
    e.stopPropagation();
    const d=target.dataset;
    if(d.locale)setLocale(d.locale);
    else if(d.style)setStyle(d.style);
    else if('browser'in d)useBrowserLanguage();
    else if('close'in d)sheet.close();
  });
  surfaceOptions20({show,globe});
  const live=new MutationObserver(events=>{
    if(locale()==='en')return;
    for(const event of events){
      if(event.type==='attributes')translateAttr(event.target,event.attributeName);
      else if(event.type==='characterData')translateNode(event.target);
      else for(const added of event.addedNodes)if(added.isConnected)subtree(added);
    }
  });
  const watch=()=>{if(locale()!=='en')live.observe(doc.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:keys});};
  const redraw=()=>{
    live.disconnect();refresh();
    subtree(doc.body);watch();
  };
  // Re-scan on a language change, never on each frame. The initial English flight has no observer.
  onChange(redraw);
  refresh();
  if(locale()!=='en'){subtree(doc.body);watch();}
  preloadGlyphs();
}
