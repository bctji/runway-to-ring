// Real E-01 physics and obstacle kernels on both builds. Only controller
// poses and the frame pump are synthetic. No camera angles enter the model.
import assert from 'node:assert/strict';
import test from 'node:test';
import {Scene,Raycaster,Vector3} from 'three';
import {seat,pose,press} from './xr-pilot08-fixture.mjs';
import {start} from './city-guard-flight.mjs';
import {DT,RING,SAS,START} from '../src/core.js';
import {airportSites} from '../src/dfw-guard.js';
import {SCENE,handsFor} from '../src/scenes-cards.js';
import {LevelPass08} from '../src/sonic08.js';
import {FlightTape08} from '../src/flight-tape08.js';
import {LOOP13,THROW13} from '../src/xr-touch13.js';
import {cell13} from '../src/xr-escape13.js';
import {Body13} from '../src/xr-body13.js';
import {CellView13} from '../src/xr-cell-view13.js';
import {forecast14,resetWarning14,updateWarning14} from '../src/xr-warning14.js';

function begin(r,scene,guard=1){
  r.xr.escape.clear();r.xr.newSeat();r.xr.reset('Ready');
  r.xr.pose=pose();
  for(const k of ['left','right']){
    press(r[k]);r[k].gripSpace=pose(k==='left'?-.25:.25,-.28,-.26);
  }
  start(r.core,SCENE[scene],1,guard);r.city.reset();
  r.select('resume');
  assert(!r.xr.menu);
}

function invert(r,scene){
  const {core:c,city}=r;
  const bank=()=>scene==='floor'?c.ringAir.bank:c.s.roll;
  const h={...handsFor(c.s,c.deck,SAS),roll:1};
  for(let i=0;i<550&&Math.abs(bank())<177&&!c.s.crashed&&!city.hit;i++){
    c.controls(h);city.step(c,h,1);
  }
  assert(Math.abs(bank())>=177&&!c.s.crashed&&!city.hit);
  return bank();
}

function reach(r,hand=r.right){
  r.xr.pose=pose(0,0,0,[-Math.sin(.5),0,0,Math.cos(.5)]);
  hand.gripSpace=pose(...LOOP13);r.read();r.read(155);
  assert(r.xr.touch.frame.armed&&r.xr.warning14);
  return r.xr.warning14;
}
function pull(r,hand=r.right){
  press(hand,1);r.read();
  hand.gripSpace=pose(0,-.35,-.265);r.read(45);
  assert(r.xr.touch.frame.pull>0&&r.xr.warning14&&!r.xr.escape.active);
  hand.gripSpace=pose(0,-.27,-.265);r.read(45);
  assert(r.xr.escape.active&&!r.xr.warning14);
  press(hand);r.read();
  return r.xr.escape;
}
function compare(r,prediction){
  const {xr}=r,e=xr.escape;
  assert.deepEqual(e.advice14,prediction);
  assert.equal(e.history.filter(x=>x.type==='Escape forecast').length,1);
  assert.equal(e.history.filter(x=>x.type==='Manual override').length,
    Number(['danger','caution'].includes(prediction.level)));
  for(let i=1;i<=150&&!e.terminal;i++)e.step(xr,DT,i*20);
  const q=e.current;
  assert.equal(q.age,prediction.seconds);
  assert.equal(q.phase,prediction.phase);
  assert.equal(q.cause,prediction.cause);
  if(q.cause===3){
    // Contact backs up within this tick by the measured local fraction.
    assert.equal(e.history.find(x=>x.type==='Obstacle contact').detail,prediction.detail);
    const point=q.region===1?q.local:q.eye;
    assert(point.every((x,i)=>Math.abs(x-prediction.contact[i])<1e-7));
  }else{
    for(const field of ['height','vertical','density','canopy'])
      assert(Math.abs(q[field]-prediction[field])<1e-7,field+' at forecast end');
  }
  return q;
}

