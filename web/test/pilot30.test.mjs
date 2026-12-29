// A thin non-DOM host. The dispatch, 17C departure, ATC, Ring Line, house,
// pedestrian, stores and both flight engines are the shipped implementations.
import test from 'node:test';
import assert from 'node:assert/strict';
import {resolve,dirname} from 'node:path';
import {built,vessel} from './city-guard-flight.mjs';
import {START} from '../src/core.js';
import {SCENE} from '../src/scenes-cards.js';
import {mountSurface17} from '../src/surface17.js';
import {Traffic15} from '../src/traffic15.js';
import {Freight18,freightRails18} from '../src/freight18.js';
import {lineBoxes26,withLine26} from '../src/line26-plan.js';
import {Line26} from '../src/line26.js';
import {CityGuard} from '../src/city-guard.js';
import {DfwGuard} from '../src/dfw-guard.js';
import {makeAirspace} from '../src/airspace.js';
import {Standing} from '../src/earth-standing.js';
import {noiseBlocks} from '../src/earth-noise.js';
import {Homecoming27} from '../src/homecoming27.js';
import {Ledger27,stamp27} from '../src/registry27.js';
import {District24} from '../src/district24.js';
import {validBranch29} from '../src/branch29.js';
import {WalkCore} from '../src/walk-core.js';
import {LandTeller,withDeck} from '../src/walk-land.js';
import {OpenSolids} from '../src/ground-solid.js';
import {withVisit} from '../src/visit-walk.js';
import {withHold27} from '../src/clear27-deck.js';
import {withClearance26} from '../src/clearance26.js';
import {FlightTape08} from '../src/flight-tape08.js';

const homeKey='runway-to-ring.home.v24',regular='runway-to-ring.dispatch.v27';
function memory(){
  const db=new Map();
  return {db,getItem:k=>db.get(k)??null,setItem(k,x){
    if(this.full)throw Error('Quota');
    db.set(k,x)
  },removeItem:k=>db.delete(k),primary:()=>[db.get(regular),db.get(homeKey)]}
}
let terrain;
async function host(disk=memory(),plain=false){
  const core=await vessel(plain?resolve(dirname(built),'orbit_core_plain.js'):built);
  if(plain)core.note='plain';
  const depot=mountSurface17(core),city=new CityGuard(),traffic=city.traffic15=new Traffic15(true);
  const c={core,cityGuard:city,traffic15:traffic,state:{},ring:{air:true},VIEWS:['chase','cockpit'],
    input:{commands:[],held:new Set(),hands:{}},front:{home(){this.first=true},leave(){this.first=false}},
    command(id){assert.equal(id,'scene-runway');core.reset();core.m._oc_scene(SCENE.runway);core.enableSurface17();core.read()}};
  city.world=makeAirspace({plain,traffic:traffic.stationTracks,rails18:[...lineBoxes26,...freightRails18()]});
  if(!terrain){terrain=new Standing({},[START.lat,START.lon]);terrain.set(noiseBlocks(64),1,2600)}
  city.dfw=new DfwGuard(terrain,{plain,traffic:traffic.airportTracks});
  c.port17={d:depot};c.port17.freight=depot.freight=new Freight18(c,c.port17);
  const clips=[];
  const tape=core.recorder=new FlightTape08(c,x=>clips.push(x.id),30);
  const v={on:false,ctx26:c},line=new Line26(),store=()=>disk;
  const j=c.journey26={line,entered(){this.away=null},route:null,page:0};
  const h=c.home24={active:false,pass:{async load(){}},open(where){
    const a=this.area=new District24(undefined,store);
    c.ferry27.branch.bind(a);a.read();
    if(where!=='resume')assert.ok(a.goto(where,true));
    this.active=true;this.paused=false;
    return true
  },resume(){this.paused=false},interrupt(){
    if(!this.paused)this.keep();
    this.paused=true
  },keep(){
    const f=c.ferry27;
    if(f.ready||f.rebuilding||f.retired)return;
    f.keep();this.area.save()
  },close(through=false){
    if(!this.active)return;
    this.keep();this.active=false;
    j.away=through?this.area:null
  }};
  c.walk={v,ringLine:{active:false},start(place){
    const wc=v.core=new WalkCore(core.m);
    if(wc.refusal(place))return false;
    wc.reset(place);
    const plan=withHold27(withClearance26(withLine26(withVisit(withDeck(new OpenSolids()))),wc,null,c),c);
    Object.assign(v,{land:new LandTeller(wc,plan),on:true,look:{heading:0,pitch:0},warp:1});
    return true
  },stop(){line.stop(v);v.on=false;j.away?.save();j.away=null}};
  const f=c.ferry27=new Homecoming27(c);
  f.ledger=new Ledger27(store);
  return {p:f.branch.pilot,c,core,f,b:f.branch,disk,h,v,j,line,clips,tape,depot}
}

