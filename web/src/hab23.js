// Homestead One • a single, site-local pressure shell. SI except Wh, °C and kPa.
// No wall clock, graphics, network, aircraft or suit references. MIT.
import {freight23,freightRefusal,commandFreight,freightTime,stepFreight,validFreight} from './hab23-freight.js';

export const limits23=Object.freeze({
  batteryWh:1200,reserveWh:24,startWh:840,solarW:850,commission:8,expand:10,cycle:6,
  cabinM3:16,lockM3:3,annexM3:15,recovery:.95,shiftSeconds:86400,
});
export const actions23=Object.freeze([
  'commission','enter','exit','escape','pump','heat','isolate','repair','shade',
  'trip','leak','dispatch','fail','unload','claim','expand',
]);

const L=limits23, R=8.31446, EPS=1e-9, CAPACITY=120000, BREATH=.000010, YIELD=.84*44/32;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const tank=()=>({o2:0,n2:0});
const species=['o2','n2'];
// Separate O2 and inert cylinders. Feed to reference density so a cold shell
// cannot keep drawing gas and subsequently overpressure just by warming up.
const fillAt=v=>({o2:21*32*v/(R*293.15),n2:49*28*v/(R*293.15)});
const main=fillAt(L.cabinM3), lock=fillAt(L.lockM3), annex=fillAt(L.annexM3);
const volume=h=>L.cabinM3+(h.expanded?L.annexM3:0);
const full=fillAt(L.cabinM3+L.annexM3);
const target=h=>h.expanded?full:main;
const ready=(g,d)=>species.every(k=>g[k]+EPS>=d[k]);
const mass=g=>g.o2+g.n2;
const idle=h=>h.cycle==='idle' && h.work==='idle';
const door=t=>clamp(Math.min(t,2-t)/.75,0,1);
const innerDoor=h=>door(h.cycle==='in'?h.cycleTime-4:h.cycleTime);
const matched=h=>Math.abs(h.pressureKPa-h.lockKPa)<.5;
const regulated=h=>Math.abs(h.pressureKPa-70*(h.tempC+273.15)/293.15)<.25;
const moving=h=>h.powered && h.pump && h.safe &&
  (h.cycle==='in' ? !h.isolated && regulated(h) && (h.cycleTime<4 || matched(h)) :
   h.cycle==='out' && (h.cycleTime>=2 || matched(h)));
const working=h=>h.work!=='idle' && !h.obstructed && h.powered && h.pump && !h.isolated && !h.leak &&
  (h.work!=='expand' || (h.safe && regulated(h)));

// All power indications describe the loads which the next interval will carry.
// Cosine incidence follows the explicitly simulated lunar day from deployment.
function instruments(h) {
  const v=volume(h), rt=R*(h.tempC+273.15), a=h.air, c=h.chamber;
  h.oxygenKPa=a.o2*rt/(32*v);
  h.co2KPa=a.co2*rt/(44*v);
  h.pressureKPa=h.oxygenKPa+h.co2KPa+a.n2*rt/(28*v);
  h.lockKPa=(c.o2/32+c.n2/28+c.co2/44)*rt/L.lockM3;
  h.tankKg=mass(h.tank);
  const angle=(h.site==='far' ? .84 : .48)+2*Math.PI*h.elapsed/(29.53*86400);
  h.sun=Math.max(0,Math.cos(angle));
  h.solarW=h.solar && !h.shaded ? L.solarW*h.sun : 0;
  h.powered=!h.tripped && !h.brown;
  h.safe=h.commissioned && h.powered && !h.leak &&
    h.pressureKPa>=58 && h.pressureKPa<=85 && h.oxygenKPa>=17.5 && h.oxygenKPa<=24 &&
    h.co2KPa<.65 && h.tempC>=7 && h.tempC<=33;
  const run=moving(h), t=h.cycleTime, incoming=h.cycle==='in';
  // A stopped screw drive holds position. Do not close a hatch around a pilot.
  h.inner=innerDoor(h);
  h.outer=door(incoming?t:t-4);
  const online=h.commissioned || h.work==='commission';
  h.heaterW=online && h.powered && h.heat ? clamp((21-h.tempC)*180,0,h.expanded?870:580) : 0;
  const regulate=h.commissioned && h.pump && !h.isolated && (h.leak || !ready(a,target(h)));
  const equipment=working(h) ? 490 : regulate && h.tankKg>0 ? 135 : 0;
  h.loadW=h.powered ? 6+(h.beacon?10:0)+(h.science?22:0)+h.heaterW+
    (online ? 30+(h.expanded?35:0)+(h.pump?65:0) : 0)+
    equipment+(run?395:0)+
    (h.cargo.stage==='unloading'?280:0) : 0;
  return h;
}

