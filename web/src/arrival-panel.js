// Watch My Arrival. A walk HUD, never an owner of the camera, clocks or
// controls. All playback decisions go through the supplied callback. MIT.

const CSS = `
#arrival-panel {
  --ar-ink:#f4f9fc; --ar-dim:#b2c9d7; --ar-mint:#82ebd6; --ar-rule:#96b8d838; --ar-dark:#061b26;
  position:absolute; right:var(--edge-r,12px); bottom:var(--edge-b,12px); z-index:4;
  color:var(--ar-ink); pointer-events:auto; font:500 13px/1.35 var(--sans,system-ui,sans-serif);
  filter:drop-shadow(0 4px 14px #020d1b35); font-variant-numeric:tabular-nums;
  max-width:calc(100vw - 24px); touch-action:manipulation;
}
#arrival-panel *,#arrival-panel {box-sizing:border-box}
#arrival-panel[hidden], #arrival-panel [hidden], body:not(.walking) #arrival-panel,
body:is(.first,.walk-reading,.clear,.filming,.replay,.replaying,.ended,.impact,.cruising) #arrival-panel,
body:has(#help.shown,#sticks.shown,#scenes.shown,#score.shown,dialog[open]) #arrival-panel {display:none!important}
#arrival-panel button {
  display:inline-flex; align-items:center; justify-content:center; gap:6px; color:var(--ar-ink);
  appearance:none; background:transparent; border:1px solid transparent; border-radius:7px;
  min-height:36px; padding:5px 9px; font:600 13px/1.15 var(--sans,system-ui,sans-serif);
  white-space:nowrap; touch-action:manipulation; cursor:pointer; -webkit-tap-highlight-color:transparent;
}
#arrival-panel button:disabled {color:#8a9eaa; cursor:default}
#arrival-panel button:focus-visible,#arrival-panel [role=slider]:focus-visible {
  outline:2px solid #fff2b5; outline-offset:-3px
}
#arrival-panel svg {height:17px;width:17px;flex:none;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
#arrival-panel kbd {font:600 11px/1 var(--mono,monospace);border:1px solid #c5e0f04d;padding:3px 4px;border-radius:4px;color:var(--ar-dim)}
#arrival-panel #arrival-open, #arrival-panel .ar-box {
  background:linear-gradient(115deg,#10283aef,#071724f2);
  border:1px solid #abcde047;box-shadow:inset 0 1px #ffffff08;border-radius:11px;
}
#arrival-panel #arrival-open {min-height:44px;padding:7px 12px;gap:10px;border-color:#8bddcd80;max-width:min(370px,calc(100vw - 24px))}
#arrival-panel .ar-launch {display:grid;text-align:left;gap:4px;white-space:normal}
#arrival-panel .ar-launch small {font-size:12px;line-height:1.3;font-weight:500;color:#ffda99}
#arrival-panel #arrival-open svg:first-child,#arrival-fold svg:first-child {color:var(--ar-mint);width:22px;height:22px}
#arrival-panel .ar-box {width:min(368px,calc(100vw - 24px));overflow:hidden}
#arrival-panel .ar-title,#arrival-panel .ar-meta,#arrival-panel .ar-actions,
#arrival-panel .ar-presets,#arrival-panel .ar-head {display:flex;align-items:center}
#arrival-panel .ar-head {justify-content:space-between;border-bottom:1px solid var(--ar-rule);padding:3px 6px 3px 12px}
#arrival-panel .ar-title {font-weight:650;font-size:15px;gap:8px}
#arrival-panel .ar-title svg {color:var(--ar-mint);height:23px;width:23px}
#arrival-panel #arrival-fold {color:var(--ar-dim);padding:5px 8px}
#arrival-panel .ar-body {padding:9px 12px 0;max-height:calc(100dvh - 212px);overflow:auto;overscroll-behavior:contain;scrollbar-width:thin}
#arrival-panel #arrival-select,#arrival-panel .ar-choice {display:flex;justify-content:space-between;text-align:left;width:100%;padding:8px 10px}
#arrival-panel #arrival-select {background:#ffffff09;border:1px solid var(--ar-rule)}
#arrival-panel #arrival-select:disabled {color:var(--ar-ink)}
#arrival-panel .ar-name {min-width:0;flex:1}
#arrival-panel .ar-name b,#arrival-panel .ar-name small {display:block;text-overflow:ellipsis;overflow:hidden;white-space:nowrap}
#arrival-panel .ar-name b {font-weight:650;font-size:14px}
#arrival-panel .ar-name small {font-weight:500;color:var(--ar-dim);font-size:12px;margin-top:4px}
#arrival-panel #arrival-list {margin:5px 0 10px;display:grid;gap:2px;max-height:min(208px,34vh);overflow:auto;overscroll-behavior:contain}
#arrival-panel .ar-choice[aria-pressed=true] {color:var(--ar-mint);background:#7cdccd18}
#arrival-panel .ar-choice:not([aria-pressed=true]) svg {visibility:hidden}
#arrival-panel .ar-cues {padding-top:10px}
#arrival-panel .ar-cues b {font:600 12px/1.2 var(--sans,system-ui);color:var(--ar-dim)}
#arrival-panel .ar-presets {gap:5px;margin-top:6px}
#arrival-panel .ar-presets button {flex:1;min-height:34px;padding:6px 5px;background:#9ebfda11;border-color:var(--ar-rule);font-size:12px}
#arrival-panel #arrival-full {flex:1.38}
#arrival-panel #arrival-pass {display:flex;width:100%;margin-top:6px;background:#9ebfda0b;border-color:var(--ar-rule);font-size:12.5px}
#arrival-panel .ar-cues [aria-pressed=true] {background:#60ddc619;border-color:#80e8ce9c;color:var(--ar-mint)}
#arrival-panel .ar-notice {font-size:12.5px;line-height:1.4;color:#ffe2ae;margin:9px 0;overflow-wrap:anywhere}
#arrival-panel .ar-time {padding:10px 0 2px}
#arrival-panel .ar-meta {justify-content:space-between;color:var(--ar-dim);font-size:12px;gap:5px;min-height:17px}
#arrival-panel .ar-clock {font:500 12px/1 var(--mono,monospace);white-space:nowrap;color:var(--ar-ink)}
#arrival-panel .ar-event {color:#ffcf84;font-weight:600;white-space:nowrap}
#arrival-panel #arrival-seek {height:31px;outline-offset:1px;cursor:pointer;touch-action:none;display:flex;align-items:center;padding:0 6px}
#arrival-panel #arrival-seek[aria-disabled=true] {pointer-events:none;opacity:.55}
#arrival-panel .ar-track {position:relative;display:block;height:5px;border-radius:4px;width:100%;background:#476276}
#arrival-panel .ar-complete {height:100%;width:var(--at);border-radius:4px;display:block;background:var(--ar-mint)}
#arrival-panel .ar-contact {position:absolute;top:50%;width:3px;height:15px;transform:translate(-50%,-50%);background:#ffcc7b;border-radius:4px;box-shadow:0 0 0 1px #091c28}
#arrival-panel .ar-thumb {position:absolute;left:var(--at);top:50%;width:13px;height:13px;transform:translate(-50%,-50%);
  background:#fff;border-radius:50%;box-shadow:0 0 0 2px #081d2a}
#arrival-panel .ar-actions {gap:4px;border-top:1px solid var(--ar-rule);padding:8px 10px}
#arrival-panel .ar-actions button {flex:1;min-width:0;padding-inline:6px;background:#9ebfda0e}
#arrival-panel .ar-actions .ar-icon {flex:none;width:38px}
#arrival-panel #arrival-play {background:var(--ar-mint);color:var(--ar-dark);flex:1.3}
#arrival-panel #arrival-play span {display:inline-flex;align-items:center;gap:5px}
#arrival-panel #arrival-play kbd {color:#144037;border-color:#103e3559}
#arrival-panel #arrival-play:disabled {background:#384f5e;color:#acc2ce}
#arrival-panel #arrival-stop {color:#ffcfaa}
#arrival-panel #arrival-back {font:600 12px var(--mono,monospace);gap:2px}
#arrival-panel .ar-nav {display:block;text-align:left;white-space:nowrap;min-width:0}
#arrival-panel .ar-nav b,#arrival-panel .ar-nav small {display:block;overflow:hidden;text-overflow:ellipsis}
#arrival-panel .ar-nav b {font:600 11px/1.25 var(--mono,monospace);letter-spacing:.035em;color:var(--ar-mint)}
#arrival-panel .ar-nav small {font:500 12.5px/1.35 var(--sans,system-ui,sans-serif);margin-top:2px;color:var(--ar-ink)}
#arrival-panel .ar-where {font-size:12px;color:var(--ar-mint);padding:0 0 8px;display:flex;align-items:center;gap:5px}
#arrival-panel .ar-where svg {height:14px;width:14px}
#arrival-panel[data-folded=true] .ar-box {width:auto;display:flex;align-items:center;padding:5px;gap:3px}
#arrival-panel #arrival-expand {text-align:left;justify-content:flex-start;min-width:0;flex:1;gap:5px;padding:4px 6px;min-height:42px}
#arrival-panel[data-folded=true] .ar-actions {padding:0;gap:3px;border:none}
#arrival-panel[data-folded=true] .ar-actions button {min-height:41px;flex:none}
#arrival-panel[data-folded=true] .ar-box {max-width:min(445px,calc(100vw - 24px))}
#arrival-panel[data-folded=true] #arrival-play {padding-inline:10px}
#arrival-panel[data-folded=true] #arrival-stop {width:34px}
#arrival-panel button:enabled:active {transform:translateY(1px)}
@media (hover:hover) {
  #arrival-panel button:enabled:hover {background:#84c8f22b;border-color:#94cfea77}
  #arrival-panel #arrival-play:enabled:hover {background:#b9ffee}
  #arrival-panel #arrival-open:hover {background:#163448;border-color:var(--ar-mint)}
}
@media(pointer:fine) {
  body.controls-open #arrival-panel {right:calc(var(--edge-r,12px) + 244px)}
  body.controls-open #arrival-panel .ar-box {max-width:calc(100vw - 270px)}
}
@media(pointer:fine) and (max-width:615px) {
  body.controls-open #arrival-panel {display:none}
}
@media(pointer:coarse) {
  #arrival-panel {bottom:calc(var(--edge-b,12px) + 202px)}
  #arrival-panel button,#arrival-panel .ar-presets button {min-height:44px}
  #arrival-panel .ar-actions .ar-icon,#arrival-panel[data-folded=true] #arrival-stop {width:44px}
  #arrival-panel kbd {display:none}
  #arrival-panel .ar-body {max-height:max(72px,calc(100dvh - 466px))}
  #arrival-panel .ar-actions {padding:5px 7px}
  #arrival-panel .ar-title {font-size:14px}
  #arrival-panel #arrival-seek {height:40px}
  #arrival-panel .ar-thumb {width:16px;height:16px}
  #arrival-panel #arrival-open {min-height:46px}
}
@media (max-width:440px) {
  #arrival-panel .ar-actions button {font-size:12px;padding-inline:5px}
  #arrival-panel .ar-actions .ar-icon {width:34px}
  #arrival-panel .ar-actions kbd {display:none}
  #arrival-panel .ar-nav small {font-size:12px}
  #arrival-panel #arrival-open {font-size:13px}
}
@media(pointer:coarse) and (max-height:720px) and (max-width:554px) {
  #arrival-panel .ar-body {display:grid;grid-template-columns:minmax(0,1fr)}
  #arrival-panel .ar-body>* {min-height:min-content}
  #arrival-panel #arrival-select {min-height:41px;padding:4px 8px}
  #arrival-panel .ar-name b {font-size:13px}
  #arrival-panel .ar-name small {font-size:11px;margin-top:1px}
  #arrival-panel .ar-time {padding-top:4px}
  #arrival-panel .ar-notice {margin:3px 0}
  #arrival-panel[data-playing=true] .ar-cues {order:2}
}
@media(pointer:coarse) and (max-height:630px) and (max-width:554px) {
  #arrival-panel .ar-body {padding-top:4px}
  #arrival-panel .ar-cues {padding-top:0}
  #arrival-panel .ar-cues b {display:none}
  #arrival-panel .ar-presets {margin-top:4px}
}
@media(pointer:coarse) and (max-height:620px) and (min-width:555px) {
  #arrival-panel {left:50%;right:auto;transform:translateX(-50%);bottom:var(--edge-b,12px)}
  #arrival-panel #arrival-open {max-width:min(370px,calc(100vw - 304px))}
  #arrival-panel .ar-box {width:min(480px,calc(100vw - 304px))}
  #arrival-panel[data-folded=true] .ar-box {max-width:min(445px,calc(100vw - 304px))}
  #arrival-panel .ar-body {display:flex;flex-wrap:wrap;align-items:center;column-gap:8px;max-height:82px;padding:2px 7px 4px}
  #arrival-panel .ar-head {position:absolute;right:4px;top:1px;border:none;padding:0}
  #arrival-panel .ar-title {display:none}
  #arrival-panel #arrival-fold {width:44px;min-height:39px}
  #arrival-panel #arrival-select {width:calc(100% - 45px);min-height:38px;padding:3px 8px}
  #arrival-panel #arrival-select small {display:none}
  #arrival-panel .ar-cues,#arrival-panel .ar-time,#arrival-panel .ar-notice,#arrival-panel #arrival-list {width:100%;padding-top:2px}
  #arrival-panel .ar-cues,#arrival-panel .ar-presets {display:flex;align-items:center;gap:4px;margin:0}
  #arrival-panel .ar-cues b {display:none}
  #arrival-panel .ar-cues button,#arrival-panel #arrival-pass {min-height:37px;padding:3px 6px;font-size:11px;margin-top:0}
  #arrival-panel #arrival-pass {flex:1}
  #arrival-panel .ar-time {order:1}
  #arrival-panel .ar-notice {padding-right:45px}
  #arrival-panel[data-playing=true] .ar-cues {order:2}
  #arrival-panel[data-playing=true] .ar-time {display:flex;align-items:center;gap:6px}
  #arrival-panel .ar-meta {display:block}
  #arrival-panel .ar-clock {display:block;margin-bottom:3px}
  #arrival-panel #arrival-seek {flex:1}
  #arrival-panel .ar-actions button {min-height:40px}
}
@media(pointer:coarse) and (max-width:370px), (pointer:coarse) and (max-height:620px) and (max-width:733px) {
  #arrival-panel .ar-actions button {font-size:12px;gap:1px;padding-inline:3px}
  #arrival-panel #arrival-play svg,#arrival-panel #arrival-look svg {display:none}
  #arrival-panel[data-folded=true] #arrival-play {padding-inline:5px}
  #arrival-panel[data-folded=true] #arrival-look {min-width:43px}
  #arrival-panel .ar-nav b {font-size:10px}
  #arrival-panel .ar-nav small {font-size:11.5px}
  #arrival-panel .ar-where {font-size:11px}
}
@media(pointer:coarse) and (max-height:620px) and (min-width:555px) and (max-width:733px) {
  #arrival-panel .ar-where,#arrival-panel #arrival-pass svg {display:none}
  #arrival-panel .ar-pass-long {display:none}
  #arrival-panel #arrival-pass {text-transform:capitalize}
  #arrival-panel .ar-cues button,#arrival-panel #arrival-pass {padding-inline:4px}
  #arrival-panel .ar-presets {flex-shrink:1}
  #arrival-panel .ar-body {padding-inline:6px}
  #arrival-panel .ar-cues {column-gap:3px}
}
@media(pointer:coarse) and (max-height:620px) and (min-width:555px) and (max-width:620px) {
  #arrival-panel #arrival-back svg,#arrival-panel #arrival-expand svg {display:none}
  #arrival-panel .ar-actions .ar-icon {width:39px}
  #arrival-panel .ar-presets {overflow:auto}
  #arrival-panel .ar-presets button {min-width:32px}
  #arrival-panel #arrival-full {min-width:48px}
}
`;

