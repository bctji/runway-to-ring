// Edition 09. A hold control for the two loop starts only. No time or
// attitude changes and no latch. The same LoopPractice gate applies to
// the stick, keyboard and this physical button. MIT.

const blocked = 'body.first,body.clear,body.walking,body.impact,body.ended,body.replay,body.replaying,body.filming,'+
  '#scenes.shown,#help.shown,#sticks.shown,#score.shown,#buttons.open,dialog[open]:not(#languages20)';
function obscured(ctx) {
  return document.hidden || ctx.xr?.active || ctx.state?.skipping || ctx.state?.warp===0 || ctx.state?.held ||
    ctx.front?.first || ctx.atlas?.box?.open || ctx.cinema?.playing || ctx.replay?.playing ||
    ctx.autoland?.film?.on || ctx.walk?.v?.on || ctx.sonic?.active || ctx.direct07?.active ||
    ctx.cruise?.active || ctx.padGuide?.active || document.querySelector(blocked);
}

const css=`
#loop-ready09 {
 position:absolute; z-index:4; left:50%; bottom:clamp(94px,15vh,180px); transform:translateX(-50%);
 width:min(492px,calc(100% - var(--edge-l,12px) - var(--edge-r,12px) - 26px));
 display:grid; grid-template-columns:auto minmax(0,1fr); align-items:center; gap:9px 15px;
 padding:16px 18px; box-sizing:border-box; color:#f4f9ff; background:linear-gradient(116deg,#10283df5,#071421f7);
 border:1px solid #90cef775; border-radius:15px; box-shadow:0 15px 46px #0311205e,0 2px 7px #0207143d;
 font:14px/1.4 var(--sans,system-ui); font-variant-numeric:tabular-nums; pointer-events:none;
}
#loop-ready09[hidden],#loop-ready09 [hidden]{display:none!important}
#loop-ready09 *{box-sizing:border-box}
#loop-ready09 .loop09-icon{width:52px;height:52px;grid-row:span 2;align-self:start}
#loop-ready09 .loop09-head{display:flex;align-items:center;gap:9px;
 font:600 11px/1.25 var(--mono,monospace);letter-spacing:1px;text-transform:uppercase;color:#b1cfe5}
#loop-ready09 .loop09-flag{display:inline-flex;align-items:center;gap:6px;color:#84f3cf}
#loop-ready09 .loop09-flag::before{content:'';border-radius:50%;width:7px;height:7px;background:currentColor;box-shadow:0 0 10px #84f3cf85}
#loop-ready09[data-low=true] .loop09-flag{color:#ffcd8b}
#loop-ready09 .loop09-meter{margin-left:auto;letter-spacing:.25px;color:#e8f3ff;white-space:nowrap}
#loop-ready09 h2{margin:0;font:650 24px/1.1 var(--sans,system-ui);letter-spacing:-.65px}
#loop-ready09 .loop09-actions{grid-column:1/-1;display:flex;align-items:center;justify-content:space-between;gap:16px;margin-top:4px}
#loop-ready09 p{margin:0;max-width:265px;font-size:13px;color:#d1e2f2;line-height:1.55}
#loop-ready09 kbd{display:inline-block;padding:1px 5px;font:600 12px/1.18 var(--mono,monospace);color:#fff;
 border:1px solid #96bed37a;border-bottom-width:2px;border-radius:4px;background:#233d52}
#loop-ready09 button{display:inline-flex;gap:8px;align-items:center;justify-content:center;flex:none;
 padding:10px 15px;min-height:44px;border:1px solid #ffdf99;border-radius:8px;cursor:pointer;
 background:#ffc46f;color:#152131;font:700 14px/1.15 var(--sans,system-ui);pointer-events:auto;
 touch-action:none;-webkit-touch-callout:none;user-select:none;-webkit-user-select:none}
@media(min-width:576px) and (min-height:377px){#loop-ready09 .loop09-next{display:block}}
#loop-ready09 button:hover{background:#ffda96}
#loop-ready09 button:active{background:#ffb765}
#loop-ready09 button:focus-visible{outline:3px solid #95e3ff;outline-offset:3px}
#loop-ready09 button svg{width:17px;height:17px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
@media(pointer:coarse) and (orientation:portrait){
 #loop-ready09{bottom:max(calc(var(--edge-b,12px) + 174px),24vh)}
}
@media(max-width:575px){
 #loop-ready09{padding:13px 14px;gap:7px 10px;border-radius:12px}
 #loop-ready09 .loop09-icon{width:39px;height:39px}
 #loop-ready09 .loop09-head{font-size:10px;gap:6px;letter-spacing:.55px}
 #loop-ready09 h2{font-size:21px}
 #loop-ready09 .loop09-actions{flex-direction:column;gap:10px;align-items:stretch}
 #loop-ready09 p{font-size:12px;max-width:none;text-align:center}
 #loop-ready09 .loop09-meter{display:none}
}
@media(max-height:510px){
 #loop-ready09{bottom:clamp(85px,24vh,120px);padding:11px 14px;gap:5px 11px}
 #loop-ready09 .loop09-icon{width:40px;height:40px}
 #loop-ready09 h2{font-size:20px}
 #loop-ready09 p{font-size:12px}
 #loop-ready09 .loop09-actions{gap:8px}
 #loop-ready09 button{min-height:40px;padding:9px 12px}
}
@media(pointer:coarse) and (orientation:landscape){
 #loop-ready09{bottom:calc(var(--edge-b,12px) + 100px);max-width:calc(100vw - 226px);
 left:calc(50% + 41px)}
}
@media(pointer:fine) and (min-width:780px){
 body.controls-open #loop-ready09{left:calc(50% - 116px)}
}
@media(max-width:780px){body.controls-open #loop-ready09{display:none}}
@media(max-width:370px),(max-height:350px){
 #loop-ready09 .loop09-icon{display:none}
 #loop-ready09{grid-template-columns:minmax(0,1fr)}
 #loop-ready09 h2{font-size:19px}
}
@media(pointer:coarse) and (orientation:landscape) and (max-height:376px),
      (pointer:coarse) and (orientation:landscape) and (min-width:780px) and (max-height:570px) {
 #loop-ready09{grid-template-columns:minmax(0,1fr) auto;padding:8px 11px;gap:4px 8px;bottom:calc(var(--edge-b,12px) + 96px)}
 #loop-ready09 .loop09-icon,#loop-ready09 .loop09-meter{display:none}
 #loop-ready09 .loop09-head{font-size:10px;grid-column:1}
 #loop-ready09 h2{font-size:17px;grid-column:1}
 #loop-ready09 .loop09-actions{display:contents}
 #loop-ready09 button{grid-row:1/3;grid-column:2;font-size:13px}
 #loop-ready09 p{font-size:11px;max-width:none;grid-column:1/-1;text-align:left}
 #loop-ready09 .loop09-next{display:inline}
}
/* A wide phone has space between the readouts and the sound control.
   Leave its center open for the aircraft and its bottom for both thumbs. */
@media(pointer:coarse) and (orientation:landscape) and (min-width:780px) and (max-height:570px){
 #loop-ready09{top:calc(var(--edge-t,10px) + 58px);bottom:auto;left:calc(50% + 65px);
   max-width:min(462px,calc(100vw - 410px))}
}
`;

