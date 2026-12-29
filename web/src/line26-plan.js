// Survey and kinematics for the walk-on Ring Line. Distances are floor arc s,
// axial c, height h above the floor, all in metres. No renderer dependencies.
import {RING, DT} from './core.js';
import {CIRCUIT, delta} from './districts.js';

const {freeze}=Object;
const R=RING.floor;
const wrap=s=>s-CIRCUIT*Math.floor(s/CIRCUIT);
const clamp=x=>Math.min(1,Math.max(0,x));
const smooth=x=>x*x*(3-2*x);

function stop(id,s,c,face,color){
  const at=d=>freeze({s,c:c+face*d});
  // The last two metres at Gateway narrow to clear the parked power cart.
  return freeze({id,s,c,face,color,post:id==='gateway'?3.72:4.42,width:id==='gateway'?3:8,
    threshold:at(1.95),board:at(4.25),toe:at(6.6),approach:at(7)});
}
export const STOPS26=freeze({
  homestead:stop('homestead',29432,206,1,'#ffc274'),
  gateway:stop('gateway',2626,63,-1,'#91ceff'),
  riviera:stop('riviera',7550,279,-1,'#7bebd1')
});
export const stops26=freeze(Object.values(STOPS26));
export const GUIDE26=freeze({c:411,deck:61.3,returnDeck:55.3,platform:.095,
  bays:512,span:CIRCUIT/512,door:1.2,halfDoor:1.22});

export function stopAt26(o){
  return stops26.find(b=>Math.abs(delta(o?.s,b.s))<2.45&&Math.abs(o.c-b.c)<1.28)??null;
}

// At rest both the occupied vehicle and the next empty car have a platform
// under them. Walk through the opening, including the sill, under normal
// native controls. A single rider owns the car during the interlocked phase.
function solids(b){
  const parts=[],f=b.face;
  function add(part,x,z,l,w,h0,h1){
    parts.push(freeze({kind:'line26-'+part,s:b.s+x,c:b.c+z*f,turn:0,l,w,h0,h1}));
  }
  const h=GUIDE26.platform;
  add('floor',0,0,6.62,4.1,-.3,h);
  add('paving',0,3.02,8,1.96,-.3,h);
  add('paving',0,5.05,b.width,2.10,-.3,h);
  add('ramp',0,6.35,b.width,.50,-.3,.064);
  add('wall',0,-1.89,6.62,.18,h,h+2.97);
  add('roof',0,0,6.62,4.1,h+2.65,h+3.04);
  add('lintel',0,1.94,2.44,.22,h+2.34,h+2.95);
  add('sign',0,2.38,4.35,.21,2.35,3.31);
  add('canopy',0,3.43,8.8,2.62,3.32,3.71);
  for(const sign of [-1,1]){
    add('wall',sign*3.19,0,.24,3.82,h,h+2.97);
    add('jamb',sign*2.265,1.94,2.09,.22,h,h+2.95);
    for(const z of [-2.21,2.21])add('mast',sign*3.71,z,.56,.56,-.3,65.9);
    add('post',sign*3.75,b.post,.32,.32,-.3,3.38);
    add('seat',sign*3.14,3.25,.91,1.39,h,h+1.04);
  }
  return parts;
}
export const walkSolids26=freeze(stops26.flatMap(solids));
export function withLine26(plan){
  return plan&&{
    groundAt:(s,c)=>plan.groundAt(s,c),
    wetAt:(s,c)=>plan.wetAt(s,c),
    solids:(lo,hi)=>{
      const list=plan.solids(lo,hi);
      for(const b of stops26)if(b.s+4.5>=lo&&b.s-4.5<=hi)
        return list.concat(walkSolids26.filter(q=>q.s+q.l/2>=lo&&q.s-q.l/2<=hi));
      return list;
    }
  };
}

// The flight and rescue sweeps use true minimum/maximum heights. Adjacent
// tangent slabs overlap by a few centimetres. 'bottom' includes the greatest
// track sag in a bay, including the zero-meridian joint.
function airspace(){
  const a=[],{span,c,bays,deck,returnDeck}=GUIDE26;
  function box(zone,kind,s,c,l,w,bottom,h){
    a.push(freeze({id:'line26-'+a.length,zone,kind,s,c,l,w,bottom,h,proxy:true}));
  }
  for(const b of stops26){
    box(b.id,'station',b.s,b.c+b.face*1.15,8.9,7.35,-.4,3.82);
    box(b.id,'paving',b.s,b.c+b.face*5.30,b.width+.05,2.66,-.4,.141);
    box(b.id,'lift',b.s,b.c,8.09,5.05,-.4,66.08);
    for(const y of [deck,returnDeck])
      box(b.id,'transfer',b.s,(c+b.c)/2,7.06,c-b.c+4.35,y+3.26,y+4.54);
  }
  for(let i=0;i<bays;i++){
    const s=(i+.5)*span;
    for(const y of [deck,returnDeck]){
      const chord=2*(R-y+1.14)*Math.sin(span/(2*R));
      box('transit','guideway',s,c,chord+.065,4.68,y-1.14,y-.035);
    }
    box('transit','cantilever',i*span,(c-2.25+500)/2,1.19,500-c+2.25,returnDeck-2.01,returnDeck-1.04);
    box('transit','bearer',i*span,c+2.56,.85,.66,returnDeck-1.98,deck-.23);
  }
  return freeze(a);
}
export const lineBoxes26=airspace();

