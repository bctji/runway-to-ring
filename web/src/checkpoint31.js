// Second Chances · Web 31. Capture accepted flight exports, independently of
// recorder framerate. Seek by re-flying the recorded engine, never installing
// a telemetry row or an archived heap. The comparison core belongs to caller.
import {OUT} from './core.js';
import {calls,key,CommandStream31,event,tick,check,equal,hand,sum,inspect,controls31,maxSteps} from './checkpoint31-stream.js';
export {controls31};

// Exact bundled builds. Tests verify these against the public factories.
// Changing an engine requires a new identity and compatibility decision.
const builds=['wasm:e4bb14ce902e2305e5f6e4bed24fa019a39db2746028a7280c3029b7cc12fbc6',
 'plain:de31cd829ac6aac6518233776249f56d13ef1659b157f1d05f9fb9753dd51674'];
const owners=new WeakMap(),leverIndex=OUT.indexOf('throttle'),gearIndex=OUT.indexOf('gear'),onGround=OUT.indexOf('onGround');
const bundled=typeof __CHECKPOINT_FACTORY31__!=='undefined'?__CHECKPOINT_FACTORY31__:null;
const identify=m=>(bundled||builds)[Function.prototype.toString.call(m._oc_step).includes('[native code]')?0:1];
export const engine31=c=>owners.get(c.m)?.engine||identify(c.m);
const time=m=>Math.round(m.HEAPF64[m._oc_out()/8]*50);
const world=m=>m.HEAPF64[m._oc_ring_air_out()/8];
const absence=m=>m.HEAPF64[m._oc_lunar19_out()/8]===1;
const zero=[0,0,0,0,0,0,0,0,0];
function initialHands(m,scene){
 const p=m._oc_out()/8,d=m.HEAPF64;
 // scene.cpp handsAt. Pilot pickup follows the lever, not current thrust.
 const lever=[6,7,8].includes(scene) ? .5 : scene===16?1:scene===9?0:d[p+leverIndex];
 return [0,0,0,lever,0,0,0,scene===9?0:d[p+gearIndex],+(scene===0||scene===8||scene===-1||scene===-2&&d[p+onGround])];
}
const flightOps=['reset','scene','begin',...calls];
function hub(m){
 let h=owners.get(m);
 if(h)return h;
 h={m,engine:identify(m),site:null,open:world(m),writing:null,version:0};
 for(const name of flightOps){
  const id='_oc_'+name,fn=m[id];
  if(typeof fn!=='function')continue;
  const op=key(name);
  // Calls from C++ predictors stay inside C++. Only actually issued JS
  // commands appear on this boundary. Observers can never stop a flight.
  m[id]=(...args)=>{
   const result=fn(...args);
   const rec=h.writing;
   try{
    for(let i=0;i<args.length;i++)if(typeof args[i]==='boolean')args[i]=Number(args[i]);
    if(name==='world')h.open=result;
    if(name==='reset'||name==='scene'&&result===1)h.open=world(m);
    if(name==='reset' || name==='begin'){
     if((name==='begin'?result===1:args.every(Number.isFinite)&&!absence(m))){
      h.site=[...args.slice(0,3),m._oc_sky_epoch()];
      if(rec)rec.start(name==='begin'?-2:-1,args);
     }
    }else if(rec){
     if(name==='scene'){if(result===1)rec.start(args[0],[])}
     else if(rec.seed)rec.command(name,op,args);
    }
   }catch(e){if(rec)rec.drop(e?.message==='full'?'full':'invalid')}
   return result;
  };
 }
 owners.set(m,h);return h;
}
class Capture31{
 constructor(h){
  this.h=h;this.issue='start';this.seed=null;this.first=this.last=-1;
  h.writing=this;h.version++;
 }
 get active(){return this.h.writing===this}
 get size(){return this.seed?this.log.length+8*(this.last-this.first+1):0}
 drop(reason){
  this.seed=this.log=this.hashes=this.index=this.axes=null;
  this.issue=reason;this.first=this.last=-1;
 }
 stop(){
  if(this.active){this.h.writing=null;this.h.version++}
  this.drop('off')
 }
 start(scene,args){
  const {m,site}=this.h;
  if(!site)return this.drop('start');
  this.issue=null;
  this.first=this.last=-1;
  this.pos=this.settled=0;
  this.now=time(m);
  this.log=new CommandStream31();
  this.hashes=new Uint32Array(1024);this.index=new Uint32Array(512);
  this.axes=initialHands(m,scene);
  this.seed=[...site,this.h.open,scene,this.now,m._oc_sky_epoch(),...(scene===-2?args.slice(3,6):[0,0,0]),...this.axes];
 }
 command(name,op,args){
  const m=this.h.m;
  if(name==='step'||name==='bank_step'){
   const count=name==='step'?args[0]:1;
   const end=time(m);
   if(count>0&&end===this.now)return; // an absent vehicle cannot advance
   check(tick(count)&&end===this.now+count);
   check(this.pos+count<=maxSteps,'full');
   if(name==='bank_step'||count>1)this.log.add(2*this.pos+1,op,args);
   else if(!count)this.log.add(2*this.pos+(this.now===this.last?1:0),op,args);
   this.pos+=count;this.now=end;
   return;
  }
  if(name==='controls'){
   if(args.some(x=>Number.isNaN(+x)))return; // rejected by oc_controls
   if(equal(this.axes,args))return;
   this.axes=args;
  }else if(name==='job'){
   const count=args[0];check(tick(count)&&count<=12);
   const at=m._oc_job_rows()/8;
   args=[count,...m.HEAPF64.subarray(at,at+count*9)];
  }
  this.log.add(2*this.pos+(this.last===this.now?1:0),op,args);
  if(name==='lunar19_return'&&time(m)!==this.now){
   // A paid transfer advances the epoch without stepping the atmosphere.
   // Preserve its earlier flight and receipt, never create intervening ticks.
   if(this.now===this.last)this.log.settle(this.settled,2*this.pos);
   this.now=time(m);this.first=this.last=-1;
   this.axes=zero.slice();
   this.log.add(2*this.pos,key('controls'),this.axes);
  }
 }
 mark(at){
  if(!this.seed||!this.active)return false;
  try{
   const m=this.h.m;
   check(tick(at)&&at===this.now);
   const same=at===this.last;
   if(same&&this.log.length!==this.settled)this.log.settle(this.settled,2*this.pos);
   if(this.first===-1||(!same&&at!==this.last+1)){
    this.first=at;this.base=this.pos;
   }
   const n=at-this.first;
   if(n>=this.index.length){
    const size=Math.max(n+1,this.index.length*2);
    const hashes=new Uint32Array(size*2);hashes.set(this.hashes);this.hashes=hashes;
    const index=new Uint32Array(size);index.set(this.index);this.index=index;
   }
   this.hashes[n*2]=m._oc_hash();
   this.hashes[n*2+1]=m._oc_boom_hash();
   this.index[n]=this.settled=this.log.length;
   this.last=at;return true;
  }catch(e){this.drop('invalid');return false}
 }
 snapshot(first=this.first,last=this.last){
  if(!this.seed||!this.active||!tick(first)||!tick(last)||first<this.first||last>this.last||first>last)return null;
  const a=first-this.first,b=last-this.first;
  const track={v:31,engine:this.h.engine,first,last,base:this.base+a,seed:this.seed.slice(),
   data:this.log.array.slice(0,this.index[b]),proof:this.hashes.slice(2*a,2*b+2)};
  track.sum=sum(track);
  return track;
 }
}
export function capture31(c){
 const h=hub(c.m);return h.writing||new Capture31(h)
}

