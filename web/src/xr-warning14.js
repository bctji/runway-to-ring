// E-01 advisory. The query starts at the current flight tick. It never asks
// either collision guard for control, advances a clock or moves a real seat.
import {DT} from './core.js';
import {cellClip13} from './xr-escape13.js';

const HEADER=6, WIDTH=16, STEPS=150, SECONDS=STEPS*DT;
const names=['','RING HULL','ROOF','RIM WALL','SPOKE','HUB','PORT','DECK','BULKHEAD','RADIATOR','MAST','YOKE'];
const causes=['','SURFACE IMPACT','STRUCTURE HIT','OBSTACLE HIT','RESERVE LOST','THERMAL LOSS','EXCESS LOAD','AIRFRAME HIT'];
const areas=['Earth','Ring','Space'];
const finite=Number.isFinite;
const tickOf=ctx=>finite(ctx?.core?.s?.t)?Math.round(ctx.core.s.t/DT):null;
const unknown=(tick,detail)=>({level:'unknown',label:'PATH UNKNOWN',detail,seconds:null,tick});
const canSweep=w=>typeof w?.cellSweep==='function'||typeof w?.sweep==='function';

function point(u,i){
  const region=u[i+2],p=[u[i+4],u[i+5],u[i+6]];
  return {phase:u[i],cause:u[i+1],region,clear:!!u[i+3],local:region===1?p:null,eye:region===0?p:null,
    height:u[i+7],speed:u[i+8],vertical:u[i+9],density:u[i+10],canopy:u[i+11],
    load:u[i+12],heat:u[i+13],impact:u[i+14],part:u[i+15]};
}

// Reuse the live sweep, including the DFW near-field test and plot loader.
// A missing obstacle provider must never look like an empty city.
function obstacleContext(ctx){
  const city=ctx.cityGuard,dfw=city?.dfw;
  const requireWorld=w=>{
    if(!canSweep(w))throw Error('Obstacle index unavailable');
    return w;
  };
  return {cityGuard:{
    get world(){return requireWorld(city?.world);},
    dfw:{
      near:(s,n)=>dfw.near(s,n),
      ready:()=>requireWorld(dfw.ready()),
      get tracts(){return dfw.tracts;}
    }
  }};
}

