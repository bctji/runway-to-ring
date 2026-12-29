// Cross-feature tests for a household, independent of rendering. MIT.
import test from 'node:test';
import assert from 'node:assert/strict';
import {District24,site24,local24,restoreVisit24} from '../src/district24.js';
import {frame24} from '../src/district24-horizon.js';
import {pool24} from '../src/riviera24-plan.js';
const nearly=(x,y,eps=1e-8)=>assert(Math.abs(x-y)<eps,x+' vs '+y);
function table(){
 const map=new Map();
 return {getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)}
}
function advance(a,n,input={}){
 for(let k=0;k<n;k++)a.step(.02,input)
}
test('An upper floor, a live model and the deck computer keep independent commands across restarts',()=>{
 const device=table(),make=()=>new District24(undefined,()=>device),a=make();
 assert(!a.read());assert(a.save());
 assert(a.goto('porch'));assert(a.command('front'));advance(a,51);
 assert(a.s.house.doors.front);assert(a.command('demo'));
 assert(a.goto('study'));advance(a,55,{forward:1});
 assert.equal(a.actions()[0],'pc');assert(a.command('pc'));assert(a.pc);
 const initial=structuredClone(a.s.desktop);
 assert(a.command('ok'));assert(a.command('ok'));
 advance(a,85);
 assert.equal(a.s.desktop.flight.mode,'fly');assert.notDeepEqual(initial,a.s.desktop);
 const radio=structuredClone(a.s.model);
 advance(a,50,{bank:.9,power:-1});assert(a.s.model.auto);
 assert.notDeepEqual(a.s.model,radio);assert.equal(a.s.model.hits,0);
 assert(a.command('back'));assert(a.command('back'));assert(!a.pc);
 assert.equal(a.s.desktop.flight.mode,'pause');assert(a.save());
 const b=make();assert(b.read());
 assert.deepEqual(b.s,a.s);
 b.command('lights');assert(b.goto('pool'));assert(b.save());
 assert(!a.save(),'stale tab may not overwrite the second visitor');
 const d=make();assert(d.read());assert.equal(d.s.location,'riviera');
 assert.equal(d.s.house.doors.front,true);
 assert.equal(d.s.desktop.flight.mode,'pause')
});
test('Water slows travel, head pose is independent and the same slope returns to dry paving',()=>{
 const a=new District24();assert(a.goto('roof'));
 const start={...a.p};
 const vector={forward:1};
 advance(a,260,vector);
 assert(a.swimming>.98);nearly(a.view.y-pool24.water,.226);
 const deep={...a.p};
 advance(a,50,{right:1});nearly(Math.hypot(a.p.x-deep.x,a.p.z-deep.z),1.85*.49);
 const before={...a.p};
 advance(a,48,{look:1});assert(a.view.pitch>1.1);
 nearly(before.x,a.p.x);nearly(before.z,a.p.z);
 assert(restoreVisit24(a.s));
 advance(a,311,{forward:-1});assert.equal(a.swimming,0);assert(a.view.y>73);
 assert(a.p.z>=start.z-.5)
});
test('The visit state rejects impossible locations, detached floors, changed limits and failed equipment records',()=>{
 const a=new District24();a.goto('pool');
 assert(restoreVisit24(a.s));for(const edit of [
   x=>x.p.y=75,x=>x.p.x=8e5,x=>x.model.charge=2,x=>x.time=-1,x=>x.version=21,x=>x.location='lunar',
   x=>x.house.travel.front=-1,x=>x.desktop.icon=11,x=>x.p.yaw=Infinity]){
    const q=structuredClone(a.s);edit(q);assert(!restoreVisit24(q))
 }
});
test('The court and pool frames round-trip positions, velocity directions and the chosen facade survey',()=>{
 for(const district of ['homestead','riviera']){
  const frame=frame24(district);
  const p={x:-14,y:74.125,z:3.61,yaw:.2};
  for(const [from,to] of [[frame.ring,frame.point],[frame.vector,frame.local]]){
   const row=to(from(p));['x','y','z'].forEach((k,i)=>nearly(row[i],p[k]))
  }
  const a=local24(site24(p));for(const k of ['x','y','z','yaw'])nearly(a[k],p[k])
 }
});
