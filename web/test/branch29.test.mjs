// A thin non-DOM host. The dispatch, 17C departure, ATC, Ring Line, house,
// pedestrian, stores and both flight engines are the shipped implementations.
import test from 'node:test';
import assert from 'node:assert/strict';
import {resolve,dirname} from 'node:path';
import {built,vessel,start as sceneStart} from './city-guard-flight.mjs';
import {START} from '../src/core.js';
import {SCENE} from '../src/scenes-cards.js';
import {mountSurface17} from '../src/surface17.js';
import {Traffic15} from '../src/traffic15.js';
import {Freight18,freightRails18} from '../src/freight18.js';
import {lineBoxes26,STOPS26,withLine26} from '../src/line26-plan.js';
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
import {slots29,BranchLedger29,verified29,stores29} from '../src/branch29-record.js';
import {validPath29,restorePath29} from '../src/branch29-walk.js';
import {WalkCore,PLACE,USE} from '../src/walk-core.js';
import {walkTargets11} from '../src/xr-walk-panel11.js';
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
  const c={core,cityGuard:city,traffic15:traffic,state:{},ring:{air:true},VIEWS:['chase'],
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
  return {c,core,f,b:f.branch,disk,h,v,j,line,clips,tape,depot}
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

test('photo binding, independent names, bounded slots and no overwrite on invalid data or denied writes',async()=>{
  const o=await host(),{f,b,h,core,disk}=o;
  launch(o);advance(o,780);
  const row=photo(o),old=disk.primary(),first=stamp27(core);
  assert.deepEqual(b.points(row),[{key:'near',tick:250},{key:'launch',tick:0}]);
  assert.deepEqual(b.points({...row,branch:undefined}),[]);
  for(const patch of [{id:'picture-999'},{stamp:'01-foreign'},{seconds:20},{kind:'film'}])
    assert.equal(validBranch29({...row,...patch}),false);
  for(const field of ['stock','prop','tick','hash','hull']){
    const r=structuredClone(row);r.branch.points[0].data.state[field]++;
    assert.equal(b.start(r,'near','Test'),false)
  }
  assert.equal(b.start(row,'prior','Missing'),false);
  assert.equal(b.start(row,'near','\u202e'),false);
  disk.full=true;assert.equal(b.start(row,'near','April'),false);disk.full=false;
  assert.equal(b.issue,'storage');
  assert.deepEqual(stamp27(core),first);assert.deepEqual(disk.primary(),old);
  assert.equal(b.slots().length,0);
  for(const [i,name] of ['April','六月','Agosto'].entries()){
    assert.ok(b.start(row,i?'launch':'near',name),b.issue);
    const slot=b.active;
    assert.equal(b.start(row,'near','Busy'),false);
    assert.equal(b.remove(slot.id,true),false);
    assert.equal(f.keep(),false);
    const x=replay(o);
    assert.equal(x.state.tick,i?0:250);
    assert.equal(x.meta.source,row.stamp);assert.notEqual(x.id,row.stamp);
    assert.ok(verified29(f,x));
    assert.equal(b.capture('nested-branch'),null);
    const bad=structuredClone(x);bad.world.station[0]++;assert.equal(verified29(f,bad),false);
    assert.ok(h.area.goto('lobby'));h.area.s.hotel.lights=!h.area.s.hotel.lights;
    h.keep();
    assert.deepEqual(disk.primary(),old);
    assert.ok(b.original());replay(o);
    assert.equal(b.active,null);assert.deepEqual(disk.primary(),old);
    assert.deepEqual(stamp27(core),first);assert.ok(h.area.swimming>.7);
    assert.equal(b.start(row,'near',name),false);assert.equal(b.issue,'badName')
  }
  assert.equal(b.start(row,'near','One more'),false);assert.equal(b.issue,'full');
  const [a,z]=b.slots();assert.equal(b.slots().length,3);
  assert.ok(!b.remove(a.id,true,a.serial-1));assert.ok(!b.resume(a.id,a.serial-1));
  assert.ok(!b.remove(a.id));assert.ok(!b.remove(a.id,1));assert.ok(b.remove(a.id,true));
  assert.ok(!b.resume(a.id));assert.equal(b.slots().length,2);
  const key=slots29.find(k=>disk.db.get(k)?.includes(z.id));
  const full=disk.db.get(key);
  const cross=memory();cross.db.set(regular,full);
  assert.equal(new Ledger27(()=>cross).open,null);
  const empty=slots29.find(k=>!disk.db.has(k));
  disk.db.set(empty,full);
  const bad=b.slots().find(s=>s.status==='invalid');assert.ok(bad);
  assert.equal(b.resume(bad.id),false);assert.equal(b.remove(bad.id),false);
  assert.ok(b.remove(bad.id,true,bad.serial));assert.equal(disk.db.get(key),full);
  disk.db.set(key,full.slice(0,-4));assert.ok(!b.resume(z.id));
  assert.ok(!b.remove(z.id,true));assert.equal(disk.db.get(key),full.slice(0,-4));
  disk.db.set(key,full);
  const stale=new BranchLedger29(()=>disk,key);
  assert.ok(b.resume(z.id));replay(o);
  assert.ok(!stale.write(stale.saved));assert.equal(stale.issue,'otherTab');
  const other=new BranchLedger29(()=>disk,key);
  assert.ok(other.write(other.saved));assert.equal(f.keep(),false);
  assert.ok(f.retired&&f.gate&&f.reason==='otherTab');
  assert.deepEqual(disk.primary(),old);
  assert.ok(b.original());replay(o);assert.deepEqual(stamp27(core),first)
});

test('an interrupted or even slightly mismatched restore cannot claim a playable revision',async()=>{
  const o=await host(),{f,b,disk}=o;launch(o);advance(o,1105);
  const row=photo(o),before=disk.primary();
  assert.ok(b.start(row,'near','Afternoon'));
  const [slot]=b.slots(),text=disk.db.get(f.ledger.key);
  assert.equal(f.keep(),false);assert.equal(b.start(row,'near','Again'),false);
  f.rebuild.state.prop+=.000001;
  while(f.rebuilding)f.catchUp();
  assert.equal(f.reason,'checkpoint');assert.ok(f.gate&&f.retired&&!f.loaded);
  assert.equal(f.keep(),false);assert.equal(b.slots()[0].serial,slot.serial);
  assert.equal(disk.db.get(f.ledger.key),text);assert.deepEqual(disk.primary(),before);
  assert.ok(b.original());replay(o);assert.deepEqual(disk.primary(),before);
  assert.ok(b.resume(slot.id,slot.serial));replay(o);assert.ok(f.loaded)
});

test('portable engine, new profile and hard reload preserve one private visitor, parent bytes and exact clock',async()=>{
  const o=await host(memory(),true);
  launch(o);advance(o,602);
  const row=photo(o),old=o.disk.primary();
  assert.ok(o.b.start(row,'near','Café'));replay(o);
  o.h.area.goto('suite');advance(o,63);o.h.keep();
  const wanted=stamp27(o.core),id=o.b.active.id;
  const z=await host(o.disk,true);
  z.h.open('pool');z.h.paused=true;
  assert.ok(z.b.resume(id));replay(z);
  assert.equal(z.h.area.s.hotel.level,'suite');
  assert.deepEqual(stamp27(z.core),wanted);assert.deepEqual(z.disk.primary(),old);
  assert.ok(z.b.original());replay(z);
  assert.ok(z.h.area.swimming>.7);assert.deepEqual(z.disk.primary(),old);
  assert.equal(z.b.points(photo(z)).at(-1).key,'launch');
  const w=await host(o.disk);w.h.open('pool');w.h.paused=true;
  assert.equal(w.b.resume(id),false);assert.equal(w.b.issue,'engine')
});

test('ordinary Web 27 journal without optional branch fields still resumes, with no invented launch pose',async()=>{
  const o=await host();launch(o);advance(o,93);o.h.interrupt();
  const {base29,account29,launch29,...legacy}=o.f.ledger.open;
  assert.ok(base29&&account29&&launch29);o.disk.db.set(regular,JSON.stringify(legacy));
  const z=await host(o.disk);assert.ok(z.f.start());assert.ok(z.f.recover());replay(z);
  assert.deepEqual(stamp27(z.core),stamp27(o.core));
  assert.equal(z.b.capture('no-visitor'),null);assert.equal(z.h.area.s.time,o.h.area.s.time)
});

test('native train reload reconstructs the same pair of cars on the verified airborne journey',async()=>{
  const o=await host();launch(o);advance(o,864);
  const row=photo(o),old=o.disk.primary();
  assert.ok(o.b.start(row,'near','Line'));replay(o);
  const {c,v,j,line,f,h}=o;
  assert.ok(c.walk.start(PLACE.floor));
  h.area.goto('lobby');h.close(true);
  const p=STOPS26.riviera;
  v.land.round(p.s,p.c,Infinity);
  assert.ok(v.core.put(p.s+.15,p.c+.15));
  j.route='gateway';
  assert.ok(line.start(v,'gateway').ok);
  const n=1836;
  v.core.step(n);
  for(let i=0;i<n;i++)assert.ok(f.walkStep());
  j.away.away26(n);line.step(v,n);
  assert.ok(f.keep());const x=f.ledger.open;
  assert.ok(validPath29(x.path));assert.equal(x.path.foot.ride.tick,n);
  const z=await host(o.disk);z.h.open('pool');z.h.paused=true;
  assert.ok(z.b.resume(x.id));replay(z);
  assert.ok(z.v.on&&!z.h.active&&z.j.paused);
  assert.equal(z.line.trip.tick,n);assert.equal(z.line.destination,'gateway');
  assert.deepEqual(z.line.cars,line.cars);assert.deepEqual(z.line.pose,line.pose);
  assert.deepEqual(stamp27(z.core),stamp27(o.core));assert.deepEqual(z.disk.primary(),old);
  assert.ok(z.b.original());replay(z);
  assert.ok(!z.v.on&&z.h.active&&!z.line.active&&z.h.area.swimming>.7);
  assert.deepEqual(z.disk.primary(),old)
});

test('XR branch return is a deliberate pause-only control, disabled if tracking is uncertain',()=>{
  const target=m=>walkTargets11({branch:'After lunch',watch:false,...m}).find(q=>q.id==='original29');
  assert.ok(target({mode:'pause'}).enabled);
  assert.equal(target({mode:'pause',lock:'tracking'}).enabled,false);
  assert.equal(target({mode:'walk'}),undefined);
  assert.equal(target({mode:'pause',branch:null}),undefined)
});

test('a cold walk during wheel contact cannot install the craft before tower handback',async()=>{
  const core=await vessel(),wc=new WalkCore(core.m);
  sceneStart(core,SCENE.deck);
  for(let i=0;i<3600&&!core.deck.onDeck;i++)core.step(1);
  assert.ok(core.deck.onDeck);
  // A floor reset alone would already bind the landed hull at this point.
  assert.equal(wc.reset(PLACE.floor).craft,1);
  const line=new Line26(),starts=[];
  const ctx={core,home24:{},journey26:{line},walk:{v:{},start(place){starts.push(place);return false}}};
  const path={cars:{...line.cars},foot:{s:2626,c:63,heading:0,pitch:0,route:'gateway',outbound:true,page:0}};
  assert.ok(validPath29(path));
  assert.ok(!restorePath29({ctx,gate:true,settled:false},{away:true,path}));
  assert.deepEqual(starts,[]);
  assert.ok(!restorePath29({ctx,gate:false,settled:true},{away:true,path}));
  assert.deepEqual(starts,[PLACE.craft])
});

test('ten minutes before the real scenic pass, alternate through Pad 2, parent still flyable',async t=>{
  const o=await host(),{f,b,core,h,disk,clips,depot}=o;
  launch(o);advance(o,85081);
  const row=photo(o),old=disk.primary(),parent=stamp27(core);
  const originalFleet=depot.freight.fleet,starting=stores29(depot);
  assert.deepEqual(b.points(row),[{key:'prior',tick:55000},{key:'near',tick:84550},{key:'launch',tick:0}]);
  const {data}=row.branch.points[0];
  assert.ok(b.start(row,'prior','At the line'));replay(o);
  assert.ok(verified29(f,{...data,id:f.d.id}));
  assert.deepEqual(stamp27(core),data.state);
  assert.notEqual(core.depot17,depot);assert.equal(core.recorder,null);
  assert.notEqual(core.depot17.freight.fleet,originalFleet);
  assert.equal(core.depot17.freight.ledger,core.depot17);
  assert.ok(h.area.goto('lobby'));
  while(f.airborne&&f.d.tick<100000)advance(o,1);
  assert.ok(f.settled);assert.equal(f.d.handback.hash,2216954123);
  assert.equal(f.d.tower.stable,150);
  assert.equal(clips.length,0);
  assert.ok(f.keep());const park=stamp27(core),id=f.d.id;
  assert.equal(f.d.events.filter(e=>e.kind==='parked').length,1);
  assert.equal(f.ledger.open.status,'parked');
  advance(o,17000);assert.ok(f.keep());
  const shipment=stores29(core.depot17);
  assert.ok(shipment.received>0&&shipment.serials.tanker>0);
  assert.notDeepEqual(stores29(core.depot17),stores29(depot));
  assert.deepEqual(disk.primary(),old);assert.equal(depot.received,0);
  assert.ok(b.original());replay(o);
  assert.equal(core.depot17,depot);assert.equal(depot.freight.ledger,depot);
  assert.equal(depot.freight.fleet,originalFleet);assert.deepEqual(stores29(depot),starting);
  assert.equal(core.recorder,o.tape);assert.deepEqual(stamp27(core),parent);
  assert.ok(h.area.swimming>.7);assert.equal(f.d.id,row.stamp);
  assert.deepEqual(disk.primary(),old);
  while(f.airborne&&f.d.tick<100000)advance(o,1);
  assert.ok(f.settled);assert.deepEqual(stamp27(core),park);
  assert.deepEqual(clips,[row.stamp+'-park']);
  assert.equal(b.slots()[0].id,id);assert.equal(b.slots()[0].status,'parked');
  const z=await host(disk);z.h.open('pool');z.h.paused=true;
  assert.ok(z.b.resume(id));replay(z);
  assert.deepEqual(stores29(z.core.depot17),shipment);
  assert.equal(z.f.d.events.filter(e=>e.kind==='parked').length,1);
  assert.ok(z.c.walk.start(PLACE.craft));z.h.close(true);
  const wc=z.v.core;
  assert.equal(wc.o.use,USE.board);assert.equal(wc.o.aboard,0);
  wc.controls({fwd:0,right:0,heading:wc.o.heading,pitch:0,use:true});
  wc.step(1);assert.ok(z.f.walkStep());assert.ok(wc.o.aboard);
  assert.ok(z.b.board(z.v));
  assert.ok(z.b.active.finished&&z.f.boarded&&z.h.active&&z.h.paused);
  assert.equal(z.b.slots()[0].status,'ended');
  z.f.goMenu();assert.equal(z.b.active,null);
  z.h.open('pool');z.h.paused=true;
  assert.equal(z.b.resume(id),false);
  assert.deepEqual(stores29(z.core.depot17),starting);
  assert.deepEqual(z.clips,[]);assert.deepEqual(disk.primary(),old);
  // Reverse the order. An already serviced regular depot must not accept
  // the same shipment again on the way back from another visit.
  advance(o,17000);h.keep();
  const late=disk.primary(),cargo=stores29(core.depot17),log=structuredClone(depot.receipt);
  assert.ok(cargo.received>0&&cargo.serials.tanker>0);
  assert.ok(b.start(row,'launch','After delivery'),b.issue);replay(o);
  assert.ok(b.original());replay(o);
  assert.equal(core.depot17,depot);assert.equal(depot.freight.fleet,originalFleet);
  assert.deepEqual(stores29(depot),cargo);assert.deepEqual(depot.receipt,log);
  assert.deepEqual(disk.primary(),late);assert.deepEqual(clips,[row.stamp+'-park']);
  t.diagnostic(JSON.stringify({photo:row.branch.shot,earlier:data.state,park,bytes:JSON.stringify(row.branch).length}))
});
