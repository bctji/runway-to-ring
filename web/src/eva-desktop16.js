// Companion controls for an open Ring walk. Capture only while wearing
// the powered pack. Flight, normal walking and VR retain their inputs. MIT.
export function bindPack16(ctx,v){
 const pane=document.createElement('section');
 pane.id='eva16';pane.hidden=true;pane.setAttribute('aria-label','EVA pack');
 const style=document.createElement('style');
 style.textContent=`
 #eva16{position:fixed;z-index:8;right:14px;top:76px;max-height:calc(100dvh - 92px);overflow:auto;
 width:min(296px,calc(100vw - 28px));border:1px solid #8abace60;border-radius:14px;color:#f3fbff;
 background:linear-gradient(138deg,#122a40f7,#061522f2);box-shadow:0 8px 24px #00101d40;
 font:500 14px/1.4 var(--sans,system-ui);padding:14px;pointer-events:auto}
 #eva16[hidden],body:not(.walking) #eva16,body.clear #eva16{display:none}
 #eva16 h3{font:700 12px/1.5 var(--mono,monospace);letter-spacing:.12em;color:#7af0d2;margin:0}
 #eva16 b{display:block;font-size:20px;letter-spacing:-.025em;margin:4px 0 10px}
 #eva16 p{color:#bdd0dd;font-size:13px;margin:8px 0}
 #eva16 output{font:600 13px/1.6 var(--mono,monospace);white-space:pre;color:#dff3ff}
 #eva16 button{border:1px solid #7198b85e;border-radius:7px;padding:8px;background:#1b364d;font-weight:600;color:#f7fbff;cursor:pointer}
 #eva16 button:hover,#eva16 button[aria-pressed=true]{background:#206aa7}
 #eva16 button:disabled{opacity:.48;cursor:default}
 #eva16 .eda{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-top:10px}
 #eva16 .wide{grid-column:1/-1;background:#ffbe63;color:#122235}
 #eva16 small{display:block;font-weight:600;color:#ffca82;margin-top:8px}
 #eva16.compact{width:174px;padding:7px}
 #eva16.compact button{display:block;width:100%}
 #eva16.compact .flight,#eva16:not(.compact) .entry{display:none}
 `;
 pane.innerHTML=`<button type="button" class="entry" data-id="arm">Arm EVA pack · P</button>
 <div class="flight"><h3>EVA &nbsp; / &nbsp; PACK 16</h3><b></b><output></output><small></small>
 <div class="eda">${['prev','next','target','assist','law','guard','release','log','stow'].map(k=>'<button data-id="'+k+'" type="button"'+(k==='stow'?' class="wide"':'')+'></button>').join('')}</div>
 <p>WASD move · Space rise · Shift descend<br>Arrows steer · Q/E roll · Ctrl brake<br>F fire or reel · X pay out · C release</p></div>`;
 document.head.append(style);document.body.append(pane);
 const keys=new Set(),actions={KeyP:'arm',KeyV:'assist',KeyC:'release',BracketRight:'next',BracketLeft:'prev'};
 function act(id){
   const e=v.eva;if(!e)return;
   if(id==='log'){
     const data=(e.frame?e.recording():e.saved||[]).map(r=>JSON.stringify(r)).join('\n');
     if(!data)return;
     const a=document.createElement('a');a.download='EVA-flight-16.jsonl';
     a.href=URL.createObjectURL(new Blob([data+'\n'],{type:'application/x-ndjson'}));a.click();
     setTimeout(()=>URL.revokeObjectURL(a.href),2000);return;
   }
   if(id==='arm'&&e.active)id='stow';
   if(id==='stow'&&e.pack.o.failed)id='retry';
   const msg=e.action(id);
   if(msg)ctx.say(msg);keys.clear();ctx.input.held.clear();
 }
 pane.onclick=ev=>{const b=ev.target.closest('[data-id]');if(!b)return;b.blur();act(b.dataset.id);};
 for(const type of ['click','pointerdown','wheel'])pane.addEventListener(type,e=>e.stopPropagation());
 function key(e){
   // A key held before opening the language panel still owns its release.
   if(e.type==='keyup'&&keys.delete(e.code))return;
   const suit=v.eva;
   if(ctx.xr?.active||!suit?.available||e.altKey||e.metaKey||document.querySelector('dialog[open]'))return;
   if(!suit.active&&e.code!=='KeyP')return;
   if(e.ctrlKey&&e.type==='keydown'&&!e.code.startsWith('Control'))return;
   if(!actions[e.code]&&!/^(Arrow(Left|Right|Down|Up)|Shift(Left|Right)|Control(Left|Right)|Space|Key[WASDQEFX])$/.test(e.code))return;
   e.preventDefault();e.stopImmediatePropagation();
   if(e.type==='keyup'){keys.delete(e.code);return;}
   if(e.repeat)return;
   if(actions[e.code])act(actions[e.code]);else keys.add(e.code);
 }
 window.addEventListener('keydown',key,true);window.addEventListener('keyup',key,true);
 window.addEventListener('blur',()=>{keys.clear();v.eva?.neutral();});
 let fired=false;
 v.clearPackKeys25=()=>{keys.clear();fired=false;v.eva?.neutral()};
 return ()=>{
   const e=v.eva;
   pane.hidden=!!ctx.xr?.active||!e?.available||!!v.reading||!v.on||!!v.down||!!v.arrival?.clock?.playing;
   if(pane.hidden){keys.clear();return;}
   pane.classList.toggle('compact',!e.active);
   if(!e.active){keys.clear();fired=false;return;}
   const a=e.info(),has=k=>+keys.has(k),fire=has('KeyF');
   e.control({forward:has('KeyW')-has('KeyS'),side:has('KeyD')-has('KeyA'),lift:has('Space')-+(!!(has('ShiftLeft')||has('ShiftRight'))),
     yaw:has('ArrowRight')-has('ArrowLeft'),pitch:has('ArrowDown')-has('ArrowUp'),roll:has('KeyE')-has('KeyQ'),
     brake:!!(has('ControlLeft')||has('ControlRight')),fire:!!fire&&!fired,reel:has('KeyX')?-1:fire&&a.line&&fired===2?1:0,
     ray:{pos:[0,0,0],quat:[0,0,0,1]}});
   fired=fire?fired||(a.line?2:1):0;
   const fmt=n=>Number.isFinite(n)?n.toFixed(1):'—';
   const text=(k,x)=>{const el=pane.querySelector(k);if(el.textContent!==x)el.textContent=x;};
   text('b',a.route);
   text('output',[(a.distance>999?(a.distance/1000).toFixed(2)+' km':Math.round(a.distance)+' m')+'   '+(a.eta!=null?Math.ceil(a.eta)+' s':Math.round(a.bearing)+'°'),
    'ALT '+fmt(a.height)+' m    '+fmt(a.speed)+' m/s',
    'PROP '+fmt(a.fuel)+' kg    AIR '+Math.floor(a.air/60)+' min',
    'PWR '+Math.round(a.charge*100)+'%   '+fmt(a.pressure/1000)+' kPa',
    a.snag?'SNAG · X pay out · C release':a.line?'LINE '+fmt(a.line)+' m   '+Math.round(a.tension)+' N':a.aim||'HEAT '+Math.round(a.heat*100)+'%   '+Math.round(a.thrust)+' N'].join('\n'));
   const detail=a.failed?a.note||'Flight ended':a.planNote||a.note||
     (a.assist?'Automatic burns · steer to take over':a.guided?'Guidance only · fly by hand':'Fly by hand');
   text('small',detail);
   for(const [id,label] of Object.entries({prev:'‹ Previous',next:'Next ›',target:a.guided?'Director on':'Director',assist:a.assist?'Cancel auto':'Auto flight',law:a.law,
      guard:a.protect?'Guard on':'Guard off',release:'Release line',log:'Save log',stow:a.failed?'Retry at ladder':'Stow pack · P'})){
     const k='button[data-id="'+id+'"]',b=pane.querySelector(k);text(k,label);
     b.disabled=id==='stow'?!a.failed&&!a.canStow:id==='release'?!a.line:id==='log'?false:
       a.failed||a.assist&&['next','prev','target'].includes(id)||id==='target'&&!a.canTarget&&!a.guided||id==='assist'&&!a.assist&&!a.canTarget;
     if(['guard','assist','target'].includes(id))b.setAttribute('aria-pressed',String(id==='guard'?a.protect:id==='assist'?a.assist:a.guided));
   }
 };
}
