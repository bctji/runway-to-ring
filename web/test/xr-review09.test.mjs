// Exercise the same cockpit review calls used by the real stereo viewer.
import assert from 'node:assert/strict';
import test from 'node:test';
import { XRReview09 } from '../src/xr-review09.js';
import { FlightStore08 } from '../src/flight-store08.js';
import { Player } from '../src/cinema.js';
import { SCENE, handsFor } from '../src/scenes-cards.js';
import { SAS } from '../src/core.js';
import { reviewCamera09 } from '../src/xr-review-camera09.js';
import { dot, sub, length } from '../src/frames.js';
import { start, vessel } from './city-guard-flight.mjs';

const header=(id,last=80)=>({id,flight:id,created:new Date().toISOString(),cause:'Bookmark',title:'Test',first:0,last,hz:50});
const shelf=rows=>({ready:Promise.resolve(),refresh:async()=>{},list:()=>rows,tape:{enabled:true,count:0}});
const stick=x=>({axes:[x,0]});

test('A cold library is cancellable. A late read cannot restart a closed session',async()=>{
  const blackbox=shelf([]);
  let finish;
  blackbox.ready=new Promise(resolve=>{finish=resolve;});
  const q=new XRReview09({blackbox});
  const loading=q.open();
  assert.equal(q.mode,'list');q.close();finish();await loading;
  assert.deepEqual(q.view().items,[]);assert.equal(q.mode,'off');
  blackbox.list=()=>[header('cold')];
  blackbox.get=()=>new Promise(r=>finish=r);
  await q.open();const other=q.select(0);
  q.close();finish({});await other;
  assert.equal(q.mode,'off');assert.equal(q.player,null);
});

test('Empty, disabled, unavailable and incompatible recordings keep an exit',async()=>{
  const blackbox=shelf([]);
  const q=new XRReview09({blackbox,core:{ringAir:{open:1}}});
  await q.open();assert.match(q.notice,/Fly first/);
  blackbox.tape.enabled=false;
  await q.open();assert.match(q.notice,/off/);
  blackbox.list=()=>[header('old'),header('bad'),header('short',0)];
  blackbox.get=async id=>{if(id==='bad')throw Error();return {movie:{world:false}}};
  await q.open();assert.equal(q.view().items[2].available,false);
  await q.select(0);assert.match(q.notice,/another world/);
  assert(!q.view().items[0].available);
  await q.select(1);assert.match(q.notice,/unavailable/);
  assert.equal(q.read(null,null,{},{secondary:true},.02),'seat');
});

test('Six archived flights and current window remain accessible. Bookmarks do not double up',async()=>{
  const rows=Array.from({length:6},(_,i)=>header(String(i)));
  const blackbox=shelf(rows);
  Object.assign(blackbox.tape,{flight:'local',label:'Now',count:1510,last:1509,movie:{}});
  const q=new XRReview09({blackbox});await q.open();
  assert(q.view().more);assert.equal(q.view().items.length,6);
  assert.equal(q.view().items[0].duration,30);
  q.act('more');assert.equal(q.view().items[0].id,'5');assert.equal(q.selected,-1);
  Object.assign(blackbox.tape,{flight:'4',count:81,last:80});
  await q.open();assert(!q.view().more);assert.equal(q.view().items.length,6);
  assert.equal(q.view().items[0].cause,'Bookmark');
  blackbox.tape.sealed=true;await q.open();
  assert.equal(q.view().items[0].cause,'Impact');
});

test('Real Ring clip renders all view angles from scratch samples. Transport never changes vehicle or archive',async()=>{
  const core=await vessel();
  start(core,SCENE.floor);
  const hands=handsFor(core.s,core.deck,SAS);
  const ctx={core,input:{hands},recordVisuals:true,cinema:{prepare:(_,film)=>new Player(film),restore:()=>{}}};
  const box=ctx.blackbox=new FlightStore08(ctx,{storage:async()=>{throw Error('session only');}});
  core.controls(hands);
  for(let i=0;i<80;i++)core.step(1);
  box.bookmark();await box.requests;
  const frozen=()=>[core.hash(),core.s.t,box.tape.last,box.tape.count,box.list().length,JSON.stringify(hands)];
  const before=frozen();
  const q=new XRReview09(ctx);
  await q.open();await q.select(0);
  assert(q.player?.paused);assert.equal(q.player.at,0);assert.notEqual(q.player.core,core);
  assert.match(q.view().reading,/FLOOR/);
  const p=q.player;
  for(let i=0;i<3;i++){
    const a=q.mount(p);
    assert.equal(q.view().angle,['Chase','Wing','High'][i]);
    assert([...a.eye,...a.target,...a.up].every(Number.isFinite));
    assert(length(sub(a.eye,a.target))>20);
    assert(Math.abs(dot(a.up,sub(a.target,a.eye)))<1e-5);
    q.act('seek',.8);q.act('restart');assert.deepEqual(q.mount(p),a);
    q.read(null,null,{primary:true},{},.02);
  }
  q.read(null,null,{},{primary:true},.02);p.advance(.1);assert(p.at>0);
  q.read(null,null,{},{thumb:true},.02);assert(!q.controls);
  q.interrupt();assert(p.paused&&q.controls);
  const at=p.at;q.read(null,null,{},{},.02);q.read(stick(.95),null,{},{},.1);
  assert.equal(p.at,at);
  q.read(stick(0),null,{},{},.02);q.read(stick(.95),null,{},{},.1);assert(p.at>at);
  const h={source:{},trigger:true,ray:true,hit:{id:'seek',fraction:.5},axes:[0,0]};
  q.read(h,null,{trigger:true},{},.02);
  assert.equal(p.at,p.film.duration*.5);
  h.ray=false;h.hit=null;q.read(h,null,{},{},.02);
  h.ray=true;h.hit={id:'seek',fraction:1};q.read(h,null,{},{},.02);
  assert.equal(p.at,p.film.duration*.5);
  for(let i=0;i<7;i++)q.act('slower');
  assert.equal(p.rate,.25);
  for(let i=0;i<7;i++)q.act('faster');
  assert.equal(p.rate,4);
  q.act('play');for(let i=0;i<5;i++)p.advance(.2);
  assert(p.paused);assert.equal(p.at,p.film.duration);
  q.act('play');assert.equal(p.at,0);
  q.act('clips');assert.equal(q.mode,'list');q.close();
  assert.deepEqual(frozen(),before);
});

test('Wing camera crossing the wall plane does not jump or flip',()=>{
  const pose=(c,h)=>({siteE:0,siteN:c,siteU:5000-h,ringRange:4500,
    ringE:0,ringN:0,ringU:0,ringRefE:1,ringRefN:0,ringRefU:0,ringAxE:0,ringAxN:1,ringAxU:0,qw:1,qx:0,qy:0,qz:0});
  for(const h of [60,300,325,400,600]){
    const camera=reviewCamera09({duration:1,scratch:()=>({}),read:()=>({s:pose(500,h)}),marks:[{at:0},{at:1}]});
    const at=c=>camera({core:{s:pose(c,h)},angle:2,at:.5});
    const a=at(499.999),b=at(500.001);
    assert(length(sub(a.eye,b.eye))<.01);assert(dot(a.up,b.up)>.9999);
  }
});
