// The desk is a pure reader of the real finite plant. No WebGL or wall clock.
import test from 'node:test';
import assert from 'node:assert/strict';
import {actions23,act23,can23,create23,step23,read23,restore23,snapshot23} from '../src/hab23.js';
import {controls23,tile23,point23,housing23} from '../src/cabin-ui23.js';
import {words23} from '../src/cabin-ui23-words.js';
const desk=(hab,extra)=>housing23({hab,lang:'en',paused:true,panel23:true,...extra});
const enabled=(panel,id)=>!panel.buttons[id].disabled;
const request=(h,id)=>{
  assert(enabled(desk(h),id),id+' blocked in desk');
  assert(act23(h,id),id+' refused by plant');
};
const duration=(h,dt)=>step23(h,dt);
const cabin=()=>{
  const h=create23();request(h,'commission');duration(h,8);
  request(h,'enter');duration(h,6);
  return h;
};

test('the separate housing page has an exclusive hit region for every plant command, view and return',()=>{
  assert.equal(tile23('unused'),null);
  assert.equal(controls23.length,new Set(controls23).size);
  for(const id of [...actions23,'next','shift','back','close'])assert(controls23.includes(id));
  for(const id of [...controls23,'open']){
    const a=tile23(id);
    assert(a.x>=0&&a.y>=0&&a.x+a.w<=1440&&a.y+a.h<=1024);
    for(const k of [.001,.5,.999]){
      const x=a.x+a.w*k,y=a.y+a.h*k;
      assert.equal(point23(x,y,id!=='open'),'hab-'+id);
      assert.equal(point23(x,y,id==='open'),'');
    }
    for(const other of controls23){
      if(other===id)continue;
      const b=tile23(other);
      assert(a.x+a.w<=b.x||b.x+b.w<=a.x||a.y+a.h<=b.y||b.y+b.h<=a.y,id+' / '+other);
    }
  }
});

test('all three languages keep units, hardware state and allowed commands independent of labels',()=>{
  const h=cabin(),saved=snapshot23(h),source=words23('en');
  for(const lang of ['en','zh-Hans','es']){
    const t=words23(lang);
    assert.deepEqual(Object.keys(t),Object.keys(source));
    for(const [key,value] of Object.entries(t)){
      assert(typeof value==='string'&&value.trim(),key);
      assert.doesNotMatch(value,/�|NaN|undefined/);
      if(lang==='zh-Hans')assert.match(value,/\p{Script=Han}/u);
      if(lang==='es')assert.doesNotMatch(value,/\p{Script=Han}/u);
    }
    const p=desk(read23(h),{lang});
    assert.equal(p.meters.length,12);assert(p.active&&p.occupied);
    assert.equal(p.meters[0].value,h.pressureKPa.toFixed(1)+' kPa');
    assert.equal(p.meters[1].value,h.oxygenKPa.toFixed(2)+' kPa');
    assert.equal(p.meters[2].value,h.co2KPa.toFixed(3)+' kPa');
    assert.equal(p.meters[3].value,h.tempC.toFixed(1)+' °C');
    assert.equal(p.meters[5].value,h.tankKg.toFixed(1)+' kg');
    assert.match(p.meters[6].value,/1200 Wh/);
    assert.equal(p.meters[7].value,h.solarW.toFixed(0)+' W');
    assert.equal(p.meters[8].value,h.loadW.toFixed(0)+' W');
    assert.equal(p.meters[9].value,'1 / 0');
    for(const id of actions23)assert.equal(enabled(p,id),can23(h,id),lang+' '+id);
    assert.equal(p.buttons.commission.name,t.commissioned);
    assert.equal(p.buttons.pump.name,t.pumpOff);
    assert.equal(p.buttons.enter.name,t.enter);
    assert.equal(p.buttons.heat.name,t.heatOff);
    assert.equal(p.buttons.isolate.name,t.isolate);
    assert.equal(p.buttons.repair.name,t.repair);
    assert.equal(p.buttons.escape.name,t.escape);
    assert.equal(p.buttons.next.name,t.next);
    assert.equal(p.buttons.shift.name,t.shift);
  }
  assert.deepEqual(h,saved);
});