const copy=t=>({...t,seed:t.seed.slice(),data:t.data.slice(),proof:t.proof.slice()});
const replayError=e=>['engine','checksum','busy','bounds','checkpoint'].includes(e?.message)?e.message:'invalid';
function start(m,seed){
 const [a,b,c,epoch,open,scene,at,secondEpoch,alt,speed,fuel]=seed;
 if(absence(m))m._oc_lunar19_forfeit();
 check(m._oc_sky_set_epoch(epoch)===1);
 m._oc_reset(a,b,c);
 check(m._oc_world(open)===open,'checkpoint');
 check(m._oc_sky_set_epoch(secondEpoch)===1);
 if(scene===-2)check(m._oc_begin(a,b,c,alt,speed,fuel)===1,'checkpoint');
 else if(scene>=0)check(m._oc_scene(scene)===1,'checkpoint');
 check(time(m)===at,'checkpoint');
 check(equal(initialHands(m,scene),seed.slice(11)),'checkpoint');
}
class Restore31{
 constructor(c,row,target,hooks){
  this.core=c;this.tick=-1;this.hooks=hooks;
  this.done=false;this.error=null;this.ok=false;
  try{
   check(row&&row.engine===engine31(c),'engine');
   check(tick(target)&&target>=row.first&&target<=row.last,'bounds');
   const from=hooks.from??hooks.startBy??row.first;
   check(tick(from)&&from>=row.first&&from<=target,'bounds');
   // Read a private copy. A deleted or changed save cannot mutate an
   // already running asynchronous seek between browser frames.
   inspect(row);
   const t=this.row=copy(row);
   this.view=new DataView(t.data.buffer,t.data.byteOffset,t.data.byteLength);
   const h=this.h=hub(c.m);
   if(h.writing)h.writing.stop();
   this.version=++h.version;this.from=from;
   prepareCache(this,row);
   this.show=from-t.first+t.base;
   this.goal=target-t.first+t.base;
   this.offset=0;this.pos=0;
   this.axes=t.seed.slice(11);
   this.started=false;
  }catch(e){this.fail(e)}
 }
 fail(e){
  this.ok=false;this.done=true;this.error=replayError(e)
 }
 current(){
  check(this.h.version===this.version&&this.core.m===this.h.m,'busy')
 }
 events(limit){
  const m=this.core.m,d=this.view;
  let bank=false,count=1;
  while(this.offset<d.byteLength&&d.getUint32(this.offset,true)<=limit){
   const e=event(d,this.offset),name=calls[e.op];
   this.offset=e.end;
   if(name==='bank_step'){bank=true;continue}
   if(name==='step'&&e.x[0]>0){count=e.x[0];continue}
   if(name==='controls')this.axes=e.x;
   if(name==='job'){
    // Data goes only into the engine's fixed job table, never to an
    // archive-specified address. Row count and width were checked first.
    m.HEAPF64.set(e.x.slice(1),m._oc_job_rows()/8);
    m._oc_job(e.x[0]);
   }else m['_oc_'+name](...e.x);
  }
  return {count,bank};
 }
 arrive(bank){
  this.events(2*this.pos);
  const a=this.core,m=a.m,t=this.row;
  this.tick=time(m);
  if(this.pos<t.base)return;
  const ix=this.pos-t.base;
  check(this.tick===t.first+ix&&t.proof[2*ix]===(m._oc_hash()>>>0)&&
    t.proof[2*ix+1]===(m._oc_boom_hash()>>>0),'checkpoint');
  if(ix%1500===0)remember(this,bank);
  if(this.pos<this.show)return;
  a.read();
  this.hands=hand(this.axes);this.hands.bank=bank;
  if(this.pos===this.show)this.hooks.anchor?.(a,this.tick);
  else this.hooks.step?.(a,this.tick,bank);
 }
 pump(n=300){
  if(this.done)return this;
  try{
   this.current();check(tick(n)&&n>0,'bounds');
   const m=this.core.m;
   if(!this.started){
    this.started=true;
    start(m,this.row.seed);
    this.h.site=this.row.seed.slice(0,4);
    const saved=recall(this);
    if(saved){
     this.cachedTick=saved.tick;this.offset=saved.offset;this.pos=saved.pos;
     this.axes=saved.axes.slice();
    }
    this.arrive(saved?.bank||false);
   }
   while(this.pos<this.goal&&n>0){
    const {bank,count}=this.events(2*this.pos+1);
    if(bank)m._oc_bank_step();else m._oc_step(count);
    this.pos+=count;n-=count;
    this.arrive(bank);
   }
   check(this.pos<=this.goal,'bounds');
   if(this.pos===this.goal){this.done=this.ok=true}
  }catch(e){this.fail(e)}
  return this
 }
 extend(target){
  if(!this.ok||!tick(target)||target<this.tick||target>this.row.last||this.version!==this.h.version)return false;
  this.goal=target-this.row.first+this.row.base;
  if(target!==this.tick)this.done=this.ok=false;
  return true;
 }
 fork(){
  if(!this.ok)return null;
  try{
   this.current();
   const m=this.core.m,t=this.row,i=2*(this.tick-t.first);
   check((m._oc_hash()>>>0)===t.proof[i]&&(m._oc_boom_hash()>>>0)===t.proof[i+1],'checkpoint');
   const rec=new Capture31(this.h);
   rec.seed=t.seed.slice();
   rec.log=new CommandStream31(t.data.subarray(0,this.offset));
   rec.pos=this.pos;rec.axes=this.axes.slice();rec.now=this.tick;
   rec.index=new Uint32Array(512);rec.hashes=new Uint32Array(1024);
   check(rec.mark(this.tick),'checkpoint');
   return rec;
  }catch(e){this.fail(e);return null}
 }
}
export function restore31(core,track,target,hooks={}){
 return new Restore31(core,track,target,hooks)
}

