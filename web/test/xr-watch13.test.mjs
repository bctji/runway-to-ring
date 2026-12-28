// Read the same flight, wrist, and private recording clocks without a GPU.
import test from 'node:test';
import assert from 'node:assert/strict';
import {Scene} from 'three';
import {vessel,start} from './city-guard-flight.mjs';
import {SCENE} from '../src/scenes-cards.js';
import {WalkCore,PLACE} from '../src/walk-core.js';
import {watchRead13,watchFace13} from '../src/xr-watch13.js';
import {XRWalkPanel11} from '../src/xr-walk-panel11.js';
import {Body13} from '../src/xr-body13.js';

function canvas(){
  const labels=[];
  const check=(...xs)=>assert(xs.every(Number.isFinite));
  return {labels,clearRect(){labels.length=0;},fillRect:check,roundRect:check,arc:check,moveTo:check,lineTo:check,
    createLinearGradient:()=>({addColorStop(){}}),beginPath(){},stroke(){},closePath(){},fill(){},
    fillText(text,x,y,w){check(x,y,w);assert.doesNotMatch(String(text),/undefined|NaN|Infinity/);labels.push(String(text));}};
}
function fixture(run){
  const old=globalThis.document;
  globalThis.document={createElement:()=>({getContext:canvas})};
  const panel=new XRWalkPanel11(),body=new Body13(new Scene());
  try{run(panel,body);}finally{
    panel.dispose();body.dispose();
    if(old)globalThis.document=old;else delete globalThis.document;
  }
}
const hand=side=>({pos:[side==='left'?-.27:.27,-.28,-.35],quat:[0,0,0,1],source:{handedness:side}});

test('The watch follows the crew approach estimate and the shared flight clock outside',async()=>{
  const core=await vessel(),ctx={core};
  start(core,SCENE.approach);core.step(50);
  const before=core.hash(),v=watchRead13(ctx);
  assert(v.eta>0);assert.equal(v.eta,core.autoland.time);
  assert.equal(v.range,Math.abs(core.autoland.toGo));assert.equal(v.destination,'PAD 2');
  assert.equal(v.fuel,core.s.prop);assert.equal(core.hash(),before);
  start(core,SCENE.deck);
  const walk=new WalkCore(core.m);
  walk.reset(PLACE.craft);
  const aboard=watchRead13(ctx),atDoor=watchRead13(ctx,{walk:walk.o});
  assert.equal(aboard.mode,'PARKED');assert.equal(aboard.time,atDoor.time);
  assert.equal(aboard.eta,null);assert.equal(atDoor.pressure,walk.o.pressure);
  assert(core.s.t>1000);assert.equal(walk.o.t,0);
  walk.step(50);core.step(50);
  const after=core.hash(),walker=walk.hash();
  const outside=watchRead13(ctx,{walk:walk.o});
  assert.notEqual(aboard.time,outside.time);assert.equal(outside.time,watchRead13(ctx).time);
  assert.equal(core.hash(),after);assert.equal(walk.hash(),walker);
});

test('Unknowns stay blank, estimates expire and equipment alarm words do not require color',()=>{
  const s={t:3604,auto:0,prop:15670,ringRange:24032,ringRate:-400};
  const ctx={core:{s,cabin13:{kpa:99.3,valid:true},autoland:{phase:4,pad:1,toGo:800,time:240}}};
  const read=()=>watchRead13(ctx);
  assert.deepEqual(read(),{time:'01:00:04',mode:'PILOT',alarm:'',fuel:15670,battery:null,cabin:null,
    destination:'RING',range:24032,eta:null});
  const o=ctx.core.systems={control:1,sensors:[true,true],battery:.765,authority:1,legs:[]};
  const g=canvas();watchFace13(g,read());
  for(const text of ['01:00:04','15670','77%','CAB kPa','99','RING','24 km','—'])assert(g.labels.includes(text),text);
  ctx.core.cabin13.valid=false;assert.equal(read().cabin,null);
  ctx.core.cabin13={valid:true,kpa:59};assert.equal(read().alarm,'LOW CABIN');
  ctx.core.cabin13={valid:true,kpa:Infinity};assert.equal(read().cabin,null);
  ctx.core.cabin13=null;assert.equal(read().cabin,null);
  o.sensors=[false,false];assert.equal(read().alarm,'NO DATA');
  for(const key of ['battery','range','fuel','cabin','eta'])assert.equal(read()[key],null);
  o.sensors=[true,true];o.fault=64;assert.equal(read().fuel,null);
  o.fault=0;o.control=0;assert.equal(read().alarm,'NO CONTROL');assert.equal(read().battery,null);
  o.control=1;o.maxSkinK=1140;assert.equal(read().alarm,'HIGH HEAT');
  o.maxSkinK=340;o.authority=.4;assert.equal(read().alarm,'DRIVE LIMIT');
  o.authority=1;o.legs=[{state:5,valid:true}];assert.equal(read().alarm,'GEAR FAULT');
  o.legs=[];s.prop=1400;assert.equal(read().alarm,'LOW FUEL');
  s.prop=0;assert.equal(read().alarm,'FUEL CRIT');assert.equal(read().fuel,0);
  s.prop=NaN;s.t=NaN;s.ringRange=Infinity;o.battery=-1;
  const bad=read();assert.equal(bad.fuel,null);assert.equal(bad.alarm,'');
  watchFace13(g,bad);assert(g.labels.filter(x=>x==='—').length>=5);
  s.auto=7;
  for(const time of [0,-2,NaN,Infinity]){ctx.core.autoland.time=time;assert.equal(read().eta,null);}
  ctx.core.autoland.time=50;ctx.core.autoland.phase=9;
  assert.equal(read().eta,null);
});

