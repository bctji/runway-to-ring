// Pad 2 exercise. The instrument block is the only hull measurement
// visible to the controls. It never contains the chosen exercise. MIT.
const names=('version tick enabled eligible alert op actor elapsedMs targetMs seals calKits '+
  'tileReport tileTick tileActor sensorReport sensorTick sealTick calTick startedTick lastOp lastTick spentMs').split(' ');
const missing=Object.freeze({...Object.fromEntries(names.map(k=>[k,0])),eligible:-1,alert:-1});
export function readHull25(core){
  const m=core?.m;
  if(m?._oc_hull25_count?.()!==names.length)return {...missing};
  const p=m._oc_hull25_read?.()/8,a=m.HEAPF64;
  if(!(p>0&&Number.isInteger(p)&&a&&p+names.length<=a.length&&a[p]===1))return {...missing};
  const h={};
  for(let i=0;i<names.length;i++){
    const v=a[p+i];
    if(!Number.isFinite(v))return {...missing};
    h[names[i]]=v;
  }
  return h;
}

export const work25=['','scan','probe','seal','calibrate'];
export const motion25=['kit','walk','drone','home','aim','lamp','guide','stop','board','cancel'];
const cases=['start-0','start-1','start-2','start-3','start-blind'];
export const buttons25=[...cases,...motion25,...work25.slice(1),'exit','resume','camera'];
export const hose25=ctx=>!!(ctx.core.depot17?.open||ctx.port17?.d?.open);
export const occupied25=c=>!!(c.cinema?.playing||c.replay?.playing||c.autoland?.film?.on||
  c.xr?.escape?.active||c.walk?.v?.arrival?.clock?.playing||c.port17?.freight?.remote||
  c.moon19?.m?.owns||c.cityGuard?.hit);

// At a fresh stand the optional equipment may not exist yet. Use the
// real touchdown gate before commissioning it. Only the core can decide
// whether a commissioned ship may accept the installation.
export function preflight25(ctx,h){
  const c=ctx.core;
  if(h.enabled)return -2;
  if(h.version!==1||typeof c.m._oc_hull25_begin!=='function'||typeof c.m._oc_hull25_work!=='function'||
      !c.surface17||!c.depot17)return -1;
  if(occupied25(ctx)||c.s.crashed)return -3;
  if(hose25(ctx))return -9;
  if(!c.deck?.onDeck||c.deck.pad!==1||c.ringAir?.open===0)return -4;
  if(!c.s.gear)return -5;
  if(c.s.throttle!==0||c.s.auto===6)return -8;
  if(c.ground17&&c.ground17.reason!==0)return [0,-1,-4,-3,-6,-7,-8,-5][c.ground17.reason]??-3;
  if(c.systems&&h.eligible!==1)return h.eligible<0?h.eligible:-1;
  return 0;
}

export function workGate25(op,h,t,since){
  if(h.eligible!==1)return h.eligible<0?h.eligible:-1;
  if(!t.actor||t.actor===1&&op!==1||t.actor===2&&!t.kit)return -12;
  if(t.mode==='reserve')return -1;
  if(t.mode!=='hold'||t.speed!==0)return -6;
  if(t.range<.35||t.range>(op===1?3.2:1.65))return -13;
  if(!t.lamp||!t.sight||t.aim<.9||t.facing<.5||t.light<.55)return -14;
  if(!t.canScan||op>1&&!t.canTool)return -1;
  if(op===3||op===4){
    const seal=op===3;
    if(!(seal?h.seals:h.calKits))return -16;
    const stamp=seal?h.tileTick:h.sensorTick;
    if((seal?h.tileReport:h.sensorReport)!==2||stamp<since||stamp>h.tick||h.tick-stamp>15000)return -15;
    if(t.kitJ<=(seal?167:41)*.02)return -1;
  }
  return 0;
}

// A zero result means locally available. The live click and each actual
// interval are checked again. Menu and camera actions belong to the host.
export function denial25(ctx,h,t,session,live,id){
  if(cases.includes(id))return preflight25(ctx,h);
  if(id==='exit')return t.actor?-12:0;
  if(!live||occupied25(ctx))return -3;
  if(id==='camera')return t.actor===1?0:-12;
  if(id==='resume')return 0;
  if(id==='cancel'||id==='stop')return (t.actor||session.pending||h.op)&&t.mode!=='reserve'?0:-12;
  if(h.eligible!==1)return h.eligible<0?h.eligible:-1;
  if(id==='home')return t.actor?0:-12;
  if(id==='board')return t.atLadder?0:-13;
  if(hose25(ctx))return -9;
  if(t.mode==='reserve')return -1;
  if(id==='kit')return !t.actor?0:-12;
  if(id==='drone')return t.actor?-12:t.canLaunch?0:-1;
  if(id==='walk')return t.actor===1?-12:0;
  if(id==='guide'||id==='aim')return t.actor?0:-12;
  if(id==='lamp')return t.actor===1||t.actor===2&&t.kit&&t.kitJ>0?0:-12;
  const op=work25.indexOf(id);
  if(op<1)return -10;
  if(session.pending||h.op)return -11;
  return workGate25(op,h,t,session.since);
}
