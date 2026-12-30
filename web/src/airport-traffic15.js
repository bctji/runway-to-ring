// Web 15 · KDFW local traffic. Flight time is the only clock. A flight's
// progress is analytic between decisions, including a whole waiting turn.
// No models are allocated or retired because the camera moved. MIT.
import { AUTO, DT } from './core.js';
import { field15, circuit15, climb15, brake15, restart15, projected15, toSite15 } from './airport-traffic15-route.js';
import { report15, messages15, statement15, reply15, clearance15, eventTick15 } from './airport-traffic15-radio.js';
export { AIRCRAFT15 } from './airport-traffic15-route.js';

const wake = 30;                  // game buffer after a vehicle leaves the strip
const paths = [
  // Outer and inner circuits on each side of the field. Each ground track
  // closes at its own departure end. A cruise leg cannot cut through 17C.
  circuit15(field15('17R'),'jet',3600,9250,13850),
  circuit15(field15('17L'),'regional',1420,5150,5450),
  circuit15(field15('18L'),'jet',2230,6960,9200),
  circuit15(field15('18R'),'heavy',1650,5350,5150),
  circuit15(field15('17C'),'jet',3120,9220,8230),
];

// No drawing order or shared random stream. The opening roster is already
// in motion. Every leg is measured relative to a real route event.
const roster = [
  [0,'Prairie 215', 0,'roll',14],
  [0,'Lone Star 83',1,'taxi',70],
  [0,'Summit 402',2,'base',18],
  [1,'West Fork 61',3,'duration',-16],
  [1,'Red River 92',4,'taxi',45],
  [2,'Prairie 749',5,'roll',29],
  [2,'Summit 326',2,'base',55],
  [3,'Century 604',1,'entrance',-16],
  [3,'Meridian 8',4,'airborne',10],
  [4,'Lone Star 27',0,'entrance',-84],
];

function aircraftForIndex([track,callsign,livery,leg,delta],index) {
  const path=paths[track], progress=path[leg]+delta;
  const next=progress<path.release?'release':progress<path.entrance?'entrance':'duration';
  const a={id:1501+index,track,callsign,livery,kind:path.kind,path,branch:null,attempt:next==='duration'?1:0};
  schedule(a,'route',-progress,path[next]-progress,next);
  return a;
}

function position(a,t) {
  const p=a.path, elapsed=t-a.base;
  if(a.mode==='waiting')return p.pose(p.hold);
  if(a.mode==='holding')return p.holding.pose(elapsed);
  if(a.branch)return a.branch.pose(elapsed);
  return p.pose(elapsed);
}

// Both names of a strip share the same occupancy. Project into its exact
// threshold frame, including a low approach and the initial climb. A
// stopped or crashed vehicle counts just as much as a rolling one.
function protects(field,p) {
  if(!p)return field.id==='17C';
  if(Math.abs(p.right)>110||p.along< -850||p.along>field.length+2000)return false;
  return p.height<150+Math.max(0,p.along-field.length)*.075;
}

function schedule(a,mode,base,at,next) {
  a.mode=mode;
  a.base=base;
  a.at=at;
  a.next=next;
  // Keep the instruction, the acknowledgement and actual movement at
  // separate instants. All are scheduled in the simulation time domain.
  a.offer=false;
  a.radioAt=next==='entrance'||next==='release'?at-4:Infinity;
  a.reportAt=Infinity;
  if(mode==='route'){
    if(next==='entrance'&&base+a.path.airborne>0)a.reportAt=base+a.path.airborne;
    if(next==='release'&&base+a.path.clear>0)a.reportAt=base+a.path.clear;
  }
}

function resume(a,t,where,next) {
  const base=t-a.path[where];
  schedule(a,'route',base,base+a.path[next],next);
  if(a.reportAt<=t)a.reportAt=Infinity;
}

function waitingFor(lane,t) {
  return lane.arrivalSlot||lane.occupied||lane.stopped!=null||t<lane.wakeUntil||t<lane.busyUntil;
}

function brakingCheck(lane,a,t) {
  const obstacle=lane.player;
  if(!lane.occupied||!obstacle||Math.abs(obstacle.right)>55||obstacle.height>24||
    lane.stopped!=null)return;
  const p=position(a,t);
  if((p.phase!=='roll'&&p.phase!=='rollout')||p.s>obstacle.along)return;
  if(p.phase==='roll'&&p.pitch>0)return; // rotation already committed
  if(p.phase==='rollout'&&obstacle.along>a.path.pose(a.path.vacate).s+80)return;
  a.origin31=p;a.branch=brake15(p);
  lane.stopped=a.id;
  report15(lane,a,t,'braking','pilot',p.phase==='roll'?'Rejecting takeoff':'Braking · runway occupied');
  schedule(a,'braking',t,t+a.branch.duration,'restart');
  lane.due=undefined;
}