const GLYPHS = {
  arrival:'<path d="M2.5 18.5H21m-17-6 9 2.5c4 1.1 7.6-.8 7.6-1.9 0-.7-1.2-1.3-2.7-1.7L5.5 8.2 3 5l-1 .1L3.5 11m7-1.5L8 3l2-.1 5.1 7.8"/>',
  up:'<path d="m6 14 6-6 6 6"/>',down:'<path d="m6 9 6 6 6-6"/>',
  close:'<path d="M5 12h14"/>',check:'<path d="m4 12 5 5 11-11"/>',
  pass:'<path d="M2.5 16Q9 4 21 6m-5-4 5 4-4 5M12 15v6m-3-3h6"/>',
  play:'<path d="M7 4.5v15L19 12Z" fill="currentColor"/>',
  pause:'<path d="M8 5v14m8-14v14" stroke-width="4"/>',
  stop:'<rect x="5" y="5" width="14" height="14" rx="2" fill="currentColor"/>',
  back:'<path d="M4 4v6h6m-6 0a8.5 8.5 0 1 1 .8 7"/>',
  again:'<path d="M5 5v14m14-14v14L8 12Z"/>',
  look:'<path d="M3 8V4h4m10 0h4v4M3 16v4h4m10 0h4v-4"/><circle cx="12" cy="12" r="4"/>',
};
const svg = name => '<svg viewBox="0 0 24 24" aria-hidden="true">'+GLYPHS[name]+'</svg>';
const hint = key => '<kbd aria-hidden="true">'+key+'</kbd>';
const face = '<span class="ar-name"><b></b><small></small></span>';
const blocked = '.first,.walk-reading,.clear,.filming,.replay,.replaying,.ended,.impact,.cruising';
const dialogs = '#help.shown,#sticks.shown,#scenes.shown,#score.shown,dialog[open]';
const finite=Number.isFinite;
const clamp=(v,lo,hi)=>Math.min(hi,Math.max(lo,v));
const put=(node,s)=>{if(node.textContent!==s)node.textContent=s;};
const attr=(node,k,s)=>{if(node.getAttribute(k)!==String(s))node.setAttribute(k,String(s));};
const hide=(node,state)=>{if(node.hidden!==!!state)node.hidden=!!state;};
const windows=[30,60,120,300];