// A symmetric cubic speed ramp and its integral. Scale to an integer count
// of 20 ms intervals so a crossing can be repeated in any render cadence.
function profile(distance,speed,ramp){
  const rise=Math.min(ramp,Math.sqrt(distance*ramp/speed));
  const duration=Math.ceil((distance/(speed*rise/ramp)+rise)/DT)*DT;
  return {duration,rise,peak:distance/(duration-rise)};
}
function at(leg,t){
  const {duration,rise,peak}=leg;
  const u=clamp(t/duration),back=u>.5,time=(back?1-u:u)*duration,x=clamp(time/rise);
  const d=time<rise?rise*x*x*x*(1-.5*x):time-rise*.5;
  const frac=d/(duration-rise);
  return {k:back?1-frac:frac,v:peak*smooth(x),a:(back?-1:1)*peak*6*x*(1-x)/rise};
}
export function journey26(fromId,toId){
  if(!Object.hasOwn(STOPS26,fromId)||!Object.hasOwn(STOPS26,toId)||fromId===toId)return null;
  const from=STOPS26[fromId],to=STOPS26[toId],along=delta(to.s,from.s);
  const {door,c,deck,platform}=GUIDE26;
  const lift=profile(deck-platform,10,6.5);
  // The empty car makes the opposite trip on a separate deck. The shorter
  // transfer leg is slowed so the pair clears both slots together.
  const cross=profile(c-Math.min(from.c,to.c),25,8.5);
  const run=profile(Math.abs(along),105,23);
  const rise=door,join=rise+lift.duration,leave=join+cross.duration;
  const brake=leave+run.duration,lower=brake+cross.duration,dock=lower+lift.duration;
  const ticks=Math.round((dock+door)/DT);
  return {from,to,along,distance:Math.abs(along),lift,cross,run,rise,join,leave,brake,lower,dock,
    dockTick:Math.round(dock/DT),ticks,duration:ticks*DT};
}

export function ride26(trip,elapsed,empty=false){
  const {rise,join,leave,brake,lower,dock,lift,cross,run}=trip;
  const {door,c:rail,deck,platform,returnDeck}=GUIDE26;
  const from=empty?trip.to:trip.from,to=empty?trip.from:trip.to;
  const d=empty?-trip.along:trip.along,high=empty?returnDeck:deck;
  const t=Math.max(0,Math.min(trip.duration,elapsed));
  let s=from.s,c=from.c,h=platform,open=0,face=from.face;
  let ds=0,dc=0,dh=0,as=0,ac=0,ah=0,stage;
  if(t<rise){
    stage='close';open=1-smooth(clamp(t/door));
  }else if(t<join){
    const p=at(lift,t-rise),k=(high-platform)/(deck-platform);
    stage='rise';h=platform+(high-platform)*p.k;dh=p.v*k;ah=p.a*k;
  }else if(t<leave){
    const p=at(cross,t-join),k=(rail-from.c)/(rail-Math.min(from.c,to.c));
    stage='join';h=high;c=from.c+(rail-from.c)*p.k;dc=p.v*k;ac=p.a*k;
  }else if(t<brake){
    const p=at(run,t-leave),u=Math.sign(d);
    stage='rail';h=high;c=rail;s=wrap(from.s+d*p.k);ds=u*p.v;as=u*p.a;
  }else{
    s=to.s;face=to.face;
    if(t<lower){
      const p=at(cross,t-brake),k=(to.c-rail)/(rail-Math.min(from.c,to.c));
      stage='exit';h=high;c=rail+(to.c-rail)*p.k;dc=p.v*k;ac=p.a*k;
    }else if(t<dock){
      const p=at(lift,t-lower),k=(platform-high)/(deck-platform);
      stage='lower';h=high+(platform-high)*p.k;c=to.c;dh=p.v*k;ah=p.a*k;
    }else{
      stage='open';c=to.c;open=smooth(clamp((t-dock)/door));
    }
  }
  return {s,c,h,theta:s/R,ds,dc,dh,as,ac,ah,stage,face,open,
    remaining:trip.duration-t,speed:Math.hypot(ds*(1-h/R),dc,dh)};
}
