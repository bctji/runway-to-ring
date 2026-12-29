// No audio device. Exercise the actual source samples, listener geometry,
// accepted events and the paths into a recording model of the mixer. MIT.
import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {pathToFileURL,fileURLToPath} from 'node:url';
import {BlockField24,BlockSound24,blockSamples24} from '../src/block-sound24.js';
import {home24,offset24,court24Anchors} from '../src/court24-plan.js';
import {createHouse24} from '../src/house24-walk.js';
import {createRiviera24,rideRiviera24} from '../src/riviera24-plan.js';
import {createDesktop24} from '../src/desktop24.js';
import {createModel24} from '../src/model24.js';
const close=(a,b,e=1e-7)=>assert.ok(Math.abs(a-b)<e,a+' vs '+b);
const right={x:1,y:0,z:0};
function district() {
  const p={x:0,y:0,z:0,yaw:0,pitch:0};
  return {s:{time:0,water:true,model:createModel24(),desktop:createDesktop24(),
    house:createHouse24(),hotel:createRiviera24('roof')},p,
    home:true,rc:false,pc:false,inLift:false,sleeping:false,swimming:0,sheltered:false,
    get view(){return {...p,y:p.y+1.65}},
    world:{surface:()=> 'grass',rho:()=>1.1}};
}
function sample(field,a,dt=.02,options={}) {
  a.s.time+=dt;
  a.s.model.time+=dt;
  return field.sample(a,dt,{ear:a.view,right,...options});
}
function line(x0,vx=0,inside=false,duration=.28,axis=right) {
  const a=district(),f=new BlockField24();
  a.sheltered=inside;
  const m=a.s.model;
  Object.assign(m,{mode:'air',vx,y:1.65,z:0,rpm:3840,throttle:.36});
  let out,first=null;
  for(let i=0;i<=Math.round(duration*100);i++) {
    a.s.time=m.time=i*.01;
    m.x=x0+vx*a.s.time;
    out=f.sample(a,.01,{ear:a.view,right:axis});
    if(out.voices.rc && first===null) first=i*.01;
  }
  return {rc:out.voices.rc,first,f,a};
}

test('A moving RC motor is heard at its emission point, after air travel, and changes pitch and pan',t=>{
  const meet=line(-34,10),leave=line(34,10);
  const approach=meet.rc,depart=leave.rc;
  close(meet.first,.10);
  close(approach.time,(.28*340.294-34)/(340.294-10),1e-6);
  close(approach.distance,34-10*approach.time,1e-5);
  close(approach.bladeHz,128*340.294/(340.294-10));
  close(depart.bladeHz,128*340.294/(340.294+10));
  assert.ok(approach.pan<-.9 && depart.pan>.9);
  assert.ok(approach.gain>depart.gain);
  const reversed=line(-34,10,false,.28,{x:-1,y:0,z:0});
  close(reversed.rc.pan,-approach.pan);
  const inside=line(-34,10,true);
  close(inside.rc.gain/approach.gain,.20);
  assert.ok(inside.rc.cutoff<approach.cutoff);
  assert.ok(line(2).rc.gain>line(15).rc.gain);
  assert.equal(line(95,0,false,.4).rc,undefined);
  t.diagnostic(JSON.stringify({first:meet.first,approaching:approach.bladeHz,
    receding:depart.bladeHz,left:approach.pan,right:depart.pan}));
});

test('Idle and lost power release the prop after its wave travels. Impact arrives once at the same ear.',()=>{
  for(const command of ['idle','fault']) {
    const {a,f,rc}=line(-34);
    assert.ok(rc.gain>0);
    const m=a.s.model;
    if(command==='idle') m.throttle=0;
    else {
      m.mode='hit';
      m.charge=0;
      m.event={id:1,time:m.time,kind:'hit',x:m.x,y:m.y,z:m.z};
    }
    let first=0,bumps=0;
    for(let i=1;i<=30;i++) {
      const frame=sample(f,a,.01);
      if(i===2) assert.ok(frame.voices.rc);
      if(i>=12) assert.equal(frame.voices.rc,undefined);
      if(frame.hits.length) {
        if(!first)first=i;
        bumps+=frame.hits.length;
        assert.equal(frame.hits[0].kind,'bump');
      }
    }
    assert.equal(bumps,command==='fault'?1:0);
    if(bumps) assert.equal(first,10);
  }
});

