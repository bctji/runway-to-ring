import { ACTION12, LEGS12, ZONES12, DAMAGE12, systemCondition12 } from './systems12.js';
import { style12 } from './systems-style12.js';

export const flights12=[
 ['transfer','Power transfer','Pad 2 · crew','Lose the left source as the gear starts down. Watch the tie close and the heater drop out.','scene-approach',3,'power'],
 ['pass','High-speed gear','Ring · level assist','Set full power. Press G above Mach 1, then try the override. Each leg bears its own air load.','sonic',1,'gear'],
 ['inverted','Inverted entry','Earth · manual','Start with the upper surface exposed. Accelerate time to watch heat reach the equipment behind it.','scene-entry',2,'heat'],
 ['arrival','Healthy arrival','Pad 2 · crew','Watch all three legs deploy on the strip approach with both sources available.','scene-approach',5,'power'],
 ['entry','Shielded entry','Earth · crew','Watch the heat shield protect the aircraft on the way back to Dallas.','scene-entry',1,'heat'],
 ['stand','Parked on Pad 2','Gateway · walk','Connect ground power at idle. Step outside and come back to the same ship.','scene-deck',1,'power'],
 ['depart','Depart DFW','Runway 17C · crew','Follow the gear retraction and both electrical sources into orbit.','scene-runway',1,'gear'],
 ['short','Left bus short','Pad 2 · crew','Power cannot cross into a short. The gear may never lock. Take over or watch the consequences.','scene-approach',4,'gear']
];
const pc=x=>Math.round(x*100)+'%';
const kw=v=>(v/1000).toFixed(1)+' kW';
const face=(id,label)=>'<button type="button" data-e="'+id+'">'+label+'</button>';
const bar=(id)=>'<div class="meter"><i data-b="'+id+'"></i></div>';
const cell=id=>'<span data-v="'+id+'"></span>';
const build=()=>`
  <header><div><small>SHIP SYSTEMS &nbsp; / &nbsp; 12</small><h2 data-v="condition"></h2></div><button data-e="fold" title="Fold systems · Shift+E" aria-label="Fold systems">−</button></header>
  <nav>${face('power','Power')}${face('gear','Gear')}${face('heat','Heat')}</nav>
  <div class="page" data-p="power">
    <div class="sources">${['L','R'].map((k,i)=>`<div data-node="${k}">
      <small>${i?'RIGHT':'LEFT'} SOURCE</small><strong>${cell('source'+k)}</strong>
      ${bar(k)}<p>${cell('current'+k)}</p>
    </div>`).join('')}</div>
    <div class="net"><i></i>${cell('tie')}<i></i></div>
    <div class="bus">${cell('busL')}${cell('busR')}</div>
    <div class="pairs"><label>Delivered ${cell('demand')}</label><label>Reserve ${cell('reserve')}</label>
    <label>Heater ${cell('shed')}</label><label>Cooling ${cell('cool')}</label></div>
    <div class="switches">${face('sourceL','Isolate left')}${face('sourceR','Isolate right')}${face('tie','Open tie')}${face('heater','Shed heater')}${face('pulse','Pump · 1 s')}${face('service','Ground power')}</div>
  </div>
  <div class="page" data-p="gear">
    <div class="summary"><span>HANDLE ${cell('handle')}</span><span>${cell('dyn')}</span></div>
    ${LEGS12.map((name,i)=>`<div class="leg" data-leg="${i}"><label>${name}${cell('leg'+i)}</label>${bar('leg'+i)}<p>${cell('info'+i)}</p></div>`).join('')}
    <div class="switches">${face('handle','Set gear')}${face('bypass','Override limit')}${face('resetGear','Reset motors')}${face('pulse','Pump · 1 s')}</div>
  </div>
  <div class="page" data-p="heat">
    <div class="zones"><small>REGION</small><small>SKIN</small><small>INSIDE</small><small>WEAR</small>
     ${ZONES12.map((name,i)=>`<label>${name}</label>${cell('skin'+i)}${cell('bay'+i)}${cell('hurt'+i)}`).join('')}
    </div>
    <div class="summary"><span>Peak flux</span>${cell('flux')}</div>
    <div class="switches">${face('pump','Stop pump')}${face('warp','Faster')}</div>
  </div>
  <div class="hint" data-v="advice"></div>
  <details><summary>Drives &amp; fault controls</summary><div class="switches">
    ${face('driveL','Cut left drive')}${face('driveR','Cut right drive')}${face('tripL','Trip left')}${face('tripR','Trip right')}${face('shortL','Short left bus')}${face('shortR','Short right bus')}${face('sensor','Drop data')}${face('resetGear','Reset motors')}
  </div><p>Shorts persist for this flight. Drive isolation affects thrust and turning. Use a new flight to replace damaged parts.</p></details>
  <footer>${face('replay','Black box')}${face('restart','Retry')}${face('flights','New flight')}</footer>`;

