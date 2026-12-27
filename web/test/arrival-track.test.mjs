// CPU-only checks against the released dynamics and deterministic sample
// fixtures. No DOM, browser archive, network or simulation state injection.
import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {arrivalChannels,decodeArrival} from '../src/arrival-track.js';
import {expand08,jsonLines08,fields08} from '../src/flight-tape08.js';
import {FlightStore08} from '../src/flight-store08.js';
import {recordedFilm08} from '../src/recorded-view08.js';
import {vessel,start,built} from './city-guard-flight.mjs';
import {SCENE,handsFor} from '../src/scenes-cards.js';
import {SAS,DT,RING} from '../src/core.js';
import {bodyAxes,sub,length,dot,cross,scale} from '../src/frames.js';
import {ringFrame,siteDirToRing} from '../src/walk-math.js';
import {CRAFT_OUT} from '../src/craft-motion.js';
import {BOOM_OUT} from '../src/boom-hud.js';

const generated=fileURLToPath(new URL('../../web/generated/orbit_core.js',import.meta.url));
const modulePath=existsSync(built)?built:generated;
const offline=()=>Promise.reject(Error('No browser archive'));
const near=(a,b,tol=.0005)=>assert(length(sub(a,b))<tol,JSON.stringify({a,b,tol}));
const state=(core,hands={},mode='300',recordVisuals=true)=>{
 const ctx={core,input:{hands},recordVisuals};
 const box=ctx.blackbox=new FlightStore08(ctx,{mode,storage:offline});
 return {box,ctx};
};
const at=s=>siteDirToRing(ringFrame(s),[s.siteE-s.ringE,s.siteN-s.ringN,s.siteU-s.ringU]);
const row=c=>({s:{...c.s},d:{...c.deck},air:{...c.ringAir}});
function match(sample,{s,d,air}){
 const frame=ringFrame(s),axes=bodyAxes([s.qw,s.qx,s.qy,s.qz]);
 near(sample.at,at(s));
 near(sample.fwd,siteDirToRing(frame,axes.fwd),2e-7);
 near(sample.up,scale(siteDirToRing(frame,axes.down),-1),2e-7);
 near(sample.right,siteDirToRing(frame,axes.right),2e-7);
 near(cross(sample.fwd,sample.up),sample.right,1e-8);
 assert(Math.abs(sample.nozzle-d.nozzle)<.0001);
 assert(Math.abs(sample.throttle-s.throttle)<1e-6);
 assert.equal(sample.onDeck,!!d.onDeck);
 assert.equal(sample.inAir,!!air.inside);
 if(air.inside){
   assert(Math.abs(sample.density-air.sigma)<1e-6);
   assert(Math.abs(sample.speed-air.airspeed)<.0001);
   assert(Math.abs(sample.pressure-air.pressure)<.01);
   assert(Math.abs(sample.qbar-air.qbar)<.05);
 }
}