export function create23({site='near',solar=true,beacon=true,science=true}={}) {
  if (!['near','far'].includes(site) || ![solar,beacon,science].every(x=>typeof x==='boolean'))
    throw new RangeError('survey site or kits');
  return instruments({
    version:23,site,solar,beacon,science,elapsed:0,note:'ready',
    where:'outside',cycle:'idle',cycleTime:0,work:'idle',workTime:0,obstructed:false,
    commissioned:false,expanded:false,pump:true,heat:true,isolated:false,
    shaded:false,tripped:false,leak:false,brown:false,batteryWh:L.startWh,tempC:20,
    kits:1,modules:0,tank:{o2:8,n2:14},air:{...tank(),co2:0},chamber:{...tank(),co2:0},annex:tank(),
    ledger:{
      generatedWh:0,servedWh:0,spilledWh:0,heatInJ:0,heatOutJ:0,
      breathSeconds:0,usedO2Kg:0,scrubbedKg:0,ventO2Kg:0,ventN2Kg:0,ventCO2Kg:0,
      recoveredKg:0,repairs:0,
    },
    ...freight23(),
  });
}
function refusal(h,id,options) {
  const pump=!h.powered?'power':!h.pump?'noPump':h.leak?'seal':'';
  const fill=pump || (h.isolated?'valve':'');
  switch(id) {
    case 'commission':
      if (h.commissioned) return 'used';
      if (!idle(h)) return 'busy';
      return fill || (!ready(h.tank,main)?'gas':'');
    case 'enter':
      if (!idle(h)) return 'busy';
      if (h.where!=='outside') return 'location';
      if (fill) return fill;
      if (!h.safe || !regulated(h)) return 'air';
      return ready(h.tank,lock)?'':'gas';
    case 'exit':
      if (!idle(h)) return 'busy';
      if (h.where!=='inside') return 'location';
      return pump || (!h.safe || !matched(h)?'air':'');
    case 'escape': return h.where==='outside'?'location':'';
    case 'expand':
      if (h.expanded) return 'used';
      if (!idle(h)) return 'busy';
      if (h.where!=='inside') return 'location';
      if (options.clear===false) return 'blocked';
      if (!h.modules) return 'noModule';
      return fill || (!h.safe || !regulated(h)?'air':!ready(h.tank,annex)?'gas':'');
    case 'pump': case 'heat': case 'isolate': case 'shade': case 'trip': return '';
    case 'leak': return h.leak?'used':'';
    case 'repair': return !h.leak?'unavailable':!h.kits?'noKit':'';
    default: return freightRefusal(h,id,options);
  }
}
export const can23=(h,id,options={})=>!refusal(h,id,options);
function evacuate(h,fraction,recover) {
  const waste=h.chamber.co2*fraction;
  h.chamber.co2-=waste; h.ledger.ventCO2Kg+=waste;
  for (const k of species) {
    const removed=h.chamber[k]*fraction, reclaimed=recover ? L.recovery*removed : 0;
    h.chamber[k]-=removed;
    h.tank[k]+=reclaimed;
    h.ledger.recoveredKg+=reclaimed;
    h.ledger[k==='o2'?'ventO2Kg':'ventN2Kg']+=removed-reclaimed;
  }
}
// Treat equalization across an open doorway as fast compared with cabin loads.
// A stopped-open inner hatch exposes both gas volumes to a leaking seal.
function equalize(h) {
  const fraction=L.lockM3/(volume(h)+L.lockM3);
  for (const k of ['o2','n2','co2']) {
    const total=h.air[k]+h.chamber[k];
    h.chamber[k]=total*fraction;
    h.air[k]=total-h.chamber[k];
  }
}
function finishCycle(h,where) {
  h.where=where; h.cycle='idle'; h.cycleTime=0;
}
export function act23(h,id,options={}) {
  const why=refusal(h,id,options);
  if (why) { h.note=why; return false; }
  switch(id) {
    case 'expand': case 'commission':
      if (id==='expand') h.modules--;
      h.work=id; h.workTime=0;
      break;
    case 'enter': case 'exit':
      h.where='lock'; h.cycle=id==='enter'?'in':'out'; h.cycleTime=0;
      break;
    case 'escape':
      evacuate(h,1,false);
      finishCycle(h,'outside');
      break;
    case 'pump': case 'heat': h[id]=!h[id]; break;
    case 'shade': h.shaded=!h.shaded; break;
    case 'trip': h.tripped=!h.tripped; break;
    case 'isolate': h.isolated=!h.isolated; break;
    case 'leak': h.leak=true; break;
    case 'repair': h.kits--; h.ledger.repairs++; h.leak=false; break;
    default: commandFreight(h,id);
  }
  h.note=id; instruments(h);
  return true;
}

