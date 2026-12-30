// Between full world checkpoints the engine replays the flight commands,
// including service17. Only the original ledger knows which store paid.
// Record absolute amounts; applying one event twice never buys another kg.
const depotKeys=['stock','pumped','flow','open','target','fuelAtStart','demand','cargo','received','seq','note'];
const airportKeys=['followed','braking','rotation','departure','until'];
const cityKeys=['active','centred','takes','message'];
const boxKeys=['s','c','w','l','h','bottom','moving','angle','id'];
const changed=(a,b)=>!a||a.length!==b.length||a.some((x,i)=>x!==b[i]);
const capture=(obj,keys)=>keys.map(k=>obj[k]);
function apply(obj,keys,data){
  if(!obj||!Array.isArray(data)||data.length!==keys.length)throw Error('world');
  for(let k=0;k<data.length;k++)obj[keys[k]]=data[k]
}
const memo=new WeakMap();

export function captureDepot31(a,tick,history,c){
  const d=a.depot17,city=c?.cityGuard,airport=city?.dfw;
  const list=history.depot??=[];
  let prev=memo.get(history);
  if(!prev||prev.list!==list){prev={list};memo.set(history,prev)}
  let item;
  const add=(key,value)=>{(item??={tick})[key]=value;prev[key]=value};
  if(d){
    const state=capture(d,depotKeys);
    if(changed(prev.store,state)){
      // Delivery records change independently of the aircraft's fuel.
      if(!prev.store||d.cargo!==prev.store[7]||d.received!==prev.store[8])
        add('reservations',new Map(d.reservations));
      if(!prev.store||d.seq!==prev.store[9])add('receipt',structuredClone(d.receipt));
      add('store',state)
    }
  }
  if(airport){
    const state=capture(airport,airportKeys);
    if(changed(prev.airport,state))add('airport',state)
  }
  if(city){
    const state=capture(city,cityKeys);
    if(changed(prev.city,state))add('city',state);
    // Keep the obstacle footprint and its hold timer, never the renderer.
    const q=city.avoid;
    if(q){
      const state=[q.hold,q.until,q.id,q.commanded,...(q.b?capture(q.b,boxKeys):[])];
      if(changed(prev.avoid,state))add('avoid',state)
    }else if(prev.avoid)add('avoid',null);
    // Passive collision sweeps can recreate the moving hulls but do not
    // execute the pilot's previous evasion filter. Retain its history too.
    if(city.world?.history31&&(a.s.ringRange<10500||prev.prediction)){
      const h=city.world.history31(),p=h.previous;
      if(p){
        const state=[p.t,...p.v,p.deck,p.ts,p.tc,...h.accel,h.low,h.lastPitch];
        if(changed(prev.prediction,state))add('prediction',state)
      }else if(prev.prediction)add('prediction',null)
    }
  }
  if(item)list.push(item)
}

export function restoreDepot31(a,tick,events,c){
  if(!events?.length)return;
  let lo=0,hi=events.length;
  while(lo<hi){
    const mid=(lo+hi)>>>1;
    if(events[mid].tick<tick)lo=mid+1;else hi=mid
  }
  const e=events[lo];
  if(!e||e.tick!==tick)return;
  const d=a.depot17,b=c?.cityGuard;
  if(e.store){
    apply(d,depotKeys,e.store);
    if(e.reservations)d.reservations=new Map(e.reservations);
    if(e.receipt)d.receipt=structuredClone(e.receipt)
  }
  if(e.airport)apply(b?.dfw,airportKeys,e.airport);
  if(e.city)apply(b,cityKeys,e.city);
  if(Object.hasOwn(e,'avoid')){
    const q=e.avoid;
    if(q){
      const obstacle={};
      if(q.length>4)apply(obstacle,boxKeys,q.slice(4));
      b.avoid={hold:q[0],until:q[1],id:q[2],commanded:q[3],b:q.length>4?obstacle:null}
    }else b.avoid=null
  }
  if(Object.hasOwn(e,'prediction')){
    const q=e.prediction,h=b.world.history31();
    h.previous=q?{t:q[0],v:q.slice(1,4),deck:q[4],ts:q[5],tc:q[6]}:null;
    if(q){
      h.accel=q.slice(7,10);h.low=q[10];h.lastPitch=q[11]
    }
    b.world.continue31(h)
  }
}
