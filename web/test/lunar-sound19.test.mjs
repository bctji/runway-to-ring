// Real expedition snapshots and the flight mixer, no browser or device. MIT.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Engine} from '../src/sound-engine.js';
import {mix,newInputs,newMix} from '../src/sound-mix.js';
import {LunarSound19} from '../src/lunar-sound19.js';
import {Expedition19} from '../src/expedition19.js';
import {planLunar19,startLunar19} from '../src/lunar19.js';
import {fakeAudio} from './fake-audio.mjs';
import {stand,skip} from './sound-stand.mjs';

let landing;
function mission(ctx,wait=.05) {
  const m=new Expedition19(ctx);
  landing??=planLunar19({prop:30000,route:'land',site:'near',entryMode:'brake-interface'});
  Object.assign(m,{plan:landing,flight:startLunar19(landing),wait,rate:1,
    camera:'cockpit',running:true,route:'land'});
  m.result=m.read();
  return m;
}
function rig() {
  const {ac,sent}=fakeAudio();
  ac.state='running';
  const engine=new Engine(ac,{fine:false,wait:true});
  const native=mix(Object.assign(newInputs(),{volume:.65,warp:1,muted:0}),newMix());
  engine.apply(native,0,true);
  const sound={engine,on:true,level:.65,volume(){return this.level;}};
  const ctx={core:{},state:{},xr:{active:false},sound};
  const m=mission(ctx), ear=new LunarSound19(ctx);
  const first=ac.nodes.length;
  sent.length=0;
  function draw(dt=.02) {
    ac.currentTime+=dt;
    const paused=!m.running||ctx.xr.menu;
    if(!paused)m.update(dt);
    ear.update(m,ac.currentTime,paused);
  }
  const layers=()=>ac.nodes.slice(first);
  const sources=()=>layers().filter(n=>n.kind==='source');
  const hits=()=>sent.filter(([op])=>op==='ramp');
  return {ac,ctx,m,sound,engine,native,ear,sent,draw,layers,sources,hits};
}
function wired(a,b) { return a===b||a.to.some(next=>wired(next,b)); }

test('Lunar cockpit • one source, measured thrust, no sound routed around the shared limiter',()=>{
  const {ac,m,sound,engine,native,ear,sent,draw,layers,sources,hits}=rig();
  draw();
  assert.equal(m.result.phase,'window');
  assert.equal(hits().length,0);
  assert.equal(engine.mixBus.gain.value,0);
  assert.equal(engine.ui.gain.value,0);
  assert.equal(engine.master.gain.value,sound.volume());
  assert.equal(sources().length,1);
  const [src]=sources();
  assert.equal(src.buffer,engine.noiseBuf);
  assert(wired(src,engine.limiter)&&wired(engine.limiter,engine.master));
  assert(!wired(src,engine.mixBus)&&!wired(src,engine.ui));
  const count=layers().length;
  draw();draw();
  assert.equal(m.result.phase,'injection');
  assert.equal(hits().length,2);
  assert(m.result.fuelRate>0&&m.result.throttle>0);
  const before=structuredClone(m.result);
  ear.update(m,ac.currentTime,false); // second eye
  assert.deepEqual(m.result,before);
  assert.equal(hits().length,2);
  sound.level=.27;
  for(let i=0;i<50;i++)draw();
  assert.equal(layers().length,count);
  assert.equal(engine.master.gain.value,.27);
  assert(sent.some(([op,value,t])=>op==='target'&&value===0&&t>ac.currentTime+.1));
  assert(sent.every(row=>row.slice(1).every(Number.isFinite)));
  m.advance(m.result.eta-.04);
  draw();draw();draw();
  assert.equal(m.result.phase,'outbound');
  assert.equal(hits().length,4);
  ear.dispose();ear.dispose();
  assert.equal(src.to.length,0);
  assert.equal(engine.mixBus.gain.value,1);
  assert.equal(engine.master.gain.value,0);
  engine.apply(native,ac.currentTime,true);
  assert.equal(engine.master.gain.value,.65);
  assert.equal(engine.ui.gain.value,.65);
});

test('Lunar cockpit • observed gear travel, latch, then exactly one real supported landing',()=>{
  const {m,draw,ear,hits,sources}=rig();
  m.advance(m.wait+m.plan.landingTime-80);
  m.rate=10;
  let travel=false;
  for(let i=0;i<159;i++) {
    draw(.05);
    travel||=m.result.gear>0&&m.result.gear<1;
  }
  assert(travel);
  assert.equal(m.result.gear,1);
  assert.equal(m.result.phase,'descent');
  assert.equal(hits().length,1);
  draw(.05);draw(.05);
  assert.equal(m.running,false);
  assert.equal(m.result.phase,'surface');
  const contact=m.result.events.at(-1);
  assert.equal(contact.kind,'touchdown');
  assert(Math.abs(contact.sink-.6)<.001);
  assert.equal(hits().length,4); // latch, two valve components, one strut
  assert.equal(hits().at(-1)[1],1.1+1.55*contact.sink/2);
  assert(ear.live);
  for(let i=0;i<15;i++)draw();
  assert.equal(hits().length,4);
  assert.equal(ear.live,null);
  assert.equal(sources()[0].to.length,0);
});

