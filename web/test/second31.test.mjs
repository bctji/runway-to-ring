// End-to-end state checks through the same recorder and engine used by the page.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {ready} from '../../tools/launch07.mjs';
import {built,start} from './city-guard-flight.mjs';
import {SCENE,handsFor} from '../src/scenes-cards.js';
import {SAS} from '../src/core.js';
import {mountSurface17} from '../src/surface17.js';
import {FlightStore08} from '../src/flight-store08.js';
import {Archive31,attach31} from '../src/history31.js';
import {world31,releaseWorld31} from '../src/world31.js';
import {Take31,rebuild31,trial31} from '../src/lab31.js';
import {checkPath31,pose31,tick31,end31} from '../src/path31.js';

const work={cancel:()=>false,progress:()=>{}};
async function case31(name,run){
 const before=globalThis.createOrbitCore;
 globalThis.createOrbitCore=createRequire(import.meta.url)(built);
 const {core,city}=await ready();mountSurface17(core);attach31(core);
 core.reset();start(core,SCENE[name]);core.enableSurface17();city.reset();
 const h=handsFor(core.s,core.deck,SAS);
 const c={core,input:{hands:h},cityGuard:city,traffic15:city.traffic15,earth:{standing:city.dfw.standing}};
 const store=c.blackbox=new FlightStore08(c,{mode:'300',storage:()=>Promise.reject(Error('local test'))});
 const archive=new Archive31(c);c.box31={archive};
 const world=await world31(c);
 try{
   await run({core,city,c,h,store,archive,world,step:n=>{core.controls(h);city.step(core,h,n)}})
 }finally{
   releaseWorld31(world);archive.vault.close();
   if(before)globalThis.createOrbitCore=before;else delete globalThis.createOrbitCore
 }
}
test('a pilot can take the twenty-third tick, well outside both rolling windows, then change a nested take independently',async()=>{
 await case31('orbit',async({core,c,h,store,archive,world,step})=>{
   archive.extended=true;
   const first=tick31(core);const expected=[];
   core.auto(0);core.m._oc_guard(1);core.read();
   for(const i of [23,3001,15101]){
     h.roll=i===3001?.063:0;step(first+i-tick31(core));
     expected.push([tick31(core),core.hash(),core.s.prop])
   }
   const before=core.hash();store.bookmark();await archive.queue;await store.requests;
   const old=await store.get(store.list()[0].id),r=await archive.resolve(old);
   assert(r);assert(checkPath31(r));assert.equal(r.last,r.first+15101);
   assert(old.first>first+23);assert.equal(r.first,first);
   assert(r.data.worlds.length>=11);assert.equal(pose31(r,first-1),null);
   const source=structuredClone(r);
   for(const [t,hash,fuel] of expected.toReversed()){
     const j=await rebuild31(world,r,t,work);assert(j.ok);assert.equal(world.core.hash(),hash);
     assert.equal(world.core.s.prop,fuel)
   }
   const at=first+23,session=await rebuild31(world,r,at,work);
   const pilot=new Take31({c:world},world,r,session,'pilot','Test crossing');
   assert.equal(pilot.tick,at);assert(pilot.paused&&!pilot.step(h));assert(pilot.play());
   for(let k=0;k<175;k++)assert(pilot.step({...pilot.hands,roll:k<90?.55:0}));
   pilot.pause();const child=await archive.vault.put(pilot.record());pilot.leave();
   assert.equal(child.fork,at);assert.equal(child.last,at+175);
   assert.equal(child.parent,r.id);assert(checkPath31(child));
   const watch=await rebuild31(world,child,at+123,work);
   const playback=new Take31({c:world},world,child,watch,'review','Replay');
   assert(playback.play());for(let i=123;i<175;i++)assert(playback.step(world.input.hands));
   assert(playback.done);assert.equal(world.core.hash(),child.summary.hash);
   const nested=new Take31({c:world},world,child,await rebuild31(world,child,at+67,work),'pilot','Another attempt');
   assert(nested.play());assert(nested.step({...nested.hands,yaw:-.45}));
   const saved=await archive.vault.put(nested.record());assert.equal(saved.parent,child.id);
   assert.deepEqual(await archive.vault.get(r.id),source);assert.deepEqual(await archive.vault.get(child.id),child);
   assert.equal(core.hash(),before);assert.equal(c.blackbox.tape.last,r.last)
 })
});

test('a corrupt journal or cancelled seek never hands the original to a different pilot',async()=>{
 await case31('approach',async({core,archive,world,step})=>{
   step(361);const live=archive.current(),r=await archive.resolve(live),before=core.hash();
   const bad=structuredClone(r);bad.data.track.proof[15]^=32;
   await assert.rejects(rebuild31(world,bad,bad.last,work),/checkpoint|invalid/);
   await assert.rejects(rebuild31(world,r,r.first-1,work),/invalid/);
   await assert.rejects(rebuild31(world,r,r.last,{...work,cancel:()=>true}),/cancel/);
   const ok=await rebuild31(world,r,r.first+11,work);
   assert.equal(ok.tick,r.first+11);assert.equal(core.hash(),before)
 })
});
test('turning the recorder off erases the live extension and leaves confirmed saves intact',async()=>{
 await case31('runway',async({archive,core,step,store})=>{
   step(11);const old=await archive.persist(await archive.resolve(archive.current()));
   store.configure('off',false);assert.equal(core.checkpoint31,null);assert.equal(archive.current(),null);
   step(5);store.configure('30',false);step(5);
   assert.equal(archive.current(),null);
   core.reset();core.enableSurface17();step(8);
   assert.equal(archive.current().last,8);
   assert.deepEqual(await archive.vault.get(old.id),old)
 })
});
test('recovery experiments use the actual recorded controls, classify impact, and never certify an intact untested landing',async()=>{
 await case31('aerobatics',async({core,h,city,world,store,archive,step})=>{
   core.auto(0);core.m._oc_guard(0);core.read();
   Object.assign(h,{pitch:-1,throttle:0});
   for(let i=0;i<7000&&!core.s.crashed&&!city.hit;i++)step(1);
   assert(core.s.crashed||city.hit);
   store.tape.impact(city.hit);await store.requests;await archive.queue;
   const row=await archive.resolve(store.list()[0]),before=core.hash();
   assert(row);assert.equal(end31(row),row.last-1);
   const attempt=await trial31(world,row,row.last-50,work);
   assert.equal(attempt.outcome,'crashed');
   assert.equal(attempt.at,row.last-50);
   assert.equal(core.hash(),before);
   assert.equal(row.data.impact,row.last)
 })
});
