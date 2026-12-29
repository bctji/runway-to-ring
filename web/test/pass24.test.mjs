// CPU observations only. A fresh private Wasm core supplies the air profile
// and two real recordings. No browser storage, GPU or audio output. MIT.
import test from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {Pass24} from '../src/pass24.js';
import {frame24} from '../src/district24-horizon.js';
import {RING} from '../src/core.js';
import {GAP} from '../src/boom-math.js';
import {ROUND} from '../src/boom-wheel.js';
import {sub,scale,cross,dot,length} from '../src/frames.js';
import {turnAboutAxis} from '../src/walk-math.js';
import {FlightTape08} from '../src/flight-tape08.js';
import {decodeArrival} from '../src/arrival-track.js';
import {LevelPass08} from '../src/sonic08.js';
import {BOOM_OUT} from '../src/boom-hud.js';
import {SCENE} from '../src/scenes-cards.js';
import {Engine} from '../src/sound-engine.js';
import {newInputs,newMix,mix} from '../src/sound-mix.js';
import {fakeAudio,reach} from './fake-audio.mjs';
import {vessel,start} from './city-guard-flight.mjs';

const core=await vessel(fileURLToPath(new URL('../generated/orbit_core.js',import.meta.url)));
core.addBlock('boom','_oc_boom_out','_oc_boom_out_len',BOOM_OUT);
start(core,SCENE.deck);
const near=(a,b,tol=1e-6)=>assert.ok(Math.abs(a-b)<tol,`${a} vs ${b} ±${tol}`);
const same=(a,b,tol)=>near(length(sub(a,b)),0,tol);
const radius=p=>Math.hypot(p[0],p[2]);
function station(location='homestead',y=1.65){
  const frame=frame24(location);
  return {location,ear:frame.ring({x:0,y,z:0}),right:frame.X};
}
function finish(q,ear){
  const voices=[];
  for(let i=0;i<4200&&q.playing;i++){
    q.frame(.1,ear);
    if(q.sound.voices.length)voices.push(q.sound.voices);
  }
  assert.ok(q.ended&&!q.playing&&!q.pose,q.error);
  return voices;
}

// Independent envelope check. Unroll the arc and minimize emission time
// plus path delay directly, without asking the playback field for a root.
function predicted(track,ear){
  const tEar=Math.atan2(ear[0],ear[2]);
  function arrival(t,wrapped=false){
    const {at:p,sound}=track.read(t),d=Math.atan2(p[0],p[2])-tEar;
    const arc=RING.floor*Math.abs(Math.atan2(Math.sin(d),Math.cos(d)));
    return t+Math.hypot(wrapped?ROUND-arc:arc,p[1]-ear[1],radius(p)-radius(ear))/sound;
  }
  let low=0,high=10;
  for(let i=0;i<40;i++){
    const t=(low+high)/2;
    if(track.read(t).mach<1)low=t;else high=t;
  }
  const returning=arrival(high,true);
  low=8;high=10.5;
  for(let i=0;i<40;i++){
    const x=(2*low+high)/3,y=(low+2*high)/3;
    if(arrival(x)<arrival(y))high=y;else low=x;
  }
  return {direct:arrival((low+high)/2),returning};
}

