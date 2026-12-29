import {words28 as w,shortTime28 as time} from './words28.js';
import {w24} from './district24-words.js';
import {rooms28,LIMIT28} from './shelf28.js';
import {fit28} from './camera28.js';

const pictureState=a=>a.card?.id===a.row('photo')?.id?a.card?.image:null;
export function albumMenu28(h,f){
 const a=h.album;if(!a||!h.active||a.blocked)return f;
 const hd=!!f.hd,b=f.buttons,vr=!!h.ctx.xr?.active;
 const item=(op,info='',disabled=false,chosen=false,title=w(op))=>({id:'a28-'+op,title,info,disabled,chosen});
 const live=h.ctx.ferry27?.active;
 const alert=a.message();
 if(!h.paused){
   if(alert&&hd)f.note=alert;
   if(a.showing){
     f.info=alert;if(hd)f.note=alert;
     f.help=hd?w('wrist'):w('bookHint')+'   ·   L '+w(a.lens?'free':'follow');
     f.trip=null
   }
   return f
 }
 if(!a.on){
   if(b.length<17&&['observerTab','settingsTab','homeTab','dispatch27'].includes(h.tab)){
     b.push(item('open',vr?w('wrist'):w('bookHint'),false,true,w('album')))
   }
   if(b.length<17&&h.tab==='dispatch27'&&!a.gated&&a.sourceRow)
     b.push(item('archive',w('keepHint')));
   return f
 }
 f.district=w('album');f.trip=null;f.album=true;
 const page=a.page,kind=page==='film'?'film':'photo',r=a.row(kind);
 const count=k=>a.book.rows.filter(q=>q.kind===k).length+' / '+LIMIT28[k];
 const index=kind==='film'?a.films:a.photos;
 const units=a.book.rows.reduce((sum,t)=>sum+t.bytes,0)/1048576;
 const ready=a.busy||a.opening;
 b.splice(1,b.length,item('photo',count('photo'),false,page==='photo'),
    item('film',count('film'),false,page==='film'),item('archive','',false,page==='archive'),
    item('return','',false,false,w24('settingsTab')));
 f.info=units.toFixed(1)+' MB   ·   '+w('slots');
 f.heading=w('edition');
 f.help=w('private');
 f.note=f.note||w(a.error)||(performance.now()<a.until?w(a.alert):'')||(ready?w(a.opening?'loading':'working'):'');
 if(a.confirm){
   f.heading=w('eraseAsk');
   b.push(item('cancel','',false,true),item('confirm',r?.name,ready));
   return f
 }
 if(a.edit&&!hd){f.edit28=a.edit;f.heading=w('custom');return f}
 const noPhotos=!a.photos.length;
 const common=(key)=>item(key,'',index.length<2||ready);
 const nameButton=hd?item('cycle',w('name'+((a.title+1)%8)),ready):item('title','',ready,false,w('chooseName'));
 const stop=a.remaining?item('dismiss',a.message()):a.showing?item('stop'):null;
 if(page==='photo'){
   f.help=hd?w('wrist'):w('bookHint')+'    ·    Shift+C '+w('timer')+'    ·    '+f.info;
   if(noPhotos){
     f.heading=w('noPhoto');
     b.push(item('take','',ready,true),item('timer','',ready),item('demo','Mach 1.26',a.gated));
     if(!live&&h.ctx.ferry27?.safeStart)b.push(item('new',w('callHint'),false,false,w('call')));
     if(stop)b.push(stop);
     return f
   }
   const wall=rooms28.find(q=>a.book.walls[q]===r.id);
   const playPhoto=a.linkedFilm&&!a.gated&&!h.area.inLift?item('revisit',w('moment'),ready,true):null;
   f.heading=r.name+'  /  '+(index.indexOf(r)+1)+' · '+index.length;
   f.preview28=r.id;f.photoText=(wall?w('current')+' · '+w(wall):w(r.view)||w(r.site))+'   /   T+'+time(r.seconds);
   if(a.large){
     f.large28=true;
     for(let i=0;i<9;i++)b.push(item('preview-'+i,'',true,false,''));
     b.push(playPhoto||common('earlier'),item('shrink','',false,true),common('later'));
     return f
   }
   // The first 2x2 cells belong to a single print in both projections.
   const blank=i=>item('preview-'+i,'',true,false,'');
   b.push(blank(0),blank(1),index.length>1?common('earlier'):playPhoto||item('take',hd?w('wrist'):'C',ready,true),
      blank(2),blank(3),index.length>1?common('later'):item('timer','',ready));
   const mount=(room,label)=>room===wall?item('unhang',w(room),ready):
     item(label,w(room),ready);
   b.push(mount('homestead','home'),mount('riviera','hotel'),
     wall?item('preview',w(wall),a.gated||h.area.inLift,true):stop||item('enlarge','',!pictureState(a)),
     nameButton,hd?(wall?item('enlarge','',!pictureState(a)):item('another','',ready)):item('export','',ready||!pictureState(a)),item('erase','',ready));
   return f
 }
 if(page==='archive'){
   const s=a.sourceRow,available=s&&!a.gated;
   f.heading=a.gated?w('pending'):s?s.title+'  ·  '+time(s.duration):w('noTape');
   f.help=w('keepHint');
   b.push(item('pin',s?time(s.duration):w('roll'),!available||ready,true),item('choose',s?(h.pass.items.indexOf(s)+1)+' / '+h.pass.items.length:'',h.pass.items.length<2),
       item('film',count('film')));
   if(!live&&h.ctx.ferry27?.safeStart)b.push(item('new',w('callHint'),false,false,w('call')));
   return f
 }
 if(!r){
   f.heading=a.gated?w('pending'):w('noFilm');
   b.push(item('archive',w('roll'),false,true),item('demo','Mach 1.26',a.gated));
   if(!live&&h.ctx.ferry27?.safeStart)b.push(item('new',w('callHint'),false,false,w('call')));
   return f
 }
 const locked=ready||a.gated;
 const k=(index.indexOf(r)+1)+' / '+index.length;
 f.heading=r.name+'  ·  '+time(r.seconds)+'   /   M '+r.peak.toFixed(2);
 f.help=a.gated?w('replayWait'):a.path==='local'?w('noteLocal'):w('freeze');
 b.push(item('play',w(a.path),locked,true),item('delay','',locked),item('swim',a.wet?w('dry'):'',locked),
    item('mode',w(a.path),locked),item('mark',w(a.mark==='start'?'startMark':a.mark),locked||a.path==='local'),nameButton,
    common('earlier'),item('later',k,index.length<2||ready),item('erase','',ready));
 if(a.showing)b.push(item('pause','',false,false,w(h.pass.paused?'resume':'pause')));
 if(stop)b.push(stop);
 if(!hd&&a.showing)b.push(item('track','L',false,a.lens,w(a.lens?'free':'follow')));
 return f
}

