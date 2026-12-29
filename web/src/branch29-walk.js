// Branches share the real pedestrian and the two Ring Line cabins. Save a
// validated dry-floor position and the accepted cabin tick, never an
// interpolated camera in the air. Unsupported stances use the last doorway.
import {PLACE,WHERE} from './walk-core.js';
import {STOPS26,journey26} from './line26-plan.js';
import {clearLanding26,trafficBlocked26} from './line26.js';
import {place26} from './threshold26.js';

const ids=Object.keys(STOPS26),valid=id=>ids.includes(id);
export function cars29(c){
  return {...(c.journey26?.line?.cars||Object.fromEntries(ids.map((k,i)=>[k,i])))}
}
export function path29(c){
  const j=c.journey26,v=c.walk?.v,o=v?.core?.o,m=j?.line?.trip;
  const cars=cars29(c);
  if(!v?.on||c.home24.active||!o?.open||o.where!==WHERE.floor||!o.ground||o.climbing||
     o.wading||o.aboard||v.rescue14||v.eva?.active||v.readingOn||v.down||v.earth14||c.walk.ringLine?.active)
    return {cars};
  const foot={s:o.s,c:o.c,heading:v.look.heading,pitch:v.look.pitch,
    route:j.route||null,outbound:!!j.outbound,page:j.page||0};
  if(m)foot.ride={from:m.from.id,to:m.to.id,ds:m.ds,dc:m.dc,tick:m.tick,landed:m.landed,held:m.held};
  return validPath29({cars,foot})?{cars,foot}:{cars}
}
export function validPath29(path){
  if(!path?.cars||Object.keys(path.cars).length!==ids.length||
     ids.map(k=>path.cars[k]).sort().join(',')!=='0,1,2'||
     !ids.every(k=>Number.isSafeInteger(path.cars[k])))return false;
  const q=path.foot;
  if(q===undefined)return true;
  if(!q||![q.s,q.c,q.heading,q.pitch].every(Number.isFinite)||q.s<0||q.s>31500||
     Math.abs(q.c)>430||Math.abs(q.pitch)>1.58||q.route!==null&&!valid(q.route)||
     !Number.isSafeInteger(q.page)||q.page<0||q.page>64||typeof q.outbound!=='boolean')return false;
  const r=q.ride;
  if(r===undefined)return true;
  if(!r||!valid(r.from)||!valid(r.to)||r.from===r.to||typeof r.landed!=='boolean'||typeof r.held!=='boolean'||
     !Number.isSafeInteger(r.tick)||r.tick<0||![r.ds,r.dc].every(Number.isFinite)||
     !(Math.abs(r.ds)<2.45&&Math.abs(r.dc)<1.28))return false;
  const m=journey26(r.from,r.to),b=r.landed?m.to:m.from;
  return r.tick<m.ticks&&(!r.landed||r.tick>=m.dockTick)&&
    Math.hypot(q.s-b.s-r.ds,q.c-b.c-r.dc)<.00001
}

function resumeRide(v,l,r){
  const m=journey26(r.from,r.to);
  if(!clearLanding26(v,r.landed?m.to:m.from,r.ds,r.dc))return false;
  // Car positions derive from the survey and route cursor. A newly blocked
  // route can hold here. The normal Line26 step controls eventual release.
  l.trip={...m,tick:r.tick,elapsed:r.tick*.02,at:Math.round(v.core.o.t*50),
    ds:r.ds,dc:r.dc,warp:1,landed:r.landed,held:r.held||trafficBlocked26(v,m),
    car:l.cars[r.from],empty:l.cars[r.to]};
  l.present(l.trip.elapsed);
  return true
}

export function restorePath29(f,x){
  const c=f.ctx,h=c.home24,w=c.walk,v=w.v,j=c.journey26,l=j?.line;
  const {cars,foot:q}=x.path;
  if(l)l.cars={...cars};
  if(!q||!l||!x.away)return false;
  // A native reset at any stop binds supported gear, even while the
  // pilot is still shutting down. Match the live doorway interlock until
  // the tower has actually observed 150 consecutive safe samples.
  if(f.gate&&c.core.deck?.onDeck)return false;
  if(c.xr?.active&&(!c.xr.pose||c.xr.pose.emulatedPosition||c.xr.exiting))return false;
  // Re-check all native support and swept solids before leaving the house.
  // The initial parked walk binds only the live, verified Pad 2 airframe.
  if(!w.start(f.settled?PLACE.craft:PLACE.floor))return false;
  if(!place26(v,q)||q.ride&&!resumeRide(v,l,q.ride)){
    w.stop('');return false
  }
  h.close(true);
  j.route=q.route;j.outbound=q.outbound;j.page=q.page;j.held=true;j.request=null;
  j.lastEdge={way:'out',id:h.area.s.location,t:f.time,...q};
  j.paused=!c.xr?.active;
  v.warp=1;v.debt=0;v.hudNext=0;
  f.attachment=!!v.core.o.craft;
  w.gait?.reset?.();
  c.input.held.clear();c.input.commands.length=0;c.input.pads?.letGo?.();
  Object.assign(c.state,{warp:1,running:0,last:performance.now(),debt:0});
  if(c.xr?.active){
    c.xr.joinWalk26(performance.now());
    c.xr.foot?.interrupt?.('');c.xr.menu=true
  }
  return true
}
