// Recorded pilot requests are observations. Neither reading them nor making a
// recording may change the 50 Hz vehicle or the contact decision.
import test from 'node:test';
import assert from 'node:assert/strict';
import {FlightTape08,expand08,jsonLines08,fields08} from '../src/flight-tape08.js';
import {FlightStore08} from '../src/flight-store08.js';
import {recordedFilm08} from '../src/recorded-view08.js';
import {ready} from '../../tools/launch07.mjs';
import {dryFlight} from '../../tools/record-dry08.mjs';
import {SCENE} from '../src/scenes-cards.js';
import {VR_MENU} from '../src/xr-seat.js';
import {readFileSync} from 'node:fs';
const fixture=async(plain=false)=>{
 const {core,city,hands}=await ready({plain});
 const ctx={core,input:{hands},cityGuard:city,recordVisuals:true};
 const saved=[];const box=core.recorder=new FlightTape08(ctx,b=>saved.push(b));
 core.controls(hands);
 return {core,box,ctx,hands,saved};
};
const v=(row,key)=>row[fields08.indexOf(key)];
test('Both engines use real dry-tank drive, jets and aerodynamic observations',async()=>{
 const hashes=[];
 for(const plain of [false,true]){
   const {box,info}=await dryFlight({plain});
   const off=await dryFlight({plain,record:false});
   assert.equal(info.hash,off.info.hash);
   assert.equal(info.at,off.info.at);
   hashes.push(info.hash);
   const snap=box.snapshot('Impact'),{rows,events}=expand08(snap);
   assert.equal(rows.length,1662);
   assert.equal(events.filter(e=>e.type==='Takeover').length,3);
   assert.equal(events.filter(e=>e.type==='Handback').length,2);
   assert.equal(events.at(-1).type,'Impact');
   assert.equal(v(rows.at(-1),'crash'),1);
   assert.equal(box.bookmark(),'Impact already captured');
   assert(rows.some(r=>v(r,'demand')===1));
   assert(rows.some(r=>v(r,'action')===6));
   assert.equal(rows.filter(r=>v(r,'taken')&&v(r,'demand')===1).length,203);
   const third=rows[1366];
   assert(Math.abs(v(third,'wantPitchNm')/1e6-24.93)<.02);
   assert(Math.abs(v(third,'maxPitchNm')/1e6-5.29)<.02);
   assert.equal(v(third,'torqueY'),v(third,'maxPitchNm'));
   assert(rows.some(r=>v(r,'aeroUp')>30));
   assert.deepEqual(events.filter(e=>e.type==='Takeover').map(e=>e.tick-snap.first),[846,1129,1366]);
   for(const [i,r] of rows.entries()){
     assert.equal(r[0],i+snap.first);
     if(i===0)continue;
     for(const key of ['available','fuel','fuelBefore','drive','thrust','mainUp'])assert.equal(v(r,key),0,key);
     const sum=v(r,'aeroUp')+v(r,'gravityUp')+v(r,'mainUp')+v(r,'jetsUp')+v(r,'wheelsUp');
     assert(Math.abs(sum-v(r,'netUp'))<1e-7);
     assert(v(r,'rcs')<=.500001);
   }
 }
 assert.equal(hashes[0],hashes[1]);
});
test('15001 samples cover exactly 300 s even at warp, with a separate visual archive',async()=>{
 const {core:c,box,ctx, hands}=await fixture();
 assert(c.m._oc_scene(SCENE.orbit));c.read();
 c.controls(hands);c.step(15077);
 assert.equal(box.count,15001);const hash=c.hash();
 const snap=box.snapshot('Bookmark'),film=recordedFilm08(snap,c);
 assert.equal(snap.last-snap.first,15000);
 assert.equal(snap.samples.length,15001*fields08.length);
 const clip=expand08(snap);
 assert(clip.rows.every((r,i)=>r[0]===i+snap.first));
 assert(clip.events.every(x=>x.tick>=snap.first));
 assert(film.duration>=29.97&&film.duration<=30.001);assert.equal(film.marks.length,751);
 const frame=film.read(film.duration,film.scratch());
 assert.equal(frame.s.t,c.s.t);
 assert.equal(frame.s.siteE,c.s.siteE);
 assert.equal(c.hash(),hash);
 const tail=box.snapshot('Review',30);assert.equal(tail.last-tail.first,1500);
 const end=snap.samples.at(-1);
 c.step(6);c.reset();assert.equal(box.count,0);
 assert.equal(snap.samples.at(-1),end);
 assert.equal(film.read(film.duration,film.scratch()).s.siteE,frame.s.siteE);
 assert.equal(recordedFilm08({...snap,movie:{...snap.movie,width:1}},ctx.core),null);
});
test('Lost browser storage degrades to bounded local clips. Mode changes do not restore flight',async()=>{
 const {core:c,ctx,hands:h}=await fixture();
 const b=new FlightStore08(ctx,{mode:30,storage:()=>Promise.reject(Error('Private profile'))});
 await b.ready;
 for(let i=0;i<3;i++){
    c.controls(h);c.step(3);b.bookmark();await b.requests;
 }
 assert.equal(b.list().length,2);assert(b.list().every(v=>v.storage==='Session'));
 const clip=await b.get(b.list()[0].id),rows=expand08(clip);
 const parts=jsonLines08(rows).trim().split('\n').map(t=>JSON.parse(t));
 assert.equal(parts[0].version,1);
 assert(!('movie' in parts[0]));assert.equal(parts.filter(x=>x.kind==='tick').length,rows.rows.length);
 assert(parts.some(x=>x.kind==='event'&&x.type==='Bookmark'));
 const hash=c.hash();
 b.configure('300',false);assert.equal(b.summary().count,10);
 await b.forget(clip.id);assert.equal(b.list().length,1);
 b.configure('off',false);assert.equal(c.recorder,null);assert.equal(c.hash(),hash);
 c.step(40);assert.equal(b.tape.count,0);
});
test('No frames during menus, freeze after impact, reset at new starts and no stitching time jumps',async()=>{
 const {core:c,ctx,box,hands:h}=await fixture();
 ctx.front={first:true};c.step(1);assert.equal(box.count,0);
 ctx.front.first=null;c.step(1);const n=box.count;assert.equal(n,2);
 c.step(0);assert.equal(box.count,n);c.read();assert.equal(box.count,n);
 c.m._oc_scene(SCENE.glide);c.read();c.controls(h);c.step(1);
 assert.equal(box.count,2);assert.equal(box.label,'Dry tank');
 const tick=box.last;box.impact({object:'building'});c.step(4);
 assert.equal(box.last,tick);assert.equal(box.count,2);assert(box.sealed);
 c.reset();assert.equal(box.sealed,false);assert.equal(box.count,0);
});
test('The negative control has real contact with the guard switched off',async()=>{
 const {info}=await dryFlight({guard:0});assert(info.at||info.crash);
 assert.equal(info.saves+info.takes,0);assert.equal(info.maxThrust,0);
});
test('Web 07 start points and all eighteen prior headset actions remain available',()=>{
 const menu=new Set(VR_MENU.map(t=>t[0]));
 for(const key of ['resume','center','leave','scene-deck','scene-runway','scene-approach','scene-aerobatics','scene-orbit','scene-port','crew','gear','brake','goal','sas-next','hover','approach','autoland','return','guide-start','guide-orbit','guide-arm','guide-watch','guide-resume','guide-end','reset','bookmark','cut'])assert(menu.has(key),key);
 const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
 for(const key of ['help','pads','scene-approach','guide-start','pad-start','scene-loops','log','places','tour-landing','tour','cruise'])assert(html.includes('data-first="'+key+'"'),key);
 for(const key of ['open-atlas','box-library08','xr-entry-slot','btn-controls'])assert(html.includes('id="'+key+'"'),key);
 assert.equal(Object.keys(SCENE).length>=17,true);
});
test('Identical inputs in a 1,500 tick batch leave the same flight hash regardless of logging',async()=>{
 const {core,box}=await fixture();const {core:bare}=await fixture();
 bare.recorder=null;
 core.step(1500);bare.step(1500);
 assert.equal(core.hash(),bare.hash());
 assert.equal(box.count,1501);assert.equal(box.last,1500);
});
