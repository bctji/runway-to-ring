// Web 27. One dispatch, on the accepted flight clock. The tower can
// refuse the next operation. It cannot fly, move or remove a vehicle.
import {DT,PH,RING} from './core.js';
import {clear17C,departure27,station27} from './clear27-world.js';

const finite=Number.isFinite;
// Leave room for an already committed local approach (80 s) or lift
// (62 s) to finish. The 5.5 km buffer is 100 s even at 55 m/s closure.
// At the inner gate the actual actors must have cleared, whatever the ETA.
const protect=s=>s.ringRange<=12000;
const terminal=s=>s.ringRange<=6500;

export function supported27(c){
  const {s,deck:d,ground17:g,systems:h}=c;
  return s.crashed===0&&d?.onDeck===1&&d.pad===1&&d.tdPad===1&&d.tdVerdict===1&&
    Math.hypot(d.sectorS,d.c)<=RING.deck.padRadius&&Math.hypot(d.along,d.across)<.1&&
    Math.abs(d.vertical)<.05&&s.gear===1&&s.auto===0&&s.throttle===0&&
    g?.reason===0&&g.wheels?.length===3&&g.wheels.every(w=>finite(w.load)&&w.load>500)&&
    h?.legs?.length===3&&h.legs.every(q=>q.valid&&q.locked);
}

