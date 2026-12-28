// Live traffic acoustics, independent of a page or physical audio devices. MIT.
import assert from 'node:assert/strict';
import test from 'node:test';
import {fakeAudio,reach} from './fake-audio.mjs';
import {Engine} from '../src/sound-engine.js';
import {newInputs,newMix,mix} from '../src/sound-mix.js';
import {GuestField15,TrafficAudio15} from '../src/traffic-audio15.js';
import {AirportTraffic15} from '../src/airport-traffic15.js';
import {StationTraffic15} from '../src/station-traffic15.js';
import {RING} from '../src/core.js';
import {DECK_S} from '../src/ring-land.js';
import {skip,stand} from './sound-stand.mjs';

const ear=(e=0,right=1)=>({p:[e,0,3],density:1,right:[right,0,0]});
const jet=(e=340,id=1501)=>({id,e,n:0,h:3,agl:3,kind:'jet',speed:70,phase:'roll'});
const table={top:300,n:2,sigma:new Float32Array([1,.5,0])};
const ship=(s=100,h=3)=>({s,h,c:0,kind:'transfer',id:31,thrust:.61});
const close=(a,b,tol=.0001)=>assert.ok(Math.abs(a-b)<tol,a+' vs '+b);

test('a 340 m source arrives one second late, then its observed shutdown arrives one second later',()=>{
  const f=new GuestField15(),actor=jet();
  for(let i=0;i<=110;i++){
    const t=i*.02;
    actor.thrust=t>=1?0:.72;
    const frame=f.frame(t,[actor],ear(),null,340);
    if(i<50||i>=100)assert.equal(frame.length,0,t);
    if(i>50&&i<99){
      const [v]=frame;close(v.emitted,t-1);
      assert.ok(v.pan>.9);
      close(v.doppler,1);
    }
  }
  const len=f.history.get(1501).length;
  f.frame(2.2,[actor],ear(),null,340);
  assert.equal(f.history.get(1501).length,len);
  assert.deepEqual(f.frame(0,[actor],ear(),null,340),[]);
});
test('both radial speeds act on pitch and looking around reverses pan without moving the source',()=>{
  const f=new GuestField15();
  const results=[];
  for(let i=0;i<=80;i++){
    const t=i*.02,position=380-34*t;
    const list=f.frame(t,[jet(position)],ear(17*t,i>68?-1:1),null,340);
    if(list.length)results.push(list[0]);
  }
  assert.ok(results[0].pan>.9&&results.at(-1).pan<-.9);
  close(results.at(-1).doppler,357/306);
  const v=results.at(-1);
  close(v.emitted+v.distance/340,1.6);
});
test('the short arc across the seam carries thrust through air only, with glass damping at the listener',()=>{
  const hear=(source,inside=false,density=1)=>{
    const f=new GuestField15();
    let at;
    for(let i=0;i<=80;i++)at=f.frame(i*.02,[source],{...ear(2*Math.PI*RING.floor-15),inside,density},table,340);
    return at;
  };
  const [clear]=hear(ship(53));
  close(clear.distance,68);close(clear.emitted,1.4);
  const [glass]=hear(ship(53),true);
  close(glass.gain/clear.gain,.33);
  assert.ok(glass.cutoff<clear.cutoff);
  assert.ok(hear(ship(53,140))[0].gain<clear.gain);
  for(const source of [ship(53,300),{...ship(),c:501},{...ship(),thrust:0}])
    assert.deepEqual(hear(source),[]);
  assert.deepEqual(hear(ship(),false,0),[]);
});
test('bounded bank ignores the player, unsupported types, noise from unobserved history and discontinuities',()=>{
  const f=new GuestField15();
  const actors=[...Array.from({length:14},(_,i)=>jet(14+i,i+1)),
    {...jet(8,41),ownship:true},{...jet(7,42),kind:'zero-one'}];
  let out;
  for(let i=0;i<330;i++)out=f.frame(i*.02,actors,ear());
  assert.equal(out.length,3);
  assert.ok(out.every(v=>v.gain>0&&v.gain<=.034));
  assert.equal(f.history.size,14);
  assert.ok(f.history.get(1).length<280);
  assert.deepEqual(f.frame(12,actors,ear()),[]);
  assert.deepEqual(f.frame(12.02,[jet(4000,1)],ear()),[]);
});