export function timeLabel(t,decimals=1) {
  if(!finite(t))return '—';
  const precision=10**decimals,k=Math.round(Math.max(0,t)*precision),s=k/precision;
  return Math.floor(s/60)+':'+((k%(60*precision))/precision).toFixed(decimals).padStart(decimals?3+decimals:2,'0');
}

export function whereLabel(bearing,range){
  if(!finite(range)||range<0)return '';
  const dist=range>=1000?(range/1000).toFixed(range>=10000?1:2)+' km':Math.round(range)+' m';
  if(!finite(bearing))return dist;
  const degrees=Math.min(180,Math.round(Math.abs(bearing)));
  const direction=degrees<1?'Ahead':degrees===180?'Behind':degrees+'° '+(bearing>0?'right':'left');
  return direction+' · '+dist;
}

export function availableWindows(touch,duration){
  if(!finite(touch)||touch<=0||touch>duration)return [];
  return windows.filter(v=>v<=touch+.000001);
}

const template = `
  <button id="arrival-open" type="button" data-ar="open" aria-controls="arrival-box" aria-expanded="false" aria-keyshortcuts="I" aria-label="Watch my arrival" aria-describedby="arrival-distance">
    ${svg('arrival')}<span class="ar-launch">Watch my arrival<small id="arrival-distance" hidden></small></span>${hint('I')}${svg('up')}
  </button>
  <div class="ar-box" id="arrival-box" hidden>
    <button type="button" id="arrival-expand" data-ar="open" aria-label="Expand arrival controls" aria-keyshortcuts="I" hidden>
      ${svg('up')}<span class="ar-nav"><b></b><small></small></span>
    </button>
    <header class="ar-head">
      <div class="ar-title">${svg('arrival')}Watch my arrival</div>
      <button type="button" id="arrival-fold" data-ar="fold" aria-label="Minimize arrival controls" aria-keyshortcuts="I" title="Minimize · I">${hint('I')}${svg('close')}</button>
    </header>
    <div class="ar-body">
      <button id="arrival-select" type="button" data-ar="choose" aria-label="Choose a recording" aria-controls="arrival-list" aria-expanded="false">${face}${svg('down')}</button>
      <div id="arrival-list" role="group" aria-label="Available recordings" hidden></div>
      <div class="ar-notice" role="status" hidden></div>
      <div class="ar-cues">
        <b>Start before touchdown</b>
        <div class="ar-presets" role="group" aria-label="Full recording or time before touchdown">
          <button type="button" data-ar="full" id="arrival-full" title="Play the complete recording, including rollout">Full clip</button>
          ${windows.map(n=>'<button type="button" data-ar="arrival" data-seconds="'+n+'" title="Play from '+n+' seconds before touchdown">'+(n<60?n+' s':n/60+' min')+'</button>').join('')}
        </div>
        <button id="arrival-pass" type="button" data-ar="pass" aria-label="Closest pass here" title="Play the closest pass to where you are now">${svg('pass')}<span><span class="ar-pass-long">Closest </span>pass<span class="ar-pass-long"> here</span></span></button>
      </div>
      <div class="ar-time">
        <div class="ar-meta"><span class="ar-clock"></span><span class="ar-event"></span></div>
        <div id="arrival-seek" role="slider" tabindex="0" aria-label="Position in recording" aria-valuemin="0" aria-valuemax="0" aria-valuenow="0">
          <span class="ar-track"><i class="ar-complete"></i><i class="ar-contact" hidden></i><i class="ar-thumb"></i></span>
        </div>
        <div class="ar-where" hidden>${svg('look')}<span></span></div>
      </div>
    </div>
    <div class="ar-actions" role="group" aria-label="Recorded aircraft">
      <button type="button" data-ar="play" id="arrival-play" aria-keyshortcuts="K"><span></span>${hint('K')}</button>
      <button type="button" data-ar="back" id="arrival-back" aria-label="Skip back ten seconds" title="Skip back 10 seconds">${svg('back')}10s</button>
      <button type="button" data-ar="again" class="ar-icon" id="arrival-again" aria-label="Play again from the selected start" title="Again from the selected start">${svg('again')}</button>
      <button type="button" data-ar="look" id="arrival-look" title="Look toward the aircraft once · L" aria-keyshortcuts="L">${svg('look')}Look${hint('L')}</button>
      <button type="button" data-ar="stop" class="ar-icon" id="arrival-stop" aria-label="Stop playback and restore the parked ship" title="Restore the parked ship · U" aria-keyshortcuts="U">${svg('stop')}</button>
    </div>
  </div>`;