for(const [location,level] of [['homestead',1.65],['riviera',73.5]]){
  test(location+' · curved pass, two Doppler branches and a weaker returning pressure pair',t=>{
    const q=new Pass24({core}),view=station(location,level),frame=frame24(location),before=core.hash();
    assert.ok(q.play(view));
    const target=predicted(q.track,view.ear);
    near(q.pass,10);
    for(const t of [.01,1,2.2,8.6,10,12,17.95]){
      const p=q.track.read(t);
      near(radius(p.at),RING.floor-125);
      near(length(p.velocity),p.speed);
      same(cross(p.fwd,p.up),p.right);near(length(p.right),1);near(dot(p.fwd,p.up),0);
      same(scale(sub(q.track.read(t+.0001).at,q.track.read(t-.0001).at),5000),p.velocity,.0001);
    }
    for(let i=0;i<100;i++){
      q.frame(.1,view);
      assert.equal(q.sound.voices.length,0,'no instantaneous drive sound');
    }
    same(frame.point(q.pose.at),[65,125,0]);
    same(frame.local(q.pose.velocity),[0,0,430]);
    near(q.range,Math.hypot(65,125-level));
    near(q.pose.mach,430/q.pose.sound);
    assert.ok(q.pose.density>0&&q.pose.pressure>0&&q.pose.qbar>19000);
    const voices=finish(q,view);
    assert.ok(voices.some(v=>v.length===2&&v[0].reversed!==v[1].reversed));
    assert.deepEqual(q.shocks.map(h=>h.kind),['nose','tail','nose','tail']);
    const [first,tail,back,after]=q.shocks;
    near(first.arrival,target.direct,.0002);
    near(back.arrival,target.returning,.003);
    near(tail.arrival-first.arrival,GAP);near(after.arrival-back.arrival,GAP);
    assert.ok(!first.wrapped&&back.wrapped&&back.level<first.level&&back.arrival>q.duration);
    for(const h of q.shocks){
      assert.ok(h.arrival<=h.at&&h.arrival>h.emission&&!h.routed);
      near(h.arrival-h.emission,h.distance/q.track.read(0).sound);
    }
    assert.equal(core.hash(),before);
    t.diagnostic(JSON.stringify({location,arrivals:q.shocks.map(h=>h.arrival),end:q.at}));
    q.dispose();
  });
}

test('Timer, external hold, slow frames, independent replay, seeking, motion, glass and vacuum',()=>{
  const q=new Pass24({core}),view=station();
  assert.ok(q.play({...view,delay:10}));
  near(q.eta,20);
  q.frame(.2,view);q.pause();
  q.frame(1,view);near(q.wait,9.8);assert.equal(q.pose,null);
  q.pause(false);q.frame(.3,{...view,paused:true});near(q.wait,9.8);
  q.frame(.2,{...view,right:null});near(q.wait,9.8);
  for(let i=0;i<49;i++)q.frame(.2,view);
  near(q.at,0);assert.ok(q.pose);
  q.seek(9.95);assert.ok(q.paused);
  q.pause(false);q.frame(.8,view);
  assert.deepEqual(q.sound.hits.map(h=>h.kind),['nose','tail']);
  const exterior=q.shocks[0],volume=q.sound.voices[0].drive;
  q.seek(9.95);q.pause(false);
  q.frame(.8,{...view,inside:true,right:scale(view.right,-1)});
  const interior=q.shocks[0];
  near(interior.pan,-exterior.pan);near(interior.level/exterior.level,.23);
  assert.ok(interior.cutoff<exterior.cutoff&&q.sound.voices[0].drive<volume*.3);
  q.seek(10.5);q.pause(false);q.frame(.2,view);
  assert.deepEqual(q.shocks.map(h=>h.kind),['tail'],'seeking past a wave does not play it');
  q.seek(84);q.pause(false);q.frame(1,view);
  assert.ok(!q.pose&&q.shocks[0].wrapped);
  assert.ok(q.replay());near(q.wait,10);assert.equal(q.shocks.length,0);
  q.stop();assert.ok(!q.playing&&!q.pose);
  assert.ok(q.replay());
  q.seek(9.9);q.pause(false);
  for(let i=1;i<81;i++){
    const ear=frame24(view.location).ring({x:i*.08,y:1.65,z:0});
    q.frame(.01,{...view,ear});
  }
  assert.ok(q.shocks[0].arrival<exterior.arrival,'walking closer advances reception');
  q.play(view);
  const empty=station('homestead',305);
  assert.equal(finish(q,empty).length,0);assert.equal(q.shocks.length,0);
  q.dispose();
});

