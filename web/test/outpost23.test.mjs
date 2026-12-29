// One expedition, one pilot and one site. The controls, tab and storage are
// stand-ins. The lunar ephemeris, suit, plant and all save checks run live. MIT.
import test from 'node:test';
import assert from 'node:assert/strict';
import {Field21} from '../src/field21.js';
import {Expedition19} from '../src/expedition19.js';
import {planLunar19,startLunar19,advanceLunar19} from '../src/lunar19.js';
import {CAP} from '../src/lunar-dynamics19.js';
import {decode23,encode23} from '../src/outpost-save23.js';
import {distance} from '../src/moon21-world.js';

const near=(a,b,tol=1e-6)=>assert.ok(Math.abs(a-b)<tol,`${a} vs ${b} ±${tol}`);
const oxygen=h=>h.tank.o2+h.air.o2+h.chamber.o2+h.annex.o2;
function balance(h){
  const l=h.ledger,stock=h.stock;
  near(oxygen(h)+l.usedO2Kg+l.ventO2Kg,8+stock.claimed*10);
  near(h.batteryWh+l.servedWh+l.spilledWh,840+l.generatedWh);
  near(stock.fuelKg+stock.burnedKg+stock.strandedKg+h.cargo.fuelKg,1260);
}
function page(t){
  const rows=new Map();
  const localStorage={getItem(k){return rows.get(k)??null},setItem(k,v){rows.set(k,v)}};
  for(const [key,value] of Object.entries({window:new EventTarget(),document:new EventTarget(),localStorage})){
    const prior=Object.getOwnPropertyDescriptor(globalThis,key);
    Object.defineProperty(globalThis,key,{configurable:true,value});
    t.after(()=>{if(prior)Object.defineProperty(globalThis,key,prior);else delete globalThis[key]});
  }
  return rows;
}
function visit(site,seconds){
  const core={s:{},surface17:{},deck:{onDeck:true},depot17:{open:false},ringAir:{open:true}};
  const ctx={core,state:{warp:2,running:0,debt:0}};
  const m=new Expedition19(ctx);
  m.site=site;
  ctx.moon19={m,interrupt(){m.running=false},show(){}};
  const f=ctx.moon21=new Field21(ctx);
  let now=0,input={};
  f.ui={open(){},close(){},reset(){},read(){return input}};
  if(seconds){
    m.route='land';
    m.plan=planLunar19({site,route:'land',entryMode:'brake-interface',prop:CAP,departureDv:300});
    assert.ok(m.plan.ok,m.plan.reason);
    m.flight=startLunar19(m.plan);m.wait=0;
    m.advance(m.plan.launchTime-seconds);
    assert.equal(m.result.phase,'surface');
  }
  const start=()=>{
    assert.ok(f.start(!seconds));
    for(let i=0;i<5;i++)f.advance(0,now);
    assert.ok(f.saved);
  };
  const run=(n,command={})=>{
    input=command;
    for(let i=0;f.active&&i<n;i++)f.advance(.1,now+=100);
    input={};
  };
  const press=id=>assert.ok(f.act(id),id+' denied · '+(f.station.h?.note||f.s.note));
  const panel=()=>{if(!f.station.panel)press('hab-open');assert.ok(f.paused)};
  const hab=id=>{panel();press('hab-'+id)};
  const confirm=id=>{
    panel();
    const snapshot=encode23(f.world);
    assert.equal(f.act('hab-'+id),false);
    assert.equal(f.station.pending,id);
    assert.equal(encode23(f.world),snapshot);
    press('hab-'+id);
  };
  start();
  return {f,m,start,run,press,panel,hab,confirm};
}

// Walk from the aircraft, drive to the rock, collect a sample and deploy
// all four kits using only the same movement and use commands as a visitor.
function build({f,run,press}){
  function use(...notes){
    for(const note of notes){press('use');assert.equal(f.s.note,note)}
  }
  assert.equal(f.act('hab-open'),false);
  run(1,{snap:-5*Math.PI/6,forward:1});run(32,{forward:1});run(7);
  use('cache','deploy','drive');
  run(68,{forward:1});run(42,{brake:true});
  use('park','sample','science','solar','beacon','habitat');
  near(f.s.elapsed,15);
  assert.ok(f.s.rover.travel>40&&f.s.rover.power<1&&f.s.oxygen<1-15/2300);
  assert.ok(f.station.facts().nearDoor);
  assert.equal(f.station.h.elapsed,0);
  assert.ok(f.saved);
  return f.station.h;
}

