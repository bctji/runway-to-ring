// Exercise the live traffic controllers with explicit own-ship observations.
// The integrated pilot tests fly the aircraft. No scene or graphics required.
import test from 'node:test';
import assert from 'node:assert/strict';
import {Tower27,supported27} from '../src/clear27.js';
import {station27} from '../src/clear27-world.js';
import {DT,PH} from '../src/core.js';
import {DECK_S} from '../src/ring-land.js';
import {Traffic15} from '../src/traffic15.js';
import {Depot17} from '../src/surface17.js';
import {Freight18} from '../src/freight18.js';
import {STOPS26,journey26} from '../src/line26-plan.js';

// Starting the traffic at different hours exposes already established
// flights. All subsequent observations are one accepted interval apart.
function host(start=1500){
  let tick=Math.round(start/DT);
  const s={t:tick*DT,phase:PH.hold,onGround:1,siteE:0,siteN:0,siteU:2.9,
    crashed:0,auto:0,gear:1,throttle:0,ringRange:3400000};
  const deck={sectorS:1300,c:-12000,height:2000,along:0,across:0,vertical:0,onDeck:0};
  const d=new Depot17(),traffic=new Traffic15();
  const core={s,deck,depot17:d,guard:{on:1},ringAir:{open:1}};
  const ctx={core,traffic15:traffic,cityGuard:{hit:null}};
  d.freight=new Freight18(ctx,{d});
  const tower=new Tower27(ctx);
  tower.observe();
  const advance=(count=1)=>{
    for(let i=0;i<count;i++){
      s.t=++tick*DT;
      d.freight.step(core);
      tower.observe();
    }
    return tower.status();
  };
  const orbit=()=>{
    assert.ok(tower.depart().ok);
    Object.assign(s,{onGround:0,siteU:500000,phase:PH.orbit,ringRange:26000});
    advance();
  };
  const transfer=()=>{
    orbit();assert.ok(tower.request().ok);
    s.ringRange=15000;advance();
  };
  const final=()=>{
    transfer();assert.ok(tower.final().ok);
    s.ringRange=12000;advance();
  };
  const touchdown=()=>{
    Object.assign(s,{ringRange:4997});
    Object.assign(deck,{sectorS:.12,c:.001,height:2.95,onDeck:1,tdPad:1,pad:1,tdVerdict:1});
    core.systems={legs:Array.from({length:3},()=>({locked:true,valid:true}))};
    core.ground17={reason:0,wheels:Array.from({length:3},()=>({load:70000}))};
    advance();
  };
  return {ctx,core,s,deck,tower,traffic,station:traffic.station,airport:traffic.airport,
    advance,orbit,transfer,final,touchdown};
}

test('17C and 35C count the same occupant but still require a positive departure',()=>{
  const {airport,tower,s,advance,traffic,ctx}=host(0);
  const lane=airport.lanes.find(q=>q.field.id==='17C');
  assert.deepEqual(airport.runwayStatus('17C'),airport.runwayStatus('35C'));
  assert.equal(airport.runwayStatus().player,true);
  assert.equal(airport.runwayStatus().occupied,true);
  for(const [k,value] of [['stopped',1510],['arrivalSlot',true],['wakeUntil',10],['busyUntil',20]]){
    const saved=lane[k];lane[k]=value;
    assert.equal(tower.depart().reason,'runway');
    assert.equal(tower.departed,false);
    lane[k]=saved;
  }
  const air=traffic.air[0],save={...air};
  Object.assign(air,{e:300,n:-800,h:8,ve:-105,vn:0,vh:0});
  assert.equal(tower.depart().reason,'runway','a crossing in the next six seconds');
  traffic.air[0]=save;
  assert.ok(tower.depart().ok);
  assert.equal(tower.depart().reason,'duplicate');
  assert.equal(new Tower27(ctx).depart().reason,'duplicate');
  assert.equal(tower.request().reason,'state');
  s.onGround=0;s.siteU=153;
  assert.equal(advance().runwayClear,false,'tail still in protected volume');
  assert.equal(airport.runwayStatus().player,false);
  s.siteU=175;
  assert.equal(advance().runwayClear,true);
  assert.equal(tower.events.filter(q=>q.type==='runway-clear').length,1);
  assert.equal(airport.runwayStatus().wakeUntil,30+DT);
});

