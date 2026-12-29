// Extend the surface overlay in place so that the same focus, keyboard,
// pointer and touch handlers keep exclusive ownership throughout a visit.
import {checks23,equipment23} from './cabin-ui23.js';

const style=`
#moon21 .h23-short{display:flex;gap:9px;align-items:center;flex-wrap:wrap;justify-content:flex-end}
#moon21 [data-hab23=open]{background:#113d45;color:var(--cool);border-color:#71cdba;min-height:48px;min-width:112px}
#moon21 .m21-sheet>[data-hab23=open]{width:100%;margin-top:12px}
#moon21 .h23-live{color:var(--cool);border-top:1px solid var(--edge);margin-top:8px;padding-top:7px;font-size:13px}
#moon21 .h23-warn{color:#ffab98}
#moon21 .h23-sheet{width:min(990px,100%);background:linear-gradient(142deg,#163248,#081926 54%);padding:17px 20px}
#moon21 .h23-sheet header{display:flex;gap:14px;justify-content:space-between;align-items:center}
#moon21 .h23-sheet header>div:first-child{border-left:4px solid var(--cool);padding-left:13px}
#moon21 .h23-sheet h2{font-size:24px;line-height:1.18}
#moon21 .h23-sheet .h23-nav{display:flex;gap:7px;flex-wrap:wrap}
#moon21 .h23-sheet dl{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));margin:14px 0 7px;
 background:#091b2999;border:1px solid #75b4ce42;border-radius:9px}
#moon21 .h23-sheet dl div{padding:7px 11px;min-width:0}
#moon21 .h23-sheet dt{font-size:12px;line-height:1.35;color:var(--dim)}
#moon21 .h23-sheet dd{margin:1px 0 0;color:var(--cool);font:700 16px/1.3 Consolas,"Ring CJK",monospace;overflow-wrap:anywhere}
#moon21 .h23-sheet .h23-warn dd{color:#ffab98}
#moon21 .h23-log{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;
 font-size:12px;color:var(--dim);margin-bottom:9px}
#moon21 .h23-log span:first-child{color:var(--ink)}
#moon21 .h23-sheet .m21-status{margin-block:8px 11px;line-height:1.25}
#moon21 .h23-actions{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:7px}
#moon21 .h23-actions button{align-items:flex-start;flex-direction:column;line-height:1.15;gap:4px;
 min-height:53px;padding:8px 12px;overflow-wrap:anywhere;touch-action:pan-y}
#moon21 .h23-actions button small{font-size:12px;color:var(--dim);font-weight:500}
#moon21 .h23-actions button:disabled{border-color:#31495a}
#moon21 .h23-actions button:disabled small{color:#8ca8ba}
#moon21 .h23-actions button.h23-risk:enabled{background:#402838;border-color:#b97274;color:#ffbaaa}
#moon21 .h23-actions button.h23-confirm:enabled{background:#59391c;color:#ffd38e;border-color:var(--warm)}
#moon21 .h23-check{display:flex;gap:7px 12px;align-items:center;justify-content:space-between;flex-wrap:wrap;
 margin:13px 0 8px;color:var(--dim);font-size:12px;padding-top:9px;border-top:1px solid var(--edge)}
#moon21 .h23-check strong{color:#ffaf97;text-transform:uppercase;letter-spacing:1px;font-size:12px}
#moon21 .h23-actions.h23-end{grid-template-columns:1fr 1fr 2fr;margin-top:10px;align-items:center}
#moon21 .h23-end button:enabled{background:#123b42;border-color:#72ceba;color:var(--cool)}
#moon21 .h23-end span{font-size:12px;color:var(--dim);padding-left:10px;line-height:1.55}
#moon21 .h23-end button>span{font-size:14px;padding:0;color:inherit;line-height:inherit}
#moon21.h23-in .m21-reach,#moon21.h23-in .m21-home,#moon21.h23-noTarget .m21-arrow,#moon21.h23-noTarget .m21-goal span{display:none}
#moon21.h23-in[data-touch] .m21-deck{bottom:var(--base);left:auto;right:var(--right);transform:none;
 max-width:calc(100% - 168px)}
@media(max-width:850px){
 #moon21 .h23-sheet{padding:13px 15px}
 #moon21 .h23-sheet dd{font-size:14px}
 #moon21 .h23-sheet dl div{padding:6px 7px}
 #moon21 .h23-sheet dt{font-size:11px}
 #moon21 .h23-actions button{padding:7px 9px}
}
@media(max-width:695px){
 #moon21 .h23-sheet header{flex-wrap:wrap;gap:8px}
 #moon21 .h23-nav{width:100%}
 #moon21 .h23-nav button{flex:1 1 auto}
 #moon21 .h23-sheet dl{grid-template-columns:repeat(3,minmax(0,1fr))}
 #moon21 .h23-actions,#moon21 .h23-actions.h23-end{grid-template-columns:repeat(2,minmax(0,1fr))}
 #moon21 .h23-end>span{grid-column:1/-1;padding:0}
 #moon21 .h23-short{flex-direction:column;align-items:stretch;gap:5px}
 #moon21 .h23-short button{min-width:0;padding:8px;font-size:12px}
 #moon21 .h23-short [data-hab23=open]{min-width:78px}
 #moon21 .h23-live{font-size:12px}
}
@media(max-width:520px){
 #moon21.h23-in .m21-nav{width:auto;display:flex;flex-wrap:wrap;justify-content:center}
 #moon21.h23-in .m21-nav button{flex:1 0 auto;max-width:100%}
 #moon21.h23-in .m21-nav .m21-goal{font-size:12px}
}
`;
const field=(e,s)=>{if(e.textContent!==s)e.textContent=s;};
const button=id=>'<button type="button" data-hab23="'+id+'"><span></span><small></small></button>';
const row=id=>'<button type="button" data-hab23="'+id+'"><span></span></button>';
const meter='<div><dt></dt><dd></dd></div>';
const template='<header><div><div class="m21-tag"></div><h2 id="h23-title"></h2></div><div class="h23-nav">'+
  row('close')+row('back')+'</div></header><dl>'+meter.repeat(12)+'</dl>'+
  '<div class="h23-log"><span></span><span></span></div><div class="m21-status" role="status"></div>'+
  '<div class="h23-actions">'+equipment23.map(button).join('')+'</div>'+
  '<div class="h23-check"><strong></strong><span></span></div>'+
  '<div class="h23-actions">'+checks23.map(button).join('')+'</div>'+
  '<div class="h23-actions h23-end">'+button('next')+button('shift')+'<span></span></div>';

