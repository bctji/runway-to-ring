// Three prepaid, one-way survey allocations at this site. No flight or Ring writes.
// The transfer is condensed. Only the final descent is integrated in the local frame. MIT.
const COUNT=3, FUEL=420, TERMINAL=60, MASS=300+120;
const QUEUE=4, FLIGHT=24, UNLOAD=4, G=1.62, AX=10/FLIGHT, AY=.475;
const ACCEL=Math.hypot(AX,G+AY), EXHAUST=3100;
const EPS=1e-9;
const idle=c=>['ready','claimed','lost'].includes(c.stage);
const cargo=(id=0)=>({
  id,stage:id?'queued':'ready',time:0,failed:false,cut:null,blocked:false,
  x:0,y:0,vx:0,vy:0,fuelKg:id?FUEL:0,trace:[],
});
export const freight23=()=>({
  cargo:cargo(),
  stock:{boosters:COUNT,pallets:COUNT,fuelKg:FUEL*COUNT,burnedKg:0,strandedKg:0,claimed:0,lost:0,records:[]},
});

export function freightRefusal(h,id,options) {
  const c=h.cargo;
  switch(id) {
    case 'dispatch':
      if (!idle(c)) return 'busy';
      if (!h.stock.boosters || !h.stock.pallets || h.stock.fuelKg<FUEL) return 'noStock';
      if (!h.beacon) return 'unavailable';
      if (options.clear===false) return 'blocked';
      return h.powered ? '' : 'power';
    case 'fail': return !c.failed && ['queued','flight'].includes(c.stage) ? '' : 'unavailable';
    case 'unload': return c.stage!=='landed' ? 'unavailable' : h.powered ? '' : 'power';
    case 'claim': return c.stage==='delivered' ? '' : c.stage==='claimed' ? 'used' : 'unavailable';
    default: return 'unavailable';
  }
}
function receipt(h,stage) {
  const {cargo:c,stock:s}=h;
  c.stage=stage;
  s[stage]++;
  s.records.push({id:c.id,stage,cut:c.cut,blocked:c.blocked});
}
export function commandFreight(h,id) {
  const {cargo:c,stock:s}=h;
  switch(id) {
    case 'dispatch':
      s.boosters--; s.pallets--; s.fuelKg-=FUEL;
      s.strandedKg+=c.fuelKg; // residuals in the previous lander stay there
      h.cargo=cargo(c.id+1);
      break;
    case 'fail': c.failed=true; c.cut=c.stage==='flight'?c.time:0; break;
    case 'unload': c.stage='unloading'; break;
    case 'claim':
      receipt(h,'claimed');
      // One 120 kg pallet. Two 2 kg cartridges, 88 kg folded room, 28 kg gas.
      h.kits+=2; h.modules++;
      h.tank.o2+=10; h.tank.n2+=18;
      break;
  }
}

// Closed-form constant acceleration to a 0.30 m/s sink at x=y=0.
// Engine cutoff preserves both velocity components and the remaining mass.
function position(t,cut) {
  const burn=Math.min(t,cut??t), coast=t-burn;
  const vx=-10+AX*burn, vy=-11.7+AY*burn;
  return {
    x:120+(-10+.5*AX*burn)*burn+vx*coast,
    y:Math.max(0,144+(-11.7+.5*AY*burn)*burn+vy*coast-.5*G*coast*coast),
    vx,vy:vy-G*coast,
    fuelKg:(MASS+TERMINAL)*Math.exp(-ACCEL*burn/EXHAUST)-MASS,
  };
}
function touch(cut) {
  if (cut===null) return FLIGHT;
  const {y,vy}=position(cut,cut);
  return Math.min(FLIGHT,cut+2*y/(Math.sqrt(vy*vy+2*G*y)-vy));
}
function misses(c) {
  return c.blocked || Math.abs(c.x)>1 || Math.abs(c.vx)>.5 || c.vy< -1;
}
function sample(t,cut) {
  const p=position(t,cut);
  return [t,p.x,p.y];
}
export function freightTime(h) {
  const c=h.cargo;
  if (c.stage==='queued') return QUEUE-c.time;
  if (c.stage==='flight') return touch(c.cut)-c.time;
  if (c.stage==='unloading' && h.powered) return UNLOAD-c.time;
  return Infinity;
}
// dt is clipped to the next stage boundary by the plant clock.
export function stepFreight(h,dt,input) {
  const {cargo:c,stock:s}=h;
  const previous=c.fuelKg;
  if (c.stage==='queued') {
    c.time+=dt;
    c.fuelKg=FUEL-(FUEL-TERMINAL)*(c.time/QUEUE);
    if (c.time+EPS>=QUEUE) {
      h.note=c.stage='flight'; c.time=0;
      Object.assign(c,position(0,c.cut));
      c.trace.push(sample(0,c.cut));
    }
  } else if (c.stage==='flight') {
    const end=touch(c.cut), landed=c.time+dt+EPS>=end;
    c.time=landed ? end : c.time+dt;
    Object.assign(c,position(c.time,c.cut));
    while (c.trace.length<=c.time) c.trace.push(sample(c.trace.length,c.cut));
    if (landed) {
      if (c.trace.at(-1)[0]!==end) c.trace.push(sample(end,c.cut));
      c.time=0; c.y=0; c.blocked=input.landingClear===false;
      if (misses(c)) receipt(h,'lost');
      else c.stage='landed';
      h.note=c.stage;
    }
  } else if (c.stage==='unloading' && h.powered) {
    c.time+=dt;
    if (c.time+EPS>=UNLOAD) { h.note=c.stage='delivered'; c.time=0; }
  }
  s.burnedKg+=previous-c.fuelKg;
}

