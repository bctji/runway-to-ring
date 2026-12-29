// Serial headless integration. The fixtures below operate their own flights.
// Only snapshot25 receives the host. Every answer runs on frozen copied data.
import test from 'node:test';
import assert from 'node:assert/strict';
import {snapshot25,advise25,intent25,goals25} from '../src/advice25.js';
import {AUTO} from '../src/core.js';
import {create22,step22} from '../src/pilot22.js';
import {create21} from '../src/moon21.js';
import {Station23,workshop23} from '../src/station23.js';
import {AirportTraffic15} from '../src/airport-traffic15.js';
import {field15} from '../src/airport-traffic15-route.js';
import {Booster18} from '../src/booster18.js';
import {RE} from '../src/frames.js';
const langs=['en','zh-Hans','es'];
const ids=goals25().map(x=>x.id);
const answer=(a,id)=>advise25(a,id);
function freeze(obj){
 if(obj&&typeof obj==='object'&&!Object.isFrozen(obj)){
   Object.freeze(obj);
   for(const v of Object.values(obj))freeze(v);
 }
 return obj;
}
function check(a){
 freeze(a);
 assert.deepEqual(JSON.parse(JSON.stringify(a)),a);
 for(const id of [...ids,'unknown']){
   const cards=langs.map(lang=>advise25(a,id,lang));
   for(const b of cards){
     assert.equal(id,b.id);
     assert.match(b.level,/^(info|unknown|hold|watch)$/);
     assert(b.summary&&b.title&&b.code&&b.steps.length>=1&&b.steps.length<=4);
     assert(b.evidence.length>=1&&b.evidence.length<=4);
     assert(b.related.every(k=>ids.includes(k)&&k!==id));
     const text=[b.title,b.summary,...b.steps,...b.evidence].join('\n');
     assert.doesNotMatch(text,/(\||\$\d|undefined|NaN|null|Infinity|\[object Object\]|<script>)/,text);
     const shape=x=>[x.id,x.code,x.level,x.steps.length,x.evidence.length,x.related,
       x.evidence.map(line=>line.match(/[−-]?\d+(?:\.\d+)?/g))];
     assert.deepEqual(shape(b),shape(cards[0]));
   }
   assert.deepEqual(advise25(a,id,'en'),cards[0]);
 }
 return a;
}
test('local topic buttons, short questions, accents, unknown input and no execution vocabulary',()=>{
 assert.equal(ids.length,19);
 for(const lang of langs)for(const {id,label} of goals25(lang)){
   assert.equal(intent25(label),id,label);assert(label.length<=25);
 }
 for(const [id,...variants] of [
   ['brief','what now?','下一步？','¿Qué hago?'],
   ['moon','Can we depart for the Moon?','我们可以去月球吗？','¿Podemos salir hacia la Luna?'],
   ['gear','Which gear is holding?','哪个起落架锁定了？','¿Cuál pata del tren está bloqueada?'],
   ['heat','What happened to the cooling system?','冷却系统怎么了？','¿Qué pasó con la refrigeración?'],
   ['eva','What can I do from outside?','我在舱外能做什么？','¿Qué puedo hacer afuera?'],
   ['return','Can I come home?','我能回家吗？','¿Puedo volver a casa?'],
   ['history','Why are you calling me?','为什么呼叫我？','¿Por qué me llamas?'],
   ['radio','What did the tower say?','塔台说了什么？','¿Qué dice la torre?'],
   ['arrival','Hold short of 17C?','可以降落吗？','¿Está libre la pista?'],
   ['airlock','Where is the airlock?','气闸怎么样？','¿Está abierta la esclusa?'],
   ['suit','Check suit','看看航天服','¿Cómo está el traje?'],
   ['fuel','How much fuel?','还剩多少燃料？','¿Cuánto combustible queda?'],
   ['guard','Turn Guard off','关闭保护','Apaga Guard'],
   ['power','Check left bus','左母线供电','¿Hay energía?'],
   ['boost','T1 tanker','货运助推器','¿Dónde está la cisterna?'],
   ['service','Repair the tile','修复隔热瓦','Reparar la loseta'],
   ['hab','Is the habitat safe?','居住舱安全吗？','¿Cómo está el hábitat?'],
   ['crew','Who’s flying?','谁在驾驶','¿Quién pilota?'],
   ['trajectory','Show me the orbit','看看轨道','¿Cuál es la órbita?']
 ])for(const phrase of variants)assert.equal(intent25(phrase),id,phrase);
 for(const phrase of ['','🌊','__proto__','constructor','play music','<script>alert(1)</script>'.replace('alert','run'),null,{},'gear'.repeat(200)])
   assert.equal(intent25(phrase),'unknown');
 assert.equal(advise25({},'__proto__').id,'unknown');
});
test('no live readings from missing, replay, archived arrival or headset review sources',()=>{
 check(snapshot25());check(snapshot25({core:{s:{t:0}}}));
 let calls=0;
 for(const branch of [
   {cinema:{playing:true}},{replay:{playing:{}}},{autoland:{film:{on:true}}},{log25:{reel:{}}},
   {xr:{review:{active:true}}},{xr:{review:{player:{}}}},{recorder25:{dialog:{open:true}}},{blackbox:{dialog:{open:true}}},
   {walk:{v:{on:true,arrival:{clock:{playing:true}}}}},{moon21:{active:true,replayTime:-4}},
   {home24:{active:true,pass:{playing:true}}}
 ]){
   const a=snapshot25({...branch,core:{s:{t:0,prop:30000}},service25:{observation(){calls++;return {enabled:true}}}});
   assert.equal(a.mode,'review');assert.equal(a.live,false);assert(!a.flight&&!a.fuel);
   assert.equal(answer(a,'return').code,'review');check(a);
 }
 assert.equal(calls,0);
});
test('detached samples, missing channels, age checks and service information boundary',()=>{
 const o={schema:1,tick:100,fault:0,control:1,authority:1,gear:true,sensors:[true,true],feed:[280,279],
   battery:.9,cooling:1,online:[true,true],legs:[0,1,2].map(()=>({valid:true,pos:1,locked:true,state:0,force:80000})),
   heat:Array(8).fill(294),equipment:Array(8).fill(294),hurt:Array(8).fill(0)};
 const ctx={core:{s:{t:2,gear:1,auto:0,phase:5},systems:o},service25:{observation(){return {enabled:true,active:false,
    alert:1,tileReport:0,sensorReport:0,privateFault:'never disclose'}}}};
 const a=check(snapshot25(ctx));
 assert(!JSON.stringify(a).includes('never disclose'));
 assert.equal(answer(a,'gear').code,'gear.down');
 o.legs[0].state=5;o.legs[0].locked=false;o.legs[0].valid=false;
 const blind=check(snapshot25(ctx));
 assert.equal(blind.gear.legs[0],null);
 assert.equal(answer(blind,'gear').code,'gear.blind');
 assert.equal(answer(a,'gear').code,'gear.down');
 o.legs[0].valid=true;assert.equal(answer(check(snapshot25(ctx)),'gear').code,'gear.lost');
 o.legs[0].state=1;o.inhibit=1;assert.equal(answer(check(snapshot25(ctx)),'gear').code,'gear.limit');
 o.sensors=[false,false];o.fault=64;o.heat[2]=3000;
 const noSignal=check(snapshot25(ctx));assert(!noSignal.heat.zones.length);
 assert.equal(answer(noSignal,'heat').level,'unknown');
 ctx.core.s.t+=.02;
 const old=check(snapshot25(ctx));assert(!old.gear&&!old.power);assert.equal(answer(old,'gear').level,'unknown');
});
test('lunar Guard has its own clock, control, recovery proof and tank',()=>{
 for(const [guard,prop] of [[false,12500],[true,12500],[true,0]]){
   const s=create22({x:0,y:47,z:0,vy:-16,throttle:0,pilot:'manual',guard,prop});
   const ctx={core:{s:{t:1,prop:999},guard:{on:1,flying:1}},pilot22:{active:true,practice:true,s}};
   const first=check(snapshot25(ctx));assert.equal(first.fuel.prop,prop);
   assert.equal(answer(first,'guard').code,guard?'guard.armed':'guard.off');
   step22(s,{},.02);
   const before=structuredClone(s),a=check(snapshot25(ctx));assert.deepEqual(s,before);
   assert.equal(a.clock,'pilot');assert.equal(a.t,s.elapsed);
   assert.equal(answer(a,'guard').code,!guard?'guard.off':!prop?'guard.lost':'guard.taken');
   assert.equal(answer(a,'return').code,'pilot.practice');
   assert.equal(a.fuel.prop,s.prop);assert(!a.power);
 }
});
test('surface guidance follows position and suit stores, with no ship forecast applied',()=>{
 const s=create21('near'),ctx={moon21:{active:true,practice:true,s}};
 const a=check(snapshot25(ctx));assert.equal(a.eva.next,'cache');assert.equal(answer(a,'brief').code,'eva.cache');
 s.oxygen=.09;const low=check(snapshot25(ctx));assert.equal(answer(low,'brief').code,'eva.return');
 assert.equal(answer(low,'brief').level,'hold');
 assert.equal(answer(low,'fuel').level,'hold');
 assert.equal(answer(low,'gear').level,'unknown');
});
test('real housing controls, lock progress, power outage, leak, restored air and no cached forecasts',()=>{
 const station=new Station23(workshop23('near'));station.practice=true;
 const ctx={moon21:{active:true,practice:true,s:station.s,station}};
 const get=()=>{
   const prior=structuredClone(station.w),a=check(snapshot25(ctx));
   assert.deepEqual(station.w,prior);assert.equal(station.preview,null);return a;
 };
 const press=id=>{if(!station.panel)station.command('open');assert(station.command(id),id)};
 const run=ticks=>{for(let j=0;j<ticks;j++)station.advance({},.1)};
 const empty=get();assert(empty.hab.can.commission);assert.equal(answer(empty,'hab').code,'hab.empty');
 press('commission');assert.equal(answer(get(),'hab').code,'hab.work');
 run(84);assert(get().hab.can.enter);press('enter');run(14);
 const lock=get();assert.equal(answer(lock,'airlock').code,'hab.cycle');
 assert.equal(station.command('open'),true);assert.equal(station.command('trip'),false);press('trip');
 run(12);const outage=get();
 assert.equal(answer(outage,'airlock').code,'hab.power');assert.equal(outage.hab.cycleTime,lock.hab.cycleTime);
 press('trip');run(49);assert.equal(get().hab.where,'inside');
 assert.equal(station.command('open'),true);assert.equal(station.command('leak'),false);press('leak');
 assert.equal(answer(get(),'hab').code,'hab.leak');press('repair');run(2);
 assert.equal(get().hab.kits,0);assert.equal(answer(get(),'hab').code,'hab.safe');
});
test('the Ring pack has its own Guard and tether state. The home flyby never gives clearance',()=>{
 const o={active:true,grounded:false,fuel:2.8,air:600,charge:.75,line:20,snag:true,tension:160,heat:.2};
 const ctx={core:{s:{t:12}},walk:{v:{on:true,core:{o:{t:5,open:true,ground:1}},eva:{pack:{o},protect:true}}}};
 assert.equal(answer(check(snapshot25(ctx)),'guard').code,'pack.snag');
 o.snag=false;o.failed=true;assert.equal(answer(check(snapshot25(ctx)),'suit').code,'pack.failed');
 ctx.home24={active:true,area:{s:{time:12,location:'riviera'}}};
 assert.equal(answer(check(snapshot25(ctx)),'arrival').code,'district');
});
test('own slot protects 17C without claiming permission. A committed jet still blocks it',()=>{
 const f=field15('17C');
 function pose(along,height,right,auto){
   const siteE=f.e+along*f.sin+right*f.cos,siteN=f.n+along*f.cos-right*f.sin;
   return {siteE,siteN,siteU:height-(siteE**2+siteN**2)/(2*RE),auto,tas:360,phase:6,ringRange:9e6};
 }
 const own=pose(-65000,12000,8000,AUTO.return),far=pose(-110000,24000,0,AUTO.off);
 const airport=new AirportTraffic15();
 const sample=(t,s)=>{
   airport.sample(t,s);const old=airport.events(64),r=airport.runwayStatus();
   const a=check(snapshot25({core:{s:{...s,t}},traffic15:{enabled:true,airport}}));
   assert.deepEqual(airport.events(64),old);assert.deepEqual(airport.runwayStatus(),r);
   return a;
 };
 sample(0,far);const held=sample(1,own);assert(held.arrival.runway.blocked);
 assert.equal(answer(held,'arrival').code,'arrival.slot');
 airport.reset();sample(84,far);sample(210,own);
 const clash=sample(215,own);assert.equal(clash.arrival.runway.traffic,1510);
 assert.equal(answer(clash,'arrival').code,'arrival.conflict');assert.equal(answer(clash,'arrival').level,'hold');
 assert.equal(answer(clash,'radio').code,'radio');
 const old=check(snapshot25({core:{s:{...own,t:216}},traffic15:{enabled:true,airport}}));
 assert.equal(answer(old,'arrival').code,'arrival.stale');
});
test('real freight hold stays separate from tank quantity and confirmed delivery',()=>{
 const fleet=new Booster18();assert(fleet.request('tanker'));fleet.sample(0);fleet.sample(.02,{blocked:true});
 const ctx={core:{s:{t:.02,prop:4700},depot17:{stock:1200}},port17:{freight:{enabled:true,actors:fleet.actors}}};
 const a=check(snapshot25(ctx));assert.equal(a.boost.actors[0].delivered,0);assert.equal(a.fuel.prop,4700);
 assert.equal(answer(a,'boost').level,'hold');
});
test('history reads only accepted event labels from the current retained interval',()=>{
 const tape={enabled:true,last:203,count:3,eventStart:1,events:[
   {tick:199,type:'Takeover'},{tick:201,type:'Gear lock',detail:'not copied'},
   {tick:202,type:'Power'},{tick:204,type:'Impact'}]};
 const a=check(snapshot25({core:{s:{t:4.06}},blackbox:{tape}}));
 assert.deepEqual(a.history,[{t:4.02,kind:'Gear lock'},{t:4.04,kind:'Power'}]);
 assert.equal(answer(a,'history').code,'history');
});
test('inspection reports keep their own timestamps and discard stale and private fields',()=>{
 const record={tick:75,active:true,enabled:true,alert:1,tileReport:2,sensorReport:1,tileTick:60,sensorTick:71,lastTick:71};
 const ctx={core:{s:{t:1.5}},service25:{observation:()=>({...record,scenario:3,art:1})}};
 const a=check(snapshot25(ctx));assert.deepEqual(a.service,record);
 ctx.core.s.t+=.02;
 const stale=check(snapshot25(ctx));assert.equal(stale.service.alert,-1);
 assert.equal(stale.service.tileReport,0);assert.equal(stale.service.sensorReport,0);
 assert.equal(a.service.tileReport,2);
});
