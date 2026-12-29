// One real scenic dispatch and two different photographs made by the game.
// Drive only the public controls. State reads verify the branch boundaries.
import {chromium} from 'playwright';
import {graphicsArgs} from './graphics.mjs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {mkdirSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const dir=resolve(process.argv[2]||'proof/pilot30'),file=process.argv[3]||'build-web/index.html',lang=process.argv[4]||'en';
const url=/^https:/.test(file)?file:pathToFileURL(resolve(file)).href;
const route=process.argv.includes('--sonic')?'sonic':'scenic';
const short=process.argv.includes('--short');
mkdirSync(dir,{recursive:true});
const report={lang,route,short,shots:{},errors:[],ok:false},errors=report.errors;
const save=()=>writeFileSync(resolve(dir,'loop30.json'),JSON.stringify(report,null,2));
const browser=await chromium.launch({headless:true,channel:'chrome',args:graphicsArgs()});
const page=await browser.newPage({viewport:{width:1440,height:864},deviceScaleFactor:1});
page.setDefaultTimeout(30000);
page.on('pageerror',e=>{errors.push(String(e.stack||e).slice(0,650));console.log(errors.at(-1))});
page.on('console',m=>{if(m.type()==='error'&&!m.location().url.includes('favicon.ico')){errors.push(m.text().slice(0,410));console.log(errors.at(-1))}});
const wait=(fn,t=120000)=>page.waitForFunction(fn,null,{timeout:t,polling:'raf'});
const key=k=>page.keyboard.press(k);
const click=(k,scope='home24')=>page.locator('[data-'+scope+'="'+k+'"]:visible').first().click({timeout:18000});
const fly=k=>click(k,'pilot30');
const frames=n=>page.evaluate(n=>new Promise(ok=>{function f(){if(--n<=0)ok();else requestAnimationFrame(f)}requestAnimationFrame(f)}),n);
const state=()=>page.evaluate(()=>{
 const {ctx:c,core}=orbitSketch,h=c.home24,a=h.album,m=c.mem29,v=m.viewer,f=c.ferry27,p=f.branch.pilot;
 const r=c.pilotHost30.camera,g=c.renderer.getContext(),d=core.deck;
 return {time:core.s.t,hash:core.hash(),flight:f.d?.id,lang:document.documentElement.lang,
   gear:core.s.gear,stored:core.depot17.stock,guard:core.guard.on,prop:core.s.prop,sas:core.s.sas,auto:core.s.auto,
   agl:d.height,arc:d.sectorS,tick:p.tick,paused:p.paused,ready:p.ready,status:p.status,issue:p.issue||f.reason||c.gallery30.issue||c.pilotHost30.note||m.issue,
   at:p.at,shot:p.shot,controls:{...c.input.hands},page:c.gallery30.page,seat:c.pilotHost30.page,tab:h.tab,
   original:h.active&&h.area?.s.location,wet:h.area?.swimming,live:h.active&&!h.paused,
   points:c.gallery30.points,flightID:p.active?.id,photos:a.photos.map(q=>({id:q.id,name:q.name,stamp:q.stamp,pair:q.pair30})),
   walls:a.book.walls,photoID:a.card.id,error:r?.error,samples:r?.recorder?.sampleCount,framed:r?.inFrame,slot:p.active?.name,
   replay:v&&{origin:v.scene.source30,camera:v.scene.camera30,active:v.scene.valid30,count:v.scene.count30,at:v.at,
      time:v.scene.mark,length:v.scene.duration,covered:v.scene.covered30,playing:v.playing,rate:v.rate30,then:v.then},
   triangles:c.renderer.info.render.triangles,gl:g.getError(),lost:g.isContextLost(),
   width:innerWidth,scroll:document.documentElement.scrollWidth,
   visible:Array.from(document.querySelectorAll('[data-home24],[data-pilot30]')).filter(x=>x.offsetWidth>0).map(x=>x.dataset.home24||x.dataset.pilot30)}
});
const snap=async name=>{
 await frames(3);const s=report.shots[name]=await state();save();
 console.log(name,s.tick,s.status,s.ready,s.issue,s.error,s.samples,s.replay?.origin,s.replay?.camera);
 await page.screenshot({path:resolve(dir,name+'.png'),timeout:18000});
 assert.equal(s.gl,0);assert(!s.lost);assert.equal(s.width,s.scroll);assert.equal(s.lang,lang);assert.deepEqual(errors,[]);
 return s
};
const protectedData=()=>page.evaluate(()=>['runway-to-ring.dispatch.v27','runway-to-ring.home.v24'].map(k=>localStorage.getItem(k)));
const prints=async()=>{
 const data=await page.evaluate(async()=>{
   const a=orbitSketch.ctx.home24.album;
   return Promise.all(a.photos.slice(0,2).map(async q=>{
      const blob=await a.library.read(q.id),m=await a.library.memory(q.id),b=await createImageBitmap(blob);
      const {width:w,height:h}=b;b.close();
      const raw=await new Promise((ok,bad)=>{const r=new FileReader();r.onload=()=>ok(r.result);r.onerror=bad;r.readAsDataURL(blob)});
      const last=m.rows.at(-1);
      return {id:q.id,raw,w,h,t:m.t,lens:m.lens,observer:last.s.p,clock:last.clock,
        physical:last.craft?.at,source:m.alternate30?.source,start:m.alternate30?.start,
        count:m.alternate30?.count,eye:q.eye,framed:q.pair30?.framed}
   }))
 });
 assert.equal(data.length,2);const [manual,origin]=data;
 const jpeg=q=>Buffer.from(q.raw.split(',')[1],'base64');
 for(const k of ['w','h','observer','lens','t','clock','eye'])assert.deepEqual(manual[k],origin[k],k);
 assert.equal(manual.source,origin.id);
 assert.notDeepEqual(jpeg(manual),jpeg(origin));
 assert.notDeepEqual(manual.physical,origin.physical);
 writeFileSync(resolve(dir,'Crew.jpg'),jpeg(origin));writeFileSync(resolve(dir,'Pilot.jpg'),jpeg(manual));
 data.forEach(r=>delete r.raw);report.plates=data;save()
};
async function albumReady(){
 await wait(()=>window.orbitSketch?.state.whole&&orbitSketch.ctx.home24?.active&&!orbitSketch.ctx.home24.album.opening&&
  !document.querySelector('#district24[aria-busy]'),160000)
}
try{
 await page.goto(url+'?homecoming='+route+'&lang='+lang+'&q='+(process.argv.includes('--low')?'low':'medium')+'&res=fixed');
 await albumReady();await wait(()=>orbitSketch.ctx.home24.area.s.time>.15);
 await click('mission27');await wait(()=>orbitSketch.ctx.ferry27.airborne);
 await click('mission27');await wait(()=>orbitSketch.ctx.ferry27.rate>1);
 await wait(()=>orbitSketch.ctx.ferry27.rate===1||orbitSketch.ctx.ferry27.d.failed,400000);
 await key('l');await wait(()=>orbitSketch.core.s.t>=orbitSketch.ctx.ferry27.spec.pass-.33);
 await key('c');await wait(()=>orbitSketch.ctx.home24.album.photos.length===1&&!orbitSketch.ctx.home24.album.busy,15000);
 await key('g');await click('m29-open');await snap('Door');
 await click('p30-pilot');const base=await snap('Choice'),parent=await protectedData();
 assert.ok(base.points.some(q=>q.key==='near')&&base.points.some(q=>q.key==='launch'));
 if(process.argv.includes('--name')){
   await click('p30-type');const edit=page.locator('input[data-edit28]:visible');
   await edit.fill('Over the orange parasol');await edit.press('Enter')
 }
 await click('p30-start');await wait(()=>orbitSketch.ctx.ferry27.branch.pilot.ready||orbitSketch.ctx.ferry27.d?.failed);
 const start=await snap('Handoff');
 assert.ok(start.ready&&start.paused&&start.tick===start.at&&start.shot-start.tick>=500);
 assert.notEqual(start.flight,base.flight);assert.equal(start.auto,0);assert.ok(start.guard);
 assert.deepEqual(await protectedData(),parent);
 await fly('fly');await wait(()=>!orbitSketch.ctx.ferry27.branch.pilot.paused,8000);
 await page.keyboard.down('=');
 try{await page.waitForFunction(t=>orbitSketch.core.s.t*50>=t+12,start.tick,{timeout:5500})}finally{await page.keyboard.up('=')}
 const active=await snap('Cockpit');assert.ok(active.tick>start.tick&&!active.paused);
 if(active.controls.throttle>.54){
   await page.keyboard.down('-');
   try{await wait(()=>orbitSketch.ctx.input.hands.throttle<=.52,1600)}finally{await page.keyboard.up('-')}
 }
 await key('v');await snap('Manual');
 await wait(()=>{const q=orbitSketch.ctx.pilotHost30;return q.camera.available||q.camera.error||q.p.done},40000);
 const exposed=await snap('Exposure');assert.equal(exposed.photos.length,2);
 assert.equal(exposed.photos[0].pair.tick,start.shot);assert.ok(exposed.samples>20);
 await page.waitForTimeout(1300);
 if(!(await state()).paused)await key('Escape');
 await wait(()=>orbitSketch.ctx.pilotHost30.p.paused&&!orbitSketch.ctx.pilotHost30.camera.pending,10000);
 await snap('Saved');await fly('results');await snap('Report');await fly('recover');await snap('Recovery');
 await prints();assert.deepEqual(await protectedData(),parent);
 await fly('compare');await wait(()=>orbitSketch.ctx.gallery30.page==='pair'&&orbitSketch.ctx.home24.paused,170000);
 await wait(()=>orbitSketch.ctx.gallery30.images.size>=2,8000);
 const pair=await snap('Pair');assert.equal(pair.tick,base.tick);assert.equal(pair.hash,base.hash);
 assert.deepEqual(await protectedData(),parent);
 await click(process.argv.includes('--together')?'p30-diptych':'p30-hang');await click('p30-confirm');await wait(()=>!orbitSketch.ctx.home24.album.busy);
 const wall=await snap('Mounted');assert.equal(wall.walls.homestead,base.photoID);assert.equal(wall.walls.riviera,pair.photos[0].id);
 await click('p30-replay');await wait(()=>orbitSketch.ctx.mem29.viewer?.scene.valid30,16000);
 await click('m29-mark');const at=await snap('AtShutter');assert.equal(at.replay.at,at.replay.time);
 await click('p30-source');const both=await snap('Reference');assert.equal(both.replay.origin,'both');
 await click('p30-source');const old=await snap('Original');assert.equal(old.replay.origin,'original');
 await click('p30-source');await click('p30-prev');const step=await snap('Step');assert(Math.abs(step.replay.at-at.replay.at+.02)<1e-6);
 await click('p30-next');await click('p30-speed');assert.equal((await state()).replay.rate,.5);
 if(!short){
   for(const camera of ['pool','home','gateway','chase','cockpit','photo']){
     await click('p30-camera');const q=await snap('Watch-'+camera);assert.equal(q.replay.camera,camera)
   }
 }
 await click('m29-leave');await click('m29-back');
 await wait(()=>orbitSketch.ctx.home24.album.on);
 // The original is still inbound. Preserve its real gate, finish that flight
 // and only move the visitor once the tower releases the pad.
 assert(await page.locator('[data-home24="a28-preview"]:visible').first().isDisabled());
 assert.deepEqual(await protectedData(),parent);
 await key('b');await wait(()=>orbitSketch.core.s.t>orbitSketch.ctx.ferry27.spec.end+.25);
 await key('e');
 if(route==='sonic'){
   await wait(()=>orbitSketch.ctx.ferry27.returns?.listening);
   await wait(()=>!orbitSketch.ctx.ferry27.returns);await key('e')
 }
 await wait(()=>orbitSketch.ctx.ferry27.settled||orbitSketch.ctx.ferry27.d.failed);
 const receipt=await page.evaluate(()=>orbitSketch.ctx.ferry27.d.handback);
 assert.equal(receipt.hash,route==='sonic'?3166217585:2216954123);
 report.park=receipt;
 await key('g');await wait(()=>orbitSketch.ctx.home24.album.on);
 await click('a28-preview');await wait(()=>orbitSketch.ctx.home24.album.nearby);
 const print=await snap('Suite');assert.equal(print.original,'riviera');
 await key('g');await click('m29-open');await click('p30-timeline');await snap('Timeline');
 if(process.argv.includes('--together')){
   await click('p30-item1');await click('m29-back');await click('a28-preview');
   await wait(()=>orbitSketch.ctx.home24.area.home&&!!orbitSketch.ctx.home24.album.nearby);
   await snap('BothAtHome');
   const art=await page.evaluate(()=>orbitSketch.ctx.ring.open.sites24.stations.find(s=>s.id==='homestead').detail.picture28?.current);
   assert.equal(art.id,base.photoID);assert.equal(art.second.id,pair.photos[0].id)
 }
 await page.goto(url+'?home=pc&lang='+lang+'&q=low&res=fixed');await albumReady();
 if(!await page.evaluate(()=>orbitSketch.ctx.home24.area.pc))await key('e');
 await snap('Desktop');await key('ArrowDown');await key('Enter');await snap('Computer');
 await key('t');await wait(()=>orbitSketch.ctx.gallery30.page==='timeline');
 const pc=await snap('ComputerTimeline');assert.equal(pc.photos.length,2);
 await click('p30-item0');await click('p30-pair');await snap('ColdPair');
 await click('p30-replay');await wait(()=>orbitSketch.ctx.mem29.viewer?.scene.valid30,10000);
 await click('m29-mark');await click('p30-source');await snap('ColdReference');
 report.ok=true;save();console.log('PASS manual flight, matched exposure, return, pair, frame step, wall and computer')
}catch(e){
 report.failure=String(e.stack||e).slice(0,1100);report.last=await state().catch(()=>null);
 console.log(report.failure,JSON.stringify(report.last)?.slice(-1470),errors.slice(-2));save();
 await page.screenshot({path:resolve(dir,'Issue.png'),timeout:9000}).catch(()=>{});process.exitCode=1
}finally{await browser.close()}
