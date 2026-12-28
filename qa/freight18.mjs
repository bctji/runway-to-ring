// Hardware browser rehearsal. Scripts only touch public input, pointer and clock paths.
import {chromium} from 'playwright';
import {graphicsArgs} from './graphics.mjs';
import {rig} from './xr-runtime.mjs';
import {PANEL,tile} from '../web/src/xr-seat.js';
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const out=resolve('proof',process.argv[2]||'service');
mkdirSync(out,{recursive:true});
const url=pathToFileURL(resolve(process.argv[3]||'build-web/index.html')).href;
const immersive=process.argv.includes('--vr'),b=await chromium.launch({channel:'chrome',headless:true,args:graphicsArgs(true)});
const deadline=setTimeout(()=>b.close(),112000);
try{
 const page=await b.newPage({viewport:{width:1440,height:860}});
 const errors=[];
 page.on('pageerror',e=>{errors.push(e.message);console.error(e.stack?.slice(0,460))});
 page.on('console',m=>{if(m.type()==='error'||m.text().includes('GL_INVALID')){console.log('ERROR',m.text().slice(0,240));errors.push(m.text().slice(0,130));}});
 page.setDefaultTimeout(67000);
 if(immersive)await page.addInitScript(rig);
 const state=async()=>page.evaluate(()=>{const {core:c,ctx:z}=orbitSketch,d=c.depot17;return {
  t:c.s.t,auto:c.s.auto,deck:c.deck.onDeck,actor:z.port17.freight?.info(),remote:z.port17.freight?.remote,prop:c.s.prop,mass:c.s.mass,stock:d?.stock,pumped:d?.pumped,
  reason:c.ground17?.reason,serving:d?.open,note:d?.note,open:z.port17.open,xr:z.xr?.active,menu:z.xr?.menu,port:z.xr?.portPage,contact:d?.touch,peaks:d?.peaks,mark:z.fx?.parts?.rubber17?.earth?.count};});
 const shot=async id=>{
   if(immersive){
     await page.evaluate(()=>{rig.grab=true;rig.img=null;});
     await page.waitForFunction(()=>rig.img);
     const {img,stats}=await page.evaluate(()=>({img:rig.img,stats:rig.stats}));assert(stats.gl===0&&stats.diff>7000);
     writeFileSync(resolve(out,id+'.png'),Buffer.from(img.split(',')[1],'base64'));
   }else await page.screenshot({path:resolve(out,id+'.png')});
   const s=await state();console.log(id,JSON.stringify(s));assert.deepEqual(errors,[]);return s;
 };
 await page.goto(url+(immersive?'?vr&q=low':'?q=low'));
 await page.waitForFunction(()=>window.orbitSketch?.state.whole&&!orbitSketch.state.held);
 if(immersive){
   await page.evaluate(()=>{rig.deny=false;rig.stepMS=90;});
   await page.click('#enter-vr');await page.waitForFunction(()=>rig.n>3&&orbitSketch.ctx.xr.drawn&&orbitSketch.ctx.xr.menu);
   const step=async(n=3)=>page.evaluate(n=>new Promise(ok=>{const goal=rig.n+n;function poll(){if(rig.n>=goal||rig.s.ended)ok();else requestAnimationFrame(poll)}poll()}),n);
   const press=async(i,key=0)=>{
     const a=tile(i),x=PANEL.x+((a.x+a.w/2)/PANEL.pixelsX-.5)*PANEL.width,y=PANEL.y+(.5-(a.y+a.h/2)/PANEL.pixelsY)*PANEL.height;
     await page.evaluate(({x,y})=>{rig.R.targetRaySpace={position:{x,y,z:-.3},orientation:{x:0,y:0,z:0,w:1}};},{x,y});await step();
     await page.evaluate(k=>rig.R.gamepad.buttons[k].pressed=true,key);await step(2);
     await page.evaluate(k=>rig.R.gamepad.buttons[k].pressed=false,key);await step();
   };
   await press(32);const port=await shot('port');assert(port.port&&port.deck);
   await press(9);assert((await shot('selected')).remote);
   await press(0,5);await step(7);
   const launch=await shot('inbound');assert(launch.actor.h>300);
   const fly=async sec=>{await page.evaluate(n=>{const {core:c}=orbitSketch;c.step(n);},Math.round(sec*50));await step(2);};
   await fly(9);const mid=await shot('air');assert(mid.remote&&!mid.menu);
   await press(0,5);await press(13);await press(0,5);await step();
   assert.equal((await state()).actor.mode,'Assist');
   await page.evaluate(()=>{rig.L.gamepad.axes[2]=.33;});await step(6);
   await page.evaluate(()=>{rig.L.gamepad.axes[2]=0;});await press(0,4);await step();
   assert.equal((await state()).actor.mode,'Watch');
   await fly(6);await shot('braking');
   await fly(3);await shot('final');
   await fly(4);const td=await shot('landing');assert(td.deck);
   await fly(9);const load=await shot('hose');assert(load.stock>port.stock);
   await fly(23);const full=await shot('full');assert(Math.abs(full.stock-28400)<.01);
   await press(0,5);await press(11);await press(6);await press(7);await press(0,5);await fly(84);
   const ship=await shot('fueled');assert.equal(ship.prop,30000);assert(Math.abs(ship.stock-2080)<.01);
   console.log('PASS VR tanker landing, assist, delivery and refill');
 }else{
   await page.click('#port-intro');await page.waitForFunction(()=>orbitSketch.state.whole&&!orbitSketch.state.held&&orbitSketch.core.deck.onDeck);
   const click=id=>page.click('[data-port="'+id+'"]',{timeout:5500});
   const fly=async sec=>{await page.evaluate(n=>orbitSketch.core.step(n),Math.round(sec*50));await page.waitForTimeout(250)};
   await click('freight');await shot('board');await click('tanker');await page.waitForTimeout(410);
   const a=await shot('tanker');assert(a.remote);await fly(6);await shot('inbound');await fly(10);await shot('braking');await fly(4.8);await shot('final');await fly(4.5);
   await shot('landing');await fly(9);await shot('fueling');await fly(23);const stock=await shot('unloaded');
   assert(Math.abs(stock.stock-28400)<.01);
   await click('cargo');await fly(21);await shot('cargo');await fly(38);await shot('boxes');
   await click('tanker');await fly(29);await shot('departure');await fly(9);await shot('climb');
   await page.keyboard.press('v');await page.waitForTimeout(310);assert(!(await state()).remote);
   assert.equal(await page.evaluate(()=>Math.round(orbitSketch.core.depot17.cargo)),6000);
   console.log('PASS desktop deliveries, fuel and freight stored separately');
 }
}finally{clearTimeout(deadline);await b.close()}
