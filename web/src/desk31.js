// Shared controls expose the same 20 ms time grid on the desktop and in XR.
import {locale,setLocale} from './i18n/registry.js';
import {w31 as w,time31} from './words31.js';
import {pose31} from './path31.js';

const style=`
body.preparing31 #hud{visibility:hidden!important}
body.preparing31 #history31{background:#071421eb}
body.history31 #district24,body.history31 #first,body.history31 #city-crash,
body.history31 #rec-impact08,body.history31 #help,body.history31 #invite,body.history31 #crash,
body.history31 .rec-crash08,body.history31 #rec-crash08{display:none!important}
body.history31:not(.pilot30) #hud{display:none!important}
#history31[hidden],#history31 [hidden]{display:none!important}
#history31{font:500 14px/1.34 var(--sans,system-ui),"Ring CJK",sans-serif;--gold:#ffcc7a;--foam:#89ebd9;
 --line:#8ab2c649;--muted:#b0cbda;position:fixed;inset:0;z-index:490;pointer-events:auto;
 color:#edf7fa;display:grid;align-items:center;justify-items:center;
 background:radial-gradient(ellipse at right,#091a2a42,#010810b0);color-scheme:dark;overscroll-behavior:contain}
#history31 *{box-sizing:border-box}
#history31 article{width:min(824px,95vw);max-height:94dvh;overflow:auto;
 padding:clamp(12px,2.6vw,26px);border:1px solid #7aabba8a;border-top:3px solid var(--gold);
 border-radius:15px;background:linear-gradient(152deg,#113047f7,#051421fa 74%);box-shadow:0 26px 90px #0008}
#history31[data-flight] article{width:min(620px,95vw);margin-right:2.5vw;justify-self:end}
#history31 :is(header,footer,.b31bar,.b31data,.b31head,.b31seek,.b31slots){display:flex;align-items:center;gap:9px;flex-wrap:wrap}
#history31 :is(.b31head,.b31seek,header,footer){justify-content:space-between}
#history31 label{display:flex;align-items:center;gap:8px;color:var(--muted);font-size:13px}
#history31 .b31head{color:var(--gold);text-transform:uppercase;letter-spacing:1.45px;font:700 12px/1.4 Consolas,monospace}
#history31 h2{font:700 clamp(23px,2.1vw,34px)/1.12 var(--sans,system-ui);letter-spacing:-.4px;margin:13px 0 4px;overflow-wrap:anywhere}
#history31 .b31sub{font-size:14px;line-height:1.4;margin:4px 0 13px;color:var(--muted);overflow-wrap:anywhere}
#history31 :is(button,input,select){font:inherit;color:inherit;accent-color:var(--gold);margin:0}
#history31 :is(button,input:not([type=range]),select){border-radius:7px;border:1px solid var(--line);
 background:#17374b;padding:9px 12px;line-height:1.2;min-height:37px}
#history31 :is(button,select){cursor:pointer;font-weight:650}
#history31 button:is(:hover,:focus-visible):enabled{border-color:var(--gold);filter:brightness(1.18)}
#history31 button:disabled{cursor:default;opacity:.45}
#history31 button[data-main]{background:var(--gold);color:#061827}
#history31 button[data-ghost]{border-color:var(--foam);color:var(--foam)}
#history31 main{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(218px,100%),1fr));gap:8px}
#history31[data-flight] main{grid-template-columns:repeat(2,minmax(0,1fr))}
#history31 main button{display:block;text-align:left;line-height:1.18;border-radius:9px;padding:12px;overflow-wrap:anywhere;font-size:15px;min-height:51px}
#history31 main small{display:block;color:var(--muted);font-size:12px;margin-top:5px;font-weight:500;line-height:1.3}
#history31 main [data-main] small{color:#193342}
#history31 .b31plot{border:1px solid var(--line);border-radius:10px;padding:12px 14px 10px;margin:0 0 12px;background:#03131f}
#history31 .b31plot canvas{display:block;width:100%;height:89px;touch-action:none;cursor:crosshair}
#history31 .b31bar output{font:700 18px/1.1 Consolas,monospace;color:var(--gold)}
#history31 .b31bar{justify-content:space-between;margin-bottom:5px;font-size:12px;color:var(--muted)}
#history31 .b31seek{flex-wrap:nowrap}
#history31 .b31seek button{min-height:31px;font:700 12px Consolas,monospace;padding:4px 7px}
#history31 .b31seek input{width:100%;flex:1;min-width:40px;cursor:pointer}
#history31 .b31seek input[type=number]{max-width:110px;padding:5px;font:13px Consolas,monospace}
#history31 .b31data{margin:10px 0;gap:7px}
#history31 .b31data div{border-left:2px solid var(--foam);padding:1px 10px;flex:1;white-space:nowrap;font-size:11px;color:var(--muted)}
#history31 .b31data b{display:block;color:white;font:600 14px/1.45 Consolas,"Ring CJK",monospace}
#history31 footer{border-top:1px solid var(--line);padding-top:11px;margin-top:14px;font-size:13px;line-height:1.4;color:var(--foam)}
#history31 .b31slots{margin:8px 0 13px}
#history31 .b31slots input::placeholder{color:#a0bece}
#history31 .b31slots input{min-width:7em;width:clamp(128px,30vw,292px);color:white}
body.pilot30:has(#history31[data-clean]:not([hidden])) #hud{visibility:hidden!important}
#history31[data-clean]{pointer-events:none;background:transparent}
#history31[data-clean] :is(article,.b31live){display:none!important}
#history31 .b31live{display:flex;align-items:center;gap:8px;padding:5px 5px 5px 13px;color:var(--foam);border-radius:10px;pointer-events:auto;background:#071d2eed;border:1px solid var(--line);position:absolute;right:max(15px,env(safe-area-inset-right));top:max(14px,env(safe-area-inset-top));font:700 13px/1.3 Consolas,"Ring CJK",monospace;max-width:62vw}
#history31[data-live]{pointer-events:none;background:transparent}
#history31 .b31live button{padding:6px;font-size:12px;min-height:34px}
@media(max-width:620px),(max-height:640px){
 #history31 article{padding:11px;max-height:96dvh}
 #history31 main{grid-template-columns:repeat(2,minmax(0,1fr));gap:6px}
 #history31 main button{padding:8px;font-size:13px;min-height:42px}
 #history31 main small{font-size:11px}
 #history31 .b31plot{padding:8px}
 #history31 .b31plot canvas{height:55px}
 #history31 .b31sub,#history31 footer,#history31 label{font-size:12px;margin:6px 0}
 #history31 .b31live{flex-wrap:wrap;justify-content:flex-end;font-size:10px;gap:4px;max-width:62vw}
 #history31 .b31plot .b31bar{display:grid;grid-template-columns:1fr 1fr;gap:2px}
 #history31 .b31plot .b31bar span:last-child{text-align:right}
 #history31 .b31bar output{font-size:14px;grid-column:1/3;grid-row:1;text-align:center}
 #history31 .b31slots label{width:100%;justify-content:space-between}
 #history31 .b31slots input{width:47%;min-width:0}
 #history31 .b31data b{font-size:12px}
 #history31 .b31seek input[type=number]{max-width:78px}
 #history31 h2{font-size:20px;margin:7px 0}
}
`;
const el=(tag,text)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;return n};
function control(id,label){
 const b=el('button',label);b.type='button';b.dataset.box31=id;return b
}
const seq=(q,f)=>q.forEach((x,i)=>f(x,i));
const maximum=(x,key)=>x.reduce((m,q)=>Math.max(m,q[key]),-Infinity);
function plot(g,r,t,width,height,ref){
 const start=r.data.window??r.first,last=r.last,range=Math.max(1,last-start);
 const x=n=>width*(n-start)/range;
 const n=Math.min(560,range+1),points=Array.from({length:n},(_,i)=>start+range*i/(n-1||1));
 const samples=points.map(n=>pose31(r,n));
 const ghosts=ref?points.map(n=>pose31(ref,n)):null;
 const max=maximum(ghosts?samples.concat(ghosts.filter(Boolean)):samples,'altitude');
 const low=Math.min(...samples.map(q=>q.altitude),...(ghosts?.filter(Boolean).map(q=>q.altitude)||[]));
 const floor=low-Math.max(2,(max-low)*.1);
 const y=q=>height-8-(height-19)*(q.altitude-floor)/(max-floor);
 g.clearRect(0,0,width,height);g.lineWidth=1;g.strokeStyle='#37506466';
 for(let i=1;i<16;i++){const X=width*i/16;g.beginPath();g.moveTo(X,0);g.lineTo(X,height);g.stroke()}
 for(let i=1;i<4;i++){const Y=height*i/4;g.beginPath();g.moveTo(0,Y);g.lineTo(width,Y);g.stroke()}
 const line=(a,col,base)=>{
   g.beginPath();let first=true;
   seq(a,(v,i)=>{if(!v){first=true;return}const X=x(points[i]),Y=y(v);
      if(first)g.moveTo(X,Y);else g.lineTo(X,Y);first=false});
   g.strokeStyle=col;g.lineWidth=2.6;g.stroke();
   if(base){g.lineTo(width,height);g.lineTo(0,height);g.closePath();
     const grad=g.createLinearGradient(0,0,0,height);
     grad.addColorStop(0,'#66dbbf47');grad.addColorStop(1,'#66dbbf08');g.fillStyle=grad;g.fill()}
 };
 line(samples,'#85ebd4',true);
 if(ghosts)line(ghosts,'#6bb7ff',false);
 for(const e of r.data.events){g.fillStyle=e.id==='impact'?'#ff7966':'#ffca80';g.fillRect(x(e.tick)-2,1,4,8)}
 g.strokeStyle='#ffcf88';g.beginPath();g.moveTo(x(t),0);g.lineTo(x(t),height);g.stroke();
 g.fillStyle='#ffce7e';g.beginPath();g.arc(x(t),y(pose31(r,t)),5,0,Math.PI*2);g.fill()
}

