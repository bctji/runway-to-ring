// One scoped dialog survives scene-specific HUD visibility rules. Only
// trusted, static markup enters the template. Player and report text use DOM.
import {theme25} from './advice25-ui-style.js';
const mark=`
<svg viewBox="0 0 48 48" aria-hidden="true" width="47" height="47" fill="none" stroke="currentColor">
  <circle cx="24" cy="24" r="19" opacity=".5" stroke-width="1.5"/>
  <ellipse cx="24" cy="24" rx="24" ry="8" stroke-width="1.6" transform="rotate(-28 24 24)"/>
  <path d="M14 34L24 8L34 34L24 28Z" stroke="#0c2131" stroke-width="2" fill="currentColor"/>
  <path d="M24 33V42" stroke-width="2"/>
</svg>`;
const button=(id,label='')=>'<button type="button" data-advice25="'+id+'">'+label+'</button>';
const markup=`
 <header class="a25-head">
   <div class="a25-identity">${mark}<div><b>ZERO-ONE</b><h1 id="a25-name"></h1></div></div>
   <div class="a25-off"><span></span><small></small></div>
   <div class="a25-headkeys">${button('language')}${button('enter')}${button('close')}</div>
 </header>
 <div class="a25-scroll">
   <nav class="a25-tabs"></nav>
   <div class="a25-layout">
     <aside class="a25-topics">
       <b class="a25-cap"></b>
       <nav class="a25-index"></nav>
       ${button('back')}
     </aside>
     <article>
       <div class="a25-label">
         <span class="a25-status"></span>
         <h2></h2>
         <b class="a25-match"></b>
       </div>
       <p class="a25-summary" role="status" aria-live="polite"></p>
       <section class="a25-list">
         <div class="a25-tools"><b class="a25-cap"></b>
           ${button('previous','‹')}${button('next','›')}${button('toggle')}
         </div>
         <ol></ol>
         <div class="a25-open">${button('service')}<small id="a25-reason"></small></div>
       </section>
       <section class="a25-read">
         <div><b class="a25-cap"></b><time></time></div>
         <ul></ul>
       </section>
       <div class="a25-also"><b></b><nav></nav></div>
     </article>
   </div>
 </div>
 <footer>
   <form method="dialog" autocomplete="off">
     <label for="a25-query"></label>
     <input id="a25-query" type="text" enterkeyhint="send"
        maxlength="240" autocomplete="off" spellcheck="false" autocapitalize="sentences"
        aria-describedby="a25-help"/>
     <button type="submit"></button>
   </form>
   <small id="a25-help"></small>
 </footer>`;
