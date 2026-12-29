// A single fixed overlay owns all pointer samples, including multi-touch.
// Button nodes survive meter changes. Never replace a target during a press.
import {serviceTheme25} from './service25-ui-style.js';
import {cases25,tools25} from './service25-ui-fields.js';
import {stick25} from './service25-ui-controls.js';

const text=(e,s)=>{if(e.textContent!==s)e.textContent=s;};
const show=(e,on)=>{if(e.hidden===!!on)e.hidden=!on;};
const bar='<div class="s25-bar" hidden><i></i></div>';
const skeleton='<section class="s25-hud" hidden>'+
  '<header><div class="s25-identity s25-card"><div class="s25-code"></div><b></b><span></span><span></span></div><nav></nav></header>'+
  '<div class="s25-scan" aria-hidden="true"></div><div class="s25-bottom">'+
  '<div class="s25-aim s25-card"><strong role="status"></strong><div class="s25-read"></div>'+bar+'</div>'+
  '<nav></nav><div class="s25-help"></div></div><div class="s25-stick"><i></i></div>'+
  '<div class="s25-lift"><button type="button" data-hold="KeyR"></button><button type="button" data-hold="Space"></button>'+
  '<button type="button" data-hold="KeyQ"></button></div></section>'+
  '<section class="s25-panel" role="dialog" aria-modal="true" aria-labelledby="s25-title" hidden><article class="s25-card">'+
  '<header><div class="s25-row"><div class="s25-chip">R-25</div><div><div class="s25-code"></div><h2 id="s25-title"></h2></div></div><nav></nav></header>'+
  '<section class="s25-start"><h3></h3><p></p><div class="s25-intro"><ol>'+
  [1,2,3].map(i=>'<li><b>0'+i+'</b><span></span></li>').join('')+'</ol><div class="s25-cases"></div></div></section>'+
  '<dl class="s25-records">'+'<div><dt></dt><dd></dd><small></small></div>'.repeat(4)+'</dl>'+
  '<div class="s25-row s25-liveLine"><b></b><span></span></div><div class="s25-banner" role="status"></div>'+
  '<div class="s25-tools"></div>'+bar+'<footer><div><span></span><small></small></div><nav></nav></footer></article></section>';
