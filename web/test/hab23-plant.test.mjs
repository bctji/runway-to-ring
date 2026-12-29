import test from 'node:test';
import assert from 'node:assert/strict';
import {create23,step23,act23,can23,snapshot23,restore23,limits23,read23,actions23} from '../src/hab23.js';

const near=(a,b,delta=1e-7)=>assert.ok(Math.abs(a-b)<delta, a+' expected near '+b);
function accept(h,id,options) {
  const prev=snapshot23(h);
  assert.ok(can23(h,id,options),id+' unavailable in '+JSON.stringify(h));
  assert.deepEqual(h,prev);
  assert.ok(act23(h,id,options),id+' denied by '+h.note);
  assert.equal(h.note,id);
}
function deny(h,id,why,options) {
  const prev=snapshot23(h);
  assert.equal(can23(h,id,options),false);
  assert.deepEqual(h,prev);
  assert.equal(act23(h,id,options),false);
  assert.deepEqual(h,{...prev,note:why});
}
function accounts(h) {
  const l=h.ledger, s=h.stock;
  near(h.batteryWh+l.spilledWh+l.servedWh,840+l.generatedWh,1e-5);
  near((h.tempC-20)*120000,l.heatInJ-l.heatOutJ,1e-5);
  near(h.tank.o2+h.air.o2+h.chamber.o2+h.annex.o2+l.usedO2Kg+l.ventO2Kg,8+10*s.claimed);
  near(h.tank.n2+h.air.n2+h.chamber.n2+h.annex.n2+l.ventN2Kg,14+18*s.claimed);
  near(h.air.co2+h.chamber.co2+l.scrubbedKg+l.ventCO2Kg,l.usedO2Kg*.84*44/32);
  near(s.fuelKg+s.strandedKg+s.burnedKg+h.cargo.fuelKg,1260);
  assert.equal(s.pallets+h.cargo.id,3);
  assert.equal(s.boosters+h.cargo.id,3);
  assert.equal(h.kits+l.repairs,1+2*s.claimed);
  assert.equal(h.modules+Number(h.expanded || h.work==='expand'),s.claimed);
  assert.ok(!h.outer || !h.inner);
  assert.ok(!h.outer || h.lockKPa<1e-7);
  assert.ok(!h.inner || Math.abs(h.lockKPa-h.pressureKPa)<.5);
}
function reload(h) {
  accounts(h);
  const copy=restore23(JSON.stringify(snapshot23(h)));
  assert.deepEqual(copy,h,'save at '+h.elapsed+' s during '+h.note+' / '+h.cargo.stage);
  return copy;
}
function commission(site='near') {
  const h=create23({site});
  accept(h,'commission');
  step23(h,8);
  assert.ok(h.commissioned && h.safe);
  return h;
}
function occupied(site='near') {
  const h=commission(site);
  accept(h,'enter');
  step23(h,6);
  assert.equal(h.where,'inside');
  return h;
}
function supply(h) {
  accept(h,'dispatch'); step23(h,28);
  accept(h,'unload'); step23(h,4);
  accept(h,'claim');
}

