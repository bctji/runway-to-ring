// CPU-only guard checks through the ordinary page bindings. Each case starts
// with a public scene or oc_begin. No editing of the aircraft heap.
import test from 'node:test';
import assert from 'node:assert/strict';
import {dirname,resolve} from 'node:path';
import {built,start,vessel} from './city-guard-flight.mjs';
import {AUTO,DT,SAS} from '../src/core.js';
import {SCENE,handsFor} from '../src/scenes-cards.js';
import {HOVER_OUT} from '../src/hover-hud.js';
import {GUARD_NO} from '../src/guard-hud.js';
import {RE} from '../src/frames.js';

const rating=1.2*60000*9.80665, mu=3.986004418e14;
const engines=[['Wasm',built],['JavaScript',resolve(dirname(built),'orbit_core_plain.js')]];
const near=(a,b,limit=1e-8)=>assert.ok(Math.abs(a-b)<limit,String(a)+' vs '+b);

async function aircraft(file) {
  const c=await vessel(file);
  c.addBlock('hover','_oc_hover_out','_oc_hover_out_len',HOVER_OUT);
  return c;
}

function tick(c) {
  const previous=c.systems.tick;
  c.step(1);
  assert.equal(c.systems.tick,previous+1);
  assert.equal(c.systems.tick,Math.round(c.s.t/DT));
  assert.equal(c.systems.fault&8192,0);
  assert.ok(Object.values(c.guard).every(Number.isFinite));
  assert.ok(Object.values(c.hover).every(Number.isFinite));
  assert.ok([c.s.tas,c.s.prop,c.s.mass,c.s.throttle,c.s.qbar,c.s.alt].every(Number.isFinite));
}

function checkHover(c,authority) {
  const weight=c.s.mass*mu/(RE+c.s.alt)**2;
  const available=rating*authority;
  near(c.hover.spare,available/weight-1);
  near(c.hover.lasts,available>=weight ? c.s.prop*2000*9.80665/weight : 0);
  if(available<weight) assert.notEqual(c.guard.silent,GUARD_NO.deck);
}

for(const [engine,file] of engines) {
  test(engine+' · Earth hover and the guard lose authority with the actual drives',async()=>{
    const c=await aircraft(file);
    for(const guard of [0,1]) {
      c.reset();
      // At 50 t, one 353 kN drive cannot hold this aircraft over Earth.
      assert.equal(c.m._oc_begin(32,-97,180,1000,120,20000),1);
      c.m._oc_guard(guard);
      c.read();
      assert.ok(c.equip());
      c.controls(handsFor(c.s,c.deck,SAS));
      assert.equal(c.m._oc_hover(1),1);
      tick(c);
      checkHover(c,1);
      assert.ok(c.hover.spare>0 && c.hover.lasts>0);
      assert.ok(c.equipmentAction('cutL'));
      tick(c);
      checkHover(c,.5);
      assert.ok(c.hover.spare<0 && c.hover.spare>-1);
      const fuel=c.s.prop;
      assert.ok(c.equipmentAction('cutR'));
      for(let j=0;j<12;++j) {
        tick(c);
        checkHover(c,0);
        assert.equal(c.s.throttle,0);
        assert.equal(c.s.prop,fuel);
        assert.equal(c.systems.control,1);
      }
      assert.ok(c.equipmentAction('runL'));
      tick(c);
      checkHover(c,.5);
      assert.ok(c.equipmentAction('runR'));
      tick(c);
      checkHover(c,1);
      assert.equal(c.guard.on,guard);
    }
  });

  test(engine+' · A dry aircraft has working electrics and zero powered hover time',async()=>{
    const c=await aircraft(file);
    start(c,SCENE.glide,0,1);
    assert.ok(c.equip());
    assert.equal(c.s.prop,0);
    for(let i=0;i<5;++i) {
      tick(c);
      checkHover(c,0);
      assert.ok(c.systems.online.every(Boolean));
      assert.equal(c.systems.battery,1);
    }
  });

  test(engine+' · A moving wheel stays exposed when the handle reverses and a short stops travel',async()=>{
    const c=await aircraft(file);
    for(const scene of [SCENE.floor,SCENE.final]) {
      start(c,scene,0,1);
      c.auto(AUTO.off);
      assert.ok(c.equip());
      const h=handsFor(c.s,c.deck,SAS);
      h.gear=scene===SCENE.floor;
      c.controls(h);
      for(let j=0;j<42;++j) tick(c);
      const moving=c.systems.legs.map(l=>l.pos);
      assert.ok(moving.every(x=>x>.18 && x<1));
      assert.ok(c.systems.legs.every(l=>!l.locked && !l.force && l.watts>0));
      h.gear=!h.gear;
      c.controls(h);
      tick(c);
      const stopped=c.systems.legs.map(l=>l.pos);
      assert.ok(stopped.every((x,i)=>h.gear ? x>moving[i] : x<moving[i]));
      assert.ok(c.equipmentAction('shortL'));
      for(let j=0;j<12;++j) {
        tick(c);
        assert.deepEqual(c.systems.legs.map(l=>l.pos),stopped);
        assert.ok(c.systems.legs.every(l=>!l.locked && !l.watts && !l.force && l.state===7));
        assert.equal(c.deck.onDeck,0);
        assert.equal(c.s.onGround,0);
        assert.notEqual(c.guard.silent,GUARD_NO.ground);
      }
    }
  });

  test(engine+' · Ring guard forecasts do not re-energize a cut drive or debit live power',async()=>{
    const c=await aircraft(file);
    start(c,SCENE.hover,0,1);
    assert.ok(c.equip());
    c.controls(handsFor(c.s,c.deck,SAS));
    assert.ok(c.equipmentAction('cutL') && c.equipmentAction('cutR'));
    const fuel=c.s.prop;
    for(let n=0;n<10;++n) {
      const hash=c.m._oc_systems_hash();
      const prior=c.systems.source.slice();
      for(let j=0;j<4;++j)c.read();
      assert.equal(c.m._oc_systems_hash(),hash);
      assert.deepEqual(c.systems.source,prior);
      tick(c);
      assert.equal(c.systems.authority,0);
      assert.equal(c.s.throttle,0);
      assert.equal(c.s.prop,fuel);
      assert.equal(c.deck.onDeck,0);
      assert.ok(c.systems.legs.every(l=>l.locked && !l.force));
      assert.ok(c.systems.source.every((v,i)=>v<prior[i] && prior[i]-v<2e-6));
    }
  });
}