const mark=`<svg class="loop09-icon" aria-hidden="true" viewBox="0 0 56 56" fill="none">
  <circle cx="28" cy="28" r="27" fill="#132f46" stroke="#6493b8" stroke-opacity=".6"/>
  <path d="M6 39Q23 45 34 37C47 28 40 13 29 13S9 25 21 36Q29 43 43 40" stroke="#9bdbff" stroke-width="2.2" stroke-linecap="round"/>
  <path d="M30 8l-8 5 8 4-1-4z" fill="#ffc46f"/><path d="M36 35l13 4-11 7 1-5z" fill="#ffc46f"/>
</svg>`;
const arrow=`<svg aria-hidden="true" viewBox="0 0 20 20"><path d="M10 3v13m-6-6 6 6 6-6"/></svg>`;

export class LoopReady09 {
  constructor(ctx,lesson) {
    this.ctx=ctx;
    this.lesson=lesson;
    this.life=new AbortController();
    this.press=this.applied=null;
    this.host=document.getElementById('hud')||document.body;
    if(!document.getElementById('loop-style09')){
      const style=document.createElement('style');
      style.id='loop-style09';style.textContent=css;
      document.head.append(style);
    }
    const el=this.root=document.createElement('section');
    el.id='loop-ready09';el.hidden=true;el.setAttribute('aria-labelledby','loop-title09');
    el.innerHTML=mark+`<div class="loop09-head">
      <span class="loop09-flag"></span><span>${lesson.repeat?'Assisted loops':'Ring loop'}</span>
      <span class="loop09-meter"></span></div>
      <h2 id="loop-title09" aria-live="polite"></h2>
      <div class="loop09-actions"><p id="loop-hint09"></p>
        <button id="loop-pull09" type="button" aria-describedby="loop-hint09">${arrow}Hold to pull</button>
        <button id="loop-power09" type="button" hidden>Full power</button>
      </div>`;
    this.host.append(el);
    const find=key=>el.querySelector(key);
    this.title=find('h2');this.badge=find('.loop09-flag');this.power=find('#loop-power09');
    this.pull=find('#loop-pull09');this.hint=find('p');this.meter=find('.loop09-meter');
    const on=(target,type,fn,capture=false)=>target.addEventListener(type,fn,{capture,signal:this.life.signal});
    const release=e=>{
      if(this.press?.id===e.pointerId)this.release();
    };
    on(this.pull,'pointerdown',e=>{
      if(e.button!==0||e.isPrimary===false||this.press||!this.canPull())return;
      e.stopPropagation();e.preventDefault();
      // Keep capture on a permanent host, since the prompt disappears at
      // the first accepted pull. Releasing anywhere still ends the request.
      try{this.host.setPointerCapture(e.pointerId);}catch{return;}
      this.press={id:e.pointerId};
    });
    on(this.pull,'contextmenu',e=>e.preventDefault());
    on(this.pull,'keydown',e=>{
      if(![' ','Enter'].includes(e.key))return;
      e.preventDefault();e.stopPropagation();
      if(!e.repeat&&!this.press&&this.canPull())this.press={key:e.key};
    });
    on(this.power,'click',e=>{
      e.stopPropagation();
      if(!this.power.hidden&&this.canShow())ctx.input.commands.push('full');
      this.power.blur();
    });
    for(const ev of ['pointerup','pointercancel'])on(window,ev,release,true);
    on(this.host,'lostpointercapture',release);
    on(window,'pointermove',e=>{if(e.pointerType==='mouse'&&!(e.buttons&1))release(e);},true);
    on(window,'keyup',e=>{if(this.press?.key===e.key)this.release();},true);
    on(window,'blur',()=>this.suspend());
    on(window,'pagehide',()=>this.suspend());
    on(document,'visibilitychange',()=>{if(document.hidden)this.suspend();});
  }