test('A view jump, pause or change of district cannot teleport the motor or replay old cues',()=>{
  const {a,f}=line(-18);
  a.p.x=22;
  const jump=sample(f,a);
  assert.equal(jump.jump,true);
  assert.equal(jump.voices.rc,undefined);
  assert.equal(jump.hits.length,0);
  a.s.model.event={id:1,time:a.s.time,kind:'hit',x:-18,y:1.65,z:0};
  sample(f,a);
  const pause=sample(f,a,.01,{paused:true});
  assert.deepEqual(pause,{voices:{},hits:[]});
  for(let j=0;j<10;j++) assert.equal(sample(f,a).hits.length,0);
  a.home=false;
  a.p.y=72;
  const next=sample(f,a);
  assert.equal(next.voices.rc,undefined);
  assert.equal(next.voices.garden,undefined);
  assert.ok(next.voices.pool);
});

test('Hiss follows the sprinkler, latch and garage motion follow accepted travel, footsteps follow actual distance',()=>{
  const a=district(),f=new BlockField24();
  const [x,,z]=court24Anchors.sprinkler;
  Object.assign(a.p,{x:x+1,z});
  const wet=sample(f,a);
  assert.ok(wet.voices.garden.gain>.02);
  a.s.water=false;
  const dry=sample(f,a);
  assert.equal(dry.voices.garden,undefined);
  assert.equal(dry.hits[0].kind,'button');
  const [u,v]=offset24(home24,0,1.34);
  Object.assign(a.p,{x:u,z:v,y:.32});
  sample(f,a);
  a.s.house.doors.front=true;
  assert.equal(sample(f,a).hits.length,0,'a blocked door makes no sound');
  a.s.house.travel.front=.03;
  assert.equal(sample(f,a).hits[0].kind,'hinge');
  a.s.house.travel.front=1;
  assert.equal(sample(f,a).hits[0].kind,'latch');
  assert.equal(sample(f,a).hits.length,0);
  a.s.house.travel.garage=.46;
  assert.ok(sample(f,a).voices.garage);
  assert.equal(sample(f,a).voices.garage,undefined);
  const taps=[];
  for(let i=0;i<44;i++) {
    a.p.x+=.04;
    taps.push(...sample(f,a).hits);
  }
  assert.equal(taps.length,2);
  assert.equal(taps[0].kind,'grass');
  assert.ok(taps[0].pan*taps[1].pan<0);
  for(let i=0;i<44;i++) assert.equal(sample(f,a).hits.length,0);
});

