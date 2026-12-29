// Optional Web 23 housing desk. One snapshot and one set of action bounds
// for desktop and both eyes. No time, inventory or pilot state belongs here.
import {can23,limits23 as L} from './hab23.js';
import {words23} from './cabin-ui23-words.js';

export const equipment23=Object.freeze([
  'commission','enter','exit','escape',
  'pump','heat','isolate','repair',
  'dispatch','unload','claim','expand',
]);
export const checks23=Object.freeze(['shade','trip','leak','fail']);
export const controls23=Object.freeze(['back','close',...equipment23,...checks23,'next','shift']);
const fixed={
  open:{x:530,y:26,w:246,h:92},close:{x:807,y:22,w:294,h:84},back:{x:1113,y:22,w:295,h:84},
  next:{x:32,y:912,w:335,h:90},shift:{x:379,y:912,w:335,h:90}
};
export function tile23(id){
  if(Object.hasOwn(fixed,id))return {...fixed[id]};
  const i=equipment23.indexOf(id);
  if(i>=0)return {x:32+347*(i%4),y:399+108*Math.floor(i/4),w:335,h:97};
  const j=checks23.indexOf(id);
  return j<0?null:{x:32+347*j,y:797,w:335,h:95};
}
const tiles=controls23.map(id=>({id,...tile23(id)}));
const contains=(b,x,y)=>x>=b.x&&x<b.x+b.w&&y>=b.y&&y<b.y+b.h;
export function point23(x,y,panel){
  const id=panel?tiles.find(b=>contains(b,x,y))?.id:contains(fixed.open,x,y)?'open':'';
  return id?'hab-'+id:'';
}

const n=(v,d=0)=>Number.isFinite(v)?v.toFixed(d):'—';
const time=t=>n(t,1)+' s';
const kg=v=>n(v,1)+' kg';
const pressure=(v,d=1)=>n(v,d)+' kPa';
const join=(...parts)=>parts.filter(Boolean).join('   ·   ');
const range=(v,a,b)=>v<a||v>b;
const optIn=(extra,id)=>!extra.allow23||extra.allow23(id)!==false;
function allowed(h,id,e){
  if(['open','close','back'].includes(id))return true;
  if(id==='next')return h.where==='inside'&&optIn(e,id);
  if(id==='shift')return e.canShift23!==false&&optIn(e,id);
  const clear=id==='dispatch'?e.dispatchOK:id==='expand'?e.expansionOK:true;
  if(!can23(h,id,{clear}))return false;
  if(e.allow23)return optIn(e,id);
  if(['enter','exit','commission'].includes(id)&&e.nearDoor===false)return false;
  if(['unload','claim'].includes(id)&&e.nearCargo===false)return false;
  return true;
}

function progress(h,t){
  if(h.cycle!=='idle'){
    const opening=h.inner>0?t.inner:h.outer>0?t.outer:'';
    const doors=opening?opening+' '+n(Math.max(h.inner,h.outer)*100)+'%':t.sealBoth;
    return join(h.cycle==='in'?t.incoming:t.outgoing,time(h.cycleTime)+' / '+L.cycle+' s',doors);
  }
  if(h.work!=='idle')return join(h.work==='commission'?t.fill:t.attaching,time(h.workTime)+' / '+L[h.work]+' s');
  return '';
}
function delivery(h,t){
  const c=h.cargo,s=h.stock;
  if(c.stage==='queued'||c.stage==='flight')return join(t[c.stage],time(c.time),
    c.stage==='flight'?n(c.y,1)+' m   '+n(c.vy,1)+' m/s':'',kg(c.fuelKg),c.failed?t.failed:'');
  if(c.stage==='unloading')return join(t.unloading,time(c.time)+' / 4 s');
  return join(t.launchFuel+' '+n(s.fuelKg)+' kg',t.deliveredCount+' '+s.claimed,t.lostCount+' '+s.lost);
}
function guide(h,e,t,buttons){
  const {stage}=h.cargo;
  if(e.confirm23&&buttons[e.confirm23]?.confirm)return t.warning;
  if(h.leak)return h.kits?t.damage:t.noKit;
  if(h.obstructed)return t.plot;
  if(h.tripped)return t.tripped;
  if(h.brown)return t.low;
  if(!h.pump)return t.pumpStopped;
  if(h.isolated)return t.isolated;
  if(h.work!=='idle'||h.cycle!=='idle')return t.wait;
  if(stage==='queued'||stage==='flight')return e.landedClear===false?t.blocked:t.wait;
  if(stage==='unloading')return t.wait;
  if(stage==='landed')return t.findCargo;
  if(stage==='delivered')return t.take;
  if(stage==='lost'&&h.note==='lost')return t.missing;
  if(!h.commissioned)return buttons.commission.disabled?(e.nearDoor===false?t.findDoor:t.gasLow):t.fillFirst;
  if(!h.safe)return t.air;
  if(h.where==='outside'){
    if(e.nearDoor===false)return t.findDoor;
    if(h.note==='gas')return t.gasLow;
    return h.modules&&!h.expanded?t.change:t.enterHint;
  }
  if(e.nearDoor===false&&h.note==='location')return t.moveInside;
  if(h.expanded)return t.relax;
  if(h.modules)return e.expansionOK===false?t.plot:t.grow;
  if(!h.stock.boosters)return t.emptyStock;
  if(e.dispatchOK===false)return t.blocked;
  return t.free;
}
function items(h,t){
  const c=h.cargo;
  const gauge=(label,value,alert=false)=>({label,value,alert});
  return [
    gauge(t.cabin,pressure(h.pressureKPa),h.commissioned&&range(h.pressureKPa,58,85)),
    gauge('O₂',pressure(h.oxygenKPa,2),h.commissioned&&range(h.oxygenKPa,17.5,24)),
    gauge('CO₂',pressure(h.co2KPa,3),h.co2KPa>=.65),
    gauge(t.temp,n(h.tempC,1)+' °C',range(h.tempC,7,33)),
    gauge(t.lock,pressure(h.lockKPa),h.where==='lock'&&!h.powered),
    gauge(t.gas,kg(h.tankKg),h.leak||h.tankKg<1),
    gauge(t.battery,n(h.batteryWh)+' / '+L.batteryWh+' Wh',!h.powered),
    gauge(t.solar,n(h.solarW)+' W',h.shaded),
    gauge(t.load,n(h.loadW)+' W',!h.powered),
    gauge(t.inventory,h.kits+' / '+h.modules,!h.kits&&h.leak),
    gauge(t.flights,String(h.stock.boosters)),
    gauge(t.freight+(c.id?' #'+c.id:''),t[c.stage],c.stage==='lost'||c.failed)
  ];
}
function commands(h,e,t){
  const names={
    open:t.housing,commission:h.commissioned?t.commissioned:t.commission,
    expand:h.expanded?t.expanded:t.expand,pump:h.pump?t.pumpOff:t.pumpOn,heat:h.heat?t.heatOff:t.heatOn,
    trip:h.tripped?t.reset:t.trip,isolate:h.isolated?t.reconnect:t.isolate,shade:h.shaded?t.sun:t.shade,
    leak:h.leak?t.leaking:t.leak,fail:h.cargo.failed?t.failed:t.fail
  };
  const hints={
    commission:h.commissioned?pressure(h.pressureKPa):join(t.installHint,L.commission+' s'),
    enter:join(t.cycleHint,L.cycle+' s'),exit:join(t.outHint,L.cycle+' s'),escape:t.ventHint,
    pump:t.pumpHint,heat:join(t.heatHint,n(h.heaterW)+' W'),isolate:join(t.supply,h.isolated?t.closed:t.open),repair:t.repairHint,
    dispatch:t.pack,unload:join(t.byCargo,'4 s'),claim:t.crate,expand:join(t.module,L.expand+' s'),
    shade:t.solarHint,trip:t.busHint,leak:t.leakHint,fail:t.failHint,
    shift:t.shiftHint,next:t.nextHint
  };
  const buttons={};
  for(const id of ['open',...controls23]){
    const disabled=!allowed(h,id,e);
    const confirm=!disabled&&e.confirm23===id;
    const danger=id==='escape'||id==='leak'||id==='fail'||id==='trip'&&!h.tripped;
    const name=names[id]||t[id],sub=hints[id]||'';
    buttons[id]={name:confirm?t.confirm:name,sub:confirm?name:sub,disabled,danger,confirm};
  }
  return buttons;
}

