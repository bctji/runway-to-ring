// Browser checks from the real controls. The page owns its camera,
// IndexedDB records and household. Never assign a pose or inject art.
import {chromium} from 'playwright';
import {graphicsArgs} from './graphics.mjs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {mkdirSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const dir=resolve(process.argv[2]||'proof/album'),file=process.argv[3]||'build-web/index.html',lang=process.argv[4]||'en';
const mobile=process.argv.includes('--phone'),flight=process.argv.includes('--flight'),circuit=process.argv.includes('--sonic');
const app=/^https?:/.test(file)?file:pathToFileURL(resolve(file)).href;
mkdirSync(dir,{recursive:true});
const browser=await chromium.launch({channel:'chrome',headless:true,args:graphicsArgs()});
const p=await browser.newPage({viewport:mobile?{width:390,height:830}:{width:1440,height:860},hasTouch:mobile});
p.setDefaultTimeout(100000);
const errors=[],report={lang,errors,shots:{},ok:false};
const save=()=>writeFileSync(resolve(dir,'album28.json'),JSON.stringify(report,null,2));
p.on('pageerror',e=>{errors.push(e.message);console.log(e.stack?.slice(0,520))});
p.on('console',m=>{if(m.type()==='error'&&!m.location().url.includes('favicon.ico')){errors.push(m.text().slice(0,280));console.log(errors.at(-1))}});
const wait=(fn,t=125000)=>p.waitForFunction(fn,null,{timeout:t,polling:60}),key=k=>p.keyboard.press(k);
const tap=async k=>{
 const btn=p.locator('[data-home24="'+k+'"]:visible').first();
 if(mobile)await btn.tap({timeout:14000});else await btn.click({timeout:14000})
};
const ready=()=>wait(()=>window.orbitSketch?.ctx?.home24?.active&&orbitSketch.state.whole&&
 !document.querySelector('#district24[aria-busy]')&&!orbitSketch.ctx.home24.album.opening);