test('The computer speaks only at the desk, the roof has water, the moving car follows lift speed, and sleep goes quiet',()=>{
  const a=district(),f=new BlockField24();
  const [x,z]=offset24(home24,-6,-.54);
  Object.assign(a.p,{x,z,y:2.78});
  a.sheltered=true;
  a.pc=true;
  a.s.desktop.app='flight';
  a.s.desktop.flight.mode='fly';
  const desk=sample(f,a);
  assert.ok(desk.voices.computer);
  a.pc=false;
  assert.equal(sample(f,a).voices.computer,undefined);
  a.home=false;
  a.sheltered=false;
  Object.assign(a.p,{x:0,y:70.5,z:-7});
  a.swimming=1;
  const pool=sample(f,a);
  assert.ok(pool.voices.pool.gain>.04);
  const actions=[];
  for(let j=0;j<35;j++) {
    a.p.x+=.041;
    actions.push(...sample(f,a).hits);
  }
  assert.deepEqual(actions.map(x=>x.kind),['stroke']);
  const h=a.s.hotel;
  a.inLift=true;
  a.swimming=0;
  h.target='suite';
  Object.assign(a.p,{x:-1.4,z:9.3,y:72});
  h.elapsed=.37;
  assert.ok(sample(f,a).voices.door);
  h.elapsed=2;
  a.p.y=rideRiviera24(h).y;
  const slow=sample(f,a);
  h.elapsed=3.74;
  a.p.y=rideRiviera24(h).y;
  const fast=sample(f,a);
  assert.ok(fast.voices.lift.rate>slow.voices.lift.rate);
  h.elapsed=rideRiviera24(h).duration-.89;
  a.p.y=rideRiviera24(h).y;
  const opened=sample(f,a);
  assert.ok(opened.voices.door);
  h.level=h.target;h.elapsed=0;
  a.inLift=false;
  assert.ok(sample(f,a).voices.room);
  a.sleeping=true;
  assert.deepEqual(sample(f,a),{voices:{},hits:[]});
});

const rms=a=>Math.sqrt(a.reduce((sum,x)=>sum+x*x,0)/a.length);
const tone=(a,hz)=>{
  let re=0,im=0;
  for(let i=0;i<a.length;i++) {
    const phase=i*2*Math.PI*hz/a.length;
    re+=a[i]*Math.cos(phase);
    im+=a[i]*Math.sin(phase);
  }
  return Math.hypot(re,im)*2/a.length;
};
test('Actual mono sample arrays have bounded energy, two blade pulses per shaft cycle and no sustained DC',t=>{
  const names=['prop','drive','room','air','spray','water','shoe','grass','stroke','latch',
    'hinge','touch','bump','button','bell','radio'];
  let peak=0;
  for(const name of names) {
    const data=blockSamples24(name);
    const level=rms(data);
    assert.ok(level>.04 && level<.4,name+' '+level);
    const dc=data.reduce((a,x)=>a+x,0)/data.length;
    assert.ok(Math.abs(dc)<.01,name+' DC '+dc);
    for(const x of data) peak=Math.max(peak,Math.abs(x));
  }
  assert.ok(peak<=.95);
  const prop=blockSamples24('prop');
  assert.deepEqual(prop,blockSamples24('prop'));
  assert.ok(tone(prop,128)>3*tone(prop,64));
  assert.ok(tone(prop,256)>tone(prop,192));
  t.diagnostic(JSON.stringify({peak,propRMS:rms(prop),shaft:tone(prop,64),blade:tone(prop,128)}));
});