for(const site of ['near','far']){
  test(site+' · survey, paid commissioning, handover to cabin air and a 60 s shift on the actual return clock',t=>{
    page(t);
    const p=visit(site,1800),{f,m,run,press,panel,hab,start}=p;
    const original=m.flight,landed=m.result;
    const h=build(p),s=f.s;
    panel();
    assert.equal(f.act('hab-enter'),false);
    assert.equal(f.act('hab-leak'),false,'destructive drill unavailable on the expedition');
    hab('commission');run(40);
    const half=h.tankKg;
    assert.ok(!h.safe&&h.loadW>0&&half<22);
    hab('pump');hab('back');run(20);
    near(h.workTime,4);near(h.tankKg,half);
    hab('pump');hab('back');run(40);
    assert.ok(h.commissioned&&h.safe&&h.tankKg<half);
    near(h.pressureKPa,70,.1);near(h.oxygenKPa,21,.05);
    const tank=h.tankKg,suit=s.oxygen;
    hab('enter');run(10);
    assert.ok(h.outer>.99&&!h.inner&&h.lockKPa===0);
    run(20);
    assert.ok(!h.inner&&!h.outer&&h.lockKPa>34&&h.lockKPa<36);
    run(20);
    assert.ok(h.inner>.99&&!h.outer);
    near(h.pressureKPa,h.lockKPa);
    run(10);
    assert.equal(h.where,'inside');
    near(suit-s.oxygen,6/2300);
    assert.ok(h.tankKg<tank&&f.world.feet);
    const lockGas=h.chamber.o2+h.chamber.n2;
    near(tank-h.tankKg,lockGas);
    for(const id of ['jet','recover','board','replay'])assert.equal(f.act(id),false,id);
    run(16,{forward:1});
    assert.ok(f.world.feet.x<-.63);
    panel();assert.equal(f.act('hab-exit'),false,'walk back to the hatch first');
    hab('back');run(16,{forward:-1});
    hab('shade');
    assert.equal(h.solarW,0);
    const frozen=encode23(f.world),t0=m.result.t,t1=s.elapsed,t2=h.elapsed;
    const {shift23:quote,canShift23}=f.details(0);
    assert.ok(canShift23&&quote.batteryWhDelta<0&&quote.oxygenKgDelta<0);
    run(12,{forward:1});
    assert.equal(encode23(f.world),frozen);assert.equal(m.result.t,t0);
    const wh=h.batteryWh,o=oxygen(h),pack=s.oxygen,breath=h.ledger.breathSeconds;
    hab('shift');
    const usedWh=wh-h.batteryWh;
    near(m.result.t-t0,60);near(h.elapsed-t2,60);near(s.elapsed-t1,60);
    near(s.limit-s.elapsed,quote.remaining);near(h.ledger.breathSeconds-breath,60);
    near(s.oxygen,pack,1e-9);near(o-oxygen(h),.0006,1e-9);
    near(oxygen(h)-o,quote.oxygenKgDelta,1e-9);
    near(-usedWh,quote.batteryWhDelta,1e-9);
    near(m.result.prop,landed.prop);
    assert.equal(f.act('hab-expand'),false);
    hab('exit');run(60);
    assert.equal(h.where,'outside');
    assert.equal(f.world.feet,null);
    near(distance(s,f.station.yard.door),0);
    near(h.ledger.recoveredKg,.95*lockGas);
    near(h.ledger.ventO2Kg+h.ledger.ventN2Kg,.05*lockGas);
    balance(h);
    press('recover');press('board');
    assert.ok(!f.active&&f.saved&&!m.running);
    assert.equal(m.flight,original);
    near(m.result.t-landed.t,s.elapsed);near(m.result.eta,1800-s.elapsed);
    near(h.elapsed,s.elapsed-15);
    const residue=s.oxygen;
    start();
    assert.equal(f.s.oxygen,residue);
    assert.deepEqual(f.station.h,h);
    press('board');
    const actual=m.advance(710000),direct=advanceLunar19(startLunar19(m.plan),710000);
    assert.ok(actual.done&&actual.success&&actual.handoff,actual.reason);
    assert.deepEqual(actual.handoff,direct.handoff);
    near(actual.prop,direct.prop);
    t.diagnostic(JSON.stringify({site,evaSeconds:s.elapsed,cabinSeconds:h.ledger.breathSeconds,
      usedWh,quotedWh:-quote.batteryWhDelta,recoveredKg:h.ledger.recoveredKg,entryKg:actual.prop}));
  });
}

