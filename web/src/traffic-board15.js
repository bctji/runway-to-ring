import {freightRows18} from './freight18.js';
// Web 15 · desktop traffic board. A reader of accepted observations. MIT.
// Simulation time only. Closing, filtering and changing the view have no
// authority to release a runway, move a vehicle or consume a clearance.
const two=n=>String(n).padStart(2,'0');
function clock(t){
  const s=Math.max(0,Math.floor(t));
  return two(Math.floor(s/3600))+':'+two(Math.floor(s/60)%60)+':'+two(s%60);
}
const labels={
  roll:'Takeoff roll',lineup:'Line up',hold:'Hold short',holding:'Holding',
  'departure held':'Held at pad','go-around':'Go around',rollout:'Rollout',
  inbound:'Inbound',lowering:'Lowering',transfer:'Transfer',exit:'Vacating',
  climb:'Climb',final:'Final',flare:'Flare',downwind:'Downwind',base:'Base turn',
  crosswind:'Crosswind',service:'Servicing',ready:'Ready',taxi:'Taxi',
  braking:'Braking',stopped:'Stopped',parked:'Parked'
};
const inbound=new Set(['inbound','holding','downwind','base','final','flare','lowering','rollout','go-around']);
const outbound=new Set(['hold','lineup','roll','climb','crosswind','transfer','ready','departure held']);
const caution=new Set(['stopped','braking','go-around','holding','hold','departure held']);
const arrows={arrival:'↘',departure:'↗',surface:'∙'};
const waiting=new Set(['holding','hold','departure held','go-around','braking','stopped']);
const title=s=>s?s[0].toUpperCase()+s.slice(1):'';
function row15(a,ring,t,airport) {
  const phase=a.phase||'';
  const direction=Object.hasOwn(arrows,a.direction)?a.direction:
    inbound.has(phase)?'arrival':outbound.has(phase)?'departure':'surface';
  // Earth ETA is a granted touchdown timestamp. The Ring reports remaining
  // seconds directly. Neither can be inferred from heading or speed.
  let left=null;
  if(!waiting.has(phase)&&direction==='arrival'){
    if(Number.isFinite(a.eta))left=ring?a.eta:a.eta-t;
    else if(!ring&&a.eta===undefined){
      const status=airport?.runwayStatus?.(a.runway);
      if(status?.approach===a.id&&Number.isFinite(status?.touchdown))left=status.touchdown-t;
    }
  }
  const seconds=Number.isFinite(left)&&left>=0?Math.ceil(left):null;
  const speed=Number.isFinite(a.speed)&&a.speed>.25?
    (ring?Math.round(a.speed)+' m/s':Math.round(a.speed*3600/1852)+' kt'):'—';
  const value=seconds===null?speed:Math.floor(seconds/60)+':'+two(seconds%60);
  return {call:a.callsign||'—',route:String((ring?a.pad:a.runway)??'—'),
    status:labels[phase]??title(phase.replaceAll('-',' ')),direction,value,
    note:a.reason||a.clearance||'',attention:caution.has(phase),eta:seconds!==null};
}
export function trafficBoardData15(ctx) {
  const {traffic15:traffic,s}=ctx, t=Number.isFinite(s?.t)?s.t:0;
  const ring=Number.isFinite(s?.ringRange)&&s.ringRange<18000;
  const enabled=!!traffic&&traffic.enabled!==false;
  const flights=enabled?(ring?traffic.ships:traffic.air)??[]:[];
  const list=ring&&enabled?[...flights,...freightRows18(traffic.freight)]:flights;
  const rows=list.map(a=>row15(a,ring,t,traffic.airport));
  const latest=!ring&&enabled?traffic.airport?.events?.(1)?.at(-1):null;
  const note=ring?rows.find(r=>r.attention&&r.note):null;
  return {ring,enabled,rows,time:clock(t),
    source:ring?'Operations':latest?.role==='pilot'?'Pilot':latest?.role==='operations'?'Operations':'Tower',
    radio:ring?(note?note.call+' · '+note.note:''):latest?.text||'',
    radioTime:Number.isFinite(latest?.t)?clock(latest.t):''};
}