function advance(o,n){
  const {f,h}=o;
  for(let i=0;i<n;i++){
    if(!f.next())assert.fail(f.d.issue);
    h.area.step(.02);
    if(f.d.tick%50===0)f.branch.observe(f.d.tick)
  }
}
function photo(o){
  const id='picture-000001',f=o.f;
  const row={kind:'photo',id,stamp:f.d.id,seconds:f.time,branch:o.b.capture(id)};
  assert.ok(validBranch29(row),JSON.stringify(o.b.issue+' / '+f.ledger.issue));
  o.h.interrupt();return row
}
function replay(o){
  const {f}=o;
  for(let i=0;f.rebuilding&&i<20000;i++)f.catchUp();
  assert.ok(f.loaded&&!f.retired&&!f.rebuilding&&!f.d.failed,f.reason+' / '+f.d.issue);
  assert.ok(o.h.paused||o.j.paused);
  return f.ledger.open
}
function launch(o){
  assert.ok(o.f.start('scenic'));
  assert.ok(o.f.call(),o.f.reason)
}


import {PilotLog30,decodeLog30,pilotSlots30,PilotLedger30} from '../src/pilot30-log.js';
function pilotReady(o){
  for(let i=0;o.f.rebuilding&&i<20000;i++)o.f.catchUp();
  assert.ok(o.p.ready&&!o.f.retired&&!o.f.rebuilding&&!o.f.d.failed,
    [o.p.issue,o.f.reason,o.f.d?.issue,o.p.at,o.p.tick].join('/'));
  assert.ok(o.p.paused&&!o.h.active);
  assert.equal(o.c.state.view,1)
}
function fly(o,n){
  for(let i=0;i<n&&!o.p.done;i++)if(!o.p.step())assert.fail([o.p.issue,o.p.tick,o.p.status,o.f.ledger.issue].join('/'))
}
test('lossless controller samples and same-tick switch actions',()=>{
 const j=new PilotLog30(),sent=[];
 for(let i=0;i<401;i++){
   if(i%90===0){assert.ok(j.mode(i,'hands'));j.clearHands();sent.push([i,'hands',null])}
   const s={throttle:i/401,gear:i>200,brake:+(i===0),tx:0,ty:0,tz:0,pitch:Math.sin(i*.001),roll:Math.cos(i),yaw:0};
   assert.ok(j.record(i,s));sent.push([i,null,s])
 }
 assert.ok(j.record(38000,sent.at(-1)[2]));
 assert.ok(j.mode(90000,'tv'));sent.push([90000,'tv',null]);
 const read=[];assert.ok(decodeLog30(j.text,90000,(...v)=>read.push(v)));
 assert.deepEqual(read,sent);
 assert.equal(decodeLog30(j.text,100),false);
 assert.equal(decodeLog30(j.text.slice(0,-1),90000),false);
 assert.equal(decodeLog30(j.text+'x',90000),false)
});
test('Web 30 transfers a verified launch, flies by hand, reloads and recovers the original',async()=>{
 const o=await host(),{c,p,core,disk,f}=o;launch(o);advance(o,1250);
 const row=photo(o),old=disk.primary(),original=stamp27(core);
 assert.deepEqual(p.points(row).map(q=>q.key),['near','launch','shutter']);
 const trace=[];c.pilotHost30={ready(q){trace.push(['ready',q.tick])},observe(q,replay){trace.push([replay,q.tick])},left(q){trace.push(['left',q.tick])}};
 assert.ok(p.start(row,'launch','Fly by hand'),p.issue);pilotReady(o);
 assert.equal(p.tick,0);assert.equal(p.shot,1250);assert.equal(core.recorder,null);
 assert.equal(core.s.auto,0);assert.equal(core.guard.on,1);
 assert.equal(p.hands.throttle,0);assert.equal(p.hands.brake,1);
 assert.ok(!p.step());assert.ok(p.play());
 p.hands.brake=0;p.hands.throttle=1;
 fly(o,475);assert.ok(core.s.tas>1);assert.ok(p.pause());
 const target=stamp27(core),slot=p.active.id;
 assert.deepEqual(disk.primary(),old);
 const z=await host(disk);z.h.open('pool');z.h.paused=true;
 assert.ok(z.p.resume(slot),z.p.issue);pilotReady(z);
 assert.deepEqual(stamp27(z.core),target);assert.equal(z.p.hands.throttle,1);
 assert.ok(!p.play());assert.equal(p.issue,'changed');
 assert.ok(z.p.retry(5));pilotReady(z);
 assert.equal(z.p.tick,225);assert.equal(z.p.attempt,2);
 assert.equal(z.p.previous.tick,475);assert.equal(z.p.previous.hash,target.hash);
 assert.ok(z.p.play());z.p.hands.throttle=.15;fly(z,250);
 assert.notEqual(z.core.hash(),target.hash);
 assert.ok(z.p.pause());assert.ok(z.p.original());replay(z);
 assert.deepEqual(stamp27(z.core),original);
 assert.deepEqual(disk.primary(),old);assert.equal(z.p.active,null);
 assert.deepEqual(trace.slice(0,3),[[true,0],['ready',0],[false,1]]);
});

