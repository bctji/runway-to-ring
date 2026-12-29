// Earth–Moon flight deck. The same action ids and interlocks serve the headset. MIT.
const theme=`
#moon19,#m19-hud,#m19-map{position:fixed;z-index:17;color:#f2f7fb;box-sizing:border-box;font:14px/1.35 system-ui,sans-serif;text-align:left;--ink:#aad1df;--sea:#80e5ce;--sun:#ffcd70;--hair:#344e63;--glass:#0b1b29f7}
#moon19[hidden],#m19-map[hidden],#m19-hud[hidden],#moon-tab[hidden],#moon-intro[hidden],body.first #moon19,body:has(dialog[open]) #moon19,body:has(dialog[open]) #m19-hud,body:has(dialog[open]) #m19-map,body.lunar19>#hud,body.lunar19>#equipment12,body.lunar19>#port17{display:none!important}
body.lunar19> :not(#view,#shutter29,#pilot22,#moon21,#moon19,#m19-hud,#m19-map,dialog,style,script){visibility:hidden!important}
#moon-tab,#moon-intro{color:#9ce8df!important}
#moon19{width:min(365px,calc(100vw - 28px));top:77px;right:16px;max-height:calc(100dvh - 95px);overflow:auto;overscroll-behavior:contain;padding:18px 17px 14px;background:linear-gradient(160deg,#132f43f7,var(--glass) 58%);border:1px solid #7391a66b;box-shadow:0 14px 42px #0006;border-radius:15px;pointer-events:auto}
body.lunar19 #moon19{top:18px;max-height:calc(100dvh - 36px)}
#moon19 *{box-sizing:border-box}
#moon19 :is(h2,p,dl,dd){margin:0}
#moon19 header,#moon19 .pair19{display:flex;align-items:center;justify-content:space-between;gap:9px}
#moon19 header,#m19-hud b,#moon19 dt{font:600 12px/1.2 Consolas,monospace;letter-spacing:1px;color:var(--sea);text-transform:uppercase}
#moon19 h2{font-size:24px;line-height:1.1;letter-spacing:-.6px;margin:1px 0 16px}
#moon19 dl{display:grid;grid-template-columns:1fr 1fr;gap:12px 8px;border-block:1px solid var(--hair);padding:14px 0}
#moon19 dt{color:var(--ink);font-size:11px}
#moon19 dd,#m19-hud span{color:white;font:600 18px/1.4 Consolas,monospace;font-variant-numeric:tabular-nums}
#moon19 p{color:#d6e5eb;min-height:2.8em;margin:13px 0;line-height:1.45}
#moon19 .grid19{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px}
#moon19 button,#m19-hud button{display:block;position:relative;color:#f1f7fa;cursor:pointer;font:600 14px/1.2 system-ui,sans-serif;background:#183449;border:1px solid #3d5e72;border-radius:8px;padding:9px 10px;min-width:0;text-align:left}
#moon19 button small{display:block;color:var(--ink);font-size:12px;font-weight:500;margin-top:4px}
#moon19 button.chosen{border-color:#74d4bf;background:#163f47;color:#b6f9ec}
#moon19 button.main19:enabled,#m19-hud button.main19{background:var(--sun);border-color:var(--sun);color:#142231}
#moon19 button.main19:enabled small{color:#41505b}
#moon19 button:disabled{opacity:.54;cursor:default}
#moon19 button.chosen:disabled{opacity:1}
#moon19 button:enabled:hover,#m19-hud button:enabled:hover{border-color:white;filter:brightness(1.12)}
#moon19 button[data-moon=end]{color:#ffb9ac}
#moon19 header button{padding:4px 9px;font-size:16px}#moon19 #m19-enter{font-size:13px;margin-left:auto}#moon19 #m19-enter[hidden],#m19-hud button[hidden]{display:none}
#moon19 details{border-top:1px solid var(--hair);margin-top:12px;padding-top:10px}
#moon19 summary{color:var(--ink);cursor:pointer;font-weight:600;font-size:13px}
#moon19 details div{margin-top:9px}
#moon19 footer{font-size:12px;line-height:1.45;color:#a6bdcc;margin-top:11px}
#m19-hud{top:18px;left:18px;padding:11px 14px;background:#0a1b28e8;border-radius:10px;border:1px solid var(--hair);display:flex;gap:12px;align-items:center;max-width:calc(100vw - 36px);pointer-events:auto;flex-wrap:wrap}
#m19-hud b{display:block}
#m19-hud span{font-size:15px}
#m19-map{width:min(calc(100vw - 425px),145vh);aspect-ratio:12/7;left:20px;top:50%;transform:translateY(-50%);pointer-events:none;box-shadow:0 14px 40px #0008;border:1px solid var(--hair);border-radius:13px;z-index:16}
#m19-map.big19{width:min(calc(100vw - 40px),135vh);left:50%;top:55%;transform:translate(-50%,-50%)}
@media(max-width:880px){#moon19{top:58px;max-height:calc(100dvh - 66px);right:10px;padding:12px}#moon19 h2{font-size:20px}#moon19 button{font-size:13px}#moon-tab{padding:6px!important;font-size:12px!important}#m19-hud{left:8px;top:8px;gap:8px;padding:9px}#m19-hud span{font-size:13px}#m19-map{width:calc(100vw - 24px);left:12px;top:32%}body.has-chart19 #moon19{top:59%;max-height:40dvh;width:calc(100vw - 20px)}}
`;
const $=id=>document.getElementById(id);
const label=(e,s)=>{if(e.textContent!==s)e.textContent=s;};
export class LunarDesk19{
 constructor(op,params){
   this.op=op;this.now=-1;
   const style=document.createElement('style');style.textContent=theme;document.head.append(style);
   this.trigger=$('moon-tab');this.trigger.onclick=()=>op.show(!op.open);
   const intro=$('moon-intro');intro.hidden=false;intro.onclick=()=>op.fresh();
   const el=this.el=document.createElement('aside');el.id='moon19';el.hidden=true;
   el.setAttribute('aria-label','Lunar flight');
   el.innerHTML='<header><span></span><button type="button" id="m19-enter" hidden>Enter VR</button><button type="button" data-moon="collapse" aria-label="Fold flight plan">−</button></header><h2></h2><dl>'+
    '<div><dt></dt><dd></dd></div>'.repeat(4)+'</dl><p role="status"></p><div class="grid19" id="m19-main"></div><details><summary>Options &amp; flight tests</summary><div class="grid19" id="m19-options"></div></details><footer></footer>';
   this.hud=document.createElement('aside');this.hud.id='m19-hud';this.hud.hidden=true;
   this.hud.innerHTML='<div><b></b><span></span></div><button data-moon="eva21" class="main19" hidden></button><button data-moon="run" class="main19">Play</button><button data-moon="next">Next</button><button data-moon="camera">View</button><button data-moon="expand">Flight plan</button>';
   this.map=document.createElement('canvas');this.map.id='m19-map';this.map.hidden=true;this.map.width=1440;this.map.height=840;
   document.body.append(el,this.map,this.hud);
   for(const node of [el,this.hud]){
     for(const ev of ['pointerdown','wheel','mousedown'])node.addEventListener(ev,e=>e.stopPropagation());
     node.addEventListener('click',ev=>{
       ev.stopPropagation();
       const button=ev.target.closest('button[data-moon]');if(!button||button.disabled)return;
       this.press(button.dataset.moon);button.blur();
     });
   }
   this.enter=$('m19-enter');
   this.enter.onclick=()=>{if(!op.ctx.xr?.busy&&!op.ctx.xr?.active)op.ctx.xr?.start();};
   this.fields=Array.from(el.querySelectorAll('dt,dd'));
   this.keys=new Map();
   this.links={run:'Space',camera:'V',next:'N',map:'M'};
   const key=e=>{
     if(!op.m.owns||op.ctx.pilot22?.active||op.ctx.moon21?.active||op.ctx.xr?.active||e.ctrlKey||e.metaKey||e.altKey||document.querySelector('dialog[open]'))return;
     if(e.key==='Tab'||['Enter',' '].includes(e.key)&&e.target.closest('button,summary'))return;
     e.preventDefault();e.stopImmediatePropagation();
     if(e.type!=='keydown'||e.repeat)return;
     const id={v:'camera',m:'map',' ':'run',n:'next',escape:op.open?'collapse':'expand'}[e.key.toLowerCase()];
     if(id)this.press(id);
   };
   window.addEventListener('keydown',key,true);window.addEventListener('keyup',key,true);
   document.addEventListener('visibilitychange',()=>{if(document.hidden)op.interrupt();});
   if(params.has('moon')&&!params.has('vr'))op.fresh(['land','orbit'].includes(params.get('moon'))?params.get('moon'):'free');
 }
 press(id){
   const op=this.op;
   if(op.lab22&&id==='collapse')op.act('nav-close');
   else if(['collapse','expand'].includes(id))op.show(id==='expand');
   else{
     op.act(id);
     if(op.lastOK&&id==='camera'&&op.m.camera!=='chart')op.show(false);
     if(op.m.owns&&(op.m.confirm||op.m.lost||op.m.result.done))op.show();
   }
   this.now=-1;
 }
 update(now,immersive){
   const {op,el,hud,map,trigger}=this,{m,ctx:c}=op;
   const live=m.owns,block=immersive||c.xr?.active||!!c.front?.first||!!c.walk?.v?.on||!!c.cinema?.playing||!!c.replay?.playing||!!c.autoland?.film?.on||c.direct07?.active;
   if(c.port17.open&&!live)op.show(false);
   const chart=!!op.lab22||(live?m.camera==='chart':op.open&&op.review);
   document.body.classList.toggle('lunar19',live);
   document.body.classList.toggle('has-chart19',!!chart&&!block);
   trigger.hidden=block||live;trigger.setAttribute('aria-expanded',String(op.open));
   if(!op.open&&live&&(m.result.done||m.lost)&&!this.done)op.show();
   this.done=live&&(m.result.done||m.lost);
   el.hidden=block||!op.open;map.hidden=block||!chart;hud.hidden=block||!live||op.open;
   if(block||(!live&&!op.open)||this.now>0&&now-this.now<90&&this.live===live&&this.stage===m.staging)return;
   this.now=now;this.live=live;this.stage=m.staging;
   const p=op.panel();
   this.enter.hidden=!c.xr?.button||c.xr.button.disabled||!m.ctxReady&&!m.owns;
   this.enter.disabled=!!c.xr?.busy;
   if(!map.hidden){map.classList.toggle('big19',!op.open);op.chart(map.getContext('2d'),1440,840);}
   if(!hud.hidden){
     label(hud.querySelector('b'),p.title+'  /  '+m.camera);
     label(hud.querySelector('span'),p.heads[0][1]+' · '+p.heads[1][1]+' · '+p.heads[2][1]);
     const outside=p.keys.find(k=>k.id==='eva21');
     const hatch=hud.querySelector('[data-moon=eva21]');
     hatch.hidden=!outside?.enabled;if(outside)label(hatch,outside.name);
     label(hud.querySelector('[data-moon=run]'),m.running?'Pause':'Play');
     for(const k of ['run','next'])hud.querySelector('[data-moon='+k+']').hidden=m.result.done;
     return;
   }
   label(el.querySelector('header span'),'LUNAR   /   '+p.sub);
   label(el.querySelector('h2'),p.title);
   p.heads.flat().forEach((v,i)=>label(this.fields[i],v));
   label(el.querySelector('p'),p.note);
   const old=new Set(this.keys.keys());
   let options=0;
   for(const k of p.keys){
     const opt=['end','bias','correct','brake',...(live?['free','land','orbit','site']:[])].includes(k.id);
     const lane=$(opt?'m19-options':'m19-main');
     if(opt)options++;
     let b=this.keys.get(k.id);
     if(!b){
       b=document.createElement('button');b.type='button';b.dataset.moon=k.id;
       b.innerHTML='<span></span><small></small>';
       if(this.links[k.id])b.title=this.links[k.id];
       this.keys.set(k.id,b);
     }
     if(b.parentNode!==lane)lane.append(b);
     old.delete(k.id);b.disabled=!k.enabled;
     b.className=k.primary?'main19':k.name.startsWith('✓')?'chosen':'';
     label(b.firstChild,k.name);label(b.lastChild,k.sub);
   }
   for(const id of old){this.keys.get(id).remove();this.keys.delete(id);}
   el.querySelector('details').hidden=options===0;
   label(el.querySelector('footer'),op.lab22?p.note:live?'Space to play or pause · N next event · V camera · M chart. Crew flies a planar transfer.':
     m.returning?'Earth entry preserves the return speed and aligns the approach with Dallas.':
     m.fueling||m.departing?'All burns, deliveries and refueling use the flight clock.':
     (m.route==='land'?'Full load · measured peak thrust 99.91%. ':'')+'Planar transfer. The crew checks fuel again after lift-off. Earth return aligns with the Dallas entry corridor.');
 }
}
