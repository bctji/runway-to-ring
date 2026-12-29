// A single action surface for two eyes or a desktop. UI is never the clock.
// There is one real tank while the spacecraft is on either native leg. MIT.
import {createNav22,actionNav22,panelNav22,drawNav22} from './nav22.js';
import {locale} from './i18n/registry.js';
import {p22} from './pilot22-labels.js';
import {word21} from './field21-labels.js';
import {Expedition19,ROUTES19,CAMERAS19,elapsed19,label19,EVENTS19} from './expedition19.js';
import {drawLog19} from './lunar-log19.js';
import {drawChart19} from './trajectory-chart19.js';
import {freightName18} from './freight18.js';
const targets={free:14000,orbit:18000,land:30000};
const titles={free:'Free return',orbit:'Lunar orbit',land:'Land & return'};
const maps={system:'System',moon:'Moon',entry:'Earth',log:'Flight log'};
const cameraNames={chase:'Chase',cockpit:'Cockpit',moon:'Moon',earth:'Earth',chart:'Chart'};
const tons=n=>(n/1000).toFixed(2)+' t';
const km=h=>Math.abs(h)<1000?(Math.abs(h)<.05?0:h).toFixed(1)+' m':Math.round(h/1000).toLocaleString('en-US')+' km';
const speed=n=>Math.abs(n)<100?(Math.abs(n)<.05?0:n).toFixed(1)+' m/s':Math.round(n).toLocaleString('en-US')+' m/s';
const key=(id,name,sub='',enabled=true,primary=false)=>({id,name,sub,enabled:!!enabled,primary});
const choice=(active,name)=>active?'✓ '+name:name;
const next=(arr,now)=>arr[(arr.indexOf(now)+1)%arr.length];
const nearMoon=r=>r.moonAlt<66000000;
const flightStage=['Return','Departure','Hold','Burn','Coast','Reentry','Terminal area','17C approach','Flare','Rollout','Parked'];
export class MoonOps19 {
 constructor(ctx){
   this.ctx=ctx;this.m=new Expedition19(ctx);this.d=ctx.core.depot17;
   this.freight=ctx.port17.freight;this.open=false;this.lastOK=false;this.accelerate=false;this.review=false;
 }
 get wanted(){return targets[this.m.route];}
 get fast(){return this.accelerate&&(this.m.staging||this.m.fueling);}
 show(on=true){
   this.open=on;
   if(!on){this.lab22=null;this.labChart=false;this.warned=null;this.m.confirm=false;return;}
   const c=this.ctx;
   c.port17.toggle(false);c.board15?.close();if(c.equipment)c.equipment.fold=true;
   if(typeof document!=='undefined'&&document.body.classList.contains('controls-open'))document.getElementById('btn-controls')?.click();
 }
 interrupt(){
   this.accelerate=false;this.m.running=false;this.warned=null;this.m.confirm=false;
 }
 clear(){
   if(this.m.owns)return;
   this.lab22=null;this.labChart=false;this.interrupt();this.open=this.review=false;this.warned=null;
   this.m.reset();
 }
 fresh(route='free'){
   if(this.m.owns||this.m.staging)return false;
   const c=this.ctx;
   c.port17.start('stand');
   this.clear();this.m.select({route});
   this.show();return true;
 }
 prepare(){
   const {m,d,freight:f,ctx:c}=this;
   if(!m.docked||m.staging||m.owns||!m.ctxReady||f.remote||d.open||m.s.auto||m.s.prop>=this.wanted-.00001)return false;
   const block=m.core.ground17?.reason;
   if(block&&block!==5){m.message=d.reason(m.core);return false;}
   if(c.input.hands.brake<.5)c.command('brake');
   if(c.input.hands.brake<.5){m.message='Set the parking brake';return false;}
   if(!d.setTarget(this.wanted))return false;
   if(m.s.prop+d.stock+.01<this.wanted&&!f.actor('tanker')&&!f.offer('tanker',m.s.t)){
     m.message=f.enabled?'T1 unavailable · check the spaceport':'Enable traffic for a tanker delivery';return false;
   }
   m.guardGeneration=d.generation;m.fueling=true;
   this.accelerate=true;m.message='';this.review=false;
   this.fillingSince=m.s.t;this.connected=false;
   // After reboarding the pilot can request brake and load together.
   // Only an accepted native tick can clear the brake interlock.
   if(block!==5)this.fill();
   return m.fueling;
 }
 fill(){
   const {m,d,freight:f}=this;
   if(!m.fueling)return;
   const remaining=this.wanted-m.s.prop;
   const q=f.actor('tanker');
   if(!m.ctxReady||!m.docked||m.s.auto||m.core.ground17?.reason||d.target!==this.wanted||
       remaining<.00001||m.s.t-this.fillingSince>420||f.remote||
       this.connected&&!d.open||d.stock+.00001<remaining&&(!q||q.phase==='impact'||q.divert)){
     if(d.open)d.stop(m.core);
     this.accelerate=m.fueling=false;
     m.message=remaining<.00001?'Loaded · hose disconnected':d.reason(m.core)||'Service stopped · inspect T1';
     return;
   }
   // Avoid opening and closing an empty hose at the cadence of the
   // incoming tanker's supply pump. Wait for the parcel before pumping.
   if(m.s.prop+d.stock+.00001>=this.wanted&&!d.open){
      this.connected=d.start(m.core);
      if(!this.connected){m.message=d.note;this.accelerate=m.fueling=false;}
   }
 }
 native(){
   const {m}=this;
   const busy=m.staging||m.fueling;
   m.afterNative();this.fill();
   if(busy&&!m.fueling&&!m.staging){
      this.accelerate=false;
      if(m.owns||(!this.ctx.port17.open&&(m.result||m.message)))this.show();
   }
 }
 // Group fixed 20 ms steps only after the pilot explicitly requests it.
 // Keep all collision checks, flight controls and landing receipts live.
 batch(step,immersive){
    const {m}=this;
    const limit=performance.now()+(immersive?5:14);
    let n=0;
    do{
      const amount=m.returning?m.s.alt>16000?50:20:5;
      step(amount);n+=amount;this.native();
    }while(this.fast&&n<800&&performance.now()<limit);
    return n;
 }
 act(id){
   const {m,d,ctx:c}=this;this.lastOK=false;
   const success=(msg='')=>{this.lastOK=true;return msg;};
   if(c.moon21?.active||c.pilot22?.active)return '';
   if(id==='nav22'||id==='nav22-study'){
     if(m.staging||m.fueling||m.lost||m.owns&&['failed','surface','entry'].includes(m.result.phase))return '';
     this.interrupt();this.review=false;
     this.lab22=createNav22(id==='nav22-study'&&!m.owns?{site:m.site}:{snapshot:m.owns?m.result:null,plan:m.plan||m.preview(),window:m.owns?m.window:null,start:c.START,site:m.site});
     this.labChart=false;this.labVersion=1;
     return success()
   }
   if(this.lab22){
     if(id==='nav-close'||id==='off'){this.lab22=null;this.labChart=false;return success()}
     if(id==='nav-show'){this.labChart=!this.labChart;return success()}
     if(actionNav22(this.lab22,id)){++this.labVersion;return success()}
     return ''
   }
   const pilot=c.pilot22;
   if(pilot&&['pilot22','guard22','ascent22','hand22'].includes(id)){
     if(id==='hand22'){
       if(!pilot.arm())return p22('unavailable');
       return success(p22(pilot.armed?'armed':'armOff'));
     }
     const kind=id==='ascent22'?'depart':id==='guard22'?'danger':'practice';
     if(pilot.open(kind,id==='guard22'?{guard:true}:{}))return success('');
     return p22('unavailable')
   }
   if(id==='workshop23')return c.moon21?.start(true,true)?success():'';
   if(id==='eva21'||id==='practice21')return c.moon21?.start(id==='practice21')?success():'';
   if(id!=='end')m.confirm=false;
   if(this.warned!==id)this.warned=null;
   const hazardous=(id==='depart'||id==='normal')&&(m.entryMode==='direct'||m.bias&&!m.correct)||
     m.owns&&(id==='brake'&&m.entryMode!=='direct'||id==='correct'&&m.correct&&m.bias);
   if(hazardous&&this.warned!==id){this.warned=id;return 'Confirm again · this test can lose Zero-One';}
   this.warned=null;
   if(id==='off'){this.show(false);return success();}
   if(id==='start'&&this.fresh(m.route))return success('Parked on Pad 2');
   if(id==='end'&&m.owns){
     if(!m.confirm){this.interrupt();m.confirm=true;return 'Select End again to forfeit the remaining fuel';}
     if(!m.abandon())return 'No flight to end';
     this.fresh();return success('Expedition ended');
   }
   if(id==='fast'&&(m.staging||m.fueling)){
     this.accelerate=!this.accelerate;
     c.state.warp=1;c.state.debt=0;
     return success(this.fast?'Advancing with the crew':'Normal time');
   }
   if(id==='stop'&&!m.owns&&!m.staging){
      this.accelerate=m.fueling=false;d.stop(m.core);m.message='Load stopped';return success(m.message);
   }
   if(m.staging||m.fueling)return 'Flight in progress';
   if(m.owns){
     if(id==='run'&&!m.result.done&&!m.lost){m.running=!m.running;m.message='';return success(m.running?'Flight running':'Flight paused');}
     if(id==='next')return m.next()?success():'No later event';
     if(id==='rate'){m.cycleRate();return success(m.rate?m.rate+'×':'Adaptive rate');}
     if(id==='camera'){m.camera=next(CAMERAS19,m.camera);return success(cameraNames[m.camera]);}
     if(id==='map'){if(m.camera==='chart')m.map=next(Object.keys(maps),m.map);m.camera='chart';return success(maps[m.map]);}
     if(id==='entry'){
       if(!m.transfer())return m.message;
       this.accelerate=false;this.review=false;
       Object.assign(c.state,{debt:0,warp:1,cut:true,heading:null,skipping:false});
       c.cut?.();return success(m.message);
     }
   }else{
     if(id==='map'){this.review=!this.review;return success();}
     if(id==='fuel'){c.state.warp=1;return this.prepare()?success('Preparing '+tons(this.wanted)):m.message;}
     if(id==='depart'||id==='normal'){
        if(m.launch()){
           this.accelerate=id==='depart'&&m.departing;this.review=false;
           Object.assign(c.state,{warp:1,debt:0,skipping:false});return success(m.message);
        }
        return m.message;
     }
   }
   const opt=Object.hasOwn(ROUTES19,id)?{route:id}:id==='site'?{site:m.site==='near'?'far':'near'}:
     id==='bias'&&!m.owns?{bias:next([0,-1,1],m.bias),correct:true}:id==='correct'&&m.bias?{correct:!m.correct}:
     id==='brake'?{entryMode:m.entryMode==='direct'?'brake-interface':'direct'}:null;
   if(opt)return m.select(opt)?success():m.message;
   return '';
 }
 chart(g,width,height){
   const m=this.m;
   if(this.lab22)return drawNav22(g,{lab:this.lab22,lang:locale(),width,height,snapshot:m.owns?m.result:null});
   if(m.result&&m.window&&(!m.owns||m.map==='log'))return drawLog19(g,{m,width,height});
   drawChart19(g,{width,height,plan:m.plan||m.preview(),snapshot:m.owns?m.result:null,mode:m.map,paused:!m.running||!!this.ctx.xr?.menu});
 }
 panel(){
   const {m,d,freight:f,ctx:c}=this;
   const busy=m.staging||m.fueling;
   const s=m.s,r=m.result,live=m.owns;
   if(this.lab22){
    const a=panelNav22(this.lab22,locale(),live?r:null);
    a.keys.push(c.xr?.active?key('nav-show',p22('chart'),p22('lab'),true,true):key('nav-close',p22('returnLab'),p22('labHint'),true,true));
    return a
   }
   const labKey=key('nav22',p22('nav'),p22('lab'));
   const spare=this.wanted-s.prop;
   const q=f.actor('tanker'),waiting=m.fueling&&!d.open;
   const routeName=ROUTES19[m.route];
   const fast=key('fast',this.fast?'Normal time':'Fast crew',this.fast?'Return to 1×':'Fly fixed steps',busy,true);
   const routes=Object.keys(ROUTES19).map(id=>key(id,choice(id===m.route,titles[id]),tons(targets[id])+' load',!busy&&id!==m.route&&!d.open&&!m.lost&&!(live&&r.done)));
   const site=key('site',m.site==='near'?'Near side':'Far side',m.site==='near'?'Earth in view':'Earth hidden',m.route==='land'&&!busy&&!m.lost&&!r?.done);
   const controls=[key('correct',m.correct?'Correct drift':'No correction',m.bias?'Two burns':'No bias',!!m.bias&&!busy&&!m.lost&&!r?.done),
     key('brake',m.entryMode==='direct'?'Direct entry':'Brake at Earth',m.entryMode==='direct'?'Heat test only':'Return to 17C',!busy&&!m.lost&&!r?.done)];
   if(live){
     const near=nearMoon(r),wait=m.wait>0;
     const eta=elapsed19(wait?m.wait:r.eta);
     const mark=wait?'Injection':r.done?m.lost?'Stopped':'17C':EVENTS19[r.nextEvent?.kind]||'Next event';
     const title=wait?'Window hold':label19(r.phase);
     const run=key('run',m.running?'Pause':'Play',m.rate?m.rate+'×':'Adaptive time',!m.lost&&!r.done,true);
     const jump=key('next',mark,eta,!m.lost&&!r.done,true);
     const entry=key('entry','Return to 17C','Crew reentry',!m.lost&&r.done,true);
     const heads=[['ELAPSED',wait?'T−'+eta:elapsed19(r.t)],['FUEL',tons(r.prop)],[near?'MOON AGL':'EARTH ALT',km(near?r.groundAlt:r.earthAlt)],[near?'LUNAR V/S':'ECI SPEED',speed(near?r.moonRadial:r.earthSpeed)]];
     const note=this.warned?'Select again to confirm a possible loss of Zero-One.':m.confirm?'Confirm End to leave the mission and lose the fuel.':m.lost?m.message:r.done?'Entry at 120 km · crew aligns to the 17C corridor':
       wait?'Next advances to ignition. Play flies each leg automatically.':r.phase==='surface'?c.moon21?.returnNote||(c.moon21?.landed?word21('go'):'Wheels down · select Liftoff to leave the Moon.'):
       'Next · '+mark+' in '+eta+'   /   '+(m.running?m.rateNow()+'×':'Paused')+'   /   '+cameraNames[m.camera];
     const keys=[r.done&&!m.lost?entry:run,jump,key('camera','View',cameraNames[m.camera]),
        key('rate','Time',m.rate?m.rate+'×':'Adaptive',!r.done),key('map','Chart',m.camera==='chart'?maps[next(Object.keys(maps),m.map)]:maps[m.map]),
        key('end',m.confirm?'Confirm end':'End flight','Forfeit fuel'),...routes,site,...controls];
     if(c.moon21?.landed)keys.push(key('eva21',word21('explore'),word21('outside'),true,true));
     if(c.pilot22?.canArm)keys.push(key('hand22',choice(c.pilot22.armed,p22('start')),p22('hand'),true,true));
     if(c.pilot22?.canLaunch)keys.push(key('ascent22',p22('flight'),p22('fly'),true));
     if(c.pilot22&&!m.lost&&!r.done&&r.phase!=='surface')keys.push(labKey);
     return {title,sub:routeName,heads,note,keys};
   }
   if(m.staging||m.fueling||m.log.length&&m.message==='17C · stopped'&&c.core.ret?.stopped){
     const home=m.returning||(!busy&&!!c.core.ret?.stopped);
     const title=m.fueling?waiting?'Tanker requested':'Refueling':home?m.returning?flightStage[c.core.ret?.phase]||'Heading home':'Home on 17C':'Leaving the Ring';
     const heads=m.fueling?[['TANK',tons(s.prop)],['TARGET',tons(this.wanted)],['DEPOT',tons(d.stock)],['T1',freightName18(q)]]:
        [['FUEL',tons(s.prop)],['ALT',km(s.alt)],['SPEED',speed(s.tas)],home?['SINK',c.core.ret.touched?speed(c.core.ret.tdSink):'—']:['PORT',km(s.portRange)]];
     const keys=busy?[fast]:[key('start','Pad 2','New mission')];
     if(!busy&&m.result)keys.push(key('map',this.review?'Close log':'Flight log','Observed events'));
     if(m.fueling)keys.push(key('stop','Stop load','Disconnect hose'));
     return {title,sub:routeName,heads,keys,note:m.fueling?waiting?'Waiting for actual delivery to T1.':'Loading at 320 kg/s · automatic disconnect.':
       !busy?'Landed · '+Math.round(c.core.ret.stopAlong)+' m past threshold.':home?'The crew is flying the return. Fast crew keeps physics active.':'Crew climbing from the deck to the departure hold.'};
   }
   const p=m.preview(),block=m.reason();
   const provision=spare>d.stock+.001;
   const needsBrake=m.docked&&(m.core.ground17?.reason===5||c.input.hands.brake<.5);
   const fuel=key('fuel',needsBrake?'Brake & load':provision?'Call & load':'Load fuel',tons(this.wanted)+(provision?' via T1':' target'),m.docked&&m.ctxReady&&!d.open&&!s.auto&&spare>.001&&!f.remote&&(!provision||f.enabled),true);
   const start=key('start','Pad 2','New parked flight',!d.open);
   const depart=key('depart','Depart','Fast to hold',!block,true);
   const keys=[...routes,!m.ok?start:d.open?key('stop','Stop load','Disconnect'):fuel,depart,key('normal','Depart at 1×','Crew flies',!block),
     site,key('bias','Injection',m.bias?(m.bias>0?'+':'')+m.bias+' m/s':'Nominal'),...controls,key('map',this.review?'Hide chart':'Chart','Preview')];
   if(!site.enabled&&c.moon21?.canPractice&&c.moon21.workshopStore){
     keys[keys.indexOf(site)]=key('workshop23',p22('workshop'),p22('installed'),true,true);
   }
   if(c.moon21?.canPractice)keys.push(key('practice21',word21('practice'),word21(m.site==='far'?'practiceFar':'practiceNear'),true));
   if(c.pilot22&&c.moon21?.canPractice){
    keys.push(key('pilot22',p22('title'),p22('practice'),true,true));
    if(c.pilot22.canArm)keys.push(key('hand22',choice(c.pilot22.armed,p22('start')),p22('hand'),true,true));
    else keys.push(key('guard22',p22('guard'),p22('proof')));
   }
   if(c.pilot22)keys.push(labKey);
   const fault=m.entryMode==='direct'?'Direct entry tests heating only. No runway handoff.':m.bias&&!m.correct?'Correction disabled · a miss may end the flight.':'';
   return {title:routeName,sub:'Ring to Moon',heads:[['TANK',tons(s.prop)],['DEPOT',tons(d.stock)],['NEED',tons(p.required||0)],['DURATION',elapsed19(p.duration)]],keys,
     note:this.warned?'Select again to confirm a possible loss of Zero-One.':c.moon21?.returnNote||m.message||fault||(!m.ok?'Choose Pad 2 to start a new parked flight.':block||(s.prop>29999?'Full tank · measured 99.91% peak thrust. Check power.':'Ready to depart · 500 kg minimum at entry.'))};
 }
}