function permitted(lane,a) {
  const t=eventTick15(a.at)*DT,p=a.path;
  if(a.next==='release')return !waitingFor(lane,t)&&t+p.airborne-p.release+wake<=lane.landing;
  // The exit must have somewhere to go. Protect the single taxi lane even
  // if the occupant at the holding line has stopped indefinitely.
  const arrival=t+p.duration-p.entrance;
  return !lane.arrivalSlot&&!lane.occupied&&lane.stopped==null&&t>=lane.wakeUntil&&arrival>=lane.busyUntil&&
    lane.landing===Infinity&&!lane.aircraft.some(b=>b!==a&&b.next==='release'&&
      (b.mode==='waiting'||b.at+p.airborne-p.release+wake>arrival));
}

function due(a) {
  return Math.min(a.at,a.radioAt,a.reportAt);
}

function decision(lane,a,t) {
  const p=a.path,id=p.field.id;
  if(t===a.reportAt){
    const flying=a.next==='entrance'||a.next==='outbound';
    report15(lane,a,t,flying?'airborne':'vacated','operations',
      (flying?'Airborne · ':'Runway vacated · ')+id);
    a.reportAt=Infinity;
    return;
  }
  if(t===a.radioAt){
    const readback=a.offer;
    a.offer=permitted(lane,a);
    if(readback)reply15(lane,a,t,a.offer);
    else statement15(lane,a,t,a.offer);
    a.radioAt=!readback&&a.offer?t+2:Infinity;
    return;
  }
  const approved=a.offer&&permitted(lane,a);
  if(a.offer&&!approved)reply15(lane,a,t,false);
  switch(a.next) {
    case 'release':
      // Stopped short of the actual painted bar, with the nose behind it.
      // Only a departure that can clear the arrival window may enter.
      if(!approved) {
        schedule(a,'waiting',t,t+6,'release');
      }else{
        report15(lane,a,t,'release','operations','Entering '+id);
        resume(a,t,'release','roll');
        lane.busyUntil=a.base+p.airborne+wake;
      }
      break;
    case 'roll':
      resume(a,t,'roll','entrance');
      brakingCheck(lane,a,t);
      break;
    case 'entrance': {
      const arrival=t+p.duration-p.entrance;
      if(!approved) {
        schedule(a,'holding',t,t+p.holding.duration,'entrance');
      }else{
        report15(lane,a,t,'release','operations','Established on final · '+id);
        resume(a,t,'entrance','duration');
        lane.landing=arrival;
        a.attempt++;
      }
      break;
    }
    case 'duration':
      // Only actual arrival at the end of the flare begins the rollout.
      report15(lane,a,t,'touchdown','operations','Touchdown · '+id);
      lane.landing=Infinity;
      lane.busyUntil=t+p.clear;
      schedule(a,'route',t,t+p.release,'release');
      brakingCheck(lane,a,t);
      break;
    case 'restart': {
      if(a.mode==='braking'){
        report15(lane,a,t,'stopped','operations','Stopped on '+id);
        a.mode='stopped';
      }
      if(lane.occupied||t<lane.wakeUntil){a.at=t+2;break;}
      // Rejected takeoffs cannot start a new roll into a protected final.
      // Try the normal ground exit. If there is no route to safety the
      // stopped aircraft remains a collision obstacle until release.
      if(lane.arrivalSlot&&a.branch.departing){
        if(!restart15(p,{...a.branch,departing:false})){a.at=t+2;break;}
        a.branch={...a.branch,departing:false};
      }
      const departure=restart15(p,a.branch);
      if(!departure){
        report15(lane,a,t,'hold','operations','Ground recovery required · '+id);
        a.at=Infinity;
        break;
      }
      report15(lane,a,t,'release','operations',a.branch.departing?'Resuming departure · '+id:'Taxi to exit · '+id);
      lane.busyUntil=t+departure.clear;
      lane.stopped=null;
      a.departing31=a.branch.departing;a.branch=departure;
      schedule(a,'restart',t,t+departure.duration,departure.join);
      if(departure.join==='outbound')a.reportAt=t+departure.clear-wake;
      break;
    }
    case 'vacate':
      a.branch=null;
      resume(a,t,'vacate','release');
      break;
    case 'outbound':
      a.branch=null;
      resume(a,t,'outbound','entrance');
      break;
  }
}

