// Actual engines, including fresh loads, odd marks omitted by the movie,
// nested manual changes, equipment damage, and the recorder-off boundary.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {capture31,restore31,controls31,engine31} from '../src/checkpoint31.js';
import {sum} from '../src/checkpoint31-stream.js';
import {buildSync} from 'esbuild';
import {vessel,start} from './city-guard-flight.mjs';
import {mountSurface17} from '../src/surface17.js';
import {Expedition19,nativeReceipt19} from '../src/expedition19.js';
import {SKY} from '../src/sky-model.js';
import {RET_OUT} from '../src/return-view.js';

const address=n=>new URL('../generated/'+n+'.js',import.meta.url);
const rig=async(n='orbit_core')=>{
 const c=await vessel(fileURLToPath(address(n)));
 c.surface17=true;
 return c
};
const clock=c=>Math.round(c.s.t*50);
const controls={pitch:-.071,roll:.03,yaw:-0,throttle:.7321,tx:0,ty:0,tz:0,gear:false,brake:0};
const proof=c=>[clock(c),c.hash(),c.m._oc_boom_hash()>>>0,c.m._oc_systems_hash()>>>0,c.s.prop,c.s.roll,c.s.qw,c.s.auto,c.s.gear,c.s.sas,c.s.tas,c.s.alt,c.s.siteU,c.s.window,c.s.ringE,c.s.ringN,c.s.ringU,c.s.phase,c.deck.nozzle,c.ringAir.open,c.guard.on];
function seek(c,t,at,opt={},limit=37){
 const s=restore31(c,t,at,opt);
 for(let i=0;i<100000&&!s.done;i++)s.pump(limit);
 assert(s.ok,s.error+' at '+s.tick+' → '+at);
 assert.equal(clock(c),at);
 return s
}
const engines=['orbit_core','orbit_core_plain'];
for(const name of engines)test(name+' verifies every accepted tick including an off-camera 20 ms pilot request',async()=>{
 const a=await rig(name),b=await rig(name);
 const r=capture31(a);
 assert.equal(engine31(a).split(':')[1],createHash('sha256').update(readFileSync(address(name))).digest('hex'));
 assert.equal(capture31(a),r);
 a.m._oc_sky_set_epoch(2462255.7);a.reset();start(a,1,1,0);
 a.enableSurface17();a.equip(1);
 a.m._oc_sky_set_epoch(2462345.419);a.m._oc_step(0);
 a.m._oc_boom_ear(1,32.9,-97.025,1.7);
 a.m._oc_wind(1836,.6);a.read();
 const begin=clock(a),checks=[];
 for(let i=0;i<=91;i++){
  if(i===12)a.m._oc_systems_action(1,1);
  if(i===18)a.sas(2);
  if(i===20)a.sas(0);
  if(i===62)a.m._oc_boom_ear_off(1);
  if(i===69)a.m._oc_ring_wind(123,2);
  a.controls({...controls,tx:i===23?-.025:0,roll:i*.00074});
  if(i)a.step(1,i===23);
  assert(r.mark(begin+i));checks.push(proof(a));
 }
 const t=structuredClone(r.snapshot(begin+11,begin+83));
 assert(t);assert.equal(t.v,31);assert.equal(t.last-t.first,72);
 assert.equal(controls31(t,begin+23).tx,-.025);assert(controls31(t,begin+23).bank);
 assert(Object.is(controls31(t,begin+23).yaw,-0));assert.equal(controls31(t,begin+24).tx,0);
 const anchors=[],ticks=[];
 const s=seek(b,t,begin+23,{from:begin+13,anchor:(c,n)=>anchors.push([clock(c),n]),step:(c,n,bank)=>{
  assert.deepEqual(proof(c),checks[n-begin]);
  ticks.push(n);assert.equal(bank,n===begin+23)
 }},4);
 assert.deepEqual(anchors,[[begin+13,begin+13]]);assert.equal(ticks[0],begin+14);
 assert(!s.extend(begin+22));assert(!s.extend(begin+84));
 for(let i=24;i<=83;i++){
  assert(s.extend(begin+i));s.pump(1);assert(s.ok,s.error+' at '+i);
  assert.deepEqual(proof(b),checks[i])
 }
 assert.equal(ticks.length,70);assert.deepEqual(proof(a),checks[91]);
});
test('a paused handoff and a second fork never change the earlier tape',async()=>{
 const a=await rig(),b=await rig();const r=capture31(a);a.reset();
 a.m._oc_world(1);a.m._oc_scene(6);a.enableSurface17();a.equip(4);a.read();
 const t=clock(a);
 for(let i=0;i<=83;i++){if(i)a.step(1);assert(r.mark(t+i))}
 const track=r.snapshot(),before=structuredClone(track);
 const s=seek(b,track,t+27);
 assert.equal(b.s.auto,7);assert(b.systems);
 const p=s.fork();assert(p);
 b.auto(0);b.m._oc_guard(0);assert(p.mark(t+27));
 b.controls(controls);assert(p.mark(t+27));
 const first=proof(b);
 for(let i=28;i<=43;i++){b.step(1);assert(p.mark(t+i))}
 const branch=structuredClone(p.snapshot()),later=proof(b);
 assert.equal(branch.first,t+27);
 seek(b,branch,t+27);assert.deepEqual(proof(b),first);assert(!p.active);
 const s2=seek(b,branch,t+43);assert.deepEqual(proof(b),later);
 const second=s2.fork();b.sas(1);assert(second.mark(t+43));b.step(1);assert(second.mark(t+44));
 const last=proof(b),serial=structuredClone(second.snapshot());
 seek(b,serial,t+44);assert.deepEqual(proof(b),last);
 seek(b,track,t+83);assert.deepEqual(proof(b),proof(a));assert.deepEqual(track,before);
});
test('a disabled recorder, incompatible build, stale seek or corrupt flight never grants a transfer',async()=>{
 const a=await rig(),b=await rig();const r=capture31(a);a.reset();assert(r.mark(0));
 a.controls(controls);a.step(1);assert(r.mark(1));const original=r.snapshot();
 r.stop();assert.equal(r.snapshot(),null);assert(!r.mark(1));
 const fresh=capture31(a);assert(!fresh.mark(1));
 start(a,8);assert(fresh.mark(clock(a)));assert(fresh.snapshot());
 const damaged=structuredClone(original);damaged.data[4]=252;
 for(const [t,n] of [[original,-1],[original,2],[{...original,engine:'bad'},0],[damaged,1],[{...original,proof:new Uint32Array(0)},1]]){
  const s=restore31(b,t,n);s.pump();assert(s.error);assert(!s.ok);assert.equal(s.fork(),null)
 }
 const altered=structuredClone(original);altered.proof[2]^=1;altered.sum=sum(altered);
 const fail=restore31(b,altered,1).pump(7);assert.equal(fail.error,'checkpoint');assert(!fail.fork());
 const stale=seek(b,original,0);seek(b,original,1);assert.equal(stale.fork(),null);
});
test('storing a trimmed prefix with no rendered frames preserves the actual flight and stable controls',async()=>{
 const a=await rig(),b=await rig();const r=capture31(a);a.reset();a.m._oc_world(1);a.auto(0);
 a.controls(controls);a.m._oc_step(7);a.read();assert(r.mark(7));
 for(let i=8;i<=54;i++){a.controls(controls);a.step(1);assert(r.mark(i))}
 const t=r.snapshot(40,54);assert(t.data.length<104);
 const source=proof(a);const z=restore31(b,t,54);
 a.controls({...controls,gear:true});a.step(1);assert(r.mark(55));
 while(!z.done)z.pump(12);
 assert(z.ok,z.error);assert.deepEqual(proof(b),source);
 assert.equal(controls31(t,54).gear,false);assert.equal(controls31(t,55),null)
});

