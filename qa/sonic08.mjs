// Exercise the bundled scene. Observe the actual audio graph and flight
// readouts with the browser muted. Batch the long stretch between shocks.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const out=resolve('proof',process.argv[3]||'sonic');mkdirSync(out,{recursive:true});
const file=process.argv[2]||'build-web/index.html';
const url=/^https:\/\//.test(file)?file:pathToFileURL(resolve(file)).href;
const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--disable-background-networking','--mute-audio']});
try{
 const p=await b.newPage({viewport:{width:1366,height:768}});
 const errors=[];p.on('pageerror',e=>{console.log('Error',e.message);errors.push(e.message);});
 p.setDefaultTimeout(170000);
 const wait=f=>p.waitForFunction(f,null,{polling:80});
 const shot=async n=>{await p.screenshot({path:resolve(out,n+'.png')});console.log(n,await p.evaluate(()=>[orbitSketch.core.s.t,orbitSketch.ctx.sonic.active,orbitSketch.ctx.sound.state,document.querySelector('#statusline').textContent]))};
 await p.goto(url+'?q=low&res=fixed');
 await wait(()=>window.orbitSketch?.state.whole&&!orbitSketch.state.held);
 await shot('menu');await p.locator('[data-first=sonic]').click();
 await wait(()=>orbitSketch.ctx.sonic.ready&&orbitSketch.state.whole&&!orbitSketch.state.held);
 await p.waitForTimeout(700);await shot('ready');
 await p.evaluate(()=>{
   const {ctx}=orbitSketch,sound=ctx.boom.sound;
   window.bangs=[];const call=sound.blow.bind(sound);
   sound.blow=(a,h)=>{call(a,h);bangs.push([h.which,h.t,sound.last,h.k]);};
 });
 await p.keyboard.press('z');
 await wait(()=>orbitSketch.core.s.t-orbitSketch.ctx.sonic.at>.16);
 await p.evaluate(()=>{
   const {ctx}=orbitSketch;
   while(ctx.sonic.active&&ctx.core.s.t<ctx.sonic.at+14.1)ctx.sonic.step(ctx,1);
 });
 await wait(()=>bangs.length>=2||!orbitSketch.ctx.sonic.active);
 await shot('mach1');
 const records=await p.evaluate(()=>{
   const {ctx}=orbitSketch;return {events:ctx.blackbox.tape.events,m:ctx.s.mach,b:bangs,h:ctx.core.deck.height,on:ctx.sonic.active,gear:ctx.s.gear,inside:ctx.core.ringAir.inside,ring:ctx.boomRings?.length};
 });
 console.log('crossing',JSON.stringify(records));assert(records.m>=1&&records.on&&records.inside&&records.events.some(x=>x.type==='Mach 1'));
 // Never skip a half-turn between rendered observations. The visual echo
 // unrolls the shortest change in deck angle between real picture frames.
 for(const t of [29,43,56,58.7]){
   await p.evaluate(n=>{const {ctx}=orbitSketch;const target=ctx.sonic.at+n;
     while(ctx.sonic.active&&ctx.core.s.t<target)ctx.sonic.step(ctx,1);},t);
   await p.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done(true)))));
 }
 await wait(()=>bangs.length>=4||!orbitSketch.ctx.sonic.active);await shot('return');
 const results=await p.evaluate(()=>({bangs,saves:orbitSketch.core.guard.saves,takes:orbitSketch.ctx.cityGuard.takes}));
 console.log('return',JSON.stringify(results));
 assert.equal(results.takes+results.saves,0);assert.deepEqual(results.bangs.slice(0,4).map(v=>v[0]),['nose','tail','nose','tail']);
 for(const r of results.bangs)assert(r[1]===r[2]&&r[3]>0);
 await p.keyboard.press('Shift+m');await p.keyboard.press('Shift+k');
 await p.locator('#rec08 .item .main').first().click();
 await p.frameLocator('#rec08 iframe').locator('#recording').waitFor({state:'attached'});await p.waitForTimeout(450);await shot('recorder');
 await p.locator('#rec-close').click();await p.keyboard.press('Space');await wait(()=>!orbitSketch.ctx.sonic.active);
 assert.equal(await p.evaluate(()=>orbitSketch.core.s.auto),0);
 assert.deepEqual(errors,[]);console.log('PASS sonic pass, returning booms, measured recorder, handback');
}finally{await b.close();}
