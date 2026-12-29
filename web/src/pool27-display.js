// The active dispatch is an instrument on the current observer. It does
// not render a separate landscape, aircraft or trajectory. MIT.
import {speech27 as w} from './words27.js';

export const panel27=`
<aside class="link27" hidden>
 <div class="band27"><span class="call27"><i></i><b></b></span><span class="clock27"></span><span class="rate27"></span></div>
 <strong class="now27"></strong>
 <div class="rail27" aria-hidden="true"><span></span><span></span><span></span><span></span><span></span></div>
 <div class="fix27"><div><small></small><output></output></div><div><small></small><output></output></div><div><small></small><output></output></div></div>
 <div class="watch27"></div>
 <div class="routes27"></div>
 <div class="linkActions27"><button type="button" data-home24="mission27"></button><button type="button" data-home24="camera27"></button><button type="button" data-home24="dispatch27">•••</button></div>
</aside><div class="reticle27" hidden><span></span></div>`;

export const style27=`
#district24[aria-busy=true]{background:#04121fc2;pointer-events:auto;display:grid;place-items:center}
#district24[aria-busy=true] :is(.d24-live,.d24-panel){display:none}
#district24 .opening27{border-left:4px solid var(--honey);padding:19px 28px;background:var(--base);box-shadow:0 8px 30px #0003;max-width:90vw}
#district24 .opening27 strong{display:block;font-size:clamp(20px,2.6vw,32px);font-weight:650;line-height:1.15;margin-bottom:.4em}
#district24 .opening27 span{color:var(--foam);font-size:15px}
#district24 .opening27 span:before{content:"";display:inline-block;margin-right:10px;width:8px;height:8px;border-radius:50%;background:var(--foam)}
@media(prefers-reduced-motion:no-preference){#district24 .opening27 span:before{animation:signal27 1.2s ease-in-out infinite alternate}}
@keyframes signal27{from{opacity:.3}to{opacity:1}}
#district24 .d24-panel button[data-home24^="log-row-"]:disabled{opacity:1;color:#edf9ff;background:#102e42;border-color:#31566a}
#district24 .d24-panel button[data-home24^="log-row-"] small{color:#9cead4;font-variant-numeric:tabular-nums;white-space:pre-wrap}
#district24 .link27{position:absolute;left:var(--safe);bottom:65px;
 width:min(364px,calc(100vw - 2 * var(--safe)));color:#f8fbff;
 background:linear-gradient(125deg,#081c2af7,#071a29e8);border:1px solid #8dc1cd6e;
 border-radius:12px;box-shadow:0 5px 18px #05142150;padding:13px 15px 14px;
 font:500 14px/1.32 system-ui,'Ring CJK',sans-serif;font-variant-numeric:tabular-nums}
#district24 .band27,#district24 .call27,#district24 .linkActions27{align-items:center;display:flex;gap:8px}
#district24 .band27{font:bold 12px/1.35 Consolas,'Ring CJK',monospace;letter-spacing:.04em}
#district24 .call27{color:var(--foam);margin-right:auto;text-transform:uppercase}
#district24 .call27 i{width:7px;height:7px;border-radius:50%;background:var(--foam);box-shadow:0 0 8px #64dbca60}
#district24 .clock27{color:#f3f8ff}
#district24 .rate27{color:var(--honey);font-size:14px}
#district24 .now27{display:block;font-size:21px;font-weight:660;letter-spacing:-.35px;line-height:1.25;margin-top:6px}
#district24 .rail27{display:flex;gap:3px;margin:10px 0}
#district24 .rail27 span{height:3px;border-radius:2px;background:#325162;flex:1}
#district24 .rail27 span.flown{background:var(--foam)}
#district24 .rail27 span.present{background:var(--honey)}
#district24 .fix27{display:grid;grid-template-columns:1fr 1fr 1.21fr;gap:5px;margin-bottom:9px}
#district24 .fix27 div{border-left:1px solid var(--line);padding-left:10px;min-width:0}
#district24 .fix27 div:first-child{border:0;padding:0}
#district24 .fix27 small{font:600 11px/1.25 system-ui,'Ring CJK',sans-serif;text-transform:uppercase;letter-spacing:.04em;color:#aac7d6}
#district24 .fix27 output{display:block;color:white;font:600 15px/1.5 Consolas,'Ring CJK',monospace;white-space:nowrap}
#district24 .watch27{margin-bottom:11px;color:#cae4f0;line-height:1.25;overflow-wrap:break-word;min-height:1.25em}
#district24 .link27.aiming{border-color:#f1bd71d9}
#district24 .link27.aiming .now27,#district24 .link27.aiming .watch27{color:#ffdb97}
#district24 .routes27{display:flex;gap:4px;margin-bottom:9px}
#district24 .routes27 button{border-color:transparent;min-height:35px;padding:5px 6px;background:#203a49;color:#deedfa;flex:1;font-size:12px}
#district24 .routes27 button[aria-pressed=true]{border-color:#ffce82cc;color:#ffd496;background:#2e3e42}
#district24 .linkActions27{gap:6px}
#district24 .linkActions27 button{flex:1;font-size:13px;padding:7px;min-height:39px}
#district24 .linkActions27 [data-home24="mission27"]{flex:1.32;background:var(--foam);color:#051c25}
#district24 .linkActions27 [data-home24="dispatch27"]{flex:0 0 39px}
#district24 .reticle27{position:absolute;width:34px;height:34px;transform:translate(-50%,-50%);filter:drop-shadow(0 1px 2px #001a28)}
#district24 .reticle27::before{content:'';position:absolute;inset:0;border:2px solid #ffe1a6;border-radius:9px;
 clip-path:polygon(0 0,19% 0,19% 20%,80% 20%,80% 0,100% 0,100% 19%,80% 19%,80% 81%,100% 81%,100% 100%,81% 100%,81% 80%,19% 80%,19% 100%,0 100%,0 81%,20% 81%,20% 19%,0 19%)}
#district24 .reticle27 span{position:absolute;left:50%;transform:translateX(-50%);top:105%;font:600 13px/1.4 Consolas,monospace;color:#ffdc9c;white-space:nowrap}
@media(pointer:coarse){#district24 .link27{bottom:160px}}
@media(max-width:700px),(max-height:555px){
#district24 .link27{padding:9px 11px;bottom:56px;width:min(316px,calc(100vw - 16px))}
#district24 .link27 .now27{font-size:17px}#district24 .fix27{margin-bottom:5px}
#district24 .link27 .watch27{font-size:12px;margin-bottom:8px}
#district24 .link27 .rail27{margin:6px 0}#district24 .fix27 small{font-size:10px}
#district24 .fix27 output{font-size:13px}#district24 .linkActions27 button{font-size:12px;padding:5px}
}
@media(pointer:coarse) and (max-width:700px){#district24 .link27{bottom:148px}}
@media(max-height:520px){#district24 .link27{bottom:10px;left:50%;transform:translateX(-50%);width:min(325px,47vw)}
#district24 .link27 .fix27,#district24 .link27 .rail27,#district24 .link27 .band27{display:none}
#district24 .link27:not([hidden])~p{display:none}}
`;

