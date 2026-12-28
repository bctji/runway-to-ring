// Exercise the suit's measured load paths and their lifetime in the actual
// mixer. The audio graph is a stand-in; these tests never open a device. MIT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fakeAudio, reach } from './fake-audio.mjs';
import { Engine } from '../src/sound-engine.js';
import { mix, newMix, newInputs } from '../src/sound-mix.js';
import { EvaAudio16, packLevels16 } from '../src/eva-audio16.js';
import { EvaCore16 } from '../src/eva-core16.js';
import { PLACE, WalkCore } from '../src/walk-core.js';
import { stand, skip } from './sound-stand.mjs';

const inputs = () => Object.assign(newInputs(), { scene:1, open:1, warp:1, volume:.65, muted:0 });
const reading = () => ({ active:true, charge:.8, air:500, v:[30,0,0], wind:[4,0,0],
  pressure:101325, thrust:2130, line:0, tension:0, winchW:0, grounded:false });
const graph = (a,b) => a === b || a.to.some(n => graph(n,b));

test('EVA audio • vacuum removes visor rush, never harness force or measured motor work', () => {
  const o={...reading(),line:15,tension:850,winchW:2000};
  const dense=packLevels16(o), thin=packLevels16({...o,pressure:101325/4});
  const vacuum=packLevels16({...o,pressure:0});
  assert.ok(dense.rush>0 && dense.thrust>0 && dense.load>0 && dense.motor>0);
  assert.equal(thin.rush,dense.rush*.5);
  assert.deepEqual(vacuum,{...dense,rush:0});
  assert.equal(packLevels16({...o,v:o.wind}).rush,0);
  assert.equal(packLevels16({...o,snag:true}).motor,0);
  assert.equal(packLevels16({...o,line:0}).load,0);
  assert.equal(packLevels16({...o,thrust:0}).thrust,0);
  assert.ok(Object.values(packLevels16({v:[Infinity],wind:[NaN]})).every(Number.isFinite));
});

function prepare() {
  const {ac,sent}=fakeAudio();
  ac.state='running';
  const engine=new Engine(ac,{fine:false,wait:true}), layer=new EvaAudio16(), i=inputs();
  engine.apply(mix(i,newMix()),0,true);
  const o=reading(), ctx={xr:{active:true,foot:{mode:'walk'},session:{visibilityState:'visible'}},state:{}};
  const v={core:{o:{t:1}},eva:{pack:{o}},on:true};
  const first=ac.nodes.length;
  const advance=(dt=.02)=>{
    v.core.o.t+=dt;
    ac.currentTime+=.02;
    layer.update(ctx,engine,i,{v});
  };
  return {ac,sent,engine,layer,o,i,ctx,advance, nodes:()=>ac.nodes.slice(first)};
}

test('EVA audio • one voice per suit and one pulse per transition on the existing limiter', () => {
  const {engine,layer,o,advance,nodes,sent,ac}=prepare();
  const sources=()=>nodes().filter(n=>n.kind==='source');
  advance();
  assert.ok(layer.live);
  assert.ok(sources().every(n=>graph(n,engine.around)));
  assert.ok(reach(engine.around,engine.master)>0 && reach(engine.around,engine.limiter)>0);
  assert.equal(reach(engine.around,engine.ui),0);
  assert.equal(sources().filter(n=>n.loop).length,1);
  const armed=sources().length;
  for(let k=0;k<50;k++)advance();
  assert.equal(sources().length,armed);
  o.line=15;
  advance(0);
  assert.equal(sources().length,armed);
  advance();
  const latched=sources().length;
  assert.ok(latched>armed);
  advance();
  assert.equal(sources().length,latched);
  o.tension=2200;
  advance();
  const loaded=sources().length;
  assert.equal(loaded,latched+1);
  for(const tension of [600,720,680,840]){o.tension=tension;advance();}
  assert.equal(sources().length,loaded);
  o.line=0;
  advance();
  assert.equal(sources().length,loaded+1);
  o.grounded=true;
  advance();
  assert.equal(sources().length,loaded+2);
  assert.ok(sent.some(([type,gain,t])=>type==='target'&&gain===0&&t>ac.currentTime+.1));
  assert.ok(sent.every(s=>s.slice(1).every(Number.isFinite)));
});

test('EVA audio • stow, loss of tracking, review, failure and mute release loops without replaying stale events', () => {
  const {ac,ctx,o,i,layer,advance,nodes}=prepare();
  for (const stop of [
    ()=>{i.volume=0;}, ()=>{i.muted=1;}, ()=>{i.skipping=1;}, ()=>{i.warp=0;},
    ()=>{o.active=false;}, ()=>{o.failed=true;}, ()=>{ctx.state.held=true;},
    ()=>{ctx.xr.foot.mode='pause';}, ()=>{ctx.xr.menu=true;},
    ()=>{ctx.xr.review={active:true};}, ()=>{ctx.xr.session.visibilityState='hidden';},
    ()=>{ctx.replay={playing:true};}, ()=>{ac.state='suspended';},
  ]) {
    Object.assign(o,reading(),{failed:false});
    Object.assign(i,inputs());
    ctx.xr={active:true,session:{visibilityState:'visible'},foot:{mode:'walk'}};
    ctx.replay=null;
    ctx.state.held=false;
    ac.state='running';
    advance();
    assert.ok(layer.live);
    const motor=nodes().filter(n=>n.kind==='source'&&n.loop).at(-1);
    let stopped=false;
    motor.stop=()=>{stopped=true;};
    stop();
    advance();
    assert.equal(layer.live,null);
    assert.equal(layer.last,null);
    assert.ok(stopped);
  }
  layer.stop();layer.stop();
});

test('EVA audio • live walk mixer suppresses walking contacts and the outdoor bed, then honors mute', {skip}, async()=>{
  const L=await stand({wait:true});
  const {core,ctx,ac}=L;
  assert.equal(core.m._oc_world(1),1);
  assert.equal(core.m._oc_scene(8),1);
  core.read();
  const wc=new WalkCore(core.m);
  wc.reset(PLACE.craft);
  const pack=new EvaCore16(wc);
  assert.ok(pack.arm(0,0));
  const v={core:wc,look:{heading:0,pitch:0},on:true,warp:1,eva:{pack}};
  ctx.walk={v};
  ctx.xr={active:true,foot:{mode:'walk'},session:{visibilityState:'visible'}};
  const starts=[],stops=[];
  const buffer=ac.createBufferSource;
  ac.createBufferSource=()=>{
    const n=buffer(); starts.push(n);
    n.stop=()=>stops.push(n);
    return n;
  };
  L.watch('step','land','bell','door','bubble');
  for (let k=0;k<15;k++) {
    ac.currentTime+=.02;
    pack.step({lift:1});
    core.step(1);
    ctx.sound.headsetFrame(k*20);
  }
  const lobes=starts.filter(n=>n.loop&&n.buffer===ctx.sound.engine.noiseBuf&&graph(n,ctx.sound.engine.around));
  assert.equal(lobes.length,1);
  assert.equal(ctx.sound.targets.place,0);
  assert.equal(ctx.sound.targets.eyeWind,0);
  assert.equal(ctx.sound.targets.wheel,0);
  assert.deepEqual(L.events,[]);
  ctx.sound.mute(true);
  assert.ok(stops.includes(lobes[0]));
});
