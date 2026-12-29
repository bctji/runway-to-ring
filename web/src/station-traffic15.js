// Local transfer circuits for the open Ring. Each operator has a different
// stand and a different high return lane. Arc is measured in FLOOR metres.
// Positions are continuous through the turn, missed approach and service.
// 50 Hz accepted observations drive decisions. Rendering reads a copy. MIT.
import { DECK_S } from './ring-land.js';
import { DT } from './core.js';
import { dimensions15 } from './fleet-view15-geometry.js';
const roster=[
  {id:31,kind:'transfer',livery:2,callsign:'Gateway 31',pad:3,side:1,offset:0},
  {id:8,kind:'cargo',livery:4,callsign:'Atlas 08',pad:1,side:-1,offset:240}
];
const cycle=480, landing=80, departure=250;
const clamp=x=>Math.max(0,Math.min(1,x));
const smooth=x=>(x=clamp(x),x*x*(3-2*x));
const slide=x=>(x=clamp(x),x*x*x*(10+x*(-15+6*x)));
const wrap=a=>a-cycle*Math.floor(a/cycle);
const padOf=q=>(q.pad-2)*400;
const eyeHeight=q=>dimensions15(q.kind).center;
function curve(a,b,va,vb,t,T){
  const x=clamp(t/T),k=1-x;
  return a+(b-a)*smooth(x)+x*k*T*(va*k-vb*x);
}
function route(q,p){
  const z=eyeHeight(q),x=padOf(q),j=q.side;
  // Distinct high lanes keep the large return turns outside the strip.
  const high=j===1?540:710;
  if(p<48)return [x+curve(1530,115,0,-15,p,48),0,curve(high,32,0,-1.6,p,48)];
  if(p<65)return [x+curve(115,0,-15,0,p-48,17),0,curve(32,19,-1.6,0,p-48,17)];
  if(p<landing)return [x,0,19+(z-19)*smooth((p-65)/15)];
  if(p<departure)return [x,0,z];
  if(p<263)return [x,0,z+(34-z)*smooth((p-departure)/13)];
  if(p<312)return [x-790*slide((p-263)/49),0,34+(high-34)*smooth((p-263)/49)];
  const k=(p-312)/(cycle-312);
  return [x-790+2320*slide(k),j*920*Math.sin(Math.PI*k)**2,high];
}
function phase(q,p){
  if(q.escape)return 'go-around';
  if(q.wait)return q.wait;
  if(p<48)return 'inbound';
  if(p<65)return 'final';
  if(p<landing)return 'lowering';
  if(p<landing+8)return 'parked';
  if(p<departure-8)return 'service';
  if(p<departure)return 'ready';
  return p<312?'climb':'transfer';
}
function velocity(fn,t) {
  const a=fn(t-.01),b=fn(t+.01);return a.map((x,i)=>(b[i]-x)*50);
}
function locate(q,p){
  if(!q.escape)return route(q,wrap(p));
  const e=q.escape;
  return e.from.map((x,i)=>curve(x,e.to[i],e.v[i],0,p,e.duration));
}
function record(q){
  const p=q.age,mode=phase(q,p), [s,c,h]=locate(q,p);
  const v=q.wait?[0,0,0]:velocity(z=>locate(q,z),p);
  const parked=!q.escape&&p>=landing&&p<=departure;
  let heading=180;
  // Slew at the ends of the cross-deck shuttle leg. The hull can translate
  // sideways on its nozzles, independently of the nose.
  if(!q.escape&&p>=312) heading=(180-q.side*180*(smooth((p-312)/40)+smooth((p-440)/40))+720)%360;
  const gear=q.escape?q.escape.gear*(1-smooth(p/12)):
    smooth((p-31)/16)*(1-smooth((p-266)/8));
  const along=v[0]*(1-h/5000);
  return {id:q.id,pad:q.pad,kind:q.kind,livery:q.livery,callsign:q.callsign,
    s:s+DECK_S,sectorS:s,c,h,agl:h,heading,gear,bank:0,pitch:0,phase:mode,
    speed:Math.hypot(along,v[1]),vsAlong:along,vsAcross:v[1],vh:v[2],
    nozzle:90,thrust:parked?0:clamp(.52+v[2]/80-h/1700),
    work:parked?Math.max(0,Math.min(p-landing,departure-p)):0,
    grant:q.grant,reason:q.reason,eta:q.wait||q.escape||p>=landing?null:landing-p};
}
function occupied(q,d,s){
  if(!d||!Number.isFinite(d.height)||!Number.isFinite(d.sectorS)||!Number.isFinite(d.c))return true;
  if(s?.ringRange>9000)return false;
  const a=d.sectorS-padOf(q);
  // Check the coming bend against the actual translated body, not just a
  // pad cylinder. A ship can pass under a higher crossing without conflict.
  if(!q.escape && q.age<landing && d.height<820 && Math.abs(d.c)<360 && Math.abs(a)<2500){
    const ds=(d.along||0)*5000/Math.max(3800,5000-d.height);
    for(let k=0;k<=12;k++){
      const t=k*.5, [arc,c,h]=route(q,Math.min(landing,q.age+t));
      const x=d.sectorS+ds*t-arc, y=d.c+(d.across||0)*t-c, z=d.height+(d.vertical||0)*t-h;
      if(x*x+y*y+z*z<60*60)return true;
    }
  }
  if(Math.abs(d.c)<52 && d.height<68 && Math.abs(a)<74)return true;
  // Project a low crossing from the measured velocity, including sideways TV.
  const ds=(d.along||0)*5000/Math.max(3800,5000-d.height),dc=d.across||0;
  const t=clamp(-(a*ds+d.c*dc)/Math.max(1,ds*ds+dc*dc)/6)*6;
  if(Math.hypot(a+t*ds,d.c+t*dc)<70 && d.height+(d.vertical||0)*t<78)return true;
  // Protect the player's moving flight corridor to the middle pad.
  return Math.abs(d.c)<80&&d.height<280&&a>0&&a<1300&&ds< -4;
}
function fresh(q,t){
  const age=wrap(t-1125+q.offset);
  return {...q,age,grant:1,escape:null,wait:null,reason:''};
}
function advance(q,dt,t,blocked,log){
  const event=(type,reason='')=>log.push({tick:Math.round(t/DT),id:q.id,pad:q.pad,type,reason,grant:q.grant});
  if(q.escape){
    q.age+=dt;
    if(q.age+1e-7<q.escape.duration)return;
    dt=Math.max(0,q.age-q.escape.duration);q.age=0;q.escape=null;q.reason='';
    q.grant++;event('missed approach complete');
  }
  const p=q.age;
  if(q.wait){
    if(blocked)return;
    q.wait=null;q.reason='';q.grant++;event(p===departure?'cleared out':'cleared in');
  }
  if(blocked&&p<landing){
    q.reason='Protected path occupied';
    if(p<.001){q.age=0;q.wait='holding';event('held',q.reason);return;}
    // Do not overwrite a moving position with the fix. Preserve the
    // velocity at the decision point and fly a powered climb to rejoin.
    q.escape={from:route(q,p),to:route(q,0),v:velocity(x=>route(q,x),p),
      gear:smooth((p-31)/16),duration:62};
    q.grant++;event('go-around',q.reason);q.age=dt;return;
  }
  q.age+=dt;
  if(q.age>=landing-1e-7&&p<landing){q.age=Math.max(landing,q.age);q.reason='';event('supported');}
  if(q.age>=departure-1e-7&&p<=departure){
    if(blocked){q.age=departure;q.wait='departure held';q.reason='Exit occupied';event('held',q.reason);return;}
    q.age=Math.max(departure,q.age);
    if(p<departure)event('lift');
  }
  if(q.age>=cycle-1e-7){
    q.age=Math.max(0,q.age-cycle);q.grant++;
    if(blocked){q.age=0;q.wait='holding';q.reason='Protected path occupied';event('held',q.reason);}
    else event('cleared in');
  }
}
export class StationTraffic15 {
  constructor(){this.reset();}
  reset(){this.reserve27=null;this.tick=-1;this.flights=[];this.events=[];this.last=[];}
  preview(t,deck,s){
    const q=new StationTraffic15();
    q.reserve27=this.reserve27;
    q.tick=this.tick;q.last=this.last.map(a=>({...a}));q.flights=this.flights.map(a=>({...a}));
    return q.sample(t,deck,s);
  }
  sample(t,deck,s,walker=null){
    const tick=Math.round(t/DT);
    if(!Number.isFinite(t)||tick<0)return [];
    if(tick===this.tick)return this.last;
    if(this.tick<0||tick<this.tick){
      this.reset();this.flights=roster.map(q=>fresh(q,tick*DT));
      this.tick=tick;
    }
    const conflict=this.flights.map(q=>occupied(q,deck,s)||!!(walker&&occupied(q,walker,s))||!!this.reserve27?.(q,tick));
    // Transfer ownership of the common lower volume on observed clearance.
    // The stable roster tie break is independent of visual sort order.
    const order=this.flights.map((q,i)=>[q,i]).sort(([a],[b])=>a.id-b.id);
    do {
      const n=Math.min(tick-this.tick,1);this.tick+=n;
      const busy=this.flights.map(q=>!q.wait&&(q.escape?q.age<26:
        (q.age>=44-1e-7&&q.age<landing)||(q.age>=departure&&q.age<280)));
      let claimed=busy.some(Boolean);
      for(const [q,i] of order){
        const request=!q.escape&&((q.age<=departure&&q.age+n*DT>=departure-1e-7)||
          (q.age<44-1e-7&&q.age+n*DT>=44-1e-7));
        const overlapping=request&&claimed&&!busy[i];
        if(request&&!conflict[i]&&!claimed)claimed=true;
        advance(q,n*DT,this.tick*DT,conflict[i]||overlapping,this.events);
      }
    }while(this.tick<tick);
    if(this.events.length>96)this.events.splice(0,this.events.length-96);
    this.last=this.flights.map(record);return this.last;
  }
}