for (const site of ['near','far']) {
  test(site+' • commission, two doors, accepted time and reclaimed air',()=>{
    const h=create23({site});
    deny(h,'enter','air');
    assert.equal(h.pressureKPa,0);
    accept(h,'commission');
    step23(h,4);
    near(h.pressureKPa,35,.1);
    deny(h,'enter','busy');
    step23(h,4);
    assert.ok(h.safe);
    near(h.pressureKPa,70,.1); near(h.oxygenKPa,21,.1);
    const initial=h.tankKg;
    accept(h,'enter');
    assert.equal(h.where,'lock');
    step23(h,1); assert.equal(h.outer,1);
    step23(h,2); near(h.lockKPa,35,.1);
    step23(h,2); assert.equal(h.inner,1); reload(h);
    step23(h,1);
    assert.equal(h.where,'inside');
    const spent=initial-h.tankKg;
    assert.ok(spent>2);
    step23(h,60); near(h.ledger.breathSeconds,60);
    accept(h,'exit');
    step23(h,3);
    near(h.lockKPa,35,.1); reload(h);
    step23(h,3);
    assert.equal(h.where,'outside');
    near(h.ledger.recoveredKg,.95*spent);
    near(h.ledger.ventO2Kg+h.ledger.ventN2Kg,.05*spent);
    near(initial-h.tankKg,.05*spent+h.ledger.usedO2Kg);
    near(h.ledger.breathSeconds,60);
    const revisit=reload(h);
    deny(revisit,'commission','used');
    accept(revisit,'enter'); step23(revisit,6);
    assert.ok(revisit.safe && revisit.tankKg<h.tankKg);
    reload(revisit);
  });

  test(site+' • physical delivery, one claim and a larger usable air volume',()=>{
    const h=occupied(site);
    deny(h,'expand','noModule');
    deny(h,'dispatch','blocked',{clear:false});
    accept(h,'dispatch');
    assert.equal(h.stock.boosters,2); assert.equal(h.stock.fuelKg,840);
    deny(h,'claim','unavailable');
    step23(h,4); reload(h);
    assert.equal(h.cargo.stage,'flight');
    assert.equal(h.cargo.y,144);
    step23(h,12); near(h.cargo.x,30);
    assert.ok(h.cargo.vy<0 && h.cargo.fuelKg<60);
    deny(h,'dispatch','busy'); reload(h);
    step23(h,12); reload(h);
    assert.equal(h.cargo.stage,'landed'); near(h.cargo.vy,-.3);
    assert.equal(h.cargo.trace.length,25);
    deny(h,'claim','unavailable');
    accept(h,'unload'); step23(h,3.9);
    deny(h,'claim','unavailable'); reload(h);
    step23(h,.1);
    assert.equal(h.cargo.stage,'delivered');
    const gas=h.tankKg;
    accept(h,'claim');
    near(h.tankKg,gas+28);
    deny(h,'claim','used'); deny(reload(h),'claim','used');
    assert.equal(h.modules,1); assert.equal(h.kits,3);
    deny(h,'expand','blocked',{clear:false});
    accept(h,'expand');
    const before=h.air.o2;
    step23(h,4);
    assert.ok(h.annex.o2>0 && !h.expanded);
    const repeat=reload(h);
    for (const s of [h,repeat]) {
      accept(s,'trip'); step23(s,3);
      assert.equal(s.workTime,4);
      accept(s,'trip'); step23(s,6);
      assert.ok(s.expanded && s.safe);
      near(s.air.o2,before*31/16);
      assert.equal(s.modules,0); assert.equal(s.annex.o2,0);
      deny(s,'expand','used'); reload(s);
    }
    assert.deepEqual(h,repeat);
  });
}

test('Pump starvation stops the pressure lock, restart resumes, forced escape vents only chamber gas',()=>{
  const h=commission();
  accept(h,'pump'); deny(h,'enter','noPump');
  accept(h,'pump'); accept(h,'enter'); step23(h,3);
  accept(h,'pump');
  const frozen={...h.chamber}; step23(h,30);
  assert.deepEqual(h.chamber,frozen); assert.equal(h.cycleTime,3);
  assert.equal(h.inner+h.outer,0); reload(h);
  accept(h,'pump'); step23(h,3);
  assert.equal(h.where,'inside');
  accept(h,'trip');
  assert.ok(!h.powered && !h.safe);
  deny(h,'exit','power');
  const before={...h.air}, o=h.chamber.o2;
  accept(h,'escape');
  assert.deepEqual(h.air,before);
  near(h.ledger.ventO2Kg,o); assert.equal(h.lockKPa,0);
  deny(h,'escape','location'); deny(h,'enter','power');
  accept(h,'trip'); accept(h,'enter'); step23(h,3.75);
  accept(h,'trip'); step23(h,10);
  assert.equal(h.cycleTime,3.75);
  accept(h,'escape'); reload(h);
});

