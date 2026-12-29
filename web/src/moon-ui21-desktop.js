// Keyboard, drag and multi-touch ownership ends with the excursion. MIT.
import {moonStyle21} from './moon-ui21-style.js';
import {panelIds21} from './moon-ui21-fields.js';
import {neutral21,radial21} from './moon-ui21-controls.js';
import {HousingDesk23} from './cabin-ui23-desktop.js';

const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
const button=(id,key='')=>'<button type="button" data-eva21="'+id+'">'+
  (key?'<kbd>'+key+'</kbd>':'')+'<span></span></button>';
const menu=panelIds21.filter(id=>id!=='leave').map(id=>
  '<button type="button" data-eva21="'+id+'"><span></span><small></small></button>').join('');
const instrument=Array.from({length:5},()=>'<div><span></span><strong></strong></div>').join('');
const text=(e,s)=>{if(e.textContent!==s)e.textContent=s;};
const hide=(e,b)=>{if(e.hidden!==b)e.hidden=b;};
const shortcut={KeyE:'use',KeyJ:'jet',KeyR:'rover'};
const keyHint={jump:'space',jet:'J',rover:'R',use:'E'};

export class MoonDesk21 {
  constructor(send){
    this.send=send;
    this.keys=new Set();this.pointers=new Map();
    this.pitch=this.lookYaw=0;
    this.controller=new AbortController();
    const node=this.node=document.createElement('section');
    node.id='moon21';node.hidden=true;node.tabIndex=-1;
    node.setAttribute('data-i18n-skip','');
    const style=document.createElement('style');
    style.textContent=moonStyle21;
    node.innerHTML='<section class="m21-hud"><div class="m21-field"><div class="m21-read m21-box">'+
      '<div class="m21-line"><span class="m21-tag"></span><b class="m21-clock"></b></div>'+
      '<div class="m21-met">'+instrument+'</div><div class="m21-line m21-info"><span></span><b></b></div>'+
      '<div class="m21-replay" hidden></div></div>'+button('menu','B')+'</div>'+
      '<div class="m21-deck"><div class="m21-status" role="status"></div>'+
      '<div class="m21-nav m21-box"><div class="m21-arrow" aria-hidden="true"><i></i></div>'+
      '<div class="m21-goal"><b></b><span></span></div><div class="m21-home m21-goal"><b></b><span></span></div>'+
      button('use','E')+'</div><div class="m21-hint"></div></div>'+
      '<div class="m21-stick m21-touch"><i></i></div>'+
      '<div class="m21-reach m21-touch">'+button('jump')+button('jet')+button('rise')+button('descend')+button('brake')+'</div></section>'+
      '<section class="m21-panel" role="dialog" aria-modal="true" aria-labelledby="m21-title" hidden>'+
      '<div class="m21-sheet m21-box"><header class="m21-line"><div><div class="m21-tag"></div>'+
      '<h2 id="m21-title"></h2></div>'+button('resume','B')+'</header>'+
      '<p class="m21-guide"></p><div class="m21-status" role="status"></div>'+
      '<div class="m21-grid">'+menu+'</div><p class="m21-help"></p>'+
      '<footer>'+button('enter')+button('export')+button('import')+'</footer></div></section>';
    node.append(style);
    const q=s=>node.querySelector('.m21-'+s);
    this.ui=Object.fromEntries(['hud','tag','clock','info','replay','status','hint','stick','panel','guide','help',
      'arrow i','sheet .m21-tag','sheet h2','sheet .m21-status'].map(id=>[id,q(id)]));
    this.meter=Array.from(node.querySelectorAll('.m21-met div'));
    this.goals=Array.from(node.querySelectorAll('.m21-goal'));
    this.buttons=Array.from(node.querySelectorAll('button'));
    for(const e of node.querySelectorAll('[data-eva21=resume],.m21-nav button'))e.className='m21-main';
    this.stick=this.ui.stick.firstChild;
    if(window.matchMedia?.('(pointer:coarse)').matches)node.setAttribute('data-touch','');
    document.body.append(node);
    document.body.classList.add('surface21');
    const on=(el,type,fn,capture=false)=>el.addEventListener(type,fn,{capture,signal:this.controller.signal});
    const stop=e=>e.stopPropagation();
    on(node,'pointerdown',e=>this.down(e));
    on(node,'pointermove',e=>this.drag(e));
    for(const id of ['pointerup','pointercancel','lostpointercapture'])on(node,id,e=>this.up(e));
    for(const id of ['mousedown','mouseup','mousemove','touchstart','touchmove','touchend','wheel'])on(node,id,stop);
    on(node,'contextmenu',e=>e.preventDefault());
    on(node,'click',e=>{
      stop(e);
      const b=e.target.closest('button[data-eva21],button[data-hab23]');
      if(!b||b.disabled||node.hidden||!node.contains(b))return;
      const id=b.dataset.hab23?'hab-'+b.dataset.hab23:b.dataset.eva21;
      if(['rise','descend','brake'].includes(id))return;
      if(e.detail)b.blur();
      this.send(id);
    });
    for(const id of ['keydown','keyup'])on(window,id,e=>this.key(e),true);
    const pause=()=>{
      this.reset();
      if(!this.paused&&!node.hidden)this.send('menu');
    };
    on(window,'blur',pause);
    on(document,'visibilitychange',()=>{if(document.hidden)pause();});
    this.reset();
  }
  reset(){
    this.keys.clear();this.pointers.clear();
    this.dx=this.dy=this.forward=this.right=0;
    this.stick.style.transform='';
  }
  key(e){
    if(e.type==='keyup')this.keys.delete(e.code);
    if(e.ctrlKey||e.metaKey||e.altKey||document.querySelector('dialog[open]'))return;
    e.stopImmediatePropagation();
    if(this.node.hidden){e.preventDefault();return;}
    if(e.key==='Tab'||(['Enter',' '].includes(e.key)&&e.target.closest?.('#moon21 button')))return;
    e.preventDefault();
    if(e.type!=='keydown'||e.repeat)return;
    if(e.code==='KeyB'||e.key==='Escape'){
      this.send(this.paused?'resume':'menu');return;
    }
    if(this.paused)return;
    this.keys.add(e.code);
    const id=shortcut[e.code]||(e.code==='Space'&&this.mode==='walk'?'jump':'');
    if(id)this.send(id);
  }
  down(e){
    e.stopPropagation();
    if(this.paused||this.node.hidden||e.button!==0)return;
    if(e.pointerType==='touch')this.node.setAttribute('data-touch','');
    const b=e.target.closest('button'),id=b?.dataset.eva21;
    if(b&&!['rise','descend','brake'].includes(id))return;
    const kind=id||(e.target.closest('.m21-stick')?'stick':'look');
    if([...this.pointers.values()].some(p=>p.kind===kind))return;
    const p={x:e.clientX,y:e.clientY,kind};
    if(kind==='stick')p.rect=this.ui.stick.getBoundingClientRect();
    this.pointers.set(e.pointerId,p);
    this.node.setPointerCapture(e.pointerId);
    this.drag(e);
    e.preventDefault();
  }
  drag(e){
    e.stopPropagation();
    const p=this.pointers.get(e.pointerId);
    if(!p)return;
    const x=e.clientX,y=e.clientY;
    if(p.kind==='look'){
      this.dx+=x-p.x;this.dy+=y-p.y;p.x=x;p.y=y;
    }else if(p.kind==='stick'){
      const r=p.rect.width*.36;
      const dx=x-p.rect.left-p.rect.width/2,dy=y-p.rect.top-p.rect.height/2;
      const k=Math.min(1,r/(Math.hypot(dx,dy)||1));
      Object.assign(this,radial21(dx/r,dy/r));
      this.stick.style.transform='translate('+k*dx+'px,'+k*dy+'px)';
    }
  }
  up(e){
    e.stopPropagation();
    if(this.pointers.get(e.pointerId)?.kind==='stick'){
      this.forward=this.right=0;this.stick.style.transform='';
    }
    this.pointers.delete(e.pointerId);
  }
  read(s,dt,paused){
    if(s.mode!==this.mode||paused!==this.paused){
      this.reset();
      if(s.mode!==this.mode)this.lookYaw=0;
      this.mode=s.mode;this.paused=paused;
    }
    const cmd=neutral21(paused);
    if(!paused){
      const held=k=>Number(this.keys.has(k)),touch=id=>[...this.pointers.values()].some(p=>p.kind===id);
      const x=held('ArrowRight')-held('ArrowLeft'),y=held('ArrowUp')-held('ArrowDown');
      const drag=this.dx*.0045;
      this.pitch=clamp(this.pitch-this.dy*.004+y*1.34*dt,-1.42,1.48);
      this.dx=this.dy=0;
      cmd.forward=clamp(held('KeyW')-held('KeyS')+this.forward,-1,1);
      cmd.right=clamp(held('KeyD')-held('KeyA')+this.right,-1,1);
      cmd.fast=!!(held('ShiftLeft')||held('ShiftRight'));
      if(s.mode==='rover'){
        this.lookYaw=clamp(this.lookYaw+drag+x*1.6*dt,-Math.PI,Math.PI);
        cmd.brake=!!held('Space')||touch('brake');
      }else{
        cmd.turn=x;cmd.snap=drag;
        if(s.mode==='jet')cmd.vertical=Number(held('Space')||touch('rise'))-Number(held('KeyQ')||touch('descend'));
      }
    }
    cmd.pitch=this.pitch;cmd.lookYaw=this.lookYaw;
    return cmd;
  }
  draw(f,paused,enter,lang){
    const u=this.ui,l=f.labels;
    const focus=paused!==!u.panel.hidden||this.node.hidden;
    hide(this.node,false);hide(u.panel,!paused);hide(u.hud,paused);
    this.node.lang=lang;
    this.node.setAttribute('aria-label',l.panel);
    if(f.hab)this.housing??=new HousingDesk23(this.node);
    this.housing?.draw(f,paused);
    if(f.hab?.panel)return;
    const touch=this.node.hasAttribute('data-touch');
    const hint=touch?l.touchHelp:f.hab?.occupied?l.moveHelp:f.riding?l.driveKey:l.moveHelp+'  ·  '+(f.flying?l.jetKey:l.walkHelp);
    if(paused){
      text(u['sheet .m21-tag'],f.site+'   /   '+l.paused+'   ·   '+f.clock);
      text(u['sheet h2'],l.panel);
      text(u.guide,hint);
      text(u['sheet .m21-status'],f.status||l.next+'   ·   '+f.title+'   '+f.target.direction+'   '+f.target.range);
      text(u.help,f.supplies+'  ·  '+l.navBuild);
    }else{
      text(u.tag,f.site);
      text(u.clock,f.clock);
      u.clock.classList.toggle('m21-alert',f.alert);
      u.clock.title=l.left;
      this.meter.forEach((e,i)=>{
        const m=f.meter[i];
        hide(e,!m);
        if(!m)return;
        text(e.firstChild,m.name);text(e.lastChild,m.value+'%');
        e.classList.toggle('m21-alert',m.alert);e.style.setProperty('--v',m.value+'%');
      });
      text(u.info.firstChild,f.mode+'   '+f.speed+(f.flying?'   '+f.vertical:''));
      text(u.info.lastChild,f.supplies);
      text(u.replay,l.replaying);hide(u.replay,!f.replaying);
      text(u.status,f.status);hide(u.status,!f.status);
      text(u.hint,hint);
      u['arrow i'].style.transform='rotate('+f.target.degrees+'deg)';
      this.goals.forEach((e,i)=>{
        const b=i?f.ladder:f.target;
        text(e.firstChild,i?l.home:f.title);
        text(e.lastChild,b.direction+'   '+b.range);
      });
    }
    for(const b of this.buttons){
      if(paused!==u.panel.contains(b))continue;
      const id=b.dataset.eva21,k=f.buttons[id],grid=b.lastChild.tagName==='SMALL';
      const held=['rise','descend'].includes(id);
      hide(b,id==='enter'?!enter:id==='import'?!f.practice:held?!f.flying:id==='brake'?!f.riding:
        grid?false:id==='jet'?f.riding:id==='jump'?f.riding||f.flying:false);
      b.disabled=!!k?.disabled;
      text(b.querySelector('span'),k?.name||l[id]);
      if(grid){
        const key=keyHint[id];
        text(b.lastChild,key?(key==='space'?l.space:key):k.sub);
        b.classList.toggle('m21-next',k.main&&!k.disabled);
        b.classList.toggle('m21-used',k.done);
      }
    }
    if(focus){
      (paused?this.node.querySelector('[data-eva21=resume]'):this.node).focus({preventScroll:true});
      if(paused)u.panel.scrollTop=0;
    }
  }
  dispose(){
    this.reset();this.controller.abort();
    this.node.remove();document.body.classList.remove('surface21');
  }
}