test('Photograph at Riviera → manual pilot near the shutter → alternate path → original',async t=>{
 const o=await host(),{c,p,core,disk,f}=o;
 launch(o);advance(o,85081);const row=photo(o);
 const original=stamp27(core),old=disk.primary();
 t.diagnostic(JSON.stringify({points:p.points(row),position:core.deck.sectorS,height:core.deck.height,bytes:JSON.stringify(row).length}));
 assert.deepEqual(p.points(row).map(q=>q.key),['near','prior','launch','orbit','rendezvous','shutter']);
 assert.equal(row.branch.pilot30[0].data.state.tick,85081);
 assert.ok(p.start(row,'near','The view from here'),p.issue);pilotReady(o);
 assert.equal(p.tick,84550);assert.equal(p.handoff.hash,row.branch.points[1].data.state.hash);
 assert.equal(core.s.auto,0);assert.equal(core.s.sas,5);
 assert.equal(core.guard.on,1);assert.equal(core.recorder,null);
 const begin={throttle:core.s.throttle,lever:p.hands.throttle,position:core.deck.sectorS,height:core.deck.height};
 const before=core.s.prop;assert.ok(p.play());
 p.hands.roll=.14;p.hands.throttle=.68;
 fly(o,110);p.hands.roll=0;p.hands.throttle=.5;
 fly(o,p.shot-p.tick);
 const changed=stamp27(core);
 t.diagnostic(JSON.stringify({begin,changed,events:p.events,position:core.deck.sectorS,height:core.deck.height}));
 assert.equal(changed.tick,original.tick);assert.notEqual(original.hash,changed.hash);
 assert.ok(changed.prop<before);assert.ok(!core.s.crashed&&!c.cityGuard.hit);
 assert.equal(p.events.filter(q=>q.kind==='shutter').length,1);
 assert.ok(p.pause());
 const id=p.active.id;
 assert.deepEqual(disk.primary(),old);
 const z=await host(disk);z.h.open('pool');z.h.paused=true;
 assert.ok(z.p.resume(id,p.active.serial));pilotReady(z);
 assert.deepEqual(stamp27(z.core),changed);assert.equal(z.p.tick,z.p.shot);
 assert.equal(z.p.events.filter(x=>x.kind==='shutter').length,1);
 assert.ok(z.p.original());replay(z);
 assert.deepEqual(stamp27(z.core),original);
 assert.deepEqual(disk.primary(),old);
 assert.equal(z.core.recorder,z.tape);
 assert.ok(z.h.area.swimming>.7);assert.deepEqual(z.clips,[]);
 // The tower had already protected the corridor before the cold save.
 // A new shot still has the real launch and point at shutter, without
 // presenting the first resumed tick as a new historical rendezvous.
 assert.ok(z.f.d.tower.protected);advance(z,1);
 const fresh=photo(z);
 assert.deepEqual(z.p.points(fresh).map(q=>q.key),['launch','shutter']);
 assert.deepEqual(z.disk.primary(),old);
});