export function sheet28(g,a,album){
 if(!a.preview28)return;
 const x=40,y=307,w=a.large28?1365:903,h=a.large28?398:260,img=pictureState(album);
 g.fillStyle='#06121b';g.fillRect(x,y,w,h);
 if(img)fit28(g,img,x+5,y+4,w-10,h-8);
 g.fillStyle='#ffce8a';g.font='600 23px "Segoe UI","Ring CJK",sans-serif';g.textAlign='left';
 g.fillText(a.photoText,x+12,y+h-18,265);
}
export const style28=`
#district24 .d24-actions .camera28{display:flex;gap:5px;justify-content:flex-end;flex-wrap:wrap}
#district24 .camera28 button{display:flex;align-items:center;justify-content:center;gap:7px}
#district24 .camera28 svg{height:17px;width:19px;fill:none;stroke:currentColor;stroke-width:1.7}
#district24 .camera28 button:first-child{color:#a7efdb}
#district24 .d24-panel article[data-album]{border-top:3px solid var(--honey)}
#district24 article[data-album] header small{letter-spacing:.18em}
#district24 article[data-album] small{white-space:normal}
#district24 article[data-album] nav small{display:block;color:#b7d5de;font:12px/1.3 Consolas,monospace;margin-top:4px}
#district24 article[data-album] nav button{padding:7px}
#district24 article[data-album] button[data-home24="a28-earlier"]:before{content:"←";font-size:20px;color:#94e6d3}
#district24 article[data-album] button[data-home24="a28-later"]:before{content:"→";font-size:20px;color:#94e6d3}
#district24 article[data-album] main [data-home24^="a28-preview-"]{display:none}
#district24 article[data-album] main .print28{margin:0;background:#05111a;border:1px solid #426375;border-radius:7px;position:relative;overflow:hidden;grid-column:1 / span 2;grid-row:1 / span 2;min-height:185px}
#district24 .print28 canvas{display:block;margin:auto;max-height:min(34vh,270px);width:100%;object-fit:contain}
#district24 article[data-album][data-large] main .print28{grid-column:1/-1;grid-row:auto}
#district24 article[data-album][data-large] main .print28 canvas{max-height:min(55vh,446px)}
#district24 article[data-album] .print28{cursor:zoom-in;pointer-events:auto}
#district24 article[data-album][data-large] .print28{cursor:zoom-out}
#district24 .print28 figcaption{padding:6px 14px;font-size:13px;text-align:center;color:#d9ecf6;background:#102938}
#district24 .entry28{grid-column:1/-1;display:flex;gap:9px;flex-wrap:wrap}
#district24 .entry28 input{font:inherit;color:var(--ink);background:#071725;border:1px solid #72c6c4;border-radius:5px;flex:1 1 auto;min-width:0;padding:12px}
#district24 .notice28{position:absolute;left:50%;top:14%;transform:translateX(-50%);font-weight:650;font-size:14px;max-width:86vw;border:1px solid #688194;background:#071828ef;color:var(--foam);padding:9px 18px;border-radius:9px;text-align:center}
#district24 .notice28 i{margin-right:.7em;color:var(--honey)}
#district24 .d24-panel article[data-album] button[data-home24="a28-play"],
#district24 .d24-panel article[data-album] button[data-home24="a28-pin"]:enabled{background:#9de8d5;color:#062531}
#district24 .d24-panel article[data-album] button[data-home24="a28-play"] small{color:#17394a}
#district24 .d24-panel article[data-album] button[data-home24="a28-confirm"]{color:#ffd3b6;border-color:#ffa67c}
@media(max-width:680px),(max-height:510px){
#district24 .camera28 span{display:none}
#district24 .camera28 button{min-width:37px}
#district24 .notice28{top:22%;font-size:12px}
#district24 article[data-album] main .print28{min-height:90px}
#district24 .print28 canvas{max-height:min(27vh,220px)}
#district24 .print28 figcaption{font-size:11px}
}
`;
export const cameraKeys28='<div class="camera28">'+
 '<button type="button" data-home24="a28-take"><svg viewBox="0 0 24 22"><path d="M2 6h5l2-3h6l2 3h5v13H2Z"/><circle cx="12" cy="12" r="4"/></svg><span></span></button>'+
 '<button type="button" data-home24="a28-open"><svg viewBox="0 0 24 22"><rect x="4" y="2" width="16" height="18" rx="2"/><path d="M8 2v18m3-13h6m-6 4h5"/></svg><span></span></button></div>';