export class SystemPanel12 {
  constructor(ctx) {
    this.ctx=ctx;this.tab='power';this.fold=true;this.scenario='';this.busy=false;this.asked='';this.until=0;
    const style=document.createElement('style');style.textContent=style12;document.head.append(style);
    const dialog=this.dialog=document.createElement('dialog');
    dialog.id='sys12-dialog';dialog.setAttribute('aria-labelledby','systems-title');
    dialog.innerHTML=`<header><div><small>RUNWAY TO RING &nbsp; / &nbsp; WEB 12</small><h2 id="systems-title">Ship systems</h2></div><button aria-label="Close" data-e="close">×</button></header>
      <p>Choose a new flight with live power, moving gear and a heat shield. Keep the black box on to review what happened.</p>
      <div class="flights">${flights12.map(([id,title,kind,body])=>`<button data-start="${id}"><small>${kind}</small><strong>${title}<i>↗</i></strong><span>${body}</span></button>`).join('')}</div>
      <footer><span>Shift+E opens the instruments during flight.</span><div>${face('guided','Fly DFW to Pad 2')}${face('current','Equip current flight')}</div></footer>`;
    const panel=this.el=document.createElement('aside');
    panel.id='sys12';panel.setAttribute('aria-label','Live aircraft systems');panel.hidden=true;
    panel.innerHTML=build();
    document.body.append(panel,dialog);
    this.values=Object.fromEntries([...panel.querySelectorAll('[data-v]')].map(t=>[t.dataset.v,t]));
    this.bars=Object.fromEntries([...panel.querySelectorAll('[data-b]')].map(t=>[t.dataset.b,t]));
    this.b=document.getElementById('equipment-tab');
    const welcome=document.getElementById('equipment-intro');
    welcome.disabled=false;
    welcome.onclick=e=>{e.stopPropagation();this.choose();};
    this.b.onclick=e=>{e.stopPropagation();e.currentTarget.blur();this.toggle();};
    for(const box of [panel,dialog]){
      box.addEventListener('click',e=>{
        const button=e.target.closest('button');if(!button)return;
        e.stopPropagation();button.blur();
        if(button.dataset.start)this.start(button.dataset.start);else this.action(button.dataset.e);
      });
      box.addEventListener('pointerdown',e=>e.stopPropagation());
      box.addEventListener('wheel',e=>e.stopPropagation(),{passive:true});
    }
    dialog.addEventListener('close',()=>{ctx.state.last=performance.now();ctx.input.held.clear();});
    window.addEventListener('keydown',e=>{
      if(dialog.open){e.stopImmediatePropagation();return;}
      if(!ctx.home24?.active&&!ctx.pilot22?.active&&!ctx.moon21?.active&&e.code==='KeyE'&&e.shiftKey&&!e.ctrlKey&&!e.altKey&&!ctx.xr?.active&&!ctx.walk?.v.on&&!document.querySelector('dialog[open]')){
        e.preventDefault();e.stopImmediatePropagation();if(!e.repeat)this.toggle();
      }
    },true);
  }
  choose(){
    const {ctx,dialog}=this;
    if(ctx.xr?.active||ctx.walk?.v.on||ctx.cinema?.playing||dialog.open)return;
    dialog.querySelector('[data-e=current]').hidden=!!ctx.core.systems||ctx.s.crashed||document.body.classList.contains('first');
    ctx.input.held.clear();ctx.input.commands.length=0;dialog.showModal();
  }
  toggle(){
    const menu=document.body.classList.contains('controls-open');
    if(menu)document.getElementById('btn-controls')?.click();
    if(this.ctx.core.systems)this.fold=menu?false:!this.fold;
    else this.choose();
    this.last=0;
  }
  begin(profile,tab,scenario){
    if(!this.ctx.core.equip(profile))return false;
    this.tab=tab;this.fold=false;this.last=0;this.scenario=scenario;this.asked='';
    this.el.querySelector('details').open=false;
    return true;
  }
  startFromURL(params){
    if(!params.has('systems'))return;
    const id=params.get('systems');
    if(id==='on'&&!document.body.classList.contains('first'))this.begin(1,'power','');
    else if(id==='guided'||flights12.some(t=>t[0]===id))this.start(id);else if(!params.has('vr'))this.choose();
  }
  start(id){
    const row=id==='guided'?[id,'17C to Pad 2','','','guide-start',1,'power']:flights12.find(t=>t[0]===id);
    if(!row||this.busy)return false;
    this.busy=true;
    try{
      if(this.dialog.open)this.dialog.close();
      this.ctx.input.held.clear();this.ctx.input.commands.length=0;
      this.ctx.command(row[4]);
      if(!this.begin(row[5],row[6],id)){this.ctx.say('Choose a fresh flight for this exercise');return false;}
      if(id==='guided')this.fold=true;
      if(id==='inverted')this.ctx.say('Inverted entry · Your controls · Watch the dorsal temperature');
      if(id==='transfer')this.ctx.say('Left source tripped · Automatic transfer');
      if(id==='short')this.ctx.say('Left bus isolated · No electrical feed to the gear');
      return true;
    }finally{this.busy=false;}
  }
  command(c){
    if(this.busy)return false;
    if(c==='equipment'){this.toggle();return true;}
    if(c==='reset'&&this.scenario&&this.ctx.core.systems&&!this.ctx.direct07?.active)return this.start(this.scenario);
    if(c==='menu'||c.startsWith('scene-')||c.startsWith('tour')||c.startsWith('job-')||c.startsWith('guide-start')||c==='sonic'){
      this.scenario='';this.fold=true;
    }
    return false;
  }
  action(id){
    const {ctx}=this,c=ctx.core,o=c.systems;
    if(id==='close')return this.dialog.close();
    if(id==='guided'){this.dialog.close();this.start('guided');return;}
    if(id==='current'){this.dialog.close();this.begin(1,'power','');return;}
    if(id==='flights')return this.choose();
    if(id==='restart'){ctx.command('reset');return;}
    if(id==='replay'){ctx.command('black-box');return;}
    if(id==='fold')return this.toggle();
    if(!o)return;
    if(['power','gear','heat'].includes(id)){this.tab=id;this.last=0;this.asked='';return;}
    if(id==='warp'){ctx.command(ctx.state.warp>=10?'slower':'faster');return;}
    if(id==='handle'){ctx.command('gear');return;}
    const a=actionFor12(id,o);
    if(!a)return;
    const ok=c.equipmentAction(a);
    this.asked=ok?'':'Request refused · Check power and faults';
    this.until=performance.now()+2500;this.last=0;
  }
  update(now,immersive){
    const {ctx,el,b}=this,o=ctx.core.systems;
    const hidden=!o||immersive||ctx.cinema?.playing||ctx.walk?.v.on||document.body.classList.contains('first')||document.body.classList.contains('clear')||ctx.blackbox?.dialog?.open;
    b.hidden=!!hidden;
    el.hidden=!!hidden||this.fold;
    if(hidden||now-this.last<92)return;
    this.last=now;
    const condition=systemCondition12(o);
    b.textContent=this.fold?'SYS · '+condition:'Systems';
    b.setAttribute('aria-expanded',String(!this.fold));
    if(this.fold)return;
    this.paint(o,condition,now);
  }
  paint(o,condition,now){
    const {el,ctx,tab}=this;
    const write=(key,x)=>{const node=this.values[key];if(node.textContent!==x)node.textContent=x;};
    const level=(key,x)=>this.bars[key].style.width=100*Math.max(0,Math.min(1,x))+'%';
    const set=(key,name,blocked=false)=>{const t=el.querySelector('[data-e='+key+']');if(t.textContent!==name)t.textContent=name;t.disabled=blocked;};
    for(const t of el.querySelectorAll('nav button'))t.setAttribute('aria-pressed',String(t.dataset.e===tab));
    for(const p of el.querySelectorAll('[data-p]'))p.hidden=p.dataset.p!==tab;
    write('condition',condition);
    el.dataset.alert=o.fault||o.inhibit||o.legs.some(g=>g.state>1)?'yes':'no';
    const trip=(i)=>o.fault&(1<<i),iso=(i)=>o.fault&(256<<i);
    for(const [i,k] of ['L','R'].entries()){
      el.querySelector('[data-node='+k+']').dataset.dead=o.online[i]?'0':'1';
      write('source'+k,o.online[i]?kw(o.sourceW[i]):trip(i)?'Tripped':iso(i)?'Isolated':'Offline');
      write('current'+k,Math.round(o.amps[i])+' A  ·  '+pc(o.source[i]));
      write('bus'+k,k+'  '+Math.round(o.feed[i])+' V  ·  '+(!o.displays[i]?'DARK':!o.sensors[i]?'NO DATA':'LIVE'));
      level(k,o.source[i]);
      set('source'+k,(!iso(i)&&!trip(i)?'Isolate ':'Reset ')+(i?'right':'left'));
      set('drive'+k,(o.switches&ACTION12['cut'+k]?'Start ':'Cut ')+(i?'R':'L')+' drive');
    }
    write('tie',o.tie?(o.tieW>=0?'← ':'→ ')+kw(Math.abs(o.tieW)):o.fault&12?'INHIBITED':o.tieOpen?'OPEN':'AUTO · OPEN');
    write('demand',o.load.toFixed(1)+' kW');write('reserve',pc(o.battery));
    write('shed',o.shed?'Shed':o.heater?'On':'Off');write('cool',pc(o.cooling));
    set('tie',o.tieOpen?'Auto tie':'Open tie');set('heater',o.heater?'Shed heater':'Heater on');
    set('service',o.groundRequested?'Disconnect':'Ground power',!o.groundRequested&&!ctx.core.m._oc_service_available?.());
    const pumpBroken=(o.fault&128)&&!(o.switches&ACTION12.pumpOff);
    set('pump',pumpBroken?'Pump failed':o.switches&ACTION12.pumpOff?'Start pump':'Stop pump',!!pumpBroken);
    for(const btn of el.querySelectorAll('[data-e=pulse]')){
      btn.disabled=!!(o.fault&128)||o.pumpUs>0;
      btn.textContent=o.pumpUs?'Pump active':'Pump · 1 s';
    }
    const broken=(o.fault&64)&&!(o.switches&ACTION12.dataOff);
    set('sensor',broken?'Data failed':o.switches&ACTION12.dataOff?'Restore data':'Drop data',!!broken);
    set('warp',ctx.state.warp>=10?'Slower':'Faster · '+ctx.state.warp+'×');
    write('handle',o.gear?'DOWN':'UP');write('dyn',o.sensors.some(Boolean)?'q  '+(ctx.s.qbar/1000).toFixed(1)+' kPa':'q unavailable');
    set('handle',o.gear?'Gear up':'Gear down',!!ctx.s.auto||!!ctx.s.crashed);
    set('bypass',o.override?'Rearm limit':'Override limit');
    for(let i=0;i<3;i++){
      const g=o.legs[i];
      write('leg'+i,!g.valid?'NO DATA':g.state?DAMAGE12[g.state]:g.locked?'Locked':g.pos>0?pc(g.pos):'Stowed');
      level('leg'+i,g.valid?g.pos:0);
      el.querySelector('[data-leg="'+i+'"]').dataset.bad=g.state||!g.valid?'1':'0';
      write('info'+i,!g.valid?'Position signal lost':g.state===5?'Detached · no support':(g.q/1000).toFixed(1)+' kPa  ·  '+kw(g.watts)+'  ·  '+(g.force/1000).toFixed(1)+' kN');
    }
    for(let i=0;i<8;i++){
      write('skin'+i,Math.round(o.heat[i])+' K');write('bay'+i,Math.round(o.equipment[i])+' K');write('hurt'+i,pc(o.hurt[i]));
      this.values['hurt'+i].classList.toggle('hot',o.hurt[i]>.01);
    }
    write('flux',Math.round(Math.max(...o.flux)/1000)+' kW/m²');
    const hint=tab==='gear'?(o.legs.some(g=>g.valid&&g.state===5)?'A detached leg cannot support the aircraft. Open the black box and choose First damage.':
      o.legs.some(g=>g.valid&&g.state===6)?'A brace folded on impact. The black box retains the load at contact.':
      o.inhibit?'To retry, retract and select down below the limit. Override can break the gear.':
      ctx.sonic?.active?'Use full power. Try G at Mach 1. Override removes the 16 kPa interlock.':'Automatic extension limit 16 kPa. A green lock is needed for wheel support.'):
      tab==='heat'?(o.fault&48?'Feed lost · '+(o.fault&16?'Left':'Right')+' drive unavailable. Check the Power tab and inspect First fault in the black box.':
       o.fault&128?'Cooling unavailable. Internal temperature can keep rising even as the skin cools.':
       o.fault&64?'Sensor data lost. Check the equipment temperatures behind the exposed surface.':
       'The inside can keep heating after the skin cools. Watch the dorsal equipment temperature.'):
      o.fault&12?'The tie protects the healthy bus. A short requires a new flight.':
      o.ground?'Service connected. Release the brake to disconnect.':
      o.tie?'One source is carrying both sides. A pump pulse adds load for one second.':'The packs power electrical loads. The drives have a separate propellant supply.';
    write('advice',this.asked&&now<this.until?this.asked:o.denied?'Request refused · Check faults and service conditions':hint);
  }
}
export function actionFor12(id,o){
  return ({sourceL:o.fault&257?'resetL':'isolateL',sourceR:o.fault&514?'resetR':'isolateR',
    heater:o.heater?'shed':'restore',tie:o.tieOpen?'tieAuto':'tieOpen',service:o.groundRequested?'disconnect':'connect',
    bypass:o.override?'protect':'override',pump:o.switches&ACTION12.pumpOff?'pumpOn':'pumpOff',
    sensor:o.switches&ACTION12.dataOff?'dataOn':'dataOff',driveL:o.switches&ACTION12.cutL?'runL':'cutL',
    driveR:o.switches&ACTION12.cutR?'runR':'cutR'})[id]||(Object.hasOwn(ACTION12,id)?id:null);
}