test('missing or stale observations cannot grant or silently restore authority',()=>{
  const h=host(0);
  h.traffic.enabled=false;
  assert.equal(h.tower.depart().reason,'traffic');
  h.traffic.enabled=true;
  h.core.guard.on=0;
  assert.equal(h.tower.depart().reason,'guard');
  h.core.guard.on=1;
  h.s.siteE=NaN;
  assert.equal(h.tower.depart().reason,'traffic');
  h.s.siteE=0;
  assert.ok(h.tower.depart().ok);
  h.airport.lanes.find(q=>q.field.id==='17C').stopped=1510;
  assert.equal(h.advance().arrival,'lost');
  assert.equal(h.tower.reason,'runway');
  const k=host();
  k.final();k.s.t+=2*DT;
  assert.equal(k.tower.observe().reason,'clock');
  assert.equal(k.tower.arrival,'lost');
  assert.equal(k.tower.park().ok,false);
  assert.equal(typeof k.station.reserve27,'function','missing packets cannot clear the path');
  k.tower.dispose();
  assert.equal(k.station.reserve27,null);
});

test('initial clearance, occupied stand and conflicting destination are distinct',()=>{
  const h=host();
  h.orbit();
  h.traffic.walker16={sectorS:0,c:0,height:0,along:0,across:0,vertical:0};
  assert.equal(h.tower.request().reason,'pad');
  assert.equal(h.tower.occupied,true);
  h.traffic.walker16=null;
  assert.ok(h.tower.request().ok);
  assert.equal(h.tower.request().reason,'duplicate');
  assert.equal(h.tower.arrival,'transfer');
  assert.equal(h.tower.occupied,false);
  h.s.ringRange=14999;h.advance();
  const q=h.traffic.ships[0],original=q.pad;
  q.pad=2;
  assert.equal(h.tower.final().reason,'approach','another inbound assignment, visibly empty pad');
  assert.equal(h.tower.arrival,'hold');
  assert.equal(h.tower.occupied,false);
  q.pad=original;
  assert.ok(h.tower.final().ok);
  assert.equal(h.tower.final().reason,'duplicate');
  assert.equal(h.tower.arrival,'cleared');
});

test('an established movement finishes before the next approach and lift are held',()=>{
  const h=host(1405);
  h.final();
  assert.deepEqual(h.traffic.ships.map(q=>q.phase),['climb','inbound']);
  const before=structuredClone(h.station.last);
  h.station.preview(1520,h.deck,h.s);
  assert.deepEqual(h.station.last,before);
  assert.equal(h.advance(5000).arrival,'cleared');
  assert.deepEqual(h.traffic.ships.map(q=>q.phase),['transfer','service']);
  h.s.ringRange=6000;
  const expected=h.station.preview(1616,h.deck,h.s);
  h.advance(Math.round((1616-h.s.t)/DT));
  assert.deepEqual(h.traffic.ships,expected);
  assert.deepEqual(h.traffic.ships.map(q=>q.phase),['holding','departure held']);
  assert.equal(h.tower.arrival,'cleared');
  assert.ok(h.station.events.some(e=>e.type==='supported'&&e.id===8));
  assert.ok(!h.station.events.some(e=>e.type==='go-around'));
  const held=h.traffic.ships.map(q=>[q.s,q.c,q.h]);
  h.advance(30);
  assert.deepEqual(h.traffic.ships.map(q=>[q.s,q.c,q.h]),held);
  h.tower.dispose();h.traffic.stationStep(h.core);
  h.s.t+=DT;h.traffic.stationStep(h.core);
  assert.deepEqual(h.traffic.ships.map(q=>q.phase),['inbound','climb']);
});

test('station reset invalidates a grant, and retiring an old session cannot release a new one',()=>{
  const h=host();
  h.final();
  const first=h.station.reserve27;
  h.traffic.reset();
  assert.equal(h.station.reserve27,null);
  assert.equal(h.advance().arrival,'lost');
  const next=()=>false;
  h.station.reserve27=next;
  assert.notEqual(first,next);
  h.tower.dispose();
  assert.equal(h.station.reserve27,next);
});

test('a stopped visitor on Pad 3 is overflown only with measured fin clearance',()=>{
  const h=host(1300);
  h.s.ringRange=4990;
  const q=h.traffic.ships.find(v=>v.pad===3);
  assert.equal(q.phase,'service');
  Object.assign(h.deck,{sectorS:400,c:0,height:39,along:-50,vertical:-1});
  const why=()=>station27(h.ctx,true).reason;
  assert.equal(why(),'');
  h.deck.height=31.5;
  assert.equal(why(),'approach');
  h.deck.height=39;h.deck.sectorS=490;h.deck.vertical=-5;
  assert.equal(why(),'approach','same-time prediction reaches the fin');
  h.deck.vertical=0;q.thrust=.2;
  assert.equal(why(),'approach','a moving departure retains the strip');
});

