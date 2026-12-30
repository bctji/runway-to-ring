// Verify old observation-only clips against a separately reset flight core.
// No archived coordinates, generated snapshots or test clocks are injected.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {createRequire} from 'node:module';
import {Archive31} from '../src/history31.js';
import {world31,releaseWorld31} from '../src/world31.js';
import {rebuild31,Take31} from '../src/lab31.js';
import {vessel,start,built} from './city-guard-flight.mjs';
import {SCENE,handsFor} from '../src/scenes-cards.js';
import {SAS} from '../src/core.js';
import {BOOM_OUT} from '../src/boom-hud.js';
import {SKY} from '../src/sky-model.js';
import {hourOf} from '../src/hours.js';
import {mountSurface17} from '../src/surface17.js';
import {FDO} from '../src/fd-goal.js';
import {FlightTape08} from '../src/flight-tape08.js';
import {capture31,restore31} from '../src/checkpoint31.js';
import {recoverLegacy31} from '../src/legacy31.js';

async function aircraft(plain=false){
  const c=await vessel(plain?resolve(built,'../orbit_core_plain.js'):built);
  for(const [key,name,fields] of [['fdo','fd',FDO],['sky','sky',SKY],['boom','boom',BOOM_OUT]])
    c.addBlock(key,'_oc_'+name+'_out','_oc_'+name+'_out_len',fields);
  mountSurface17(c);
  return c
}
function take(c,name){
  c.recorder=null;c.reset();start(c,SCENE[name]);
  c.enableSurface17();c.m._oc_sky_set_epoch(hourOf(name));c.m._oc_step(0);c.read();
  if(name==='runway')c.auto(0);
  if(name==='runway'||name==='approach')assert(c.equip(1));
  const h=handsFor(c.s,c.deck,SAS);
  if(name==='runway')Object.assign(h,{throttle:.81,brake:0});
  const ctx={core:c,input:{hands:h},recordVisuals:true};
  const tape=c.recorder=new FlightTape08(ctx,null,30);
  const hashes=[];
  for(let n=0;n<73;n++){
    if(name==='runway'){
      h.yaw=n<16?.18:0;
      if(n===18)assert(c.equipmentAction('cutL'));
      if(n===21)c.m._oc_guard(0)
    }
    c.controls(h);
    if(!n)hashes.push(c.hash());
    c.step(1);hashes.push(c.hash())
  }
  return {clip:tape.snapshot('Bookmark'),hashes}
}

for(const plain of [false,true])test((plain?'JS':'Wasm')+' · recovered manual and crew recordings can seek to an odd tick',async()=>{
  const c=await aircraft(plain),replay=await aircraft(plain),seek=await aircraft(plain);
  replay.checkpoint31=capture31(replay);
  for(const name of ['runway','approach','glide','floor']){
    const {clip,hashes}=take(c,name);
    const before=structuredClone(clip);
    const seen=[];
    const mark=core=>{
      seen.push(core.hash());
      assert(core.checkpoint31.mark(Math.round(core.s.t*50)))
    };
    assert(await recoverLegacy31(clip,replay,{start:mark,step:mark}),name);
    assert.deepEqual(seen,hashes,name);
    const saved=replay.checkpoint31.snapshot(clip.first,clip.last);
    const p=restore31(seek,saved,clip.first+23);
    while(!p.done)p.pump(11);
    assert(p.ok,p.error);assert.equal(seek.hash(),hashes[23]);
    assert.deepEqual(clip,before);assert.equal(c.hash(),hashes.at(-1));
  }
});

test('a partial window, missing step, bad motion or inconsistent input never starts a legacy journal',async()=>{
  const c=await aircraft(),other=await aircraft();
  const {clip}=take(c,'floor');
  let calls=0;
  const hooks={start(){calls++},step(){calls++}};
  const w=clip.fields.length;
  for(const fault of [
    x=>{x.samples=x.samples.slice(w);x.first++},
    x=>x.samples[31*w]++,
    x=>x.samples[37*w+x.fields.indexOf('aPitch')]=.75,
    x=>x.samples[45*w+x.fields.indexOf('qw')]+=.000001,
    x=>x.samples[57*w+x.fields.indexOf('fuel')]+=1,
    x=>x.movie.data[x.movie.width+x.movie.parts[0].names.indexOf('siteE')]+=20,
    x=>x.motion.data[0]+=1,
    x=>x.movie=null,
    x=>x.hz=25
  ]){
    const copy=structuredClone(clip);fault(copy);
    assert.equal(await recoverLegacy31(copy,other,hooks),false);
    assert.equal(calls,0)
  }
  let ticks=0;
  assert.equal(await recoverLegacy31(clip,other,{...hooks,cancel:()=>++ticks>35}),false);
  assert.equal(calls,0)
});