// A new obstruction revokes a live approach. Through threshold crossing
// there is still room to reverse the sink. After that the aircraft is
// committed. The host's swept collision test remains authoritative.
function incursion(lane,t) {
  for(const a of lane.aircraft) {
    if(a.next!=='duration'||t>a.base+a.path.threshold)continue;
    a.origin31=position(a,t);a.branch=climb15(a.path,a.origin31,true);
    report15(lane,a,t,'go-around','pilot','Going around · '+lane.field.id+(lane.arrivalSlot&&!lane.occupied?' reserved':' occupied'));
    schedule(a,'missed',t,t+a.branch.duration,'outbound');
    lane.landing=Infinity;
    lane.busyUntil=Math.max(lane.busyUntil,t+wake);
  }
}

function laneFor(path,index) {
  const aircraft=roster.map(aircraftForIndex).filter(a=>a.track===index);
  let busyUntil=-Infinity, landing=Infinity;
  for(const a of aircraft){
    if(a.next==='duration')landing=a.at;
    if(a.next==='entrance')busyUntil=Math.max(busyUntil,a.base+path.airborne+wake);
    if(a.next==='release')busyUntil=Math.max(busyUntil,a.base+path.clear);
  }
  const lane={field:path.field,aircraft,busyUntil,landing,wakeUntil:-Infinity,occupied:false,
    player:null,arrivalSlot:false,stopped:null,messages:[],sequence:0};
  for(const a of aircraft){
    const phase=position(a,0).phase;
    if(phase==='roll'||phase==='final')report15(lane,a,0,'opening','operations',
      (phase==='roll'?'Takeoff roll · ':'Final · ')+lane.field.id);
  }
  return lane;
}

// A jump in the host clock still visits each clearance, in time and stable
// aircraft order. The latest observed player pose is held up to the next
// observation, never projected backwards over an intervening clearance.
// A returning crew requests the 17C approach well before its swept
// volume touches the runway. Reserve only this pavement and its final,
// including the reciprocal end. A committed jet may still roll clear.
// Keep the request after manual takeover while in the terminal area.
function slot19(lane,own,p){
  if(lane.field.id!=='17C'||!p||p.height>27000||p.height< -60)return false;
  const range=Math.hypot(p.right,p.along);
  if(own?.crashed||own?.onGround)return false;
  if(own?.auto===AUTO.return&&range<95000)return true;
  if(lane.arrivalSlot&&range<50000&&p.along<1800)return true;
  return own?.tas>40&&p.along<0&&p.along> -18500&&Math.abs(p.right)<220&&p.height<1400;
}
function advance(lane,t,player,first,slot) {
  const inUse=protects(lane.field,player);
  if(first) {
    lane.player=player;
    lane.occupied=inUse;
    if(inUse) {
      incursion(lane,0);
      for(const a of lane.aircraft)brakingCheck(lane,a,0);
    }
  }
  if(lane.due===undefined||lane.due<=t) {
    for(;;) {
      let next=lane.aircraft[0];
      for(const a of lane.aircraft)if(due(a)<due(next))next=a;
      lane.due=due(next);
      // An analytic turn can finish a fraction of a tick before the
      // observation that accepts it. Physical occupancy on that tick
      // must win before a clearance can be applied or announced.
      if(eventTick15(lane.due)>=Math.round(t/DT))break;
      decision(lane,next,lane.due);
    }
  }
  lane.player=player;
  if(slot!==lane.arrivalSlot){
    lane.arrivalSlot=slot;
    if(slot&&!inUse)incursion(lane,t);
    lane.due=undefined;
  }
  if(inUse!==lane.occupied) {
    lane.occupied=inUse;
    if(inUse)incursion(lane,t);
    else lane.wakeUntil=t+wake;
    lane.due=undefined;
  }
  if(inUse)for(const a of lane.aircraft)brakingCheck(lane,a,t);
  if(lane.due===undefined||lane.due<=t) {
    let earliest=Infinity;
    for(const a of lane.aircraft) {
      if(due(a)<=t)decision(lane,a,due(a));
      earliest=Math.min(earliest,due(a));
    }
    lane.due=earliest;
  }
}

