// Only public ABI observations and measured actor values enter this fixture.
// No renderer bit, browser, real flight or stored user state is needed.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {serviceFields25,cases25,tools25} from '../src/service25-ui-fields.js';
import {words25,refusal25} from '../src/service25-ui-words.js';
import {createTech25,commandTech25,stepTech25,observeTech25} from '../src/technician25.js';

const hull=()=>({
  version:1,tick:12500,enabled:1,eligible:1,alert:1,op:0,actor:0,elapsedMs:0,targetMs:0,
  seals:1,calKits:1,tileReport:0,tileTick:0,tileActor:0,sensorReport:0,sensorTick:0,
  sealTick:0,calTick:0,startedTick:12000,lastOp:0,lastTick:0,spentMs:0
});
const desk=(h,t,extra={},lang='en')=>serviceFields25({paused:true,hull:h,tech:t,allow:()=>true,...extra},false,lang);
function arrive(s,id){
  assert(commandTech25(s,id));
  for(let i=0;i<1800;i++){
    const v=stepTech25(s,{},.02);if(v.mode==='hold'||v.mode==='aboard')return v;
  }
  assert.fail('service guide failed to arrive');
}

test('blind start is a single explicit choice, inaccessible controls stay unavailable on every branch',()=>{
  const h=hull();h.enabled=0;h.alert=-1;
  const tech=observeTech25(createTech25());
  const first=desk(h,tech);
  for(const id of cases25)assert(!first.buttons[id].disabled,id);
  for(const id of tools25)assert(first.buttons[id].disabled,id);
  assert(first.buttons.resume.disabled);assert(!first.buttons.exit.disabled);
  h.enabled=1;
  for(const id of cases25)assert(desk(h,tech).buttons[id].disabled,id);
  const held=desk(h,tech,{allow:id=>id==='exit'});
  assert(held.buttons.kit.disabled&&held.buttons.drone.disabled&&held.buttons.walk.disabled);
  assert(!held.buttons.exit.disabled);
  assert(!held.buttons.menu.disabled);
});