class Param {
  constructor(ac,value=1){this.ac=ac;this.value=value;this.events=[];}
  cancelScheduledValues(t){this.events=this.events.filter(e=>e.t<t)}
  setValueAtTime(value,t){
    this.events.push({t,value});
    if(t<=this.ac.currentTime)this.value=value;
  }
  setTargetAtTime(value,t,tau){
    assert.ok(Number.isFinite(value) && tau>0);
    this.events.push({t,value,tau});
    if(t<=this.ac.currentTime)this.value=value;
  }
}
class Connector {
  constructor(){this.connections=[]}
  connect(other){this.connections.push(other);return other}
  disconnect(){this.connections.length=0}
}
function engine() {
  const ac={
    currentTime:0,state:'running',sampleRate:48000,sources:[],
    createGain(){return Object.assign(new Connector(),{gain:new Param(this)})},
    createBuffer(n,count,rate){
      const data=new Float32Array(count);
      return {duration:count/rate,getChannelData:()=>data};
    },
    createBufferSource(){
      const src=Object.assign(new Connector(),{
        playbackRate:new Param(this),start(t){this.at=t;this.live=true},
        stop(){this.live=false;this.onended?.()}
      });
      this.sources.push(src);
      return src;
    },
    createStereoPanner(){return Object.assign(new Connector(),{pan:new Param(this,0)})},
    createBiquadFilter(){return Object.assign(new Connector(),{frequency:new Param(this),Q:new Param(this)})}
  };
  const e={ac,mixBus:ac.createGain(),master:ac.createGain(),ui:ac.createGain(),
    limiter:new Connector(),forgot:0,forget(){this.forgot++}};
  e.mixBus.gain.value=.93;
  e.ui.gain.value=.47;
  e.master.gain.value=.62;
  return e;
}
function fixture() {
  const sound={on:true,level:.74,volume(){return this.level},engine:engine()};
  const ctx={sound,home24:{active:true},core:{ringAir:{open:1}}};
  const block=ctx.home24.audio=new BlockSound24(ctx);
  const area=district();
  const tick=(opts={})=>{
    if(sound.engine)sound.engine.ac.currentTime+=.02;
    area.s.time+=.02;
    return block.update(area,.02,{ear:area.view,right,...opts});
  };
  return {ctx,block,sound,tick,area};
}
function restored(e){
  close(e.mixBus.gain.value,.93);
  close(e.ui.gain.value,.47);
  close(e.master.gain.value,.62);
  assert.equal(e.forgot,1);
  assert.ok(e.ac.sources.every(s=>!s.live && !s.connections.length));
}

test('A shared ear bypasses the displaced flight mix and stays under the existing limiter and user volume',()=>{
  const {ctx,block,sound,tick}=fixture();
  const e=sound.engine;
  assert.equal(block.arrival,null);
  tick();
  assert.equal(block.failed,'');
  assert.equal(block.routed,true);
  assert.equal(e.mixBus.gain.value,0);
  assert.equal(e.ui.gain.value,0);
  close(e.master.gain.value,.74);
  const input=block.arrival;
  assert.equal(input.engine,e);
  assert.equal(input.ac,e.ac);
  close(input.ear.gain.value,10**(-5/20));
  close(input.now(),e.ac.currentTime+.005);
  const gate=input.ear.connections[0];
  assert.deepEqual(gate.connections,[e.limiter]);
  assert.ok(gate.gain.events.some(a=>a.value===0 && a.t>e.ac.currentTime+.15));
  tick();
  assert.equal(block.arrival,input);
  const later=sound.engine=engine();
  tick();
  assert.equal(block.arrival.engine,later);
  assert.equal(input.ear.connections.length,0);
  restored(e);
  ctx.home24.active=false;
  tick();
  assert.equal(block.arrival,null);
  restored(later);
  block.dispose();
  block.dispose();
  assert.equal(later.forgot,1);
});

test('No route without existing sound permission, received air, a live listener and accepted time',()=>{
  const {ctx,block,sound,tick,area}=fixture();
  const e=sound.engine;
  sound.engine=null;
  tick();
  assert.equal(block.arrival,null);
  sound.engine=e;
  sound.on=false;
  tick();
  assert.equal(e.ac.sources.length,0);
  sound.on=true;
  for(const opt of [{paused:true},{ear:{x:NaN,y:0,z:0}},{right:{x:0,y:0,z:0}}]) {
    tick(opt);
    assert.equal(block.routed,false);
  }
  ctx.core.ringAir.open=0;tick();
  assert.equal(block.routed,false);
  ctx.core.ringAir.open=1;
  area.world.rho=()=>0;tick();
  assert.equal(block.routed,false);
  area.world.rho=()=>1;
  tick();
  assert.ok(block.routed && e.ac.sources.some(s=>s.live));
  e.ac.state='suspended';tick();
  assert.equal(block.routed,false);
  e.ac.state='running';
  sound.level=0;tick();
  assert.equal(block.routed,false);
  assert.equal(block.arrival.ear.connections[0].gain.value,0);
  assert.ok(e.ac.sources.every(s=>!s.live));
  block.dispose();
  assert.equal(e.master.gain.value,0);
  assert.equal(e.ui.gain.value,0);
  assert.equal(e.mixBus.gain.value,.93);
});