export class ArrivalPanel {
  constructor(onAction) {
    this.onAction=onAction;
    this.style=document.createElement('style');
    this.style.textContent=CSS;
    document.head.append(this.style);
    const root=this.root=document.createElement('section');
    root.id='arrival-panel';root.hidden=true;
    root.setAttribute('aria-label','Watch my arrival');
    root.innerHTML=template;
    document.getElementById('hud').append(root);
    const q=selector=>root.querySelector(selector);
    this.ui=Object.fromEntries([...root.querySelectorAll('[id]')].map(n=>[n.id.slice(8),n]));
    for(const name of ['head','body','notice','cues','presets','time','clock','event','track','contact','where','actions'])
      this.ui[name]=q('.ar-'+name);
    this.presets=[...root.querySelectorAll('[data-seconds]')];
    this.bind();
  }

  bind(){
    const {root,ui}=this;
    this.abort=new AbortController();
    const listen=(element,name,listener,capture=false)=>
      element.addEventListener(name,listener,{signal:this.abort.signal,capture});
    listen(window,'keydown',e=>this.key(e),true);
    // Only a panel gesture is ours. No window pointer moves, time warp
    // changes or focus trap. W/A/S/D and ordinary canvas drags still work.
    for(const name of ['pointerdown','pointerup','pointercancel','wheel','mousedown'])
      listen(root,name,e=>e.stopPropagation());
    listen(root,'keydown',e=>{
      if(e.key==='Enter'||e.key===' ')e.stopPropagation();
      if(e.target===ui.seek)this.seekKey(e);
    });
    listen(root,'click',e=>{
      e.stopPropagation();
      const b=e.target.closest('button[data-ar]');
      if(!b||b.disabled||b.closest('[hidden]')||!this.interactive())return;
      if(e.detail)b.blur();
      const action=b.dataset.ar;
      if(action==='choose'){
        this.pick(!this.picking);
      }else if(action==='select'){
        const id=b.recording;
        this.pick(false);
        if(!e.detail)ui.select.focus({preventScroll:true});
        this.act('select',id);
      }else if(action==='arrival'){
        this.act('arrival',Number(b.dataset.seconds));
      }else if(action==='back'){
        this.act('seek',Math.max(0,this.view.at-10));
      }else this.act(action);
    });
    const position=e=>{
      const rect=ui.track.getBoundingClientRect();
      return clamp((e.clientX-rect.left)/Math.max(1,rect.width),0,1)*this.view.duration;
    };
    listen(ui.seek,'pointerdown',e=>{
      if(e.button!==0||this.drag||!this.canSeek())return;
      e.preventDefault();
      ui.seek.setPointerCapture(e.pointerId);
      this.drag={pid:e.pointerId,at:position(e)};
      this.time(this.drag.at);
    });
    listen(ui.seek,'pointermove',e=>{
      if(this.drag?.pid!==e.pointerId)return;
      this.drag.at=position(e);this.time(this.drag.at);
    });
    listen(ui.seek,'pointerup',e=>{
      if(this.drag?.pid!==e.pointerId)return;
      const at=position(e);this.drag=null;
      if(this.canSeek())this.act('seek',at);
    });
    for(const name of ['lostpointercapture','pointercancel'])
      listen(ui.seek,name,e=>{if(this.drag?.pid===e.pointerId)this.cancelDrag();});
    listen(window,'blur',()=>this.cancelDrag());
  }