test('Installed cabin sensor reports the native sample and goes blank on an actual data dropout',async()=>{
  const core=await vessel(),ctx={core};
  start(core,SCENE.deck);
  assert.equal(watchRead13(ctx).cabin,null);
  assert(core.equip(1));core.step(50);
  assert(core.cabin13.valid&&core.cabin13.kpa>100);
  let hash=core.hash();
  assert.equal(watchRead13(ctx).cabin,core.cabin13.kpa);
  assert.equal(watchRead13(ctx).battery,core.systems.battery);
  assert.equal(core.hash(),hash);
  core.equipmentAction('dataOff');core.step(1);
  hash=core.hash();assert.equal(core.cabin13.valid,false);
  assert.equal(watchRead13(ctx).cabin,null);assert.equal(watchRead13(ctx).alarm,'NO DATA');
  assert.equal(core.hash(),hash);
});

test('After separation only the rescue cell can supply flight readings or decide pilot loss',()=>{
  const ctx={core:{s:{t:75,auto:0,prop:21000,crashed:1},systems:{battery:.98},cabin13:{kpa:99,valid:true}}};
  const cell={phase:4,age:50,reserve:850,height:334,vertical:-8.4,range:3500};
  const v=watchRead13(ctx,{ejected:true,cell});
  assert.equal(v.mode,'CANOPY');assert.equal(v.alarm,'');assert.equal(v.range,cell.range);
  for(const key of ['fuel','battery','cabin','eta'])assert(!(key in v));
  const g=canvas();watchFace13(g,v);
  for(const text of ['CANOPY','HULL','334 m','-8.4','14:10','00:50','3.5 km'])assert(g.labels.includes(text),text);
  assert.equal(watchRead13(ctx,{ejected:true}).alarm,'NO DATA');
  assert.equal(watchRead13(ctx,{ejected:true,cell:{phase:6}}).alarm,'CELL LOST');
});

test('Chronograph advances independently of X playback and texture uploads have a change gate',()=>fixture((panel,body)=>{
  const s={t:4860,auto:0,prop:3560,ringRange:4800};
  const walk={t:4,pressure:99331};
  const ctx={core:{s},walk:{v:{core:{o:walk}}}};
  const xr={left:hand('left'),right:hand('right'),ctx};
  const m={mode:'walk',nav:false,arrival:{playing:true,at:12,duration:92,touch:82}};
  body.draw(ctx,xr,{},0);panel.draw(xr,m,0);
  assert(body.watch.g.labels.includes('01:21:00'));
  assert(panel.hands.g.labels.includes('01:21:00'));
  assert(panel.hands.g.labels.includes('T−1:10'));
  const count=body.watch.map.version,foot=panel.hands.map.version;
  s.prop-=1;body.draw(ctx,xr,{},50);panel.draw(xr,m,50);
  assert.equal(body.watch.map.version,count);assert.equal(panel.hands.map.version,foot);
  s.prop=400;body.draw(ctx,xr,{},51);assert.equal(body.watch.map.version,count+1);
  assert(body.watch.g.labels.includes('FUEL CRIT'));
  s.t++;panel.draw(xr,m,52);
  assert(panel.hands.g.labels.includes('01:21:01'));assert(panel.hands.g.labels.includes('T−1:10'));
  m.arrival.at=60;panel.draw(xr,m,160);
  assert(panel.hands.g.labels.includes('01:21:01'));assert(panel.hands.g.labels.includes('T−0:22'));
  walk.pressure=42000;panel.draw(xr,m,161);
  assert(panel.hands.g.labels.includes('THIN AIR'));assert(panel.hands.g.labels.includes('42 kPa'));
}));