test('real Pad 2 contact and shutdown survive idle, archive reads and rendering-free replay',async t=>{
 const c=await vessel(modulePath);
 start(c,SCENE.approach);
 const h=handsFor(c.s,c.deck,SAS);
 c.controls(h);c.step(3400);const expected=c.hash();
 start(c,SCENE.approach);
 // Deliberately leave the renderer and the boom reader unsubscribed.
 assert(!c.craft&&!c.boom);
 const {ctx,box}=state(c,h);
 await box.ready;
 const first=row(c);
 c.controls(h);c.step(1);const second=row(c);
 c.step(3399);
 assert.equal(c.hash(),expected,'recording did not change the 50 Hz flight');
 assert(c.deck.onDeck&&c.deck.tdPad===1&&c.deck.tdVerdict===1);
 const pinned=box.arrival;
 assert(pinned&&pinned.duration>60&&pinned.duration<68);
 assert(pinned.touch>60&&pinned.touch<pinned.duration);
 const touch=pinned.read(pinned.touch);
 assert(touch.onDeck&&!pinned.read(pinned.touch-DT).onDeck);
 assert.equal(pinned.hz,50);assert(!pinned.legacy);
 assert(pinned.read(pinned.duration).throttle===0);
 assert(pinned.read(pinned.duration).onDeck);
 assert(pinned.read(1).controlsKnown&&pinned.read(1).sound>300);
 match(pinned.read(0),first);match(pinned.read(DT),second);
 near(scale(sub(pinned.read(DT).at,pinned.read(0).at),1/DT),pinned.read(.01).velocity,.05);
 assert.deepEqual(pinned.read(-1),pinned.read(0));
 assert.deepEqual(pinned.read(9999),pinned.read(pinned.duration));
 const afterContact=c.hash(),count=box.tape.count;
 await box.requests;
 const original=await box.get(pinned.id);
 assert.equal(box.list()[0].bytes,original.samples.byteLength+original.motion.data.byteLength+original.movie.data.byteLength);
 assert.deepEqual((await box.arrivals()).map(t=>t.id),[pinned.id]);
 assert.equal(box.pinArrival(),pinned);
 assert.equal(c.hash(),afterContact);assert.equal(box.tape.count,count);
 const legacyClip={...original};delete legacyClip.motion;
 const legacy=decodeArrival(legacyClip);
 assert(legacy?.legacy&&legacy.duration<=30&&legacy.duration>=29.97);
 assert(Math.abs(legacy.touch+pinned.duration-legacy.duration-pinned.touch)<1e-6);
 assert(legacy.read(legacy.touch).onDeck&&!legacy.read(legacy.touch-DT).onDeck);
 near(legacy.read(legacy.duration).at,pinned.read(pinned.duration).at);
 assert(recordedFilm08(original,c),'old film still decodes');
 const expanded=expand08(original),header=JSON.parse(jsonLines08(expanded).split('\n',1)[0]);
 for(const o of [expanded,header]){
   assert(!('motion' in o)&&!('movie' in o));
   assert.equal(decodeArrival(o),null);
 }
 assert.deepEqual(expanded.fields,fields08);
 assert.equal(expanded.fields.length,110);
 const anchor=pinned.read(1);
 original.motion.data.fill(0);
 const returned=pinned.read(1);returned.fwd[0]=100;
 assert.deepEqual(pinned.read(1),anchor,'archive mutation and viewer scratch cannot alter the pin');
 c.step(100);assert.strictEqual(box.arrival,pinned);
 ctx.walk={v:{on:true}};assert(!box.tape.recording());
 assert.strictEqual(box.pinArrival(),pinned);
 await box.forget(pinned.id);assert.equal(box.arrival,null);
 assert.equal(box.pinArrival(),null,'a deleted pin is not revived');
 assert.deepEqual(await box.arrivals(),[]);
 t.diagnostic('Parked '+pinned.duration.toFixed(2)+' s, touchdown '+pinned.touch.toFixed(2)+' s, hash '+expected);
});

test('a recorded hand loop preserves the inverted body and its actual control response',async()=>{
 const c=await vessel(modulePath);
 c.addBlock('craft','_oc_craft_out','_oc_craft_out_len',CRAFT_OUT);
 c.addBlock('boom','_oc_boom_out','_oc_boom_out_len',BOOM_OUT);
 start(c,SCENE.loop);
 const h={...handsFor(c.s,c.deck,SAS),pitch:1};
 const {box}=state(c,h);
 c.controls(h);c.step(250);const inverted=row(c),craft={...c.craft};
 c.step(400);h.pitch=0;c.controls(h);c.step(100);
 assert.equal(c.s.crashed,0);
 const before=c.hash();assert.equal(box.bookmark(),'Bookmark captured');
 await box.requests;
 const tracks=await box.arrivals();
 assert.equal(tracks.length,1);
 const track=tracks[0];
 assert.equal(track.touch,null);
 const p=track.read(5);
 match(p,inverted);
 assert(Math.abs(p.turnY-craft.turnY)<1e-6);
 assert(Math.abs(p.pushX-craft.pushX)<1e-6);
 assert(dot(p.up,[-p.at[0]/5000,0,-p.at[2]/5000])<-.5,'the motion keeps the inversion');
 assert.equal(c.hash(),before);
});

test('old movie fallback reads only its real 25 Hz span, including a final short tick',async()=>{
 const c=await vessel(modulePath);
 start(c,SCENE.floor);
 const h=handsFor(c.s,c.deck,SAS),{box}=state(c,h);
 c.controls(h);c.step(17);
 const {motion,...old}=box.tape.snapshot('Bookmark');
 const track=decodeArrival(old);
 assert(track.legacy&&track.hz===25);
 assert.equal(track.duration,17*DT);
 near(track.read(track.duration).at,at(c.s));
 assert.equal(track.read(0).controlsKnown,false);
 assert.equal(decodeArrival({...old,motion:{...motion,version:9}}),null,'no fallback on unknown newer data');
 for(const changes of [{world:false},{width:old.movie.width+1},{parts:old.movie.parts.slice(1)},{data:old.movie.data.subarray(0,-old.movie.width)}])
   assert.equal(decodeArrival({...old,movie:{...old.movie,...changes}}),null);
 const data=old.movie.data.slice();data[old.movie.width*2]+=.02;
 assert.equal(decodeArrival({...old,movie:{...old.movie,data}}),null,'do not bridge a legacy cut');
 box.memory.set(old.id,old);
 const found=await box.arrivals();
 assert.equal(found.length,1);assert.equal(found[0].id,old.id);assert(found[0].legacy);
});