  interactive(){
    return !!this.view?.visible && !this.root.hidden && document.body.classList.contains('walking') &&
      !document.body.matches(blocked) && !document.querySelector(dialogs);
  }

  act(action,value){
    this.onAction(action,value);
  }

  key(e){
    if(e.ctrlKey||e.shiftKey||e.altKey||e.metaKey||e.isComposing||e.defaultPrevented)return;
    const k=e.key.toLowerCase();
    if(!['i','k','l','u','escape'].includes(k)||!this.interactive())return;
    if(e.target?.matches?.('input,textarea,select,[contenteditable]'))return;
    const v=this.view;
    if(k==='escape'){
      if(!v.open||!this.root.contains(document.activeElement)||document.pointerLockElement)return;
      if(this.picking){e.stopImmediatePropagation();e.preventDefault();this.pick(false);this.ui.select.focus();return;}
    }
    if(k==='l'&&!v.playing&&!v.valid)return;
    if(k==='u'&&!v.playing)return;
    if(k==='k'&&!v.playing&&!v.valid)return;
    e.preventDefault();e.stopImmediatePropagation();
    if(e.repeat)return;
    this.act(({i:v.open?'fold':'open',k:'play',l:'look',u:'stop',escape:'fold'})[k]);
  }

  canSeek(){
    const v=this.view;
    return this.interactive() && v.open && !this.picking && v.duration>0 && v.valid;
  }

