import test from 'node:test';
import assert from 'node:assert/strict';
import {create21,step21,snapshot21,restore21,action21} from '../src/moon21.js';
import {Helmet21} from '../src/helmet21.js';
import {Sites21} from '../src/site-save21.js';
import {atFilm21} from '../src/descent21.js';
import {practice21} from '../src/reference21.js';
import {Field21} from '../src/field21.js';
import {Expedition19} from '../src/expedition19.js';
test('walk up the actual ramp, restore each step at the same height, board and keep the rover clear',()=>{
 let s=create21();
 for(let i=0;i<122;i++){
  step21(s,{forward:1},.05);
  assert(restore21(snapshot21(s)))
 }
 assert(s.y>1.6&&s.y<2.2&&s.z<=-2.64);
 assert(action21(s,'use'));assert.equal(s.mode,'boarded')
});
test('each rehearsal has an actual flyable-track sample at touchdown and a causal start',()=>{
 for(const site of ['near','far']){
  const p=practice21[site];
  assert.equal(p.result.earthVisible,site==='near');
  const first=atFilm21(p.frames,-18),end=atFilm21(p.frames,0);
  assert(first.y>30&&first.throttle>0&&first.x<0);
  assert(Math.abs(end.y-3)<.001&&end.throttle===0&&end.gear===1);
  assert.equal(atFilm21(p.frames,.01),null);
  assert.equal(atFilm21(p.frames,null),null)
 }
});
test('a failed write preserves in-tab changes when an older disk record still exists',()=>{
 let blocked=false,raw=null;
 const store=new Sites21(()=>({getItem:()=>raw,setItem:(k,t)=>{if(blocked)throw Error('Quota');raw=t}}));
 let s=create21();store.read('near');assert(store.write(s));
 blocked=true;step21(s,{forward:1},.1);assert(!store.write(s));assert.equal(store.read('near').elapsed,s.elapsed);
 blocked=false;assert(store.write(s));assert.equal(store.read('near').elapsed,.1);
 raw=null;assert.equal(store.read('near'),null)
});
test('a faulty speaker graph cannot block an EVA exit or keep the native bus muted',()=>{
 const err=()=>{throw Error('Device unavailable')};
 for(const name of ['createGain','createBufferSource','createOscillator','createBiquadFilter','start']){
  const node=()=>({gain:{value:1,setValueAtTime(){}},frequency:{},connect(){},disconnect(){},start:name==='start'?err:()=>{},stop:err});
  const ac={createGain:node,createOscillator:node,createBufferSource:node,createBiquadFilter:node,state:'running',[name]:err};
  const engine={ac,master:node(),mixBus:node(),ui:node(),noiseBuf:{},forget(){}};
  const sound=new Helmet21({sound:{engine,on:true,volume:()=>1}});
  sound.update(create21(),true);sound.close();assert.equal(engine.mixBus.gain.value,1)
 }
});
test('a rehearsal preserves brake, throttle and gear while clearing flight motion',t=>{
 const props=['window','document','localStorage'];
 for(const k of props){let old=globalThis[k];globalThis[k]=new EventTarget();t.after(()=>old===undefined?delete globalThis[k]:globalThis[k]=old)}
 const hands={brake:1,throttle:0,gear:1,roll:.6};
 const ctx={core:{depot17:{open:false},deck:{onDeck:true},ringAir:{open:true},s:{gear:1},surface17:{}},
    state:{warp:1},input:{hands}};
 const m=new Expedition19(ctx);ctx.moon19={m,interrupt(){},show(){}};
 const f=new Field21(ctx);f.ui={open(){},reset(){},close(){}};
 m.s.throttle=.8;assert(!f.canPractice);m.s.throttle=0;ctx.core.ground17={reason:4};assert(!f.canPractice);
 ctx.core.ground17.reason=5;assert(f.start(true));assert.equal(hands.brake,1);
 assert(f.act('board'));assert.equal(hands.gear,1);assert.equal(hands.brake,1);assert.equal(hands.throttle,0);assert.equal(hands.roll,0)
});
