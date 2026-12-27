// Web 07 optional DFW to Pad 2 director. This panel requests commands only.
// The director stays independent of the camera, button visibility and pointer.
import {modeNames,keyNames,inMotion} from './journey07.js';
const css=`
#guide07 { position:absolute; z-index:6; left:var(--edge-l); bottom:var(--edge-b); pointer-events:auto; font:14px/1.4 var(--sans); color:#eff8ff }
#guide07 [hidden], #guide07[hidden], body:is(.first,.clear,.walking,.impact,.replaying,.filming,.cruising,.ended) #guide07,
body:has(#scenes.shown,#help.shown,#sticks.shown,#score.shown,#buttons.open) #guide07 { display:none!important }
#guide07 * { box-sizing:border-box }
#guide07 button { display:inline-flex; min-height:36px; color:inherit; align-items:center; justify-content:center; gap:7px; border:1px solid #b6d4ff4d; background:#0a1c29ee; border-radius:6px; padding:6px 11px; font:600 13px/1.25 var(--sans); cursor:pointer }
#guide07 button:hover { background:#21465f; border-color:#abd9ff }
#guide07 button:focus-visible { outline:2px solid #ffcf7c; outline-offset:2px }
#guide07 button.main { background:#ffc26c; color:#141c27; border-color:transparent }
#guide07 button.main:hover { background:#ffdb9e }
#guide07[data-ready=true] { top:50%; bottom:auto; left:clamp(12px,5vw,96px); transform:translateY(-50%); max-width:min(394px,calc(100vw - 30px)); max-height:calc(100dvh - 120px); overflow:auto; border:1px solid #96cdf553; border-radius:13px; background:linear-gradient(120deg,#0c2236fa,#07111def); box-shadow:0 10px 45px #09121c59 }
#guide07 .brief { padding:clamp(14px,2.2vw,28px); font-size:15px }
#guide07 .kicker { display:flex; gap:8px; align-items:center; color:#9edaff; font:650 12px/1.4 var(--mono); text-transform:uppercase; letter-spacing:.1em }
#guide07 .kicker i { width:7px; height:7px; background:#82e8be; border-radius:50%; box-shadow:0 0 10px #73e6c47a }
#guide07 h2 { margin:12px 0; font:620 clamp(24px,2.1vw,32px)/1.12 var(--sans); letter-spacing:-.032em }
#guide07 p { margin:10px 0; color:#c9dae6; text-wrap:pretty }
#guide07 b { color:white }
#guide07 .blue { color:#6fc1ff }
#guide07 .lead { margin:17px 0 18px; display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:8px; border-top:1px solid #cbdfee29; padding-top:13px; font:13px var(--sans); color:#c9dae6 }
#guide07 .lead button { min-width:45px; min-height:32px; padding:5px; font:600 12px var(--mono); border-radius:0; border-right:none }
#guide07 .lead button:first-child { border-radius:6px 0 0 6px }
#guide07 .lead button:last-child { border-radius:0 6px 6px 0; border-right:1px solid #b6d4ff4d }
#guide07 [aria-pressed=true] { color:white; background:#15578a; border-color:#80cbff }
#guide07 .actions { display:flex; gap:8px }
#guide07 .actions button { flex:1; padding:10px; min-height:44px; font-size:15px }
#guide07 .alternate { display:flex; justify-content:space-between; gap:6px; margin:12px 0 0; align-items:center }
#guide07 .alternate button { border:none; color:#a5d9ff; font-size:13px; text-align:left; background:none; padding:0; min-height:28px }
#guide07 .alternate button:hover { text-decoration:underline }
#guide07 .rail { display:flex; align-items:center; gap:5px; flex-wrap:wrap; max-width:calc(100vw - 120px); font:600 13px/1.3 var(--mono) }
#guide07 .read { padding:8px 11px; min-height:36px; border-radius:6px; color:#b5dfff; background:#081827ea; border:1px solid #b6d4ff4d; font-size:13px; letter-spacing:.04em; white-space:pre }
#guide07 .read[data-fail=true] { color:#ffb296 }
#guide07 [data-cmd=guide-arm] { box-shadow:0 0 0 1px #8fd0ff82; background:#0063bc; color:white }
body:not(.ws-view) #guide07[data-ready=false] { bottom:auto; top:calc(var(--edge-t) + 67px) }
body.ws-route #goal {display:none}
@media(max-width:960px),(max-height:620px){
 #guide07[data-ready=true]{left:12px;max-width:min(334px,calc(100vw - 24px));max-height:calc(100dvh - 76px)}
 #guide07 .brief {padding:14px;font-size:13px}
 #guide07 h2{margin:7px 0}
 #guide07 .lead {margin:9px 0;padding-top:8px}
 #guide07 .actions button {min-height:38px;font-size:14px}
 #guide07 .alternate {margin-top:6px}
 #guide07 .rail {gap:3px}
 #guide07 .rail button,#guide07 .read{padding:6px;font-size:12px;min-height:32px}
}
@media(pointer:coarse),(max-width:660px) {
 #guide07[data-ready=false],body:not(.ws-view) #guide07[data-ready=false] { bottom:auto;top:calc(var(--edge-t) + 64px) }
 #guide07 .rail {max-width:calc(100vw - 105px)}
 #guide07 .rail .minor {display:none}
}
`;
const button=(cmd,txt,style='')=>'<button type="button" data-cmd="'+cmd+'" class="'+style+'">'+txt+'</button>';
const put=(el,s)=>{if(el.textContent!==s)el.textContent=s;};
export class DirectPanel{
 constructor(ctx){
   document.head.appendChild(document.createElement('style')).textContent=css;
   const e=this.root=document.createElement('section');
   e.hidden=true;e.id='guide07';e.setAttribute('aria-label','DFW to Pad 2');
   e.innerHTML='<div class="brief"><div class="kicker"><i></i><span></span></div><h2></h2>'+
    '<p class="intro"></p><p>In the stick square, move the <b>white dot</b> into the <b class="blue">blue ring</b>. Up and down show pitch. Left and right show roll.</p><p>Press <b>2</b>, <b>3</b> and <b>6</b> as prompted to change flight modes.</p>'+
    '<p><b>V</b> changes camera. <b>Shift+B</b> switches between the windshield and original instruments.</p>'+
    '<div class="lead"><span>Cue lead</span><div>'+[.3,.6,.9,1.2].map(x=>'<button type="button" data-lead="'+x+'">'+x.toFixed(1)+'s</button>').join('')+'</div></div>'+
    '<div class="actions">'+button('guide-go','Fly by hand','main')+button('guide-watch','Watch demo')+'</div>'+
    '<div class="alternate">'+button('guide-orbit','Practice from orbit →')+button('menu','Menu')+'</div></div>'+
    '<div class="rail"><span class="read"></span>'+button('guide-arm','Arm')+button('crew','Watch demo')+button('windshield','HUD','minor')+button('guide-end','Exit guide')+button('reset','Retry','main')+button('walk','Step out','main')+'</div>';
   document.getElementById('hud').append(e);
   this.brief=e.querySelector('.brief');this.rail=e.querySelector('.rail');
   this.read=e.querySelector('.read');
   this.buttons=Object.fromEntries([...e.querySelectorAll('[data-cmd]')].map(b=>[b.dataset.cmd,b]));
   this.choices=[...e.querySelectorAll('[data-lead]')];
   e.addEventListener('click',event=>{
     const b=event.target.closest('button');if(!b)return;
     event.stopPropagation(); b.blur();
     const d=ctx.direct07;
     if(b.dataset.lead && d.ready){
       d.lead=d.j.lead=d.j.sweep.lead=d.j.launch.lead=+b.dataset.lead;
       d.j.last=null;d.cue=d.j.read(ctx.core,d.hand,ctx.cityGuard);
       this.show(ctx,d);return;
     }
     if(b.dataset.cmd)ctx.command(b.dataset.cmd);
   });
 }
 close(){this.root.hidden=true;}
 show(ctx,d){
   const e=this.root,b=this.buttons,j=d.j,a=d.cue;
   if(!d.active||ctx.xr?.active){this.close();return;}
   e.hidden=false;
   if(e.dataset.ready!==String(d.ready))e.dataset.ready=String(d.ready);
   this.brief.hidden=!d.ready;this.rail.hidden=!!d.ready;
   if(d.ready){
     const start=d.initial==='launch';
     put(this.brief.querySelector('.kicker span'),start?'17C  /  Flight director  ·  34 min':'Orbit  /  Practice');
     put(this.brief.querySelector('h2'),start?'DFW to Pad 2':'Orbit to Pad 2');
     put(this.brief.querySelector('.intro'),start?'Start with brakes on. Wait for B, then use + to set 60% power. Follow the cues through orbit and the turn onto the strip.':'Start in orbit. Match the transfer cues, then trim your speed as the Ring turns beneath you.');
     b['guide-orbit'].dataset.cmd=start?'guide-orbit':'guide-start';
     put(b['guide-orbit'],start?'Practice from orbit →':'Start from DFW →');
     for(const c of this.choices)c.setAttribute('aria-pressed',String(+c.dataset.lead===d.lead));
     return;
   }
   const end=j.finished||!!j.fail,arm=j.pending&&!j.armed&&!d.demo&&!end;
   b['guide-arm'].hidden=!arm;
   if(arm)put(b['guide-arm'],j.pending+' · '+modeNames[j.pending]);
   b.crew.hidden=end;put(b.crew,d.demo?'Take control':'Watch demo');
   b.crew.classList.toggle('main',d.demo);
   b.reset.hidden=!j.fail;b.walk.hidden=!j.finished;
   b.windshield.setAttribute('aria-pressed',String(!!ctx.windshield?.on));
   put(b.windshield,ctx.windshield?.on?'HUD on':'HUD off');
   this.read.dataset.fail=String(!!j.fail);
   const keys=keyNames(a?.keys||[]);
   const text=end?(j.finished?'PAD 2  /  PARKED':'GUIDE ENDED'):
     d.demo?'DEMO  /  '+(ctx.state.warp>0?Math.round(ctx.state.running||1)+'×':'PAUSED'):
     ctx.state.warp===0?'PAUSED  /  . to resume':
     (inMotion(j.phase)?'TRIM':'KEYS')+'  '+(keys||'—');
   put(this.read,text);
 }
}