test('Tripped half-filled lock resumes in another tab. A stale writer cannot erase a repair or a delivery loss',t=>{
  const rows=page(t),a=visit('near');
  const source=build(a);
  a.hab('commission');a.run(80);a.hab('enter');a.run(30);
  a.confirm('trip');a.hab('back');
  const held=source.cycleTime,point=a.f.station.location(),pack=a.f.s.oxygen;
  assert.ok(!source.powered&&!source.safe&&source.where==='lock');
  a.run(20,{forward:1});
  near(source.cycleTime,held);near(distance(a.f.station.location(),point),0);
  near(pack-a.f.s.oxygen,2/2300);
  assert.ok(!source.inner&&!source.outer);
  a.press('save');
  const raw=encode23(a.f.world),key=a.f.store.key+'near';
  assert.equal(rows.get(key),raw);
  assert.equal(decode23(raw,'far'),null);
  const forged=JSON.parse(raw);forged.feet.x+=1;
  assert.equal(decode23(JSON.stringify(forged),'near'),null);
  const b=visit('near'),{f,hab,run,confirm,press}=b,h=f.station.h;
  assert.equal(encode23(f.world),raw);
  assert.notEqual(h,source);
  near(distance(f.station.location(),point),0);
  b.panel();assert.equal(f.act('hab-exit'),false);
  hab('trip');hab('back');run(30);
  assert.ok(h.safe&&h.where==='inside');
  assert.equal(a.f.act('save'),false);
  assert.ok(a.f.saveError);
  const before=h.pressureKPa;
  confirm('leak');hab('isolate');
  assert.ok(!h.safe&&h.isolated);
  assert.equal(f.act('hab-shift'),false);
  assert.equal(f.act('hab-exit'),false);
  const remaining=h.tankKg,air=f.s.oxygen;
  hab('back');run(40);
  near(h.tankKg,remaining);near(air-f.s.oxygen,4/2300);
  assert.ok(h.pressureKPa<before-4&&h.ledger.ventO2Kg>0);
  const pressure=h.pressureKPa;
  hab('repair');
  assert.equal(h.kits,0);assert.ok(!h.leak);
  assert.equal(f.act('hab-repair'),false);
  hab('isolate');hab('back');run(45);
  assert.ok(h.safe&&h.pressureKPa>pressure&&h.tankKg<remaining);
  confirm('dispatch');assert.equal(h.cargo.stage,'queued');
  assert.equal(h.stock.fuelKg,840);
  run(50);assert.equal(h.cargo.stage,'flight');
  b.panel();assert.equal(f.act('hab-shift'),false);
  confirm('fail');hab('back');run(240);
  assert.equal(h.cargo.stage,'lost');assert.equal(h.stock.lost,1);
  assert.equal(h.stock.claimed,0);assert.equal(h.modules,0);
  assert.equal(f.act('hab-claim'),false);
  balance(h);
  press('save');
  const current=rows.get(key);
  a.confirm('escape');
  assert.ok(source.where==='outside'&&source.lockKPa===0&&source.ledger.ventO2Kg>0);
  assert.ok(a.f.saveError);
  assert.equal(rows.get(key),current);
  assert.equal(encode23(visit('near').f.world),current);
  const other=visit('near',150);
  assert.equal(other.f.station.h,null,'no practice inventory enters a live flight');
  t.diagnostic(JSON.stringify({lockSeconds:held,pressureBefore:before,pressureAfter:pressure,
    repairedKPa:h.pressureKPa,lostVy:h.cargo.vy,remainingBoosters:h.stock.boosters}));
});

test('Flight time expires in a disabled airlock. One pilot boards, the vented gas stays lost',t=>{
  const rows=page(t),p=visit('near',36),{f,m,hab,run,confirm}=p;
  const original=m.flight,landed=m.result;
  const h=build(p);
  hab('commission');run(80);hab('enter');run(30);
  assert.equal(h.where,'lock');
  const vent=h.chamber.o2;
  assert.ok(vent>0);
  confirm('trip');hab('back');
  run(150);
  assert.ok(!f.active&&f.saved&&!m.running&&!f.landed);
  assert.equal(f.s.mode,'boarded');
  assert.equal(f.s.note,'timeout');
  near(f.s.elapsed,f.s.limit);near(h.elapsed,f.s.elapsed-15);
  near(m.result.t-landed.t,f.s.elapsed);
  near(m.result.prop,landed.prop);
  assert.equal(m.flight,original);assert.equal(m.result.phase,'surface');
  near(m.result.eta,.12);
  assert.equal(m.log.filter(e=>e.event==='Surface return').length,1);
  assert.equal(h.where,'outside');assert.equal(f.world.feet,null);
  near(h.ledger.ventO2Kg,vent);near(h.ledger.recoveredKg,0);near(h.lockKPa,0);
  balance(h);
  assert.equal(rows.get(f.store.key+'near'),encode23(f.world));
  const later=visit('near',110);
  assert.deepEqual(later.f.station.h,h);
  assert.equal(later.f.s.elapsed,0);
  assert.equal(later.f.s.oxygen,1);
  assert.equal(later.f.act('hab-enter'),false);
  t.diagnostic(JSON.stringify({recall:f.s.elapsed,remaining:m.result.eta,ventO2Kg:vent}));
});