const css=`
#traffic-board15 {
  --muted:#a2b9cc; --ice:#9addff; --mint:#83e8c9; --amber:#f7c379;
  --border:#a5cde82d; --row:27px;
  position:fixed; left:var(--edge-l,12px); top:calc(var(--edge-t,10px) + 66px);
  width:min(352px,calc(100vw - var(--edge-l,12px) - var(--edge-r,12px)));
  max-height:min(490px,calc(100dvh - 220px)); min-height:0; box-sizing:border-box;
  z-index:3; display:flex; flex-direction:column; overflow:hidden; pointer-events:auto;
  font:500 12px/1.35 var(--sans,system-ui); color:#eef6ff;
  background:linear-gradient(142deg,#122942f5 0%,#0a192dee 38%,#081528f5);
  border:1px solid #a8d7ff47; border-radius:12px; box-shadow:0 10px 26px #020b1f45,inset 0 1px #fff1;
  -webkit-backdrop-filter:blur(12px); backdrop-filter:blur(12px); color-scheme:dark;
}
#traffic-board15 [hidden],#traffic-board15[hidden],
body:is(.replay,.replaying,.filming,.clear,.first,.walking,.ended,.impact) #traffic-board15,
body:has(#help.shown,#sticks.shown,#scenes.shown,#score.shown,dialog[open]) #traffic-board15 {display:none}
#traffic-board15 * {box-sizing:border-box}
#traffic-board15 header,#traffic-board15 nav,#traffic-board15 footer,#traffic-board15 button {
  display:flex; align-items:center; gap:8px; flex:none;
}
#traffic-board15 header {padding:9px 8px 8px 13px}
#traffic-board15 .tb-mark {color:var(--mint); width:20px; height:20px}
#traffic-board15 h2 {font:650 15px/1.25 var(--sans,system-ui);letter-spacing:-.02em; margin:0}
#traffic-board15 time {font:500 12px/1.2 var(--mono,monospace);color:var(--muted);margin-left:auto;white-space:nowrap}
#traffic-board15 time::before {content:"T+";color:var(--mint);margin-right:3px}
#traffic-board15 button {
  min-height:28px; padding:3px 8px; border:1px solid transparent; border-radius:6px;
  background:none; color:var(--muted); font:600 11.5px/1.15 var(--sans,system-ui);
  cursor:pointer; touch-action:manipulation; justify-content:center;
}
#traffic-board15 .tb-close {width:28px; padding:0}
#traffic-board15 button:hover {color:white;background:#e1f4ff17}
#traffic-board15 button:focus-visible {outline:2px solid var(--ice); outline-offset:-2px}
#traffic-board15 nav {gap:2px;padding:0 8px 8px}
#traffic-board15 nav button[aria-pressed=true] {background:#75c9fa20; color:#bde8ff; border-color:#81d0fe3b}
#traffic-board15 .tb-list {overflow:auto; min-height:0; overscroll-behavior:contain; scrollbar-width:thin; scrollbar-color:#4d7088 transparent;touch-action:pan-y}
#traffic-board15 table {width:100%; table-layout:fixed; border-spacing:0; font-variant-numeric:tabular-nums}
#traffic-board15 th,#traffic-board15 td {text-align:left;height:var(--row);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;padding:0 3px}
#traffic-board15 thead th {position:sticky;top:0;z-index:1;background:#172e46;color:#b6cada; font:600 10px/1 var(--mono,monospace); text-transform:uppercase; letter-spacing:.07em; height:23px}
#traffic-board15 tbody td {border-bottom:1px solid #9ec9e813}
#traffic-board15 tbody tr:nth-child(even){background:#98c2ed06}
#traffic-board15 tbody tr:hover {background:#9dd8ff15}
#traffic-board15 tr>*:first-child {width:34%;padding-left:13px;font-weight:650}
#traffic-board15 tr>*:nth-child(2){width:13%;text-align:center}
#traffic-board15 tr>*:last-child {width:22%;text-align:right;padding-right:13px}
#traffic-board15 td:nth-child(2),#traffic-board15 td:last-child {font:500 11.5px/1 var(--mono,monospace);color:#bed4e9}
#traffic-board15 td:last-child[data-eta=true] {color:#9ce7cd}
#traffic-board15 td:nth-child(3) {color:#bacfe0}
#traffic-board15 td b {display:inline-block; width:17px; font:600 14px/1 var(--sans,system-ui)}
#traffic-board15 tr[data-dir=arrival] td:nth-child(3) {color:var(--mint)}
#traffic-board15 tr[data-dir=departure] td:nth-child(3) {color:var(--ice)}
#traffic-board15 tr[data-warn=true] td:nth-child(3) {color:var(--amber)}
#traffic-board15 .tb-radio {padding:9px 13px; background:#020b1940; border-top:1px solid var(--border); overflow-wrap:anywhere}
#traffic-board15 .tb-radio strong {font:600 10px/1.2 var(--mono,monospace);text-transform:uppercase;color:var(--ice);letter-spacing:.09em;display:flex;align-items:center;gap:7px;margin-bottom:4px}
#traffic-board15 .tb-radio strong::before {content:"";width:5px;height:5px;border-radius:50%;background:var(--mint)}
#traffic-board15 .tb-empty {padding:16px 13px;margin:0;color:var(--muted)}
#traffic-board15 footer {padding:6px 10px;justify-content:space-between;border-top:1px solid var(--border);color:var(--muted);font-size:11px}
#traffic-board15 .tb-spot {gap:6px; color:#dbf2ff;background:#b6ddff0d;border-color:var(--border)}
@media(max-height:640px) {
  #traffic-board15 {--row:24px;max-height:calc(100dvh - 112px);top:calc(var(--edge-t,10px) + 54px)}
  #traffic-board15 header,#traffic-board15 footer,#traffic-board15 .tb-radio {padding-block:4px}
  #traffic-board15 nav {padding-bottom:4px}
}
@media(max-width:420px) {
  #traffic-board15 {font-size:11px;width:min(326px,calc(100vw - 24px))}
  #traffic-board15 tr>*:first-child{padding-left:8px}
  #traffic-board15 tr>*:last-child{padding-right:8px}
  #traffic-board15 button {padding-inline:5px}
  #traffic-board15 td b {width:13px}
}
@media(max-height:355px) {
  #traffic-board15 {max-height:calc(100dvh - 24px);top:var(--edge-t,10px)}
  #traffic-board15 nav {display:none}
}`;