test('the exported readouts cover renderer-less recording without adding subscriptions',async()=>{
 const c=await vessel(modulePath);
 start(c,SCENE.floor);
 // No renderer, no registered deck, craft, boom or air subscribers.
 const h=handsFor(c.s,c.deck,SAS);
 c.blocks.length=0;delete c.ringAir;delete c.deck;
 const {box}=state(c,h,'30',false);
 c.controls(h);c.step(16);
 const hash=c.hash();
 const track=decodeArrival(box.tape.snapshot('Bookmark'));
 assert(track&&!track.legacy);
 const p=track.read(track.duration);
 near(p.at,at(c.s));
 assert(p.inAir&&p.controlsKnown&&p.sound>0&&p.density>0&&p.pressure>0);
 assert.equal(c.blocks.length,0);assert.equal(c.hash(),hash);
});

// A known constant-speed circular path crossing the angle seam, used only
// for precision, wraparound, mode changes and malformed-input checks.
function fixture(){
 const s={auto:0,phase:6,gear:1,crashed:0,prop:3000,throttle:.4,alpha:2.5,
   ringRefE:1,ringRefN:0,ringRefU:0,ringAxE:0,ringAxN:1,ringAxU:0,
   ringE:5200000,ringN:1600000,ringU:-4500000,ringRange:4970,qw:1,qx:0,qy:0,qz:0};
 const core={s,m:{HEAPF64:[]},craft:{turnY:.8,pushZ:-.9,steer:1,brake:0},
   boom:{sound:333,mach:.1},guard:{on:1,saves:0},deck:{vertical:0,along:33.3,across:0,
   onDeck:0,nozzle:0,tdPad:1,tdOff:0,tdSink:.2,tdVerdict:0},ringAir:{open:1,inside:1,airspeed:33.3,sigma:.6,qbar:1000,pressure:60000}};
 const {box,ctx}=state(core,{},'300',false);
 const draw=i=>{
   const theta=Math.PI+(i-1.5)*33.3*DT/4970;
   s.siteE=s.ringE+4970*Math.sin(theta);s.siteN=s.ringN;s.siteU=s.ringU+4970*Math.cos(theta);
   s.t=(60000+i)*DT;
   const a=(179+2*i)/360*Math.PI;
   s.qw=Math.cos(a);s.qx=Math.sin(a);
   if(box.tape.count)box.tape.after(core);else box.tape.before(core);
 };
 return {s,core,box,ctx,draw};
}

test('five-minute and short retention, wrap, restart, off and egress pin',async()=>{
 const {core,s,box,ctx,draw}=fixture();
 for(let i=0;i<=15050;i++)draw(i);
 const long=box.tape.snapshot(),track=decodeArrival(long);
 assert.equal(track.duration,300);
 assert.equal(long.motion.data.byteLength,15001*30*4);
 assert.equal(long.motion.first,60050);
 assert.equal(track.last,long.last);
 match(track.read(300),row(core));
 box.configure('30',false);
 const brief=box.tape.snapshot();
 assert.equal(brief.motion.data.byteLength,1501*30*4);
 assert.equal(decodeArrival(brief).duration,30);
 near(decodeArrival(brief).read(0).at,track.read(270).at);
 box.configure('300',false);
 draw(15051);
 assert.equal(decodeArrival(box.tape.snapshot()).duration,30+DT);
 assert.equal(box.pinArrival(),null,'no egress history without contact');
 // Contact while still rolling prevents an automatic park snapshot.
 core.deck.onDeck=1;core.deck.tdVerdict=1;s.throttle=0;draw(15052);
 assert(!box.tape.parked);
 ctx.walk={v:{on:true}};
 const pinned=box.pinArrival();
 assert(pinned&&pinned.touch!==null&&pinned.cause==='Touchdown');
 assert(!box.list().length,'egress fallback adds no archive record');
 box.tape.restart();assert.equal(box.arrival,null);
 draw(15053);draw(15054);
 assert.equal(decodeArrival(box.tape.snapshot()),null,'parked scene alone');
 box.configure('off',false);
 assert.equal(core.recorder,null);assert.equal(box.tape.recording(),false);
 assert.equal(box.tape.bookmark(),'Recorder off');assert.equal(box.pinArrival(),null);
 assert.equal(await box.arrivals().then(a=>a.length),0);
});