test('Crossing interruptions hold the physical hatch and keep both gas volumes coupled',()=>{
  for (const id of ['enter','exit']) for (const t of [.55,.99,1.63,4.45,5,5.32]) {
    const h=id==='enter'?commission():occupied();
    accept(h,id); step23(h,t);
    const {inner,outer,cycleTime}=h;
    assert.ok(inner+outer>0);
    for (const fault of ['trip','pump']) {
      accept(h,fault);
      step23(h,12);
      assert.equal(h.inner,inner); assert.equal(h.outer,outer);
      assert.equal(h.cycleTime,cycleTime);
      reload(h);
      accept(h,fault);
    }
    if (inner) {
      const leaking=reload(h);
      accept(leaking,'leak'); step23(leaking,14);
      near(leaking.pressureKPa,leaking.lockKPa);
      assert.ok(leaking.lockKPa<60 && leaking.inner===inner);
      accept(leaking,'escape'); reload(leaking);
    }
    step23(h,6-t);
    assert.equal(h.where,id==='enter'?'inside':'outside');
    reload(h);
  }
});

test('Repaired inner door waits for recovered cabin pressure before reclosing',()=>{
  const h=commission();
  accept(h,'enter'); step23(h,4.5);
  accept(h,'leak'); step23(h,16);
  accept(h,'repair'); step23(h,4);
  assert.equal(h.where,'lock');
  near(h.lockKPa,h.pressureKPa);
  step23(h,20);
  assert.equal(h.where,'inside');
  accept(h,'exit'); step23(h,6);
  assert.equal(h.where,'outside');
  reload(h);
});

test('A failed seal rejects ingress, isolation conserves cylinders and repairs are finite',()=>{
  const h=commission();
  accept(h,'leak'); deny(h,'enter','seal');
  const isolated=reload(h); accept(isolated,'isolate');
  step23(h,10); step23(isolated,10);
  assert.ok(h.tankKg<isolated.tankKg && h.pressureKPa>isolated.pressureKPa);
  accept(isolated,'repair'); assert.equal(isolated.kits,0);
  deny(isolated,'enter','valve');
  accept(isolated,'isolate');
  deny(isolated,'enter','air');
  step23(isolated,12);
  assert.ok(isolated.safe);
  accept(isolated,'enter'); step23(isolated,6);
  accept(isolated,'leak');
  deny(isolated,'repair','noKit');
  accept(isolated,'escape'); reload(isolated);
  supply(isolated);
  accept(isolated,'repair'); step23(isolated,15);
  assert.ok(isolated.safe && isolated.kits===1);
  reload(isolated);
});

test('Sun angle, shadow, cold restart and the independent emergency reserve',()=>{
  const light=commission(), dark=reload(light), cool=reload(light);
  const far=commission('far');
  assert.ok(light.solarW>far.solarW);
  const sun=light.sun;
  accept(dark,'shade'); accept(cool,'heat');
  step23(light,14400); step23(dark,14400); step23(cool,14400);
  assert.ok(light.sun<sun && light.safe && light.batteryWh===1200);
  assert.ok(light.ledger.spilledWh>0 && light.tempC>cool.tempC+5);
  assert.equal(dark.solarW,0); assert.equal(dark.batteryWh,limits23.reserveWh);
  assert.ok(dark.brown && !dark.powered && !dark.safe);
  assert.equal(dark.loadW,0);
  deny(dark,'enter','power');
  for (const s of [light,dark,cool]) reload(s);
  accept(dark,'shade'); step23(dark,120);
  assert.ok(dark.powered && dark.batteryWh>limits23.reserveWh);
  assert.ok(dark.tempC<light.tempC);
  step23(dark,7200); assert.ok(dark.safe); reload(dark);
});

test('Pump-off shifts use residual air, stop at unsafe CO₂ and recover with scrubbing',()=>{
  const h=occupied(), active=reload(h);
  accept(h,'pump');
  step23(h,21600); step23(active,21600);
  assert.ok(h.co2KPa>=.65 && !h.safe);
  assert.ok(active.co2KPa<.05 && active.safe);
  assert.ok(h.ledger.breathSeconds<active.ledger.breathSeconds);
  assert.equal(h.ledger.scrubbedKg,0);
  assert.ok(active.ledger.scrubbedKg>.1);
  const last=h.ledger.usedO2Kg;
  step23(h,1); assert.equal(h.ledger.usedO2Kg,last);
  accept(h,'pump'); step23(h,600);
  assert.ok(h.safe && h.co2KPa<.05);
  reload(h); reload(active);
});

