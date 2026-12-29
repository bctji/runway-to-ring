// Real fixed-step flight and the game's real Web Audio routing. A fake
// audio device records nodes, gains and sample buffers. No loudspeaker. MIT.
import test from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {Beacon27} from '../src/beacon27.js';
import {acousticRange27} from '../src/beacon27-geometry.js';
import {DT} from '../src/core.js';
import {District24} from '../src/district24.js';
import {frame24} from '../src/district24-horizon.js';
import {BlockSound24} from '../src/block-sound24.js';
import {SCENE} from '../src/scenes-cards.js';
import {CRAFT_OUT} from '../src/craft-motion.js';
import {BOOM_OUT} from '../src/boom-hud.js';
import {GAP} from '../src/boom-math.js';
import {C_OPEN} from '../src/sound-ring.js';
import {LevelPass08} from '../src/sonic08.js';
import {viewAxes} from '../src/walk-math.js';
import {Engine} from '../src/sound-engine.js';
import {newInputs,newMix,mix} from '../src/sound-mix.js';
import {fakeAudio,reach} from './fake-audio.mjs';
import {vessel,start} from './city-guard-flight.mjs';

const core=await vessel(process.env.ORBIT_CORE||fileURLToPath(new URL('../generated/orbit_core.js',import.meta.url)));
core.addBlock('craft','_oc_craft_out','_oc_craft_out_len',CRAFT_OUT);
core.addBlock('boom','_oc_boom_out','_oc_boom_out_len',BOOM_OUT);
const near=(x,y,e=1e-6)=>assert.ok(Math.abs(x-y)<e,`${x} vs ${y} ±${e}`);
const area=new District24();area.goto('pool');
const frame=frame24('riviera'),ear=area.view;
const obs={frame,ear,heading:ear.yaw,pitch:ear.pitch,right:{x:Math.cos(ear.yaw),y:0,z:Math.sin(ear.yaw)}};
const head=frame.ring(ear);

function station(){
  const {ac,sent}=fakeAudio();ac.state='running';
  const engine=new Engine(ac,{fine:false});
  // The stand-in applies scheduled values immediately. Preserve the
  // current gate until BlockSound24's 176 ms watchdog would really fire.
  const gain=ac.createGain;
  ac.createGain=()=>{
    const node=gain(),p=node.gain,target=p.setTargetAtTime.bind(p);
    p.setTargetAtTime=(v,t,tau)=>{const now=p.value;target(v,t,tau);if(t>ac.currentTime)p.value=now};
    return node;
  };
  engine.apply(mix(Object.assign(newInputs(),{volume:.7,warp:1}),newMix()),0,true);
  const sound={engine,on:true,volume:()=>.7,set(){assert.fail('cannot take over aircraft audio')}};
  const ctx={core,sound,home24:{active:true,area}};
  const room=ctx.blockSound24=new BlockSound24(ctx),live=new Beacon27(ctx);
  function listen(dt=DT,o=obs){
    ac.currentTime+=dt;area.s.time+=dt;
    room.update(area,dt,o);
    live.frame(dt,o);
    return live.sound;
  }
  listen(0);
  return {ctx,live,ac,sent,engine,room,sound,listen};
}

test('arrival from the real fix, engine and impact delayed through the moving air, no fake boom',t=>{
  start(core,SCENE.approach);core.surface17=true;core.enableSurface17();
  const live=new Beacon27({core});
  live.frame(0,obs);
  const first=live.at+acousticRange27(live.pose.at,head)/C_OPEN;
  const hits=[];
  let onset,contact;
  for(let i=1;i<=4300;i++){
    core.step(1);live.step();
    if(live.pose.onDeck&&!contact)contact=core.deck.tdT+acousticRange27(live.pose.at,head)/C_OPEN;
    if(i%5)continue;
    live.frame(.1,obs);
    if(live.at+1e-6<first){
      assert.ok(!live.sound.voices.length&&live.sound.next>0);
      near(live.at+live.sound.next,first,2*DT);
    }
    for(const v of live.sound.voices){
      onset??=live.at;
      assert.ok(v.emission<live.at&&v.delay>0);
      near(v.emission+v.delay,live.at);
      near(v.distance/v.delay,C_OPEN);
    }
    hits.push(...live.sound.hits);
  }
  assert.ok(core.deck.onDeck&&!core.s.crashed);
  assert.ok(onset>=first&&onset-first<=.1);
  const impacts=hits.filter(h=>h.kind==='touch');
  assert.equal(impacts.length,1);
  near(impacts[0].emission,core.deck.tdT);
  near(impacts[0].arrival,contact);
  assert.ok(impacts[0].arrival>core.deck.tdT+10,'touch must travel the remaining arc to the pool');
  assert.ok(hits.some(h=>h.kind==='idle'));
  assert.equal(live.shocks.length,0);
  assert.ok(!live.sound.voices.length);
  assert.ok(live.audio.field.segments.length<1300,'expired engine history is released');
  t.diagnostic(JSON.stringify({first,onset,impact:impacts[0],shutdown:hits.at(-1)}));
  live.dispose();core.surface17=false;
});