test('pressure, lock and power displayed at accepted times through interruption, recovery and manual escape',()=>{
  const h=create23();
  assert.equal(housing23({}),null);
  assert.equal(desk(h,{panel23:false}).panel,false);
  assert.equal(desk(h,{paused:false}).panel,false);
  assert.equal(desk(h).health,'Unpressurized');
  assert(!enabled(desk(h,{nearDoor:false}),'commission'));
  assert(!enabled(desk(h),'enter'));
  request(h,'commission');duration(h,3);
  assert.match(desk(h).line,/Pressurizing.*3.0 s/);
  request(h,'pump');const at=h.workTime;duration(h,4);
  assert.equal(h.workTime,at);assert.match(desk(h).hint,/Start the pump/);
  request(h,'pump');duration(h,5);
  assert(h.safe);assert(enabled(desk(h),'enter'));
  request(h,'enter');duration(h,1);
  assert.match(desk(h).cycle,/Outer hatch 100%/);
  duration(h,2);
  assert.equal(desk(h).air,'Suit air');
  assert.match(desk(h).compact,new RegExp(h.lockKPa.toFixed(1)+' kPa'));
  const lock=restore23(JSON.stringify(h));
  assert.deepEqual(desk(lock),desk(h));
  request(h,'trip');duration(h,20);
  const stalled=desk(h);
  assert.equal(h.cycleTime,3);assert.equal(stalled.health,'Power off');
  assert(enabled(stalled,'escape'));assert(!enabled(stalled,'enter'));
  request(h,'escape');
  assert.equal(desk(h).occupied,false);assert.match(desk(h).losses,/Vented/);
  duration(lock,2);assert.match(desk(lock).cycle,/Inner hatch 100%/);
  duration(lock,1);assert.equal(desk(lock).health,'Cabin air');
  request(lock,'exit');duration(lock,6);
  assert.equal(desk(lock).occupied,false);assert(lock.ledger.recoveredKg>0);
});

test('one-minute preview reads only the host copy and the shift interlock hides stale projections',()=>{
  const h=cabin(),before=snapshot23(h);
  const e={hab:h,lang:'en',paused:true,panel23:true,shift23:{remaining:1720.2,batteryWhDelta:2.6,oxygenKgDelta:-.0006}};
  const shown=housing23(e,1780.2);
  assert.equal(shown.buttons.shift.sub,'29:41  →  28:41');
  assert.equal(shown.forecast,'+60 s   ·   +2.60 Wh   ·   O₂ −0.60 g');
  const blocked=housing23({...e,canShift23:false},1780.2);
  assert(blocked.buttons.shift.disabled);assert.equal(blocked.forecast,'');
  const unknown=housing23({...e,shift23:undefined},1780.2);
  assert.equal(unknown.forecast,'');assert.equal(unknown.buttons.shift.sub,shown.buttons.shift.sub);
  assert.deepEqual(h,before);
});
test('one-way freight, blocked plots, actual unload, single claim and a paid expansion',()=>{
  const h=cabin();
  assert(!enabled(desk(h,{dispatchOK:false}),'dispatch'));
  assert(!enabled(desk(h,{allow23:id=>id!=='shift'}),'shift'));
  assert(!enabled(desk(h),'unload'));
  const before=snapshot23(h);
  const prompt=desk(h,{confirm23:'dispatch'});
  assert(prompt.buttons.dispatch.confirm);assert.equal(prompt.buttons.dispatch.name,'Confirm');
  assert.deepEqual(before,h);
  request(h,'dispatch');
  assert.equal(desk(h).meters[10].value,'2');
  assert.equal(desk(h).meters[11].value,'Queued');
  duration(h,10);assert.equal(desk(h).meters[11].value,'Descending');
  assert.match(desk(h).line,/m\/s/);assert.match(desk(h,{landedClear:false}).hint,/clear/);
  duration(h,18);
  assert(!enabled(desk(h,{nearCargo:false}),'unload'));
  request(h,'unload');duration(h,4);request(h,'claim');
  const receipt=desk(h);
  assert.equal(receipt.meters[9].value,'3 / 1');assert(!enabled(receipt,'claim'));
  assert.match(receipt.line,/840 kg/);
  assert(!enabled(desk(h,{expansionOK:false}),'expand'));
  request(h,'expand');duration(h,3);
  step23(h,1,{expansionClear:false});
  assert.match(desk(h).hint,/No clear/);assert.equal(h.workTime,3);
  step23(h,7,{expansionClear:true});
  assert.equal(desk(h).buttons.expand.name,'Annex open');
  assert(!enabled(desk(h),'expand'));assert.equal(h.modules,0);
});
test('damage, repair and freight loss remain visible through language and save changes',()=>{
  const h=cabin();
  request(h,'leak');assert.equal(desk(h).health,'Seal leaking');
  assert(desk(h).alert);assert.match(desk(h).hint,/Isolate/);
  request(h,'isolate');assert.equal(desk(h).buttons.isolate.name,'Restore gas');
  request(h,'repair');request(h,'isolate');
  assert.equal(h.kits,0);assert.equal(desk(h).meters[9].value,'0 / 0');
  request(h,'dispatch');request(h,'fail');duration(h,35);
  assert.equal(h.cargo.stage,'lost');assert.equal(desk(h).meters[11].value,'Lost');
  assert(!enabled(desk(h),'claim'));
  const restored=restore23(snapshot23(h));assert(restored);
  assert.equal(desk(restored,{lang:'zh-Hans'}).meters[11].value,'已损失');
  const hint='Vista del piloto';
  assert.equal(desk(h,{lang:'es',status23:hint}).status,hint);
});
