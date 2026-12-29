// Launch through the actual UI and observe the accepted ship, location,
// delayed sound and timing. Never set a simulated pose, tick or throttle.
import {chromium} from 'playwright';
import {graphicsArgs} from './graphics.mjs';
import {mkdirSync,writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
const dir=resolve(process.argv[2]||'proof/homecoming'),lang=process.argv[4]||'en',file=process.argv[3]||'build-web/index.html';
const sonic=process.argv.includes('--sonic');
const route=sonic?'sonic':process.argv.includes('--direct')?'direct':'scenic',mobile=process.argv.includes('--phone');
mkdirSync(dir,{recursive:true});
const href=(/^https:/.test(file)?file:pathToFileURL(resolve(file)).href)+'?homecoming='+route+'&lang='+lang+'&q=low&res=fixed';
const browser=await chromium.launch({headless:true,channel:'chrome',args:graphicsArgs()});
const page=await browser.newPage({viewport:mobile?{width:390,height:830}:{width:1440,height:860}});
const report={lang,route,shots:{},errors:[],ok:false};
const save=()=>writeFileSync(resolve(dir,'report.json'),JSON.stringify(report,null,2));
const error=s=>{console.log('Error',s.slice(0,360));report.errors.push(s.slice(0,750));save()};
page.on('pageerror',e=>error(e.stack||e.message));page.on('console',m=>{if(m.type()==='error'&&!m.location().url.includes('favicon.ico'))error(m.text())});
page.setDefaultTimeout(96000);
const read=()=>page.evaluate(()=>{
 const c=window.orbitSketch?.ctx,h=c?.home24,a=h?.area,f=c?.ferry27,d=f?.d,p=d?.pilot,r=f?.beacon;
 const eye=h?.active?h.area.view:null;
 return {t:c?.core.s.t,tick:d?.tick,speed:f?.rate,ready:f?.ready,active:f?.active,airborne:f?.airborne,settled:f?.settled,
  park:d?.handback,stage:d?.phase,mode:p?.mode,reason:f?.reason,issue:d?.issue,hold:d?.tower.status(),plan:d?.plan,
  prop:c?.core.s.prop,mass:c?.core.s.mass,alt:c?.core.s.alt,throttle:c?.core.s.throttle,auto:c?.core.s.auto,
  crash:c?.core.s.crashed,guard:c?.core.guard?.on,hash:c?.core.hash(),pad:c?.core.deck?.pad,deck:c?.core.deck?.onDeck,
  position:a?.p,eye,spot:a?.s.location,swim:a?.swimming,activeHome:h?.active,paused:h?.paused,feed:f?.feed,hidden:h?.hidden,
  track:r?.track,closest: r?.nearestSonic??r?.nearest,observed:r?.sound?.voices?.length,shock:r?.shocks?.length,routed:r?.sound?.routed,
  delay:r?.sound?.delay,pose:r?.pose?.at,ship:c?.craft.group.visible,events:d?.events,
  ledger:f?.ledger.saved?.state.tick,storage:f?.ledger.issue,code:d?.id,loading:f?.rebuilding,save:h?.lastSaved,
  calls:c?.renderer.info.render.calls,gl:c?.renderer.getContext().getError(),lost:c?.renderer.getContext().isContextLost(),
  w:document.documentElement.scrollWidth,width:innerWidth,body:document.body.innerText.slice(0,600)}
});
const shot=async id=>{
 const x=report.shots[id]=await read();save();
 console.log(id,x.t,x.stage,x.reason,x.prop,x.swim,x.speed,x.track?.range?.toFixed(1),x.delay,x.calls);
 await page.screenshot({path:resolve(dir,id+'.png')});
 assert.equal(x.w,x.width);assert.equal(x.gl,0);assert.equal(x.lost,false);assert.deepEqual(report.errors,[]);
 return x
};
const wait=(fn,timeout=125000)=>page.waitForFunction(fn,null,{timeout,polling:72});
const key=k=>page.keyboard.press(k);
const tap=id=>page.locator('[data-home24="'+id+'"]:visible').first().click();
try{
 await page.goto(href);
 await wait(()=>window.orbitSketch?.ctx?.ferry27?.active&&orbitSketch.state.whole&&orbitSketch.ctx.home24.area.s.time>.15||document.getElementById('fail')?.innerText);
 const ready=await shot('Ready');
 assert(ready.ready&&ready.t===0&&ready.swim>.75);assert.equal(ready.deck,0);
 await tap('mission27');
 await wait(()=>orbitSketch.ctx.ferry27.airborne||orbitSketch.ctx.ferry27.reason,9000);
 const call=await shot('Dispatch');assert(call.airborne);
 await key('v');await wait(()=>orbitSketch.ctx.ferry27.feed,5000);
 await page.waitForTimeout(650);await shot('Runway');
 await key('e');await wait(()=>orbitSketch.ctx.ferry27.rate>1,5000);
 await wait(()=>orbitSketch.core.s.t>110||orbitSketch.ctx.ferry27.d.failed);
 const climb=await shot('Climb');assert(climb.prop<ready.prop);
 await wait(()=>orbitSketch.core.s.t>765||orbitSketch.ctx.ferry27.d.failed);
 await shot('Orbit');
 await key('v');await wait(()=>!orbitSketch.ctx.ferry27.feed,5000);
 await shot('Back');
 await wait(()=>orbitSketch.ctx.ferry27.rate===1||orbitSketch.ctx.ferry27.d.failed,240000);
 const approach=await shot('Sky');assert(approach.airborne);
 await wait(()=>orbitSketch.core.s.t>=orbitSketch.ctx.ferry27.spec.pass-4);
 await shot('Inbound');
 if(!mobile)await key('l');await wait(()=>orbitSketch.core.s.t>=orbitSketch.ctx.ferry27.spec.pass-1);
 await shot('Above');
 await wait(()=>orbitSketch.core.s.t>=orbitSketch.ctx.ferry27.spec.pass+.5);
 await shot('Pass');
 await wait(()=>orbitSketch.core.s.t>=orbitSketch.ctx.ferry27.spec.end+.4);
 const fly=await shot('Passed');
 assert(fly.closest.range<(route==='scenic'?150:450));
 if(sonic){
   assert.equal(fly.shock,2);
   await key('e');await wait(()=>orbitSketch.ctx.ferry27.returns?.listening&&orbitSketch.ctx.ferry27.rate===1);
   await shot('Listen');
   await wait(()=>orbitSketch.ctx.ferry27.beacon.shocks.length>=4,15000);await shot('FirstReturn');
   await wait(()=>orbitSketch.ctx.ferry27.beacon.shocks.length>=6,15000);await shot('SecondReturn');
   await wait(()=>!orbitSketch.ctx.ferry27.returns,10000);
 }
 await key('v');await wait(()=>orbitSketch.ctx.ferry27.feed,5000);await key('e');
 await wait(()=>orbitSketch.core.s.t>=orbitSketch.ctx.ferry27.spec.touch-12||orbitSketch.ctx.ferry27.d.failed);
 await shot('Final');
 await wait(()=>orbitSketch.ctx.ferry27.d.parked||orbitSketch.ctx.ferry27.d.failed);
 const stop=await shot('Parked');
 assert(stop.settled&&stop.deck&&stop.pad===1&&stop.prop>0&&stop.throttle===0&&!stop.crash);
 assert.equal(stop.code,ready.code);assert.equal(stop.position.x,ready.position.x);
 await key('v');await wait(()=>!orbitSketch.ctx.ferry27.feed);
 assert.equal(stop.park.hash,{scenic:2216954123,sonic:3166217585,direct:42226688}[route]);
 await shot('Home');
 await key('f');await wait(()=>orbitSketch.ctx.home24.paused,5000);
 const log=k=>page.locator('[data-home24="log-row-0"]:visible').first().innerText();
 await tap('report27');const title=await log();await shot('Record');
 await tap('older27');await page.waitForFunction(t=>document.querySelector('[data-home24="log-row-0"]')?.innerText!==t,title);await shot('Report');
 await tap('newer27');await page.waitForFunction(t=>document.querySelector('[data-home24="log-row-0"]')?.innerText===t,title);await shot('Last');
 report.ok=true;save();console.log('PASS')
}catch(e){
 console.log('FAIL',e.stack?.slice(0,550));report.failure=e.message;
 try{console.log('Last',await read());await shot('Issue')}catch{}
 save();process.exitCode=1
}finally{await browser.close()}
