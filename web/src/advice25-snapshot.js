// Passive instruments only. In particular, no Core.read(), Moon.preview(),
// traffic.sample(), Suit.info(), Station.extras(), storage or recorder exports.
import {canReturn} from './return-view.js';
import {describe22} from './pilot22.js';
import {staleNav22} from './nav22.js';
import {nav21,sites21,closeEnough21} from './moon21.js';
import {ladderHeight21} from './moon21-world.js';

const finite=Number.isFinite;
const list=x=>Array.isArray(x)?x:[];
const value=x=>x===0?0:finite(x)||typeof x==='boolean'||typeof x==='string'?x:null;
const pick=(obj,fields)=>obj?Object.fromEntries(fields.split(' ').map(k=>[k,value(obj[k])])):null;
const pair=a=>[value(a?.[0]),value(a?.[1])];
const tick=t=>Math.round(t*50);
const read=fn=>{try{return fn()??null}catch{return null}};
const stamped=(t,event)=>finite(event?.t)&&event.t<=t+1e-7;
const dist=(s,p)=>p&&[s.x,s.z,p.x,p.z].every(finite)?Math.hypot(s.x-p.x,s.z-p.z):null;

// A replay can even replace Core.read() and Core.s. Decide ownership before
// looking at any data. A private flyby never provides current traffic.
function modeOf(c){
 const v=c.xr?.foot?.v??c.walk?.v,f=c.moon21,h=c.home24,x=c.xr;
 if(c.cinema?.playing||c.replay?.playing||c.autoland?.film?.on||c.log25?.reel||
    x?.review?.active||x?.review?.player||c.recorder25?.dialog?.open||c.blackbox?.dialog?.open||
    v?.on&&v.arrival?.clock?.playing||f?.active&&finite(f.replayTime)||h?.active&&h.pass?.playing)
   return 'review';
 if(h?.active)return 'home';
 if(c.pilot22?.active)return 'pilot';
 if(f?.active)return 'surface';
 if(c.moon19?.m?.owns)return 'lunar';
 // The parked service renderer borrows the walk scene. Its measurements
 // and tool intervals stay on the actual aircraft clock.
 if(c.service25?.active)return 'flight';
 if(v?.on)return 'walk';
 if(x?.escape?.active)return 'escape';
 return 'flight';
}
function equipment(a,c,s){
 const o=c.systems;
 if(!o)return;
 if(o.schema!==1||o.tick!==tick(s.t)){a.oldTick=value(o.tick);return}
 const sense=list(o.sensors).some(Boolean)&&!(o.fault&64);
 a.power={...pick(o,'tick battery load authority control cooling fault switches command serial denied ground tie shed'),
   feed:pair(o.feed),online:pair(o.online),sensors:pair(o.sensors)};
 a.gear={...pick(o,'tick gear override inhibit'),legs:[0,1,2].map(i=>{
   const g=o.legs?.[i];
   return sense&&g?.valid?pick(g,'pos locked state q force doorLost'):null;
 })};
 a.heat={sense,zones:sense?Array.from({length:8},(_,i)=>({
   skin:value(o.heat?.[i]),inside:value(o.equipment?.[i]),damage:value(o.hurt?.[i]),flux:value(o.flux?.[i])
 })):[]};
 if(c.cabin13?.valid&&sense)a.crew.cabin=pick(c.cabin13,'kpa tempK');
}
function trajectory(a,c,m){
 const lab=c.moon19?.lab22;
 if(lab){
  const f=lab.forecast;
  const stale=read(()=>staleNav22(lab,m.owns?m.result:null))!==false;
  a.lab=stale||!f||f.reason?{stale,invalid:true}:{source:value(lab.initial.source),dv:value(f.dv),stop:value(f.stop),
    closest:value(f.closest?.moonAlt),prop:value(f.final?.prop)};
 }
 if(!m||a.practice)return;
 const live=m.owns,r=live?m.result:null;
 const moon=a.moon={...pick(m,'owns site route entryMode bias correct departing returning fueling lost running wait'),
   wanted:value(c.moon19.wanted),atHold:value(m.atHold),docked:value(m.docked),ready:value(m.ctxReady),
   armed:value(c.pilot22?.armed),lab:!!lab,plan:null};
 // Match the stock at this instant and all choices. The 550 m/s is the
 // pre-lift estimate and must disappear at the actual hold.
 const p=live?m.plan:m.memo?.p;
 if(p&&['route','site','entryMode','bias','correct'].every(k=>p[k]===m[k])&&
    p.minimumReserve===m.options?.minimumReserve&&
    (live||(!m.staging&&!m.fueling&&p.prop===a.flight?.prop&&p.departureDv===(m.atHold?0:550)))){
   moon.plan={...pick(p,'ok epoch required reserve minimumReserve shortfall departureDv forecastFromPilot'),
    safe:value(p.assessment?.safe)};
 }
 if(!r)return;
 Object.assign(moon,pick(r,'phase t gear prop throttle heatFlux earthAlt moonAlt groundAlt moonRadial dv eta done success distanceToGo reserve minimumReserve'),
   {next:value(r.nextEvent?.kind),canEVA:read(()=>c.moon21?.landed),
    handoff:!!(r.handoff&&m.wait===0&&m.flight?.done&&m.flight.success&&m.flight.s?.phase==='entry'&&
      r.t===m.flight.at&&r.epoch===m.flight.epoch&&r.prop===r.handoff.prop)});
 if(a.mode!=='lunar')return;
 a.crew={owner:'planar'};
 a.fuel=pick(r,'prop fuelRate');
 a.history=list(r.events).filter(e=>stamped(a.t,e)).slice(-3).map(e=>pick(e,'kind t prop'));
}
function terminal(a,c){
 const p=c.pilot22,s=p.s,d=read(()=>describe22(s));
 a.pilot={...pick(s,'mode phase pilot guard taken guardLost gear gearDown onSupport vy throttle reason'),
  ...pick(p,'release canContinue canEVA reserve'),...pick(d,'agl margin horizontal hazard range'),
  contact:pick(s.contact,'sink horizontal cause'),refusal:p.until>s.elapsed?value(p.tip):null};
 a.fuel=pick(s,'prop flow');
 a.crew={owner:s.taken&&s.mode==='flying'?'guard':value(s.pilot)};
 a.guard=pick(s,'guard taken guardLost');
 a.history=list(p.alerts).filter(e=>stamped(a.t,e)).slice(-2).map(e=>({t:e.t,kind:e.active?'Takeover':'Handback'}));
 if(s.contact)a.history.push({t:a.t,kind:s.mode==='crashed'?'Impact':'Touchdown'});
 if(s.mode==='departed')a.history.push({t:a.t,kind:'gate'});
}
function surface(a,c){
 const f=c.moon21,s=f.s,station=f.station,h=station?.h;
 const valid=['near','far'].includes(s.site);
 const nav=valid?read(()=>nav21(s)):null;
 const left=finite(s.limit)?s.limit-s.elapsed:null;
 a.suit={...pick(s,'oxygen power prop heat'),left};
 a.eva={...pick(s,'mode site grounded inspected samples'),next:value(nav?.id),distance:dist(s,nav),
  ladder:valid?dist(s,sites21(s.site).ladder):null,kits:list(s.builds).length,
  board:!!(valid&&s.mode==='walk'&&s.grounded&&read(()=>closeEnough21(s,'board'))&&
    (s.y<.4||ladderHeight21(s.x,s.z)>0)&&(!h||h.where==='outside'))};
 if(!h||!valid||h.site!==s.site||h.version!==23)return;
 const facts=read(()=>station.facts());
 a.hab={...pick(h,'where safe commissioned expanded leak tripped brown powered shaded isolated pump kits modules solarW loadW batteryWh tempC oxygenKPa pressureKPa co2KPa lockKPa tankKg cycle cycleTime inner outer work workTime obstructed elapsed'),
   cargo:value(h.cargo?.stage),flights:value(h.stock?.boosters),...pick(facts,'nearDoor nearCargo door dispatch landing annex'),
   can:Object.fromEntries(['commission','enter','exit','repair','dispatch','claim','unload','expand'].map(id=>
     [id,facts?read(()=>station.allow(id,facts)):null]))};
}
function walk(a,v){
 const e=v.eva,o=e?.pack?.o;
 a.eva={...pick(v.core?.o,'open ground use craft where t'),earth:!!v.earth14,rescue:!!v.rescue14,
  available:read(()=>e?.available),canArm:read(()=>e?.canArm),active:!!o?.active};
 if(o?.active)a.suit={...pick(o,'fuel air charge heat line tension snag broken suitPa canStow failed grounded guard limited'),
   ...pick(e,'protect assist'),blocked:!!e.blocked,shot:!!e.shot};
}
function traffic(a,c){
 const tr=c.traffic15,airport=tr?.airport,ring=a.flight.nearRing;
 const sample=ring?tr?.rt:airport?.t;
 const enabled=tr?.enabled===true,current=enabled&&finite(sample)&&sample>=0&&tick(sample)===tick(a.t);
 const job=c.log25,call=job?.radio?.now;
 const dispatch=job?.job&&!job.result&&stamped(job.j?.t,call)&&job.j.t<call.until?
    {t:call.t,task:value(job.j.next),saved:job.radio.savedAt===call.t}:null;
 a.arrival={ring,enabled,current,t:value(sample)};
 a.radio={dispatch,events:[]};
 if(!enabled)return;
 if(ring){
   if(current)a.arrival.neighbors=list(tr.ships).map(q=>pick(q,'pad phase id callsign'));
   a.radio.events=list(tr.station?.events).filter(e=>finite(e?.tick)&&e.tick<=tick(a.t)).slice(-3)
    .map(e=>({kind:value(e.type),pad:value(e.pad),id:value(e.id),t:e.tick/50}));
 }else{
   if(current)a.arrival.runway=pick(read(()=>airport.runwayStatus('17C')),
    'arrivalSlot occupied player traffic approach stopped blocked wakeUntil reservedUntil');
   a.radio.events=list(read(()=>airport?.events(3))).filter(e=>stamped(a.t,e)).slice(-3)
    .map(e=>({...pick(e,'t kind role callsign runway'),order:orderOf(e.text)}));
 }
}
function orderOf(text){
 if(typeof text!=='string')return null;
 for(const [word,id] of [['Cancel clearance','cancel'],['Cleared to land','land'],
   ['Line up and depart','depart'],['Cleared for takeoff','depart'],['Hold north','north'],
   ['Hold short','short'],['Taxi to exit','vacate'],['Rejecting takeoff','reject']]){
   if(text.includes(word))return id;
 }
 return null;
}
function native(a,c){
 const core=c.core,s=core.s,d=core.deck,S=c.service25;
 const active=read(()=>S?.observation());
 a.service=pick(active,'tick enabled active alert tileReport tileTick sensorReport sensorTick lastTick');
 if(S?.active===true)a.service={...a.service,active:true};
 if(a.service&&a.service.tick!==tick(s.t)){
   a.service={enabled:a.service.enabled,active:a.service.active,tick:a.service.tick,alert:-1,
     tileReport:0,tileTick:null,sensorReport:0,sensorTick:null,lastTick:null};
 }
 a.flight={...pick(s,'phase auto alt tas vs peri apo ringRange portRange throttle prop gear fdOn fdValid onGround'),
   hit:!!(s.crashed||c.cityGuard?.hit),nearRing:!!d?.onDeck||s.ringRange<18000,
   deck:pick(d,'onDeck pad phase vertical height along across tdVerdict refused'),open:value(core.ringAir?.open),
   ret:pick(core.ret,'phase tEvent event togo heat heatPeak stopped stopAlong touched tdSink over'),
   ground:value(core.ground17?.reason),brake:value(c.input?.hands?.brake),engaged:!!(c.direct07?.active||c.sonic?.active||c.cruise?.active),
   canReturn:core.ret&&d&&[s.alt,s.peri,s.vs,s.ringRange,s.onGround,s.vrelE,s.vrelN,s.vrelU].every(finite)?
     canReturn(s,core.ret,d).ok:null};
 const g=core.guard,city=!!c.cityGuard?.active;
 a.guard=g?{...pick(g,'on flying doing silent hopeless saves low'),city}:null;
 const owner=g?.flying||city?'guard':c.cruise?.active?'cruise':c.sonic?.active?'sonic':
   s.auto?'crew':c.direct07?.active&&c.direct07.demo?'demo':s.auto===0?'manual':null;
 a.crew={owner};
 equipment(a,core,s);
 const dep=core.depot17,f=c.port17?.freight;
 a.fuel={prop:value(s.prop),...pick(dep,'open stock flow target')};
 if(f)a.boost={...pick(f,'enabled remote selected mode'),parked:read(()=>f.parked),
  actors:list(f.actors).slice(0,2).map(q=>pick(q,'kind stand phase delivered prop payload clearance vh reason divert clock'))};
 traffic(a,c);
 const tape=c.blackbox?.tape;
 a.recording=value(tape?.enabled);
 if(tape?.enabled&&tape.count>0&&tape.last<=tick(a.t)&&tape.last>=0){
   a.history=list(tape.events).slice(Math.max(tape.eventStart||0,tape.events?.length-32||0))
     .filter(e=>finite(e?.tick)&&e.tick>=tape.last-tape.count+1&&e.tick<=tape.last)
     .slice(-3).map(e=>({kind:value(e.type),t:e.tick/50}));
 }
}
export function snapshot25(ctx){
 const c=ctx??{},m=c.moon19?.m,p=c.pilot22,f=c.moon21,v=c.xr?.foot?.v??c.walk?.v;
 const mode=modeOf(c),practice=!!(mode==='pilot'?p.practice:mode==='surface'&&f.practice);
 const [clock,t]=({review:[],home:['district',c.home24?.area?.s?.time],pilot:['pilot',p?.s?.elapsed],
   surface:['eva',f?.s?.elapsed],escape:['escape',c.xr?.escape?.current?.age],
   lunar:['mission',m?.wait>0?-m.wait:m?.result?.t]})[mode]??['flight',c.core?.s?.t];
 if(!finite(t))return {mode:mode==='review'?'review':'unavailable',clock:null,t:null,live:false,practice:false};
 const a={mode,clock,t,live:true,practice,history:[]};
 if(mode==='home')return {...a,location:value(c.home24.area.s.location)};
 if(mode==='escape')return {...a,cell:pick(c.xr.escape.current,'phase clear height vertical reserve impact')};
 if(mode==='flight'||mode==='walk'&&!v.rescue14&&!v.earth14)native(a,c);
 if(mode==='walk'){walk(a,v);return a}
 if(mode==='pilot')terminal(a,c);
 else if(mode==='surface')surface(a,c);
 else trajectory(a,c,m);
 return a;
}