test('Existing protected mixer receives pulses only when enabled. Pause, mute and stop release their own sources',()=>{
  const {ac,sent}=fakeAudio(),engine=new Engine(ac,{fine:false});
  engine.apply(mix(Object.assign(newInputs(),{scene:1,open:1,onRing:1,volume:.6,warp:1}),newMix()),0,true);
  const sound={engine,on:true,volume:()=>.6,set(){assert.fail('the review cannot change the parked ship mixer')}};
  const q=new Pass24({core,sound}),view=station();
  q.play(view);q.seek(10);q.pause(false);
  const advance=()=>{ac.currentTime+=.02;q.frame(.02,view)};
  for(let i=0;i<17;i++)advance();
  const bank=q.audio.bank;
  assert.ok(bank&&bank.sources.size&&q.shocks[0].routed);
  assert.ok(reach(bank.master,engine.limiter)>0&&reach(bank.master,engine.master)>0);
  assert.equal(reach(bank.master,engine.ui),0);
  assert.ok(q.audio.cache.get('nose').getChannelData(0).some(s=>Math.abs(s)>.01));
  q.pause();assert.ok(bank.closed&&!q.audio.bank);
  q.pause(false);advance();const second=q.audio.bank;
  sound.on=false;advance();assert.ok(second.closed&&!q.audio.bank);
  for(let i=0;i<20;i++)advance();
  assert.ok(!q.shocks[1].routed&&!q.audio.cache.has('tail'));
  sound.on=true;advance();
  assert.equal(q.shocks.length,2);assert.ok(!q.audio.cache.has('tail'));
  const last=q.audio.bank;assert.ok(last);
  q.stop();assert.ok(last.closed&&!q.audio.bank);
  assert.equal(q.audio.failed,'');
  assert.ok(sent.every(entry=>entry.slice(1).every(Number.isFinite)));
  q.dispose();
});

test('District ear bypasses the retired flight mix but retains the common mute, limiter and volume',()=>{
  const {ac}=fakeAudio(),engine=new Engine(ac,{fine:false});
  engine.apply(mix(Object.assign(newInputs(),{volume:.6,warp:1}),newMix()),0,true);
  engine.mixBus.gain.value=0;
  engine.bus=()=>assert.fail('cannot fall back into a closed scene');
  const room=ac.createGain(),ear=ac.createGain();
  ear.connect(room);room.connect(engine.limiter);
  const bus={ac,engine,ear,now:()=>ac.currentTime+.005};
  const blockSound24={arrival:null};
  const ctx={core,sound:{on:true,engine,volume:()=>.6},blockSound24};
  const q=new Pass24(ctx),view=station();
  assert.ok(q.play(view));q.seek(10);q.pause(false);
  q.frame(.3,view);
  assert.ok(!q.audio.bank&&!q.shocks[0].routed);
  blockSound24.arrival=bus;
  q.frame(.1,view);
  const bank=q.audio.bank;
  assert.ok(bank&&reach(bank.master,room)>0);
  assert.equal(reach(bank.master,engine.mixBus),0);
  assert.ok(reach(bank.master,engine.limiter)>0&&reach(bank.master,engine.master)>0);
  q.frame(.3,view);
  assert.equal(q.audio.bank,bank);
  assert.ok(q.shocks[1].routed&&q.audio.cache.has('tail'));
  room.gain.value=0;
  assert.equal(reach(bank.master,engine.master),0);
  blockSound24.arrival={...bus,engine:{}};
  q.frame(.02,view);
  assert.ok(bank.closed&&!q.audio.bank);
  assert.equal(q.audio.failed,'');
  q.dispose();
});