test('A real DFW impact before the shutter can be reviewed and retried with Guard armed',async t=>{
 const o=await host(),{c,p,f,core,disk}=o;launch(o);advance(o,1450);
 const row=photo(o),before=disk.primary(),stamp=stamp27(core);
 assert.ok(p.start(row,'near','Short attempt'));pilotReady(o);
 assert.equal(p.tick,950);assert.ok(p.command('guard'));assert.equal(core.guard.on,0);
 assert.ok(p.play());p.hands.brake=0;p.hands.throttle=1;
 fly(o,301);Object.assign(p.hands,{yaw:1,pitch:-1,roll:1});fly(o,300);
 assert.equal(p.status,'crashed');assert.ok(!core.guard.on&&core.s.crashed);
 assert.ok(p.tick<p.shot);assert.equal(p.events.at(-1).kind,'impact');
 assert.ok(!p.events.some(e=>e.kind==='shutter'));
 assert.ok(p.done&&p.paused&&!p.play()&&!p.step());
 const lost=p.summary();
 const z=await host(disk);z.h.open('pool');z.h.paused=true;
 assert.ok(z.p.resume(p.active.id,p.active.serial));pilotReady(z);
 assert.deepEqual(z.p.summary(),lost);assert.deepEqual(z.p.events,p.events);
 assert.ok(z.p.retry(5));pilotReady(z);assert.equal(z.p.tick,lost.tick-250);
 assert.deepEqual(z.p.previous,lost);
 assert.equal(z.core.guard.on,0);assert.ok(z.p.command('guard'));
 assert.equal(z.core.guard.on,1);assert.ok(z.p.play());
 Object.assign(z.p.hands,{brake:1,throttle:0});fly(z,250);
 assert.equal(z.p.status,'flying');assert.equal(z.p.tick,lost.tick);
 assert.equal(z.core.s.crashed,0);assert.ok(z.core.s.tas<core.s.tas);
 assert.equal(z.f.d.tower.arrival,'none');
 assert.equal(z.p.guardCount,0);
 const recovered=z.p.summary();assert.ok(z.p.pause());
 const y=await host(disk);y.h.open('pool');y.h.paused=true;
 assert.ok(y.p.resume(z.p.active.id,z.p.active.serial));pilotReady(y);
 assert.deepEqual(y.p.summary(),recovered);assert.deepEqual(y.p.previous,lost);
 assert.ok(y.p.original());replay(y);
 assert.deepEqual(stamp27(y.core),stamp);assert.deepEqual(y.disk.primary(),before);
 t.diagnostic(JSON.stringify({lost,recovered}))
});
test('Alternate slots refuse stale tabs, damaged records, capacity overflow and unknown milestones',async()=>{
 const o=await host(),{c,p,disk}=o;launch(o);advance(o,315);
 const row=photo(o),parent=disk.primary();
 assert.equal(p.start(row,'near','First'),false);
 assert.equal(p.start({...row,stamp:'01-foreign'},'launch','First'),false);
 const bad=structuredClone(row);bad.branch.pilot30[0].data.state.hash++;
 assert.equal(p.start(bad,'shutter','First'),false);
 assert.equal(p.start(row,'launch','\u202e'),false);
 disk.full=true;assert.ok(!p.start(row,'launch','Full'));assert.equal(p.issue,'storage');disk.full=false;
 for(const name of ['First','第二次','Tercero']){
   assert.ok(p.start(row,'shutter',name));pilotReady(o);
   assert.equal(p.tick,row.branch.shot);assert.ok(!p.remove(p.active.id,true));
   assert.ok(p.original());replay(o);
   assert.ok(!p.start(row,'shutter',name));assert.equal(p.issue,'badName')
 }
 assert.equal(p.slots().length,3);assert.ok(!p.start(row,'launch','Fourth'));assert.equal(p.issue,'full');
 const [s]=p.slots();assert.ok(!p.resume(s.id,s.serial-1));assert.ok(!p.remove(s.id,true,s.serial+1));
 const full=disk.db.get(pilotSlots30[0]);
 disk.db.set(pilotSlots30[0],disk.db.get(pilotSlots30[1]));
 assert.ok(!p.resume(s.id));assert.equal(p.slots()[0].status,'invalid');
 disk.db.set(pilotSlots30[0],full.slice(0,-4));assert.equal(p.slots()[0].status,'invalid');
 disk.db.set(pilotSlots30[0],full);assert.ok(p.resume(s.id));pilotReady(o);
 const stale=new PilotLedger30(()=>disk,pilotSlots30[0]);
 assert.ok(p.play());fly(o,22);assert.ok(p.pause());assert.ok(!stale.write(stale.open));
 assert.equal(stale.issue,'otherTab');
 assert.deepEqual(disk.primary(),parent);
 assert.ok(p.original());replay(o);assert.ok(!p.remove(s.id));assert.ok(p.remove(s.id,true));
 assert.equal(p.slots().length,2);
});
test('Legacy photo keeps all observed earlier choices, with no invented exact instant',async()=>{
 const o=await host();launch(o);advance(o,643);const row=photo(o);
 const {check29}=await import('../src/branch29-record.js');
 const {pilot30,sum,...legacy}=row.branch;
 row.branch={...legacy,sum:check29(legacy)};
 assert.ok(validBranch29(row));assert.deepEqual(o.p.points(row).map(q=>q.key),['near','launch']);
 assert.equal(o.p.start(row,'shutter','Fake clock'),false);
 assert.ok(o.p.start(row,'near','Compatible'));pilotReady(o);
 assert.equal(o.p.tick,100)
});
test('Portable pilot mode, recovered switch commands and control ownership',async()=>{
 const o=await host(memory(),true),{p,disk}=o;launch(o);advance(o,885);
 const row=photo(o),before=disk.primary();assert.ok(p.start(row,'near','Portable'));pilotReady(o);
 assert.ok(p.play());
 p.hands.throttle=.8;p.hands.brake=0;fly(o,30);
 for(const k of ['tv','tv','hands','runL','cutL','tieOpen','runL','tieAuto','guard','guard','hold']){
   p.command(k);fly(o,19)
 }
 p.command('cutR');p.command('runR');assert.ok(p.pause());
 const stamp=stamp27(o.core),id=p.active.id;
 const z=await host(disk,true);z.h.open('pool');z.h.paused=true;
 assert.ok(z.p.resume(id));pilotReady(z);
 assert.deepEqual(stamp27(z.core),stamp);assert.deepEqual(z.p.events,p.events);
 assert.ok(z.p.original());replay(z);assert.deepEqual(z.disk.primary(),before);
 const wasm=await host(disk);wasm.h.open('pool');wasm.h.paused=true;
 assert.equal(wasm.p.resume(id),false);assert.equal(wasm.p.issue,'engine')
});