  cancelDrag(){
    const d=this.drag;this.drag=null;
    if(d&&this.ui.seek.hasPointerCapture(d.pid))this.ui.seek.releasePointerCapture(d.pid);
    if(d && this.view?.duration)this.time(this.view.at);
  }

  seekKey(e){
    if(!this.canSeek())return;
    const v=this.view,step=e.shiftKey ? .1 : 1;
    const to={ArrowLeft:v.at-step,ArrowDown:v.at-step,ArrowRight:v.at+step,ArrowUp:v.at+step,
      PageDown:v.at-10,PageUp:v.at+10,Home:0,End:v.duration}[e.key];
    if(!finite(to))return;
    e.preventDefault();e.stopPropagation();
    this.act('seek',clamp(to,0,v.duration));
  }

  pick(open){
    this.picking=!!open;
    this.cancelDrag();
    attr(this.ui.select,'aria-expanded',this.picking);
    hide(this.ui.list,!this.picking);
    this.ui.body.scrollTop=0;
    this.update(this.view);
  }

  names(){
    const v=this.view,items=v.items||[],control=this.ui.select;
    const current=items.find(item=>item.id===v.id);
    const metadata=item=>[item?.cause,finite(item?.duration)?timeLabel(item.duration,2)+' recorded':''].filter(Boolean).join(' · ');
    const name=current?.title || v.title || 'Recording';
    put(control.querySelector('b'),name);
    put(control.querySelector('small'),metadata(current||v));
    attr(control,'aria-label','Choose a recording · '+name);
    control.disabled=items.length<2;
    hide(control,!v.duration&&!items.length);
    hide(control.querySelector('svg'),control.disabled);
    const stamp=JSON.stringify(items.map(it=>[it.id,it.title,it.cause,it.duration,it.created]));
    if(stamp!==this.itemsKey){
      this.itemsKey=stamp;
      this.ui.list.replaceChildren();
      for(const [i,item] of items.entries()){
        const b=document.createElement('button');
        b.type='button';b.className='ar-choice';
        b.dataset.ar='select';b.dataset.arrivalId=String(item.id);b.recording=item.id;
        b.innerHTML=face+svg('check');
        put(b.querySelector('b'),item.title||'Recording '+(i+1));
        const stamp=item.created && new Date(item.created);
        const when=stamp&&finite(stamp.getTime())?stamp.toLocaleString(undefined,
          {month:'short',day:'numeric',hour:'numeric',minute:'2-digit',second:'2-digit'}):'';
        const detail=[item.cause,timeLabel(item.duration,1),when].filter(Boolean).join(' · ');
        put(b.querySelector('small'),(i+1)+' · '+detail);
        b.title=(item.title||'Recording')+' · '+detail;
        this.ui.list.append(b);
      }
    }
    for(const b of this.ui.list.children)attr(b,'aria-pressed',b.recording===v.id);
  }