// Fast repeated seeks in one scratch simulation, e.g. successive Guard trials.
// This memo is private, lives only as long as its engine and source, and is
// never serialized. No archive provides any address or any memory image.
// A cold seek always flies the whole prefix using public engine commands.
//
// Both reviewed link maps place orbit_core.cpp's value-owned State, Site,
// Ring, sunEci, Controls, Aim and Drift between the end of nerve calls and
// oc_out. There are no heap objects or pointers in that aggregate. The
// separate last-step observation belongs to the same segment in time. The
// real engine rebuilds all derived readout blocks with oc_step(0).
const memos=new WeakMap(),use=new WeakMap();
function layout(m){
 if(m._oc_nerve_calls_out()+8*m._oc_nerve_calls_out_len()!==977696||
    m._oc_out()!==1009632||m._oc_flight_sample()!==343424)return null;
 const bytes=m.HEAPF64.buffer;
 return [new Uint8Array(bytes,977696,31936),new Uint8Array(bytes,343424,240)]
}
function prepareCache(s,t){
 if(!bundled||!builds.includes(s.h.engine)||s.hooks.cache===false)return;
 try{
  const m=s.core.m;
  if(!layout(m))return;
  let entry=memos.get(m)?.get(t);
  if(!entry||entry.sum!==s.row.sum){
   entry={sum:s.row.sum,saved:new Map()};
   // At most one active recording per module. The recording is a weak key.
   memos.set(m,new WeakMap([[t,entry]]));
  }
  use.set(s,entry.saved)
 }catch{} // Future factory with a different export set. Replay normally.
}
const derived=['','sky_','gear_','guard_','deck_','fd_','ring_air_','boom_','boom_ears_',
 'autoland_','return_','tv_','wind_','sea_','rdv_','dock_','hover_','lunar19_','touchdown17_'];
