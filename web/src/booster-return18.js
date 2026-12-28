// Optional paid return to the station traffic boundary. No off-station
// trajectory, cargo or resources are awarded by the handoff. MIT.
import {DT,RING} from './core.js';
import {along} from './ring-land.js';
import {STANDS18,EXIT18,climb18,fly18,ground18} from './booster-flight18.js';

export function schedule18(q,tick,dwellTicks){
  const b=STANDS18[q.kind];
  q.departure={completeTick:tick,earliestTick:tick+dwellTicks,arrivalMode:q.mode,
    initialProp:q.prop,initialDv:b.exhaust*Math.log1p(q.prop/b.dry),
    initialContact:{...q.contact},liftTime:null,cutCommand:null,cutTime:null};
  q.mode='auto';q.ready=false;
}

// Egress is a separate reservation from the approach. Intersect measured
// linear motion with the low shaft, upper turn and wall crossing. A stopped
// craft (including a previously damaged one) is a zero-velocity segment.
const route=[
  [-215,-125,-25,205],
  [-355,-120,102,395],
  [-590,-207,255,535]
];
function crosses(q,a){
  if(!a)return false;
  const b=STANDS18[q.kind];
  const x=Number.isFinite(a.sectorS)?a.sectorS-b.sectorS:along(a.s,b.s);
  const y=a.c,z=a.height??a.h;
  if(![x,y,z].every(Number.isFinite))return true;
  if(z>1300||Math.abs(y)>1000)return false;
  const u=(a.along??a.vsAlong??a.vs??0)*RING.floor/(RING.floor-z);
  const v=a.across??a.vsAcross??a.vc??0,w=a.vertical??a.vh??0;
  if(![u,v,w].every(Number.isFinite))return true;
  const span=q.supported?30:Math.max(2,30-(q.clock-q.departure.liftTime));
  if(Math.abs(x)>44+span*Math.abs(u))return false;
  for(const [y0,y1,z0,z1] of route){
    let entry=0,exit=span;
    const clip=(position,speed,lo,hi)=>{
      if(!speed)return position>=lo&&position<=hi;
      const a=(lo-position)/speed,b=(hi-position)/speed;
      entry=Math.max(entry,Math.min(a,b));exit=Math.min(exit,Math.max(a,b));
      return entry<=exit;
    };
    if(clip(x,u,-44,44)&&clip(y,v,y0,y1)&&clip(z,w,Math.max(z0,q.h-38),z1))return true;
  }
  return false;
}

function crossing(q,input,peer){
  if(input.blocked||input.link===false)return 'Departure clearance unavailable';
  if((input.ringRange??0)<9000&&crosses(q,input.deck))return 'Ship in departure corridor';
  if(crosses(q,input.walker))return 'Walker in departure corridor';
  if(crosses(q,peer))return 'Other delivery in departure corridor';
  for(const a of input.ships??[])if(crosses(q,a))return 'Guest in departure corridor';
  for(const a of input.obstacles??[])if(crosses(q,a))return 'Departure corridor obstructed';
  return '';
}

function inhibit(q){
  const b=STANDS18[q.kind];
  if(!q.supported||!q.locked||q.damage||q.gear!==1)return 'Departure hardware unavailable';
  if(q.starts>=2&&!q.lit)return 'No spare ignition for recovery';
  if(q.payload!==0||q.delivered!==b.payload)return 'Delivery incomplete';
  // A conservative 32 s gravity allowance plus acceleration, drag and
  // control reserve. Do not borrow delivered fuel or reprime a dry tank.
  if(b.exhaust*Math.log1p(q.prop/b.dry)<400)return 'Insufficient departure propellant';
  return '';
}

function reject(q,input,obstruction,reason){
  const d=q.departure,b=STANDS18[q.kind];
  if(!d.rejected){
    d.rejected=reason;d.rejectTime=q.clock;
    // With the payload gone, minimum fire alone cannot promptly brake
    // a fast ascent. Coast to the reversal, then spend the reserve start.
    d.coastingBack=q.vh>7&&q.h>42;
    q.phase='go-around';q.divert=true;q.goArounds++;q.reason=reason;q.contact=null;
  }
  if(q.contact){ground18(q);return;}
  if(q.vh<=-7)d.coastingBack=false;
  if(!d.coastingBack&&q.phase==='go-around'&&q.h>65&&Math.hypot(q.s-b.s,q.c-(b.c-59))<7)q.phase='inbound';
  fly18(q,{cut:d.coastingBack},input.airAt,q.clock,obstruction);
}

export function return18(q,tick,input,peer,obstruction){
  const d=q.departure;
  if(q.phase==='delivered'&&tick<d.earliestTick){ground18(q);return;}
  if(d.rejected){reject(q,input,obstruction,d.rejected);return;}
  if(q.supported){
    const refusal=inhibit(q)||crossing(q,input,peer);
    if(refusal){
      q.phase='departure held';q.reason=refusal;
      if(q.thrust||q.lit)climb18(q,input.airAt,q.clock,obstruction,true);
      else ground18(q);
      return;
    }
    q.reason='';
    if(q.link>0){
      ground18(q);q.link=Math.max(0,q.link-DT/3);
      if(q.link<1e-9)q.link=0;
      q.phase='disconnecting';return;
    }
    q.phase='ignition';
    if(!q.lit)d.ignitionTime=q.clock-DT;
  }else if(!d.cutCommand){
    const problem=crossing(q,input,peer);
    // Before committing to the wall transit, climb back to the independent
    // reserve apron if the previously available route is lost. No free stop.
    if(problem&&q.h<240){reject(q,input,obstruction,problem);return;}
    q.reason=problem;
  }
  climb18(q,input.airAt,q.clock,obstruction);
  if(!d.cutTime||q.c> -EXIT18||q.thrust!==0||q.phase!=='coast')return;
  const clearance=q.h-16-424;
  if(clearance<0){q.reason='Outside station handover envelope';return;}
  q.handover={kind:q.kind,id:q.id,serial:q.serial,manifest:q.manifest,tick,time:q.clock,
    s:q.s,c:q.c,h:q.h,vsAlong:q.vsAlong,vsAcross:q.vsAcross,vh:q.vh,prop:q.prop,
    burned:q.burned,delivered:q.delivered,ascentFuel:d.initialProp-q.prop,
    clearance,margin:d.cold.margin,coastSeconds:q.clock-d.cutTime};
  q.visible=false;q.phase='handover';q.reason='';q.prior=null;
}
