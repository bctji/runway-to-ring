import {test} from 'node:test';
import assert from 'node:assert/strict';
import {SCENE} from '../src/scenes-cards.js';
import {vessel,start} from './city-guard-flight.mjs';
import {District24,restoreVisit24} from '../src/district24.js';
import {HomeTrail29,RoomMemory29,validHome29,bracket29,safeSpot29} from '../src/memory29-district.js';
import {Memories29,badge29,verifiedPhoto29} from '../src/memories29.js';
import {menu29} from '../src/memory29-ui.js';
import {w29,location29} from '../src/words29.js';
import {Album28} from '../src/album28.js';
import {edit28,empty28,valid28} from '../src/shelf28.js';
import {Pass24} from '../src/pass24.js';

async function fixture(where='street',steps=321){
 const core=await vessel();
 start(core,SCENE.deck);
 const area=new District24(),ctx={core,state:{},sound:{on:false},xr:{active:false},ferry27:{branch:{points:()=>[]}}};
 const h=ctx.home24={ctx,area,active:true,pass:new Pass24(ctx),paused:true,tab:'album28',
   ui:{reset(){}},resume(){this.paused=false},quiet(){},observer(){return {}}};
 h.album=new Album28(h);h.album.opening=false;
 const mem=ctx.mem29=new Memories29(ctx);
 assert.ok(area.goto(where));
 for(let i=0;i<steps;i++){
    area.step(.02,{});core.step(1);mem.trail.sample(h)
 }
 const m=mem.trail.capture(h);
 const id='web-29-test',row={id,kind:'photo',name:'Photo',created:1,bytes:100,site:m.site,
    seconds:core.s.t,memory:badge29(id,m)};
 h.album.library.book=edit28(empty28(),{op:'add',id,row});
 h.album.library.memory=()=>Promise.resolve(structuredClone(m));
 return {mem,ctx,h,area,core,m,row}
}
test('A print binds its own location and time, with a six-second bounded pre-roll',async()=>{
 const {m,row,h,mem}=await fixture();
 assert.ok(validHome29(m));assert.ok(verifiedPhoto29(row,m));
 assert.ok(valid28(h.album.book));
 assert.ok(m.rows.length<=53&&m.rows.length>=49);
 const a=m.rows[0].s.time,b=m.rows.at(-1).s.time;
 assert.ok(b-a>5.8&&b-a<6.001);assert.equal(row.memory.lead,b-a);
 assert.ok(JSON.stringify(m).length<400*1024);
 assert.equal(bracket29(m.rows,0)[0],m.rows[0]);
 assert.equal(bracket29(m.rows,200)[0],m.rows.at(-1));
 assert.equal(verifiedPhoto29({...row,id:'another'},m),false);
 assert.equal(verifiedPhoto29({...row,memory:null},m),false);
 const old=structuredClone(m);old.rows[0].s.water=false;
 assert.ok(!verifiedPhoto29(row,old));
 assert.ok(verifiedPhoto29({...row,name:'Renamed'},m));
 assert.ok(verifiedPhoto29(row,JSON.parse(JSON.stringify(m))));
 assert.equal(mem.label(m,row.id).sum,row.memory.sum);
});
test('Malformed locations and chronology fail closed without changing the JPEG entry',async()=>{
 const {m,h,row}=await fixture('pool');
 for(const corrupt of [v=>v.rows.length=0,v=>v.rows[1].s.time=-1,v=>v.rows[0].s.p.x=1e11,
    v=>v.rows[0].s.p.yaw=NaN,v=>v.rows[2].clock.sunN=9,v=>v.rows[0].ships.push({id:9}),
    v=>v.rows[0].craft={at:[0]},v=>v.site='other',v=>v.t++,v=>v.rows.push(...v.rows)]){
   const q=structuredClone(m);corrupt(q);
   assert.equal(verifiedPhoto29(row,q),false);
   assert.equal(validHome29(q),false)
 }
 assert.equal(h.album.photos[0].id,row.id)
});
test('A relocation starts a new record and never interpolates through the Ring',async()=>{
 const {mem,h,area,core}=await fixture('porch');
 assert.ok(area.goto('roof'));area.step(.02,{});core.step(1);
 const m=mem.trail.capture(h);
 assert.ok(validHome29(m));assert.equal(m.rows.length,1);assert.equal(m.site,'riviera');
 assert.ok(area.goto('lobby'));assert.equal(mem.trail.capture(h).rows.length,1);
 area.s.time+=100;assert.equal(mem.trail.capture(h).rows.length,1)
});
test('Relive keeps household, RC, sky and pilot separate while the visitor moves',async()=>{
 const {mem,h,area,m,core}=await fixture();
 area.command('water');area.command('demo');
 const before=JSON.stringify(area.s),hash=core.hash();
 const scene=new RoomMemory29(h,m);
 const pose={...scene.pos};
 const a=scene.frame({then:true,at:0},0);
 assert.notEqual(a.area,area);
 assert.equal(a.area.s.water,m.rows[0].s.water);
 assert.equal(a.record29.clock.t,m.rows[0].clock.t);
 scene.move(.06,{forward:.5,turn:.5},true);
 const moved={...scene.pos};assert.notEqual(moved.yaw,pose.yaw);
 const now=scene.frame({then:false,at:.3},0);
 assert.equal(now.area.s.water,area.s.water);assert.equal(now.record29,null);
 assert.deepEqual(now.area.p,moved);
 assert.equal(core.hash(),hash);assert.equal(JSON.stringify(area.s),before);
 scene.dispose();assert.equal(JSON.stringify(area.s),before);
 assert.equal(mem.viewer,null)
});
test('Stay here must be explicit, valid, present-day and outside an active flight gate',async()=>{
 const {m,h,area,ctx}=await fixture('pool');
 assert.ok(area.goto('street'));const before=JSON.stringify(area.s);
 assert.equal(safeSpot29(area.s,m).offset,0);
 const scene=new RoomMemory29(h,m);
 ctx.ferry27.gate=true;
 assert.equal(scene.enter(),false);assert.equal(JSON.stringify(area.s),before);
 ctx.ferry27.gate=false;
 assert.ok(scene.enter());assert.equal(area.home,false);assert.ok(area.swimming>.2);
 assert.ok(restoreVisit24(area.s));scene.dispose()
});
test('A delayed IndexedDB result cannot take over after dismissal or a new selection',async()=>{
 const {m,h,mem}=await fixture('pool',2);
 const doc=globalThis.document;globalThis.document={hidden:false};
 try{
   let done;h.album.library.memory=()=>new Promise(ok=>{done=ok});
   mem.show('info');const opening=mem.begin(true);
   assert.ok(mem.pending);mem.command('resume');done(m);await opening;
   assert.ok(!mem.viewer&&!mem.pending);
   mem.show('info');const next=mem.begin(false);
   h.album.library.book=empty28();done(m);await next;
   assert.ok(!mem.viewer&&!mem.pending)
 }finally{globalThis.document=doc}
});
test('Peek restores playback and the same observer, even after a focus interruption',async()=>{
 const {mem,m,h,area}=await fixture('lounge');
 const scene=new RoomMemory29(h,m),p={...scene.pos},read=JSON.stringify(area.s);
 const v=mem.viewer={scene,kind:'district',then:true,at:1,playing:true};
 h.paused=false;mem.hold(true);mem.advance(.05,{});
 assert.equal(v.then,false);assert.equal(v.at,1);assert.ok(!mem.canStay());
 mem.hold(false);assert.ok(v.then&&v.playing);mem.advance(.05,{});
 assert.ok(v.at>1);assert.deepEqual(scene.pos,p);
 mem.hold(true);mem.suspend();assert.ok(v.suspended&&v.then&&!v.playing);
 assert.equal(JSON.stringify(area.s),read);mem.release()
});
test('Older prints keep the original options while the memory entry makes no invented history',async()=>{
 const {mem,h}=await fixture('street',3);
 delete h.album.book.rows[0].memory;
 mem.show('info');
 const f=menu29(h,{buttons:[{}],hd:false});
 for(const op of ['visit','relive'])assert.ok(f.buttons.find(x=>x.id==='m29-'+op).disabled);
 assert.ok(f.buttons.every(x=>x.id!=='m29-branch'));
 assert.ok(f.buttons.length<=17);
 for(const lang of ['en','es','zh-Hans'])for(const word of ['visit','relive','title','then','now','branch','slots','stay','guideXR','original'])
   assert.ok(w29(word,lang));
 assert.ok(location29({kind:'moon',site:'near'}));
});
test('Touch and headset photo panels teach the controls present on that device',async()=>{
 const {h,mem,ctx}=await fixture('lounge',2);
 mem.show('info');
 ctx.front={touch:true};
 const phone=menu29(h,{buttons:[{}],hd:false});
 assert.equal(phone.help,w29('touch'));
 const vr=menu29(h,{buttons:[{}],hd:true});
 assert.equal(vr.help,w29('wrist'));assert.equal(vr.info,w29('headset'));
 assert.ok(!/drag|Esc| T /.test(vr.info+' '+vr.help));
 ctx.front.touch=false;
 assert.equal(menu29(h,{buttons:[{}],hd:false}).help,w29('desk'))
});

