// Edition 08. The archive is read-only with respect to the simulation.
// Each report runs in a sandbox with no access to the parent or its storage.
import {FlightStore08} from './flight-store08.js';
import {expand08,jsonLines08} from './flight-tape08.js';
import {recordedFilm08} from './recorded-view08.js';
import {reviewHTML} from './box-review08.js';

const css=`
body.filming :is(#first,#rec-impact08){display:none!important}
#rec08 {width:min(1420px,96vw);height:min(980px,94dvh);padding:0;border:1px solid #3b5064;border-radius:14px;
  background:#09131e;color:#f0f6fc;font:15px/1.4 var(--sans);box-shadow:0 22px 70px #0009;overflow:hidden;
  max-width:none;max-height:none;color-scheme:dark}
#rec08[open]{display:flex;flex-direction:column}
#rec08::backdrop{background:rgba(2,9,17,.78)}
#rec08 *{box-sizing:border-box}
#rec08 [hidden],#rec-impact08[hidden]{display:none!important}
#rec08 header{display:flex;gap:12px;align-items:center;padding:13px 18px;border-bottom:1px solid #344455;background:#102131}
#rec08 header strong{display:block;white-space:nowrap;font-size:17px;font-weight:630}
#rec08 header .actions{display:flex;gap:6px;min-width:0;flex-wrap:wrap;align-items:center}
#rec08 header .title{margin-right:auto;min-width:0}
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
const fmtTime=n=>Math.floor(n/60)+'m '+String(Math.floor(n%60)).padStart(2,'0')+'s';
function download(text,name,mime){
 const link=make('a','');link.href=URL.createObjectURL(new Blob([text],{type:mime+';charset=utf-8'}));
 link.download=name;document.body.append(link);link.click();link.remove();
 setTimeout(()=>URL.revokeObjectURL(link.href),30000);
}
export function mountBox08(ctx){
 const store=ctx.blackbox=new FlightStore08(ctx);
 const dialog=make('dialog','');dialog.id='rec08';dialog.setAttribute('aria-label','Black box');
 dialog.innerHTML='<header><div class="title"><strong>Black box</strong><div id="rec-note" aria-live="polite"></div></div>'+
  '<div class="actions" hidden><button id="rec-back">Recordings</button><button id="rec-film" hidden>3D replay</button><button id="rec-html" class="main">Save HTML</button><button id="rec-json">Save JSONL</button></div>'+
  '<button id="rec-close" autofocus>Close ×</button></header>'+
  '<div class="library"><div class="inside"><div class="tag">Flight data &nbsp; / &nbsp; 50 Hz</div><div class="meta"><h2>Recordings</h2>'+
  '<label>Keep the last <select id="rec-length"><option value="300">5 minutes</option><option value="30">30 seconds</option><option value="off">Recorder off</option></select></label></div>'+
  '<p>Impacts and full stops save automatically. Bookmark the current flight with Shift+M. Opening a recording pauses the flight.</p>'+
  '<div class="list"></div><p>Stored in this browser only. The newest three impacts, one stop and two bookmarks replace older recordings of the same type. Changing the window affects the current flight. Turning recording off clears the unsaved window.</p>'+
  '<p>3D replay covers the last 30 seconds in the game. Export a report to keep the measurements. HTML includes interactive playback. JSONL contains measurements and events. A session-only clip disappears when the page closes.</p></div></div>'+
  '<iframe sandbox="allow-scripts" title="Recorded flight data" hidden></iframe>';
 document.head.appendChild(make('style','',css));document.body.append(dialog);
 const find=s=>dialog.querySelector(s),home=find('.library'),archive=find('.list'),actions=find('.actions'),frame=find('iframe'),note=find('#rec-note');
 const mode=find('#rec-length');mode.value=store.mode;
 const crash=make('button','','Black box');crash.id='city-box08';document.querySelector('#city-crash div')?.append(crash);
 const impact=make('button','','Review impact · Black box');impact.id='rec-impact08';impact.hidden=true;document.body.append(impact);
 const command=make('button','','BLACK BOX');command.id='btn-box08';command.dataset.cmd='black-box';command.dataset.key='⇧K';
 command.title='Review last flight · Shift+K';document.querySelector('#buttons [data-group=view]')?.append(command);
 const oldFocus=()=>{ctx.input.held.clear();ctx.input.commands.length=0;ctx.input.look.dragging=false;ctx.input.pads.letGo();};
 let generation=0,active=null,report='',deleting=null,film=null;
 let returnFromReplay=false;
 const clear=()=>{film=null;active=null;report='';frame.removeAttribute('srcdoc');frame.hidden=actions.hidden=true;home.hidden=false;};
 function show(clip){
   if(!clip||!dialog.open)return;
   try{
     active=expand08(clip);report=reviewHTML(active);
     film=recordedFilm08(clip,ctx.core);
     find('#rec-film').hidden=!film;
     find('#rec-film').title='Replay the final '+(film?.duration.toFixed(1)||'0')+' seconds in the game';
     home.hidden=true;actions.hidden=frame.hidden=false;frame.srcdoc=report;
     note.textContent=active.title+' · '+active.cause+' · '+fmtTime((active.last-active.first)/active.hz);
   }catch{note.textContent='Unable to read this recording.';clear();}
 }
 async function read(id){
   const ticket=++generation;note.textContent='Opening recording…';
   try{const c=await store.get(id);if(ticket===generation)show(c);}
   catch{if(ticket===generation)note.textContent='This recording is unavailable.';}
 }
 const action=(caption,fn,style='')=>{const b=make('button',style,caption);b.onclick=fn;return b;};
 async function library(){
   const ticket=++generation;clear();deleting=null;archive.replaceChildren();note.textContent='Reading local recordings…';
   await store.ready;await store.requests;
   if(ticket!==generation||!dialog.open)return;
   try{await store.refresh();}catch{}
   if(ticket!==generation||!dialog.open)return;
   const list=store.list(),tape=store.tape;
   note.textContent=(store.db?'Local archive':'Session only')+' · '+list.length+' saved';
   const row=(cause,name,desc,handler)=>{
     const card=make('div','item'),flag=make('div','state',cause),title=make('div','name');
     flag.dataset.loss=String(cause==='Impact');title.append(make('strong','',name),make('span','',desc));
     card.append(flag,title,action('Review',handler,'main'));archive.append(card);return card;
   };
   if(tape.enabled&&tape.count&&!tape.sealed&&!ctx.front?.first){
      const card=row('Live',tape.label,fmtTime((tape.count-1)/50)+(tape.fields.includes('sysTick')?' · Systems':'')+' · Unsaved window',()=>show(tape.snapshot()));
      card.append(action('Bookmark',async()=>{store.bookmark();await library();}));
   }
   for(const h of list){
      const card=row(h.cause,h.title,new Date(h.created).toLocaleString()+' · '+fmtTime((h.last-h.first)/h.hz)+(h.systemsVersion?' · Systems':'')+' · '+h.storage,()=>read(h.id));
      const b=action('Remove',async()=>{
        if(deleting!==h.id){deleting=h.id;for(const el of archive.querySelectorAll('.remove'))el.textContent='Remove';b.textContent='Confirm removal';return;}
        try{await store.forget(h.id);await library();}catch{note.textContent='Storage unavailable. Recording retained.';}
      },'remove');card.append(b);
   }
   if(!archive.children.length)archive.append(make('div','empty','No recordings yet. Start a flight and use Shift+K to review it here.'));
 }
 const api={dialog,open(incident=false){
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
 find('#rec-close').onclick=dismiss;
 find('#rec-back').onclick=library;
 function save(kind){
   if(!active)return;
   const name='Runway-to-Ring-12-'+active.cause+'-'+active.created.replace(/[^0-9T]/g,'').slice(0,15);
   if(kind==='html')download(report,name+'.html','text/html');
   else download(jsonLines08(active),name+'.jsonl','application/x-ndjson');
 }
 find('#rec-html').onclick=()=>save('html');find('#rec-json').onclick=()=>save('jsonl');
 find('#rec-film').onclick=()=>{
   if(!film||ctx.cinema.playing)return;
   returnFromReplay=true;dismiss();
   ctx.cinema.start(ctx,film,()=>{
     returnFromReplay=false;oldFocus();ctx.state.last=performance.now();
     if(!dialog.open)dialog.showModal();
   });
 };
 dialog.addEventListener('close',()=>{if(!dialog.open){++generation;if(!returnFromReplay)clear();}});
 const trap=e=>{
   if(dialog.open){e.stopImmediatePropagation();if(e.type==='keydown'&&e.key==='Escape'){e.preventDefault();dismiss();}return;}
   if(!e.shiftKey||e.altKey||e.metaKey||e.ctrlKey||!['KeyK','KeyM'].includes(e.code)||ctx.xr?.active||ctx.cinema?.playing||ctx.atlas?.box?.open||e.target?.matches?.('input,select,textarea'))return;
   e.preventDefault();e.stopImmediatePropagation();
   if(e.type==='keydown'&&!e.repeat){
     if(e.code==='KeyK')api.open();
     else if(!ctx.front?.first&&!ctx.walk?.v.on)ctx.say(store.bookmark());
   }
 };
 window.addEventListener('keydown',trap,true);window.addEventListener('keyup',trap,true);
 return api;
}
