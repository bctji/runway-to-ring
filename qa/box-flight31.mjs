// Real controls from an ordinary Black Box timeline. No gameplay instrumentation
// beyond read-only measurements. Keep the capture profile separate from the user.
import {chromium} from 'playwright';
import {graphicsArgs} from './graphics.mjs';
import {strict as assert} from 'node:assert';
import {mkdirSync,writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';

const dest=resolve(process.argv[2]||'proof/flight31'),file=process.argv[3]||'play/runway-to-ring.html';
const lang=process.argv[4]||'en',impact=process.argv.includes('--impact'),crew=process.argv.includes('--crew');
const scene=process.argv.find(p=>p.startsWith('--scene='))?.slice(8)||(impact?'aerobatics':'approach');
const base=/^https:/.test(file)?file:pathToFileURL(resolve(file)).href;
const url=base+'?scene='+scene+'&lang='+lang+'&q='+(process.argv.includes('--low')?'low':'medium')+'&res=fixed';
const data={ok:false,lang,impact,crew,scene,shots:{},errors:[]};
mkdirSync(dest,{recursive:true});
const save=()=>writeFileSync(resolve(dest,'box-flight31.json'),JSON.stringify(data,null,2));
const browser=await chromium.launch({channel:'chrome',headless:true,args:graphicsArgs()});
const page=await browser.newPage({viewport:{width:1440,height:864}});
page.on('console',m=>{if(m.type()==='error'&&!m.location().url.endsWith('/favicon.ico'))data.errors.push(m.text().slice(0,400))});
page.on('pageerror',err=>data.errors.push(err.message));
const wait=(fn,timeout=90000)=>page.waitForFunction(fn,null,{timeout,polling:'raf'});
const key=k=>page.keyboard.press(k);
const btn=k=>page.locator('[data-box31="'+k+'"]:visible').first();
const frame=()=>page.evaluate(()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(()=>ok()))));
const click=async k=>{await btn(k).click({timeout:12000});await frame();await wait(()=>!orbitSketch.ctx.box31.busy)};
const state=()=>page.evaluate(()=>{
 const {ctx:c,core:a}=orbitSketch,b=c.box31,t=c.blackbox.tape,q=b.take;
 return {at:Math.round(a.s.t*50),fuel:a.s.prop,hash:a.hash(),hull:a.m._oc_systems_hash(),auto:a.s.auto,armed:a.guard.on,
   s:[a.s.siteE,a.s.siteN,a.s.siteU,a.s.qw,a.s.qx,a.s.qy,a.s.qz,a.s.tas,a.s.prop,a.s.gear],
   tick:b.tick,page:b.active&&b.view().page,notice:b.notice,problem:b.problem,active:b.active,busy:b.busy,paused:b.paused,
   source:b.row?.id,branch:q?.id,kind:q?.kind,mode:q?.status,sep:b.separation(),ghost:b.ghost?.mesh?.visible,
   pilot:q?.path?.report(),tape:[t.flight,t.last,t.count,t.sealed],gl:c.renderer.getContext().getError()}
});
async function shot(name){
 await frame();const s=data.shots[name]=await state();save();
 console.log(name,s.page,s.kind,s.at,s.tick,s.hash,s.sep,s.notice,s.problem||'');
 assert.equal(s.gl,0);assert.deepEqual(data.errors,[]);
 await page.screenshot({path:resolve(dest,name+'.png')});return s
}
const select=async t=>{await btn('seek').evaluate((e,t)=>{
 e.value=String(t);for(const kind of ['input','change'])e.dispatchEvent(new Event(kind,{bubbles:true}))
},t);await frame();assert.equal((await state()).tick,t)};
try{
 page.setDefaultTimeout(150000);await page.goto(url,{waitUntil:'domcontentloaded'});
 await wait(()=>window.orbitSketch?.state.whole&&orbitSketch.ctx.blackbox.tape.count>8&&!orbitSketch.state.held,180000);
 if(impact){
   if(await page.evaluate(()=>orbitSketch.core.s.auto))await key('Space');
   if(await page.evaluate(()=>orbitSketch.core.guard.on))await key('Shift+g');
   await wait(()=>!orbitSketch.core.s.auto&&!orbitSketch.core.guard.on,8000);
   await key('x');await page.keyboard.down('w');
   try{await wait(()=>orbitSketch.ctx.blackbox.tape.sealed,115000)}
   finally{await page.keyboard.up('w')}
   await wait(()=>orbitSketch.ctx.blackbox.list().length>0);await shot('Impact')
 }else{
   await wait(()=>orbitSketch.ctx.blackbox.tape.count>660,120000);
   await shot('Approach')
 }
 await key('Shift+k');await page.locator('#rec08[open]').waitFor({timeout:8000});
 const base=await shot('BlackBox');
 // Open the embedded report, scrub one exact 50 Hz sample and transfer that tick.
 await page.locator('#rec08 .list .item').first().locator('button.main').click();
 const scr=page.frameLocator('#rec08 iframe').locator('#scrub');
 await scr.waitFor({timeout:20000});await scr.evaluate(e=>{
   e.value=String(Math.min(+e.max-1,+e.min+57));e.dispatchEvent(new Event('input',{bubbles:true}))
 });
 await frame();await page.waitForTimeout(180);
 let requested=await scr.evaluate(e=>+e.value);await shot('Report');
 if(process.argv.includes('--film')){
   await page.locator('#rec-film').click();
   await page.locator('#cinema-seek').evaluate(slider=>{
     slider.value='1.62';slider.dispatchEvent(new Event('input',{bubbles:true}))
   });
   requested=await page.evaluate(()=>{const s=orbitSketch.ctx.cinema.playing;return Math.round((s.film.first+s.at)*50)});
   await shot('Film');await page.locator('#from-film31').click()
 }else await page.locator('#rec-branch31').click();
 await wait(()=>orbitSketch.ctx.box31.active&&!orbitSketch.ctx.box31.busy);
 const selected=await shot('Timeline');assert.equal(selected.page,'select');assert.equal(selected.tick,requested);
 const row=await page.evaluate(()=>{const r=orbitSketch.ctx.box31.row;return {first:r.first,last:r.last,impact:r.data.impact}});
 if(impact){
   assert.equal(row.impact,row.last);
   await select(row.last);assert(await btn('pilot').isDisabled());await shot('Locked');
   await select(row.last-251);await click('trials');const trials=await shot('Trials');assert.equal(trials.page,'trials');
   data.cases=await page.evaluate(()=>orbitSketch.ctx.box31.results);save();
   assert(data.cases.length>=4&&data.cases.some(x=>x.used));
   await click('case0');await select(row.last-251);
   await click('guard');const guarded=await shot('Armed');assert.equal(guarded.armed,1);assert(guarded.paused);
 }else{
   await select(row.first+101);
   await btn('name').fill('Lake crossing');await shot('Choice');await click(crew?'crew':'pilot')
 }
 const start=await shot('Handoff');assert(start.active&&start.paused&&start.kind);
 assert.equal(start.tick,start.at);assert.equal(start.kind,impact?'guard':crew?'crew':'pilot');
 if(crew)assert(start.auto>0);else if(!impact)assert.equal(start.auto,0);
 await click('view');await click('fly');
 if(!impact&&!crew){
   await page.keyboard.down('s');
   await page.waitForFunction(t=>orbitSketch.ctx.box31.tick>=t,start.tick+39,{timeout:14000});
   await page.keyboard.up('s');
   await page.keyboard.down('d');
   await page.waitForFunction(t=>orbitSketch.ctx.box31.tick>=t,start.tick+67,{timeout:14000});
   await page.keyboard.up('d')
 }
 await page.waitForFunction(t=>orbitSketch.ctx.box31.tick>=t||orbitSketch.ctx.box31.paused,start.tick+(impact?267:174),{timeout:36000});
 if(!(await state()).paused)await key('Escape');
 await wait(()=>orbitSketch.ctx.box31.paused);
 const end=await shot('Paused');assert(end.at>start.at);
 if(!crew&&!impact){
   assert(end.sep>1&&end.ghost);
   await key('h');await key('r');
   const one=await shot('Chase');assert(!one.ghost);
   await key('r');const two=await shot('Reference');
   assert(two.ghost&&one.hash===two.hash&&one.tick===two.tick);await key('h')
 }
 await click('metrics');await shot('Metrics');await click('flight');
 await click('save');await click('return');const restored=await shot('History');
 for(const key of ['at','fuel','hash','hull','auto','armed','s','tape'])assert.deepEqual(restored[key],base[key],key);
 data.ok=true;save();console.log('PASS chart tick, aircraft, reference, result and preserved source',lang,scene);
}catch(e){
 data.failure=String(e.stack||e).slice(0,950);data.last=await state().catch(()=>null);console.log(data.failure,JSON.stringify(data.last),data.errors);
 await page.screenshot({path:resolve(dest,'Issue.png'),timeout:8000}).catch(()=>{});save();process.exitCode=1
}finally{await browser.close()}