function readPath(ctx,tick){
  const m=ctx.core.m,addr=m?._oc_escape_path14?.();
  if(!addr)return unknown(tick,'Preview unavailable');
  const u=m.HEAPF64,k=addr/8,n=u[k+2];
  if(!Number.isSafeInteger(k)||k<=0||u[k]!==14||u[k+1]!==tick||u[k+3]!==WIDTH||
     u[k+4]!==DT||u[k+5]!==STEPS||!Number.isInteger(n)||n<2||n>STEPS+1||
     k+HEADER+n*WIDTH>u.length)return unknown(tick,'No current path');
  const clip=obstacleContext(ctx);
  let prev=null,peakLoad=0,lowest=Infinity,changedFrame=false;
  for(let j=0;j<n;j++){
    const off=k+HEADER+j*WIDTH;
    for(let i=0;i<WIDTH;i++)if(!finite(u[off+i]))return unknown(tick,'Invalid sample');
    const b=point(u,off);
    if(!Number.isInteger(b.region)||!areas[b.region]||!Number.isInteger(b.phase)||b.phase<1||b.phase>6||
       (j===0&&b.phase!==1)||(b.phase===6?!causes[b.cause]:b.cause!==0)||
       b.speed<0||b.density<0||b.canopy<0||b.canopy>1)return unknown(tick,'Invalid sample');
    const seconds=j*DT;
    peakLoad=Math.max(peakLoad,b.load);
    if(b.region!==2)lowest=Math.min(lowest,b.height-1.2);
    const result=(level,label,detail)=>({
      level,label,detail,seconds,tick,phase:b.phase,cause:b.cause,region:b.region,
      part:b.part,height:b.height,vertical:b.vertical,density:b.density,canopy:b.canopy,
      peakLoad,lowest:finite(lowest)?lowest:null,clear:b.clear
    });
    if(prev&&prev.region!==b.region)changedFrame=true;
    // Live E-01 also tests the final segment when the native step itself
    // ended in contact. An intervening tree or building takes precedence.
    const hit=prev&&cellClip13(clip,prev,b,seconds);
    if(hit){
      const kind=String(hit.object||'obstacle').toUpperCase();
      const title=/^[A-Z ]{1,11}$/.test(kind)?kind:'OBSTACLE';
      const detail=[hit.zone,hit.object,hit.id].filter(Boolean).join(' · ')||'Local obstacle';
      // Avoid reporting the uncorrected end-of-tick height as the point
      // of impact. Clip the segment in the same obstacle frame as E-01.
      const fraction=Math.max(0,Math.min(1,hit.fraction??0));
      if(!finite(fraction))return unknown(tick,'Invalid contact');
      const from=prev.local||prev.eye,to=b.local||b.eye;
      const contact=from.map((x,i)=>x+(to[i]-x)*fraction);
      return {level:'danger',label:title+' HIT',detail,seconds,tick,phase:6,cause:3,
        region:b.region,obstacle:hit.id??null,fraction,contact};
    }
    if(b.phase===6){
      let label=causes[b.cause],detail=areas[b.region]+' · '+label.toLowerCase();
      if(b.cause===1){
        label=b.region===1?'FLOOR IMPACT':'GROUND IMPACT';
        detail=b.impact.toFixed(1)+' m/s at contact';
      }else if(b.cause===2&&names[b.part]){
        label=names[b.part]+' HIT';
        detail='Ring · '+names[b.part].toLowerCase();
      }else if(b.cause===6)detail=b.load.toFixed(1)+' g load';
      return result('danger',label,detail);
    }
    if(b.phase===5)return result('caution','SURFACE CONTACT',b.impact.toFixed(1)+' m/s at contact');
    if(j===STEPS){
      if(changedFrame)return unknown(tick,'Crossing airspace boundary');
      if(!b.clear)return result('caution','HULL NEAR','Separation unresolved');
      if(b.region===2||b.density<=.015&&b.phase<3)
        return result('caution','NO CHUTE',b.density<1e-6?'No air for braking':'Too little air for drogue');
      if(b.density<=.055&&b.phase<4)return result('caution','THIN AIR','Too little air for main');
      if(b.heat>=.8)return result('caution','HIGH HEAT','Thermal margin falling');
      // Describe a closing trajectory at the end of the window. Never
      // extrapolate a certain collision or landing beyond the last sample.
      if(b.vertical < -11.5 && b.height-1.2 < -SECONDS*b.vertical)
        return result('caution','LOW DESCENT',Math.round(b.height)+' m · '+Math.round(-b.vertical)+' m/s down');
      if(lowest<1.5)return result('caution','LOW CLEARANCE',Math.max(0,lowest).toFixed(1)+' m above contact');
      return result('limited','NO HIT IN '+SECONDS+' s','Landing unknown');
    }
    prev=b;
  }
  return unknown(tick,'Incomplete path');
}

export function forecast14(ctx){
  const tick=tickOf(ctx);
  if(tick==null)return unknown(null,'No flight clock');
  // An absent provider, failed geometry query or older engine cannot veto a
  // deliberate release. The unknown state also replaces any previous advice.
  try{return readPath(ctx,tick);}
  catch{return unknown(tick,'Preview unavailable');}
}

const queries=new WeakMap();
export function resetWarning14(xr){queries.delete(xr);xr.warning14=null;}

// Called once from XR input, never by either eye. Multiple frames can
// observe one 20 ms flight sample. Neither gaze nor grip is a safety check.
export function updateWarning14(xr,now){
  const f=xr.touch?.frame,ctx=xr.ctx;
  if(!xr.active||xr.menu||xr.foot||xr.review?.active||xr.escape?.active||xr.liveView!=='cockpit'||
     ctx?.state?.whole===false||ctx?.state?.held||ctx?.core?.s?.crashed||ctx?.cityGuard?.hit||
     !(f?.nearLoop||xr.touch?.grab)||!finite(now)){
    resetWarning14(xr);
    return null;
  }
  const prior=queries.get(xr),tick=tickOf(ctx),held=!!xr.touch.grab;
  if(prior&&prior.result===xr.warning14&&prior.core===ctx.core&&prior.world===ctx.cityGuard?.world&&
     now>=prior.at&&tick!=null&&prior.result.tick!=null&&tick>=prior.result.tick){
    const elapsed=(tick-prior.result.tick)*DT*1000;
    // At most 100 ms of uncommitted advice, 50 ms during a pull or an
    // alert. A fresh grip refreshes a moving path immediately. The actual
    // release invokes forecast14 directly at its own tick, bypassing this.
    const interval=held||prior.result.level!=='limited'?50:100;
    if(elapsed===0||held===prior.held&&now-prior.at<interval&&elapsed<interval)return xr.warning14;
  }
  xr.warning14=forecast14(ctx);
  queries.set(xr,{core:ctx.core,world:ctx.cityGuard?.world,at:now,held,result:xr.warning14});
  return xr.warning14;
}
