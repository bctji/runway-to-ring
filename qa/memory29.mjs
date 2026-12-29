// The published keyboard, touchscreen, photograph and reload paths.
import {chromium} from 'playwright';
import {graphicsArgs} from './graphics.mjs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {mkdirSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const dir=resolve(process.argv[2]||'proof/memory29'),file=process.argv[3]||'build-web/index.html',lang=process.argv[4]||'en';
const phone=process.argv.includes('--phone');
const app=/^https?:/.test(file)?file:pathToFileURL(resolve(file)).href;
mkdirSync(dir,{recursive:true});
const browser=await chromium.launch({channel:'chrome',headless:true,args:graphicsArgs()});
const p=await browser.newPage({viewport:phone?{width:390,height:830}:{width:1440,height:860},hasTouch:phone});
p.setDefaultTimeout(50000);
const errors=[],report={lang,errors,shots:{},ok:false};
const save=()=>writeFileSync(resolve(dir,'memory29.json'),JSON.stringify(report,null,2));
p.on('pageerror',e=>{errors.push(e.message);console.log(e.stack?.slice(0,520))});
p.on('console',m=>{if(m.type()==='error'&&!m.location().url.includes('favicon.ico')){errors.push(m.text().slice(0,280));console.log(errors.at(-1))}});
const wait=(fn,t=80000)=>p.waitForFunction(fn,null,{timeout:t,polling:60}),key=k=>p.keyboard.press(k);
const tap=async k=>{
 const btn=p.locator('[data-home24="'+k+'"]:visible').first();
 if(phone)await btn.tap({timeout:13500});else await btn.click({timeout:13500})
};
const ready=()=>wait(()=>window.orbitSketch?.ctx?.home24?.active&&orbitSketch.state.whole&&
 !document.querySelector('#district24[aria-busy]')&&!orbitSketch.ctx.home24.album.opening);
const enter=async q=>{await p.goto(app+'?'+q+'&lang='+lang+'&q=medium&res=fixed');await ready()};
const read=()=>p.evaluate(()=>{
 const c=orbitSketch.ctx,h=c.home24,a=h.album,v=c.mem29.viewer,g=c.renderer.getContext();
 return {t:c.core.s.t,lang:document.documentElement.lang,hash:c.core.hash(),swim:h.area.swimming,
   paused:h.paused,tab:h.tab,area:h.area.s.location,photo:a.card.id,serial:a.book.serial,
   print:a.book.walls.homestead,issue:c.mem29.issue,marker:a.row('photo')?.memory,mode:v?.then?'then':v?'now':'live',
   at:v?.at,mark:v?.scene.mark,p:v?.scene.pos,swimming:v?.scene.area.swimming,browser:innerWidth,
   controls:[...document.querySelectorAll('[data-home24]')].filter(x=>x.offsetWidth>0).map(x=>x.dataset.home24),
   width:document.documentElement.scrollWidth,gl:g.getError(),lost:g.isContextLost(),person:JSON.stringify(h.area.s),
   store:localStorage.getItem('runway-to-ring.home.v24')}
});
const snap=async name=>{
 await p.waitForTimeout(275);
 const s=report.shots[name]=await read();save();await p.screenshot({path:resolve(dir,name+'.png')});
 console.log(name,s.mode,s.t,s.hash,s.mark,s.photo,s.issue);
 assert.equal(s.gl,0);assert(!s.lost);assert.equal(s.lang,lang);assert(s.width<=s.browser);
 assert.deepEqual(errors,[]);return s
};
const done=()=>wait(()=>!orbitSketch.ctx.home24.album.busy,15000);
try{
 await enter('album');if((await read()).paused)await tap('resume');
 await wait(()=>orbitSketch.ctx.home24.area.s.time>=6.3);
 if(phone)await tap('a28-take');else await key('c');
 await wait(()=>orbitSketch.ctx.home24.album.photos.length===1,14000);await done();
 const shot=await snap('Pool');assert.equal(shot.marker.kind,'district');
 await tap('a28-open');await tap('a28-home');await done();await tap('a28-preview');
 await wait(()=>orbitSketch.ctx.home24.album.nearby);const wall=await snap('Wall');
 assert.equal(wall.print,shot.photo);
 await tap('a28-open');await tap('m29-open');const before=await snap('Album');
 const same=q=>{for(const k of ['person','t','store','hash','photo','serial','print'])assert.equal(q[k],before[k],k)};
 await tap('m29-relive');await wait(()=>orbitSketch.ctx.mem29.viewer?.then,9000);
 const lead=await snap('Lead');assert(lead.swimming>.6&&lead.mark>5.5);same(lead);
 await tap('m29-mark');const a=await snap('Then');same(a);
 await tap('m29-toggle');const now=await snap('Now');same(now);assert.deepEqual(now.p,a.p);
 await p.keyboard.down('ArrowLeft');await p.waitForTimeout(350);await p.keyboard.up('ArrowLeft');
 const turn=await snap('Turn');same(turn);assert.notEqual(turn.p.yaw,now.p.yaw);
 await tap('m29-toggle');await tap('m29-leave');same(await snap('Back'));
 await tap('m29-visit');await wait(()=>orbitSketch.ctx.mem29.viewer?.then===false);
 await tap('m29-stay');await wait(()=>!orbitSketch.ctx.mem29.viewer);
 assert((await snap('Stayed')).swim>.6);
 if(!phone){
   await enter('home=pc');
   const open=await p.evaluate(()=>orbitSketch.ctx.home24.area.pc);
   if(!open)await key('e');
   await key('ArrowDown');await key('Enter');
   await snap('Computer');
   await key('g');await wait(()=>orbitSketch.ctx.home24.album.on,7000);
   await tap('m29-open');assert.equal((await snap('Family')).photo,shot.photo)
 }
 report.ok=true;console.log('PASS district live → photograph → frame → observer → present-day stay',lang)
}catch(e){
 report.last=await read().catch(()=>null);report.issue=String(e.stack||e).slice(0,650);
 await p.screenshot({path:resolve(dir,'Issue.png')}).catch(()=>{});
 console.error(report.issue,report.last?.controls,report.last?.issue);process.exitCode=1
}finally{save();await browser.close()}