test('Lunar cockpit • Next, skipped contacts, camera switches and session changes never replay events',()=>{
  const {m,ear,draw,sources,hits,engine}=rig();
  draw();
  const first=sources()[0];
  assert(m.next());draw();
  assert.equal(m.result.phase,'injection');
  assert.equal(first.to.length,0);
  assert.equal(hits().length,0);
  m.running=true;draw();
  assert.equal(hits().length,0);
  for(const id of ['chase','moon','earth','chart']) {
    m.camera=id;draw();
    assert.equal(ear.live,null);
    assert.equal(engine.master.gain.value,0);
    assert.equal(engine.mixBus.gain.value,0);
  }
  m.camera='cockpit';draw();
  m.advance(m.plan.landingTime-m.result.t-.01);
  draw(.005);
  assert.equal(m.result.phase,'descent');
  assert(m.next());draw();
  assert.equal(m.result.phase,'surface');
  assert.equal(ear.live,null);
  assert.equal(hits().length,0);
  m.running=true;draw();
  assert.equal(hits().length,0);
  m.returning=true;draw();
  assert.equal(ear.live,null);
  assert.equal(engine.mixBus.gain.value,1);
});

test('Lunar cockpit • explicit mute, pause, headset tracking, hidden and unavailable audio',()=>{
  const {ac,ctx,m,sound,ear,draw,sources,hits}=rig();
  ctx.sound=null;draw();
  ctx.sound=sound;sound.on=false;draw();
  assert.equal(sources().length,0);
  for(const stop of [
    ()=>{sound.on=false;}, ()=>{sound.level=0;}, ()=>{m.running=false;},
    ()=>{ctx.xr.menu=true;}, ()=>{ctx.xr.session.visibilityState='hidden';},
    ()=>{ctx.xr.review={active:true};}, ()=>{ctx.xr.exiting=true;},
    ()=>{ctx.state.held=true;}, ()=>{ac.state='suspended';}, ()=>{m.lost=true;},
  ]) {
    Object.assign(sound,{on:true,level:.65});
    Object.assign(m,{running:true,lost:false});
    ctx.xr={active:true,session:{visibilityState:'visible'}};
    ctx.state.held=false;ac.state='running';
    draw();assert(ear.live);
    const source=sources().at(-1);
    let stopped=false;
    source.stop=()=>{stopped=true;};
    stop();draw();
    assert(stopped);
    assert.equal(source.to.length,0);
    assert.equal(ear.last,null);
    assert.equal(ear.live,null);
    assert.equal(sound.engine.master.gain.value,0);
  }
  assert.equal(hits().length,0);
});

test('Lunar cockpit • suspended audio and XR clocks stop immediately without waiting for a frame',()=>{
  const {ac,ctx,ear,draw,sources,hits}=rig();
  const events=new EventTarget(), session=new EventTarget();
  Object.assign(ac,{addEventListener:events.addEventListener.bind(events),
    removeEventListener:events.removeEventListener.bind(events)});
  ctx.xr={active:true,session};
  session.visibilityState='visible';
  draw();
  assert(ear.live);
  session.visibilityState='visible-blurred';
  session.dispatchEvent(new Event('visibilitychange'));
  assert.equal(ear.live,null);
  assert.equal(sources()[0].to.length,0);
  session.visibilityState='visible';
  draw();
  assert(ear.live);
  ac.state='suspended';
  events.dispatchEvent(new Event('statechange'));
  assert.equal(ear.live,null);
  ac.state='running';
  draw();
  assert.equal(hits().length,0);
  ear.dispose();
  ear.silence=()=>assert.fail('stale listener after disposal');
  session.visibilityState='hidden';
  session.dispatchEvent(new Event('visibilitychange'));
  events.dispatchEvent(new Event('statechange'));
});

test('Lunar cockpit • native Ring fallback stays silent until the handback',{skip},async()=>{
  const L=await stand({view:'cockpit',wait:true});
  const {core,ctx,ac}=L;
  assert.equal(core.m._oc_world(1),1);
  assert.equal(core.m._oc_scene(8),1);
  core.read();
  L.frame();
  const engine=ctx.sound.engine, ear=new LunarSound19(ctx);
  const m=mission(ctx,0);
  ctx.moon19={m};
  const hash=core.hash();
  let calls=0;
  const apply=engine.apply.bind(engine);
  engine.apply=(...args)=>{calls++;apply(...args);};
  const draw=()=>{
    ctx.now+=200;ac.currentTime+=.2;
    m.update(.2);
    ear.update(m,ac.currentTime,false);
    // Both the ordinary sound update and its >150 ms fallback are guarded.
    L.sound.update(ctx);
    for(const f of L.raf.splice(0))f(ctx.now);
  };
  draw();draw();
  assert(ear.live);
  assert.equal(engine.mixBus.gain.value,0);
  ctx.sound.mute(true);draw();
  assert(!ear.live);
  ctx.sound.mute(false);ctx.sound.volume(.42);draw();
  assert(ear.live);
  assert.equal(engine.master.gain.value,.42);
  assert.equal(calls,0);
  assert.equal(core.hash(),hash);
  m.returning=true;
  ear.dispose();
  L.frame();
  assert.equal(calls,1);
  assert.equal(engine.mixBus.gain.value,1);
  assert.equal(engine.master.gain.value,.42);
  assert.equal(engine.ui.gain.value,.42);
});
