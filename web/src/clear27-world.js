// Web 27. The game already has one airport, one station manifest and
// one collision engine. These are decisions on their observations only.
import {field15,projected15} from './airport-traffic15-route.js';
import {RING} from './core.js';
import {DECK_S,along} from './ring-land.js';
import {dimensions15} from './fleet-view15-geometry.js';
import {ride26} from './line26-plan.js';
import {WALK} from './walk-core.js';

const field=field15('17C');
const {abs,hypot,min,max}=Math;
const finite=Number.isFinite;
const R=RING.floor;

// Intersect the time intervals in the three dimensions. Testing just
// the two endpoints would miss a fast crossing between them.
function enters(x,y,z,u,v,w,x0,x1,width,height,seconds,bottom=-45){
  let begin=0,end=seconds;
  function clip(p,d,lo,hi){
    if(abs(d)<1e-8)return p>=lo&&p<=hi;
    const a=(lo-p)/d,b=(hi-p)/d;
    begin=max(begin,min(a,b));end=min(end,max(a,b));
    return begin<=end;
  }
  return clip(x,u,x0,x1)&&clip(y,v,-width,width)&&clip(z,w,bottom,height);
}

// The airport controller's player flag refers to the *centre*. Keep
// the departure protected until the enclosing 22 m hull has cleared it.
export function left17C(p){
  return abs(p.right)>132||p.along< -872||p.along>field.length+2022||
    p.height>172+.075*max(0,p.along-field.length+22);
}

export function departure27(traffic,s,starting){
  const own=projected15(field,s);
  const r=traffic.airport.runwayStatus('17C');
  if(!own||!r||r.runway!=='17C/35C'||!finite(r.wakeUntil)||!finite(r.reservedUntil)||
     !Array.isArray(traffic.air)||traffic.air.length!==10)return 'traffic';
  if(starting&&(!r.player||!r.occupied||s.onGround!==1||s.gear!==1||s.throttle!==0||
    abs(own.along)>25||abs(own.right)>field.half||own.height<0||own.height>7))return 'state';
  // The pilot already on the strip is the one asking to depart.
  // A reservation, an acknowledged final and a wreck can each bar it.
  if(r.traffic!==null||r.approach!==null||r.stopped!==null||r.arrivalSlot!==false||
     r.reservedUntil>s.t+1e-7||starting&&r.wakeUntil>s.t+1e-7)return 'runway';
  let ids=0;
  for(const a of traffic.air){
    if(!a||!Number.isInteger(a.id)||a.id<1501||a.id>1510)return 'traffic';
    ids|=1<<(a.id-1501);
    const p=projected15(field,{siteE:a.e,siteN:a.n,siteU:a.h});
    const hdg=a.heading*Math.PI/180;
    const e=a.ve??a.speed*Math.sin(hdg),n=a.vn??a.speed*Math.cos(hdg),w=a.vh??a.vz;
    if(!p||![e,n,w].every(finite))return 'traffic';
    const u=e*field.sin+n*field.cos,v=e*field.cos-n*field.sin;
    if(enters(p.along,p.right,p.height,u,v,w,-850,field.length+2000,110,300,6))return 'runway';
  }
  return ids===1023?'':'traffic';
}

export const clear17C=s=>{
  const p=projected15(field,s);
  return !!p&&!s.onGround&&left17C(p);
};

// These paths share the low flight lane with the crew's final and miss.
// An established flight finishes before the new admission. Once admitted,
// the controller keeps the next lift and descent at their own real fixes.
const moving=new Set(['inbound','final','lowering','climb','go-around']);
const still=new Set(['ready','parked','service','departure held','holding','transfer']);
const pad=RING.deck.padRadius;
const arc=(speed,h)=>speed*R/max(1,R-h);

// The enclosing 22 m flight hull, one metre of clearance and the measured
// object. A top is measured from the deck. Project both bodies together in
// the turning frame. Keep the flight engine's directed contact sweep live.
function crossing(d,s,c,h,u,v,w,length,width,bottom,top){
  if(d.height>900||abs(d.c)>1100)return '';
  if(![d.along,d.across,d.vertical].every(finite))return 'traffic';
  const dx=along(d.sectorS,s),du=arc(d.along,d.height)-u;
  const span=arc(23+length,max(h,d.height));
  return enters(dx,d.c-c,d.height,du,d.across-v,d.vertical-w,
    -span,span,23+width,top+23,2,bottom-23)?'approach':'';
}

