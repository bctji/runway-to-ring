import {Tape as Landing17} from '../src/replay.js';
import {Tape as Approach17} from '../src/autoland-replay.js';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {vessel,start} from './city-guard-flight.mjs';
import {mountSurface17} from '../src/surface17.js';
import {packSurface17,unpackSurface17,WashTrack17} from '../src/surface-tape17.js';
import {RecordedView08,recordedFilm08} from '../src/recorded-view08.js';
import {ArrivalHistory,decodeArrival} from '../src/arrival-track.js';
import {WashPlay17,canal17} from '../src/wash17.js';
import {smoke17,plume17,wheelContact17} from '../src/rubber17.js';
import {post16} from '../src/eva-world16.js';
import {riverAt} from '../src/ring-land.js';
import {FlightTape08} from '../src/flight-tape08.js';
import {Port17,portSlot17,pressPort17} from '../src/port17.js';
import {tile,tileAt} from '../src/xr-seat.js';
const mock={throttle:.5,brake:1};
const clip=(motion,first,last)=>({version:1,hz:50,id:'test',title:'Pad 2',created:'test',cause:'Parked',events:[],first,last,motion});
test('Jet and wheel data survive replay storage. Invalid supplements are ignored.',async()=>{
 const c=await vessel();start(c,6);const d=mountSurface17(c);c.step(3020);
 const f=packSurface17(c.ground17),q=unpackSurface17(f);
 assert.equal(q.zone,2);assert(q.jets.some(j=>j.on&&j.wash>0));assert.equal(q.wheels.length,3);
 assert(Math.abs(q.suction-c.ground17.suction)<.1);f[4]=Infinity;assert.equal(unpackSurface17(f),null);
 const w=new WashTrack17(3);w.take(2,c.ground17);w.take(0,null);
 const strip=w.slice(2,2);assert(WashTrack17.unpack(strip,0).length);assert.deepEqual(WashTrack17.unpack(strip,1),[]);
 assert.equal(WashTrack17.unpack(strip,2),null);
 const m=new RecordedView08(c),a=new ArrivalHistory(800),first=Math.round(c.s.t*50);
 for(let i=0;i<400;i++){m.take(c,mock,first+i);a.take(c,first+i);c.step(1);}
 const last=first+399,tape=clip(a.snapshot(first,last),first,last);
 tape.movie=m.snapshot(c,mock,first+400);tape.last++;
 const movie=recordedFilm08(tape,c);
 const pose=movie.read(.1,movie.scratch());assert(pose.ground17?.wash>0);
 tape.last--;const decoded=decodeArrival(tape);assert(decoded);
 assert(decoded.read(.3).wash17.length);
 const hash=c.hash(),stock=d.stock;
 const scene=new T.Scene(),replay=new WashPlay17(scene);
 const draw=(time,seek=false)=>replay.advance({time,track:decoded},decoded.read(time),[0,1,0],true,seek);
 draw(2.08,true);assert(replay.pool.mesh.visible);
 const n=replay.pool.next;draw(2.08);assert.equal(replay.pool.next,n);

 draw(3);draw(2.08,true);
 assert(replay.pool.mesh.visible);
 assert.equal(c.hash(),hash);assert.equal(d.stock,stock);
 replay.dispose();assert.equal(scene.children.length,0);
 delete tape.motion.wash;assert(!decodeArrival(tape).read(2).wash17);
});
test('Landing effects distinguish moving tires, empty jets, and canal water',()=>{
 assert.equal(smoke17(700000,0),0);assert.equal(smoke17(0,70),0);
 assert(smoke17(80000,66)>.5);
 const j={on:true,wash:220,gap:1};
 assert(plume17(j,1)>plume17(j,0));
 assert(plume17(j,0,true)>plume17(j,0,false));
 assert.equal(plume17({...j,on:false},1),0);
 assert.equal(canal17(post16(2618,0,0)),0);
 assert(canal17(post16(980,riverAt(980).c,0))>0);
});
test('An XR service selection buys no time, moves no mass and clears on a new start',async()=>{
 const core=await vessel();start(core,8);
 const d=mountSurface17(core),p=Object.assign(Object.create(Port17.prototype),{d,ctx:{core,input:{hands:mock},s:core.s,xr:{menu:true}}});
 const slots=p.keys().map((k,i)=>portSlot17(i));
 assert.equal(new Set(slots).size,slots.length);
 for(const i of slots){const b=tile(i);assert.equal(tileAt(b.x+b.w/2,b.y+b.h/2),i);}
 const before=core.s.prop,t=core.s.t;
 p.action('fill-24000');p.action('start');assert(d.open);
 for(let i=0;i<12;i++){p.keys();core.step(0);}
 assert.equal(t,core.s.t);assert.equal(core.s.prop,before);core.step(1);
 assert(Math.abs(core.s.prop-before-6.4)<1e-6);
 const stock=d.stock;core.reset();assert(!d.open);assert.equal(stock,d.stock);
});

test('Service receipts use the same 50 Hz boundaries as the mass change, even before first Fly',async()=>{
 const core=await vessel();start(core,8);const d=mountSurface17(core);
 const tape=core.recorder=new FlightTape08({core,input:{hands:mock}},()=>{},25);
 const tick=Math.round(core.s.t*50);
 assert.equal(tape.count,0);assert(d.start(core));
 core.step(835);
 assert.equal(tape.events.find(e=>e.type==='Service start').tick,tick);
 assert.equal(tape.events.find(e=>e.type==='Service end').tick,tick+832);
 assert(!d.open);assert.equal(d.pending.length,0);
 const st=tape.snapshot('Bookmark'),i=st.fields.indexOf('fuel');
 assert(st.samples[831*st.fields.length+i]<9000);
 assert.equal(st.samples[832*st.fields.length+i],9000);
});

test('Landing and autoland films read their own strike without changing the live totals',async()=>{
 const c=await vessel();start(c,6);mountSurface17(c);c.step(3050);
 const t=c.s.t,first=c.ground17.suction;
 assert(first>0);
 const a=new Landing17(c),b=new Approach17();
 a.keep(c);b.take(c);c.step(9);a.keep(c);b.take(c);
 c.step(230);const live=c.hash(),current=c.ground17.suction;
 assert.notEqual(first,current);
 const replay=a.cut(t,t+1);
 replay.at(t,c);assert(Math.abs(c.ground17.suction-first)<.1);
 c.read();assert.equal(c.ground17.suction,current);
 b.put(t,c);assert(Math.abs(c.ground17.suction-first)<.1);
 c.read();assert.equal(c.hash(),live);
});

test('Tires follow pitch and bank before projecting the contact patch onto pavement',()=>{
 const body=new T.Group();body.position.set(0,3.48,0);
 body.rotation.z=9.5*Math.PI/180;
 const wheel=wheelContact17(body,-3,-3.5,new T.Vector3(),new T.Vector3(0,1,0));
 assert(Math.abs(wheel.x+2.46)<.03);assert(Math.abs(wheel.y-.045)<1e-8);
 body.rotation.x=.3;const w=wheelContact17(body,-3,-3.5,new T.Vector3(),new T.Vector3(0,1,0));
 assert(Math.abs(w.z+3.5)>.5);
});
test('Pad change clears the previous airborne latch before the next headset frame',()=>{
 const xr={wasAirborne:true,outcome:'prev',reset(){this.portPage=false}};
 pressPort17({port17:{keys:()=>[{id:'stand',enabled:true}],action:()=>''}},xr,3,0);
 assert(!xr.wasAirborne&&!xr.outcome&&xr.portPage);
});
