// Static, read-only decoding of the flight provider's SI observation.
// A normal flight has no systems history and pays for no allocations here.
export const EQUIPMENT12='ship12/web-1';
export const ZONES12=['Nose','Belly','Dorsal','Port','Starboard','Nose bay','Port bay','Starboard bay'];
export const LEGS12=['Nose','Left','Right'];
export const DAMAGE12=['Normal','Inhibited','Stalled','Bent','Jammed','Lost','Collapsed','No power'];
export const ACTION12=Object.freeze({
 isolateL:1,isolateR:2,resetL:4,resetR:8,tripL:16,tripR:32,shortL:64,shortR:128,
 shed:256,restore:512,connect:1024,disconnect:2048,resetGear:4096,pulse:8192,
 tieOpen:16384,tieAuto:32768,override:65536,protect:131072,dataOff:262144,dataOn:524288,
 pumpOff:1048576,pumpOn:2097152,cutL:4194304,runL:8388608,cutR:16777216,runR:33554432
});
export function systemsRead12(m){
 const addr=m._oc_systems_read?.();
 if(!addr)return null;
 const v=m.HEAPF64;let n=addr/8;
 const x=()=>v[n++],b=()=>!!x(),pair=()=>[x(),x()],mask=i=>[!!(i&1),!!(i&2)];
 const o={schema:x(),tick:x(),feed:pair(),battery:x(),amps:pair(),tie:b(),shed:b(),fault:x(),load:x(),
   authority:x(),gear:b(),override:b(),sensors:mask(x()),source:pair(),ground:b(),control:x(),inhibit:x(),cooling:x(),
   displays:mask(x()),online:mask(x()),tieW:x(),groundW:x(),batteryW:x(),tieOpen:b(),heater:b(),groundRequested:b(),
   pumpUs:x(),switches:x(),command:x(),serial:x(),denied:x(),events:x(),lostKg:x(),maxSkinK:x(),maxDamage:x(),
   sourceW:pair(),sourceK:pair(),started:x(),bias:x()};
 o.legs=LEGS12.map(()=>({pos:x(),locked:b(),state:x(),q:x(),force:x(),strain:x(),valid:b(),door:x(),inner:x(),doorLost:b(),
   hinge:x(),reason:x(),motorK:x(),watts:x(),heatSet:x()}));
 o.heat=[];o.hurt=[];o.equipment=[];o.flux=[];
 for(let i=0;i<8;i++){o.heat.push(x());o.hurt.push(x());o.equipment.push(x());o.flux.push(x());}
 if(o.schema!==1||n-addr/8!==m._oc_systems_count())throw Error('Unknown spacecraft equipment revision');
 return o;
}
export function gearLabel12(o) {
  if(!o)return '';
  if(!o.legs.every(g=>g.valid))return 'NO DATA';
  if(o.legs.some(g=>g.state===5))return 'LOST';
  if(o.legs.some(g=>g.state===6))return 'FOLDED';
  if(o.inhibit)return 'INHIBIT';
  if(o.legs.some(g=>g.state>=2))return 'CHECK';
  if(o.legs.every(g=>g.locked))return 'LOCKED';
  return o.legs.some(g=>g.pos>0)?'MOVING':'UP';
}
// A pilot taking over inherits the pre-limit setting, never a second derating.
// With no available drive, let the pilot explicitly pick up from idle.
export function transferLever12(s) {
 const o=s.equipment12;
 return o ? (o.authority>0?Math.min(1,Math.max(0,s.throttle/o.authority)):0) : s.throttle;
}
export function systemCondition12(o){
 if(!o)return 'Classic';
 if(o.fault&8192)return 'Power solution unavailable';
 if(!o.control)return 'Control power lost';
 if(o.authority<.99)return 'Drive limit '+Math.round(100*o.authority)+'%';
 if(!o.sensors.some(Boolean))return 'Gear data unavailable';
 const worst=o.legs.findIndex(g=>g.valid&&g.state>=3);
 if(worst>=0)return LEGS12[worst]+' gear '+DAMAGE12[o.legs[worst].state].toLowerCase();
 if(o.fault&12)return 'Bus fault · tie inhibited';
 if(o.inhibit)return o.inhibit===1?'Air load · gear inhibited':'Pressure unavailable';
 if(o.fault&7168)return 'Gear protection tripped';
 if(o.fault&128)return 'Cooling lost';
 if(o.fault&64)return 'Data unavailable';
 if(o.legs.some(g=>g.state===2))return 'Gear stalled';
 if(o.maxSkinK>900)return 'High heat · '+Math.round(o.maxSkinK)+' K';
 if(o.legs.some(g=>!g.locked&&g.pos>0))return 'Gear in transit';
 if(o.ground)return 'Ground power';
 if(o.tie)return 'Bus tie closed';
 if(!o.online[0]||!o.online[1])return 'Source offline';
 return o.legs.every(g=>g.valid&&g.locked)?'Three locked':'Normal';
}