const art=(path,size=16)=>'<svg aria-hidden="true" width="'+size+'" height="'+size+
  '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="'+path+'"/></svg>';
function blocked(ctx) {
  return !!(ctx.xr?.active||ctx.xr?.foot||ctx.replay?.playing||ctx.cinema?.playing||
    ctx.autoland?.film?.on||ctx.walk?.v?.arrival?.clock?.playing||ctx.atlas?.box?.open||
    ctx.equipment?.dialog?.open||ctx.recorder?.dialog?.open);
}
function setText(el,value){if(el.textContent!==value)el.textContent=value;}
const filters=[['all','All'],['arrival','Arrivals'],['departure','Departures'],['surface','Ground']];
export function createTrafficBoard15(ctx) {
  const board=document.createElement('section'),style=document.createElement('style');
  style.textContent=css;document.head.append(style);
  board.id='traffic-board15';board.hidden=true;
  board.setAttribute('aria-labelledby','tb-title15');
  // Only the static shell is markup. All flight data enters through textContent.
  board.innerHTML=`
    <header><span class="tb-mark">${art('M3 14l7-3 3-8 2-1-1 8 6-2q3-.6 2 1.3l-9 5L9 21l-2 .5 1-6-4 1-2-3z',20)}</span>
      <h2 id="tb-title15"></h2><time title="Simulation time"></time>
      <button type="button" class="tb-close" aria-label="Close traffic board">${art('M6 6l12 12M6 18L18 6')}</button>
    </header>
    <nav aria-label="Filter flights">${filters.map(([key,label])=>'<button type="button" data-filter="'+key+'">'+label+'</button>').join('')}</nav>
    <div class="tb-list" tabindex="0" aria-label="Live traffic">
      <table><thead><tr><th scope="col">Flight</th><th scope="col">RWY</th><th scope="col">Movement</th>
        <th scope="col" title="Time to touchdown or ground speed">ETA / GS</th></tr></thead><tbody></tbody></table>
      <p class="tb-empty"></p>
    </div>
    <div class="tb-radio" role="status"><strong></strong><span></span></div>
    <footer><span></span><button type="button" class="tb-spot" title="Cycle spotting views · V to return">
      ${art('M3 7h4l2-3h6l2 3h4v12H3z M15.5 13a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0')} Spot next</button></footer>`;
  document.body.append(board);
  const el=q=>board.querySelector(q);
  const list=el('tbody'),nav=el('nav'),radio=el('.tb-radio'),spot=el('.tb-spot');
  const buttons=[...nav.querySelectorAll('button')],data=[];
  let open=false,filter='all',last=-1,place=null;
  const trigger=()=>document.querySelector('[data-cmd="traffic15"]');
  function row(i){
    if(data[i])return data[i];
    const tr=list.insertRow();
    const call=tr.insertCell(),route=tr.insertCell(),state=tr.insertCell(),value=tr.insertCell();
    const icon=document.createElement('b'),label=document.createElement('span');
    icon.setAttribute('aria-hidden','true');state.append(icon,label);
    return data[i]={tr,call,route,state,value,icon,label};
  }
  function update(next=ctx,force=false) {
    ctx=next;
    if(!open)return;
    if(blocked(ctx)){board.hidden=true;last=-1;return;}
    board.hidden=false;
    const tick=Math.floor((ctx.s?.t??0)*5);
    if(!force&&tick===last)return;
    last=tick;
    const d=trafficBoardData15(ctx);
    if(place!==d.ring){filter='all';place=d.ring;el('.tb-list').scrollTop=0;}
    nav.hidden=d.ring;spot.hidden=!d.enabled;
    setText(el('h2'),d.ring?'Ring traffic':'DFW traffic');
    setText(el('time'),d.time);
    setText(el('thead th:nth-child(2)'),d.ring?'Pad':'RWY');
    for(const button of buttons)button.setAttribute('aria-pressed',String(button.dataset.filter===filter));
    const rows=filter==='all'?d.rows:d.rows.filter(r=>r.direction===filter);
    for(let i=0;i<rows.length;i++){
      const r=rows[i],item=row(i);
      item.tr.hidden=false;
      setText(item.call,r.call);setText(item.route,r.route);
      setText(item.label,r.status);setText(item.icon,arrows[r.direction]);setText(item.value,r.value);
      item.state.title=[title(r.direction),r.note].filter(Boolean).join(' · ');
      item.state.setAttribute('aria-label',[r.direction,r.status,r.note].filter(Boolean).join(', '));
      item.tr.dataset.dir=r.direction;item.tr.dataset.warn=String(r.attention);
      item.value.dataset.eta=String(r.eta);
    }
    for(let i=rows.length;i<data.length;i++)data[i].tr.hidden=true;
    const empty=el('.tb-empty');
    empty.hidden=!!rows.length;
    setText(empty,!d.enabled?'Traffic is off.':d.rows.length?'No flights in this group.':'No current tracks.');
    radio.hidden=!d.radio;
    setText(el('.tb-radio strong'),d.source+(d.radioTime?'  ·  '+d.radioTime:''));
    setText(el('.tb-radio span'),d.radio);
    const lens=ctx.spot15?String(ctx.spot15).replaceAll('-',' ').toUpperCase():'';
    setText(el('footer span'),rows.length+(rows.length===1?' flight':' flights')+(lens?'  ·  '+lens:''));
  }
  function close(){
    open=false;board.hidden=true;trigger()?.setAttribute('aria-expanded','false');
  }
  function toggle(){
    if(open){close();return;}
    if(blocked(ctx))return;
    open=true;
    const b=trigger();
    b?.setAttribute('aria-expanded','true');b?.setAttribute('aria-controls',board.id);
    update(ctx,true);
  }
  el('.tb-close').addEventListener('click',close);
  for(const b of buttons)b.addEventListener('click',()=>{
    filter=b.dataset.filter;el('.tb-list').scrollTop=0;update(ctx,true);
  });
  spot.addEventListener('click',()=>{
    if(!board.hidden&&!blocked(ctx)){ctx.command('spot15');update(ctx,true);}
  });
  for(const type of ['pointerdown','wheel','click'])board.addEventListener(type,e=>e.stopPropagation());
  board.addEventListener('keydown',e=>{
    if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close();trigger()?.focus();}
  });
  return {toggle,close,update};
}