const fingerprints=engines.map((name,n)=>(n?'plain:':'wasm:')+createHash('sha256').update(readFileSync(address(name))).digest('hex'));
async function bundle(pins){
 const js=buildSync({entryPoints:[fileURLToPath(new URL('../src/checkpoint31.js',import.meta.url))],
   write:false,bundle:true,format:'esm',platform:'browser',minify:true,target:'es2022',
   define:{__CHECKPOINT_FACTORY31__:JSON.stringify(pins)}}).outputFiles[0].contents;
 return import('data:text/javascript;base64,'+Buffer.from(js).toString('base64'))
}
const finish=s=>{for(let i=0;i<1000&&!s.done;i++)s.pump(120);assert(s.ok,s.error+' at '+s.tick);return s};
function closeLook(c){
 const m=c.m,tables={};
 for(const block of ['','sky_','fd_','deck_','guard_','wind_','boom_','boom_ears_','ring_air_','tv_','touchdown17_','lunar19_']){
  const k='_oc_'+block+'out',at=m[k]()/8,n=m[k+'_len']();
  tables[k]=m.HEAPF64.slice(at,at+n);
 }
 const t=m._oc_flight_sample()/8;
 return {proof:proof(c),tables,cabin:c.cabin13,systems:c.systems,sample:m.HEAPF64.slice(t,t+30)}
}
for(const name of engines)test(name+' repeated Guard seeks restore the same sky, systems, boom and every flight readout',async()=>{
 const kernel=await bundle(fingerprints);
 const a=await rig(name),b=await rig(name),r=kernel.capture31(a);
 a.reset();start(a,1,1,0);a.enableSurface17();a.equip(1);
 const base=clock(a),target=base+1500;
 let compare;
 for(let k=0;k<=1517;k++){
  if(k===123)a.m._oc_boom_ear(1,32.9,-97.025,1.7);
  if(k===442)a.m._oc_boom_air(13);
  if(k===713)a.m._oc_systems_action(1,1);
  if(k===972){a.m._oc_sky_set_epoch(2460758.25);a.m._oc_step(0)}
  if(k===1412)a.m._oc_wind(99,.65);
  if(k===1499)a.controls(controls);
  if(k)a.step(1,k===1500);
  assert(r.mark(base+k));
  if(k===1500)compare=structuredClone(closeLook(a))
 }
 const t=structuredClone(r.snapshot());
 const first=finish(kernel.restore31(b,t,target,{from:target}));
 assert.equal(first.cachedTick,undefined);
 assert.deepEqual(closeLook(b),compare);
 // Move the same scratch engine to a distant site and a different clock.
 b.reset({lat:37.5,lon:126.97,hdg:42});b.m._oc_sky_set_epoch(2452000.5);
 b.m._oc_world(0);b.m._oc_guard(1);b.m._oc_boom_air(50);b.step(2);
 const warm=finish(kernel.restore31(b,t,target,{from:target}));
 assert.equal(warm.cachedTick,target);
 assert.equal(warm.hands.bank,true);assert.deepEqual(closeLook(b),compare);
 assert(warm.extend(base+1517));finish(warm);assert.deepEqual(closeLook(b),closeLook(a));
 // If a derived block is stale, discard the cache and re-fly the commands
 // before handing the first observation to the external world.
 const raw=b.m._oc_step,got=[];
 let spoiled=false;
 b.m._oc_step=n=>{
   raw(n);
   if(!spoiled&&n===0&&Math.round(b.m.HEAPF64[b.m._oc_out()/8]*50)===target){
    b.m._oc_boom_air(55);spoiled=true
   }
 };
 const again=finish(kernel.restore31(b,t,target,{from:target,anchor:(_,q)=>got.push(q)}));
 assert(spoiled);assert.equal(again.cachedTick,undefined);assert.deepEqual(got,[target]);
 assert.deepEqual(closeLook(b),compare);
 b.m._oc_step=raw;
 // IndexedDB / exported data never includes cached native bytes.
 const disk=structuredClone(t);
 assert.deepEqual(Object.keys(disk).sort(),['base','data','engine','first','last','proof','seed','sum','v']);
 const fresh=finish(kernel.restore31(b,disk,target,{from:target}));
 assert.equal(fresh.cachedTick,undefined);
 assert.deepEqual(closeLook(b),compare);
});
test('a new factory stamp cannot enable the old layout even when the engine interface still matches',async()=>{
 const ids=fingerprints.map(x=>x.slice(0,-1)+'z'),kernel=await bundle(ids);
 const a=await rig(),b=await rig(),r=kernel.capture31(a);a.reset();assert(r.mark(0));
 for(let i=1;i<=5;i++){a.step(1);assert(r.mark(i))}
 const t=r.snapshot();assert.equal(t.engine,ids[0]);
 assert.equal(restore31(await rig(),t,2).error,'engine');
 for(let j=0;j<2;j++){
  const s=finish(kernel.restore31(b,t,5));assert.equal(s.cachedTick,undefined);assert.deepEqual(proof(a),proof(b));
 }
});