function capture(scene){
  start(core,scene);
  const tape=core.recorder=new FlightTape08({core,input:{hands:{throttle:1}}});
  try{
    if(scene===SCENE.floor){
      core.m._oc_hands(2);core.read();
      const pilot=new LevelPass08();
      for(let i=0;i<1100;i++){
        core.controls(pilot.command(core,1));core.step(1);
      }
      assert.equal(core.boom.crossings,1);
    }else{
      for(let i=0;i<4200&&!tape.parked;i++)core.step(1);
      assert.ok(tape.parked);
    }
    const track=decodeArrival(tape.snapshot());
    assert.ok(track&&!core.s.crashed);
    return track;
  }finally{core.recorder=null}
}

test('Fresh Wasm arrival and Mach run · exact original, rigidly moved excerpt, unchanged vehicle, archive and walker',async t=>{
  const landing=capture(SCENE.approach),pass=capture(SCENE.floor);
  const hash=core.hash(),before=structuredClone(core.s),original=landing.read(12);
  const tracks=Object.freeze([landing,pass]);
  const walk={v:{on:true,arrival:{tracks},look:{heading:.8,pitch:.3}}};
  const box={arrival:landing,arrivals:async()=>[landing,null,pass]};
  const q=new Pass24({core,walk,blackbox:box}),view=station();
  assert.deepEqual(q.items.map(t=>t.id),[landing.id,pass.id]);
  await q.load();assert.equal(q.items.length,2);
  assert.ok(q.play({...view,mode:'original',id:landing.id})&&!q.staged);
  q.seek(12);assert.deepEqual(q.pose,original);
  q.pose.at.fill(0);
  assert.deepEqual(landing.read(12),original);
  q.seek(landing.touch);
  assert.ok(q.pose.onDeck);
  assert.ok(q.play({...view,mode:'local',id:landing.id})&&q.staged);
  assert.equal(q.track.touch,null);
  assert.ok(finish(q,view).length>0);
  assert.equal(q.shocks.length,0,'subsonic arrivals do not produce sonic cracks');
  assert.ok(q.play({...view,mode:'local',id:pass.id}));
  for(let t=0;t<q.duration;t+=.2){
    const a=pass.read(t+q.track.from),b=q.track.read(t);
    for(const k of ['fwd','up','right','velocity'])same(turnAboutAxis(a[k],q.track.angle),b[k]);
    near(radius(b.at),radius(a.at));near(b.at[1]-a.at[1],q.track.offset);
    for(const k of ['speed','throttle','gear','mach','density','nozzle','inAir','sound'])
      assert.equal(a[k],b[k]);
  }
  assert.ok(finish(q,view).length>0);
  assert.deepEqual(q.shocks.map(h=>h.wrapped),[false,false,true,true]);
  assert.equal(core.hash(),hash);assert.deepEqual(core.s,before);
  assert.deepEqual(landing.read(12),original);
  assert.equal(walk.v.arrival.tracks,tracks);
  assert.deepEqual(walk.v.look,{heading:.8,pitch:.3});
  t.diagnostic(JSON.stringify({arrivalSeconds:landing.duration,contact:landing.touch,
    sonicSeconds:pass.duration,excerpt:q.duration,pairs:q.shocks.map(h=>h.arrival),hash}));
  q.dispose();
});

test('Unavailable, corrupt or late archives cannot switch or resurrect a personal pass',async()=>{
  const pending=[],box={arrivals:()=>new Promise(resolve=>pending.push(resolve))};
  const q=new Pass24({core,blackbox:box}),ear=station();
  assert.equal(q.play({mode:'original'}),false);
  assert.equal(q.play({mode:'local'}),false);
  assert.equal(q.play({delay:NaN}),false);
  assert.ok(q.play(ear));
  const track=q.track,a=q.load(),b=q.load();
  pending[1]([{...track,id:'new'},null,{id:'corrupt',duration:10,read(){throw Error()}}]);
  await b;
  pending[0]([{...track,id:'stale'}]);await a;
  assert.deepEqual(q.items.map(i=>i.id),['new']);
  assert.equal(q.track,track);
  const later=q.load();q.dispose();
  pending[2]([{...track,id:'late'}]);await later;
  assert.equal(q.items.length,0);assert.equal(q.replay(),false);
});