test('Pending latches resume without moving the airframe, held axes never do',async()=>{
 const o=await host(),{c,p,disk}=o;launch(o);advance(o,605);const row=photo(o);
 const old=disk.primary();assert.ok(p.start(row,'near','Held controls'));pilotReady(o);
 const physical=stamp27(o.core);
 Object.assign(p.hands,{pitch:.9,roll:-.9,tx:.77,ty:.8,tz:-.9,throttle:.674,gear:false,brake:.3});
 assert.ok(p.pause());assert.deepEqual(stamp27(o.core),physical);
 const z=await host(disk);z.h.open('pool');z.h.paused=true;
 assert.ok(z.p.resume(p.active.id,p.active.serial));pilotReady(z);
 assert.deepEqual(stamp27(z.core),physical);
 assert.deepEqual(z.p.hands,{pitch:0,yaw:0,roll:0,tx:0,ty:0,tz:0,throttle:.674,gear:false,brake:.3});
 assert.ok(z.p.play());const now=z.p.tick;
 assert.equal(z.p.step({...z.p.hands,pitch:Infinity}),false);assert.equal(z.p.tick,now);assert.ok(z.p.paused);
 assert.deepEqual(disk.primary(),old);
 assert.ok(z.p.play());fly(z,8);const checkpoint=disk.db.get(pilotSlots30[0]);
 disk.full=true;assert.equal(z.p.pause(),false);assert.equal(z.p.issue,'storage');
 assert.equal(disk.db.get(pilotSlots30[0]),checkpoint);assert.deepEqual(disk.primary(),old);
 disk.full=false;assert.ok(z.p.pause());assert.notEqual(disk.db.get(pilotSlots30[0]),checkpoint);
 const protectedVisit=disk.db.get(regular)+' ';disk.db.set(regular,protectedVisit);
 assert.ok(!z.p.original());assert.equal(z.p.issue,'changed');
 assert.ok(z.p.original(false,true));assert.ok(z.c.front.first);
 assert.equal(disk.db.get(regular),protectedVisit);assert.equal(disk.db.get(homeKey),old[1])
});
test('Retry verifies the tower and delivery state at the actual target, before claiming the slot',async()=>{
 const o=await host(),{p,disk}=o;launch(o);advance(o,560);const row=photo(o),old=disk.primary();
 assert.ok(p.start(row,'near','Verify'));pilotReady(o);assert.ok(p.play());
 fly(o,301);assert.ok(p.pause());
 const slot=disk.db.get(pilotSlots30[0]);assert.ok(p.retry(5));
 p.rewind.world^=1;while(p.rebuilding)o.f.catchUp();
 assert.equal(p.issue,'checkpoint');assert.ok(!p.ready&&!p.play());
 assert.equal(disk.db.get(pilotSlots30[0]),slot);assert.deepEqual(disk.primary(),old);
 assert.ok(p.original());replay(o);assert.deepEqual(disk.primary(),old)
});