const shortcuts={menu:'B',aim:'F',scan:'E',lamp:'L',cancel:'Z'};
export class ServiceDesk25 {
  constructor(owner){
    this.owner=owner;this.abort=new AbortController();
    const root=this.root=document.createElement('section');
    root.id='service25';root.tabIndex=-1;root.hidden=true;
    root.setAttribute('data-i18n-skip','');
    root.innerHTML=skeleton;
    const style=document.createElement('style');style.textContent=serviceTheme25;root.append(style);
    this.nodes=new Map();
    this.q=selector=>{
      if(!this.nodes.has(selector))this.nodes.set(selector,root.querySelector(selector));
      return this.nodes.get(selector);
    };
    this.cards=root.querySelectorAll('.s25-records>div');
    this.steps=root.querySelectorAll('.s25-intro li span');
    this.bars=root.querySelectorAll('.s25-bar');
    this.touch=!!window.matchMedia?.('(pointer:coarse)').matches;
    root.toggleAttribute('data-touch',this.touch);
    document.body.append(root);
    const on=(el,type,fn)=>el.addEventListener(type,fn,{signal:this.abort.signal});
    on(root,'pointerdown',e=>this.down(e));on(root,'pointermove',e=>this.drag(e));
    for(const k of ['pointerup','pointercancel','lostpointercapture'])on(root,k,e=>this.up(e));
    for(const k of ['mousedown','mouseup','mousemove','touchstart','touchmove','touchend','wheel'])on(root,k,e=>e.stopPropagation());
    on(root,'contextmenu',e=>e.preventDefault());
    on(root,'click',e=>{
      e.stopPropagation();
      const b=e.target.closest('button[data-service25]');
      if(!b||b.disabled||!root.contains(b)||root.hidden||owner.ctx.xr?.active)return;
      if(e.detail)b.blur();
      owner.choose(b.dataset.service25);
    });
    const interrupt=()=>{if(!root.hidden&&owner.active&&!owner.ctx.xr?.active)owner.interrupt();};
    on(window,'blur',interrupt);on(window,'pagehide',interrupt);
    on(document,'visibilitychange',()=>{if(document.hidden)interrupt();});
  }
  down(e){
    e.stopPropagation();
    if(this.owner.field?.paused||this.root.hidden||e.button!==0)return;
    if(e.pointerType==='touch'&&!this.touch){this.touch=true;this.root.toggleAttribute('data-touch',true);}
    const b=e.target.closest('button');
    if(b&&!b.dataset.hold)return;
    const type=b?.dataset.hold||(e.target.closest('.s25-stick')?'stick':'look');
    const pointers=this.owner.keys.pointers;
    if([...pointers.values()].some(p=>p.type===type))return;
    const p={type,x:e.clientX,y:e.clientY};
    if(type==='stick')p.rect=this.q('.s25-stick').getBoundingClientRect();
    pointers.set(e.pointerId,p);this.root.setPointerCapture(e.pointerId);
    this.drag(e);e.preventDefault();
  }
  drag(e){
    e.stopPropagation();
    const keys=this.owner.keys,p=keys.pointers.get(e.pointerId);
    if(!p)return;
    const x=e.clientX,y=e.clientY;
    if(p.type==='look'){
      keys.yaw+=(x-p.x)*.004;keys.pitch-=(y-p.y)*.004;p.x=x;p.y=y;
    }else if(p.type==='stick'){
      const r=p.rect.width*.35,dx=x-p.rect.left-p.rect.width/2,dy=y-p.rect.top-p.rect.height/2;
      if(!(r>0))return;
      const k=Math.min(1,r/(Math.hypot(dx,dy)||1)),v=stick25(dx/r,dy/r);
      keys.touchX=v.right;keys.touchY=v.forward;
      this.q('.s25-stick i').style.transform='translate('+k*dx+'px,'+k*dy+'px)';
    }
  }
  up(e){
    e.stopPropagation();
    const k=this.owner.keys;
    if(k.pointers.get(e.pointerId)?.type==='stick'){
      this.clear();k.touchX=k.touchY=0;
    }
    k.pointers.delete(e.pointerId);
  }
  clear(){this.q('.s25-stick i').style.transform='';}
  cluster(selector,ids,f,live=false){
    const parent=this.q(selector);
    const names=ids.join('/');
    if(parent.dataset.members!==names){
      parent.dataset.members=names;parent.replaceChildren();
      for(const id of ids){
        const b=document.createElement('button');b.type='button';b.dataset.service25=id;
        b.innerHTML='<span></span><small></small>';parent.append(b);
      }
    }
    ids.forEach((id,i)=>{
      const b=parent.children[i],d=f.buttons[id];
      const key=!this.touch&&live&&shortcuts[id]?shortcuts[id]+'   ':'';
      text(b.firstChild,key+d.label);
      text(b.lastChild,live?'':d.sub);
      show(b.lastChild,!live&&!!d.sub);
      if(b.disabled!==d.disabled)b.disabled=d.disabled;
      b.classList.toggle('s25-choice',d.accent);
    });
  }
  draw(f){
    const {q,root}=this,w=f.w;
    const mode=f.paused?f.enabled?'desk':'case':'view';
    const focus=this.mode!==mode||root.hidden;
    this.mode=mode;
    document.body.classList.add('service25');
    root.lang=f.lang;
    if(root.hidden)root.hidden=false;
    root.setAttribute('aria-label',w.title);
    show(q('.s25-hud'),!f.paused);show(q('.s25-panel'),f.paused);
    this.cluster('.s25-panel header nav',f.paused?['language','enter',...(f.enabled?['resume']:[])]:[],f);
    this.cluster('.s25-panel footer nav',f.paused?['exit']:[],f);
    this.cluster('.s25-cases',mode==='case'?cases25:[],f);
    this.cluster('.s25-tools',mode==='desk'?tools25:[],f);
    this.cluster('.s25-hud header nav',!f.paused?[...(f.actor?['lamp']:[]),'menu']:[],f,true);
    this.cluster('.s25-bottom nav',!f.paused&&f.actor?[...(f.actor===1?['camera']:[]),'aim','scan','cancel']:[],f,true);
    for(const bar of this.bars){
      show(bar,!!f.task);
      if(f.task)bar.firstChild.style.width=f.fraction*100+'%';
    }
    if(f.paused){
      text(q('.s25-panel .s25-code'),w.place+'   /   '+w.paused);
      text(q('#s25-title'),f.enabled?w.title:w.training);
      show(q('.s25-start'),!f.enabled);show(q('.s25-records'),f.enabled);
      show(q('.s25-liveLine'),f.enabled);show(q('.s25-tools'),f.enabled);
      if(f.enabled){
        f.cards.forEach((c,i)=>{
          const node=this.cards[i];
          node.dataset.tone=c.kind;text(node.firstChild,c.title);text(node.children[1],c.label);text(node.lastChild,c.sub);
        });
        text(q('.s25-liveLine b'),f.local+'   ·   '+f.rig);
        text(q('.s25-liveLine span'),f.task?f.live:f.geometries.map(m=>m.label+' '+m.value).join('   ·   '));
      }else{
        text(q('.s25-start h3'),w.choose);text(q('.s25-start p'),w.explain);
        this.steps.forEach((x,i)=>text(x,w['brief'+(i+1)]));
      }
      text(q('.s25-banner'),f.notice||(f.enabled?f.message:w.once));
      text(q('.s25-panel footer span'),f.enabled?(this.touch?w.touch:w.shortcuts):w.optional);
      text(q('.s25-panel footer small'),f.enabled?w.optional:'');
    }else{
      text(q('.s25-identity .s25-code'),'R-25  /  '+w.place);
      text(q('.s25-identity b'),f.local);
      text(q('.s25-identity span'),f.rig+'  ·  '+w.loop+' '+f.loop);
      text(q('.s25-identity span:last-child'),w.seam+' '+(f.tile.old?w.old:f.tile.label)+'  ·  '+w.lead+' '+(f.lead.old?w.old:f.lead.label));
      show(q('.s25-scan'),f.sight);
      q('.s25-scan').classList.toggle('s25-ready',f.aligned);
      text(q('.s25-aim strong'),f.live);
      text(q('.s25-read'),f.actor?[f.distance,f.direction,w.light+' '+f.light].filter(Boolean).join('  ·  '):'B   '+w.menu);
      text(q('.s25-help'),f.help);
      show(q('.s25-stick'),!!f.actor);show(q('.s25-lift'),!!f.actor);
      for(const [id,key] of [['KeyR','rise'],['Space','brake'],['KeyQ','descend']]){
        const b=q('[data-hold='+id+']');show(b,f.actor===1||id==='Space');text(b,w[key]);
      }
    }
    if(focus){
      root.focus({preventScroll:true});
      q('.s25-panel').scrollTop=0;
    }
  }
  hide(){
    this.root.hidden=true;document.body.classList.remove('service25');this.clear();
  }
  dispose(){
    this.hide();this.abort.abort();this.root.remove();
  }
}