test('service labels and refusal codes are present in all languages and agree on the observations',()=>{
  const h=hull(),tech=observeTech25(createTech25());
  let gates;
  for(const lang of ['en','es','zh-Hans']){
    const w=words25(lang),s=desk(h,tech,{},lang);
    for(const [key,value] of Object.entries(w)){
      assert(typeof value==='string'&&value.trim()&&!/�|undefined|NaN/.test(value),key);
      if(lang==='es')assert.doesNotMatch(value,/\p{Script=Han}/u);
      if(lang==='zh-Hans')assert.match(value,/\p{Script=Han}/u);
    }
    for(let i=1;i<=17;i++)assert(refusal25(-i,w).length>5);
    const enabled=Object.values(s.buttons).filter(b=>!b.disabled).map(b=>b.id);
    assert.deepEqual(enabled,gates??enabled);gates=enabled;
    assert.equal(s.loop,w.alert);assert.equal(s.tile.label,w.unknown);assert.equal(s.lead.label,w.unknown);
    assert.equal(desk(h,tech,{notice:-9},lang).notice,w.hose);
    assert.equal(desk(h,tech,{notice:'R-25'},lang).notice,'R-25');
  }
});
test('the same warning never identifies a hidden cause, even when object getters would expose the answer',()=>{
  const h=hull(),tech=observeTech25(createTech25()),before=structuredClone(h);
  for(const k of ['bits','art','scenario','fault','selected'])Object.defineProperty(h,k,{get:()=>assert.fail(k)});
  const baseline=desk(h,tech);
  for(const bits of [1,2,3]){
    const report=desk({...before,bits},tech,{bits,scenario:bits});
    assert.deepEqual(report,baseline);
  }
  const abi=Float64Array.from(Object.values(before));
  assert.deepEqual(desk(abi,tech),baseline);
  h.alert=-1;assert.equal(desk(h,tech).loop,'No reading');
  const src=desk({...h,version:0},tech);
  assert(!src.enabled);assert.equal(src.tile.code,0);
  assert.deepEqual(Object.fromEntries(Object.entries(h)),{...before,alert:-1});
});
test('camera and operator reports admit independent actions, invalidate on work and reject old or future evidence',()=>{
  const h=hull(),s=createTech25(),c=arrive(s,'drone');
  const seen=desk(h,c);
  assert.equal(seen.choice,'scan');assert(seen.aligned&&seen.sight);
  assert(!seen.buttons.scan.disabled&&seen.buttons.probe.disabled&&seen.buttons.exit.disabled);
  assert.equal(desk(h,c,{camera:'external'}).sight,false);
  h.tileReport=2;h.tileActor=1;h.tileTick=h.tick;
  assert.equal(desk(h,c).choice,'home');
  const next=arrive(s,'home');assert.equal(desk(h,next).choice,'kit');
  assert(commandTech25(s,'kit'));assert.equal(desk(h,observeTech25(s)).choice,'walk');
  const t=arrive(s,'walk'),base=structuredClone(t);
  const a=desk(h,t);
  assert.equal(a.choice,'probe');assert(!a.buttons.seal.disabled&&a.buttons.calibrate.disabled);
  h.sensorReport=2;h.sensorTick=h.tick;
  const b=desk(h,t);assert.equal(b.choice,'seal');
  assert.equal(b.tile.sub,'Drone  ·  T+250.00 s');assert.equal(b.lead.sub,'Technician  ·  T+250.00 s');
  assert(!b.buttons.seal.disabled&&!b.buttons.calibrate.disabled);
  assert.equal(desk(h,t,{allow:id=>id!=='seal'}).choice,'scan');
  h.tick+=240;h.sealTick=h.tick;h.seals=0;h.tileTick=0;h.tileReport=0;
  const sealed=desk(h,t);
  assert.equal(sealed.tile.label,'Recheck');assert.equal(sealed.choice,'scan');
  assert.equal(sealed.lead.code,2);assert(!sealed.buttons.calibrate.disabled);
  assert(!sealed.buttons.scan.disabled&&sealed.buttons.seal.disabled);
  h.tick+=60;h.tileReport=1;h.tileTick=h.tick;h.tileActor=2;
  assert.equal(desk(h,t).choice,'calibrate');
  h.tick+=130;h.calTick=h.tick;h.calKits=0;h.sensorReport=0;h.sensorTick=0;h.alert=0;
  assert.equal(desk(h,t).choice,'probe');
  h.tick+=80;h.sensorReport=1;h.sensorTick=h.tick;
  assert.equal(desk(h,t).choice,'home');
  h.alert=1;assert.equal(desk(h,t).message,words25('en').review);
  const older={...h,tick:h.tick+15001};
  assert(desk(older,t).tile.old&&desk(older,t).lead.old);
  assert.equal(desk(older,t).choice,'scan');
  h.sensorTick=h.tick+1;assert.equal(desk(h,t).lead.code,0);
  h.tileTick=h.startedTick-1;assert.equal(desk(h,t).tile.code,0);
  assert.deepEqual(t,base);
});
test('time is read only from accepted task samples, never from a pending command or previous spending',()=>{
  const h=hull(),s=createTech25(),tech=arrive(s,'drone');
  const p=desk(h,tech,{pending:'scan'});assert.equal(p.progress,'0.00 / 1.20 s');
  assert.equal(p.fraction,0);assert(p.buttons.scan.disabled);
  Object.assign(h,{actor:1,op:1,elapsedMs:420,targetMs:1200,spentMs:12800});
  const active=desk(h,tech);
  assert.equal(active.progress,'0.42 / 1.20 s');assert.equal(active.fraction,.35);
  for(let i=0;i<30;i++)assert.equal(desk(h,tech).fraction,.35);
  Object.assign(h,{actor:0,op:0,elapsedMs:0,targetMs:0});
  assert.equal(desk(h,tech).progress,'');
  assert.equal(desk(h,tech).tile.code,0);
});
test('no optical credit from darkness, a wrong-side camera, an unavailable kit or a return reserve',()=>{
  const h=hull(),s=createTech25(),t=arrive(s,'drone');
  const away=observeTech25(s,{...t.eye,yaw:t.eye.yaw+Math.PI});
  assert(!desk(h,away).aligned);assert.equal(desk(h,away).choice,'aim');
  assert(commandTech25(s,'lamp'));
  const unlit=desk(h,observeTech25(s));assert.equal(unlit.choice,'lamp');assert(unlit.buttons.scan.disabled);
  s.droneJ=t.reserveJ;
  const low=stepTech25(s,{},.02);
  assert.equal(desk(h,low).message,words25('en').comingBack);assert(desk(h,low).buttons.scan.disabled);
  const bare=arrive(createTech25(),'walk'),human=desk(h,bare);
  assert.equal(human.choice,'home');
  assert(human.buttons.probe.disabled&&human.buttons.seal.disabled&&human.buttons.calibrate.disabled);
});