test('a late 30-second film does not discard a verified early control tick',async()=>{
  const c=await aircraft(),replay=await aircraft();
  c.reset();start(c,SCENE.runway);c.enableSurface17();
  c.m._oc_sky_set_epoch(hourOf('runway'));c.m._oc_step(0);c.read();
  c.auto(0);assert(c.equip(1));
  const h=handsFor(c.s,c.deck,SAS);
  const ctx={core:c,input:{hands:h},recordVisuals:true};
  let clip;
  const tape=c.recorder=new FlightTape08(ctx,x=>{clip=x},60);
  const hashes=[];
  for(let i=0;i<2093;i++){
    h.throttle=i<100?.4:1;h.brake=+(i<100);h.pitch=i>650&&i<900?.35:0;
    c.controls(h);
    if(!i)hashes.push(c.hash());
    c.step(1);hashes.push(c.hash())
  }
  tape.bookmark();
  assert.equal(clip.first,0);assert.equal(clip.last,2093);
  assert.equal(Math.round(clip.movie.data[0]*50),594);
  replay.checkpoint31=capture31(replay);
  const seen=[];
  const mark=core=>{
    seen.push(core.hash());assert(core.checkpoint31.mark(Math.round(core.s.t*50)))
  };
  assert(await recoverLegacy31(clip,replay,{start:mark,step:mark}));
  assert.deepEqual(seen,hashes);
  const track=replay.checkpoint31.snapshot(clip.first,clip.last);
  const p=restore31(replay,track,23);
  while(!p.done)p.pump(11);
  assert(p.ok,p.error);assert.equal(replay.hash(),hashes[23])
});

test('full legacy handoff creates an isolated matching block layout and leaves the resident in place',async()=>{
  const c=await aircraft(),{clip,hashes}=take(c,'approach');
  const source={core:c,blackbox:{tape:c.recorder},earth:{standing:{homes:0,share:0}}};
  const archive=new Archive31(source),job={cancel:()=>false,progress(){}};
  const factory=globalThis.createOrbitCore;
  let world,branch;
  try{
    globalThis.createOrbitCore=createRequire(import.meta.url)(built);
    world=await world31(source);
    assert.notEqual(world.core,c);
    assert.deepEqual(world.core.blocks,c.blocks);
    const row=await archive.legacy(clip,world,job);
    assert(row?.legacy);assert.equal(row.summary.hash,c.hash());
    const parent=await archive.persist(row);
    const t=clip.first+23,session=await rebuild31(world,parent,t,job);
    assert.equal(world.core.hash(),hashes[23]);
    branch=new Take31({c:source},world,parent,session,'pilot','Approach');
    assert(branch.paused&&branch.ready);
    assert.equal(branch.tick,t);assert.equal(world.core.s.auto,0);
    const child=await archive.vault.put(branch.record());
    assert.equal(child.parent,parent.id);assert.equal(child.fork,t);
    assert.equal((await archive.vault.get(parent.id)).summary.hash,hashes.at(-1));
    assert.equal(c.hash(),hashes.at(-1));assert.equal(c.recorder.last,clip.last)
  }finally{
    branch?.leave();releaseWorld31(world);archive.vault.close();
    if(factory===undefined)delete globalThis.createOrbitCore;else globalThis.createOrbitCore=factory
  }
});

test('a v30 wind preference applied between movie frames is verified on the exact physics tick',async()=>{
  const c=await aircraft(),other=await aircraft();
  for(const onset of [7,8]){
    c.recorder=null;c.reset();c.m._oc_world(1);
    assert.equal(c.m._oc_scene(SCENE.approach),1);c.enableSurface17();
    c.m._oc_guard(1);c.m._oc_hands(1);c.read();
    const h=handsFor(c.s,c.deck,SAS),ctx={core:c,input:{hands:h},recordVisuals:true};
    const tape=c.recorder=new FlightTape08(ctx,null,30),seen=[];
    for(let i=1;i<=45;i++){
      if(i===onset)c.m._oc_ring_wind(17,1);
      c.controls(h);c.step(1);seen.push(c.hash())
    }
    const copy=[];
    assert(await recoverLegacy31(tape.snapshot(),other,{step(a){copy.push(a.hash())}}));
    assert.deepEqual(copy,seen)
  }
});