export class HousingDesk23 {
  constructor(root){
    this.root=root;
    const panel=this.panel=root.querySelector('.m21-panel');
    this.normal=root.querySelector('.m21-sheet');
    const card=this.card=document.createElement('div');
    card.className='m21-sheet h23-sheet';card.hidden=true;
    card.innerHTML=template;
    panel.append(card);
    this.meters=card.querySelectorAll('dl div');
    this.controls=card.querySelectorAll('button');
    const menu=root.querySelector('.m21-field [data-eva21=menu]');
    const rack=this.rack=document.createElement('div');
    rack.className='h23-short';
    menu.replaceWith(rack);
    rack.append(menu);
    const open=this.open=document.createElement('button');
    open.type='button';open.dataset.hab23='open';
    const live=this.live=document.createElement('div');
    live.className='h23-live';
    root.querySelector('.m21-read').append(live);
    const sheet=document.createElement('style');sheet.textContent=style;root.append(sheet);
    card.querySelector('[data-hab23=back]').className='m21-main';
  }
  draw(f,paused){
    const p=f.hab;
    const show=!!p?.panel,last=!this.card.hidden;
    this.card.hidden=!show;this.normal.hidden=show;
    this.panel.setAttribute('aria-labelledby',show?'h23-title':'m21-title');
    this.root.classList.toggle('h23-in',!!p?.occupied);
    this.root.classList.toggle('h23-noTarget',!!p?.occupied&&!p.hasTarget);
    this.open.hidden=!p||show;
    this.live.hidden=!p?.occupied;
    if(!p)return;
    if(!show){
      const parent=paused?this.normal:this.rack;
      if(this.open.parentNode!==parent){
        if(paused)parent.querySelector('header').after(this.open);
        else parent.prepend(this.open);
      }
      field(this.open,p.t.housing);
      if(p.occupied){
        field(this.live,p.compact);
        this.live.classList.toggle('h23-warn',p.alert);
      }
      if(last&&paused)this.open.focus({preventScroll:true});
      return;
    }
    const q=s=>this.card.querySelector(s);
    const t=p.t;
    field(q('.m21-tag'),p.whereName+'  ·  '+p.health+'   /   '+f.labels.paused+'  ·  '+f.clock);
    field(q('h2'),t.title);
    field(q('.h23-check strong'),t.test);
    field(q('.h23-check span'),t.model);
    field(q('.h23-log span'),p.line);
    field(q('.h23-log span:last-child'),p.forecast||f.site);
    field(q('.m21-status'),p.notice||p.status);
    field(q('.h23-end>span'),p.stores+'   ·   '+p.losses);
    this.meters.forEach((cell,i)=>{
      const {label,value,alert}=p.meters[i];
      field(cell.firstChild,label);field(cell.lastChild,value);
      cell.classList.toggle('h23-warn',alert);
    });
    for(const el of this.controls){
      const id=el.dataset.hab23,b=p.buttons[id];
      field(el.firstChild,(id==='close'?'B   ':'')+b.name);
      if(b.sub)field(el.lastChild,b.sub);
      el.disabled=b.disabled;
      el.classList.toggle('h23-risk',b.danger);
      el.classList.toggle('h23-confirm',b.confirm);
    }
    if(!last){
      this.panel.scrollTop=0;q('[data-hab23=back]').focus({preventScroll:true});
    }
  }
}