function stub(){
  const {ac,sent}=fakeAudio();ac.state='running';
  const engine=new Engine(ac,{fine:false,wait:true}),m=newMix();
  const i=Object.assign(newInputs(),{sound:340,earAir:1,volume:.65,warp:1,muted:0,outside:1});
  engine.apply(mix(i,m),0,true);
  const s={t:0,ringRange:5e5,siteE:0,siteN:0,siteU:3};
  const ctx={core:{s},traffic15:{enabled:true,et:0,rt:0,air:[],ships:[]},state:{whole:true},
    cam:[0,0,3],axes:{right:[1,0,0]},xr:{}};
  const layer=new TrafficAudio15();
  return {ac,sent,i,ctx,engine,layer,s};
}
test('17R traffic reaches the existing ambient limiter, bounded and silent on mute, review, pause, loss of tracking and suspended audio',()=>{
  const {ac,sent,i,ctx,engine,layer,s}=stub(),schedule=new AirportTraffic15();
  const fly=(t,seconds)=>{
    for(let j=0;j<=seconds*50;j++){
      ac.currentTime=s.t=ctx.traffic15.et=t+j*.02;
      ctx.traffic15.air=schedule.sample(s.t,s);
      layer.update(ctx,engine,i);
    }
  };
  const before=ac.nodes.length;
  i.muted=1;fly(0,.2);assert.equal(ac.nodes.length,before);
  i.muted=0;fly(.22,2.2);
  assert.ok(layer.live.has(1501));assert.equal(layer.failed,undefined);
  assert.ok(reach(engine.around,engine.limiter)>0&&reach(engine.around,engine.master)>0);
  assert.equal(reach(engine.around,engine.ui),0);
  const inputs=ac.nodes.slice(before).filter(n=>n.kind==='source');
  assert.ok(inputs.length>0&&inputs.length<=6&&inputs.every(n=>n.loop&&n.buffer));
  assert.ok(sent.some(([key,gain,time])=>key==='target'&&gain===0&&time>ac.currentTime+.1));
  assert.ok(sent.every(a=>a.slice(1).every(Number.isFinite)));
  for(const hold of [
    ()=>{i.volume=0;},()=>{i.muted=1;},()=>{i.warp=0;},()=>{i.skipping=1;},
    ()=>{ctx.xr.menu=true;},()=>{ctx.xr.review={active:true};},
    ()=>{ctx.xr={active:true,session:{visibilityState:'hidden'}};},
    ()=>{ctx.replay={playing:true};},()=>{ctx.cinema={playing:true};},
    ()=>{ac.state='suspended';},()=>{ctx.traffic15.enabled=false;}
  ]){
    const actors=[jet(8)];
    Object.assign(i,{volume:.7,muted:0,warp:1,skipping:0});
    Object.assign(ctx,{xr:{},replay:null,cinema:null});ctx.traffic15.enabled=true;ac.state='running';
    for(let k=0;k<6;k++){
      ac.currentTime=s.t=ctx.traffic15.et=s.t+.02;ctx.traffic15.air=actors;
      layer.update(ctx,engine,i);
    }
    assert.ok(layer.live.size);
    hold();layer.update(ctx,engine,i);assert.equal(layer.live.size,0);
  }
  layer.stop();layer.stop();
});
test('the live Ring approach reaches the walking listener and turns with the headset. A sealed deck or paused walk is silent',()=>{
  const {ac,i,ctx,s,engine,layer}=stub(),traffic=new StationTraffic15();
  s.ringRange=5000;ctx.core.ringAir={open:1};
  const o={open:1,where:2,s:DECK_S+400,c:45,h:0};
  const walk={v:{core:{o},look:{heading:0}}};
  const foot=ctx.xr.foot={mode:'walk',listener:{axes:{right:[0,1,0]}}};
  const advance=elapsed=>{
    const t=1125+elapsed;  // the parked scene starts at station time 1125
    ac.currentTime=s.t=ctx.traffic15.rt=t;
    ctx.traffic15.ships=traffic.sample(t,{height:2.9,c:0,sectorS:0},s);
    layer.update(ctx,engine,i,walk,table);
  };
  for(let k=0;k<100;k++)advance(70+k*.02);
  const first=layer.field.voices.find(v=>v.id===31);
  assert.ok(first?.pan<-.8);
  foot.listener.axes.right=[0,-1,0];advance(72);
  assert.ok(layer.field.voices.find(v=>v.id===31)?.pan>.8);
  foot.mode='pause';advance(72.02);
  assert.equal(layer.live.size,0);
  foot.mode='walk';ctx.core.ringAir.open=0;
  for(let k=0;k<40;k++)advance(73+k*.02);
  assert.equal(layer.live.size,0);
});

