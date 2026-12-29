// Desktop and touch controls belong to the terminal view alone. MIT.
import {radial21} from './moon-ui21-controls.js';
import {key22,neutral22,shortcuts22} from './pilot22-ui-controls.js';
import {panelIds22} from './pilot22-ui-fields.js';
import {plot22} from './pilot22-ui-plot.js';
import {style22} from './pilot22-ui-style.js';

const clamp=x=>Math.max(-1,Math.min(1,x));
const text=(node,s)=>{if(node.textContent!==s)node.textContent=s;};
const hide=(el,value)=>{if(el.hidden!==value)el.hidden=value;};
const keyHint={menu:'B',resume:'B',...key22};
function button(id,sub=false){
  const k=keyHint[id];
  return '<button type="button" data-fly22="'+id+'">'+(k?'<kbd>'+k+'</kbd>':'')+
    '<span></span>'+(sub?'<small></small>':'')+'</button>';
}
const meter=name=>'<div><span data-label="'+name+'"></span><strong data-value="'+name+'"></strong></div>';
const pad=id=>'<div class="p22-pad p22-'+id+'" data-pad="'+id+'"><i></i></div>';
const line=(name,value=name)=>'<div class="p22-line"><span data-label="'+name+'"></span><b data-value="'+value+'"></b></div>';
function html(){
  return '<section class="p22-live">'+
    '<div class="p22-top">'+
      '<div class="p22-tag p22-box"><b data-value="phase"></b><span data-value="site"></span><time data-value="clock"></time></div>'+
      '<div class="p22-note" role="status" data-value="status"></div>'+
      '<div class="p22-tools">'+button('camera')+button('menu')+'</div></div>'+
    '<div class="p22-floor">'+
      '<section class="p22-box p22-nav">'+
        '<div class="p22-line p22-title"><b data-value="target"></b><strong data-value="range"></strong></div>'+
        '<div class="p22-plot"><canvas width="224" height="224" aria-hidden="true"></canvas>'+
          '<div class="p22-pos"><small data-label="target"></small><b data-value="offset"></b>'+
          '<small data-label="drift"></small><b data-value="motion"></b></div></div>'+
        '<div class="p22-line p22-att"><span data-value="angle"></span><b data-value="hazard"></b></div>'+
        '<div class="p22-line p22-state"><span data-value="wheels"></span><b data-value="authority"></b></div></section>'+
      '<section class="p22-center">'+
        '<div class="p22-actions p22-box">'+['manual','assist','crew','next','hover','abort','gear','guard'].map(id=>button(id)).join('')+'</div>'+
        '<div class="p22-terminal p22-box">'+['crew','eva','lift','launch','continue','retry','exit'].map(id=>button(id)).join('')+'</div>'+
        '<div class="p22-help"></div></section>'+
      '<section class="p22-box p22-energy">'+
        '<div class="p22-samples">'+['agl','vertical','margin','fuel'].map(meter).join('')+'</div>'+
        '<div class="p22-lever">'+line('power')+
        '<div class="p22-rail"><input type="range" min="0" max="100" step="0.1"></div>'+
        '<div class="p22-line p22-refs"><span data-value="command"></span><b data-value="hover"></b></div>'+
        '<div class="p22-line p22-reserve" data-value="budget"></div></div></section>'+
    '</div><div class="p22-touch">'+pad('move')+button('brake')+pad('lift')+'</div></section>'+
    '<section class="p22-panel" role="dialog" aria-modal="true" aria-labelledby="p22-title" hidden>'+
      '<div class="p22-sheet p22-box"><header><div><div class="p22-kicker"></div>'+
      '<h2 id="p22-title" data-label="panel"></h2></div>'+button('resume')+'</header>'+
      '<div class="p22-reading"></div><div class="p22-note" data-value="status" role="status"></div>'+
      '<div class="p22-grid">'+panelIds22.map(id=>button(id,true)).join('')+'</div>'+
      '<div class="p22-advice"><p></p><p></p><p></p></div>'+
      '<footer><span></span>'+button('test')+button('enter')+'</footer></div></section>';
}