test('Local sample failure leaves the flyby input and mute path usable, partial setup restores everything',()=>{
  const {block,sound,tick}=fixture();
  const e=sound.engine;
  e.ac.createBuffer=()=>{throw new Error('out of sample space')};
  tick();
  assert.match(block.failed,/sample space/);
  assert.equal(block.arrival.engine,e);
  assert.equal(e.mixBus.gain.value,0);
  assert.ok(e.ac.sources.every(s=>!s.live && !s.connections.length));
  block.dispose();
  restored(e);
  const second=fixture(),newEngine=second.sound.engine;
  const allocate=newEngine.ac.createGain.bind(newEngine.ac);
  let calls=0;
  newEngine.ac.createGain=()=>{if(++calls===2) throw new Error('device lost');return allocate()};
  second.tick();
  assert.match(second.block.failed,/device lost/);
  restored(newEngine);
  second.block.dispose();
});

test('The live RC channel uses the generated PCM, its actual Doppler rate and stereo pan',t=>{
  const {block,tick,area}=fixture();
  const m=area.s.model;
  Object.assign(m,{mode:'air',vx:10,x:-14,y:1.65,z:0,rpm:3840,throttle:.36});
  for(let i=0;i<16;i++) {m.x+=.2;tick()}
  const voice=block.frame.voices.rc;
  const slot=block.loops.get('rc');
  assert.ok(voice && slot);
  for(let i=0;i<6;i++) {
    block.update(area,0,{ear:area.view,right,paused:false});
    assert.equal(block.loops.get('rc'),slot);
    tick();
  }
  close(slot.source.playbackRate.value,voice.rate);
  close(slot.pan.value,voice.pan);
  const pcm=slot.source.buffer.getChannelData(0);
  const left=[],rightChannel=[];
  for(let i=0;i<16000;i++) {
    const j=Math.floor(voice.rate*i)%pcm.length;
    const v=slot.level.value*pcm[j],angle=(voice.pan+1)*Math.PI/4;
    left.push(v*Math.cos(angle));
    rightChannel.push(v*Math.sin(angle));
  }
  assert.ok(rms(left)>.002 && rms(left)<.05);
  assert.ok(rms(left)>8*rms(rightChannel));
  assert.ok(tone(left,132)>4*tone(left,128));
  t.diagnostic(JSON.stringify({receive:voice.bladeHz,leftRMS:rms(left),rightRMS:rms(rightChannel)}));
  block.dispose();
});

const path=process.env.DISTRICT24_ENTRY?
  pathToFileURL(process.env.DISTRICT24_ENTRY):new URL('../src/district24.js',import.meta.url);
test('The live District24 class passes the audible trainer and keeps hotel sound separate',
  {skip:!existsSync(path)&&'Needs the integrated District24 module'}, async t=>{
    const {District24}=await import(path.href);
    const area=new District24(undefined,()=>null);
    const field=new BlockField24();
    assert.ok(area.command('demo'));
    let count=0,panLeft=1,panRight=-1,low=10,high=0;
    for(let i=0;i<1100;i++) {
      area.step(.02);
      const spy=JSON.stringify(area.s);
      const v=field.sample(area,.02,{ear:area.view,right}).voices.rc;
      assert.equal(JSON.stringify(area.s),spy);
      if(!v) continue;
      count++;
      panLeft=Math.min(panLeft,v.pan);
      panRight=Math.max(panRight,v.pan);
      low=Math.min(low,v.doppler);
      high=Math.max(high,v.doppler);
    }
    assert.ok(count>950 && low<.99 && high>1.01 && panRight>.35 && panLeft<-.5);
    assert.ok(area.goto('pool'));
    area.step(.02);
    const pool=field.sample(area,.02,{ear:area.view,right});
    assert.equal(pool.voices.rc,undefined);
    assert.ok(pool.voices.pool);
    t.diagnostic(JSON.stringify({count,panLeft,panRight,low,high}));
  });

