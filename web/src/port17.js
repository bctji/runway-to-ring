import {Freight18,freightName18} from './freight18.js';
// One service desk. Headset pointers and the screen use identical predicates and actions.
// It observes the flight clock. There is no timer behind a paused aircraft. MIT.
import {delta17,PRESETS17,TANK17,FLOW17,mountSurface17} from './surface17.js';
const tons=n=>(Math.max(0,n)/1000).toFixed(2)+' t';
const force=n=>((n||0)/1000).toFixed(1)+' kN';
const stLimit=(d,s)=>s.prop+d.stock;
const row=(id,name,sub,enabled=true)=>({id,name,sub,enabled:!!enabled});
const missionLabels=['Local','Transfer','Extended','Full tank'];
export class Port17 {
 constructor(ctx,params){
   this.ctx=ctx;this.tab='fuel';this.open=false;this.stamp='';this.last=-1;
   this.d=mountSurface17(ctx.core,params.get('classic')!=='16');
   if(!this.d)return;
   this.freight=this.d.freight=new Freight18(ctx,this);
   ctx.walk?.v?.land?.invalidate18?.();
   this.ui=new PortDisplay17(this);
   this.keys18=new Set();
   const key=ev=>{
     const f=this.freight;
     const k=ev.key.toLowerCase();
     if(ev.type==='keyup'&&this.keys18.delete(k)){
       if(f.remote&&!this.ctx.xr?.active)f.keyboard(this.keys18);
       return;
     }
     if(!f.remote||this.ctx.xr?.active||ev.ctrlKey||ev.metaKey||ev.altKey||document.getElementById('languages20')?.open||ev.target?.closest?.('[data-i18n-skip]'))return;
     if(!['w','a','s','d',' ','shift','v','escape'].includes(k))return;
     ev.preventDefault();ev.stopImmediatePropagation();
     if(k==='v'||k==='escape'){if(ev.type==='keydown'&&!ev.repeat){f.leave();this.keys18.clear();}return;}
     if(ev.type==='keydown')this.keys18.add(k);else this.keys18.delete(k);
     f.keyboard(this.keys18);
   };
   window.addEventListener('keydown',key,true);window.addEventListener('keyup',key,true);
   window.addEventListener('blur',()=>{this.keys18.clear();this.freight.neutral();if(this.freight.remote)this.freight.select('auto');});
 }
 get idle(){
   const {ctx:c}=this;
   return !c.cityGuard?.hit&&!c.core.s.crashed&&!c.cinema?.playing&&!c.autoland?.film?.on&&!c.replay?.playing&&!c.xr?.escape?.active&&!c.walk?.v?.on;
 }
 toggle(show=!this.open){
   this.open=show;this.last=-1;
   if(show&&document.body.classList.contains('controls-open'))document.getElementById('btn-controls')?.click();
 }
 start(id='stand'){
   const c=this.ctx;
   if(id==='freight'||id==='tanker'||id==='cargo'){
     this.start('stand');
     this.tab='freight';
     if(id!=='freight')this.freight.engage(id);
     return;
   }
   if(!c.core.ringAir?.open&&id==='stand'){
      c.command('scene-runway');
      c.core.m._oc_world(1);c.core.read();
   }
   c.command(id==='earth'?'scene-final':id==='arrival'?'scene-approach':'scene-deck');
   if(id==='earth'&&!c.core.s.auto)c.command('return');
   c.core.enableSurface17();
   this.tab=id==='stand'?'fuel':'loads';
   if(c.equipment)c.equipment.fold=true;
   if(!c.xr?.active)this.toggle(true);
 }
 action(id){
   const {ctx:c,d}=this,k=c.core;
   this.last=-1;
   if(!d)return 'Classic flight';
   if(id==='service')this.toggle();
   if(['stand','earth','arrival'].includes(id)){this.start(id);return 'New flight · '+(id==='earth'?'Runway 17C':id==='arrival'?'Pad 2 final':'Pad 2');}
   if(id==='freight'||id==='loads'||id==='fuel'){this.tab=id;return '';}
   if(id==='stop'){d.stop(k);return d.note;}
   if(!this.idle)return 'Unavailable during this activity';
   if(id==='brake'){
      if(!k.s.auto&&k.deck?.onDeck&&c.input.hands.brake<.5)c.command('brake');
      return 'Parking brake requested';
   }
   if(['cargo','tanker','back18','divert18','manual','assist','auto'].includes(id)){
     this.keys18.clear();return this.freight.act(id);
   }
   if(id.startsWith('fill-')){
     const t=Number(id.slice(5));
     if(!d.setTarget(t))return 'Stop pumping before changing the load';
     return 'Target '+tons(t);
   }
   if(id==='start'){
     if(!d.start(k))return d.note||'Check parking conditions';
     return c.xr?.active&&c.xr.menu?'Press B to run the pump':d.note;
   }
   return '';
 }
 status(){
   const {ctx:c,d}=this,s=c.core.s,g=c.core.ground17;
   const remain=Math.max(0,d.target-s.prop);
   const reason=d.reason(c.core);
   return {reason,ship:s.prop,capacity:TANK17,stock:d.stock,prop:s.prop,
     target:d.target,delta:delta17(s.prop),gross:s.mass,available:Math.min(d.stock,remain),
     seconds:Math.ceil(Math.min(remain,d.stock)/FLOW17),armed:d.open,
     title:d.open?'Transfer in progress':s.crashed?'Contact report':c.core.deck?.onDeck?'Pad '+(c.core.deck.pad+1)+' · Zero-One':g?.zone===1?'Runway 17C':'Zero-One',
     note:d.open?d.note:reason&&d.stock<.01?reason:d.note||reason||(d.target>stLimit(d,s)?'Insufficient stock · partial load only':d.target===30000?'Heavy departure · peak thrust near 100%':'Choose the amount to leave in your tank.'),
     heads:[['FUEL',tons(s.prop)],['STORES',tons(d.stock)],['MASS',tons(s.mass)],['IDEAL Δv',(delta17(s.prop)/1000).toFixed(2)+' km/s']]};
 }
 loads(){
   const g=this.ctx.core.ground17,p=this.d.peaks,t=this.d.touch;
   return [
     ['Suction',force(g?.suction),'Fountain',force(g?.fountain)],
     ['Wing lift Δ',force(g?.lift),'Drag saved',force(g?.savedDrag)],
     ['Peak wash',Math.round(p.wash)+' m/s','Max wheel',force(p.load)],
     ['Rubber work',((g?.work||0)/1000).toFixed(1)+' kJ','Brake heat',((g?.brakeHeat||0)/1e6).toFixed(2)+' MJ'],
     ['At contact',t?t.speed.toFixed(1)+' m/s':'—','Sink',t?t.vs.toFixed(2)+' m/s':'—']
   ];
 }
 keys(){
   const {d,ctx:c}=this,st=this.status();
   const fills=PRESETS17.map((n,i)=>row('fill-'+n,(d.target===n?'✓ ':'')+missionLabels[i].toUpperCase(),tons(n)+' target',!d.open));
   return [...fills,
     d.open?row('stop','DISCONNECT','Stop pumping'):row('start','REFUEL',st.reason||'Pump for '+st.seconds+' s',!st.reason&&this.idle),
     row('brake','SET BRAKE',c.input.hands.brake>.5?'Brake set':'Park on the pad',this.idle&&!c.s.auto&&c.core.deck?.onDeck&&c.input.hands.brake<.5),
     row('stand','PAD 2','New parked flight'),row('arrival','RING FINAL','New crew arrival'),row('earth','17C FINAL','New crew landing'),...(this.freight?.keys()||[])];
 }
 update(now,immersive){
   if(!this.ui)return;
   this.ui.update(now,immersive);
 }
}
export function panelPort17(ctx,base){
 const op=ctx.port17;const st=op.status(),d=op.d;
 base.port17={...st,keys:op.keys(),loads:op.loads(),flight:op.freight?.remote?op.freight.info():null};
 if(op.freight?.remote){
    base.entries[30]={...base.entries[30],enabled:false,sub:'Return to Zero-One'};
    base.entries[0].name='RESUME';base.entries[0].sub='B  ·  Live camera';
 }
 base.top='SPACEPORT';base.state='PAUSED  /  SERVICE';
 base.note=base.lock|| (op.freight?.remote?'B to resume · Left stick to steer · Right stick up/down for lift':d.open?'Connected · Press B to pump. B pauses again.':st.note);
 base.entries[32]={id:'port17',name:'FLIGHT PANEL',sub:'Back to controls',enabled:true};
 return base;
}
export const portSlot17=i=>[3,4,5,6,7,8,15,16,17][i]??([9,10,11,12,13,14,18][i-9]??-1);
export function pressPort17(ctx,xr,index,now){
 const op=ctx.port17,option=op.keys().find((key,i)=>portSlot17(i)===index);
 if(!option?.enabled)return;
 const result=op.action(option.id);
 if(['stand','arrival','earth'].includes(option.id)){
    xr.outcome=null;xr.wasAirborne=false;
    xr.reset(result+' · Press B to fly');xr.portPage=true;
 }else if(result)xr.message(result,now);
}
class PortDisplay17 {
 constructor(op){
   this.op=op;
   const style=document.createElement('style');
   style.textContent=`
   #port17{--mint17:#7fe4ce;--line17:#385162;position:fixed;z-index:13;top:72px;right:16px;width:min(354px,calc(100vw - 30px));max-height:calc(100dvh - 88px);overflow:auto;overscroll-behavior:contain;padding:17px;box-sizing:border-box;pointer-events:auto;background:linear-gradient(150deg,#102736f7,#081522fa 70%);color:#f6f9fc;border:1px solid #68839780;border-radius:14px;box-shadow:0 16px 35px #0005;font:14px/1.4 system-ui,sans-serif;text-align:left}
   #port17[hidden],#port-tab[hidden],body.clear #port17,body.first #port17,body.walking #port17,body:has(dialog[open]) #port17{display:none}
   #port17 *{box-sizing:border-box}
   #port17 b,#port17 output{font:600 14px/1.4 Consolas,monospace;font-variant-numeric:tabular-nums}
   #port17>header{display:flex;align-items:center;justify-content:space-between;color:var(--mint17);font:600 12px/1 Consolas,monospace;letter-spacing:1.6px}
   #port17 h2{font-size:22px;letter-spacing:-.6px;margin:6px 0 15px}
   #port17 nav,#port17 .targets{display:flex;gap:5px;margin-bottom:13px}
   #port17 button{appearance:none;font:600 13px/1.33 system-ui,sans-serif;color:#deebf4;border:1px solid #425c72;border-radius:7px;background:#173043;cursor:pointer;padding:9px 7px;flex:1}
   #port17 button[aria-pressed=true]{background:#204e61;border-color:var(--mint17);color:#cafff0}
   #port17 button:hover{border-color:#ffca75}
   #port17 button:disabled{opacity:.55;cursor:default}
   #port17 header button{flex:0 0 34px;font-size:18px;padding:3px 8px}
   #port17 .group17{display:grid;grid-template-columns:1fr 1fr;gap:7px;margin:11px 0}
   #port17 .group17 button{text-align:left;padding-left:12px}
   #port17 small{display:block;color:#bdd0df;font-size:12px;font-weight:500}
   #port17 .gauge{height:9px;position:relative;background:#29465a;border-radius:4px;margin:9px 0 13px}
   #port17 .gauge span{display:block;height:100%;border-radius:4px;background:var(--mint17)}
   #port17 .gauge i{position:absolute;background:#ffbd60;height:17px;top:-4px;width:3px}
   #port17 .meter17{display:flex;justify-content:space-between;align-items:center}
   #port17 .meter17 b{font-size:21px;color:var(--mint17)}
   #port17 dl{margin:0}
   #port17 dl>div{display:flex;justify-content:space-between;border-bottom:1px solid #30485b;padding:7px 0}
   #port17 dd{margin:0;font:600 14px Consolas,monospace}
   #port17 dt{color:#b5cce0}
   #port17 p{font-size:13px;line-height:1.43;color:#c9d8e5;margin:12px 0}
   #port17 .go17{display:block;width:100%;padding:12px;background:#ffc369;color:#172b3b;font-size:15px}
   #port17 footer{display:flex;gap:6px;border-top:1px solid var(--line17);padding-top:12px}
   #port17 footer button{font-size:12px}
   #port17 .label17{font:600 11px Consolas,monospace;letter-spacing:1.2px;margin:14px 0 7px;color:#afc9dd}
   #port-tab{color:#80e5d0!important}
   @media(max-width:580px){#port17{right:8px;top:56px;max-height:calc(100dvh - 62px)}#port-tab{font-size:12px!important;padding:6px!important}}
   `;
   document.head.append(style);
   this.toggle=document.getElementById('port-tab');
   this.toggle.onclick=()=>op.toggle();
   const el=this.el=document.createElement('aside');el.id='port17';el.hidden=true;
   el.setAttribute('aria-label','Spaceport operations');
   document.body.append(el);
   // Do not replace the user's target between pointerdown and click.
   this.held=new Set();
   el.addEventListener('pointerdown',e=>this.held.add(e.pointerId));
   for(const type of ['pointerup','pointercancel'])window.addEventListener(type,e=>this.held.delete(e.pointerId),true);
   window.addEventListener('blur',()=>this.held.clear());
   el.addEventListener('click',ev=>{
     ev.stopPropagation();const b=ev.target.closest('button[data-port]');
     if(!b||b.disabled)return;
     if(b.dataset.port==='close'){op.toggle(false);return;}
     const msg=op.action(b.dataset.port);if(msg)op.ctx.say(msg);op.stamp='';
   });
   for(const e of ['wheel','pointerdown','mousedown'])el.addEventListener(e,x=>x.stopPropagation());
 }
 update(now,immersive){
   const {op,el,toggle}=this,{ctx:c,d}=op;
   const blocked=immersive||!!c.front?.first||!!c.walk?.v?.on||!!c.cinema?.playing||!!c.autoland?.film?.on||!!c.replay?.playing||!!c.xr?.active;
   toggle.hidden=!!blocked;el.hidden=!!blocked||!op.open;
   toggle.setAttribute('aria-expanded',String(!!op.open));
   if(el.hidden||this.held.size||op.last>=0&&now-op.last<120)return;
   op.last=now;
   const st=op.status(),keys=op.keys(),k=op.tab;
   const action=(id,label,disabled=false,attrs='')=>'<button type="button" data-port="'+id+'" '+(disabled?'disabled':'')+' '+attrs+'>'+label+'</button>';
   const bar=(id,label)=>action(id,label,false,'aria-pressed="'+(k===id)+'"');
   const rows=a=>'<dl>'+a.map(([l,r])=>'<div><dt>'+l+'</dt><dd>'+r+'</dd></div>').join('')+'</dl>';
   let content;
   const f=op.freight;
   if(k==='freight'){
     const info=f.info();
     const watch=(id,i)=>{
        const a=f.actor(id),b=keys[9+i],arrives=f.due(id);
        const status=!b.enabled?b.sub:a?freightName18(a):arrives==null?'Park on Pad 2':'In '+arrives+' s';
        return action(id,b.name+'<small>'+status+'</small>',!b.enabled,'aria-pressed="'+(f.remote&&f.selected===id)+'"');
     };
     const metrics=f.remote&&info.h!=null?
        [['Feet clear',info.h.toFixed(1)+' m'],['Vertical speed',info.v.toFixed(2)+' m/s'],['Lateral miss',info.range.toFixed(2)+' m'],
        ['Thrust',info.thrust],['Rocket fuel',tons(info.prop)],['Transferred',tons(info.delivery)]]:
        [['Depot propellant',tons(d.stock)],['Cargo received',tons(d.cargo)],['Supply flights',f.actors.length+' scheduled']];
     content='<div class="group17">'+watch('tanker',0)+watch('cargo',1)+'</div>'+
       (f.remote?'<div class="targets">'+keys.slice(12,15).map(q=>action(q.id,q.name,!q.enabled,'aria-pressed="'+(f.mode===q.id)+'"')).join('')+'</div>':'')+
       rows(metrics)+'<p>'+(f.remote?info.status:'Watch a scheduled arrival or call it in now. Zero-One stays parked. The tanker replenishes propellant. The freighter carries containers.')+'</p>'+
       (f.remote?'<div class="targets">'+action('back18','Back to ship')+action('divert18','Divert',!keys[15]?.enabled)+'</div><small>WASD steer · Space / Shift lift · V returns to ship</small>':'');
   }else if(k==='fuel'){
     const label=st.armed?'Disconnect hose':st.reason&&keys[5].enabled?'Set parking brake':'Refuel to '+tons(d.target);
     content='<div class="meter17"><span>Propellant</span><b>'+tons(st.ship)+' / 30 t</b></div>'+
       '<div class="gauge"><span style="width:'+Math.min(100,100*st.ship/st.capacity)+'%"></span><i style="left:'+100*d.target/st.capacity+'%"></i></div>'+
       rows([['Depot supply',tons(d.stock)],['Ship mass',tons(st.gross)],['Ideal Δv',(st.delta/1000).toFixed(2)+' km/s'],['Pump',d.open?kg(d.flow)+'/s':st.seconds+' s to transfer']])+
       '<div class="label17">TARGET LOAD</div><div class="group17">'+keys.slice(0,4).map((o,i)=>action(o.id,missionLabels[i]+'<small>'+tons(PRESETS17[i])+'</small>',!o.enabled,'aria-pressed="'+(d.target===PRESETS17[i])+'"')).join('')+'</div>'+
       action(st.armed?'stop':keys[5].enabled?'brake':'start',label,!st.armed&&!keys[5].enabled&&!keys[4].enabled,'class="go17"')+
       '<p>'+st.note+'</p>'+(d.target===30000?'<small>Full load · little climb margin. Test launch peaked at 99.91%.</small>':'');
   }else{
     content=rows(op.loads().flatMap(([a,b,c,e])=>[[a,b],[c,e]]))+
     '<p>Forces update in flight. Peak wash and wheel load cover this flight. Touchdown speeds use first contact and ignore immediate bounces.</p>';
   }
   const html='<header>SPACEPORT &nbsp; / &nbsp; 19'+action('close','×',false,'aria-label="Close spaceport"')+'</header>'+
     '<h2>'+(k==='freight'&&f.remote?f.info().name+' · '+f.info().phase:st.title)+'</h2><nav>'+bar('fuel','Refuel')+bar('loads','Forces')+bar('freight','Deliveries')+'</nav>'+content+
     '<div class="label17">START A NEW FLIGHT</div><footer>'+action('stand','Pad 2')+action('arrival','Ring final')+action('earth','17C final')+'</footer>';
   if(op.stamp===html)return;
   const focus=el.contains(document.activeElement)?document.activeElement.dataset.port:null;
   op.stamp=html;el.innerHTML=html;
   if(focus)el.querySelector('[data-port="'+focus+'"]')?.focus({preventScroll:true});
 }
}
const kg=x=>Math.round(x).toLocaleString('en-US')+' kg';