export class AirportTraffic15 {
  constructor() {this.reset();}
  reset() {
    this.lanes=paths.map(laneFor);
    this.t=-1;
  }
  sample(t,own) {
    if(!Number.isFinite(t)||t<0)throw new RangeError('Airport traffic needs non-negative flight seconds');
    t=Math.round(t/DT)*DT;
    if(t<this.t)this.reset();
    const out=[];
    for(const lane of this.lanes) {
      const player=own===undefined&&this.t>=0?lane.player:projected15(lane.field,own);
      const slot=own===undefined&&this.t>=0?lane.arrivalSlot:slot19(lane,own,player);
      advance(lane,t,player,this.t<0,slot);
      for(const a of lane.aircraft){
        const row=toSite15(lane.field,a,position(a,t));
        row.clearance=clearance15(a,row.phase);
        row.attempt=a.attempt;
        row.eta=a.next==='duration'?eventTick15(a.at)*DT:null;
        row.direction=direction(row.phase);
        out.push(row);
      }
    }
    this.t=t;
    return out;
  }
  // Lookahead uses a private copy. Geometry and immutable path segments
  // are shared, decisions and departure queues cannot be shared.
  // Store the choice and its initial condition. Curves are executable
  // functions, rebuilt against the same published paths on a new timeline.
  capture31(){
    return {t:this.t, lanes:this.lanes.map(({field,aircraft,...lane})=>({...lane,
      aircraft:aircraft.map(({path,branch,...a})=>({...a,curve:!branch?null:
        a.mode==='missed'?'climb':a.mode==='restart'?'restart':'brake',departing:branch?.departing}))}))};
  }
  restore31(data){
    this.reset();this.t=data.t;
    if(data.lanes.length!==this.lanes.length)throw Error('Runway count');
    this.lanes.forEach((lane,i)=>{
      const {aircraft,...rest}=data.lanes[i];
      if(lane.aircraft.length!==aircraft.length)throw Error('Roster changed');
      for(const key of Object.keys(lane))if(key!=='field'&&key!=='aircraft')lane[key]=rest[key];
      lane.due=rest.due;
      lane.aircraft.forEach((a,j)=>{
        const {curve,departing,...state}=aircraft[j];
        if(a.id!==state.id||a.track!==state.track)throw Error('Aircraft changed');
        Object.assign(a,state);
        if(!curve)return;
        if(curve==='climb')a.branch=climb15(a.path,a.origin31,true);
        else{
          const brake=brake15(a.origin31);
          brake.departing=curve==='restart'?a.departing31:departing;
          a.branch=curve==='restart'?restart15(a.path,brake):brake;
        }
        if(!a.branch)throw Error('Airport route changed');
      })
    });
  }
  preview(t,own) {
    const copy=Object.create(AirportTraffic15.prototype);
    copy.t=this.t;
    copy.lanes=this.lanes.map(l=>({...l,messages:l.messages.slice(),aircraft:l.aircraft.map(a=>({...a}))}));
    return copy.sample(t,own);
  }
  events(limit=12) {return messages15(this.lanes,limit);}
  runwayStatus(id='17C') {
    const lane=this.lanes.find(l=>l.field.id===id||l.field.back===id);
    if(!lane)return null;
    const {field,occupied,wakeUntil,busyUntil,landing}=lane;
    const inbound=lane.aircraft.find(a=>a.next==='duration');
    const traffic=lane.aircraft.find(a=>{
      const p=position(a,Math.max(0,this.t));
      return Math.abs(p.x)<field.half+75&&p.z<20&&p.s> -50&&p.s<field.length+50;
    });
    return {runway:field.id+'/'+field.back,occupied:occupied||!!traffic,
      player:occupied,arrivalSlot:lane.arrivalSlot,traffic:traffic?.id??null,stopped:lane.stopped,
      blocked:waitingFor(lane,this.t)||!!inbound||!!traffic,
      wakeUntil:Math.max(0,wakeUntil),reservedUntil:Math.max(0,busyUntil),
      approach:inbound?.id??null,touchdown:inbound?eventTick15(landing)*DT:null};
  }
}

function direction(phase) {
  switch(phase){
    case 'holding':case 'base':case 'downwind':case 'final':case 'flare':return 'arrival';
    case 'go-around':case 'lineup':case 'roll':case 'climb':case 'crosswind':return 'departure';
    default:return 'surface';
  }
}