function observations(m){
 let h=2166136261;
 for(const name of derived){
  const k='_oc_'+name+'out',getter=m[k],length=m[k+'_len'];
  if(!getter||!length)continue;
  const a=new Uint32Array(m.HEAPF64.buffer,getter(),2*length());
  for(let j=0;j<a.length;j++)h=Math.imul(h^a[j],16777619)
 }
 return h>>>0
}
function remember(s,bank){
 const table=use.get(s);
 if(!table||table.has(s.pos))return;
 try{
  const m=s.core.m,b=layout(m);
  if(!b||absence(m))return;
  const next={pos:s.pos,tick:s.tick,bank,axes:s.axes.slice(),offset:s.offset,epoch:m._oc_sky_epoch(),
   body:b[0].slice(),sample:b[1].slice(),systems:m._oc_systems_hash(),blocks:observations(m)};
  table.set(s.pos,next);
  if(table.size>192)table.delete(table.keys().next().value)
 }catch{use.delete(s)}
}
function recall(s){
 const table=use.get(s);
 if(!table?.size)return;
 let best;
 for(const point of table.values())if(point.pos<=s.show&&(!best||best.pos<point.pos))best=point;
 if(!best)return;
 const m=s.core.m,i=2*(best.pos-s.row.base);
 try{
  const b=layout(m);
  if(!b)return;
  b[0].set(best.body);
  m._oc_sky_set_epoch(best.epoch);
  m._oc_step(0);
  b[1].set(best.sample);
  if(time(m)===best.tick&&m._oc_sky_epoch()===best.epoch&&
    (m._oc_hash()>>>0)===s.row.proof[i]&&(m._oc_boom_hash()>>>0)===s.row.proof[i+1]&&
    m._oc_systems_hash()===best.systems&&observations(m)===best.blocks)return best
 }catch{}
 // Never use an unverified accelerator. Recreate the real starting
 // conditions and take the ordinary cold path before notifying observers.
 table.clear();use.delete(s);start(m,s.row.seed)
}