test('Loss uses actual ballistic impact and never credits stock • obstruction, loss, third dispatch',()=>{
  const h=commission();
  accept(h,'dispatch'); step23(h,9);
  const {x,y,vx,vy,fuelKg}=h.cargo;
  accept(h,'fail'); step23(h,1);
  near(h.cargo.x,x+vx); near(h.cargo.y,y+vy-.81); near(h.cargo.fuelKg,fuelKg);
  reload(h); step23(h,24);
  assert.equal(h.cargo.stage,'lost'); assert.equal(h.cargo.y,0);
  assert.ok(h.cargo.vy< -5 && h.cargo.x>1);
  assert.equal(h.kits,1); deny(h,'claim','unavailable');
  accept(h,'dispatch'); step23(h,28,{landingClear:false});
  assert.equal(h.cargo.stage,'lost'); assert.equal(h.stock.lost,2);
  reload(h); supply(h); reload(h);
  assert.equal(h.stock.claimed,1); assert.equal(h.stock.boosters,0);
  deny(h,'dispatch','noStock'); deny(h,'claim','used');
  assert.equal(h.modules,1);
});

test('All in-progress saves resume against a real-time control',()=>{
  const a=create23();
  accept(a,'dispatch'); accept(a,'commission');
  for (let i=0;i<540;i++) {
    if (i===90) accept(a,'enter');
    if (i===285) accept(a,'unload');
    if (i===330) { accept(a,'claim'); accept(a,'expand'); }
    if (i===440) accept(a,'exit');
    const b=reload(a);
    step23(a,.1); step23(b,.1); assert.deepEqual(a,b);
  }
  assert.equal(a.where,'outside'); assert.ok(a.expanded);
});

test('A new obstacle pauses the extension motor without losing custody',()=>{
  const h=occupied();
  supply(h); accept(h,'expand',{clear:true}); step23(h,7.5);
  const {loadW,workTime}=h, fill={...h.annex};
  step23(h,4,{expansionClear:false});
  assert.ok(h.obstructed && h.note==='blocked' && h.loadW<loadW-400);
  assert.equal(h.workTime,workTime);
  assert.deepEqual(h.annex,fill);
  const restored=reload(h);
  step23(restored,4);
  assert.ok(restored.obstructed && !restored.expanded);
  assert.deepEqual(restored.annex,fill);
  step23(restored,2.5,{expansionClear:true});
  assert.ok(restored.expanded && !restored.obstructed && restored.modules===0);
  reload(restored);
});

test('A leak during commissioning undoes the corresponding part of the fill',()=>{
  const h=create23();
  accept(h,'commission'); step23(h,4);
  accept(h,'leak'); step23(h,30);
  assert.ok(h.workTime<3 && h.pressureKPa<25);
  const interrupted=reload(h);
  accept(interrupted,'repair'); step23(interrupted,4);
  assert.ok(!interrupted.commissioned);
  step23(interrupted,2); assert.ok(interrupted.safe);
  reload(interrupted);
});

test('An exhausted lock charge cannot be spent twice • a new pallet restores service',()=>{
  const h=commission();
  for (let i=0;i<2;i++) {
    accept(h,'enter'); step23(h,6); accept(h,'escape');
  }
  assert.ok(h.safe && h.tank.n2<1.69);
  deny(h,'enter','gas');
  supply(h); accept(h,'enter'); step23(h,6);
  assert.equal(h.where,'inside'); reload(h);
});

test('The beacon and crane have separate authority from an already assigned descent',()=>{
  const absent=create23({beacon:false});
  deny(absent,'dispatch','unavailable');
  const h=commission();
  accept(h,'dispatch'); step23(h,2); accept(h,'trip');
  step23(h,26);
  assert.equal(h.cargo.stage,'landed');
  deny(h,'unload','power'); accept(h,'trip');
  accept(h,'unload'); step23(h,2); accept(h,'trip');
  step23(h,8); assert.equal(h.cargo.time,2);
  deny(h,'claim','unavailable');
  const saved=reload(h);
  accept(saved,'trip'); step23(saved,2); accept(saved,'claim');
  reload(saved);
});