const set=(node,text)=>{if(node.textContent!==text)node.textContent=text};
const element=(name,text)=>{const e=document.createElement(name);e.textContent=text;return e};
function label(btn,b){
 btn.hidden=!b;
 if(!b)return;
 btn.disabled=b.disabled;
 if(b.kind==='topic'||b.kind==='tab')btn.setAttribute('aria-pressed',String(b.selected));
 if(['next','previous'].includes(b.id)){
   btn.title=b.label;btn.setAttribute('aria-label',b.label);
 }else set(btn,b.label);
}
function list(box,buttons){
 // Keep focus when a panel or the current step changes.
 const ids=buttons.map(b=>b.id).join(' ');
 if(box.dataset.ids!==ids){
   box.dataset.ids=ids;
   box.replaceChildren(...buttons.map(b=>{
     const btn=element('button',b.label);btn.type='button';btn.dataset.advice25=b.id;return btn;
   }));
 }
 buttons.forEach((b,i)=>label(box.children[i],b));
}
export class Desk25{
 constructor(ui){
   this.ui=ui;this.abort=new AbortController();
   const node=this.node=document.createElement('dialog');
   node.id='copilot25';node.setAttribute('data-i18n-skip','');node.setAttribute('aria-labelledby','a25-name');
   node.innerHTML=markup;node.append(element('style',theme25));
   this.find=s=>node.querySelector(s);
   this.query=this.find('#a25-query');
   this.keys=Array.from(node.querySelectorAll('[data-advice25]'));
   document.body.append(node);
   const on=(el,type,fn,capture=false)=>el.addEventListener(type,fn,{capture,signal:this.abort.signal});
   on(node,'cancel',e=>{
     e.preventDefault();e.stopPropagation();
     if(ui.active&&!ui.immersive)ui.choose('close');
   });
   on(node,'click',e=>{
     e.stopPropagation();
     const key=e.target.closest?.('button[data-advice25]');
     if(!key||key.disabled||key.hidden||!node.contains(key)||ui.immersive||!node.open)return;
     ui.choose(key.dataset.advice25);
   });
   on(this.find('form'),'submit',e=>{
     e.preventDefault();e.stopPropagation();this.submit();
   });
   for(const type of ['pointerdown','pointerup','pointermove','touchstart','touchmove','touchend','mousedown','mouseup','mousemove','wheel','contextmenu'])
     on(node,type,e=>e.stopPropagation());
   for(const type of ['keydown','keyup'])on(window,type,e=>ui.fence(e),true);
   on(window,'blur',()=>ui.down.clear());
 }
 submit(){
   if(!this.node.open||this.ui.immersive||!this.ui.active)return;
   const q=this.query.value;
   this.query.value='';this.ui.ask(q);
 }
 clear(){
   this.query.value='';this.node.scrollTop=0;this.find('.a25-scroll').scrollTop=0;this.last=null;
 }
 show(){
   if(this.node.open)return;
   if(this.node.showModal)this.node.showModal();
   else this.node.setAttribute('open','');
   if(window.matchMedia?.('(pointer:fine)').matches)this.query.focus({preventScroll:true});
   else this.find('.a25-tabs [aria-pressed="true"]')?.focus({preventScroll:true});
 }
 hide(){
   this.clear();
   if(this.node.open){
     if(this.node.close)this.node.close();
     else this.node.removeAttribute('open');
   }
 }
 draw(f){
   const {node,find:q,query}=this,{w,card}=f;
   node.lang=f.lang;node.dataset.level=card.level;
   set(q('h1'),w.title);set(q('.a25-off span'),w.offline);set(q('.a25-off small'),w.advisory);
   for(const b of this.keys)label(b,f.buttons[b.dataset.advice25]);
   q('[data-advice25="enter"]').hidden=!f.buttons.enter||f.buttons.enter.disabled;
   const lang=q('[data-advice25="language"]');
   lang.title=w.language;lang.setAttribute('aria-label',w.language+' · '+f.language);
   q('[data-advice25="service"]').setAttribute('aria-describedby','a25-reason');
   const focus=node.contains(document.activeElement)&&document.activeElement?.dataset?.advice25;
   list(q('.a25-tabs'),f.tabs);list(q('.a25-index'),f.topics);list(q('.a25-also nav'),f.links);
   set(q('.a25-topics .a25-cap'),w.topic);
   set(q('.a25-status'),f.status);set(q('h2'),card.title);set(q('.a25-match'),f.feedback);
   set(q('.a25-summary'),card.summary);set(q('.a25-tools .a25-cap'),f.line);
   const ol=q('ol');ol.start=f.full?1:f.index+1;
   ol.replaceChildren(...f.shown.map((step,i)=>{
     const li=element('li',step);
     li.dataset.n=String((f.full?i:f.index)+1).padStart(2,'0');
     return li;
   }));
   q('.a25-open').hidden=!f.help;set(q('#a25-reason'),f.reason);
   set(q('.a25-read .a25-cap'),w.source);set(q('time'),f.clock);
   q('ul').replaceChildren(...f.rows.map(s=>element('li',s)));
   q('.a25-also').hidden=!f.links.length;set(q('.a25-also b'),w.related);
   set(q('label'),w.ask);set(q('button[type="submit"]'),w.ask);set(q('#a25-help'),w.hint);
   query.placeholder=w.placeholder;
   if(focus&&!node.contains(document.activeElement))q('.a25-index [aria-pressed="true"]')?.focus({preventScroll:true});
   if(this.last!==card.id){
     this.last=card.id;
     const short=window.matchMedia?.('(max-height:520px)').matches;
     const scroll=short?node:q('.a25-scroll');
     scroll.scrollTop=0;
     if(node.open&&f.feedback&&(short||window.matchMedia?.('(max-width:650px)').matches)){
       const target=q('article');
       const top=target.getBoundingClientRect().top-scroll.getBoundingClientRect().top;
       if(top>scroll.clientHeight*.4)scroll.scrollTop=Math.max(0,top-14);
     }
   }
 }
 dispose(){this.abort.abort();this.node.remove()}
}
