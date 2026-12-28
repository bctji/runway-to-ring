// Web 15 · A short station log of observed operations. No speech service,
// playback clock, outside inputs or authority over a live aircraft. MIT.
import { DT } from './core.js';

export const eventTick15=t=>Math.ceil(t/DT-1e-8);

export function report15(lane,a,t,kind,role,words) {
  const runway=lane.field.id,tick=eventTick15(t);
  const seq=++lane.sequence;
  lane.messages.push({key:runway+'-'+seq,tick,t:tick*DT,id:a.id,callsign:a.callsign,
    runway,kind,role,text:a.callsign+' · '+words});
  if(lane.messages.length>64)lane.messages.shift();
}

export function messages15(lanes,limit) {
  const n=Number.isFinite(limit)?Math.min(64,Math.max(0,Math.floor(limit))):12;
  if(!n)return [];
  // The live board reads one message frequently. Only the most recent
  // tick in each runway journal can contribute, including tied events.
  if(n===1){
    let last=null;
    for(const {messages} of lanes)for(let j=messages.length-1;j>=0;j--){
      const m=messages[j];
      if(last&&m.tick<last.tick)break;
      if(!last||m.tick>last.tick||m.id>last.id)last=m;
    }
    return last?[{...last}]:[];
  }
  return lanes.flatMap(l=>l.messages).sort((a,b)=>a.tick-b.tick||a.id-b.id)
    .slice(-n).map(m=>({...m}));
}

export function statement15(lane,a,t,clear) {
  const runway=lane.field.id,action=a.next==='release'?'departure':'arrival';
  if(!clear) {
    if(a.mode!=='waiting')report15(lane,a,t,'hold','tower',
      action==='arrival'?'Hold north of '+runway:'Hold short of '+runway);
    return;
  }
  report15(lane,a,t,'clearance','tower',action==='arrival'
    ?'Cleared to land '+runway:'Line up and depart '+runway);
}

export function reply15(lane,a,t,clear) {
  const runway=lane.field.id;
  if(!clear)report15(lane,a,t,'hold','tower','Cancel clearance · '+runway+' blocked');
  else report15(lane,a,t,'readback','pilot',a.next==='release'
    ?'Cleared for takeoff '+runway:'Cleared to land '+runway);
}

export function clearance15(a,phase) {
  if(a.offer)return a.radioAt===Infinity?'Acknowledged':'Clearance issued';
  switch(phase){
    case 'holding':return 'Hold north';
    case 'hold':return 'Hold short';
    case 'final':case 'flare':return 'Cleared to land';
    case 'lineup':case 'roll':return 'Cleared for takeoff';
    case 'go-around':return 'Go around';
    case 'braking':return 'Emergency braking';
    case 'stopped':return 'Runway blocked';
    case 'exit':case 'rollout':return 'Vacate';
    case 'taxi':return 'Taxi';
    case 'parked':return 'Standby';
    default:return 'Circuit';
  }
}