test('changing site retains the original world choice even while no Ring is in flight',async()=>{
 const a=await rig(),b=await rig(),r=capture31(a);
 for(const [alt,speed]of [[0,0],[2500,190]]){
  a.reset();a.m._oc_world(1);
  assert.equal(a.m._oc_begin(32.91,-97.01,180,alt,speed,20000),1);
  a.read();assert(r.mark(0));a.step(1);assert(r.mark(1));
  const t=r.snapshot();assert.equal(controls31(t,0).brake,speed===0?1:0);
  seek(b,t,1);assert.deepEqual(proof(b),proof(a))
 }
});

test('paid lunar return retains flight history through the entry clock discontinuity',async()=>{
 const a=await rig(),b=await rig(),r=capture31(a);
 for(const c of [a,b]){
  c.addBlock('sky','_oc_sky_out','_oc_sky_out_len',SKY);
  c.addBlock('ret','_oc_return_out','_oc_return_out_len',RET_OUT);
 }
 a.reset();start(a,8,1,1);
 const d=mountSurface17(a);mountSurface17(b);
 const m=new Expedition19({core:a,s:a.s,input:{hands:{gear:true,brake:1},held:new Set(),commands:[]}});
 const launch=a.s.t;
 assert(m.select({route:'free'}));assert(!m.launch());
 assert(r.mark(clock(a)));assert(d.setTarget(14000));assert(d.start(a));
 while(d.open){a.step(1);assert(r.mark(clock(a)))}
 assert(m.launch());
 while(m.departing&&a.s.t-launch<550){a.step(1);assert(r.mark(clock(a)));m.afterNative()}
 assert(m.owns);assert(m.next());
 const outcome=m.advance(700000);assert(outcome.done&&outcome.success&&outcome.handoff);
 assert(m.transfer());assert(r.mark(clock(a)));
 const first=clock(a),expected=[];
 for(let i=0;i<27;i++){
  expected.push([...proof(a),a.ret.phase,a.sky.jd,nativeReceipt19(a)]);
  a.step(1);assert(r.mark(clock(a)))
 }
 const t=structuredClone(r.snapshot(first,clock(a)-1));assert(t.base>0);
 assert(restore31(b,t,first-1).error,'the unrecorded gap never becomes a pilot choice');
 const s=seek(b,t,first+1);assert.deepEqual([...proof(b),b.ret.phase,b.sky.jd,nativeReceipt19(b)],expected[1]);
 for(let i=2;i<27;i++){
  assert(s.extend(first+i));s.pump(1);assert(s.ok);
  assert.deepEqual([...proof(b),b.ret.phase,b.sky.jd,nativeReceipt19(b)],expected[i]);
 }
});