for(const plain of [false,true]){
  const engine=plain?'plain JS':'Wasm';
  test('Physical override at a low inverted tree strike and a high inverted release · '+engine,async t=>{
    const r=await seat({plain}),{core:c}=r;
    for(const guard of [0,1])for(const scene of ['floor','aerobatics']){
      begin(r,scene,guard);
      const bank=invert(r,scene),hash=c.hash(),hand=guard?r.left:r.right;
      const a=reach(r,hand);
      assert.equal(c.hash(),hash);assert.equal(c.guard.on,guard);
      if(scene==='floor'){
        assert.equal(a.level,'danger');assert.match(a.label,/TREE/);
        assert.equal(a.seconds,.74);assert(a.fraction>0&&a.fraction<1);
      }else{
        assert.equal(a.level,'limited');assert.equal(a.seconds,3);
        assert(a.canopy>.5&&a.height>2500);
      }
      pull(r,hand);
      const q=compare(r,a);
      t.diagnostic(JSON.stringify({scene,guard,bank,label:a.label,age:q.age,outcome:q.status}));
    }
  });

  test('Upright flight beneath a yoke, lower path and high-speed pass · '+engine,async t=>{
    const r=await seat({plain}),{core:c,xr}=r;
    for(const target of [143,140]){
      begin(r,'floor',0);
      c.m._oc_hands(2);c.read();
      const pass=new LevelPass08();
      for(let i=0;i<2250&&c.deck.sectorS-RING.floor*Math.PI/6>=390;i++){
        const h=pass.command({deck:{...c.deck,height:c.deck.height-target+45},ringAir:c.ringAir},.35);
        c.controls(h);c.step(1);
      }
      const height=c.deck.height,a=forecast14(r.ctx);
      assert(Math.abs(c.ringAir.bank)<1);
      if(target===143){
        assert.equal(a.level,'danger');assert.match(a.label,/YOKE/);
        assert.equal(a.part,11);assert.equal(a.seconds,1.42);
      }else{
        assert.equal(a.cause,0);assert.equal(a.seconds,3);
        assert.equal(a.level,'caution');assert(a.density<.015);
      }
      assert(xr.escape.launch(xr,0));
      const q=compare(r,a);
      t.diagnostic(JSON.stringify({height,label:a.label,age:q.age,outcome:q.status}));
    }
    begin(r,'floor');
    const pass=new LevelPass08();
    for(let i=0;i<910;i++){c.controls(pass.command(c,1));c.step(1);}
    assert(c.s.mach>1);
    const a=forecast14(r.ctx);
    assert.equal(a.level,'danger');assert.equal(a.cause,6);assert(a.peakLoad>28);
    assert.equal(a.seconds,.66);
    assert(xr.escape.launch(xr,0));
    const q=compare(r,a);
    t.diagnostic(JSON.stringify({speed:q.speed,label:a.label,age:q.age,outcome:q.status}));
  });

  test('DFW tower sweep and low inverted terrain impact · '+engine,async t=>{
    const r=await seat({plain}),{core:c,city,xr}=r;
    const tower=airportSites().find(site=>site.id==='dfw-tower-East');
    for(const level of [true,false]){
      // oc_begin creates a standalone Earth flight and disables Ring
      // scenes. Restore the normal site before selecting a new scene.
      c.reset();
      begin(r,'runway',0);
      const hdg=level?Math.atan2(tower.s,tower.c)*180/Math.PI:START.hdg;
      assert(c.m._oc_begin(START.lat,START.lon,hdg,level?34:65,145,17000));
      c.m._oc_guard(0);c.m._oc_hands(1);c.read();
      if(level){
        const h=handsFor(c.s,c.deck,SAS);
        const gap=()=>Math.hypot(tower.s-c.s.siteE,tower.c-c.s.siteN);
        for(let i=0;i<1000&&!city.hit&&!c.s.crashed&&gap()>65;i++)city.step(c,h,1);
        assert(gap()<=65&&!city.hit&&!c.s.crashed);
      }else invert(r,'runway');
      const a=forecast14(r.ctx);
      assert.equal(a.level,'danger');
      assert.equal(a.cause,level?3:1);
      if(level)assert.equal(a.obstacle,tower.id);
      else assert.equal(a.label,'GROUND IMPACT');
      assert(xr.escape.launch(xr,0));
      const q=compare(r,a);
      t.diagnostic(JSON.stringify({label:a.label,age:q.age,outcome:q.status}));
    }
  });

  test('Equipment, crew inputs, guards, air, flight sample, hashes and tape remain isolated · '+engine,async()=>{
    const r=await seat({plain}),{ctx,core:c,city,xr}=r;
    begin(r,'deck');assert(c.equip());
    const tape=c.recorder=new FlightTape08(ctx,()=>{},2);
    ctx.blackbox={tape};
    c.equipmentAction('shortL');c.equipmentAction('shortR');c.step(2);
    const inspect=()=>{
      const k=c.m._oc_flight_sample()/8;
      return structuredClone({
        hash:c.hash(),systemsHash:c.m._oc_systems_hash(),sample:c.m.HEAPF64.slice(k,k+30),
        s:c.s,cabin:c.cabin13,deck:c.deck,guard:c.guard,systems:c.systems,
        input:ctx.input.hands,shot:cell13(c),history:xr.escape.history,clock:ctx.state,
        city:[city.active,city.takes,city.hit,city.prev,city.avoid,city.world.lastContact,city.world.lastPrediction],
        count:tape.count,stamp:tape.last,events:tape.events,frames:tape.buf.slice(),submitted:tape.submitted
      });
    };
    const before=inspect(),a=forecast14(ctx);
    assert.equal(a.level,'limited');assert(a.clear&&a.peakLoad>19&&a.height>80);
    for(let i=0;i<3;i++)assert.deepEqual(forecast14(ctx),a);
    c.read();assert.deepEqual(inspect(),before);
    c.step(2);assert.equal(tape.count,before.count+2);
    assert.equal(c.systems.tick,before.systems.tick+2);
    assert.equal(c.m._oc_cell13(),0);
    c.recorder=null;ctx.blackbox=null;
    // The parked case carries a stationary chassis. Exercise the other
    // branch too, including its actual equipment, wind and fuel updates.
    // Do not resubmit the controls after querying. The next 8 real ticks
    // must match a run without any advice, down to the state hash.
    const fly=preview=>{
      begin(r,'aerobatics');
      assert(c.equip());c.m._oc_wind(17,1);c.read();
      assert(c.equipmentAction('shortL'));
      c.controls({...handsFor(c.s,c.deck,SAS),roll:.45,pitch:.12,throttle:.78});
      c.step(3);
      const initial=inspect();
      if(preview){
        assert.notEqual(forecast14(ctx).level,'unknown');
        c.read();assert.deepEqual(inspect(),initial);
      }
      c.step(8);
      return [c.hash(),c.m._oc_systems_hash(),c.s.t,c.s.prop,c.s.roll,c.s.pitch];
    };
    assert.deepEqual(fly(true),fly(false));
    begin(r,'orbit');
    const b=reach(r);
    assert.equal(b.level,'caution');assert.equal(b.label,'NO CHUTE');
    assert.equal(b.lowest,null);
    pull(r);compare(r,b);
    assert.equal(c.m._oc_escape_path14(),0);
  });
}

