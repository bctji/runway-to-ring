// Run with a disposable Chrome profile. All control transfers, steering,
// braking and shutter actions use the shipped UI. No flight or save edits.
import {chromium} from 'playwright';
import {graphicsArgs} from './graphics.mjs';
import {mkdirSync,writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
const dir=resolve(process.argv[2]||'proof/pilot-resume30');
const file=process.argv[3]||'build-web/index.html';
const url=/^https?:/.test(file)?file:pathToFileURL(resolve(file)).href;
const lang=process.argv[4]||'en';
mkdirSync(dir,{recursive:true});
const guardCase=process.argv.includes('--guard');
const result={ok:false,guardCase,lang,shots:{},errors:[]};
const save=()=>writeFileSync(resolve(dir,guardCase?'pilot-guard30.json':'pilot-resume30.json'),JSON.stringify(result,null,2));
const b=await chromium.launch({headless:true,channel:'chrome',args:graphicsArgs()});
const p=await b.newPage({viewport:{width:1360,height:820}});
p.setDefaultTimeout(95000);
p.on('pageerror',e=>{result.errors.push(e.stack?.slice(0,600)||e.message);console.log(result.errors.at(-1))});
p.on('console',m=>{if(m.type()==='error'&&!/favicon.ico/.test(m.location().url)){
 result.errors.push(m.text().slice(0,600));console.log(result.errors.at(-1))
}});
const wait=(fn,t=130000)=>p.waitForFunction(fn,null,{timeout:t,polling:55});
const key=k=>p.keyboard.press(k);
const tap=(id,home=false)=>p.locator('[data-'+(home?'home24':'pilot30')+'="'+id+'"]:visible').first().click({timeout:23000});
const home=id=>tap(id,true);
const open=async start=>{
 await p.goto(url+'?'+start+'&lang='+lang+'&q=low&res=fixed');
 await wait(()=>window.orbitSketch?.state.whole&&orbitSketch.ctx.home24?.active&&
    !orbitSketch.ctx.home24.album.opening&&!document.querySelector('#district24[aria-busy]'))
};
const settled=()=>wait(()=>{
 const c=orbitSketch.ctx,f=c.ferry27,p=f.branch.pilot;
 return p.active&&p.ready&&p.paused&&!f.rebuilding&&!c.home24.active&&document.querySelector('#sortie30')
});
const read=()=>p.evaluate(()=>{
 const c=orbitSketch.ctx,h=c.home24,f=c.ferry27,p=f.branch.pilot,a=c.core;
 const keys=['runway-to-ring.dispatch.v27','runway-to-ring.home.v24'];
 return {id:f.d?.id,hash:a.hash(),tick:Math.round(a.s.t*50),prop:a.s.prop,stock:a.depot17.stock,
   hull:a.m._oc_systems_hash(),sas:a.s.sas,auto:a.s.auto,guard:a.guard.on,gear:a.s.gear,
   damage:a.systems.maxDamage,contact:a.s.onGround,speed:a.s.tas,crashed:a.s.crashed,
   viewer:h.active,homePause:h.paused,wet:h.area.swimming,feet:h.area.p,feed:f.feed,
   pilot:p.active?.id,at:p.at,shot:p.shot,attempt:p.attempt,ready:p.ready,paused:p.paused,
   status:p.status,summary:p.ready?p.summary():null,guardTrial:p.guardTrial,guardEngaged:a.guard.flying,
   previous:p.previous,issue:p.issue||f.reason,events:p.events,serial:p.active?.serial,altitude:a.s.alt,vs:a.s.vs,
   stick:{...c.input.hands},view:c.VIEWS[c.state.view],photos:h.album.photos.map(t=>t.id),
   original:keys.map(k=>localStorage.getItem(k)),clips:c.blackbox.list().map(q=>q.id),recorder:!!c.core.recorder,
   gl:c.renderer.getContext().getError(),lost:c.renderer.getContext().isContextLost(),lang:document.documentElement.lang,
   options:[...document.querySelectorAll('[data-home24],[data-pilot30]')].filter(el=>el.offsetWidth>0).map(k=>k.dataset.home24||k.dataset.pilot30)}
});
let original;
const shot=async id=>{
 await p.waitForTimeout(230);
 const q=await read();
 if(!original)original=q.original;
 assert.deepEqual(q.original,original,'regular save differs at '+id);delete q.original;
 result.shots[id]=q;save();
 await p.screenshot({path:resolve(dir,id+'.png')});
 console.log(id,q.tick,q.hash,q.status,q.attempt,q.serial,q.issue,q.stick.throttle,q.stick.brake);
 assert.equal(q.lang,lang);assert.ok(!q.lost&&!q.gl);assert.deepEqual(result.errors,[]);
 return q
};
const same=(a,b)=>{
 for(const k of ['id','hash','tick','prop','stock','hull','sas','guard','auto','gear','speed','contact','damage','crashed'])
   assert.equal(a[k],b[k],k)
};
const reload=async()=>{
 await open('memories');
 await home('m29-slots');await home('p30-pilots');await home('p30-resume');await settled()
};
try{
 await open('homecoming=scenic');
 await home('mission27');
 if(guardCase){
   await wait(()=>orbitSketch.ctx.ferry27.airborne&&orbitSketch.core.s.t>.1);
   await key('.');await wait(()=>orbitSketch.core.s.t>=49);
   await key(',');await wait(()=>orbitSketch.ctx.ferry27.rate===1&&orbitSketch.core.s.t>=57)
 }else await wait(()=>orbitSketch.ctx.ferry27.airborne&&orbitSketch.core.s.t>=17);
 await key('c');
 await wait(()=>orbitSketch.ctx.home24.album.photos.length===1&&!orbitSketch.ctx.home24.album.busy);
 await key('g');await home('m29-open');await home('p30-pilot');await home(guardCase?'p30-at-near':'p30-at-launch');
 const pool=await shot('Original');
 assert.ok(pool.wet>.6&&pool.viewer&&pool.homePause&&pool.auto);
 await home('p30-start');await settled();
 const seat=await shot('Handoff');
 if(guardCase)await guardTrial(seat,pool);
 else{
 assert.equal(seat.tick,0);assert.ok(!seat.auto&&seat.guard===1&&seat.stick.brake===1&&seat.stick.gear);
 assert.equal(seat.view,'cockpit');assert(!seat.recorder);assert.equal(seat.attempt,1);
 await tap('fly');await wait(()=>!orbitSketch.ctx.ferry27.branch.pilot.paused);
 await key('b');await key('z');
 await wait(()=>orbitSketch.core.s.tas>25&&orbitSketch.core.s.t>=3.4,20000);
 await key('Escape');await settled();
 const saved=await shot('Rolling');assert.ok(saved.tick<saved.shot&&saved.speed>25);
 assert.equal(saved.stick.throttle,1);assert.equal(saved.stick.brake,0);
 await reload();
 const back=await shot('Reload');same(back,saved);
 assert.equal(saved.pilot,back.pilot);assert.equal(back.stick.throttle,1);
 assert.equal(back.stick.brake,0);assert.ok(back.serial>saved.serial);
 await key('Enter');await wait(()=>!orbitSketch.ctx.ferry27.branch.pilot.paused);
 await key('Shift+g');await wait(()=>!orbitSketch.core.guard.on,5500);
 await wait(()=>orbitSketch.core.s.t>=6.1,11000);
 for(const k of ['e','d','w'])await p.keyboard.down(k);
 try{await wait(()=>orbitSketch.ctx.ferry27.branch.pilot.status==='crashed',18000)}
 finally{for(const k of ['w','d','e'])await p.keyboard.up(k)}
 const before=await shot('Impact');
 assert.ok(before.crashed&&before.tick<before.shot&&before.paused);
 assert.deepEqual(before.photos,seat.photos);
 assert.equal(before.events.at(-1).kind,'impact');
 await reload();const cold=await shot('Review');same(cold,before);
 assert.deepEqual(before.events,cold.events);assert.equal(cold.status,'crashed');
 await tap('recover');await tap('retry-5');await tap('confirm');
 await wait(()=>orbitSketch.ctx.ferry27.branch.pilot.attempt===2);await settled();
 const start=await shot('Earlier');
 assert.equal(start.tick,cold.tick-250);assert.equal(start.previous.hash,cold.hash);
 assert.ok(!start.crashed&&start.status==='flying');
 if(!start.guard)await tap('guard');
 await tap('fly');await wait(()=>!orbitSketch.ctx.ferry27.branch.pilot.paused);
 await key('x');await key('b');
 await p.waitForFunction(t=>orbitSketch.ctx.ferry27.branch.pilot.tick>=t,cold.tick+4,{timeout:25000});
 await key('Escape');await settled();
 const safe=await shot('Different');
 assert.ok(!safe.crashed&&safe.guard===1&&safe.status==='flying'&&safe.speed<cold.speed);
 assert.notEqual(safe.hash,cold.hash);assert.deepEqual(safe.photos,seat.photos);
 await tap('return');
 await wait(()=>{
   const c=orbitSketch.ctx;
   return !c.ferry27.branch.active&&c.ferry27.loaded&&!c.ferry27.rebuilding&&c.home24.active&&c.home24.paused
 });
 const returned=await shot('Returned');same(pool,returned);
 assert.deepEqual(pool.feet,returned.feet);assert.deepEqual(pool.photos,returned.photos);
 assert.deepEqual(pool.clips,returned.clips);assert.equal(pool.recorder,returned.recorder);
 result.unchanged=true;
 await key('b');await p.waitForFunction(t=>orbitSketch.core.s.t*50>t+12,pool.tick,{timeout:7000});
 result.ok=true;save();console.log('PASS pilot cold reload, pre-photo crash, retry and unchanged parent',lang)
 }
}catch(e){
 const q=await read().catch(()=>null);
 if(q)delete q.original;
 result.last=q;result.failure=String(e.stack||e).slice(0,700);save();
 console.error(result.failure,q?.options,q?.issue);
 await p.screenshot({path:resolve(dir,'Issue.png'),timeout:7500}).catch(()=>{});process.exitCode=1
}finally{await b.close()}

async function guardTrial(seat,pool){
 assert.ok(seat.tick===2350&&seat.tick===seat.at,'Expected the 47 s handover from a photo at 57 s');
 assert.equal(seat.auto,0);assert.equal(seat.guard,1);assert.ok(!seat.contact);
 await tap('guard');await wait(()=>!orbitSketch.core.guard.on,7500);
 await tap('cut');await wait(()=>orbitSketch.ctx.input.hands.throttle===0,7500);
 await shot('Setup');
 await tap('fly');await wait(()=>!orbitSketch.ctx.ferry27.branch.pilot.paused,7500);
 await p.keyboard.down('w');
 try{
   await wait(()=>orbitSketch.core.s.vs< -35||orbitSketch.ctx.ferry27.branch.pilot.done,16000);
   await shot('Descent');
   await wait(()=>orbitSketch.ctx.ferry27.branch.pilot.status==='crashed',17000)
 }finally{await p.keyboard.up('w')}
 const crash=await shot('Impact');
 assert.equal(crash.guard,0);assert.equal(crash.summary.guardCount,0);assert.ok(crash.tick<seat.shot);
 assert.deepEqual(crash.photos,seat.photos);assert.ok(crash.crashed);
 await tap('recover');await shot('Recovery');await tap('armed-5');
 await shot('Confirm');await tap('confirm');
 await wait(()=>orbitSketch.ctx.ferry27.branch.pilot.attempt===2);
 await settled();
 const guarded=await shot('Guard');
 assert.deepEqual(guarded.previous,crash.summary);
 assert.deepEqual(guarded.guardTrial,{from:crash.tick-250,target:crash.tick,at:crash.tick,armed:true,wasArmed:false});
 assert.equal(guarded.tick,crash.tick);assert.notEqual(guarded.hash,crash.hash);
 assert.equal(guarded.status,'flying');assert.ok(guarded.guard&&guarded.guardEngaged);
 assert.ok(guarded.summary.guardCount>0&&guarded.events.some(e=>e.kind==='guard'));
 assert.ok(guarded.summary.burn>crash.summary.burn);assert(!guarded.crashed);
 await reload();const cold=await shot('ColdGuard');same(cold,guarded);
 assert.deepEqual(cold.summary,guarded.summary);assert.deepEqual(cold.guardTrial,guarded.guardTrial);
 assert.deepEqual(cold.previous,guarded.previous);assert.deepEqual(cold.events,guarded.events);
 await tap('return');await wait(()=>{
   const c=orbitSketch.ctx;
   return !c.ferry27.branch.active&&c.ferry27.loaded&&!c.ferry27.rebuilding&&c.home24.active&&c.home24.paused
 });
 const back=await shot('Returned');same(back,pool);
 assert.deepEqual(pool.photos,back.photos);assert.deepEqual(pool.clips,back.clips);
 result.unchanged=true;result.ok=true;save();
 console.log('PASS cockpit loss, controlled Guard comparison, cold recovery and unchanged swimmer',lang)
}
