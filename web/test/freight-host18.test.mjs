// Higher-level checks for the source of truth shared by wrist, pilot and observer.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {vessel,start} from './city-guard-flight.mjs';
import {mountSurface17} from '../src/surface17.js';
import {Freight18,freightRails18,freightRows18} from '../src/freight18.js';
import {Port17,portSlot17,pressPort17} from '../src/port17.js';
import {Traffic15} from '../src/traffic15.js';
import {tile,tileAt} from '../src/xr-seat.js';
import {makeAirspace} from '../src/airspace.js';
import {post16} from '../src/eva-world16.js';
import {withDeck} from '../src/walk-land.js';
import {STANDS18} from '../src/booster18.js';
async function rig(){
 const c=await vessel();start(c,8);
 const d=mountSurface17(c);
 const ctx={s:c.s,core:c,traffic15:new Traffic15(true),xr:{menu:true,active:true},
   input:{hands:{brake:1,gear:true,throttle:0},held:new Set(),pads:{letGo(){}}}};
 const p=ctx.port17=Object.assign(Object.create(Port17.prototype),{ctx,d,keys18:new Set()});
 const f=p.freight=d.freight=new Freight18(ctx,p);
 return {ctx,c,d,p,f};
}
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-5,a+' '+b);
test('Controller selection while paused survives the first accepted tick, then the cargo and fuel receipts are physical',async()=>{
 const {ctx,c,d,p,f}=await rig();
 const xr=ctx.xr;xr.message=()=>{};
 const assertAbsolute=p.keys().map((k,i)=>portSlot17(i));
 assert.equal(new Set(assertAbsolute).size,assertAbsolute.length);
 for(const k of assertAbsolute){const b=tile(k);assert.equal(tileAt(b.x+b.w*.5,b.y+b.h*.5),k);}
 pressPort17(ctx,xr,9,0);f.neutral();assert(f.remote);const initial=c.s.prop;
 for(let k=0;k<4;k++){p.keys();f.visitor();c.step(0);}
 assert.equal(f.actor().age,0);assert.equal(d.received,0);c.step(100);
 assert(f.remote&&f.actor().h>300);assert.equal(f.actor().airDensity,0);
 const state=structuredClone(f.actors),hash=c.hash();
 for(let j=0;j<12;j++){p.keys();f.info();freightRows18(f);f.pose(c.s);}
 assert.equal(hash,c.hash());assert.deepEqual(f.actors,state);
 Object.assign(ctx.input.hands,{brake:0,pitch:1,yaw:1,throttle:1,tx:1,gear:false});
 f.park();assert.deepEqual(ctx.input.hands,{roll:0,pitch:0,yaw:0,throttle:0,gear:true,brake:1,tx:0,ty:0,tz:0});
 c.step(2800);close(d.stock,28400);close(d.received,16000);
 assert(f.actor().contact.sink<1);assert.equal(c.s.prop,initial);
 f.leave();p.action('fill-30000');p.action('start');c.step(4113);close(c.s.prop,30000);
 close(d.stock,2080);close(c.s.mass,60000);
});
test('A diversion stays queued through pause. The reserve apron transfers nothing',async()=>{
 const {ctx,c,d,f}=await rig();ctx.xr.message=()=>{};
 pressPort17(ctx,ctx.xr,9,0);c.step(60);
 pressPort17(ctx,ctx.xr,18,0);f.neutral();assert(f.abort);c.step(1);
 assert(f.actor().divert);assert.equal(f.abort,false);c.step(2650);
 assert.equal(f.actor().delivered,0);assert.equal(d.received,0);
});
test('No controller selection is required for scheduled traffic',async()=>{
 const {c,d,f}=await rig();
 c.step(100);assert(f.visitor().when>135);assert.equal(f.actors.length,0);
 c.step(7300);assert.equal(f.actor().phase,'inbound');assert(!f.remote);
 assert(f.actor().visible);assert.equal(d.stock,12400);
 const old=d.stock;c.s.t+=500000;f.step(c);assert.equal(d.stock,old);
 assert.equal(f.actors.length,0);assert.equal(f.visitor().when,145);
});
test('Only enabled visible stands block the walker and real rail in the flight world',()=>{
 const ground={solids:()=>[],wetAt:()=>0,groundAt:()=>0};
 const q=STANDS18.tanker;
 assert(!withDeck(ground,false).solids(q.s-20,q.s+20).some(a=>a.kind==='freight'));
 assert(withDeck(ground,true).solids(q.s-20,q.s+20).some(a=>a.kind==='freight'));
 const world=makeAirspace({rails18:freightRails18()});
 assert(world.cellSweep(post16(q.s+10,q.c,1),post16(q.s+16,q.c,1),.15));
 assert(!world.cellSweep(post16(q.s+10,q.c,4),post16(q.s+16,q.c,4),.15));
});