test('Frame sampling, cancellation, source loss and a fresh release-time estimate',async()=>{
  const r=await seat(),{xr,core:c}=r;
  begin(r,'deck');
  const path=c.m._oc_escape_path14;
  let calls=0;
  c.m._oc_escape_path14=()=>{calls++;return path();};
  for(let i=0;i<4;i++)r.read();
  assert.equal(calls,0);
  const initial=reach(r);assert.equal(calls,1);
  c.step(1);r.read(20);
  assert.equal(xr.warning14.tick,initial.tick+1);
  c.step(1);r.read(20);assert.equal(calls,2);
  press(r.right,1);r.read();
  assert.equal(xr.warning14.tick,Math.round(c.s.t/DT));
  r.right.gripSpace=pose(0,-.35,-.265);r.read(30);
  press(r.right);r.right.gripSpace=pose(.2,-.22,-.24);r.read();
  assert(!xr.warning14&&!xr.escape.active);
  reach(r);xr.changeView(0);assert(!xr.warning14);
  xr.changeView(1);reach(r);r.right.gripSpace.lost=true;r.read();
  assert(xr.menu&&!xr.warning14&&!xr.escape.active);
  begin(r,'deck');reach(r);xr.dispatch('panel',20);assert(!xr.warning14);
  begin(r,'deck');reach(r);
  press(r.right,1);r.read();c.step(1);
  r.right.gripSpace=pose(0,-.34,-.265);r.read(45);
  c.step(1);r.right.gripSpace=pose(0,-.27,-.265);r.read(45);
  assert(xr.escape.active&&!xr.warning14);
  assert.equal(xr.escape.advice14.tick,Math.round(c.s.t/DT));
  assert.equal(xr.escape.history.filter(e=>e.type==='Separation').length,1);
});

