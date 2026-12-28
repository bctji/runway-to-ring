import { graphicsArgs } from './graphics.mjs';
// Live release QA, private profile, same-origin storage and true Chrome restarts.
import {chromium} from 'playwright';
import {createServer} from 'node:http';
import {mkdtempSync,readFileSync,mkdirSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {tmpdir} from 'node:os';
const root=resolve(import.meta.dirname,'..'),dir=resolve(root,'proof',process.argv[3]||'capture08');
mkdirSync(dir,{recursive:true});
const fixture=resolve(root,process.argv[2]||'build-web/index.html'),data=readFileSync(fixture);
const server=createServer((req,res)=>{
 if(!req.url.startsWith('/game')){res.writeHead(204);res.end();return}
 res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'});res.end(data);
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port+'/game';
const profile=mkdtempSync(resolve(dir,'browser-'));
let browser,page;const errors=[];
const start=async()=>{
 browser=await chromium.launchPersistentContext(profile,{channel:'chrome',headless:true,acceptDownloads:true,
 args:graphicsArgs(),viewport:{width:1440,height:850}});
 page=browser.pages()[0]||await browser.newPage();page.setDefaultTimeout(150000);
 page.on('pageerror',e=>{console.log('ERROR',e.message,e.stack?.slice(0,220));errors.push(e.message);});
 page.on('console',m=>{if(m.type()==='error'&&!m.text().includes('favicon')){console.log('console',m.text().slice(0,260));errors.push(m.text())}});
 await page.goto(url+'?q=low&res=fixed');
 await page.waitForFunction(()=>window.orbitSketch?.state.whole&&!orbitSketch.state.held);
};
const shot=async n=>{console.log('capture',n);return page.screenshot({path:resolve(dir,n+'.png')});};
const click=n=>page.locator(n).click();
try{
 await start();await shot('menu');
 await click('#box-library08');await page.locator('#rec08[open] .empty').waitFor();await shot('library');
 await page.selectOption('#rec-language','zh-Hans');
 assert.equal(await page.locator('html').getAttribute('lang'),'zh-Hans');
 await click('#rec-close');
 const r=await page.evaluate(()=>{
   const {ctx,core:c,state,command}=orbitSketch;
   command('scene-glide');state.warp=0;
   if(!c.guard.on)command('guard');
   if(c.tv.hands===1)command('hands');
   const h=ctx.input.hands;
   Object.assign(h,{pitch:-1,throttle:1,gear:false,brake:0,roll:0,yaw:0});
   c.controls(h);
   for(let k=0;k<1500&&!ctx.cityGuard.hit&&!c.s.crashed;k++)ctx.cityGuard.step(c,h,5);
   return {t:c.s.t,id:ctx.cityGuard.hit?.id,crash:c.s.crashed,fuel:c.s.prop,count:ctx.blackbox.tape.count};
 });
 console.log('dry',r);assert(r.id||r.crash);
 await page.waitForFunction(()=>orbitSketch.ctx.blackbox.tape.sealed);
 await page.evaluate(()=>orbitSketch.ctx.blackbox.requests);
 const current=await page.evaluate(()=>({db:!!orbitSketch.ctx.blackbox.db,list:orbitSketch.ctx.blackbox.list(),t:orbitSketch.core.s.t,hash:orbitSketch.core.hash()}));
 console.log('after',current);assert(current.db&&current.list[0]?.cause==='Impact'&&current.list[0].storage==='Local');
 await shot('impact');
 await click(r.id?'#city-box08':'#rec-impact08');
 await page.frameLocator('#rec08 iframe').locator('#recording').waitFor({state:'attached'});
 const picker=page.frameLocator('#rec08 iframe').locator('#reportLanguage');
 assert.equal(await picker.inputValue(),'zh-Hans');
 await picker.selectOption('es');
 assert.equal(await picker.inputValue(),'es');
 await page.waitForTimeout(500);await shot('report');
 for(const ext of ['html','json']){
    const waiting=page.waitForEvent('download');await click('#rec-'+ext);
    const f=await waiting;
    assert.match(f.suggestedFilename(),/^Runway-to-Ring-20-Impact-/);
    await f.saveAs(resolve(dir,'impact.'+(ext==='json'?'jsonl':'html')));
 }
 const lines=readFileSync(resolve(dir,'impact.jsonl'),'utf8').trim().split('\n').map(JSON.parse);
 const ticks=lines.filter(x=>x.kind==='tick'),events=lines.filter(x=>x.kind==='event');
 const idx=k=>lines[0].fields.indexOf(k);
 console.log('events',events.map(x=>x.type),ticks.length);
 assert(ticks.length>1500&&ticks.every((x,j)=>!j||x.values[idx('tick')]===ticks[j-1].values[idx('tick')]+1));
 assert(ticks.slice(1).every(x=>x.values[idx('fuel')]===0&&x.values[idx('thrust')]===0));
 assert(events.at(-1).type==='Impact'&&events.some(e=>e.type==='Handback'));
 assert.deepEqual(await page.evaluate(()=>[orbitSketch.core.s.t,orbitSketch.core.hash()]),[current.t,current.hash]);
 await browser.close();
 await start();await click('#box-library08');await page.locator('#rec08 .item').first().waitFor();await shot('after-restart');
 assert.equal(await page.evaluate(()=>orbitSketch.ctx.blackbox.list()[0].id),current.list[0].id);
 await click('#rec08 .item .main');await page.frameLocator('#rec08 iframe').locator('#recording').waitFor({state:'attached'});
 const frozen=await page.evaluate(()=>[orbitSketch.core.s.t,orbitSketch.core.hash()]);
 await click('#rec-film');
 await page.waitForFunction(()=>orbitSketch.ctx.cinema.playing&&document.body.classList.contains('filming'));
 await page.keyboard.press('Space');
 const motion=await page.evaluate(()=>{const p=orbitSketch.ctx.cinema.playing;return {duration:p.film.duration,first:p.film.first,marks:p.film.marks.length,paused:p.paused};});
 console.log('motion',motion);assert(motion.duration>=29.95&&motion.duration<=30.01&&motion.marks===751);
 await page.keyboard.press('End');await page.keyboard.press('2');await page.waitForTimeout(650);await shot('restored-3d');
 await page.keyboard.press('Home');await page.waitForTimeout(300);await page.keyboard.press('Escape');
 await page.waitForSelector('#rec08[open]');
 assert.deepEqual(await page.evaluate(()=>[orbitSketch.core.s.t,orbitSketch.core.hash()]),frozen);
 await click('#rec-back');await page.locator('#rec08 .item').first().waitFor();
 await page.selectOption('#rec-length','30');await click('#rec-close');
 await page.evaluate(()=>{const w=orbitSketch;w.command('scene-orbit');w.state.warp=0;w.core.step(1600);});
 await page.keyboard.press('Shift+m');
 await page.waitForFunction(()=>orbitSketch.ctx.blackbox.list().some(x=>x.cause==='Bookmark'&&x.storage==='Local'));
 await page.keyboard.press('Shift+k');await page.waitForSelector('#rec08[open]');
 const b=await page.evaluate(()=>orbitSketch.ctx.blackbox.list().find(x=>x.cause==='Bookmark'));assert.equal(b.last-b.first,1500);
 await shot('compact');
 await page.selectOption('#rec-length','off');
 assert(await page.evaluate(()=>orbitSketch.core.recorder===null));
 await click('#rec-close');
 const report=await browser.newPage();report.on('pageerror',e=>errors.push(e.message));
 await report.goto(pathToFileURL(resolve(dir,'impact.html')).href);await report.waitForSelector('#recording',{state:'attached'});
 assert.equal(await report.locator('#reportLanguage').inputValue(),'zh-Hans');
 await report.waitForTimeout(350);await report.screenshot({path:resolve(dir,'download.png')});
 assert.deepEqual(errors,[]);console.log('PASS browser crash, read-only review, both downloads, browser restart, stored 3D replay, 30 s bookmark and recorder off');
}finally{await browser?.close();server.close();}