test('the pose stays continuous through the wheel seam and quaternion sign change',()=>{
 const {box,draw}=fixture();
 for(let i=0;i<4;i++)draw(i);
 const clip=box.tape.snapshot();
 const {width:w,data}=clip.motion;
 for(let i=3;i<=6;i++)data[w+i]*=-1;  // same orientation, other quaternion hemisphere
 const track=decodeArrival(clip);
 assert(track);
 const half=track.read(.03);
 assert(Math.abs(half.at[0])<.0001 && half.at[2]<-4969.99);
 assert(dot(track.read(.01).up,[0,0,1])>.999999);
 assert.equal(track.read(.01).steer,1);
 const fresh=track.read(.03);
 assert.deepEqual(fresh,half);
 assert.equal(track.read(NaN),null);
});

test('bad world, time, frame, jump or attitude cannot become a track',()=>{
 const {box,core,s,draw}=fixture();
 for(let i=0;i<12;i++)draw(i);
 const b=box.tape.snapshot();
 assert(decodeArrival(b));
 for(const corrupt of [
   {world:'roofed'},{craft:'other'},{basis:'axis-ref'},{version:2},{hz:25},{width:12},
   {first:b.first+1},{last:b.last-1},{data:b.motion.data.subarray(0,30)}
 ])assert.equal(decodeArrival({...b,motion:{...b.motion,...corrupt}}),null);
 for(const [index,value] of [[0,NaN],[3,0],[31,800],[44,Infinity],[12,-1]]){
   const data=b.motion.data.slice();data[index]=value;
   assert.equal(decodeArrival({...b,motion:{...b.motion,data}}),null);
 }
 core.ringAir.open=0;draw(12);
 assert.equal(decodeArrival(box.tape.snapshot()),null);
 core.ringAir.open=1;draw(13);draw(14);
 assert.equal(decodeArrival(box.tape.snapshot()).duration,.02);
 draw(40);assert.equal(decodeArrival(box.tape.snapshot()),null,'clock jump');
 s.ringRefN=1;draw(41);assert.equal(decodeArrival(box.tape.snapshot()),null);
 s.ringRefN=0;s.ringRange=150000;draw(42);
 assert.equal(box.tape.snapshot().motion,null);
 assert.equal(arrivalChannels(core),core);
});

test('waiting twenty minutes on the stand does not consume the saved arrival',async()=>{
 const {box,core,s,draw}=fixture();
 box.configure('30',false);
 for(let i=0;i<=1509;i++)draw(i);
 const atContact=1510;
 core.deck.onDeck=1;core.deck.tdVerdict=1;core.deck.along=0;s.throttle=0;
 draw(atContact);
 await box.requests;
 const saved=box.arrival;
 assert(saved&&saved.duration===30&&saved.touch===30);
 const approach=saved.read(1);
 for(let j=1;j<=20*60*50;j++){
   s.t=(60000+atContact+j)*DT;
   box.tape.after(core);
 }
 assert.equal(decodeArrival(box.tape.snapshot()),null,'current window now contains only the stationary stand');
 assert.equal(box.pinArrival(),saved);
 assert.deepEqual(saved.read(1),approach);
 const other={...box.memory.get(saved.id),id:'newer',cause:'Bookmark',created:'2999-01-01T00:00:00Z'};
 box.memory.set(other.id,other);
 assert.deepEqual((await box.arrivals()).map(t=>t.id),[saved.id,'newer']);
 box.configure('off',false);assert.equal(box.arrival,null);
 assert.equal(box.tape.count,0);
});

test('newest compatible saved passes, archive failures and explicit deletion',async()=>{
 const {box,draw}=fixture();
 for(let i=0;i<15;i++)draw(i);
 const base=box.tape.snapshot('Bookmark');
 const dated=(n,cause='Bookmark')=>({...base,id:'clip-'+n,cause,created:new Date(1000*n).toISOString()});
 for(let i=1;i<=3;i++){box.add(dated(i));await box.requests;}
 box.add(dated(4,'Impact'));await box.requests;
 assert.deepEqual((await box.arrivals()).map(t=>t.id),['clip-4','clip-3','clip-2']);
 box.memory.get('clip-4').motion={...base.motion,version:99};
 assert.deepEqual((await box.arrivals()).map(t=>t.id),['clip-3','clip-2']);
 await box.forget('clip-3');
 assert.deepEqual((await box.arrivals()).map(t=>t.id),['clip-2']);
});