export class PilotDesk22 {
  constructor(send){
    this.send=send;
    this.keys=new Set();this.pointers=new Map();
    this.controller=new AbortController();
    const node=this.node=document.createElement('section');
    node.id='pilot22';node.hidden=true;node.tabIndex=-1;
    node.setAttribute('data-i18n-skip','');
    node.innerHTML=html();
    const style=document.createElement('style');
    style.textContent=style22;node.append(style);
    const q=s=>node.querySelector('.p22-'+s);
    this.ui=Object.fromEntries(['panel','live','help','reading','advice','sheet footer span','kicker','actions',
      'terminal','move','lift','touch','rail','lever','plot canvas'].map(k=>[k,q(k)]));
    this.buttons=[...node.querySelectorAll('button')];
    this.values=[...node.querySelectorAll('[data-value]')];
    this.labels=[...node.querySelectorAll('[data-label]')];
    this.slider=node.querySelector('input');
    this.g=this.ui['plot canvas'].getContext('2d');
    if(window.matchMedia?.('(pointer:coarse)').matches)node.setAttribute('data-touch','');
    document.body.append(node);document.body.classList.add('lunar22');
    const on=(el,type,fn,capture=false)=>el.addEventListener(type,fn,{capture,signal:this.controller.signal});
    on(node,'pointerdown',e=>this.down(e));
    on(node,'pointermove',e=>this.drag(e));
    for(const id of ['pointerup','pointercancel','lostpointercapture'])on(node,id,e=>this.up(e));
    for(const id of ['mousedown','mouseup','mousemove','touchstart','touchmove','touchend','wheel'])
      on(node,id,e=>e.stopPropagation());
    on(node,'contextmenu',e=>e.preventDefault());
    on(node,'click',e=>{
      e.stopPropagation();
      const b=e.target.closest('button[data-pilot22]');
      if(!b||b.disabled||node.hidden||!node.contains(b))return;
      if(e.detail)b.blur();
      if(b.dataset.pilot22!=='brake')this.send(b.dataset.pilot22);
    });
    on(this.slider,'input',()=>{
      if(!this.paused&&!node.hidden&&!this.slider.disabled)this.throttle=Number(this.slider.value)/100;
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
    this.throttle=null;
    this.move=this.lift=this.tilt=null;
    for(const id of ['move','lift'])this.ui[id].firstChild.style.transform='';
  }
  key(e){
    if(e.type==='keyup')this.keys.delete(e.code);
    if(e.altKey||e.ctrlKey||e.metaKey||document.querySelector('dialog[open]'))return;
    e.stopImmediatePropagation();
    if(this.node.hidden){e.preventDefault();return;}
    if(e.key==='Tab'||(['Enter',' '].includes(e.key)&&e.target.closest?.('#pilot22 button'))||
      (e.target===this.slider&&/^(Arrow|Home|End|Page)/.test(e.code)))return;
    e.preventDefault();
    if(e.type!=='keydown'||e.repeat)return;
    if(e.code==='KeyB'||e.key==='Escape'){
      this.send(this.paused?'resume':'menu');return;
    }
    if(this.paused)return;
    const id=shortcuts22[e.code];
    if(id)this.send(id);
    else this.keys.add(e.code);
  }
  down(e){
    e.stopPropagation();
    if(this.node.hidden||this.paused||e.button!==0)return;
    if(e.pointerType==='touch')this.node.setAttribute('data-touch','');
    if(e.target===this.slider)return;
    const b=e.target.closest('button'),id=b?.dataset.pilot22;
    if(b&&id!=='brake')return;
    const pad=!b&&e.target.closest('[data-pad]')?.dataset.pad;
    const kind=id||pad||'tilt';
    if([...this.pointers.values()].some(p=>p.kind===kind))return;
    const p={kind,x:e.clientX,y:e.clientY};
    if(pad)p.rect=this.ui[pad].getBoundingClientRect();
    this.pointers.set(e.pointerId,p);
    this.node.setPointerCapture(e.pointerId);
    this.drag(e);e.preventDefault();
  }
  drag(e){
    e.stopPropagation();
    const p=this.pointers.get(e.pointerId);
    if(!p||p.kind==='brake')return;
    const x=e.clientX,y=e.clientY;
    if(p.kind==='tilt'){
      // Pull towards you for nose-up. Release returns the rate command to zero.
      this.tilt=radial21((x-p.x)/96,(p.y-y)/96);
    }else{
      const r=p.rect.width*.37;
      const dx=x-p.rect.left-p.rect.width/2,dy=y-p.rect.top-p.rect.height/2;
      const k=Math.min(1,r/(Math.hypot(dx,dy)||1));
      this[p.kind]=radial21(dx/r,dy/r);
      this.ui[p.kind].firstChild.style.transform='translate('+k*dx+'px,'+k*dy+'px)';
    }
  }
  up(e){
    e.stopPropagation();
    const p=this.pointers.get(e.pointerId);
    if(!p)return;
    if(p.rect)this.ui[p.kind].firstChild.style.transform='';
    if(p.kind!=='brake')this[p.kind]=null;
    this.pointers.delete(e.pointerId);
  }
  sync(s,paused){
    if(paused!==this.paused||s.mode!==this.mode||!!s.taken!==this.taken)this.reset();
    this.mode=s.mode;this.paused=paused;this.taken=!!s.taken;
  }
  read(s,dt,paused){
    this.sync(s,paused);
    if(paused||s.taken||s.mode!=='flying')return neutral22(paused);
    const held=k=>Number(this.keys.has(k));
    const fine=(held('ShiftLeft')||held('ShiftRight')) ? .25 : 1;
    const axis=(a,b,v=0)=>clamp(held(a)-held(b)+v)*fine;
    const cmd={forward:axis('KeyW','KeyS',this.move?.forward),right:axis('KeyD','KeyA',this.move?.right),
      turn:axis('KeyE','KeyQ',this.lift?.right),vertical:axis('KeyR','KeyF',this.lift?.forward),
      pitch:axis('ArrowDown','ArrowUp',this.tilt?.forward),roll:axis('ArrowRight','ArrowLeft',this.tilt?.right),
      brake:!!held('Space')||[...this.pointers.values()].some(p=>p.kind==='brake'),paused:false};
    if(this.throttle!==null){cmd.throttle=this.throttle;this.throttle=null;}
    return cmd;
  }
  draw(s,f,paused,enter,lang){
    const {node,ui,slider}=this,l=f.l;
    const focus=paused!==!ui.panel.hidden||node.hidden;
    this.sync(s,paused);
    hide(ui.live,paused);hide(ui.panel,!paused);hide(node,false);
    if(node.lang!==lang){
      node.lang=lang;node.setAttribute('aria-label',l.panel);
      slider.setAttribute('aria-label',l.power+' · '+l.manual);
      slider.title=l.manualHelp;
    }
    const touch=node.hasAttribute('data-touch');
    node.classList.toggle('p22-warn',f.alert);
    node.classList.toggle('p22-flight',f.flying);
    for(const el of this.labels)text(el,l[el.dataset.label]);
    const values={...f,angle:l.pitch+' '+f.pitch+'   '+l.roll+' '+f.bank,offset:f.nav.offset,
      motion:f.nav.motion,fuel:f.prop,command:l.command+' '+f.command,hover:l.hoverPower+' '+f.hover,
      wheels:l.gear+' '+f.gear,authority:l.guard+' '+f.guard,
      budget:f.reserve?l.reserve+' '+f.reserve:l.spent+' '+f.spent};
    for(const el of this.values)text(el,values[el.dataset.value]);
    if(paused){
      text(ui.kicker,f.site+'   /   '+l.paused+'   '+f.clock);
      text(ui.reading,[f.phase,l.agl+' '+f.agl,l.vertical+' '+f.vertical,l.drift+' '+f.drift,
        l.margin+' '+f.margin,l.fuel+' '+f.prop,f.reserve?l.reserve+' '+f.reserve:l.spent+' '+f.spent].join('   ·   '));
      const rows=ui.advice.children;
      text(rows[0],f.impact||(touch?l.touch:l.keys));text(rows[1],f.forecast||(touch?l.takeoverHelp:l.keyTilt));
      text(rows[2],f.flying?l.manualHelp:f.cue);
      text(ui['sheet footer span'],[l.target+'   '+f.target+'   '+f.nav.offset,f.hazard,
        f.flying?l.thrust+'   '+f.thrust:values.angle,f.flying?l.ballistic+'   '+f.eta:values.wheels].filter(Boolean).join('    /    '));
    }else{
      text(ui.help,f.impact||f.forecast||(touch?l.touch:l.keys));
      hide(ui.actions,!f.flying);hide(ui.terminal,f.flying);hide(ui.touch,!f.flying);
      const g=this.g;
      g.clearRect(0,0,224,224);
      plot22(g,f.nav,112,112,97);
      const disabled=!f.flying||s.taken;
      if(slider.disabled!==disabled)slider.disabled=disabled;
      if(this.throttle===null)slider.value=(100*f.cmd).toFixed(1);
      ui.rail.style.setProperty('--power',f.power);
      ui.rail.style.setProperty('--level',f.hover);
    }
    for(const b of this.buttons){
      const id=b.dataset.fly22,k=f.buttons[id],panel=ui.panel.contains(b);
      const terminal=ui.terminal.contains(b);
      if(paused!==panel||terminal&&f.flying||ui.actions.contains(b)&&!f.flying||
          (terminal||id==='test')&&k.disabled||id==='enter'&&!enter){
        hide(b,true);
        if(b.dataset.pilot22)delete b.dataset.pilot22;
        continue;
      }
      hide(b,false);
      if(b.dataset.pilot22!==id)b.dataset.pilot22=id;
      if(b.disabled!==k.disabled)b.disabled=k.disabled;
      const sub=b.querySelector('small');
      const caption=!sub&&id==='camera'?f.camera:k.name;
      text(b.querySelector('span'),caption);
      const title=k.name+(k.sub?' · '+k.sub:'');
      if(b.title!==title)b.title=title;
      if(sub)text(sub,k.sub);
      b.classList.toggle('p22-on',k.active&&!k.disabled);
      b.classList.toggle('p22-main',!!k.main);
      b.classList.toggle('p22-confirm',k.warn);
    }
    if(focus){
      (paused?node.querySelector('[data-pilot22=resume]'):node).focus({preventScroll:true});
      if(paused)ui.panel.scrollTop=0;
    }
  }
  dispose(){
    this.reset();this.controller.abort();
    this.node.remove();document.body.classList.remove('lunar22');
  }
}