test('A partly pulled shutter cannot fire on a replacement controller, menu, or lost pose',()=>{
 const c={moon21:{active:true},home24:{}},mem=new Memories29(c);
 let count=0;mem.take=()=>{count++;return true};mem.eligible=()=>true;
 const source={gamepad:{buttons:[{value:0}]}},other={};
 const hand=source=>({pos:[0,.55,0],source,axes:[0,0],ray:{},trigger:false});
 const x={origin:{x:0,y:0,z:0,s:0,c:1},pose:{transform:{position:{x:0,y:0,z:0},orientation:{x:0,y:0,z:0,w:1}}},
   session:{visibilityState:'visible'},right:hand(other)};
 const sample=n=>{
    source.gamepad.buttons[0].value=n;x.left=hand(source);x.left.trigger=n>.6;
    mem.controller(x);return x.left
 };
 for(const act of ['source','menu','hidden','swap']){
   sample(0);assert.equal(sample(.15).photo29,true);
   if(act==='source')x.right=hand({});
   if(act==='menu')x.menu=true;
   if(act==='hidden')x.session.visibilityState='hidden';
   if(act==='swap')c.moon21.active=!c.moon21.active;
   assert(!sample(.92).trigger);x.menu=false;x.session.visibilityState='visible';
   assert(!sample(1).trigger);assert.equal(count,0);sample(0)
 }
 assert(!sample(1).trigger);assert.equal(count,1);sample(1);sample(.14);assert.equal(count,1)
});