const same=(a,b)=>Number.isFinite(a) && Math.abs(a-b)<1e-7;
const exact=(x,y)=>x && typeof x==='object' && !Array.isArray(x) &&
  Object.keys(x).length===Object.keys(y).length && Object.keys(y).every(k=>Object.hasOwn(x,k));
const cutOK=t=>t===null || (Number.isFinite(t) && t>=0 && t<FLIGHT);
export function validFreight(h) {
  const {cargo:c,stock:s}=h;
  if (!exact(c,cargo()) || !exact(s,freight23().stock) ||
      !Number.isInteger(c.id) || c.id<0 || c.id>COUNT ||
      !['ready','queued','flight','landed','unloading','delivered','claimed','lost'].includes(c.stage) ||
      (c.stage==='ready')!==(c.id===0) || !cutOK(c.cut) || c.failed!==(c.cut!==null) ||
      typeof c.blocked!=='boolean' || (c.blocked && c.stage!=='lost') ||
      !Number.isFinite(c.time) || c.time<0 || s.burnedKg<0 || s.strandedKg<0 ||
      !Array.isArray(c.trace) || c.trace.length>FLIGHT+1 ||
      !Array.isArray(s.records) || s.records.length!==(idle(c)?c.id:c.id-1)) return false;
  const remaining=freightTime({cargo:c,powered:true});
  if (Number.isFinite(remaining) ? remaining<=0 : c.time!==0) return false;
  let claimed=0, stranded=0, elapsed=0;
  for (const [index,r] of s.records.entries()) {
    if (!exact(r,{id:0,stage:'',cut:null,blocked:false}) || r.id!==index+1 ||
        !cutOK(r.cut) || typeof r.blocked!=='boolean') return false;
    const p=position(touch(r.cut),r.cut);
    if (r.stage!==(misses({...p,blocked:r.blocked})?'lost':'claimed')) return false;
    if (r.id===c.id && (r.stage!==c.stage || r.cut!==c.cut || r.blocked!==c.blocked)) return false;
    if (r.stage==='claimed') claimed++;
    elapsed+=QUEUE+touch(r.cut)+(r.stage==='claimed'?UNLOAD:0);
    if (r.id<c.id) stranded+=p.fuelKg;
  }
  if (!idle(c)) {
    elapsed+=c.time;
    if (c.stage!=='queued') elapsed+=QUEUE;
    if (c.stage!=='queued' && c.stage!=='flight') elapsed+=touch(c.cut);
    if (c.stage==='delivered') elapsed+=UNLOAD;
  }
  if (elapsed>h.elapsed+1e-6) return false;
  if (s.claimed!==claimed || s.lost!==s.records.length-claimed ||
      s.boosters!==COUNT-c.id || s.pallets!==s.boosters || s.fuelKg!==s.boosters*FUEL ||
      !same(s.strandedKg,stranded) || !same(s.burnedKg,c.id*FUEL-stranded-c.fuelKg)) return false;
  if (c.stage==='ready' || c.stage==='queued') {
    return !c.trace.length && !c.blocked && (c.cut===null || (c.id>0 && c.cut===0)) &&
      c.x===0 && c.y===0 && c.vx===0 && c.vy===0 &&
      same(c.fuelKg,c.id?FUEL-(FUEL-TERMINAL)*(c.time/QUEUE):0);
  }
  const flying=c.stage==='flight', t=flying?c.time:touch(c.cut), p=position(t,c.cut);
  if (c.cut!==null && c.cut>t || (!flying && misses({...p,blocked:c.blocked})!==(c.stage==='lost')) ||
      !Object.keys(p).every(k=>same(c[k],p[k]))) return false;
  const samples=(flying?Math.floor(t):Math.ceil(t))+1;
  if (c.trace.length!==samples || Object.keys(c.trace).length!==samples) return false;
  return c.trace.every((row,i)=>Array.isArray(row) && row.length===3 &&
    sample(Math.min(t,i),c.cut).every((n,k)=>same(row[k],n)));
}

// Presentation and terrain queries use the same descent constants as flight.
export function thrust23(c) {
  if (c.stage!=='flight' || c.failed || !(c.fuelKg>0)) return {x:0,y:0};
  const mass=MASS+c.fuelKg;
  return {x:mass*AX,y:mass*(G+AY)};
}
export function contact23({cut}) {
  const t=touch(cut);
  return {...position(t,cut),y:0};
}
