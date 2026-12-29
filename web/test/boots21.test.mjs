// Regression for a wearer who has left the flat apron and parked at a
// sample. World height can be below the landing site's reference zero.
// Reproduce with the same accepted controls as the expedition. MIT.
import test from 'node:test';
import assert from 'node:assert/strict';
import {create21,step21,action21,restore21} from '../src/moon21.js';
import {height21,ladderHeight21} from '../src/moon21-world.js';
function approach(site){
 const s=create21(site);
 const fly=(n,input={})=>{for(let i=0;i<n;i++)step21(s,input,.1)};
 const use=ids=>{for(const id of ids){assert(action21(s,'use'));assert.equal(s.note,id)}};
 s.yaw-=5*Math.PI/6;fly(33,{forward:1});fly(7);
 use(['cache','deploy','drive']);
 fly(68,{forward:1});fly(42,{brake:true});
 use(['park','sample','science','solar','beacon','habitat']);
 return s
}
for(const site of ['near','far']){
 test(site+' · boots can walk from rover to habitat below the apron datum and back',t=>{
   const s=approach(site);
   const start={x:s.x,y:s.y,z:s.z},b=s.builds[3];
   assert(s.y<-.09&&s.grounded);
   assert.equal(ladderHeight21(s.x,s.z),0);
   const range=()=>Math.hypot(b.x-s.x,b.z-s.z);
   const before=range();
   s.yaw=Math.atan2(b.z-s.z,b.x-s.x);
   const walk=sign=>{
    for(let n=0;n<21;n++){
     step21(s,n<14?{forward:sign}:{brake:true},.1);
     assert(s.grounded&&s.y===height21(s.x,s.z,s.site));
    }
   };
   walk(1);
   const moved=Math.hypot(start.x-s.x,start.z-s.z);
   t.diagnostic(JSON.stringify({site,datum:start.y,moved,remaining:range()}));
   assert(moved>2&&before-range()>2,'Clear ground below the apron must allow a step');
   assert(range()>3.14&&restore21(s));
   walk(-1);assert(Math.hypot(start.x-s.x,start.z-s.z)<.05);assert(restore21(s));
 });
}
test('The actual ladder still blocks a sideways shortcut up a high tread',()=>{
 const s=create21('near');
 // Approach from starboard of the port-side ladder, along the ground.
 s.x=11.1;s.y=0;s.z=-2.93;s.yaw=Math.PI;
 assert.equal(ladderHeight21(s.x,s.z),0);assert(ladderHeight21(10,s.z)>.5);
 for(let j=0;j<12;j++)step21(s,{forward:1},.1);
 assert(s.x>10.44&&s.x<10.6&&s.grounded&&s.y===0);
});