test('flight listener uses tracked head rotation on Earth and the local tangent in Ring flight, then rejects the vacuum',()=>{
  const {ac,i,ctx,s,engine,layer}=stub();
  ctx.camera={matrixWorld:{elements:[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]}};
  const transform={position:{x:0,y:0,z:0},orientation:{x:0,y:0,z:0,w:1}};
  ctx.xr={active:true,session:{visibilityState:'visible'},pose:{transform},origin:{x:0,y:0,z:0,c:1,s:0}};
  const step=()=>{
    ac.currentTime=s.t=ctx.traffic15.et=ctx.traffic15.rt=s.t+.02;
    layer.update(ctx,engine,i,null,table);
  };
  ctx.traffic15.air=[jet(22)];
  for(let j=0;j<10;j++)step();
  assert.ok(layer.field.voices[0].pan>.9);
  Object.assign(transform.orientation,{y:1,w:0});step();
  assert.ok(layer.field.voices[0].pan<-.9);
  Object.assign(transform.orientation,{y:0,w:1});
  Object.assign(s,{ringRange:5000,ringE:0,ringN:0,ringU:0,ringAxE:0,ringAxN:1,ringAxU:0,
    ringRefE:1,ringRefN:0,ringRefU:0});
  ctx.cam=[0,0,RING.floor-3];ctx.core.ringAir={open:1};ctx.traffic15.ships=[ship(20)];
  for(let j=0;j<10;j++)step();
  assert.ok(layer.field.voices[0].pan>.9);
  ctx.cam=[0,0,RING.floor-301];step();
  assert.equal(layer.live.size,0);
  assert.equal(layer.field.history.size,0);
});

test('game sound hooks hear 17R at a stationary 17C cockpit and release the guest nodes on mute',{skip},async()=>{
  const L=await stand({view:'cockpit',wait:true});
  const schedule=new AirportTraffic15();
  const fleet=L.ctx.traffic15={enabled:true,air:[],et:-1};
  const created=[],stopped=[];
  const make=L.ac.createBufferSource;
  L.ac.createBufferSource=()=>{
    const src=make();
    src.stop=()=>stopped.push(src);
    created.push(src);
    return src;
  };
  L.after=c=>{fleet.et=c.s.t;fleet.air=schedule.sample(c.s.t,c.s);};
  L.fly(2.2);
  const graph=(a,b)=>a===b||a.to.some(n=>graph(n,b));
  const guests=created.filter(n=>n.loop&&graph(n,L.ctx.sound.engine.around));
  assert.ok(guests.length>=2&&guests.length<=6,'guest loops '+guests.length);
  assert.ok(guests.every(n=>graph(n,L.ctx.sound.engine.limiter)));
  assert.equal(L.core.s.onGround,1);
  L.ctx.sound.mute(true);
  assert.ok(guests.every(n=>stopped.includes(n)));
  assert.ok(L.sent.every(a=>a.slice(1).every(Number.isFinite)));
});
