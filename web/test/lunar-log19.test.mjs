import test from 'node:test';
import assert from 'node:assert/strict';
import {fixes19,drawLog19} from '../src/lunar-log19.js';
import {Expedition19} from '../src/expedition19.js';
import {planLunar19,startLunar19} from '../src/lunar19.js';
import {wetGrate19} from '../src/wash17.js';
import {inRing,PADS} from '../src/ring-deck-plan.js';

test('Wet grate coverage follows actual strike location in rotating coordinates',()=>{
  for(const pad of PADS)for(const delta of [-17.6,17.6]){
     assert.equal(wetGrate19(inRing(pad+delta,0,0)),1);
     assert.equal(wetGrate19(inRing(pad+delta,12,0)),0);
     assert.equal(wetGrate19(inRing(pad+delta,0,55)),0);
     assert.equal(wetGrate19(inRing(pad,0,0)),0);
  }
});
test('Flight log advances only on accepted fixes and retains actual Earth shutdown',()=>{
 const core={s:{t:286,auto:3,prop:744}},m=new Expedition19({core});
 const p=m.plan=planLunar19({route:'land',prop:28483,site:'near',entryMode:'brake-interface',bias:-1,correct:true,epoch:3088});
 Object.assign(m,{route:'land',flight:startLunar19(p),window:{epoch:3088},wait:2802,
   departureT:120,departureProp:30000,paid:28483,liftSpent:1517,started:286});
 m.result=m.read();assert.deepEqual(fixes19(m).map(r=>r.name),['Deck departure','Port hold']);
 assert(m.next());assert.equal(fixes19(m).at(-1).name,'Injection');
 const r=m.advance(700000);assert(r.success,r.reason);
 const rows=fixes19(m);assert.equal(rows.length,r.events.length+2);
 for(let i=1;i<rows.length;i++){assert(rows[i].t>=rows[i-1].t);assert(rows[i].prop<=rows[i-1].prop+.001);}
 assert(rows.some(e=>e.detail==='0.60 m/s sink'));assert.equal(rows.at(-1).prop,r.prop);
 m.returning=true;core.ret={stopped:1,phase:9,touched:1,tdSink:.693,stopAlong:1982,heatPeak:371100};
 core.s.t=r.absoluteTime+2940;m.afterNative();core.s.prop=0;core.ret.heatPeak=0;
 const drawn=[],g=new Proxy({fillText:(msg,x,y)=>{assert(y<840&&x>0&&x<1440);drawn.push(msg)}},{get:(o,k)=>o[k]??(()=>{})});
 drawLog19(g,{m});assert(drawn.includes('744 kg'));assert(drawn.includes('371 kW/m²'));
 assert(drawn.includes('Stopped on 17C'));assert(drawn.includes('0.69 m/s'));
 assert.equal(fixes19(m).at(-1).prop,744);
});