function clock(seconds){
  const t=Math.max(0,Math.ceil(seconds));
  return String(Math.floor(t/60)).padStart(2,'0')+':'+String(t%60).padStart(2,'0');
}
function delta(x){
  const value=n(Math.abs(x),2);
  return (value==='0.00'?'':x<0?'−':'+')+value;
}
// Time is an explicit cost. Only a host forecast can supply changes in
// battery and oxygen. Current load is not a forecast of the next minute.
function preview(e,seconds,button){
  if(button.disabled)return '';
  const {remaining,batteryWhDelta,oxygenKgDelta}=e.shift23||{};
  if(Number.isFinite(seconds)&&seconds>=60){
    button.sub=clock(seconds)+'  →  '+clock(Number.isFinite(remaining)?remaining:seconds-60);
  }
  const amount=join(Number.isFinite(batteryWhDelta)?delta(batteryWhDelta)+' Wh':'',
    Number.isFinite(oxygenKgDelta)?'O₂ '+delta(1000*oxygenKgDelta)+' g':'');
  return amount?join('+60 s',amount):'';
}

// Empty on the ordinary surface so the existing flight, suit and menu keep
// their exact command paths. Selection is a request, the host rechecks it.
export function housing23(e,seconds){
  const h=e.hab;
  if(!h)return null;
  const t=words23(e.lang),occupied=h.where!=='outside',cycle=progress(h,t);
  const active=h.where==='inside'&&h.safe;
  const air=active?t.breathe:occupied?t.suit:h.safe?t.normal:!h.commissioned?t.empty:t.unsafe;
  const health=!h.powered?t.standby:h.leak?t.leaking:air;
  const buttons=commands(h,e,t);
  const meters=items(h,t),deliveryInfo=delivery(h,t);
  const stores=join(t.tankO2+' '+kg(h.tank.o2),t.airUsed+' '+n(1000*h.ledger.usedO2Kg,2)+' g');
  const losses=join(t.reclaimed+' '+kg(h.ledger.recoveredKg),t.vented+' '+kg(h.ledger.ventO2Kg+h.ledger.ventN2Kg+h.ledger.ventCO2Kg));
  const forecast=preview(e,seconds,buttons.shift);
  const hint=guide(h,e,t,buttons);
  const status=e.status23||hint;
  const line=cycle||deliveryInfo;
  const compact=join(air,pressure(h.where==='lock'?h.lockKPa:h.pressureKPa),n(h.batteryWh)+' Wh');
  const alert=!h.powered||h.leak||h.commissioned&&!h.safe;
  return {t,occupied,where:h.where,whereName:t[h.where],panel:!!(e.paused&&e.panel23),
    active,health,alert,buttons,meters,status,line,stores,losses,forecast,cycle,compact,air,hint};
}