test('Replay with Guard repeats the same requests up to the old impact. Real terrain and physics decide the result',async t=>{
 const o=await host(),{p,disk,core}=o;launch(o);advance(o,2850);const row=photo(o),old=disk.primary();
 assert.ok(p.start(row,'near','Descent'));pilotReady(o);
 assert.ok(!p.retryGuard(5));assert.ok(p.play());
 assert.equal(p.at,2350);
 assert.ok(p.command('guard'));assert.equal(core.guard.on,0);
 Object.assign(p.hands,{pitch:-1,throttle:.1});fly(o,294);p.hands.pitch=0;fly(o,450);
 const lost=p.summary();assert.equal(lost.status,'crashed');assert.equal(lost.tick,2699);
 assert.ok(p.retryGuard(5));pilotReady(o);
 const held=p.summary();assert.equal(held.tick,lost.tick);assert.equal(held.status,'flying');
 assert.ok(held.guardCount===1&&core.guard.flying&&held.guardTick===2634&&held.burn>lost.burn);
 assert.deepEqual(p.previous,lost);assert.deepEqual(p.guardTrial,{from:2449,target:2699,at:2699,armed:true,wasArmed:false});
 const z=await host(disk);z.h.open('pool');z.h.paused=true;
 assert.ok(z.p.resume(p.active.id,p.active.serial));pilotReady(z);
 assert.deepEqual(z.p.summary(),held);assert.deepEqual(z.p.guardTrial,p.guardTrial);
 assert.deepEqual(z.p.previous,lost);assert.deepEqual(z.p.events,p.events);
 assert.ok(z.p.retry('guard'));pilotReady(z);
 assert.equal(z.p.tick,held.guardTick-50);assert.equal(z.p.attempt,3);assert.equal(z.p.guardTrial,null);
 assert.deepEqual(z.p.previous,held);
 assert.ok(z.p.original());replay(z);assert.deepEqual(z.disk.primary(),old);
 t.diagnostic(JSON.stringify({lost,held,guardTest:p.guardTrial}))
});
test('A second try with Guard already on can have the same outcome after the shutter',async()=>{
 const o=await host(),{p,disk,core,c}=o;launch(o);advance(o,561);
 const row=photo(o),old=disk.primary(),exposures=[];
 c.pilotHost30={observe(p,building){if(p.tick===p.shot)exposures.push([p.attempt,p.active.id,p.tick,building])}};
 assert.ok(p.start(row,'near','Later'));pilotReady(o);assert.ok(p.play());
 const id=p.active.id;Object.assign(p.hands,{throttle:.8123,brake:0});fly(o,820);
 const before=stamp27(core);assert.ok(p.pause());
 assert.ok(p.retryGuard(5));pilotReady(o);
 assert.equal(p.attempt,2);assert.deepEqual(stamp27(core),before);assert.ok(p.guardTrial.wasArmed);
 assert.ok(p.guardTrial.from>p.shot);
 assert.deepEqual(exposures,[[1,id,561,false],[2,id,561,true]]);
 assert.ok(p.retry(5));pilotReady(o);assert.equal(p.tick,before.tick-250);
 assert.equal(p.attempt,3);assert.equal(p.guardTrial,null);
 assert.deepEqual(exposures.at(-1),[3,id,561,true]);assert.equal(exposures.length,3);
 assert.ok(p.original());replay(o);assert.deepEqual(disk.primary(),old)
});