const src=file=>new URL(file,path);
const built=src('../generated/orbit_core.js');
test('Real Pass24 and RC voices share the limiter while the previous flight mix is silent',
  {skip:(!existsSync(path)||!existsSync(built))&&'Needs the integrated pass and existing flight provider'},async t=>{
    const {District24}=await import(path.href);
    const {Pass24}=await import(src('pass24.js'));
    const {frame24}=await import(src('district24-horizon.js'));
    const {Engine}=await import(src('sound-engine.js'));
    const {fakeAudio,reach}=await import(src('../test/fake-audio.mjs'));
    const {vessel,start}=await import(src('../test/city-guard-flight.mjs'));
    const {SCENE}=await import(src('scenes-cards.js'));
    const core=await vessel(fileURLToPath(built));
    start(core,SCENE.deck);
    const before=core.hash(),area=new District24(undefined,()=>null);
    const {ac,sent}=fakeAudio();
    ac.state='running';
    const e=new Engine(ac,{fine:false});
    // fakeAudio applies even future events immediately. Retain the current
    // value until each watchdog would actually expire in a real device.
    const create=ac.createGain;
    ac.createGain=()=>{
      const gain=create(),p=gain.gain,target=p.setTargetAtTime.bind(p);
      p.setTargetAtTime=(v,time,tau)=>{
        const prev=p.value;
        target(v,time,tau);
        if(time>ac.currentTime) p.value=prev;
      };
      return gain;
    };
    const ctx={core,home24:{active:true},sound:{engine:e,on:true,volume:()=>.66}};
    const block=ctx.blockSound24=new BlockSound24(ctx);
    const pass=new Pass24(ctx),frame=frame24('homestead');
    assert.ok(area.command('demo'));
    const ear=area.view,view={ear:frame.ring(ear),right:frame.vector(right)};
    assert.ok(pass.play({location:'homestead',ear:view.ear}));
    const input={ear,right,paused:false};
    const advance=()=>{
      ac.currentTime+=.02;
      area.step(.02);
      block.update(area,.02,input);
      pass.frame(.02,view);
    };
    for(let i=0;i<152;i++) advance();
    assert.ok(pass.seek(10));
    pass.pause(false);
    for(let i=0;i<38;i++) advance();
    const bus=block.arrival,bank=pass.audio.bank;
    assert.ok(bank,pass.audio.failed);
    assert.ok(pass.shocks.some(h=>h.routed));
    assert.equal(pass.audio.bank.bus,bus);
    const rotor=block.loops.get('rc');
    assert.ok(rotor);
    assert.ok(reach(rotor.source,e.limiter)>0);
    assert.ok(reach(bank.master,e.limiter)>0);
    assert.ok(reach(bank.master,e.master)>0);
    assert.equal(reach(bank.master,e.mixBus),0);
    assert.equal(reach(bank.master,e.ui),0);
    assert.equal(reach(e.mixBus,e.master),0);
    assert.equal(block.failed,'');
    assert.equal(pass.audio.failed,'');
    assert.ok(sent.every(entry=>entry.slice(1).every(Number.isFinite)));
    t.diagnostic(JSON.stringify({passReach:reach(bank.master,e.master),
      rcReach:reach(rotor.source,e.master),shocks:pass.shocks.length}));
    block.update(area,0,{...input,paused:true});
    assert.equal(reach(bank.master,e.master),0);
    pass.frame(0,{...view,paused:true});
    assert.ok(bank.closed);
    pass.dispose();
    block.dispose();
    assert.equal(e.mixBus.gain.value,1);
    assert.equal(core.hash(),before);
  });
