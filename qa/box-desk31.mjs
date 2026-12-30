// Compact screen, saved flight on the 1999 computer and a return to the original home.
import {chromium} from 'playwright';
import {graphicsArgs} from './graphics.mjs';
import {strict as assert} from 'node:assert';
import {mkdirSync,writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
const dest=resolve(process.argv[2]||'proof/desk31'),file=process.argv[3]||'play/runway-to-ring.html';
const base=/^https:/.test(file)?file:pathToFileURL(resolve(file)).href,lang=process.argv[4]||'en';
const data={ok:false,shots:{},lang,errors:[]};
mkdirSync(dest,{recursive:true});
const save=()=>writeFileSync(resolve(dest,'box-desk31.json'),JSON.stringify(data,null,2));
const browser=await chromium.launch({channel:'chrome',headless:true,args:graphicsArgs()});
const p=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1,hasTouch:true});
p.setDefaultTimeout(120000);
p.on('pageerror',e=>data.errors.push(e.message));
p.on('console',m=>{if(m.type()==='error'&&!m.location().url.endsWith('/favicon.ico'))data.errors.push(m.text().slice(0,280))});
const frame=()=>p.evaluate(()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(()=>ok()))));
const wait=f=>p.waitForFunction(f,null,{polling:'raf'});
const click=async selector=>{await p.locator(selector+':visible').first().click({timeout:15000});await frame()};
const act=async id=>{await click('[data-box31="'+id+'"]');await wait(()=>!orbitSketch.ctx.box31.busy)};
const key=k=>p.keyboard.press(k);
const open=async q=>{
 await p.goto(base+'?'+q+'&lang='+lang+'&q=low&res=fixed',{waitUntil:'domcontentloaded'});
 await wait(()=>window.orbitSketch?.ctx.box31&&orbitSketch.state.whole&&!orbitSketch.state.held)
};
async function shot(label){
 await frame();
 const s=data.shots[label]=await p.evaluate(()=>{
   const {ctx:c,core:a}=orbitSketch,b=c.box31,h=c.home24,d=document.querySelector('#history31 article');
   return {page:b.page,hash:a.hash(),at:a.s.t,tick:b.tick,origin:b.parent?.core.hash(),area:h.area?.s.location,
     room:h.area?.s.time,computer:h.area?.pc,book:h.paused,ids:b.items.map(x=>x.id),rows:b.active?b.view().rows.map(x=>x.id):[],
     overflow:d.offsetWidth?d.scrollWidth-d.clientWidth:0,gl:c.renderer.getContext().getError(),problem:b.problem}
 });
 await p.screenshot({path:resolve(dest,label+'.png')});
 console.log(label,s.page,s.rows,s.tick,s.at,s.overflow,s.problem);save();
 assert(!s.gl&&s.overflow<2);assert.deepEqual(data.errors,[]);return s
}
try{
 await open('history31');await wait(()=>orbitSketch.ctx.box31.active&&!orbitSketch.ctx.box31.busy);
 await shot('Empty');await act('practice');
 await wait(()=>orbitSketch.ctx.blackbox.tape.count>=152);
 await key('Shift+k');await click('#rec-history31');await act('live');await shot('Touch');
 await act('nextTick');await act('pilot');await shot('Controls');await act('fly');
 await wait(()=>orbitSketch.ctx.box31.tick>=orbitSketch.ctx.box31.take.at+51);
 await act('pause');await act('return');
 const old=await shot('Two');
 assert.equal(old.ids.length,2);await act('tree');const tree=await shot('Tree');
 assert.deepEqual(tree.ids,old.ids.toReversed());
 await p.setViewportSize({width:1360,height:810});
 await open('home=pc');
 await wait(()=>orbitSketch.ctx.home24.active&&!orbitSketch.ctx.home24.album.opening&&!document.querySelector('#district24[aria-busy]'));
 if(!await p.evaluate(()=>orbitSketch.ctx.home24.area.pc))await key('e');
 await wait(()=>orbitSketch.ctx.home24.area.pc);await key('t');await wait(()=>orbitSketch.ctx.gallery30.page==='timeline');
 const before=await shot('Computer');
 await click('[data-home24="p30-history31"]');await wait(()=>!orbitSketch.ctx.box31.busy);
 const after=await shot('Archive');
 assert.deepEqual(after.ids,old.ids);await act('row0');await act('pilot');
 const branch=await shot('Pilot');assert.equal(branch.origin,before.hash);
 await act('return');await act('close');
 await wait(()=>!orbitSketch.ctx.box31.active&&orbitSketch.ctx.gallery30.page==='timeline'&&orbitSketch.state.whole);
 const restored=await shot('Home');assert.equal(restored.hash,before.hash);
 assert.equal(restored.room,before.room);assert.equal(restored.area,before.area);assert(restored.book);
 data.ok=true;console.log('PASS narrow screen, named history tree, 1999 desk, physical takeover and frozen home')
}catch(e){
 data.failure=String(e.stack||e).slice(0,660);console.log(data.failure,data.errors);
 await p.screenshot({path:resolve(dest,'Issue.png'),timeout:8000}).catch(()=>{});process.exitCode=1
}finally{save();await browser.close()}