function feed(h,space,target,portion) {
  for (const k of species) {
    const d=Math.min(h.tank[k],Math.max(0,portion*target[k]-space[k]));
    h.tank[k]-=d; space[k]+=d;
  }
}
function stepWork(h,dt) {
  const expand=h.work==='expand', duration=L[h.work];
  const room=expand?h.annex:h.air, goal=expand?annex:main;
  h.workTime=Math.min(duration,h.workTime+dt);
  if (duration-h.workTime<EPS) h.workTime=duration;
  feed(h,room,goal,h.workTime/duration);
  if (!ready(room,goal)) {
    h.workTime=Math.min(h.workTime,duration*room.o2/goal.o2,duration*room.n2/goal.n2);
    return;
  }
  if (h.workTime<duration) return;
  if (expand) {
    for (const k of species) { h.air[k]+=room[k]; room[k]=0; }
    h.expanded=true; h.note='expanded';
  } else {
    h.commissioned=true; h.note='commissioned';
  }
  h.work='idle'; h.workTime=0;
}
function stepLock(h,dt) {
  const t=h.cycleTime, incoming=h.cycle==='in';
  let end=t+dt;
  if (Math.abs(end-Math.round(end))<EPS) end=Math.round(end);
  if (t>=2 && t<4) {
    if (incoming) {
      feed(h,h.chamber,lock,(end-2)/2);
      if (end>=4 && !ready(h.chamber,lock)) end=t;
    } else evacuate(h,Math.min(1,(end-t)/(4-t)),true);
  }
  if (end>=6) {
    h.note=incoming?'inside':'outside';
    finishCycle(h,h.note);
  } else h.cycleTime=end;
}

function stepAir(h,dt) {
  const a=h.air, l=h.ledger;
  if (h.where==='inside' && h.safe) {
    const used=BREATH*dt;
    a.o2-=used; a.co2+=used*YIELD;
    l.breathSeconds+=dt; l.usedO2Kg+=used;
  }
  if (h.leak) {
    const f=-Math.expm1(-dt*.02);
    l.ventO2Kg+=a.o2*f; l.ventN2Kg+=a.n2*f; l.ventCO2Kg+=a.co2*f;
    a.o2-=a.o2*f; a.n2-=a.n2*f; a.co2-=a.co2*f;
    // Lost gas also undoes part of the initial fill. Repair cannot restore it.
    if (h.work==='commission') h.workTime*=1-f;
  }
  if (!h.commissioned || !h.powered || !h.pump) return;
  const scrub=a.co2*(-Math.expm1(-dt/120));
  a.co2-=scrub; l.scrubbedKg+=scrub;
  if (h.isolated) return;
  const goal=target(h);
  for (const k of species) {
    // A seal failure cannot drain the charge already allocated to a cycle.
    const reserved=h.cycle==='in' && h.cycleTime<4 ? lock[k]-h.chamber[k] :
      h.work==='expand' ? annex[k]-h.annex[k] : 0;
    const available=Math.max(0,h.tank[k]-Math.max(0,reserved));
    const d=Math.min(Math.max(0,goal[k]-a[k]),available,dt*(h.leak ? .01 : .28));
    h.tank[k]-=d; a[k]+=d;
  }
}