  time(t){
    const {ui,view:v}=this;
    const at=clamp(finite(t)?t:0,0,v.duration),contact=finite(v.touch)&&v.touch>=0&&v.touch<=v.duration;
    const left=v.touch-at;
    const label=contact?(Math.abs(left)<.05?'Touchdown':left>0?'Touchdown in '+timeLabel(left):timeLabel(-left)+' after touchdown'):'';
    put(ui.clock,timeLabel(at)+' / '+timeLabel(v.duration));
    put(ui.event,label);
    attr(ui.seek,'aria-valuemax',v.duration);attr(ui.seek,'aria-valuenow',+at.toFixed(2));
    attr(ui.seek,'aria-valuetext',timeLabel(at)+' of '+timeLabel(v.duration)+(label?' · '+label:''));
    ui.seek.style.setProperty('--at',(100*at/v.duration).toFixed(3)+'%');
    hide(ui.contact,!contact);
    if(contact)ui.contact.style.left=(100*v.touch/v.duration).toFixed(3)+'%';
    const where=whereLabel(v.bearing,v.range);
    const status=v.paused?'PAUSED':at>=v.duration?'ENDED':'REPLAY';
    put(ui.expand.querySelector('b'),status+'  ·  '+(contact&&left>0?'T−'+timeLabel(left,0):timeLabel(at,0)));
    put(ui.expand.querySelector('small'),where||v.notice||'Watch my arrival');
    attr(ui.expand,'aria-label','Expand arrival controls · '+status+(where?' · '+where:''));
    hide(ui.where,!v.playing||!where);
    put(ui.where.querySelector('span'),where);
    ui.back.disabled=at<=0||!v.valid;
  }

