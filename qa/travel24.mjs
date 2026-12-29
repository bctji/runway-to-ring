// From the welcome page to the air, ground and home again. Use ordinary
// navigation and reversible controller actions through a real browser. MIT.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {graphicsArgs} from './graphics.mjs';
const dest=resolve(process.argv[2]||'proof/walk24'),lang=process.argv[4]||'en';
const base=pathToFileURL(resolve(process.argv[3]||'build-web/index.html')).href;
mkdirSync(dest,{recursive:true});
const browser=await chromium.launch({channel:'chrome',headless:true,args:graphicsArgs()});
const page=await browser.newPage({viewport:{width:1220,height:736}});page.setDefaultTimeout(65000);
const images={},errors=[];
page.on('pageerror',e=>errors.push(e.message));
page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,340))});
const wait=fn=>page.waitForFunction(fn,null,{polling:140,timeout:107000});
const press=k=>page.keyboard.press(k);
async function capture(name){
 await page.waitForTimeout(405);
 const v=await page.evaluate(()=>{
  const c=orbitSketch.ctx,h=c.home24,a=h.area,w=c.walk;
  return {active:h.active,pause:h.paused,save:h.lastSaved,spot:a?.s.location,doors:a?.s.house.doors,pc:a?.pc,
   time:a?.s.time,radio:a?.s.model.phase,flight:a?.s.desktop.flight.mode,p:a?.p,
   archived:h.pass?.items?.length,walking:w.v.on,at:w.v.core?.o?.s,rail:w.ringLine.destination,ride:w.ringLine.elapsed,
   ship:c.core.deck.onDeck,prop:c.core.s.prop,t:c.core.s.t,gl:c.renderer.getContext().getError(),
   text:document.body.innerText.slice(0,225),width:document.documentElement.scrollWidth,viewport:innerWidth};
 });
 images[name]=v;console.log(name,v.active,v.spot,v.walking,v.rail,v.width,v.gl,v.p);
 writeFileSync(resolve(dest,'states.json'),JSON.stringify(images,null,2));await page.screenshot({path:resolve(dest,name+'.png')});
 assert.equal(v.gl,0);assert.equal(v.width,v.viewport);assert.deepEqual(errors,[]);return v
}
const button=id=>page.locator('[data-home24="'+id+'"]:visible').first().click();
async function menu(){
 if(!await page.evaluate(()=>orbitSketch.ctx.home24.paused))await press('b');
 await wait(()=>orbitSketch.ctx.home24.paused)
}
try{
 const gap=Number(process.env.RING_THROTTLE||0);
 if(gap)await page.addInitScript(n=>{const raf=requestAnimationFrame.bind(window);window.requestAnimationFrame=fn=>raf(()=>setTimeout(()=>fn(performance.now()),n))},gap);
 await page.goto(base+'?q=low&lang='+lang);
 await wait(()=>!!window.orbitSketch?.ctx?.home24);
 await page.locator('#home-intro').click();
 await wait(()=>orbitSketch.ctx.home24.active&&orbitSketch.ctx.home24.area.s.time>.1);
 const entry=await capture('Start');assert(entry.active&&entry.ship&&entry.save);
 await menu();await button('go-porch');await press('e');
 await wait(()=>orbitSketch.ctx.home24.area.s.house.travel.front===1);await page.keyboard.down('w');
 await wait(()=>orbitSketch.ctx.home24.area.p.z< -31);await page.keyboard.up('w');
 const hall=await capture('Inside');assert(hall.doors.front&&hall.p.y>.3);
 await menu();await button('go-study');await page.keyboard.down('w');
 await wait(()=>orbitSketch.ctx.home24.area.actions()[0]==='pc');await page.keyboard.up('w');
 await press('e');const desk=await capture('Computer');assert(desk.pc);
 await press('Enter');await press('Enter');const inflight=await capture('Takeoff');assert.equal(inflight.flight,'fly');
 await press('Escape');await press('Escape');await menu();await button('go-street');
 await page.reload();
 await wait(()=>!!window.orbitSketch?.ctx?.home24);
 await page.locator('#home-intro').click();await wait(()=>orbitSketch.ctx.home24.active);
 const back=await capture('Reload');assert(back.doors.front&&back.time>hall.time);assert.equal(back.flight,'pause');
 await menu();await button('train');
 await wait(()=>orbitSketch.ctx.walk?.v?.on&&orbitSketch.ctx.walk.ringLine.active);
 const train=await capture('Train');assert.equal(train.rail,'homestead');
 await press('e');
 await wait(()=>!orbitSketch.ctx.walk.ringLine.active);
 const walk=await capture('Station');assert(walk.walking&&!walk.active);
 await page.locator('#street24').click();await wait(()=>orbitSketch.ctx.home24.active);
 await menu();await button('go-roof');
 const roof=await capture('Terrace');assert.equal(roof.spot,'riviera');assert.equal(roof.prop,back.prop);
 await page.setViewportSize({width:384,height:682});await menu();await capture('Narrow');
 await button('exit');await wait(()=>!orbitSketch.ctx.home24.active);
 const home=await capture('Resume');assert(home.walking&&home.ship);assert.equal(home.prop,back.prop);
 assert.deepEqual(errors,[]);console.log('PASS home, physical door, PC, persistence, transfer, stationary ship');
}catch(e){
 console.log('FAIL',e.stack?.slice(0,580),errors);
 await capture('Check').catch(()=>{});process.exitCode=1
}finally{await browser.close()}
