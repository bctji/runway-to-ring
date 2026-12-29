import test from 'node:test';
import assert from 'node:assert/strict';
import {dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import * as T from 'three';
import {vessel} from './city-guard-flight.mjs';
import {PLACE,WalkCore,WALK} from '../src/walk-core.js';
import {LandTeller,withDeck} from '../src/walk-land.js';
import {OpenSolids} from '../src/ground-solid.js';
import {withVisit} from '../src/visit-walk.js';
import {Line26,clearLanding26} from '../src/line26.js';
import {STOPS26,withLine26} from '../src/line26-plan.js';
import {path26} from '../src/path26.js';
import {DECK_S,RF} from '../src/ring-land.js';
import {standing} from '../src/ring-deck-plan.js';
import {withClearance26} from '../src/clearance26.js';
import {withHold27,holdLights27,clearLights27} from '../src/clear27-deck.js';

const file=resolve(process.env.ORBIT_CORE??fileURLToPath(new URL('../generated/orbit_core.js',import.meta.url)));
const stop=path26('gateway')[0],G=STOPS26.gateway;
const near=(x,y,d=.00001)=>assert.ok(Math.abs(x-y)<d,x+' expected '+y);
const makeCtx=core=>({core,walk:{v:{on:true}},home24:{active:false},ferry27:{gate:true}});

async function floor(plain=false){
  // A fresh Earth aircraft. Open only the pedestrian world. The visitor
  // has neither an installed aircraft nor a second hull on the deck.
  const core=await vessel(plain?resolve(dirname(file),'orbit_core_plain.js'):file);
  core.m._oc_world(1);core.read();
  const ctx=makeCtx(core),wc=new WalkCore(core.m),v=ctx.walk.v;
  const o=wc.reset(PLACE.floor);
  assert.ok(o.open&&!o.craft&&core.s.onGround);
  const base=withLine26(withVisit(withDeck(new OpenSolids())));
  const plan=withHold27(withClearance26(base,wc,null,ctx),ctx);
  const land=new LandTeller(wc,plan);
  Object.assign(v,{core:wc,ctx26:ctx,land,look:{heading:0,pitch:0},warp:1});
  function place(s,c){
    land.round(s,c,Infinity);
    assert.ok(wc.put(s,c),'clear placement '+s+' / '+c);
  }
  function step(n){
    plan.sync26(land);land.round(o.s,o.c);
    wc.step(n);
    assert.equal(land.left,0);
  }
  const forward=(heading,jump=false)=>wc.controls({heading,pitch:0,fwd:1,right:0,run:true,jump});
  return {core,ctx,v,o,wc,plan,land,place,step,forward};
}

test('the temporary rail has one live authority and clears existing equipment',()=>{
  const ctx=makeCtx({s:{t:0}});
  const base={solids:()=>[],sync26:()=>false};
  assert.equal(withHold27(null,ctx),null);
  assert.equal(withHold27(base,{}),base);
  const p=withHold27(base,ctx),all=()=>p.solids(DECK_S-500,DECK_S+500);
  const boxes=all();
  assert.equal(boxes.length,4);
  for(const b of boxes){
    assert.equal(b.kind,'gateway-stop');
    const x=b.s-DECK_S;
    for(const obstacle of standing()){
      if(obstacle.h0>=b.h1)continue;
      assert.ok(obstacle.s0>=x+b.l/2||obstacle.s1<=x-b.l/2||
        obstacle.c0>=b.c+b.w/2||obstacle.c1<=b.c-b.w/2,obstacle.what);
    }
  }
  const n=boxes.find(q=>q.c>0);
  near(n.c+n.w/2+WALK.radius,stop.c);
  assert.deepEqual(p.solids(1,200),[]);
  let count=0;
  const tile={invalidate18(){count++;}};
  for(const [obj,key,blocked] of [[ctx.home24,'active',true],[ctx.walk.v,'on',false],[ctx.ferry27,'gate',false]]){
    obj[key]=blocked;
    assert.ok(p.sync26(tile));
    assert.deepEqual(all(),[]);
    assert.equal(p.sync26(tile),false);
    obj[key]=!blocked;
    assert.ok(p.sync26(tile));assert.deepEqual(all(),boxes);
  }
  assert.equal(count,6);
});

test('one stage assembly, the same lamp phase in both eyes and no stale hardware',()=>{
  const stage={scene:new T.Scene()},ctx=makeCtx({s:{t:0}});
  const group=holdLights27(stage,ctx);
  assert.equal(stage.scene.children.length,1);assert.equal(group.children.length,2);
  const [frame,signals]=group.children;
  assert.ok(frame.isInstancedMesh&&signals.isInstancedMesh&&frame.count+signals.count<1600);
  const m=new T.Matrix4(),v=new T.Vector3();
  let liveCap=false;
  for(let i=0;i<signals.count;i++){
    signals.getMatrixAt(i,m);v.setFromMatrixPosition(m);
    const s=RF*Math.atan2(v.x,v.z),h=RF-Math.hypot(v.x,v.z);
    if(Math.abs(s-stop.s)<3&&Math.abs(v.y-45.04)<.01&&Math.abs(h-1.36)<.01)liveCap=true;
  }
  assert.ok(liveCap);
  const light=signals.material.color.clone();
  assert.equal(holdLights27(stage,ctx),group);
  assert.ok(light.equals(signals.material.color));
  ctx.core.s.t=.5;holdLights27(stage,ctx);
  assert.ok(!light.equals(signals.material.color));
  let disposed=0;
  for(const q of [frame,signals])for(const item of [q,q.material,q.geometry])
    item.addEventListener('dispose',()=>disposed++);
  ctx.home24.active=true;
  holdLights27(stage,ctx);clearLights27(stage);
  assert.equal(disposed,6);assert.equal(group.parent,null);assert.equal(stage.scene.children.length,0);
  ctx.home24.active=false;
  assert.notEqual(holdLights27(stage,ctx),group);
  ctx.ferry27.gate=false;
  holdLights27(stage,ctx);
  assert.equal(stage.scene.children.length,0);
});

for(const plain of [false,true])test((plain?'plain':'WASM')+' walker cannot run or jump through, then walks on with forward still pressed',async()=>{
  const {core,ctx,wc,o,place,step,forward}=await floor(plain);
  const before=core.hash();
  place(stop.s,stop.c+4);
  forward(-Math.PI/2);
  step(35);
  forward(-Math.PI/2,true);
  let top=0;
  for(let i=0;i<150;i++){
    step(1);top=Math.max(top,o.h);
    assert.ok(o.c>=stop.c-1e-6);
  }
  assert.ok(top>.8);
  near(o.c,stop.c);
  assert.ok(!wc.put(stop.s,stop.c-WALK.radius-.11));
  forward(-Math.PI/2);
  step(40);
  near(o.c,stop.c);
  // The same unbroken press starts from rest once the complete parking
  // proof releases the line. No body reset and no simulated input event.
  ctx.ferry27.gate=false;
  step(1);assert.ok(o.c<stop.c&&o.c>stop.c-.01);
  step(140);
  assert.ok(o.c<37&&o.c>32);
  assert.equal(core.hash(),before);
});

test('side returns and the far side stop the native walker from going around the marked line',async()=>{
  const {plan,o,place,step,forward}=await floor();
  for(const b of plan.solids(DECK_S-400,DECK_S+400).filter(q=>q.kind==='gateway-stop')){
    const across=b.w>b.l;
    const dir=Math.sign(across?b.s-DECK_S:b.c);
    const s=across?b.s:DECK_S+74,c=across?0:b.c;
    place(s+(across?dir*3:0),c+(across?0:dir*3));
    forward(across?(dir<0?0:Math.PI):-dir*Math.PI/2);
    step(180);
    near(across?o.s:o.c,(across?s:c)+dir*(WALK.radius+Math.min(b.l,b.w)/2),.003);
  }
});

test('the moving train docks and a passenger can exit through the true Gateway door during a hold',async()=>{
  const {v,wc,o,land,place,step,forward}=await floor();
  const V=STOPS26.riviera;
  place(V.s,V.c);
  const line=new Line26();
  assert.ok(clearLanding26(v,G));
  assert.ok(line.start(v,'gateway').ok);
  const m=line.trip;
  step(m.dockTick);line.step(v,m.dockTick);
  assert.ok(m.landed&&!m.held);
  step(m.ticks-m.dockTick);
  assert.ok(line.step(v,m.ticks-m.dockTick).ok);
  near(o.s,G.s);near(o.c,G.c);
  forward(-Math.PI/2);
  step(200);assert.ok(o.c<G.approach.c&&o.c>stop.c);
  step(160);near(o.c,stop.c);
  assert.equal(land.left,0);assert.equal(wc.o.craft,0);
});
