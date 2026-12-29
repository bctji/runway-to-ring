// Exercise the saved representation, rather than a generated animation.
import test from 'node:test';
import assert from 'node:assert/strict';
import {resolve,dirname} from 'node:path';
import {readFileSync} from 'node:fs';
import {built,vessel,start} from './city-guard-flight.mjs';
import {SCENE} from '../src/scenes-cards.js';
import {FlightTape08} from '../src/flight-tape08.js';
import {BOOM_OUT} from '../src/boom-hud.js';
import {LevelPass08} from '../src/sonic08.js';
import {decodeArrival} from '../src/arrival-track.js';
import {frame24} from '../src/district24-horizon.js';
import {Pass24} from '../src/pass24.js';
import {freeze28,thaw28,moment28,Cue28} from '../src/reel28.js';
import {words28,keys28} from '../src/words28.js';
import {Shelf28,newId28,empty28,valid28,edit28,LIMIT28} from '../src/shelf28.js';
import {Album28} from '../src/album28.js';

const row=(id=newId28(),kind='photo')=>({id,name:'Brookhaven',kind,site:'homestead',bytes:128,
  created:Date.now(),seconds:371.16,...(kind==='film'?{source:id,peak:1.123,touch:null}:{})});
const add=(book,item)=>edit28(book,{op:'add',row:item,id:item.id});
test('one photograph moves from home to the hotel and survives replacement on the wall',()=>{
 const seed=empty28(),first=row(),second=row();
 let book=add(add(seed,first),second);
 assert.equal(seed.rows.length,0);
 book=edit28(book,{op:'hang',id:first.id,room:'homestead'});
 const a=JSON.stringify(book);
 book=edit28(book,{op:'hang',id:first.id,room:'riviera'});
 assert.equal(book.walls.homestead,'');assert.equal(book.walls.riviera,first.id);
 assert.equal(JSON.parse(a).walls.homestead,first.id);
 book=edit28(book,{op:'hang',id:second.id,room:'riviera'});
 assert.equal(book.walls.riviera,second.id);assert.equal(book.rows.length,2);
 book=edit28(book,{op:'remove',id:second.id});
 assert.equal(book.walls.riviera,'');assert.deepEqual(book.rows,[first]);
 assert.equal(book.serial,6)
});
test('saves have separate budgets, unique keys and strict frame references',()=>{
 let s=empty28();
 for(const k of ['film','photo']){
   for(let j=0;j<LIMIT28[k];j++)s=add(s,row(newId28(),k));
   assert.throws(()=>add(s,row(newId28(),k)),/full/)
 }
 assert.ok(valid28(s));assert(!valid28({...s,walls:{homestead:s.rows[0].id,riviera:s.rows[0].id}}));
 assert.throws(()=>edit28(s,{op:'hang',id:s.rows.at(-1).id,room:'homestead'}));
 assert.throws(()=>edit28(s,{op:'rename',id:s.rows[0].id,name:'\u202Ebad'}));
 assert.throws(()=>edit28(s,{op:'remove',id:'unknown'}));
 const f=row(newId28(),'film');
 assert.throws(()=>add(add(empty28(),f),{...f,id:newId28()}),/duplicate/);
 assert.throws(()=>add(empty28(),{...row(),bytes:1e9}));
});
test('an unavailable device does not silently claim to save an item',async()=>{
 const disk=new Shelf28({open(){throw Error('unavailable')}});
 await assert.rejects(disk.list());assert.equal(disk.book.rows.length,0)
});
test('pool entry is a one-shot transition, never a loop or a wall clock',()=>{
 const q=new Cue28();assert.ok(q.arm('screen',2,true,true));
 for(let i=0;i<90;i++)assert.equal(q.tick(.1,true,false),'');
 assert.equal(q.tick(.02,false,true),'');assert.equal(q.tick(.1,true,false),'');
 q.tick(.1,false,false);assert.equal(q.tick(180,true,false),'');
 q.tick(.1,true,false);assert.equal(q.pending.pool,false);
 for(let i=0;i<60;i++)assert.equal(q.tick(.1,true,true),'');
 for(let i=0;i<18;i++)assert.equal(q.tick(.1,true,false),'');
 assert.equal(q.tick(.1,true,false),'screen');assert.equal(q.tick(.1,true,false),'');
 assert(!q.pending);
 assert(!q.arm('launch',1));assert(!q.arm('camera',-1));
 assert(q.arm('camera',1));q.cancel();assert.equal(q.tick(.1,false,false),'')
});
test('an unselected, interrupted or live dispatch cannot acquire an old recording',async()=>{
 const f={active:true,gate:true,d:{}},host={ctx:{ferry27:f},active:true,paused:true,tab:'album28',area:{}};
 const a=new Album28(host,{book:empty28()});a.page='film';
 assert.equal(await a.schedule('play'),false);assert.equal(await a.pin(),false);
 assert(!a.run());assert(!a.current);a.cue.arm('camera',1);
 a.request={visit:a.generation};a.leave();assert(!a.remaining&&!a.request)
});
test('the title, shutter and all album actions have three translations',()=>{
 assert.ok(keys28.length>65);
 for(const lang of ['en','zh-Hans','es'])for(const key of keys28)assert(words28(key,lang)?.trim(),key+lang);
 const doc=readFileSync(new URL('../index.html',import.meta.url),'utf8');
 for(const id of ['album','journey','homecoming','copilot'])assert.ok(doc.includes('id="'+id+'-intro"'))
});
async function recorded(file,scene){
 const c=await vessel(file);
 c.addBlock('boom','_oc_boom_out','_oc_boom_out_len',BOOM_OUT);
 start(c,scene);
 const tape=c.recorder=new FlightTape08({core:c,input:{hands:{throttle:1}}});
 if(scene===SCENE.floor){
   c.m._oc_hands(2);c.read();
   const pilot=new LevelPass08();
   for(let i=0;i<1100;i++){c.controls(pilot.command(c,1));c.step(1)}
   assert.equal(c.boom.crossings,1)
 }else{
   for(let i=0;i<4200&&!tape.parked;i++)c.step(1);
   assert(tape.parked)
 }
 c.recorder=null;return {c,clip:tape.snapshot()}
}
const location='riviera',frame=frame24(location);
const ear=frame.ring({x:3.86,y:72.104,z:-8.43}),listener={ear,right:frame.X};
for(const [name,file] of [['Wasm',built],['JavaScript',resolve(dirname(built),'orbit_core_plain.js')]]){
 test(name+' favorite carries the observed flight through loss of its source',async()=>{
   const {c,clip}=await recorded(file,SCENE.floor);
   const ref=decodeArrival(clip),base=c.hash(),before=c.s.prop;
   const reel=freeze28(clip);
   assert(!reel.clip.samples&&!reel.clip.movie&&!reel.clip.hands);
   assert.notEqual(reel.clip.motion.data,clip.motion.data);
   clip.motion.data.fill(0);
   const t=thaw28(structuredClone(reel));assert(t&&t.id===ref.id);
   for(const at of [0,.5,1.9,7,14,16.94,t.duration])assert.deepEqual(t.read(at),ref.read(at));
   const a=moment28(t,ear,'sonic');assert.ok(a>=0&&a<t.duration);
   assert.equal(moment28(t,ear,'landing'),null);
   const p=new Pass24({core:c});
   assert.equal(p.items.length,0);
   assert(p.play({mode:'original',location,ear,favorite:t}));
   p.begin(a,false);
   for(let i=0;i<6;i++)p.frame(.02,listener);
   const hold=p.at,point=p.pose.at.slice();p.pause();
   for(let i=0;i<3;i++)p.frame(.04,listener);
   assert.deepEqual(p.pose.at,point);assert.equal(p.at,hold);
   p.pause(false);p.frame(.02,listener);
   assert(p.play({mode:'local',location,ear,favorite:t}));
   assert.ok(p.staged);assert.notDeepEqual(p.track.read(0).at,t.read(p.track.from).at);
   p.stop();assert(!p.playing&&!p.pose);p.dispose();
   assert.equal(c.hash(),base);assert.equal(c.s.prop,before);
   const invalid=structuredClone(reel);invalid.clip.motion.data[0]=Infinity;
   assert.equal(thaw28(invalid),null);assert.equal(thaw28({...reel,v:0}),null);
   assert.equal(thaw28({...reel,bytes:1}),null);
   assert.equal(thaw28({...reel,gear:new Float64Array(2)}),null);
 });
 test(name+' airborne start and touchdown cue use the original recorded ticks',async()=>{
   const {clip}=await recorded(file,SCENE.approach);
   const r=decodeArrival(clip),track=thaw28(freeze28(clip));
   assert.equal(track.touch,r.touch);assert.equal(moment28(track,ear,'start'),0);
   assert.equal(moment28(track,ear,'landing'),Math.max(0,r.touch-16));
   assert.equal(moment28(track,ear,'sonic'),null);
   assert.equal(track.read(r.touch).onDeck,true);
   assert.deepEqual(track.read(track.duration),r.read(r.duration))
 })
}

test('a picture can only revisit its own timed, parked flight',()=>{
  const photo={...row(),view:'pool',stamp:'01-home',pose:{x:1,y:72,z:0},seconds:130};
  const film={...row(newId28(),'film'),actor:'01-home',source:'01-home-park',first:5000,last:10000};
  const db={book:add(add(empty28(),photo),film)};
  const a=new Album28({ctx:{}},db);
  assert.equal(a.linkedFilm?.id,film.id);
  for(const change of [{stamp:'different'},{seconds:20},{seconds:200},{view:'show'},{pose:null}]){
    db.book=add(add(empty28(),{...photo,...change}),film);
    assert.equal(a.linkedFilm,null)
  }
  db.book=add(add(empty28(),photo),{...film,actor:'wrong ship'});
  assert.equal(a.linkedFilm,null)
});