export class Tower27 {
  constructor(ctx){
    this.ctx=ctx;
    this.core=ctx.core;
    this.generation=ctx.core.depot17?.generation;
    this.traffic=ctx.traffic15;
    this.station=this.traffic?.station;
    this.tick=-1;
    this.events=[];
    this.stable=0;
    this.reason='';
    this.arrival='none';
    this.departed=this.runwayClear=this.transfer=this.cleared=this.protected=false;
    this.occupied=this.disposed=false;
    // Only a new entry can be held. An aircraft that already left its
    // fix owns the path until observed clear, even if it loses power.
    this.reserve=(q)=>this.protected&&!this.disposed&&this.station.flights===this.roster&&
      (!!q.wait||q.age<.001||q.age>=80);
  }
  note(type,reason=''){
    const last=this.events.at(-1);
    if(last?.type===type&&last.reason===reason)return;
    this.events.push({tick:this.tick,type,reason});
  }
  status(){
    return {tick:this.tick,reason:this.reason,ok:!this.reason,arrival:this.arrival,
      occupied:this.occupied,runwayClear:this.runwayClear,protected:this.protected,stable:this.stable};
  }
  release(){
    if(this.station?.reserve27===this.reserve)this.station.reserve27=null;
    this.protected=false;
  }
  dispose(){
    this.release();this.disposed=true;
  }
  lost(reason){
    this.reason=reason;
    this.arrival='lost';
    this.note('lost',reason);
    // With no positive release the remaining traffic still holds.
    return this.status();
  }
  answer(type,reason=''){
    if(reason==='duplicate'||this.arrival==='lost'||this.arrival==='parked'||this.disposed)
      return {ok:false,tick:this.tick,reason:reason||this.reason||'duplicate'};
    this.reason=reason;
    if(reason){
      if(type==='request'||type==='final')this.arrival='hold';
      this.note(type+'-hold',reason);
    }else this.note(type);
    return {ok:!reason,reason,tick:this.tick};
  }
  signal(){
    const t=this.traffic,c=this.core,d=c.depot17;
    if(this.disposed||this.ctx.core!==c||d?.generation!==this.generation)return 'state';
    // A manual alternate can disarm Guard for a comparison without
    // changing clock authority. Only a re-armed, stable stop earns credit.
    if(c.s.crashed||c.guard?.on!==1&&!(this.manual30?.()&&c.guard?.on===0)||c.ringAir?.open!==1||this.ctx.cityGuard?.hit)return 'guard';
    if(!t?.enabled||this.ctx.traffic15!==t||!this.station||t.station!==this.station||
       !t.airportStep||!t.stationStep||!t.airport?.runwayStatus||
       !t.freight?.enabled||t.freight!==d?.freight||!Array.isArray(t.freight.actors)||
       this.departed&&(t.station.reserve27!==this.reserve||this.roster!==t.station.flights))return 'traffic';
    if(![c.s.ringRange,c.deck?.sectorS,c.deck?.c,c.deck?.height].every(finite))return 'traffic';
    return '';
  }
  stationCheck(){
    const t=this.traffic,c=this.core,f=t.freight;
    t.stationStep(c);
    if(this.station.tick!==this.tick||t.rt!==c.s.t||!Array.isArray(t.ships)||
      f.actors.length&&f.fleet?.tick!==this.tick)return 'traffic';
    const q=station27(this.ctx,terminal(c.s));
    const d=c.deck;
    const own=terminal(c.s)&&!!d.onDeck&&Math.hypot(d.sectorS,d.c)<=RING.deck.padRadius;
    const occupied=own||q.occupied||q.reason==='traffic'&&this.occupied;
    if(occupied!==this.occupied)this.note(occupied?'pad-occupied':'pad-clear');
    this.occupied=occupied;
    return q.reason;
  }
  observe(){
    if(this.disposed||this.arrival==='parked'||this.arrival==='lost')return this.status();
    const c=this.core,t=this.traffic,s=c.s,k=Math.round(s.t/DT);
    if(!Number.isSafeInteger(k)||k<0||Math.abs(k*DT-s.t)>1e-6||
       this.tick>=0&&(k<this.tick||k>this.tick+1))return this.lost('clock');
    const fresh=k!==this.tick;
    this.tick=k;
    const failure=this.signal();
    if(failure){
      if(this.departed)return this.lost(failure);
      this.reason=failure;
      return this.status();
    }
    if(!this.runwayClear){
      t.airportStep(s.t,s);
      if(this.departed){
        const block=departure27(t,s,false);
        if(block)return this.lost(block);
        if(clear17C(s)){
          this.runwayClear=true;
          this.note('runway-clear');
        }
      }
    }
    // While distant, the controller still visits every traffic decision
    // in order. No near encounter can be batched into a stale position.
    if(this.cleared&&protect(s)&&!this.protected){
      this.protected=true;
      this.note('corridor');
    }
    if(this.protected||s.ringRange<=15000||k%50===0||t.rt<0){
      const reason=this.stationCheck();
      if(this.cleared&&reason)return this.lost(reason);
    }
    if(!this.protected||!this.occupied||c.guard?.on!==1||!supported27(c))this.stable=0;
    else if(fresh)this.stable++;
    return this.status();
  }
  depart(){
    if(this.departed)return this.answer('depart','duplicate');
    this.observe();
    if(this.arrival==='lost'||this.disposed)return this.answer('depart',this.reason||'state');
    const c=this.core,t=this.traffic;
    const reason=this.signal()||(this.station.reserve27?'duplicate':'')||
      (this.stationCheck()==='traffic'?'traffic':'')||
      departure27(t,c.s,true);
    if(reason)return this.answer('depart',reason);
    this.roster=this.station.flights;
    this.station.reserve27=this.reserve;
    this.departed=true;
    return this.answer('depart');
  }
  request(){
    if(this.transfer)return this.answer('request','duplicate');
    this.observe();
    if(this.arrival==='lost'||this.disposed)return this.answer('request',this.reason||'state');
    const s=this.core.s;
    const reason=this.signal()||(!this.runwayClear||s.phase!==PH.orbit||s.ringRange>50000?'state':'')||
      this.stationCheck();
    if(reason)return this.answer('request',reason);
    this.transfer=true;
    this.arrival='transfer';
    return this.answer('request');
  }
  final(){
    if(this.cleared)return this.answer('final','duplicate');
    this.observe();
    if(this.arrival==='lost'||this.disposed)return this.answer('final',this.reason||'state');
    const s=this.core.s;
    const reason=this.signal()||(!this.transfer||s.ringRange>16000?'state':'')||this.stationCheck();
    if(reason)return this.answer('final',reason);
    this.cleared=true;
    this.arrival='cleared';
    const result=this.answer('final');
    if(protect(s)){this.protected=true;this.note('corridor');}
    return result;
  }
  park(){
    this.observe();
    if(this.arrival==='lost'||this.disposed||this.arrival==='parked')return this.answer('park',this.reason||'state');
    const reason=this.signal()||(this.core.guard?.on!==1||!this.cleared||!this.protected||this.stable<150?'state':'')||
      this.stationCheck();
    if(reason)return this.answer('park',reason);
    const result=this.answer('park');
    this.arrival='parked';
    this.release();
    return result;
  }
}