const read=()=>p.evaluate(()=>{
 const c=orbitSketch.ctx,h=c.home24,a=h.album,d=c.ferry27,f=d.d,q=h.pass;
 const count=c.ring.open.sites24.stations.map(site=>{
   const m=site.detail?.picture28;return {id:site.id,print:m?.current?.id,actual:m?.mesh?.parent?.name}
 });
 return {t:c.core.s.t,lang:document.documentElement.lang,speed:d.rate,park:f?.handback,pass:q.playing,at:q.at,viewer:q.mode,
    contacts:q.shocks?.map(j=>[j.kind,j.arrival,j.routed]),inView:q.range,shot:q.pose?.at,loaded:a.current?.id,
    trigger:a.remaining,area:h.area.s.location,swim:h.area.swimming,x:h.area.p.x,paused:h.paused,mode:h.tab,page:a.page,
    book:a.book,shown:a.card?.id,print:count,alert:a.alert,heading:document.querySelector('#district24 h3').innerText,
    actor:f?.id,hash:c.core.hash(),prop:c.core.s.prop,guard:c.core.guard?.on,deck:c.core.deck.onDeck,
    tape:c.blackbox.list().length,tracks:q.items.length,framed:c.craft.group.visible,gl:c.renderer.getContext().getError(),
    width:document.documentElement.scrollWidth,w:innerWidth,lost:c.renderer.getContext().isContextLost(),screen:document.body.innerText.slice(0,620)}
});
const shot=async k=>{
 await p.waitForTimeout(190);const x=report.shots[k]=await read();save();
 console.log(k,x.t,x.at,x.book.serial,x.alert,x.area,x.mode,x.page,x.tracks,x.gl);
 await p.screenshot({path:resolve(dir,k+'.png')});
 assert(!x.lost&&!x.gl);assert.equal(x.w,x.width);assert.equal(x.lang,lang);assert.deepEqual(errors,[]);return x
};
const start=async q=>{await p.goto(app+'?'+q+'&lang='+lang+'&q=low&res=fixed');await ready()};
const done=async()=>{await p.waitForTimeout(120);await wait(()=>!orbitSketch.ctx.home24.album.busy,12000)};
async function album(){
 if(mobile)await tap('a28-open');else await key('g');
 await wait(()=>orbitSketch.ctx.home24.album.on,5500)
}
async function pictures(){
 await start('album');
 const empty=await shot('Open');
 assert.equal(empty.book.serial,0);
 await tap('a28-take');await wait(()=>orbitSketch.ctx.home24.album.photos.length===1,18000);await done();
 const first=await shot('Photo');assert(first.swim>.7&&first.shown);
 await album();await shot('Gallery');
 await tap('a28-enlarge');await shot('Full');await tap('a28-shrink');
 const download=p.waitForEvent('download',{timeout:12000});
 await tap('a28-export');const file=await download;
 assert.equal(file.suggestedFilename(),'Runway-to-Ring-'+first.shown+'.jpg');
 await file.saveAs(resolve(dir,'Original.jpg'));
 await tap('a28-title');await p.locator('.entry28 input').fill('Riviera 01');await p.locator('.entry28 button[type=submit]').click();await done();
 assert.equal((await read()).book.rows[0].name,'Riviera 01');
 await tap('a28-home');await done();const hung=await shot('Hung');
 assert.equal(hung.book.walls.homestead,first.shown);
 await tap('a28-preview');await wait(()=>!orbitSketch.ctx.home24.paused&&orbitSketch.ctx.home24.area.home,18000);
 const living=await shot('Brookhaven');assert.equal(living.print[0].print,first.shown);
 await p.reload();await ready();await wait(()=>!!orbitSketch.ctx.home24.album.card.id);
 const reopened=await shot('Restored');assert.equal(reopened.shown,first.shown);
 await tap('a28-hotel');await done();await tap('a28-preview');
 await wait(()=>!orbitSketch.ctx.home24.paused&&orbitSketch.ctx.home24.area.s.hotel.level==='suite',18000);
 const suite=await shot('Riviera');assert.equal(suite.print[1].print,first.shown);
 assert(!suite.book.walls.homestead&&!suite.print[0].print);
 await album();await tap('a28-erase');await shot('Remove');await tap('a28-cancel');
 const check=await read();assert.equal(check.book.rows.length,1);
 await tap('a28-erase');await tap('a28-confirm');await done();
 const removed=await shot('Returned');assert(!removed.print[1].print&&!removed.book.walls.riviera);
 assert.equal(removed.book.rows.length,0)
}
async function trip(){
 await start('homecoming='+(circuit?'sonic':'scenic'));
 const begin=await shot('Ready');
 assert.equal(begin.t,0);assert.equal(begin.deck,0);
 await tap('mission27');await wait(()=>orbitSketch.ctx.ferry27.airborne);
 await tap('mission27');await wait(()=>orbitSketch.ctx.ferry27.rate>1,6000);
 await wait(()=>orbitSketch.ctx.ferry27.rate===1||orbitSketch.ctx.ferry27.d.failed,300000);
 await key('l');await shot('Look');
 await wait(()=>orbitSketch.core.s.t>=orbitSketch.ctx.ferry27.spec.pass-.30);
 await key('c');await shot('Overhead');await done();
 await wait(()=>orbitSketch.ctx.home24.album.photos.length===1,10000);
 await wait(()=>orbitSketch.core.s.t>orbitSketch.ctx.ferry27.spec.end+.25);
 await key('e');
 if(circuit){
   await wait(()=>orbitSketch.ctx.ferry27.returns?.listening);
   await wait(()=>!orbitSketch.ctx.ferry27.returns);await key('e')
 }
 await wait(()=>orbitSketch.ctx.ferry27.settled,100000);
 await wait(()=>orbitSketch.ctx.home24.pass.items.length>0,22000);
 const parked=await shot('Parked');
 assert.equal(parked.park.hash,circuit?3166217585:2216954123);
 await album();await shot('Photograph');
 await tap('a28-archive');await shot('Recorder');
 await tap('a28-pin');await done();
 const kept=await shot('Kept');assert.equal(kept.book.rows.filter(r=>r.kind==='film').length,1);
 const row=kept.book.rows.find(r=>r.kind==='film');
 const removed=await p.evaluate(async key=>{
   // This browser has its own empty test profile. Remove only the arrival
   // just made here. The album must work with no archive underneath it.
   const c=orbitSketch.ctx;if(key!==c.ferry27.d.id+'-park')return false;
   await c.blackbox.forget(key);return c.blackbox.list().length===0
 },row.source);
 assert(removed);
 await start('album');await tap('a28-film');
 const restored=await shot('Cold');assert.equal(restored.tape,0);assert.equal(restored.deck,1);
 assert.equal(restored.book.rows.find(r=>r.kind==='film').id,row.id);
 if(circuit){
   const selected=await p.evaluate(()=>orbitSketch.ctx.home24.album.mark);
   if(selected!=='sonic')await tap('a28-mark');
 }
 await tap('a28-swim');await wait(()=>orbitSketch.ctx.home24.album.remaining);
 const armed=await shot('Cue');assert(!armed.pass&&armed.swim>.7);
 await key('b');await tap('homeTab');await tap('go-roof');
 await wait(()=>orbitSketch.ctx.home24.album.remaining?.seenDry,7000);
 await key('b');await tap('homeTab');await tap('go-pool');
 await wait(()=>orbitSketch.ctx.home24.pass.playing,8000);
 await key('l');const playing=await shot('Screening');
 assert.equal(playing.loaded,row.source);assert(!playing.trigger);
 await wait(()=>orbitSketch.ctx.home24.album.centre-orbitSketch.ctx.home24.pass.at<.5);
 const pass=await shot('Reprise');assert(pass.pass&&pass.framed&&pass.inView<(circuit?450:170));
 await p.waitForTimeout(1700);
 const heard=await shot('Sound');assert.equal(heard.contacts.length,circuit?2:0);
 await key('Space');const frozen=await shot('Held');await p.waitForTimeout(520);
 const later=await read();assert(later.t>frozen.t);assert.equal(later.at,frozen.at);
 await key('Space');await wait(()=>!orbitSketch.ctx.home24.pass.paused,4000);
 if(circuit){
   await wait(()=>orbitSketch.ctx.home24.pass.shocks.length>=6,220000);
   const late=await shot('Waves');assert.equal(late.contacts.length,6);
   for(const i of [0,2,4])assert(Math.abs(late.contacts[i+1][1]-late.contacts[i][1]-.38)<.001)
 }
 await album();await tap('a28-stop');await tap('a28-photo');await tap('a28-home');await done();await tap('a28-preview');
 await wait(()=>orbitSketch.ctx.home24.area.home&&!orbitSketch.ctx.home24.paused,15000);
 const house=await shot('Print');assert(house.print[0].print&&house.deck);
 assert.equal(house.tape,0);assert.equal(house.prop,restored.prop);
 await album();
 const exhibit=await shot('Linked');
 assert.equal(exhibit.book.rows.find(r=>r.kind==='photo').stamp,parked.actor);
 if(process.argv.includes('--compare')){
   await tap('m29-open');await shot('Door');
   await tap('m29-relive');await wait(()=>orbitSketch.ctx.mem29.viewer?.then,12000);
   const info=()=>p.evaluate(()=>{
     const v=orbitSketch.ctx.mem29.viewer,s=v.scene;
     return {at:v.at,print:s.mark,length:s.duration,poses:s.m.rows.filter(q=>q.craft).length,
       fleet:s.m.rows.at(-1).ships.length,ear:s.adapter.observer().ear,match:s.hasTrack,roll:s.track.id,
       live:orbitSketch.core.hash(),home:JSON.stringify(orbitSketch.ctx.home24.area.s),
       lens:s.m.lens,heading:s.pos.yaw,source:s.m.event,contacts:s.past.shocks?.length}
   });
   const old=report.history=await info();
   assert.ok(old.match&&old.print>=5.5&&old.poses>6);
   assert.equal(old.roll,row.source);assert.equal(old.fleet,2);
   await tap('m29-mark');const then=await shot('Then');
   assert.ok(then.framed);await tap('m29-toggle');await shot('Now');
   const present=await info();assert.equal(present.live,old.live);assert.equal(present.home,old.home);
   assert.deepEqual(present.ear,old.ear);await tap('m29-restart');
   await wait(()=>{const v=orbitSketch.ctx.mem29.viewer;return v&&v.at>v.scene.mark+1.8},25000);
   const last=await info();report.shocks29=last.contacts;
   if(circuit)assert.ok(last.contacts>=2);
   await tap('m29-leave');await tap('m29-back');assert.equal((await read()).hash,exhibit.hash)
 }
 await tap('a28-revisit');await wait(()=>orbitSketch.ctx.home24.album.showing,12000);
 const returned=await shot('Moment');
 assert.equal(returned.loaded,row.source);assert(returned.swim>.75);
 await wait(()=>orbitSketch.ctx.home24.album.centre-orbitSketch.ctx.home24.pass.at<.24);
 const recreated=await shot('Recreated');
 assert.ok(recreated.framed&&recreated.inView<(circuit?440:175));
 assert.equal(recreated.prop,restored.prop);assert.equal(recreated.tape,0);
 await album();await tap('a28-stop');await tap('a28-photo');await tap('a28-preview');
 await wait(()=>orbitSketch.ctx.home24.area.home&&!orbitSketch.ctx.home24.paused);
 await album();await tap('a28-film');await tap('a28-mode');await tap('a28-play');
 await wait(()=>orbitSketch.ctx.home24.album.showing,12000);
 const local=await shot('Local');assert(local.viewer==='local'&&local.deck&&local.tape===0);
}
try{
 if(flight)await trip();else await pictures();
 assert.deepEqual(errors,[]);report.ok=true;save();console.log('PASS album',lang,flight,circuit)
}catch(e){
 report.failure=String(e.stack||e).slice(0,750);console.log('FAIL',report.failure);console.log(await read().catch(()=>null));save();
 await p.screenshot({path:resolve(dir,'Issue.png')}).catch(()=>{});process.exitCode=1
}finally{await browser.close()}