  allowed(){
    return !this.life.signal.aborted && this.ctx.loopPractice===this.lesson &&
      this.lesson.available(this.ctx) && !this.lesson.aborted && !obscured(this.ctx);
  }

  canShow(){return this.lesson.ready&&!this.root.hidden&&this.allowed();}
  canPull(){return this.canShow()&&!this.pull.hidden&&this.lesson.powerReady(this.ctx.input.hands);}

  poll(){
    // Input.poll (or the XR controller) has just replaced the old axes.
    this.applied=null;
    if(!this.allowed()){this.suspend();return;}
    const h=this.ctx.input.hands;
    if(this.lesson.ready){
      const low=!this.lesson.powerReady(h);
      if(low || this.lesson.otherStart(h))this.release();
      if(this.low!==low){
        this.low=low;this.root.dataset.low=String(low);
        this.badge.textContent=low?'Waiting':'Ready';
        this.title.textContent=low?'Set the lever to full':'Pull back to begin';
        this.hint.innerHTML=low?'Press <kbd>Z</kbd> or move the throttle fully forward.':
          'Hold <kbd>S</kbd> or pull the stick fully back. <span class="loop09-next">'+
          (this.lesson.repeat?'Keep holding for more loops.':'Release on cue.')+'</span>';
        this.pull.hidden=low;this.power.hidden=!low;
      }
      const pct=Math.floor(100*h.throttle);
      if(this.pct!==pct){
        this.pct=pct;this.meter.textContent='Lever '+pct+'%';
      }
      this.root.hidden=false;
    }
    if(this.press){
      const base=h.pitch;
      h.pitch=Math.min(1,base+1);
      this.applied={h,base,pitch:h.pitch};
    }
  }

  dismiss(){
    this.root.hidden=true;
    if(!this.press)this.dispose();
  }

  release(){
    const press=this.press,old=this.applied;
    this.press=this.applied=null;
    if(old&&old.h.pitch===old.pitch)old.h.pitch=old.base;
    if(press?.id!==undefined&&this.host.hasPointerCapture?.(press.id))this.host.releasePointerCapture(press.id);
    if(!this.lesson.ready)this.dispose();
  }

  suspend(){this.root.hidden=true;this.release();}

  dispose(){
    if(this.life.signal.aborted)return;
    this.life.abort();
    this.release();
    this.root.remove();
  }
}
