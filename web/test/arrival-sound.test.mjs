// Synthetic acoustic cases plus a real recorded landing through the game
// engine on the existing CPU Web Audio stand-in. No browser or device. MIT.
import test from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {ArrivalSound, ArrivalField} from '../src/arrival-sound.js';
import {C_OPEN,TOP_M} from '../src/sound-ring.js';
import {GAP} from '../src/boom-math.js';
import {ROUND} from '../src/boom-wheel.js';
import {airAt,airTable} from '../src/ring-air.js';
import {RING} from '../src/core.js';
import {Engine} from '../src/sound-engine.js';
import {mix,newInputs,newMix} from '../src/sound-mix.js';
import {SCENE} from '../src/scenes-cards.js';
import {FlightTape08} from '../src/flight-tape08.js';
import {LevelPass08} from '../src/sonic08.js';
import {BOOM_OUT} from '../src/boom-hud.js';
import {decodeArrival} from '../src/arrival-track.js';
import {fakeAudio,reach} from './fake-audio.mjs';
import {vessel,start} from './city-guard-flight.mjs';
const C=C_OPEN,R=RING.floor;
const plain=process.env.ARRIVAL_PLAIN==='1';
const factory=fileURLToPath(new URL(plain?'../../web/generated/orbit_core_plain.js':'../../web/generated/orbit_core.js',import.meta.url));
const core=await vessel(factory);
const table=airTable(core);
const at=(s,h=2,y=0)=>[Math.sin(s/R)*(R-h),y,Math.cos(s/R)*(R-h)];
const right=s=>[Math.cos(s/R),0,-Math.sin(s/R)];
const track=(read,duration=15,touch=null)=>({duration,touch,read(t){
  assert(t>=0 && t<=duration,'read outside archive');
  return {throttle:.7,speed:0,inAir:true,sound:C,...read(t)};
}});
const observe=(field,t,ear=0,extra={})=>field.sample({at:t,dt:.01,ear:at(ear),right:right(ear),...extra});
const heard=(field,t,s,extra)=>observe(field,t,s,extra).voices[0];
const close=(a,b,tol=1e-5)=>assert(Math.abs(a-b)<tol,a+' vs '+b);

test('the listener hears recorded power two seconds late across the seam, including the tail after the film',()=>{
  const f=new ArrivalField(track(t=>({at:at(2*C-50),throttle:t/2}),1,.4),table);
  assert.equal(observe(f,1.99,-50).voices.length,0);
  const a=heard(f,2.1,-50);
  close(a.emission,.1);close(a.delay,2);close(a.pan,1);close(a.doppler,1);
  const b=observe(f,2.2,-50);
  assert(b.pending && b.voices[0].drive>a.drive);
  assert.equal(observe(f,2.39,-50).hits.length,0);
  const h=observe(f,2.41,-50).hits;
  assert.equal(h.length,1);assert.equal(h[0].kind,'touch');close(h[0].arrival,2.4);
  assert.equal(observe(f,2.42,-50).hits.length,0);
  assert(!observe(f,3.4,-50).pending);
});

test('source and receiver velocities both matter, with valid pitch and changing stereo bearing',()=>{
  for(const [source,listener] of [[-90,5],[80,-5],[-80,-6],[0,3]]){
    const f=new ArrivalField(track(t=>({at:at(1000+t*source),speed:Math.abs(source)})),table);
    for(const t of [4.99,5]){
      const v=heard(f,t,t*listener);
      close(v.emission,((C+listener)*t-1000)/(C+source));
      if(t===5)close(v.doppler,(C+listener)/(C+source));
      assert(v.pan>.99);
    }
    const r=heard(f,5.01,listener*5.01,{right:right(listener*5.01).map(x=>-x)});
    assert(r.pan<-.99);
  }
});

test('actual air boundary, measured vacuum, glass transmission and no chord across the empty hub',()=>{
  close(airAt(core,0).sound,C,.005);
  const atHeight=h=>new ArrivalField(track(()=>({at:at(120,h)})),table);
  const exterior=heard(atHeight(5),1);
  const indoors=heard(atHeight(5),1,0,{inside:true});
  assert(indoors.cutoff<exterior.cutoff && indoors.drive<.3*exterior.drive);
  assert(heard(atHeight(180),1).drive<exterior.drive);
  assert.equal(heard(atHeight(TOP_M+1),2),undefined);
  assert.equal(heard(atHeight(2),1,0,{ear:at(0,350)}),undefined);
  assert.equal(heard(atHeight(2),1,0,{ear:at(0,2,505)}),undefined);
  for(const p of [{at:at(1),inAir:false},{at:at(1),density:0},{at:at(1,2,505)}])
    assert.equal(heard(new ArrivalField(track(()=>p),table),1),undefined);
  const opposite=new ArrivalField(track(()=>({at:at(ROUND/2)})),table);
  assert(!heard(opposite,10000/C+1),'vacuum through the center cannot carry sound');
  const far=heard(new ArrivalField(track(()=>({at:at(6500)}),30),table),23);
  close(far.distance,6500);
});