export class Desk31{
 constructor(box){
   this.box=box;
   document.head.append(el('style',style));
   const root=this.root=el('div');root.id='history31';root.hidden=true;root.dataset.i18nSkip='';
   root.innerHTML='<article role="dialog" aria-modal="true" aria-labelledby="b31-title"><header><strong class="b31head"></strong><div class="b31bar"><select aria-label="Language"></select></div></header><h2 id="b31-title"></h2><p class="b31sub"></p><section class="b31plot"><div class="b31bar"><span></span><output></output><span></span></div><canvas width="970" height="128"></canvas><div class="b31seek"></div></section><div class="b31data"></div><div class="b31slots"></div><main></main><footer role="status"></footer></article><div class="b31live"></div>';
   document.body.append(root);
   const find=this.find=s=>root.querySelector(s);
   const language=find('select');
   for(const [id,text] of [['en','English'],['zh-Hans','简体中文'],['es','Español']]){
     const q=el('option',text);q.value=id;language.append(q)
   }
   language.onchange=()=>{setLocale(language.value);this.paint()};
   find('header .b31bar').append(control('enter','VR'),control('close','×'));
   const input=this.range=el('input');input.type='range';input.step=1;input.dataset.box31='seek';
   const num=this.seconds=el('input');num.type='number';num.step='.02';num.inputMode='decimal';num.dataset.box31='time';
   find('.b31seek').append(control('prevTick','−.02'),input,control('nextTick','+.02'),num);
   const seek=()=>box.seek(+input.value);
   input.oninput=seek;input.onchange=seek;
   num.onchange=()=>box.seek(Math.round(50*(+num.value)));
   num.onkeydown=e=>{if(e.key==='Enter'){num.onchange();num.blur()}};
   const cv=find('canvas');
   cv.onpointerdown=e=>{const r=cv.getBoundingClientRect();box.act('seek',(e.clientX-r.x)/r.width)};
   this.name=el('input');this.name.type='text';this.name.maxLength=44;this.name.dataset.box31='name';
   this.name.oninput=()=>box.name=this.name.value;
   const l=el('label');l.append(el('span'),this.name);find('.b31slots').append(l);
   find('.b31live').append(el('span'),control('view','V'),control('pause',''));
   for(const type of ['pointerdown','pointerup','mousedown','wheel'])root.addEventListener(type,e=>e.stopPropagation());
   root.onclick=e=>{
     const b=e.target.closest('button');if(!b||b.disabled)return;
     e.stopPropagation();b.blur();box.act(b.dataset.box31)
   };
 }
 enter(){this.paint()}
 hide(){this.root.hidden=true;this.sig=null}
 show(){this.paint()}
 paint(){
   const b=this.box,r=this.root;
   if(!b.active||b.c.xr?.active){this.hide();return}
   const f=this.find;
   const live=b.flying&&!b.paused&&!b.busy;
   r.toggleAttribute('data-clean',!!(b.flying&&b.clean&&!b.busy&&!live));
   r.hidden=false;r.toggleAttribute('data-live',live);r.toggleAttribute('data-flight',b.flying);
   f('article').hidden=live;f('.b31live').hidden=!live;
   if(live){
     const gap=b.separation();
     f('.b31live span').textContent=(b.reviewing?w('play'):kindText(b))+' · '+time31(b.tick)+(gap!=null?' · Δ '+gap.toFixed(1)+' m':'');
     f('.b31live [data-box31=pause]').textContent=w('pause');return
   }
   const v=b.view(),key=JSON.stringify([v,locale(),b.tick,b.nameIndex]);
   if(key===this.sig)return;
   this.sig=key;r.dataset.page=v.page;
   f('.b31head').textContent='BLACK BOX   /   31     +     '+w('second');
   f('h2').textContent=v.title;f('.b31sub').textContent=v.subtitle;f('footer').textContent=v.note;
   f('select').value=locale();f('button[data-box31=close]').textContent=w('close')+'  ×';
   f('button[data-box31=enter]').hidden=!navigator.xr||b.busy;
   f('.b31plot').hidden=!v.slider;
   f('.b31slots').hidden=b.busy||v.page!=='select'||!b.row?.data;
   if(this.name!==document.activeElement)this.name.value=b.name||'';
   this.name.placeholder='Zero-One';f('.b31slots span').textContent=w('name');
   if(v.slider){
     const a=b.first,z=b.row.last;
     this.range.min=a;this.range.max=z;this.range.value=b.tick;this.range.setAttribute('aria-label',w('now'));
     this.seconds.min=a/50;this.seconds.max=z/50;this.seconds.title=w('stamp');this.seconds.setAttribute('aria-label',w('stamp'));
     if(this.seconds!==document.activeElement)this.seconds.value=(b.tick/50).toFixed(2);
     f('.b31plot span').textContent=time31(a);f('.b31plot span:last-child').textContent=time31(z);
     f('output').textContent=v.slider.label;
     const cv=f('canvas');plot(cv.getContext('2d'),b.row,b.tick,cv.width,cv.height,b.reference)
   }
   f('.b31data').replaceChildren(...(v.metrics||[]).map(([k,s])=>{const d=el('div',k);d.append(el('b',s));return d}));
   f('.b31data').hidden=!v.metrics?.length;
   const focus=document.activeElement?.dataset?.box31;
   f('main').replaceChildren(...v.rows.map(q=>{
     const button=control(q.id,q.label);button.disabled=q.enabled===false;
     if(q.main)button.dataset.main='';
     if(q.id==='ghost'&&b.showGhost)button.dataset.ghost='';
     if(q.detail)button.append(el('small',q.detail));
     return button
   }));
   if(focus&&f('main [data-box31="'+focus+'"]'))f('main [data-box31="'+focus+'"]').focus({preventScroll:true})
 }
}
const kindText=b=>w(b.take?.kind==='guard'?'guardMode':b.take?.kind==='crew'?'crewMode':'manual');