// Discharge stops above the protected return reserve. Restore service only
// after a little charge has accumulated, so a weak dawn cannot chatter the bus.
function batteryTime(h) {
  const net=h.solarW-h.loadW;
  if (h.brown && net>0) return (L.reserveWh+12-h.batteryWh)*3600/net;
  if (!h.brown && net<0) return (h.batteryWh-L.reserveWh)*3600/(-net);
  return Infinity;
}
function stepEnergy(h,dt) {
  const l=h.ledger, supplied=h.solarW*dt/3600, used=h.loadW*dt/3600;
  const charge=h.batteryWh+supplied-used;
  l.generatedWh+=supplied; l.servedWh+=used; l.spilledWh+=Math.max(0,charge-L.batteryWh);
  h.batteryWh=clamp(charge,L.reserveWh,L.batteryWh);
  if (h.batteryWh<=L.reserveWh+EPS) h.brown=true;
  if (h.batteryWh>=L.reserveWh+12-EPS) h.brown=false;

  // Single thermal mass, effective radiative sink and an electric thermostat.
  const sink=-47+(h.shaded?0:15*h.sun);
  const loss=(h.expanded?7:5)*(h.tempC-sink);
  const heat=h.heaterW+.45*(h.loadW-h.heaterW)+(h.where==='inside'?90:0);
  l.heatInJ+=(heat+Math.max(0,-loss))*dt;
  l.heatOutJ+=Math.max(0,loss)*dt;
  h.tempC=20+(l.heatInJ-l.heatOutJ)/CAPACITY;
}
export function step23(h,dt,input={}) {
  if (!Number.isFinite(dt) || dt<=0 || dt>L.shiftSeconds) return h;
  // A new obstruction latches the actuator off until a positive site check.
  const blocked=input.expansionClear===false;
  if (h.work==='expand' && typeof input.expansionClear==='boolean' && h.obstructed!==blocked) {
    h.obstructed=blocked;
    h.note=h.obstructed?'blocked':'expand';
    instruments(h);
  }
  // Split at contact, powered work and hatch boundaries. A shift does not
  // bypass the same interlocks that a sequence of ordinary frames would hit.
  for (let left=dt;left>0;) {
    const run=moving(h), work=working(h);
    const lockTime=run ? (Math.floor(h.cycleTime/2)+1)*2-h.cycleTime : Infinity;
    const workTime=work && h.workTime<L[h.work] ? L[h.work]-h.workTime : Infinity;
    const d=Math.min(left,1,lockTime,workTime,freightTime(h),batteryTime(h));
    if (!(d>0)) throw new RangeError('invalid plant interval');
    stepEnergy(h,d);
    stepAir(h,d);
    stepFreight(h,d,input);
    if (work) stepWork(h,d);
    if (run) stepLock(h,d);
    if (h.inner || innerDoor(h)) equalize(h);
    h.elapsed+=d;
    instruments(h);
    left-=d;
    if (left<EPS) break;
  }
  return h;
}

function copy(h) {
  return {
    ...h,ledger:{...h.ledger},tank:{...h.tank},air:{...h.air},chamber:{...h.chamber},annex:{...h.annex},
    stock:{...h.stock,records:h.stock.records.map(x=>({...x}))},
    cargo:{...h.cargo,trace:h.cargo.trace.map(p=>[...p])},
  };
}
export const snapshot23=copy, read23=copy;