test('touchdown is received by the walking listener at its new position',()=>{
  const f=new ArrivalField(track(()=>({at:at(700)}),4,.5),table);
  const hits=[];
  for(let i=0;i<300;i++)hits.push(...observe(f,i*.01,i*.05).hits);
  assert.equal(hits.length,1);
  close(hits[0].arrival,(C*.5+700)/(C+5),.001);
});

test('a sustained supersonic pass yields two emission roots and a single local nose and tail pair',()=>{
  const v=430,h=85,x=950;
  const src=track(t=>({at:at(-x+t*v,h+2),speed:v,mach:v/C}),5);
  const f=new ArrivalField(src,table);
  const contact=(x+h*Math.sqrt(v*v/C/C-1))/v;
  const hits=[];
  let overlap=false;
  for(let i=0;i<400;i++){
    const frame=observe(f,i*.01);
    if(frame.voices.length===2){
      assert(frame.voices[0].reversed!==frame.voices[1].reversed);overlap=true;
    }
    hits.push(...frame.hits);
  }
  assert(overlap);
  assert.deepEqual(hits.map(x=>x.kind),['nose','tail']);
  close(hits[0].arrival,contact);close(hits[1].arrival,contact+GAP);
});

test('measured Mach crossing arrives by both routes, and scrubbing never plays missed shocks',()=>{
  const arc=t=>500+C*(t<=1?.8*t+.2*t*t:1+1.2*(t-1)-.2*(t-1)**2);
  const f=new ArrivalField(track(t=>({at:at(arc(t)),mach:1.2-.4*Math.abs(t-1)}),2),table);
  const direct=.5+arc(.5)/C,wrapped=1.5+(ROUND-arc(1.5))/C;
  assert(!observe(f,.51).hits.length);
  const hits=[];
  for(let i=0;i<960;i++)hits.push(...observe(f,.1*i,0,{dt:.1}).hits);
  assert.deepEqual(hits.map(x=>x.kind),['nose','tail','nose','tail']);
  close(hits[0].arrival,direct,.002);close(hits[2].arrival,wrapped,.002);
  assert(hits[2].wrapped && hits[2].level<hits[0].level);
  assert(hits[0].pan>0 && hits[2].pan<0);
  observe(f,direct-.02,0,{seek:true});
  assert.equal(observe(f,direct+.01,0,{seek:true}).hits.length,0);
  observe(f,direct-.02,0,{seek:true});
  assert.equal(observe(f,direct+.01).hits.length,1);
});

test('cutting a Mach recording short still permits its observed crossing to return once',()=>{
  const arc=t=>400+C*(.8*t+.2*t*t);
  const f=new ArrivalField(track(t=>({at:at(arc(t)),mach:.8+.4*t}),1),table);
  const heard=[];
  for(let i=0;i<950;i++){
    const o=observe(f,i/10,0,{dt:.1});
    if(i===20)assert(o.pending && o.tailSeconds>80);
    heard.push(...o.hits);
  }
  assert.deepEqual(heard.map(h=>h.kind),['nose','tail','nose','tail']);
  close(heard[2].arrival,.5+(ROUND-arc(.5))/C,.002);
  assert(heard[2].wrapped && heard[2].pan<0);
});