const put=(e,str)=>{if(e.textContent!==str)e.textContent=str};
export function show27(el,h,a,camera){
 const panel=el.querySelector('.link27'),pin=el.querySelector('.reticle27');
 const q=a.trip;
 panel.hidden=!q||h.paused||h.hidden||q.suppressed||h.area.pc||h.area.rc||a.hd;
 pin.hidden=true;
 if(panel.hidden)return;
 const take=s=>panel.querySelector(s);
 panel.classList.toggle('aiming',q.aim||q.listening);
 put(take('.call27 b'),(q.feed?w('live')+'  /  ':'')+w('aircraft')+'   ·   01');
 put(take('.clock27'),'T+'+q.clock);
 put(take('.rate27'),q.speed);
 put(take('.now27'),q.issue||(q.aim&&!q.feed?q.following?w('look'):q.cue:q.state));
 const values=[[q.seen?w('range'):w('altitude'),q.seen?q.range:q.height],
   [w('fuel'),q.fuel],[q.eta?q.label:w('destination'),q.eta||q.status]];
 if(q.parked||q.aim||q.ready||q.failed||q.issue)values[2]=q.ready?['DFW','17C']:q.aim?[w('elevation'),q.elev]:['Gateway',w('landing')];
 for(const [i,node] of [...panel.querySelectorAll('.rail27 span')].entries()){
   node.className=i<q.stage?'flown':i===q.stage?'present':''
 }
 for(const [i,node] of [...panel.querySelectorAll('.fix27 div')].entries()){
   put(node.querySelector('small'),values[i][0]);put(node.querySelector('output'),values[i][1])
 }
 const detail=q.impact||(q.listening?w('listenNow'):'')||(q.ready?q.queued?w('previous'):q.label:
   q.parked?w('deck'):q.aim?q.sub+(q.audio?'    /    '+q.audio:''):
   q.feed?q.status:q.seen?q.sub+'   '+q.arrows:q.status);
 put(take('.watch27'),detail);
 const row=take('.routes27');row.hidden=!q.ready;
 if(q.ready){
   const sig=q.routes.join('/')+'/'+q.lang;
   if(row.dataset.options!==sig){
     row.replaceChildren(...q.routes.map(route=>{
       const b=document.createElement('button');b.type='button';b.dataset.home24='route27-'+route;
       b.textContent=w(route);return b
     }));
     row.dataset.options=sig
   }
   for(const b of row.children){
     const on=String(b.dataset.home24==='route27-'+q.route);
     if(b.getAttribute('aria-pressed')!==on)b.setAttribute('aria-pressed',on)
   }
 }
 const main=take('[data-home24="mission27"]'),feed=take('[data-home24="camera27"]'),more=take('[data-home24="dispatch27"]');
 main.hidden=!q.primary||q.main==='camera27'||q.failed;
 put(main,q.primary?((q.key==='Z'?'Z':q.key)+'  '+q.primary):'');
 feed.hidden=q.failed||q.recovering;put(feed,'V  '+q.view);
 more.setAttribute('aria-label',w('dispatch27'));more.title=w('dispatch27');
 const t=h.beacon?.track;
 if(q.show&&q.seen&&!q.feed&&!h.area.sheltered&&t?.local&&camera&&camera.isPerspectiveCamera){
   const p=camera.position.clone().fromArray(t.local);
   const d=p.length(),near=Math.max(.1,d);
   p.applyMatrix4(camera.matrixWorldInverse);
   if(p.z>=0||near<1)return;
   // The camera can still be set to the far sky depth interval.
   const x=-p.x/p.z*camera.projectionMatrix.elements[0],y=-p.y/p.z*camera.projectionMatrix.elements[5];
   if(!Number.isFinite(x+y)||Math.abs(x)>.94||Math.abs(y)>.86)return;
   const size=Math.min(Math.max(innerHeight,innerWidth)*.42,Math.max(32,1.35*innerHeight*camera.projectionMatrix.elements[5]*21/near));
   pin.style.cssText='left:'+((x+1)*50)+'%;top:'+((1-y)*50)+'%;width:'+size+'px;height:'+size+'px;';
   pin.hidden=false;put(pin.firstChild,q.range)
 }
}