// Validate the saves at the model boundary, including derived instruments.
// A malformed import must never create a consumable or finish interrupted work.
const schema=create23(), notes=new Set([...actions23,
  'ready','commissioned','inside','outside','expanded','flight','landed','delivered',
  'lost','busy','used','location','power','noPump','valve','seal','air','gas','noKit',
  'noModule','noStock','blocked','unavailable',
]);
function shaped(s,shape) {
  if (Array.isArray(shape)) return Array.isArray(s); // bounded mission arrays checked in validFreight
  if (typeof shape!=='object' || shape===null) {
    if (shape===null) return s===null || Number.isFinite(s); // engine cut
    return typeof shape==='number' ? Number.isFinite(s) : typeof s===typeof shape;
  }
  return !!s && typeof s==='object' && !Array.isArray(s) &&
    Object.keys(s).length===Object.keys(shape).length &&
    Object.keys(shape).every(k=>Object.hasOwn(s,k) && shaped(s[k],shape[k]));
}
const near=(a,b)=>Math.abs(a-b)<1e-7+Math.abs(b)*1e-10;
const held=(x,max)=>x>=0 && x<=max+EPS;
function accounts(h) {
  const {ledger:l,chamber:c,air:a,tank:t,annex:r,stock:s}=h;
  if (![a,t,c,r,l].every(o=>Object.values(o).every(x=>x>=0)) ||
      !Number.isInteger(l.repairs) || h.kits!==1+2*s.claimed-l.repairs || h.kits<0 ||
      h.modules!==s.claimed-Number(h.expanded || h.work==='expand') || h.modules<0 ||
      !near(t.o2+a.o2+c.o2+r.o2+l.usedO2Kg+l.ventO2Kg,8+s.claimed*10) ||
      !near(t.n2+a.n2+c.n2+r.n2+l.ventN2Kg,14+s.claimed*18) ||
      !near(a.co2+c.co2+l.scrubbedKg+l.ventCO2Kg,l.usedO2Kg*YIELD) ||
      !held(l.breathSeconds,h.elapsed) || !near(l.breathSeconds*BREATH,l.usedO2Kg) ||
      l.recoveredKg>(l.ventO2Kg+l.ventN2Kg)*L.recovery/(1-L.recovery)+EPS ||
      l.heatInJ>h.elapsed*3000+EPS || l.heatOutJ>h.elapsed*1000+EPS ||
      l.generatedWh>h.elapsed*L.solarW/3600+EPS || l.servedWh>h.elapsed*2600/3600+EPS ||
      !near(h.batteryWh+l.servedWh+l.spilledWh,L.startWh+l.generatedWh) ||
      h.batteryWh<L.reserveWh || h.batteryWh>L.batteryWh ||
      (h.brown ? h.batteryWh>=L.reserveWh+12 : h.batteryWh<=L.reserveWh) ||
      !near(h.tempC,20+(l.heatInJ-l.heatOutJ)/CAPACITY) || h.tempC< -50 || h.tempC>80) return false;
  return species.every(k=>held(a[k],target(h)[k]) && held(r[k],annex[k]) && held(c[k],lock[k]));
}
function operational(h) {
  if (!['inside','outside','lock'].includes(h.where) ||
      !['idle','in','out'].includes(h.cycle) || !['idle','commission','expand'].includes(h.work) ||
      (h.where==='lock')!==(h.cycle!=='idle') || (h.cycle!=='idle' && h.work!=='idle') ||
      (h.cycle==='idle' ? h.cycleTime!==0 : h.cycleTime<0 || h.cycleTime>=6) ||
      (h.work==='idle' ? h.workTime!==0 : !held(h.workTime,L[h.work])) ||
      h.elapsed+1e-6<h.workTime+h.cycleTime+(h.commissioned?L.commission:0)+
        (h.where==='inside' || h.cycle==='out' || h.expanded || h.work==='expand'?L.cycle:0)+
        (h.expanded?L.expand:0) ||
      (h.work==='commission' && h.commissioned) || (h.work==='expand' && h.expanded) ||
      (h.work!=='expand' && (mass(h.annex)!==0 || h.obstructed)) ||
      (!h.commissioned && (h.where!=='outside' || h.expanded || h.work==='expand' ||
        h.ledger.breathSeconds || (h.work==='idle' && mass(h.air)!==0)))) return false;
  const p=clamp((h.cycleTime-2)*.5,0,1);
  if ((h.where==='outside' || (h.cycle==='out' && h.cycleTime>=4)) &&
      mass(h.chamber)+h.chamber.co2>EPS) return false;
  if (h.cycle==='in' && h.cycleTime<=4 &&
      (!species.every(k=>near(h.chamber[k],lock[k]*p)) || h.chamber.co2!==0)) return false;
  if (h.cycle==='out' && h.cycleTime>=2 &&
      !species.every(k=>held(h.chamber[k],lock[k]*(1-p)))) return false;
  if ((h.where==='inside' && mass(h.chamber)<.7*mass(lock)) ||
      (h.inner>0 && !near(h.lockKPa,h.pressureKPa)) || (h.outer>0 && h.lockKPa>EPS)) return false;
  const rebuilt=instruments(copy(h));
  return Object.keys(rebuilt).every(k=>typeof h[k]==='object' ||
    h[k]===rebuilt[k] || (typeof h[k]==='number' && near(h[k],rebuilt[k])));
}
export function restore23(json) {
  try {
    if (typeof json==='string' && json.length>20000) return null;
    const h=typeof json==='string'?JSON.parse(json):json;
    if (!shaped(h,schema) || h.version!==23 || !['near','far'].includes(h.site) ||
        !held(h.elapsed,1e10) || !notes.has(h.note) ||
        !validFreight(h) || !accounts(h) || !operational(h)) return null;
    return copy(h);
  } catch { return null; }
}