  update(view){
    const previous=this.view;
    this.view=view;
    const {ui,root}=this;
    const expanded=!!view.visible&&!!view.open,active=!!view.playing;
    const folded=!expanded&&active;
    const changed=view.id!==previous?.id||view.duration!==previous?.duration;
    if(!expanded||changed||!view.valid){
      this.cancelDrag();
    }
    if(!expanded||changed||!(view.items?.length>1)){
      this.picking=false;
      hide(ui.list,true);attr(ui.select,'aria-expanded','false');
    }
    if(changed||expanded!==!!previous?.open||active!==!!previous?.playing)ui.body.scrollTop=0;
    hide(root,!view.visible);
    if(!view.visible){this.layoutKey=null;return;}
    const done=active&&view.at>=view.duration-1.1e-6;
    // The walker samples a new time and bearing every frame. Rebuild only
    // when the controls change so the user's focus and scroll stay put.
    const signature=JSON.stringify([expanded,active,view.paused,view.valid,view.notice,view.title,
      view.id,view.duration,view.touch,view.mode,view.lead,done,this.picking]);
    if(this.layoutKey===signature&&this.lastItems===view.items){
      if((expanded||active)&&view.duration>0)this.time(this.drag?.at??view.at);
      return;
    }
    this.layoutKey=signature;this.lastItems=view.items;
    attr(root,'data-folded',folded);attr(root,'data-playing',active);
    hide(ui.open,expanded||folded);hide(ui.box,!expanded&&!folded);
    attr(ui.open,'aria-expanded',expanded);attr(ui.expand,'aria-expanded',expanded);
    if(!expanded&&!active){
      const tip=ui.open.querySelector('small'),reason=!view.valid&&view.duration>0?view.notice||'':'';
      put(tip,reason);hide(tip,!reason);
      return;
    }
    hide(ui.head,folded);hide(ui.expand,!folded);hide(ui.body,folded);
    if(expanded)this.names();
    const available=availableWindows(view.touch,view.duration);
    const notice=view.notice||(!view.valid?'No compatible recording available yet.':'');
    put(ui.notice,notice);hide(ui.notice,!notice||this.picking);
    hide(ui.cues,this.picking||!view.duration);
    hide(ui.cues.querySelector('b'),!available.length);
    hide(ui.full,!view.duration);ui.full.disabled=!view.valid;
    attr(ui.full,'aria-pressed',view.mode==='full');
    for(const b of this.presets){
      const n=Number(b.dataset.seconds);
      hide(b,!available.includes(n));b.disabled=!view.valid;
      attr(b,'aria-pressed',view.mode==='arrival'&&view.lead===n);
    }
    ui.pass.disabled=!view.valid;
    attr(ui.pass,'aria-pressed',view.mode==='pass');
    hide(ui.time,this.picking||!view.duration);
    attr(ui.seek,'aria-disabled',!view.valid);ui.seek.tabIndex=view.valid?0:-1;
    hide(ui.actions,!active&&!view.duration);
    hide(ui.again,folded||!active);hide(ui.back,folded);hide(ui.look,!active&&!view.duration);hide(ui.stop,!active);
    ui.look.disabled=!view.valid&&!active;
    ui.again.disabled=!view.valid;
    ui.play.disabled=!view.valid&&!active;
    const command=!active?'Play':done?'Replay':view.paused?'Resume':'Pause';
    if(command!==this.command){
      this.command=command;
      ui.play.querySelector('span').innerHTML=svg(command==='Pause'?'pause':'play')+command;
    }
    attr(ui.play,'aria-label',command+' recorded aircraft');
    attr(ui.play,'title',ui.play.disabled?notice:command+' recorded aircraft · K');
    if(view.duration>0)this.time(this.drag?.at??view.at);
  }

  destroy(){
    this.abort.abort();this.cancelDrag();
    this.root.remove();this.style.remove();
    this.view=null;
  }
}
