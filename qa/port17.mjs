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
const deadline=setTimeout(()=>b.close(),115000);
try{
 const page=await b.newPage({viewport:{width:1440,height:860}});
 const errors=[];
 page.on('pageerror',e=>{errors.push(e.message);console.error(e.stack?.slice(0,460))});
 page.on('console',m=>{if(m.type()==='error'||m.text().includes('GL_INVALID')){console.log('ERROR',m.text().slice(0,240));errors.push(m.text().slice(0,130));}});
 page.setDefaultTimeout(67000);
 if(immersive)await page.addInitScript(rig);
 const state=async()=>page.evaluate(()=>{const {core:c,ctx:z}=orbitSketch,d=c.depot17;return {
  t:c.s.t,auto:c.s.auto,deck:c.deck.onDeck,prop:c.s.prop,mass:c.s.mass,stock:d?.stock,pumped:d?.pumped,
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
   await shot('flight');await press(32);const port=await shot('port');assert(port.port&&port.deck);
   await press(3);await press(7);const standby=await shot('armed');assert(standby.serving&&standby.prop===port.prop);
   await press(0,5);await step(12);const live=await shot('live');assert(live.prop>port.prop);
   await press(0,5);const pause=await shot('pause');await step(6);assert.equal((await state()).prop,pause.prop);
   await press(32);await press(7);const stop=await shot('stop');assert(!stop.serving);
   assert(Math.abs(port.stock-stop.stock-(stop.prop-port.prop))<1e-5);
   console.log('PASS stereo deck, pump interlock, pause and disconnect');
 }else{
   await shot('front');await page.click('#port-intro');await page.waitForSelector('#port17:visible');
   const click=id=>page.click('#port17 [data-port="'+id+'"]',{timeout:8000});
   await page.waitForFunction(()=>orbitSketch.state.whole&&!orbitSketch.state.held);await page.waitForTimeout(400);
   const start=await shot('stand');assert(start.deck);
   await click('fill-9000');await click('start');await page.waitForFunction(()=>orbitSketch.core.depot17.pumped>0);
   const pumping=await shot('pumping');assert(pumping.serving);
   await page.evaluate(()=>orbitSketch.core.step(833));await page.waitForTimeout(280);
   const full=await shot('loaded');assert(!full.serving&&Math.abs(full.prop-9000)<.01&&Math.abs(full.stock+full.prop-start.stock-start.prop)<.001);
   await click('arrival');await page.waitForFunction(()=>orbitSketch.core.s.auto===7);
   await page.evaluate(()=>{const {core,ctx}=orbitSketch;ctx.cityGuard.step(core,ctx.input.hands,3070);});
   await page.waitForTimeout(320);await shot('threshold');
   await page.waitForFunction(()=>orbitSketch.core.deck.onDeck>.5,null,{timeout:14000});
   await page.waitForTimeout(200);const td=await shot('touch');assert(td.peaks.suction>0&&td.peaks.fountain>0);
   await click('earth');await page.waitForTimeout(430);const earth=await shot('earth');assert.equal(earth.auto,3);
   await page.evaluate(()=>{const {ctx,core}=orbitSketch;ctx.cityGuard.step(core,ctx.input.hands,6500);});
   await page.waitForFunction(()=>orbitSketch.core.s.onGround,null,{timeout:20000});await shot('tyres');
   await page.evaluate(()=>Object.assign(orbitSketch.ctx.input.look,{az:1.84,el:.14,dist:68}));await page.waitForTimeout(370);await shot('trail');
   await page.waitForTimeout(920);await shot('roll');
   console.log('PASS service, Ring landing, crew 17C');
 }
}finally{clearTimeout(deadline);await b.close()}