test('Unavailable or stale preview cannot masquerade as empty air or block manual release',async()=>{
  const r=await seat(),{ctx,core:c,xr}=r;
  begin(r,'deck');
  const before=c.hash();
  assert.equal(forecast14({...ctx,cityGuard:{}}).level,'unknown');
  const path=c.m._oc_escape_path14;
  const old=path();c.step(1);c.m._oc_escape_path14=()=>old;
  assert.equal(forecast14(ctx).level,'unknown');
  c.m._oc_escape_path14=()=>{throw Error('provider down');};
  const a=reach(r);assert.equal(a.level,'unknown');assert.equal(a.seconds,null);
  assert.notEqual(c.hash(),before);
  assert.equal(updateWarning14({...xr,review:{active:true}},0),null);
  assert.equal(updateWarning14({...xr,foot:{}},0),null);
  resetWarning14(xr);assert(!xr.warning14);
  r.read();pull(r);
  assert.equal(xr.escape.advice14.level,'unknown');
  assert(!xr.escape.history.some(e=>e.type==='Manual override'));
});

test('Both eyes can read the projected strike and time past the gripping hand',()=>{
  const previous=globalThis.document;
  globalThis.document={createElement:()=>{
    const canvas={};
    const g={canvas,words:[],fillText(s){this.words.push(s);},beginPath(){},roundRect(){},fill(){},
      clearRect(){},fillRect(){},closePath(){},moveTo(){},lineTo(){},arc(){}};
    canvas.getContext=()=>g;
    return canvas;
  }};
  const scene=new Scene(),cell=new CellView13(scene),body=new Body13(scene);
  const ctx={core:{s:{t:1,auto:0,prop:20000}},input:{hands:{}}};
  const display=cell.warning14;
  try{
    let now=0;
    for(const side of ['left','right'])for(const pull of [0,.45,.95]){
      const point=LOOP13.slice();point[1]+=THROW13*pull;
      const f={nearLoop:true,armed:true,pull,captured:{[side]:'escape'},escapePoint:point};
      const xr={[side]:{pos:point,quat:[0,0,0,1],rawSqueeze:true},
        warning14:{level:'danger',label:'TREE HIT',seconds:.74}};
      body.draw(ctx,xr,f,now+=100);
      cell.draw(ctx,xr,f);scene.updateMatrixWorld(true);
      assert(cell.advisory14.visible);
      const version=display.map.version;
      cell.draw(ctx,xr,f);assert.equal(display.map.version,version);
      const meshes=[];
      body.root.traverseVisible(o=>{if(o.isMesh)meshes.push(o);});
      for(const x of [-.032,.032])for(const mark of [-.09,.14]){
        const eye=new Vector3(x,0,0);
        const line=display.mesh.localToWorld(new Vector3(mark,.005,0)).sub(eye);
        const ray=new Raycaster(eye,line.clone().normalize(),0,line.length());
        assert.equal(ray.intersectObjects(meshes,false).length,0,side+' / '+pull+' / '+x+' / '+mark);
      }
    }
    for(const s of ['TREE HIT','0.74 s','FULL PULL OVERRIDES','LET GO TO CANCEL','GRIP + PULL'])
      assert(display.g.words.includes(s),s);
    cell.draw(ctx,{}, {pull:0});assert(!cell.advisory14.visible);
    let disposed=0;
    display.map.addEventListener('dispose',()=>disposed++);
    cell.dispose();assert.equal(disposed,1);
  }finally{
    body.dispose();if(previous)globalThis.document=previous;else delete globalThis.document;
  }
});
