// Web 07 optional DFW to Pad 2 director. This panel requests commands only.
// The director stays independent of the camera, button visibility and pointer.
import {modeNames,keyNames,inMotion} from './journey07.js';
import {sky} from './sky.js';
const css=`
#guide07 { position:absolute; z-index:6; left:var(--edge-l); bottom:var(--edge-b); pointer-events:auto; font:14px/1.4 var(--sans); color:#eff8ff }
#guide07 [hidden], #guide07[hidden], body:is(.first,.clear,.walking,.impact,.replaying,.filming,.cruising,.ended) #guide07,
body:has(#scenes.shown,#help.shown,#sticks.shown,#score.shown,#buttons.open) #guide07 { display:none!important }
#guide07, #guide07 * { box-sizing:border-box }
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
#guide07 .lead { margin:14px 0 15px; display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:8px; border-top:1px solid #cbdfee29; padding-top:13px; font:13px var(--sans); color:#c9dae6 }
#guide07 .lead button { min-width:45px; min-height:32px; padding:5px; font:600 12px var(--mono); border-radius:0; border-right:none }
#guide07 .lead button:first-child { border-radius:6px 0 0 6px }
#guide07 .lead button:last-child { border-radius:0 6px 6px 0; border-right:1px solid #b6d4ff4d }
#guide07 [aria-pressed=true] { color:white; background:#15578a; border-color:#80cbff }
#guide09-view-brief { display:flex; align-items:center; justify-content:space-between; gap:8px; flex-wrap:wrap; font:600 14px/1 var(--sans) }
#guide07 .view09 { display:inline-flex; align-items:stretch; padding:3px; gap:2px; background:#04111eeb; border:1px solid #789cbb80; border-radius:9px }
#guide07 .view09 button { gap:6px; padding:7px 11px; border:1px solid transparent; color:#c6d6e4; background:transparent; font-weight:600; min-height:32px }
#guide07 .view09 button:hover { background:#284960; color:white }
#guide07 .view09 [aria-pressed=true] { color:#f5fcff; border-color:#75ccff; background:linear-gradient(#19669c,#10466f); box-shadow:0 1px 5px #02132199 }
#guide07 .view09 svg { width:18px; height:18px; stroke:currentColor; stroke-width:1.75; fill:none; stroke-linejoin:round; stroke-linecap:round }
#guide07 .view09 button:focus-visible { outline-offset:0 }
#guide07 .view-note { margin:6px 0 14px; font-size:13px; line-height:1.35; color:#a9d9fa }
#guide07 .view-keys { display:flex; align-items:center; gap:5px; flex-wrap:wrap; margin-top:14px; color:#c9dae6; font:12px/1.4 var(--sans) }
#guide07 .view-keys kbd { font:600 12px/1.35 var(--mono); color:white; padding:1px 5px; border:1px solid #bfd7f04d; border-radius:4px; background:#d6ecff0e }
#guide07 .view-keys kbd:not(:first-child) { margin-left:6px }
#guide09-view-flight .view09 { padding:2px; border-radius:7px }
#guide09-view-flight button { min-height:30px; padding:4px 8px; font-size:12px; border-radius:5px }
#guide09-view-flight svg { width:16px; height:16px }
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
body.controls-open #guide07 .rail { max-width:calc(100vw - 280px) }
@media(max-width:960px),(max-height:620px){
 #guide07[data-ready=true]{left:12px;max-width:min(334px,calc(100vw - 24px));max-height:calc(100dvh - 104px)}
 #guide07 .brief {padding:14px;font-size:13px}
 #guide07 h2{margin:7px 0}
 #guide07 .lead {margin:9px 0;padding-top:8px}
 #guide07 .actions button {min-height:38px;font-size:14px}
 #guide07 .alternate {margin-top:6px}
 #guide07 .rail {gap:3px}
 #guide07 .rail button,#guide07 .read{padding:6px;font-size:12px;min-height:32px}
 #guide07 .view-note { margin:4px 0 8px; font-size:12px }
 #guide07 .view-keys { margin-top:9px }
 #guide09-view-flight button { min-height:26px; padding:3px 6px }
 #guide09-view-brief button { padding:5px 8px }
}
@media(max-height:650px){
 #guide07[data-ready=true]{top:calc(50% + 25px);max-height:calc(100dvh - 90px)}
}
@media(max-height:520px),(max-width:660px) {
 #guide07 .brief {padding:10px 12px; line-height:1.3}
 #guide07 h2 {margin:4px 0}
 #guide07 p {margin:6px 0}
 #guide07 .view-note {margin:3px 0 7px}
 #guide07 .lead {margin:7px 0;padding-top:7px}
 #guide07 .view-keys {margin-top:8px}
 #guide07 .alternate {margin-top:4px}
}
@media(min-width:661px) and (max-width:850px) {
 #guide07[data-ready=true] {max-width:304px}
}
@media(max-width:660px) and (min-height:685px) {
 #guide07[data-ready=true] {top:auto;left:var(--edge-l);right:var(--edge-r);bottom:var(--edge-b);
   transform:none;max-width:450px;max-height:calc(100dvh - 132px);background:linear-gradient(120deg,#0c2236fc,#07111dfc)}
}
@media(min-width:600px) and (max-height:449px) {
 #guide07[data-ready=true] {max-width:min(556px,calc(100vw - 92px))}
 #guide07 .brief {display:grid;grid-template-columns:1fr 1fr;column-gap:18px;align-items:center}
 #guide07 .kicker,#guide07 h2,#guide09-view-brief,#guide07 .view-note,#guide07 .view-keys {grid-column:1}
 #guide07 .kicker {font-size:10.5px}
 #guide07 p.intro {grid-area:1/2/3/3}
 #guide07 p.intro+p {grid-area:3/2/6/3}
 #guide07 .lead {grid-area:6/1/7/2}
 #guide07 .actions {grid-area:6/2/7/3}
 #guide07 .alternate {grid-area:7/1/8/3}
 #guide07 .actions button {padding:5px}
 #guide07 .lead button {min-width:40px}
 #guide07 .view-keys {font-size:11px}
}
@media(max-width:770px) {
 body.controls-open #guide07{display:none!important}
 #guide09-view-flight svg { display:none }
 #guide07 .rail { max-width:calc(100vw - 36px) }
}
@media(max-width:420px) {
 #guide07 .view-keys { gap:4px }
 #guide07 .view-keys kbd:not(:first-child) { margin-left:2px }
 #guide09-view-brief button { gap:4px; padding:4px 6px; font-size:12px }
}
@media(pointer:coarse),(max-width:660px) {
 #guide07[data-ready=false],body:not(.ws-view) #guide07[data-ready=false] { bottom:auto;top:calc(var(--edge-t) + max(64px,var(--guide-head,0px))) }
 #guide07 .rail {max-width:calc(100vw - 83px)}
 #guide07 .rail .minor {display:none}
}
`;
const button=(cmd,txt,style='')=>'<button type="button" data-cmd="'+cmd+'" class="'+style+'">'+txt+'</button>';
const put=(el,s)=>{if(el.textContent!==s)el.textContent=s;};
const cameras=[
  ['cockpit','Cockpit','From the pilot’s seat, looking ahead.','M2 15 5 6Q12 3 19 6L22 15M8 5 7 14M16 5 17 14M2 19H7L9 15H15L17 19H22'],
  ['chase','Chase','Follow the aircraft from behind.','M2 14 10 10 11 4H13L14 10 22 14V16L14 14 15 19 17 20H7L9 19 10 14 2 16Z'],
];
function cameraGroup(){
  const group=document.createElement('div');
  group.className='view09';
  group.setAttribute('role','group');
  group.setAttribute('aria-label','Camera · V cycles all views');
  group.innerHTML=cameras.map(([name,label,info,icon])=>
    '<button type="button" data-camera="'+name+'" data-cmd="guide-camera-'+name+'" title="'+info+' V cycles all views.">'+
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+icon+'"/></svg>'+label+'</button>').join('');
  return group;
}
export class DirectPanel{
 constructor(ctx){
   document.head.appendChild(document.createElement('style')).textContent=css;
   const e=this.root=document.createElement('section');
   e.hidden=true;e.id='guide07';e.setAttribute('aria-label','DFW to Pad 2');
   e.innerHTML='<div class="brief"><div class="kicker"><i></i><span></span></div><h2></h2>'+
    '<div id="guide09-view-brief"><span>Camera</span></div><p class="view-note"></p>'+
    '<p class="intro"></p><p>Use pitch and roll to move the <b>white dot</b> into the <b class="blue">blue ring</b>. Press <b>2</b>, <b>3</b> and <b>6</b> when prompted to change flight modes.</p>'+
    '<div class="view-keys"><kbd>V</kbd> All views <kbd>Shift+B</kbd> Windshield <kbd>]</kbd> Clear</div>'+
    '<div class="lead"><span>Cue lead</span><div>'+[.3,.6,.9,1.2].map(x=>'<button type="button" data-lead="'+x+'">'+x.toFixed(1)+'s</button>').join('')+'</div></div>'+
    '<div class="actions">'+button('guide-go','Fly by hand','main')+button('guide-watch','Watch demo')+'</div>'+
    '<div class="alternate">'+button('guide-orbit','Practice from orbit →')+button('menu','Menu')+'</div></div>'+
    '<div class="rail"><div id="guide09-view-flight"></div><span class="read"></span>'+button('guide-arm','Arm')+button('crew','Watch demo')+button('windshield','HUD','minor')+button('guide-end','Exit guide')+button('reset','Retry','main')+button('walk','Step out','main')+'</div>';
   document.getElementById('hud').append(e);
   this.brief=e.querySelector('.brief');this.rail=e.querySelector('.rail');
   this.read=e.querySelector('.read');
   this.briefView=e.querySelector('#guide09-view-brief');
   this.flightView=e.querySelector('#guide09-view-flight');
   this.description=e.querySelector('.view-note');
   this.camera=cameraGroup();
   this.briefView.append(this.camera);
   const top=document.getElementById('top');
   if(top && typeof ResizeObserver==='function'){
     this.size=new ResizeObserver(()=>{
       e.style.setProperty('--guide-head',Math.ceil(top.getBoundingClientRect().height+8)+'px');
     });
     this.size.observe(top);
   }
   this.buttons=Object.fromEntries([...e.querySelectorAll('[data-cmd]')].map(b=>[b.dataset.cmd,b]));
   this.choices=[...e.querySelectorAll('[data-lead]')];
   e.addEventListener('click',event=>{
     const b=event.target.closest('button');if(!b)return;
     event.stopPropagation(); if(event.detail || !b.dataset.camera)b.blur();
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
   // A single pair of buttons moves between the briefing and the live rail.
   // Read the actual view so V, gamepads and the telescope stay in sync.
   const place=d.ready?this.briefView:this.flightView;
   if(this.camera.parentElement!==place)place.append(this.camera);
   const view=sky.telescope?'telescope':ctx.VIEWS[ctx.state.view];
   if(e.dataset.camera!==view){
     e.dataset.camera=view;
     for(const key of this.camera.children)key.setAttribute('aria-pressed',String(key.dataset.camera===view));
     put(this.description,cameras.find(([name])=>name===view)?.[2]||'Viewing '+view+' · choose a camera to return.');
   }
   if(d.ready){
     const start=d.initial==='launch';
     put(this.brief.querySelector('.kicker span'),start?'17C  /  Flight director  ·  34 min':'Orbit  /  Practice');
     put(this.brief.querySelector('h2'),start?'DFW to Pad 2':'Orbit to Pad 2');
     put(this.brief.querySelector('.intro'),start?'Start with brakes on. At the cue, press B to release them and hold + for 60% power.':'Match the transfer cues in orbit. Then trim your speed as the Ring turns beneath you.');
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
