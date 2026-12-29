// Extend the existing paused walk, including the moving cabin. Opening this
// control never changes location or asks a second visitor to stand in.
import {w29} from './words29.js';

export class BranchControls29{
  constructor(branch,panel){
    this.branch=branch;
    this.panel=panel;this.paused=false;
    const button=(key,parent,act)=>{
      const el=document.createElement('button');
      el.hidden=true;el.type='button';el.dataset.branch29=key;
      el.addEventListener('pointerdown',e=>e.stopPropagation());
      el.addEventListener('click',e=>{e.stopPropagation();el.blur();act()});
      parent.append(el);
      return el
    };
    const style=document.createElement('style');
    style.textContent=
      '#pause29{position:fixed;z-index:8;right:14px;top:clamp(72px,16vh,120px);padding:10px 14px;max-width:min(300px,54vw);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;pointer-events:auto;background:#061b2fe8;border:1px solid #77b8c9;border-radius:10px;color:#c2f9e9;font:600 clamp(12px,1.2vw,16px)/1.25 system-ui,sans-serif}'+
      'body.walking:has(#choice26 [data-branch29="original"]:not([hidden])) :is(#say,#top){display:none}'+
      '#pause29:focus-visible,#pause29:hover{outline:2px solid #ffcf83;outline-offset:2px}'+
      '#pause29[hidden],#choice26 [data-branch29][hidden],body:not(.walking) #pause29,body:is(.district24,.clear,.first,.walk-reading) #pause29,body:has(dialog[open],#help.shown,#sticks.shown,#scenes.shown) #pause29{display:none}';
    document.head.append(style);
    this.pause=button('pause',document.body,()=>this.toggle());
    this.pause.id='pause29';
    this.original=button('original',panel.el,()=>{
      if(this.eligible&&this.panel.route.paused&&!branch.original())
        this.original.textContent=w29(branch.issue)
    });
    window.addEventListener('keydown',e=>{
      if(e.code!=='KeyB'||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey||!this.eligible||
         e.target?.closest?.('input,textarea,select,dialog,[contenteditable]'))return;
      e.preventDefault();e.stopImmediatePropagation();
      if(!e.repeat)this.toggle()
    },true)
  }
  get eligible(){
    const f=this.branch.f,c=f.ctx,v=c.walk?.v;
    return this.branch.active&&!this.branch.switching&&f.active&&v?.on&&!c.home24?.active&&
      !c.xr?.active&&!v.readingOn&&!v.eva?.active&&!c.advice25?.active&&!this.panel.covered
  }
  clear(){
    const c=this.branch.f.ctx,v=c.walk.v;
    v.debt=0;v.pressed?.clear();v.useHeld=v.usePulse=v.jumpTap=false;
    v.wind=null;v.throwAt=0;v.hudNext=0;
    c.input.held.clear();c.input.commands.length=0;c.input.pads?.letGo?.()
  }
  toggle(){
    if(!this.eligible)return;
    const route=this.panel.route,f=this.branch.f;
    route.paused=!route.paused;
    if(route.paused){
      if(document.pointerLockElement)document.exitPointerLock();
      f.beacon?.quiet();f.keep()
    }
    this.paint()
  }
  paint(){
    const active=!!this.eligible,paused=active&&this.panel.route.paused;
    if(paused!==this.paused){
      if(active)this.clear();
      if(paused){this.original.textContent=w29('original');this.panel.paint()}
      else if(this.paused)this.panel.hide();
      this.paused=paused
    }
    this.original.hidden=!paused;
    this.pause.hidden=!active||paused;
    if(active&&!paused){
      const label=(this.branch.f.ctx.hud?.touch?'':'B   ')+w29('pause')+'  ·  '+this.branch.active.name;
      if(this.pause.textContent!==label)this.pause.textContent=label
    }
  }
}