test('Dispatch and paid descent persist while aboard. A new expedition observes a real landing without a remote claim',t=>{
  page(t);
  const a=visit('far',300),h=build(a);
  const plane=a.m.result.prop;
  a.confirm('dispatch');
  assert.equal(h.cargo.stage,'queued');
  assert.equal(h.stock.fuelKg,840);assert.equal(h.stock.boosters,2);
  a.run(40);assert.equal(h.cargo.stage,'flight');
  near(h.cargo.y,144);near(h.cargo.fuelKg,60);near(h.stock.burnedKg,360);
  a.run(10);
  a.panel();
  assert.equal(a.f.act('hab-fail'),false);
  assert.equal(a.f.act('hab-dispatch'),false);
  a.press('recover');a.press('board');
  assert.ok(!a.f.active&&a.f.saved);
  near(a.m.result.prop,plane);
  balance(h);
  const b=visit('far',150),arrived=b.f.station.h;
  assert.deepEqual(arrived,h);assert.notEqual(arrived,h);
  const fuel=b.m.result.prop;
  b.run(229);
  assert.equal(arrived.cargo.stage,'flight');
  assert.ok(arrived.cargo.y>0&&arrived.cargo.fuelKg<h.cargo.fuelKg);
  b.run(1);
  assert.equal(arrived.cargo.stage,'landed');
  near(arrived.cargo.y,0);near(arrived.cargo.vy,-.3);
  assert.ok(!b.f.station.facts().nearCargo);
  b.panel();
  for(const id of ['unload','claim','dispatch'])assert.equal(b.f.act('hab-'+id),false,id);
  assert.ok(!arrived.stock.claimed&&!arrived.modules&&arrived.kits===1);
  assert.equal(arrived.stock.fuelKg,840);
  near(b.m.result.prop,fuel);
  balance(arrived);
  b.press('save');
  assert.deepEqual(decode23(encode23(b.f.world),'far').h,arrived);
  t.diagnostic(JSON.stringify({resumedDescentSeconds:arrived.elapsed-h.elapsed,freightBurnedKg:arrived.stock.burnedKg,
    freightResidualKg:arrived.cargo.fuelKg,vehicleKg:fuel}));
});

test('One solar array serves the plant, suit and parked rover. Shade and a disconnected bus stop both outlets',t=>{
  page(t);
  const p=visit('near',150),{f,m,hab,run,press,confirm}=p;
  const h=build(p),s=f.s,r=s.rover;
  assert.ok(s.power<1&&r.power<1);
  const initial={pack:s.power,car:r.power,battery:h.batteryWh};
  hab('shade');hab('back');run(10);
  assert.equal(h.solarW,0);
  assert.ok(h.batteryWh<initial.battery);
  near(s.power,initial.pack-.00049,1e-10);near(r.power,initial.car,1e-10);
  hab('shade');confirm('trip');hab('back');
  const dark=h.batteryWh;
  run(10);
  assert.ok(h.solarW>0&&!h.powered&&h.batteryWh>dark);
  near(s.power,initial.pack-2*.00049,1e-10);near(r.power,initial.car,1e-10);

  hab('trip');hab('back');
  const pack=s.power,car=r.power,prev=h.ledger.servedWh;
  const wh=h.batteryWh,solar=h.solarW*.1/3600,base=h.loadW*.1/3600;
  run(1);
  assert.ok(s.power>pack&&r.power>car);
  const packWh=20*(s.power-pack+.00049*.1),carWh=120*(r.power-car);
  near(packWh+carWh,solar-base,1e-10);
  near(h.ledger.servedWh-prev,base+packWh+carWh,1e-10);
  near(h.batteryWh,wh,1e-10);
  balance(h);
  hab('commission');run(80);hab('enter');run(60);
  assert.ok(h.safe&&h.where==='inside'&&s.limit-s.elapsed<125);
  p.panel();
  const snapshot=encode23(f.world),time=m.result.t;
  assert.ok(!f.details(0).canShift23);
  assert.equal(f.act('hab-shift'),false);
  assert.equal(encode23(f.world),snapshot);
  assert.equal(m.result.t,time);
  press('save');
  t.diagnostic(JSON.stringify({solarWh:solar,baseWh:base,packWh,carWh,shiftRefusedAt:s.limit-s.elapsed}));
});