function title28(host,el,branch=false){
  const pilot=branch==='pilot',target=pilot?host.ctx.gallery30:host.ctx.mem29;
  const u=host.album,form=document.createElement('form');
  form.className='entry28';
  const field=document.createElement('input');
  field.type='text';field.autocomplete='off';field.maxLength=36;
  field.value=branch?target.title:u.row(u.page)?.name||'';field.setAttribute('aria-label',w('custom'));
  field.dataset.edit28='true';form.append(field);
  const b=document.createElement('button');b.type='submit';b.textContent=w('save');
  const cancel=document.createElement('button');cancel.type='button';cancel.textContent=w('cancel');
  cancel.onclick=()=>host.act(pilot?'p30-cancel':branch?'m29-cancel':'a28-cancel');
  field.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();cancel.click()}});
  form.onsubmit=e=>{e.preventDefault();branch?target.custom(field.value):u.rename(field.value)};
  form.append(b,cancel);el.append(form);
  field.focus();field.select()
}
export function paint28(host,el,a){
 const u=host.album,bar=el.querySelector('.camera28'),alert=el.querySelector('.notice28');
 bar.hidden=!u||u.blocked;
 if(!bar.hidden)for(const [i,k] of [...bar.children].entries()){
   const label=i?w(u.nearby?'nearby':'album'):w('take'),text=(i?'G  ':'C  ')+label;
   if(k.title!==text){k.title=text;k.setAttribute('aria-label',label);k.querySelector('span').textContent=text}
 }
 const s=!u||host.paused||host.hidden||bar.hidden||u.showing?'':u.message();
 alert.hidden=!s;
 if(s&&s!==alert.textContent)alert.textContent=s;
 el.querySelector('article').toggleAttribute('data-album',!!a.album);
 el.querySelector('article').toggleAttribute('data-large',!!a.large28);
}
export function panel28(host,el,a){
 const u=host.album;
 if(a.edit28){el.replaceChildren();title28(host,el,a.edit28==='pilot'?'pilot':a.edit28==='branch');return}
 if(!a.preview28)return;
 const figure=document.createElement('figure'),canvas=document.createElement('canvas'),desc=document.createElement('figcaption');
 const img=pictureState(u);
 figure.onclick=()=>host.act(a.large28?'a28-shrink':'a28-enlarge');
 figure.className='print28';figure.append(canvas,desc);el.prepend(figure);
 if(img){
   canvas.width=img.naturalWidth;canvas.height=img.naturalHeight;
   canvas.getContext('2d').drawImage(img,0,0)
 }
 desc.textContent=a.photoText
}