test('Web Audio uses the existing protected graph. Mute, seek, pause and exit release all active sources',()=>{
  const {ac,sent}=fakeAudio();
  const engine=new Engine(ac,{fine:false});
  const apply=muted=>engine.apply(mix(Object.assign(newInputs(),{scene:1,open:1,onRing:1,volume:.65,warp:1,muted}),newMix()),ac.currentTime,true);
  apply(0);
  const state={};
  const sound={engine,on:false,volume:()=>.65,set:(name,value)=>{state[name]=value;}};
  const clip=track(t=>({at:at(80-20*t),speed:20}),4,1);
  const controller=new ArrivalSound({core,sound});
  const update=(t,options={})=>{
    ac.currentTime=t;
    controller.update({track:clip,at:t,dt:.02,ear:at(0),right:right(0),...options});
    assert.equal(controller.failed,'');
  };
  start(core,SCENE.deck);
  const before=core.hash(),count=ac.nodes.length;
  update(.1);assert.equal(ac.nodes.length,count);assert(!controller.bank);
  sound.on=true;update(.8);assert(controller.pending && controller.bank);
  const first=controller.bank;
  assert(state.arrival);
  assert(first.sources.size>0);
  assert(reach(first.master,engine.limiter)>0 && reach(first.master,engine.master)>0);
  assert.equal(reach(first.master,engine.ui),0);
  apply(1);assert.equal(reach(first.master,ac.destination),0);
  apply(0);
  update(.81,{paused:true});assert(first.closed && !controller.bank);
  update(1.15);const previous=controller.bank;
  update(1.19);assert(controller.frame.hits.some(h=>h.kind==='touch'));
  update(1.23,{seek:true});assert(previous.closed && controller.bank);
  sound.on=false;update(1.25);assert(!controller.bank);
  sound.on=true;sound.volume=()=>0;update(1.3);assert(!controller.bank);
  sound.volume=()=>1;update(1.4);assert(controller.bank);
  const mach=track(t=>({at:at(400+C*(.8*t+.2*t*t)),mach:.8+.4*t}),1);
  const due=.5+(400+C*.45)/C;
  update(due-.01,{track:mach});
  update(due+.01,{track:mach});
  assert.equal(controller.frame.hits.at(0).kind,'nose');
  assert(controller.cache.get('nose').getChannelData(0).some(v=>Math.abs(v)>.01));
  assert(!state.arrival,'the stationary ship is visible once visual playback ends');
  assert(controller.bank && controller.pending);
  controller.stop();assert(!controller.bank && !controller.pending && !state.arrival);
  controller.dispose();controller.dispose();
  assert.equal(core.hash(),before);
  for(const params of sent)assert(params.slice(1).every(Number.isFinite));
});

test('a real recorded approach is audible from the strip with zero live flight changes',t=>{
  start(core,SCENE.approach);
  const tape=new FlightTape08({core,input:{hands:{}},recordVisuals:true},()=>{});
  core.recorder=tape;
  try{
    for(let i=0;i<4200 && !tape.parked && !core.s.crashed;i++)core.step(1);
    assert(tape.parked);
    const track=decodeArrival(tape.snapshot());
    assert(track && track.touch!=null);
    const last=track.read(track.duration).at;
    const arc=R*Math.atan2(last[0],last[2]);
    const before=core.hash();
    const f=new ArrivalField(track,table);
    const pulses=[];
    let heard=0,max=0;
    for(let i=0;i<=Math.ceil((track.duration+4)*20);i++){
      const frame=observe(f,i*.05,arc+30,{ear:at(arc+30,2,last[1]+40),dt:.05});
      if(frame.voices.length)heard++;
      for(const sound of frame.voices)max=Math.max(max,sound.drive);
      pulses.push(...frame.hits);
    }
    assert(heard>400 && max>0);
    assert(pulses.some(x=>x.kind==='touch'));
    assert.equal(core.hash(),before);
    t.diagnostic(JSON.stringify({duration:track.duration,heard,max,pulses:pulses.map(x=>x.kind)}));
  }finally{core.recorder=null;}
});

test('a measured Ring Mach pass reaches a bystander after the crossing and returns from the opposite direction',t=>{
  if(!core.boom)core.addBlock('boom','_oc_boom_out','_oc_boom_out_len',BOOM_OUT);
  start(core,SCENE.floor);
  core.m._oc_hands(2);core.read();
  const flight=new LevelPass08(),startTime=core.s.t;
  const ctx={core,input:{hands:{throttle:1}},sonic:{active:true}};
  const tape=core.recorder=new FlightTape08(ctx);
  try{
    for(let i=0;i<1100;i++){
      const command=flight.command(core,1);
      core.controls(command);core.step(1);
    }
    assert.equal(core.boom.crossings,1);
    assert(core.boom.crossUp && !core.s.crashed && core.guard.on && !core.guard.saves);
    const cross=core.boom.crossT-startTime;
    const track=decodeArrival(tape.snapshot()),source=track.read(cross).at;
    const station=R*Math.atan2(source[0],source[2])+210;
    const ear=at(station,2,source[1]);
    const slant=Math.hypot(210,R-Math.hypot(source[0],source[2])-2);
    const before=core.hash(),field=new ArrivalField(track,table);
    const events=[];
    for(let i=0;i<1150;i++){
      const frame=observe(field,i*.1,station,{ear,dt:.1});
      events.push(...frame.hits.filter(x=>x.kind==='nose'||x.kind==='tail'));
    }
    assert.equal(core.hash(),before);
    assert.deepEqual(events.map(x=>x.kind),['nose','tail','nose','tail']);
    close(events[0].arrival,cross+slant/C,.04);
    close(events[1].arrival-events[0].arrival,GAP,.001);
    assert(events[2].wrapped && events[2].arrival>90 && events[0].pan*events[2].pan<0);
    t.diagnostic(JSON.stringify({cross,heard:events.map(e=>e.arrival),power:events.map(e=>e.level)}));
  }finally{core.recorder=null;}
});
