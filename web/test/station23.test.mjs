// Check the junctions where a rendered site and the laboratory differ
// from an independent player, a paused household and a live aircraft.
import test from 'node:test';
import assert from 'node:assert/strict';
import {Station23,workshop23} from '../src/station23.js';
import {Sites23,encode23,decode23,fresh23} from '../src/outpost-save23.js';
import {encode21} from '../src/site-save21.js';
import {act23} from '../src/hab23.js';
import {machinery23} from '../src/helmet21.js';
import {create22,predict22} from '../src/pilot22.js';
import {footprint22} from '../src/pilot22-ground.js';

const db=()=>{const rows=new Map();return {setItem:(k,v)=>rows.set(k,v),getItem:k=>rows.get(k)??null}};
const run=(a,n)=>{for(let k=0;k<n;k++)a.advance({},.1)};
const press=(a,id)=>{if(!a.panel)a.command('open');assert(a.command(id),id+' '+a.h.note)};
const enter=a=>{press(a,'commission');run(a,84);press(a,'enter');run(a,61)};
for(const site of ['near','far']){
 test(site+' · version 21 survey becomes a single 23 settlement without altering the old save',()=>{
   const d=db(),db23=new Sites23(()=>d,'practice'),flight=new Sites23(()=>d,'flight');
   const w=workshop23(site),prior=encode21(w.s);
   d.setItem(db23.old+site,prior);
   const workshop=new Sites23(()=>d,'workshop');
   assert.equal(workshop.read(site),null);assert.equal(flight.read(site),null);
   const seen=db23.peek(site);assert.deepEqual(seen.s,w.s);assert(!db23.known.has(site));
   const a=new Station23(db23.read(site));
   assert(a.facts().nearDoor);assert(!a.h.commissioned);
   enter(a);assert(a.occupied);assert(db23.write(a.w));
   assert.equal(d.getItem(db23.old+site),prior);
   const current=db23.read(site);assert.deepEqual(current,a.w);
   const shifted=fresh23(site,current,true);assert.equal(shifted.h.where,'inside');
   const later=fresh23(site,current);assert.equal(later.h.where,'outside');
   assert(later.h.ledger.ventO2Kg>current.h.ledger.ventO2Kg);
   assert.equal(shifted.h.where,'inside');assert.deepEqual(shifted.h.stock,later.h.stock);
   assert.equal(workshop.read(site),null);
 });
 test(site+' · an inhabited outpost is a real hazard on the next manual landing, without advancing the settlement',()=>{
   const w=workshop23(site),a=new Station23(w),saved=encode23(w);
   const objects=a.flightObstacles();
   const s=create22({site,structures:objects,target:a.shell,x:a.shell.x,y:10,z:a.shell.z,vy:-1,pilot:'manual',guard:false});
   assert(s.siteSurvey.hazard);
   const fall=predict22(s);assert.equal(fall.mode,'crashed');assert.equal(fall.reason,'rock');
   assert(fall.contact.first.hit);
   const q=create22({site,structures:objects,pilot:'crew'});
   assert(!q.siteSurvey.hazard);
   assert.equal(predict22(q).mode,'landed');assert.equal(encode23(w),saved);
   assert(footprint22({...q,x:a.shell.x,z:a.shell.z,y:3}).first.gap<0);
 });
 test(site+' · interrupted lock pose, full cabin and outside save cannot be silently confused',()=>{
   const w=workshop23(site),a=new Station23(w);
   press(a,'commission');run(a,81);press(a,'enter');run(a,21);
   assert.equal(w.h.where,'lock');
   const json=encode23(w);
   for(const mutate of [v=>v.feet.x=0,v=>v.feet=null,v=>v.plant=null,v=>v.survey.x+=.5,
      v=>v.plant.stock.pallets++,v=>v.plant.site=site==='near'?'far':'near',v=>v.survey.builds.pop(),
      v=>v.extra=true,v=>v.plant.ledger.servedWh++]){
     const v=JSON.parse(json);mutate(v);assert.equal(decode23(JSON.stringify(v),site),null)
   }
   const b=new Station23(decode23(json,site));
   run(a,51);run(b,51);assert.deepEqual(b.w,a.w);
   assert.equal(decode23(json,site==='near'?'far':'near'),null);
 });
}
test('A cabin motor needs a running bus and a moving door. The external cargo engine is silent in vacuum',()=>{
 const a=new Station23(workshop23('near'));a.practice=true;
 const silence=machinery23(null);
 assert.deepEqual(machinery23(a.h),silence);
 press(a,'commission');run(a,81);press(a,'enter');run(a,9);
 const turn=machinery23(a.h);
 assert(turn.motor>0&&turn.hz>100);
 run(a,18);assert(machinery23(a.h).valve>0);
 act23(a.h,'trip');assert.equal(machinery23(a.h).motor,0);assert.equal(machinery23(a.h).valve,0);
 act23(a.h,'trip');run(a,35);assert(a.h.safe);
 assert(machinery23(a.h).air>0);
 act23(a.h,'leak');assert(machinery23(a.h).valve>0);
 assert(act23(a.h,'escape'));assert.deepEqual(machinery23(a.h),silence);
 assert(act23(a.h,'dispatch'));run(a,51);assert.equal(a.h.cargo.stage,'flight');
 assert.deepEqual(machinery23(a.h),silence)
});
test('A quoted minute debits the same power as real time on a lit grid, including idle rover and suit',()=>{
 const a=new Station23(workshop23('near'));enter(a);
 const b=new Station23(decode23(encode23(a.w),'near'));
 a.command('open');
 const text=encode23(a.w),forecast=a.predict();
 assert(forecast);assert.equal(encode23(a.w),text);
 const start=a.h.batteryWh;
 press(a,'shift');run(b,600);
 assert(Math.abs(a.h.batteryWh-start-forecast.batteryWhDelta)<1e-7);
 assert(Math.abs(a.h.batteryWh-b.h.batteryWh)<1e-7);
 assert(Math.abs(a.h.ledger.usedO2Kg-b.h.ledger.usedO2Kg)<1e-10);
 assert.equal(a.s.oxygen,b.s.oxygen);
});