test('a wreck, a crossing booster and a missed approach remain physical, a manifest does not',()=>{
  const h=host();
  const f=h.traffic.freight.fleet;
  assert.ok(f.request('cargo'));
  const q=f.actors[0];
  const why=()=>station27(h.ctx,true).reason;
  assert.equal(why(),'');
  Object.assign(q,{visible:true,phase:'impact',damage:true,thrust:0,s:DECK_S,sectorS:0,c:0,h:9.5,
    vsAlong:0,vsAcross:0,vh:0});
  assert.equal(why(),'pad');
  Object.assign(q,{phase:'go-around',h:90,c:-160,vsAcross:40});
  assert.equal(why(),'approach');
  q.vsAcross=0;
  assert.equal(why(),'');
  q.h=NaN;
  assert.equal(why(),'traffic');
});

test('station keeps the approach through first load, a bounce and the full settled interval',()=>{
  const h=host(1604);
  h.final();
  h.s.throttle=.3;h.touchdown();
  assert.equal(h.tower.occupied,true);
  assert.equal(h.tower.park().ok,false);
  h.core.ground17.wheels[0].load=0;
  h.s.throttle=0;
  h.advance(20);
  assert.equal(h.tower.stable,0);
  h.core.ground17.wheels[0].load=50000;
  h.advance(99);
  h.deck.vertical=.15;h.advance();
  assert.equal(supported27(h.core),false);
  assert.equal(h.tower.stable,0);
  h.deck.vertical=0;
  h.advance(149);
  for(let i=0;i<10;i++)h.tower.observe();
  assert.equal(h.tower.stable,149);
  assert.equal(h.tower.park().ok,false);
  assert.equal(typeof h.station.reserve27,'function');
  assert.equal(h.traffic.ships[0].phase,'holding');
  h.advance();
  assert.equal(h.tower.park().ok,true);
  assert.equal(h.station.reserve27,null);
  assert.equal(h.tower.arrival,'parked');
  assert.equal(h.tower.occupied,true);
  assert.equal(h.tower.events.filter(e=>e.type==='pad-occupied').length,1);
  assert.ok(!h.tower.park().ok);
});

test('a late arrival conflict revokes boarding without releasing the occupied hull',()=>{
  const h=host();h.final();h.touchdown();
  h.advance(60);
  h.traffic.walker16={sectorS:90,c:0,height:12,along:0,across:0,vertical:0};
  assert.equal(h.advance().arrival,'lost');
  assert.equal(h.tower.occupied,true);
  assert.equal(h.tower.park().ok,false);
  assert.equal(typeof h.station.reserve27,'function');
});

test('people at Gateway can watch from the barrier while the low path stays protected',()=>{
  const h=host();h.final();
  h.s.ringRange=4990;
  Object.assign(h.deck,{sectorS:9,c:0,height:14,along:-6,vertical:-2.5});
  const o={s:STOPS26.gateway.s,c:63,h:.095,vs:0,vc:0,vh:0};
  h.ctx.walk={v:{on:true,core:{o}}};
  const why=()=>station27(h.ctx,true).reason;
  for(const c of [63,61,55,45.45]){
    Object.assign(o,{c,vc:-4});
    assert.equal(why(),'');
  }
  o.c=37;
  assert.equal(why(),'approach');
  o.vc=1;
  assert.equal(why(),'');
  o.c=24;
  assert.equal(why(),'approach','Gateway is eight metres along from pad centre');
  o.c=23.9;
  assert.equal(why(),'pad');
  o.s=DECK_S+3000;o.c=0;
  assert.equal(why(),'','the high approach has no ground exclusion here');
  Object.assign(h.deck,{sectorS:3100,height:180,along:-88,vertical:-4});
  o.h=172;
  assert.equal(why(),'approach','an airborne crossing at the same height');
});

test('the live Ring Line protects both cars and does not read a stale station foot or frame',()=>{
  const h=host();h.final();
  h.s.ringRange=4990;
  Object.assign(h.deck,{sectorS:9,c:0,height:14,along:-6,vertical:-2.5});
  const old={s:DECK_S,c:0,h:0,vs:0,vc:0,vh:0};
  h.ctx.walk={v:{on:true,core:{o:old}}};
  const m=journey26('riviera','gateway');
  h.ctx.journey26={line:{trip:m},rider:old,busy:true};
  for(let i=0;i<=m.ticks;i+=10){
    m.elapsed=i*DT;
    assert.equal(station27(h.ctx,true).reason,'','car tick '+i);
  }
  m.held=true;m.elapsed=0;
  Object.assign(h.deck,{sectorS:8,c:62,height:11,along:0,vertical:0});
  assert.equal(station27(h.ctx,true).reason,'approach','empty car at Gateway');
  m.elapsed=m.duration;
  assert.equal(station27(h.ctx,true).reason,'approach','passenger car at Gateway');
  h.ctx.journey26.line.trip=null;
  h.ctx.journey26.rider={...old,c:200};
  assert.equal(station27(h.ctx,true).reason,'');
});
