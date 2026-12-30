// Edition 08. The archive is read-only with respect to the simulation.
// Each report runs in a sandbox with no access to the parent or its storage.
import {w31} from './words31.js';
import {FlightStore08} from './flight-store08.js';
import {expand08,jsonLines08} from './flight-tape08.js';
import {recordedFilm08} from './recorded-view08.js';
import {reviewHTML} from './box-review08.js';
import {locale,t,onChange,setLocale} from './i18n/index.js';

const css=`
body.filming :is(#first,#rec-impact08){display:none!important}
#rec08 {width:min(1420px,96vw);height:min(980px,94dvh);padding:0;border:1px solid #3b5064;border-radius:14px;
  background:#09131e;color:#f0f6fc;font:15px/1.4 var(--sans);box-shadow:0 22px 70px #0009;overflow:hidden;
  max-width:none;max-height:none;color-scheme:dark}
#cinema #from-film31{background:#ffca7a;color:#09131e;font-weight:700}
 @media(max-width:615px){#cinema header:has(#from-film31) .film-name{display:none}}
 #rec08[open]{display:flex;flex-direction:column}
#rec08::backdrop{background:rgba(2,9,17,.78)}
#rec08 *{box-sizing:border-box}
#rec08 [hidden],#rec-impact08[hidden]{display:none!important}
#rec08 header{display:flex;flex-wrap:wrap;gap:12px;align-items:center;padding:13px 18px;border-bottom:1px solid #344455;background:#102131}
#rec08 header strong{display:block;white-space:nowrap;font-size:17px;font-weight:630}
#rec08 header .actions{display:flex;flex-wrap:wrap;gap:6px;min-width:0;flex-wrap:wrap;align-items:center}
#rec08 header .title{margin-right:auto;min-width:0;flex:1 1 160px}
#rec08 #rec-language{max-width:100%}
#rec08 .meta label{flex-wrap:wrap}
#rec08 .state{overflow-wrap:anywhere;max-width:25%}
#rec08 #rec-note{color:#bccee0;font-size:12px;overflow-wrap:anywhere}
#rec08 button,#rec08 select,#rec-impact08{cursor:pointer;min-height:37px;padding:7px 12px;border:1px solid #3e566c;border-radius:7px;background:#162a3b;color:#e0f1ff;font:600 13px/1.25 var(--sans)}
#rec08 button:hover,#rec08 button:focus-visible,#rec-impact08:hover{background:#274962;border-color:#91cbfe}
#rec08 button.main{color:#132436;background:#ffc270;border-color:transparent}
#rec08 button.main:hover{background:#ffdb98}
#rec08 button:disabled{opacity:.42;cursor:default}
#rec08 button.remove{color:#ffac98}
#rec08 h2{margin:0;font-size:clamp(23px,3vw,36px);letter-spacing:-.03em;line-height:1.13}
#rec08 .library{flex:1;min-height:0;overflow:auto;padding:clamp(14px,3vw,45px)}
#rec08 .inside{max-width:990px;margin:auto}
#rec08 .meta{display:flex;gap:12px;justify-content:space-between;align-items:flex-end;flex-wrap:wrap}
#rec08 .tag{font:600 12px var(--mono);letter-spacing:.12em;color:#82caff;text-transform:uppercase;padding-bottom:8px}
#rec08 p{color:#afc5d9;max-width:78ch;margin:9px 0 12px;font-size:14px}
#rec08 label{display:flex;align-items:center;gap:9px;color:#b6cddc;font-size:14px}
#rec08 .list{display:grid;gap:8px;margin:22px 0}
#rec08 .item{display:flex;align-items:center;gap:14px;padding:16px 18px;border-radius:9px;background:#122334;border:1px solid #243c52}
#rec08 .item strong{display:block;font-size:16px;font-weight:600}
#rec08 .item span{display:block;font-size:13px;color:#b8ccdd;margin-top:3px}
#rec08 .name{flex:1;min-width:0;overflow-wrap:anywhere}
#rec08 .state{font:600 12px var(--mono);color:#8bdfc1;min-width:79px;text-transform:uppercase;letter-spacing:.04em}
#rec08 .state[data-loss=true]{color:#ffae88}
#rec08 .empty{padding:30px;border:1px dashed #37506a;border-radius:9px;color:#bfd7ed}
#rec08 iframe{display:block;width:100%;border:0;min-height:0;flex:1;background:#08141f}
#rec-impact08{position:fixed;z-index:99;background:#fcb76a;color:#142130;bottom:24px;left:50%;transform:translateX(-50%);box-shadow:0 3px 24px #0007}
#rec-impact08:hover{color:white}
body:is(.first,.filming,.walking,.replaying,.impact,.clear) #rec-impact08{display:none}
#city-crash div{flex-wrap:wrap}
@media(max-width:860px){
 #rec08 header{flex-wrap:wrap;padding:8px;gap:7px}
 #rec08 header .actions{order:3;width:100%}
 #rec08 .item{flex-wrap:wrap;gap:9px;padding:13px}
 #rec08 .state{min-width:0}
 #rec08 .name{flex:1 0 65%}
 #rec08 button,#rec08 select{padding:6px 10px}
 #rec08 .inside{padding-bottom:12px}
}
@media(max-width:620px),(max-height:490px){
 #rec08{width:100vw;height:100dvh;border:0;border-radius:0}
 #rec08 .actions button{font-size:12px;min-height:32px}
 #rec08 .title{flex:1}
 #rec08 #rec-note{font-size:11px}
 #rec08 .library{padding:14px}
}
`;
const make=(tag,name,label)=>{
  const el=document.createElement(tag);el.className=name;if(label)el.textContent=label;
  if(tag==='button')el.type='button';return el;
};
const say=key=>t(key,'report');
const fmtTime=n=>{
 const m=Math.floor(n/60),s=String(Math.floor(n%60)).padStart(2,'0');
 return locale()==='zh-Hans'?m+' 分 '+s+' 秒':locale()==='es'?m+' min '+s+' s':m+'m '+s+'s';
};
function download(text,name,mime){
 const link=make('a','');link.href=URL.createObjectURL(new Blob([text],{type:mime+';charset=utf-8'}));
 link.download=name;document.body.append(link);link.click();link.remove();
 setTimeout(()=>URL.revokeObjectURL(link.href),30000);
}
export function mountBox08(ctx){
 const store=ctx.blackbox=new FlightStore08(ctx);
 const dialog=make('dialog','');dialog.id='rec08';dialog.setAttribute('data-i18n-skip','');
 dialog.innerHTML='<header><div class="title"><strong>Black box</strong><div id="rec-note" aria-live="polite"></div></div>'+
  '<div class="actions" hidden><button id="rec-back">Recordings</button><button id="rec-branch31" class="main"></button><button id="rec-film" hidden>3D replay</button><button id="rec-html" class="main">Save HTML</button><button id="rec-json">Save JSONL</button></div>'+
  '<select id="rec-language" aria-label="Language · 语言 · Idioma" title="Language · 语言 · Idioma"><option value="en" lang="en">English</option><option value="zh-Hans" lang="zh-Hans">简体中文</option><option value="es" lang="es">Español</option></select>'+
  '<button id="rec-history31" class="main"></button><button id="rec-close" autofocus>Close ×</button></header>'+
  '<div class="library"><div class="inside"><div class="tag">Flight data / 50 Hz</div><div class="meta"><h2>Recordings</h2>'+
  '<label>Keep the last <select id="rec-length"><option value="300">5 minutes</option><option value="30">30 seconds</option><option value="off">Recorder off</option></select></label></div>'+
  '<p>Impacts and full stops save automatically. Bookmark the current flight with Shift+M. Opening a recording pauses the flight.</p>'+
  '<p class="b31-retention"></p><div class="list"></div><p>Stored in this browser only. The newest three impacts, one stop and two bookmarks replace older recordings of the same type. Changing the window affects the current flight. Turning recording off clears the unsaved window.</p>'+
  '<p>3D replay covers the last 30 seconds in the game. Export a report to keep the measurements. HTML includes interactive playback. JSONL contains measurements and events. A session-only clip disappears when the page closes.</p></div></div>'+
  '<iframe sandbox="allow-scripts" title="Recorded flight data" hidden></iframe>';
 document.head.appendChild(make('style','',css));document.body.append(dialog);
 const find=s=>dialog.querySelector(s),home=find('.library'),archive=find('.list'),actions=find('.actions'),frame=find('iframe'),note=find('#rec-note');
 const mode=find('#rec-length');mode.value=store.mode;
 const language=find('#rec-language');
 language.onchange=()=>setLocale(language.value);
 // Keep the library controls, confirmation and selected item in place.
 // The isolated report has a separate reader-local language selector.
 const labels=[],listLabels=[];
 const texts=document.createTreeWalker(dialog,4);
 while(texts.nextNode()){
   const node=texts.currentNode,key=node.nodeValue;
   if(key.trim()&&!language.contains(node))labels.push(()=>{node.nodeValue=say(key);});
 }
 const bind=(el,caption)=>{
   const render=()=>{el.textContent=typeof caption==='function'?caption():say(caption);};
   listLabels.push(render);render();return el;
 };
 let noteText=()=>'';
 function message(value){
   noteText=typeof value==='function'?value:()=>say(value);
   note.textContent=noteText();
 }
 const replayLabel=()=>'Replay the final '+(film?.duration.toFixed(1)||'0')+' seconds in the game';
 function translate(){
   dialog.lang=locale();language.value=locale();
   dialog.setAttribute('aria-label',say('Black box'));
   frame.title=say('Recorded flight data');
   for(const render of labels)render();
   for(const render of listLabels)render();
   note.textContent=noteText();
   if(film)find('#rec-film').title=say(replayLabel());
 }
 const crash=make('button','','Black box');crash.id='city-box08';document.querySelector('#city-crash div')?.append(crash);
 const impact=make('button','','Review impact · Black box');impact.id='rec-impact08';impact.hidden=true;document.body.append(impact);
 const command=make('button','','BLACK BOX');command.id='btn-box08';command.dataset.cmd='black-box';command.dataset.key='⇧K';
 command.title='Review last flight · Shift+K';document.querySelector('#buttons [data-group=view]')?.append(command);
 const oldFocus=()=>{ctx.input.held.clear();ctx.input.commands.length=0;ctx.input.look.dragging=false;ctx.input.pads.letGo();};
 let generation=0,active=null,report='',deleting=null,film=null;
 let returnFromReplay=false,selected31=null,tick31=null;
 function translate31(){
   find('#rec-history31').textContent=w31('history');
   find('.b31-retention').textContent=w31('historyNote');
   find('#rec-branch31').textContent=w31('branch')
 }
 onChange(translate31);translate31();
 // Embedded review may report its cursor. It never requests a takeover,
 // reads the journal, or writes the aircraft. Exported HTML stays standalone.
 window.addEventListener('message',event=>{
   const n=event.data?.cursor31;
   if(event.source===frame.contentWindow&&active&&dialog.open&&
      event.data.clip===generation&&Number.isSafeInteger(n)&&n>=active.first&&n<=active.last)tick31=n
 });
 onChange(translate);translate();
 const clear=()=>{film=null;selected31=null;tick31=null;active=null;report='';noteText=()=>'';language.hidden=false;frame.removeAttribute('srcdoc');frame.hidden=actions.hidden=true;home.hidden=false;};
 function show(clip){
   if(!clip||!dialog.open)return;
   try{
     selected31=clip;tick31=null;
     active=expand08(clip);report=reviewHTML(active,locale());
     film=recordedFilm08(clip,ctx.core);
     find('#rec-film').hidden=!film;
     find('#rec-film').title=say(replayLabel());language.hidden=true;
     home.hidden=true;actions.hidden=frame.hidden=false;
     const cursor='<script>(()=>{const e=document.getElementById("scrub"),send=()=>parent.postMessage({clip:'+generation+',cursor31:Number(e.value)},"*");new MutationObserver(send).observe(e,{attributes:true,attributeFilter:["aria-valuetext"]});send()})()<'+'/script>';
     frame.srcdoc=report.replace('</body>',cursor+'</body>');
     message(()=>say(active.title)+' · '+say(active.cause)+' · '+fmtTime((active.last-active.first)/active.hz));
   }catch{clear();message('Unable to read this recording.');}
 }
 async function read(id){
   const ticket=++generation;message('Opening recording…');
   try{const c=await store.get(id);if(ticket===generation)show(c);}
   catch{if(ticket===generation)message('This recording is unavailable.');}
 }
 const action=(caption,fn,style='')=>{const b=bind(make('button',style),caption);b.onclick=fn;return b;};
 async function library(){
   const ticket=++generation;clear();deleting=null;archive.replaceChildren();listLabels.length=0;message('Reading local recordings…');
   await store.ready;await store.requests;
   if(ticket!==generation||!dialog.open)return;
   try{await store.refresh();}catch{}
   if(ticket!==generation||!dialog.open)return;
   const list=store.list(),tape=store.tape;
   message(()=>say(store.db?'Local archive':'Session only')+' · '+say(list.length+' saved'));
   const row=(cause,name,desc,handler)=>{
     const card=make('div','item'),flag=bind(make('div','state'),cause),title=make('div','name');
     flag.dataset.loss=String(cause==='Impact');title.append(bind(make('strong',''),name),bind(make('span',''),desc));
     card.append(flag,title,action('Review',handler,'main'));archive.append(card);return card;
   };
   if(tape.enabled&&tape.count&&!tape.sealed&&!ctx.front?.first){
      const card=row('Live',tape.label,()=>fmtTime((tape.count-1)/50)+(tape.fields.includes('sysTick')?' · '+say('Systems'):'')+' · '+say('Unsaved window'),()=>show(tape.snapshot()));
      if(ctx.box31)card.append(action(()=>w31('branch'),()=>branch31(ctx.box31.archive.current())));
      card.append(action('Bookmark',async()=>{store.bookmark();await library();}));
   }
   for(const h of list){
      const card=row(h.cause,h.title,()=>new Date(h.created).toLocaleString(locale())+' · '+fmtTime((h.last-h.first)/h.hz)+(h.systemsVersion?' · '+say('Systems'):'')+' · '+say(h.storage),()=>read(h.id));
      if(ctx.box31)card.append(action(()=>w31('branch'),()=>branch31(h)));
       const b=action(()=>say(deleting===h.id?'Confirm removal':'Remove'),async()=>{
        if(deleting!==h.id){deleting=h.id;for(const render of listLabels)render();return;}
        try{await store.forget(h.id);await library();}catch{message('Storage unavailable. Recording retained.');}
      },'remove');card.append(b);
   }
   if(!archive.children.length)archive.append(bind(make('div','empty'),'No recordings yet. Start a flight and use Shift+K to review it here.'));
 }
 const api={dialog,review31(id){
   if(ctx.xr.active||ctx.cinema.playing||dialog.open)return;
   oldFocus();dialog.showModal();ctx.state.last=performance.now();read(id)
 },open(incident=false){
   if(ctx.xr?.active||ctx.cinema?.playing||ctx.replay?.playing||ctx.atlas?.box?.open||dialog.open)return;
   oldFocus();dialog.showModal();ctx.state.last=performance.now();
   if(incident&&store.tape.sealed&&store.tape.count){++generation;show(store.tape.snapshot('Impact'));}
   else library();
 },observe(){
    const c=ctx.cityGuard;if(c?.hit)store.tape.impact(c.hit);
    const hidden=!store.tape.sealed||!!ctx.xr?.active||!!c?.hit;
    if(impact.hidden!==hidden)impact.hidden=hidden;
    crash.hidden=!store.tape.sealed;
 }};
 for(const b of [document.querySelector('#box-library08'),command,crash,impact]){
   if(b)b.addEventListener('click',e=>{e.stopPropagation();b.blur();api.open(b===crash||b===impact);});
 }
 mode.onchange=()=>{store.configure(mode.value);library();};
 // The browser queues the close event for a later animation frame.
 // Discard only input made while the dialog was open. A fresh press
 // after the pilot clicks Close belongs to the aircraft immediately.
 const dismiss=()=>{oldFocus();ctx.state.last=performance.now();dialog.close();};
 dialog.addEventListener('cancel',oldFocus);
 const branch31=(row=null,tick=null)=>{
   if(!ctx.box31||ctx.walk?.v?.on||ctx.pilotHost30?.running)return;
   dismiss();ctx.box31.open(row,tick)
 };
 find('#rec-history31').onclick=()=>branch31();
 find('#rec-branch31').onclick=()=>{
   const h=selected31;
   const live=h?.flight===store.tape.flight&&h.last===store.tape.last&&!store.list().some(x=>x.id===h.id);
   branch31(live?{...h,live:true}:h,tick31)
 };
 find('#rec-close').onclick=dismiss;
 find('#rec-back').onclick=library;
 function save(kind){
   if(!active)return;
   const name='Runway-to-Ring-20-'+active.cause+'-'+active.created.replace(/[^0-9T]/g,'').slice(0,15);
   if(kind==='html')download(report,name+'.html','text/html');
   else download(jsonLines08(active),name+'.jsonl','application/x-ndjson');
 }
 find('#rec-html').onclick=()=>save('html');find('#rec-json').onclick=()=>save('jsonl');
 find('#rec-film').onclick=()=>{
   if(!film||ctx.cinema.playing)return;
   returnFromReplay=true;dismiss();
   const from=make('button','','');from.textContent=w31('branch');from.type='button';from.id='from-film31';
   from.setAttribute('data-i18n-skip','');let at=null;
   from.onclick=()=>{
     const p=ctx.cinema.playing;
     if(!p||p.film!==film)return;
     p.paused=true;at=Math.round((p.film.first+p.at)*50);
     ctx.cinema.stop()
   };
   if(ctx.box31)document.querySelector('#cinema-exit')?.before(from);
   ctx.cinema.start(ctx,film,()=>{
     from.remove();
     returnFromReplay=false;oldFocus();ctx.state.last=performance.now();
     if(at!=null&&selected31){
       tick31=at;find('#rec-branch31').click();clear();return
     }
     if(!dialog.open)dialog.showModal();
   });
 };
 dialog.addEventListener('close',()=>{if(!dialog.open&&!returnFromReplay){++generation;clear()}});
 const trap=e=>{
   if(dialog.open){e.stopImmediatePropagation();if(e.type==='keydown'&&e.key==='Escape'){e.preventDefault();dismiss();}return;}
   if(ctx.pilot22?.active||ctx.moon21?.active||!e.shiftKey||e.altKey||e.metaKey||e.ctrlKey||!['KeyK','KeyM'].includes(e.code)||ctx.xr?.active||ctx.cinema?.playing||ctx.atlas?.box?.open||e.target?.matches?.('input,select,textarea'))return;
   e.preventDefault();e.stopImmediatePropagation();
   if(e.type==='keydown'&&!e.repeat){
     if(e.code==='KeyK')api.open();
     else if(!ctx.front?.first&&!ctx.walk?.v.on)ctx.say(store.bookmark());
   }
 };
 window.addEventListener('keydown',trap,true);window.addEventListener('keyup',trap,true);
 ctx.boxPanel31=api;return api;
}