test('Wasm Mach crossing drives the two arriving pressure pulses through the protected district ear',t=>{
  start(core,SCENE.floor);core.m._oc_hands(2);core.read();
  const pass=new LevelPass08(),{live,ac,sent,engine,room,sound,listen}=station();
  const step=()=>{core.controls(pass.command(core,1));core.step(1);live.step();return listen()};
  let bank,firstLaunch=live.at;
  for(let i=0;i<900&&!live.shocks.length;i++){
    const heard=step();
    if(live.at-firstLaunch<8)assert.equal(heard.voices.length,0);
    if(!heard.voices.length)continue;
    bank=live.audio.bank;
    assert.ok(bank&&heard.routed);
    assert.ok(reach(bank.master,engine.limiter)>0);
    assert.ok(reach(bank.master,ac.destination)>0);
    assert.equal(reach(bank.master,engine.mixBus),0);
    assert.equal(reach(bank.master,engine.ui),0);
    assert.equal(reach(bank.master,room.ear),1);
    assert.ok(bank.loops[0].drive.gain.value>0);
    assert.ok(bank.loops[0].wind.gain.value>0);
    assert.ok(bank.sources.size<=20);
  }
  assert.equal(core.boom.crossings,1);
  assert.equal(live.shocks.length,1);
  const nose=live.shocks[0];
  assert.equal(nose.kind,'nose');
  assert.ok(nose.routed&&!nose.wrapped);
  near(nose.arrival-nose.emission,nose.distance/C_OPEN);
  assert.ok(nose.at>=nose.arrival&&nose.at-nose.arrival<DT);
  assert.ok(live.audio.cache.get('nose').getChannelData(0).some(x=>Math.abs(x)>.01));
  const time=core.s.t,hash=core.hash();
  listen(0);
  assert.equal(live.audio.bank,bank,'zero-step refresh cannot restart the attack');
  assert.equal(live.sound.hits.length,0,'a second eye does not repeat a hit');
  listen(0,{...obs,paused:true});
  assert.ok(bank.closed&&!live.audio.bank);
  assert.equal(reach(bank.master,ac.destination),0);
  assert.equal(core.s.t,time);assert.equal(core.hash(),hash);
  sound.on=false;
  for(let i=0;i<25;i++)step();
  assert.equal(live.shocks.length,2);
  const tail=live.shocks[1];
  assert.equal(tail.kind,'tail');near(tail.arrival-nose.arrival,GAP);
  assert.ok(!tail.routed&&!live.audio.cache.has('tail'));
  sound.on=true;step();
  assert.ok(live.sound.routed&&!live.audio.cache.has('tail'));
  const cool=live.audio.bank;
  ac.state='suspended';step();
  assert.ok(cool.closed&&!live.sound.routed);
  ac.state='running';step();
  assert.equal(live.shocks.length,2);
  assert.ok(live.audio.bank);
  assert.equal(live.audio.failed,'');
  assert.ok(sent.every(item=>item.slice(1).every(Number.isFinite)));
  t.diagnostic(JSON.stringify(live.shocks));
  live.dispose();room.dispose();
});

test('walking switches to the walk mixer without replaying or losing the moving wave field',()=>{
  start(core,SCENE.approach);
  const {ctx,live,ac,engine,room,listen}=station();
  for(let i=0;i<250;i++){core.step(1);live.step();listen()}
  const bank=live.audio.bank,field=live.audio.field;
  assert.ok(bank);
  room.dispose();ctx.home24.active=false;
  const axes=viewAxes(Math.atan2(head[0],head[2]),.4,.25);
  const view={eye:head,fwd:axes.fwd,lean:axes.up};
  core.step(1);live.step();live.walk(.02,view);
  const active=live.audio.bank;
  assert.ok(bank.closed&&active&&active!==bank&&live.audio.field===field);
  assert.ok(reach(active.master,engine.mixBus)>0&&reach(active.master,ac.destination)>0);
  assert.ok(live.sound.voices[0].emission<live.at-3,'old wave, new listener');
  live.walk(0,view,{paused:true});
  assert.ok(active.closed&&!live.audio.bank);
  live.dispose();
});

test('source gaps and a reset leave no invented sky sound or repeated arrivals',()=>{
  start(core,SCENE.approach);
  const {live,room,listen}=station();
  for(let i=0;i<260;i++){core.step(1);live.step();listen()}
  const first=live.audio.bank;
  assert.ok(first);
  // Native steps nobody observed must not connect two remote poses or
  // dump a backlog of events into a reconnected device.
  core.step(30);live.step();listen(30*DT);
  assert.ok(first.closed&&!live.audio.bank&&!live.sound.hits.length);
  const retired=live.audio;
  core.reset();core.m._oc_world(1);core.read();live.step();
  assert.notEqual(live.audio,retired);
  live.frame(.02,obs);
  assert.ok(!live.pose.inAir&&!live.audio.field&&!live.sound.voices.length);
  assert.equal(live.sound.delay,null);
  assert.equal(live.track.reason,'far');
  assert.ok(!live.pose.mach);
  live.dispose();room.dispose();
});

test('a disconnected observer misses the elapsed nose pulse and can still hear the travelling tail',()=>{
  start(core,SCENE.floor);core.m._oc_hands(2);core.read();
  const pass=new LevelPass08(),{live,room,listen}=station();
  const advance=()=>{core.controls(pass.command(core,1));core.step(1);live.step()};
  for(let i=0;i<783;i++){advance();listen()}
  const field=live.audio.field,bank=live.audio.bank;
  assert.ok(bank&&!live.shocks.length&&core.boom.crossings===1);
  for(let i=0;i<10;i++){advance();live.quiet()}
  assert.ok(bank.closed&&!live.audio.bank&&field===live.audio.field);
  assert.ok(field.segments.length>0);
  for(let i=0;i<24;i++){advance();listen()}
  assert.deepEqual(live.shocks.map(h=>h.kind),['tail']);
  assert.ok(live.shocks[0].routed);
  live.dispose();room.dispose();
});
