// Surface operations and fuel accounting. Inventory belongs to this visit.
// One accepted flight tick drives the valve. Reads, films and forecasts never do. MIT.
export const TANK17=30000;
export const STORE17=48000;
export const START17=12400;
export const FLOW17=320;
export const PRESETS17=[9000,18000,24000,30000];
const refusal=['Ready for transfer','Surface systems offline','Park on an open Ring pad',
  'Service unavailable · damaged ship','Stop and hold still','Set the parking brake',
  'Shut down the drive and wait','Settle on locked gear'];
const amount=n=>Number.isFinite(n)?Math.max(0,n):0;
const names=['Nose','Port','Starboard'];
const kg=n=>Math.round(n).toLocaleString('en-US')+' kg';
export const delta17=prop=>19613.3*Math.log1p(amount(prop)/30000);
export function surfaceRead17(m){
 if(!m?._oc_touchdown17_out)return null;
 const o=m._oc_touchdown17_out()/8, a=m.HEAPF64;
 if(!o||!a[o])return null;
 const wheel=i=>{const j=o+16+8*i;return {name:names[i],load:a[j],speed:a[j+1],rim:a[j+2],slip:a[j+3],
   loss:a[j+4],work:a[j+5],heat:a[j+6],spin:a[j+7]};};
 const jet=i=>{const j=o+40+8*i;return {on:a[j]>.5,point:[a[j+1],-a[j+3],a[j+2]],pressure:a[j+4],
   wash:a[j+5],radius:a[j+6],gap:a[j+7]};};
 return {enabled:true,zone:a[o+1],h:a[o+2],rho:a[o+3],lift:a[o+4],savedDrag:a[o+5],suction:a[o+6],
   fountain:a[o+7],wash:a[o+8],loss:a[o+9],work:a[o+10],brakeHeat:a[o+11],reason:a[o+12],space:a[o+13],served:a[o+14],impulse:a[o+15],
   wheels:[wheel(0),wheel(1),wheel(2)],jets:[jet(0),jet(1),jet(2)]};
}
export class Depot17 {
 constructor(stock=START17){
   this.initial=Math.min(STORE17,amount(stock));this.stock=this.initial;
   this.cargo=0;this.received=0;this.pumped=0;this.flow=0;this.target=9000;
   this.note='';this.receipt=[];this.open=false;this.reservations=new Map();
   this.lastTick=-1;this.seq=0;this.generation=0;this.flightStart();
 }
 flightStart(){
   this.pending=[];this.open=false;this.flow=0;this.note='';this.lastTick=-1;this.generation++;
   this.freight?.reset();
   this.touch=null;this.peaks={suction:0,fountain:0,lift:0,drag:0,wash:0,load:0};
   this.wasLoaded=false;this.flyingFor=0;this.closing=0;this.airborneAt=-Infinity;this.demand=0;this.fuelAtStart=0;
 }
 capture(kind,detail,t){
   this.receipt.push({id:++this.seq,kind,detail,t,stock:this.stock});
   if(this.receipt.length>32)this.receipt.shift();
   const tape=this.core?.recorder;
   if(!tape?.recording())return;
   const tick=Math.round(t*50);
   if(tape.last===tick&&tape.count)tape.event(kind,detail);
   else this.pending.push({tick,kind,detail});
 }
 observe(tape,tick){
   if(!this.pending.length)return;
   for(const e of this.pending)if(e.tick===tick)tape.event(e.kind,e.detail);
   this.pending=this.pending.filter(e=>e.tick>tick);
 }
 // One id may make a series of partial deliveries. Never accept more than
 // the manifest, even if a host repeats an already serviced approach.
 accept(kind,kgOffered,id,t=0){
   const fuel=kind==='tanker',limit=fuel?16000:6000;
   if((!fuel&&kind!=='cargo')||id==null||!Number.isFinite(t))return 0;
   const key=kind+'/'+id,prior=this.reservations.get(key)||0;
   const take=Math.min(amount(kgOffered),limit-prior,fuel?STORE17-this.stock:30000-this.cargo);
   if(take<=1e-9)return 0;
   this.reservations.set(key,prior+take);
   if(fuel){this.stock+=take;this.received+=take;}else this.cargo+=take;
   if(prior===0)this.capture('Arrival',fuel?'Tanker hose connected':'Cargo unloading',t);
   if(prior+take>=limit-1e-5)this.capture('Delivery',kg(limit)+' '+(fuel?'propellant':'cargo')+' received',t);
   return take;
 }
 reason(core){
   if(!core.ground17)return refusal[1];
   const n=core.ground17.reason;
   if(n!==0)return refusal[n]||'No transfer authorization';
   if(!Number.isFinite(core.s.prop))return 'Fuel sensor unavailable';
   if(this.stock<1e-5)return 'Depot empty · wait for delivery';
   if(core.s.prop>=this.target-1e-5)return 'Target reached · select a higher load';
   return '';
 }
 setTarget(n){if(this.open||(!PRESETS17.includes(n)&&n!==14000))return false;this.target=n;this.note='';return true;}
 start(core){
   if(this.open)return false;
   const block=this.reason(core);
   if(block){this.note=block;return false;}
   this.flow=0;this.open=true;this.fuelAtStart=core.s.prop;
   this.demand=this.target-core.s.prop;
   this.lastTick=Math.round(core.s.t*50);
   this.capture('Service start','Target '+kg(this.target),core.s.t);
   this.note='Connected · time must run to pump';return true;
 }
 stop(core,why='Transfer stopped'){
   if(!this.open)return;
   this.open=false;this.flow=0;
   this.note=why+' · '+kg(Math.max(0,core.s.prop-this.fuelAtStart))+' added';
   this.capture('Service end',this.note,core.s.t);
 }
 after(core){
   const g=core.ground17,s=core.s,stamp=Math.round(s.t*50);
   if(stamp===this.lastTick)return;
   if(stamp<this.lastTick){this.flightStart();return;}
   const gap=stamp-this.lastTick;this.lastTick=stamp;
   if(g){
     const load=Math.max(0,...g.wheels.map(w=>w.load)),peak=this.peaks;
     for(const k of ['suction','fountain','lift','wash'])peak[k]=Math.max(peak[k],g[k]);
     peak.load=Math.max(peak.load,load);peak.drag=Math.max(peak.drag,g.savedDrag);
     if(load>500&&!this.wasLoaded&&(!this.touch||s.t-this.touch.t>3)&&s.t-this.airborneAt<.12&&this.flyingFor>.15){
       const impact={t:s.t,zone:g.zone,load,suction:g.suction,fountain:g.fountain,wash:g.wash,
         speed:Math.max(...g.wheels.map(w=>Math.abs(w.speed))),vs:this.closing||0};
       this.touch=impact;
       this.capture('Wheel contact',impact.speed.toFixed(1)+' m/s ground · '+Math.round(g.suction)+' N suction',s.t);
     }
     this.wasLoaded=load>500;
     if(this.wasLoaded)this.flyingFor=0;
     else{
       this.airborneAt=s.t;this.flyingFor+=.02*(gap===1?1:0);
       this.closing=g.zone===2?-core.deck?.vertical:-s.vs;
     }
   }
   if(!this.open)return;
   // Missed packets or a timeline change cannot buy fuel.
   if(gap!==1){this.stop(core,'Service clock interrupted');return;}
   const reason=this.reason(core);if(reason){this.stop(core,reason);return;}
   const amt=Math.min(FLOW17*.02,this.stock,this.target-s.prop,g.space);
   if(!(amt>1e-8)){this.stop(core,'Transfer complete');return;}
   const prev=s.prop,actual=core.m._oc_service17(amt);
   if(!(actual>0)){this.stop(core,'Valve closed by ship');return;}
   core.read();
   if(!(Math.abs((s.prop-prev)-actual)<1e-5&&actual<=amt+1e-6)){
      this.open=false;throw Error('Service mass receipt mismatch');
   }
   this.stock-=actual;this.pumped+=actual;this.flow=actual*50;
   this.note='Pumping · '+kg(s.prop)+' / '+kg(this.target);
   if(s.prop>=this.target-1e-5)this.stop(core,'Transfer complete');
   else if(this.stock<1e-5)this.stop(core,'Depot empty');
 }
}
export function mountSurface17(core,enabled=true){
 if(!enabled||!core.m._oc_touchdown17_enable)return null;
 if(core.m._oc_touchdown17_out_len()!==64)throw Error('Surface telemetry mismatch');
 const d=core.depot17=new Depot17();d.core=core;
 core.surface17=true;
 core.enableSurface17();
 return d;
}
