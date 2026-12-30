// Private surroundings of an aircraft under review. Nothing in this module
// writes the resident's live airport, station, depot, controls or save files.
import {loadCore} from './core.js';
import {CityGuard} from './city-guard.js';
import {DfwGuard} from './dfw-guard.js';
import {makeAirspace} from './airspace.js';
import {Traffic15} from './traffic15.js';
import {lineBoxes26} from './line26-plan.js';
import {Freight18,freightRails18} from './freight18.js';
import {mountSurface17} from './surface17.js';

const airportFields=['followed','braking','rotation','departure','until','last'];
const cityFields=['active','message','centred','takes','clearance','closest','prev'];
const freightFields=['epoch','startAt','last','blockers','selected','mode','newSession'];
const stationFields=['tick','flights','last','events'];
const subset=(o,keys)=>Object.fromEntries(keys.map(k=>[k,o[k]]));
const put=(target,saved,fields)=>{for(const k of fields)if(Object.hasOwn(saved,k))target[k]=saved[k]};
const safeKeys=o=>Object.keys(o).filter(k=>!['__proto__','constructor','prototype'].includes(k));

export function state31(c){
 const tr=c.traffic15,city=c.cityGuard,d=c.core.depot17,f=d?.freight;
 const rest=d?subset(d,safeKeys(d).filter(k=>k!=='core'&&k!=='freight')):null;
 const nearby=city?.avoid;
 // The predictor needs the obstacle footprint, not the terrain's triangle buffer.
 const avoid=nearby?{...nearby,b:nearby.b&&subset(nearby.b,['s','c','w','l','h','bottom','moving','angle','id'])}:null;
 return structuredClone({
   store:rest,service:f?{...subset(f,freightFields),fleet:{...f.fleet}}:null,
   city:city&&{...subset(city,cityFields),avoid,history:city.world?.history31?.(),
     dfw:city.dfw&&subset(city.dfw,airportFields),earth:city.dfw?.world?.history31?.()},
   traffic:tr&&{enabled:tr.enabled,et:tr.et,rt:tr.rt,air:tr.air,ships:tr.ships,airport:tr.airport.capture31(),
     station:subset(tr.station,stationFields)}
 })
}

export async function world31(source){
 const core=await loadCore();
 if(!!core.note!==!!source.core.note)throw Error('engine');
 for(const {key,out,len,names} of source.core.blocks)core.addBlock(key,out,len,names);
 const city=new CityGuard(),traffic=new Traffic15(source.traffic15?.enabled!==false);
 const world={core,traffic15:traffic,cityGuard:city,input:{hands:{}},walk:null};
 city.traffic15=traffic;
 const plain=!!core.note;
 city.world=makeAirspace({plain,traffic:traffic.stationTracks,rails18:[...lineBoxes26,...(traffic.enabled?freightRails18():[])]});
 city.dfw=new DfwGuard(source.earth.standing,{plain,traffic:traffic.enabled?traffic.airportTracks:null});
 const d=mountSurface17(core,!!source.core.surface17);
 if(d&&source.core.depot17?.freight)d.freight=new Freight18(world,{d});
 return world
}

export function applyWorld31(c,frame){
 const a=structuredClone(frame),tr=c.traffic15,b=c.cityGuard,d=c.core.depot17;
 if(a.traffic?.enabled!==tr.enabled||!!a.store!==!!d)throw Error('engine');
 b.reset();
 const t=a.traffic;
 tr.airport.restore31(t.airport);
 put(tr.station,t.station,stationFields);
 put(tr,t,['et','rt','air','ships']);
 if(d){
   put(d,a.store,safeKeys(d).filter(k=>!['core','freight'].includes(k)));
   if(d.freight&&a.service){
     const q=d.freight;q.reset();put(q,a.service,freightFields);
     put(q.fleet,a.service.fleet,safeKeys(q.fleet));q.latest=q.fleet.events.at(-1)
   }
 }
 if(a.city){
   put(b,a.city,[...cityFields,'avoid']);
   b.world.continue31(a.city.history);
   if(a.city.dfw){
     put(b.dfw,a.city.dfw,airportFields);
     if(b.dfw.last){
       b.dfw.ready();b.dfw.world.continue31(a.city.earth)
     }
   }
 }
}

// Synchronize observation times exactly, including the skipped stretches
// where the airport clock was sampled once at the end of a batch.
export function sampleWorld31(c,tick,flags){
 const a=c.core,d=a.depot17,t=c.traffic15;
 // The two low bits mark observations. Each higher bit protects just
 // that original station flight at this tick, including a freight sample.
 // A new pilot receives the resulting traffic without a stale blanket hold.
 const mask=flags>>>2,station=t.station;
 if(mask)station.reserve27=q=>(mask>>station.flights.indexOf(q)&1)!==0;
 try{
   if(d&&d.lastTick!==tick){
     const open=d.open;d.open=false;
     try{d.after(a)}finally{d.open=open}
     d.freight?.step(a)
   }
   if(flags&1)t.airportStep(a.s.t,a.s);
   if(flags&2)t.stationStep(a)
 }finally{if(mask)station.reserve27=null}
}

export function releaseWorld31(c){
 if(!c)return;
 const tr=c.traffic15;
 for(const p of [tr.earthView,tr.ringView]){p.root.visible=false;p.root.removeFromParent()}
 tr.freight?.view?.hide()
}
