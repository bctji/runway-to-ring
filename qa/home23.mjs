// Exercise the actual habitat via visible controls; never write a ship, clock or inventory.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {graphicsArgs} from './graphics.mjs';
import {mkdirSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const dir=resolve(process.argv[2]||'proof/home23');
const to=pathToFileURL(resolve(process.argv[3]||'build-web/index.html'));
const lang=process.argv[4]||'en',far=process.argv.includes('--far');
const short=process.argv.includes('--short'),w=Number(process.env.PHOTO_WIDTH||1152),h=Math.round(w*.61);
mkdirSync(dir,{recursive:true});
const browser=await chromium.launch({channel:'chrome',headless:true,args:graphicsArgs()});
const page=await browser.newPage({viewport:{width:w,height:h}});
const states={},errors=[];
const wait=fn=>page.waitForFunction(fn,null,{polling:140,timeout:120000});
const view=()=>page.evaluate(()=>{
 const f=orbitSketch.ctx.moon21,h=f.station.h,s=f.s,a=f.station;
 return {x:s.x,y:s.y,z:s.z,where:h.where,save:f.saved,panel:a.panel,paused:f.paused,elapsed:s.elapsed,
  plant:h.elapsed,location:a.at,pose:f.world.feet,pressure:h.pressureKPa,door:h.outer,inner:h.inner,
  cycle:h.cycle,phase:h.cycleTime,service:h.work,wh:h.batteryWh,air:s.oxygen,power:s.power,
  used:h.ledger.usedO2Kg,breathing:h.ledger.breathSeconds,note:h.note,ok:h.safe,
  site:s.site,freight:h.cargo.stage,modules:h.modules,expanded:h.expanded,gas:h.tank.o2,
  tier:orbitSketch.ctx.quality.tier,triangles:orbitSketch.ctx.renderer.info.render.triangles,
  draw:orbitSketch.ctx.renderer.info.render.calls,gl:orbitSketch.ctx.renderer.getContext().getError()};
});
async function shot(name){
 await page.waitForTimeout(330);
 const s=states[name]=await view();
 console.log(name,s.elapsed,s.where,s.freight,s.pressure,s.wh,s.save,s.gl,s.draw);
 writeFileSync(resolve(dir,'states.json'),JSON.stringify(states,null,2));
 await page.screenshot({path:resolve(dir,name+'.png')});
 assert(s.save&&s.gl===0);assert.deepEqual(errors,[]);
 return s
}
page.setDefaultTimeout(38000);
page.on('pageerror',e=>{console.log(e.stack?.slice(0,400));errors.push(e.message)});
page.on('console',m=>{if(m.type()==='error'){errors.push(m.text().slice(0,260));console.log(m.text().slice(0,345))}});
const hab=async id=>{
 const b=page.locator('[data-hab23='+id+']:visible');
 await b.click();await page.waitForTimeout(300)
};
async function open(){
 const s=await view();if(!s.panel)await hab('open')
}
async function run(){
 const s=await view();if(s.panel)await hab('back');else if(s.paused)await page.keyboard.press('b')
}
try{
 const gap=Number(process.env.RING_THROTTLE||0);
 if(gap)await page.addInitScript(n=>{
   const raf=requestAnimationFrame.bind(window);
   window.requestAnimationFrame=fn=>raf(()=>setTimeout(()=>fn(performance.now()),n))
 },gap);
 await page.goto(to.href+'?q=low&habitat='+(far?'far':'near')+'&lang='+lang);
 await wait(()=>window.orbitSketch?.state.whole&&!orbitSketch.state.held&&orbitSketch.ctx.moon21?.ui?.field?.hab);
 await page.waitForTimeout(1000);
 await run();const one=await shot('Hatch');
 assert(one.site===(far?'far':'near')&&!one.ok);
 await open();await shot('Housing');await hab('commission');
 await wait(()=>orbitSketch.ctx.moon21.station.h.commissioned);
 await open();assert((await shot('Filled')).ok);
 await hab('enter');await wait(()=>orbitSketch.ctx.moon21.station.h.cycleTime>.35);
 await shot('Cross');
 await wait(()=>orbitSketch.ctx.moon21.station.h.where==='inside');await shot('Inside');
 for(const id of ['Console','Window','Storage','Bunk','Module','Lock']){
   await open();await hab('next');await shot(id)
 }
 await open();const pre=await shot('Minute');
 await hab('shift');const post=await shot('After');
 assert(Math.abs(post.elapsed-pre.elapsed-60)<1e-6);assert.equal(post.air,pre.air);
 await page.reload();
 await wait(()=>window.orbitSketch?.state.whole&&!orbitSketch.state.held&&orbitSketch.ctx.moon21?.ui?.field?.hab);
 const restored=await shot('Restored');assert.equal(restored.where,'inside');assert(restored.plant>=post.plant-.0001);
 if(!short){
  await open();await hab('dispatch');await hab('dispatch');
  await wait(()=>orbitSketch.ctx.moon21.station.h.cargo.stage==='flight');
  await open();await shot('Carrier');await hab('exit');
  await wait(()=>orbitSketch.ctx.moon21.station.h.where==='outside');
  const out=await shot('Outside');assert.equal(out.where,'outside');
  await wait(()=>orbitSketch.ctx.moon21.station.h.cargo.stage==='landed');await shot('Landed');
 }
 console.log('PASS desktop cabin');
}catch(e){
 console.log(e.stack?.slice(0,716),errors,await view().catch(()=>null));
 await page.screenshot({path:resolve(dir,'Check.png')}).catch(()=>{});process.exitCode=1
}finally{await browser.close()}