test('An XR transfer can retain the old room briefly without allowing a late cross-write',async()=>{
 const o=await host(),{c,b,p,h,disk,f}=o;launch(o);advance(o,690);
 const row=photo(o),original=disk.primary(),realRoom=h.area;
 c.xr={active:true,neutral(){},cancelViewPress(){}};
 const close=h.close.bind(h),late=[];
 h.close=through=>{
   const stage=h.area;
   close(through);
   if(through&&stage){
     // Mirror a deferred save from the journey object after ownership moved.
     late.push(stage);
     stage.s.water=!stage.s.water;
     stage.save()
   }
 };
 assert.ok(p.start(row,'near','First pilot'));
 assert.equal(late[0],realRoom);assert.ok(realRoom.storage()!==disk);
 pilotReady(o);assert.deepEqual(disk.primary(),original);
 const privateOne=realRoom.storage();
 assert.ok(p.original());replay(o);assert.deepEqual(disk.primary(),original);
 assert.equal(h.area.storage(),disk);
 assert.ok(b.start(row,'launch','Next visitor'));
 assert.ok(b.privateHome!==privateOne&&realRoom.storage()===privateOne);
 const next=b.privateHome.getItem(homeKey);realRoom.save();
 assert.equal(b.privateHome.getItem(homeKey),next);
 replay(o);assert.ok(b.original());replay(o);
 assert.deepEqual(disk.primary(),original);
 assert.equal(h.area.storage(),disk);assert.ok(!f.retired)
});