// An aircraft stopped on its assigned neighbouring stand can remain in
// place under a safe overflight. Check measured height against its actual
// fin. An uncommanded lift or an aircraft clear of its mark is not exempt.
function berth(q,d){
  if(q.pad!==3||q.kind!=='transfer'||q.thrust!==0||
     !['parked','service','ready','departure held'].includes(q.phase)||
     hypot(q.vsAlong,q.vsAcross,q.vh)>.01)return null;
  const b=dimensions15(q.kind);
  if(hypot(q.sectorS-RING.deck.padSpacing,q.c,q.h-b.center)>.1)return null;
  return crossing(d,q.sectorS,q.c,q.h,0,0,0,b.length/2,b.span/2,0,b.height);
}

// The train platform is only 63 m from the centre line. Protect the
// actual low final and the pad, not four kilometres of public ground
// under a high approach. A running person has a two-second lookahead.
function publicRoute(ctx,q,car=false){
  const s=q?.sectorS??along(q?.s,DECK_S),c=q?.c,h=q?.height??q?.h;
  const u=car?q.ds:arc(q?.vs??q?.along,h);
  const v=car?q.dc:q?.vc??q?.across,w=car?q.dh:q?.vh??q?.vertical;
  if(![s,c,h,u,v,w].every(finite))return 'traffic';
  const l=car?3.5:WALK.radius,b=car?2.2:WALK.radius;
  if(h<=2&&hypot(s,c)<=pad+l)return 'pad';
  if(enters(s,c,h,u,v,w,-50-l,220+l,32+b,22,2))return 'approach';
  if(ctx.core.s.ringRange>6500)return '';
  return crossing(ctx.core.deck,s,c,h,u,v,w,l,b,h-(car?.2:0),h+(car?3.3:WALK.tall));
}

function passengers(ctx,check){
  const v=ctx.walk?.v,j=ctx.journey26,t=ctx.traffic15;
  if(t.walker16){check(publicRoute(ctx,t.walker16));return;}
  if(!v?.on||ctx.home24?.active||v.earth14||v.rescue14)return;
  const m=j?.line?.trip;
  if(m){
    // The rendered rider is interpolated at frame time. Obtain both car
    // envelopes at the accepted trip time, including a held cross transfer.
    if(!finite(m.elapsed)||!m.from||!m.to){check('traffic');return;}
    for(const empty of [false,true]){
      const p=ride26(m,m.elapsed,empty);
      if(m.held)p.ds=p.dc=p.dh=0;
      check(publicRoute(ctx,p,true));
    }
  }else check(publicRoute(ctx,j?.busy?j.rider:v.core?.o));
}

function probe(q,radius){
  const s=q?.sectorS??along(q?.s,DECK_S),c=q?.c,h=q?.height??q?.h;
  const u=q?.vsAlong??q?.along??q?.vs,v=q?.vsAcross??q?.across??q?.vc,w=q?.vh??q?.vertical;
  if(![s,c,h,u,v,w].every(finite))return 'traffic';
  if(q.s!==undefined&&(!finite(q.s)||abs(along(q.s,DECK_S+s))>.01))return 'traffic';
  if(h<radius+1&&hypot(s,c)<=pad+radius)return 'pad';
  // Speeds are local tangential m/s, distances are floor arc. The
  // incoming corridor ends beyond the approach fix and includes overshoot.
  const rate=arc(u,h);
  if(enters(s,c,h,rate,v,w,-280-radius,4400+radius,60+radius,280+radius,6))return 'approach';
  return '';
}

export function station27(ctx,terminal){
  const t=ctx.traffic15,f=t.freight;
  const result={reason:'',occupied:false};
  function check(code,local=false){
    if(code==='pad')result.occupied=true;
    if(code==='traffic'||code==='pad'&&result.reason!=='traffic')result.reason=code;
    if(code==='approach'&&(!local||terminal)&&!result.reason)result.reason=code;
  }
  const ids=new Set();
  for(const q of t.ships){
    if(!q||!Number.isInteger(q.id)||ids.has(q.id)||!still.has(q.phase)&&!moving.has(q.phase)){
      check('traffic');continue;
    }
    ids.add(q.id);
    const alarm=probe(q,22);
    const over=terminal&&alarm==='approach'?berth(q,ctx.core.deck):null;
    check(over??alarm,true);
    if(q.pad===2||terminal&&moving.has(q.phase))check('approach');
  }
  if(!ids.has(31)||!ids.has(8))check('traffic');
  for(const q of f.actors){
    // A handover or an unadmitted manifest is not a flying body. A
    // powered-down, diverted or crashed vehicle remains in the index.
    if(q?.visible===false&&(q.phase==='held'||q.phase==='handover'))continue;
    if(q?.visible!==true)check('traffic');
    else check(probe(q,16));
  }
  passengers(ctx,check);
  return result;
}
