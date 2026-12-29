// Boarding is intentional. Both destinations remain available without a
// pointer lock, a keyboard, a touch screen or a change of walking mode. MIT.
import {words26} from './journey26-words.js';
import {onChange} from './i18n/registry.js';
const cover26='#help.shown,#sticks.shown,#scenes.shown,dialog[open]';
import {w24} from './district24-words.js';
export class JourneyPanel26{
  get covered(){return !this.route.ctx.xr?.active&&!!document.querySelector(cover26)}
  constructor(route){
    this.route=route;
    const c=route.ctx,el=this.el=document.createElement('aside');
    const style=document.createElement('style');
    style.textContent=`
    #choice26{position:fixed;z-index:9;left:50%;transform:translateX(-50%);bottom:clamp(82px,16vh,182px);
      color:#ebf7ff;display:flex;gap:9px;justify-content:center;max-width:95vw;pointer-events:auto}
    #choice26 button{background:#091d2ef5;border:1px solid #92bbcb9c;border-radius:9px;
      color:inherit;min-height:48px;font:600 clamp(12px,1.7vw,17px)/1.15 system-ui;padding:10px 18px;
      box-shadow:0 4px 16px #00131e66;cursor:pointer}
    #choice26 button:first-child{color:#061d27;border-color:#b2ffe7;background:#94f0d5}
    #choice26 button:focus-visible,#choice26 button:hover{outline:2px solid #ffcf83;outline-offset:2px}
    body:has(${cover26}) #choice26,#choice26[hidden],body.clear #choice26,body.district24 #choice26,body:not(.walking) #choice26{display:none}
    `;
    document.head.append(style);el.id='choice26';el.hidden=true;
    const intro=document.getElementById('journey-intro');
    if(intro){
      intro.hidden=false;intro.onclick=()=>c.home24.open('journey',true);
      const update=()=>{intro.lastChild.textContent=words26().start};
      onChange(update);update()
    }
    this.buttons=[0,1].map(i=>{
      const b=document.createElement('button');b.type='button';el.append(b);
      b.onclick=()=>{b.blur();if(c.xr?.active||this.covered)return;
        if(route.busy||route.paused&&c.ferry27?.active)route.paused=false;
        else if(!route.cycle(c.walk.v))route.choose(c.walk.v,i)
      };
      return b
    });
    for(const t of ['pointerdown','click','touchstart'])el.addEventListener(t,e=>e.stopPropagation());
    document.body.append(el);
    window.addEventListener('keydown',e=>{
      if(c.xr?.active||e.altKey||e.metaKey||e.ctrlKey||e.repeat||c.home24?.active||route.locked||
         document.querySelector('dialog[open]')||e.target?.closest?.('input,select,textarea'))return;
      if((route.busy||c.ferry27?.active)&&e.code==='KeyE'&&route.paused)route.paused=false;
      else if(e.code==='KeyQ'){
        if(route.choices(c.walk.v).length)route.choose(c.walk.v,1);
        else if(!route.cycle(c.walk.v))return
      }
      else return;
      e.stopImmediatePropagation();e.preventDefault();
    },true);
    const hold=()=>{
      const away=c.walk?.v?.on&&!c.home24?.active&&c.ferry27?.active;
      if((route.busy||away)&&!c.xr?.active){
        if(away){c.walk.v.debt=0;c.ferry27.beacon?.quiet();c.ferry27.keep()}
        route.paused=true;this.paint()
      }
    };
    window.addEventListener('blur',hold);document.addEventListener('visibilitychange',()=>{if(document.hidden)hold()});
  }
  hide(){this.el.hidden=true}
  paint(q){
    const {route:r,el,buttons}=this;
    const paused=r.paused&&(r.busy||r.ctx.ferry27?.active);
    if(r.ctx.xr?.active||!paused&&!q?.platform&&!q?.inspect){this.hide();return}
    const w=words26();el.hidden=false;
    buttons[1].hidden=paused||!!q?.inspect;
    if(!paused&&q?.inspect){
      if(buttons[0].textContent!==q.readout)buttons[0].textContent=q.readout;
      return
    }
    for(const i of paused?[0]:[0,1]){
      const label=paused?(r.busy?w.resume:w24('resume')):w[q.choices[i]],s=(r.ctx.hud?.touch?'':i?'Q    ':'E    ')+label;
      if(buttons[i].textContent!==s)buttons[i].textContent=s;
    }
  }
}