test('A late engine cutoff can coast to a safe delivery, an early cutoff cannot',()=>{
  const h=commission();
  accept(h,'dispatch'); accept(h,'fail'); step23(h,28);
  assert.equal(h.cargo.stage,'lost');
  const s=reload(h);
  accept(s,'dispatch'); step23(s,27.9); accept(s,'fail');
  step23(s,1);
  assert.equal(s.cargo.stage,'landed');
  assert.ok(s.cargo.failed && Math.abs(s.cargo.vy)<1);
  reload(s);
});

test('A 90 Hz run and explicit shift agree on resources and the touchdown trace',()=>{
  const live=occupied();
  accept(live,'shade'); accept(live,'dispatch');
  const shift=reload(live);
  step23(shift,600);
  for (let i=0;i<54000;i++) step23(live,1/90);
  near(live.elapsed,shift.elapsed);
  near(live.batteryWh,shift.batteryWh,.01);
  near(live.tempC,shift.tempC,.001);
  near(live.co2KPa,shift.co2KPa,.0001);
  near(live.ledger.usedO2Kg,shift.ledger.usedO2Kg);
  assert.deepEqual(live.cargo,shift.cargo);
  reload(live); reload(shift);
});

test('Brownout transfers the remaining interval to the suit and preserves manual exit',()=>{
  const h=occupied();
  accept(h,'shade'); step23(h,14400);
  assert.ok(h.brown && !h.safe);
  near(h.batteryWh,24);
  const seconds=h.ledger.breathSeconds;
  assert.ok(seconds>3600 && seconds<14400);
  step23(h,45);
  near(h.ledger.breathSeconds,seconds);
  deny(h,'exit','power'); accept(h,'escape');
  assert.equal(h.where,'outside');
  reload(h);
});

test('An interrupted annex waits for repressurization before joining the occupied cabin',()=>{
  const h=occupied();
  supply(h); accept(h,'expand'); step23(h,9.8);
  accept(h,'leak'); step23(h,15);
  accept(h,'repair'); step23(h,2);
  assert.ok(!h.expanded && h.workTime===9.8);
  step23(h,20);
  assert.ok(h.expanded && h.safe);
  near(h.pressureKPa,70,.2);
  reload(h);
});

test('Malformed saves, false claims, changed gauges and invalid clocks are inert',()=>{
  const h=occupied();
  supply(h);
  const base=reload(h);
  for (const dt of [-1,NaN,Infinity,86401,0,undefined]) step23(h,dt);
  assert.deepEqual(h,base);
  for (const id of actions23) can23(h,id);
  assert.deepEqual(h,base);
  for (const bad of [null,'{',{},'x'.repeat(21000)]) assert.equal(restore23(bad),null);
  for (const edit of [
    x=>x.site='other',x=>x.version++,x=>x.elapsed=NaN,x=>x.work='x',
    x=>x.tank.o2++,x=>x.kits++,x=>x.batteryWh++,x=>x.modules++,x=>x.expanded=true,
    x=>x.inner=1,x=>x.outer=1,x=>x.chamber.n2=0,x=>x.pressureKPa=80,x=>x.stock.pallets++,
    x=>x.stock.records.push({...x.stock.records[0]}),x=>x.stock.records[0].stage='lost',
    x=>x.stock.claimed++,x=>x.cargo.stage='delivered',x=>x.cargo.trace[3][1]++,
    x=>x.cargo.vy=0,x=>x.ledger.usedO2Kg++,x=>x.ledger.spilledWh++,x=>x.ledger.heatInJ+=100,
    x=>x.extra=false,x=>x.cargo.trace.push(null),x=>x.where='lock',
  ]) {
    const copy=read23(h); edit(copy);
    assert.equal(restore23(copy),null,'unexpected accepted change '+edit);
  }
  assert.deepEqual(h,base);
});
