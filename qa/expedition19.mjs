// Browser controller run. The rig drives buttons and renders real stereo frames.
// No synthetic tank changes, scene jumps or edits to a live orbit. MIT.
import {chromium} from 'playwright';
import {graphicsArgs} from './graphics.mjs';
import {rig} from './xr-runtime.mjs';
import {PANEL,tile} from '../web/src/xr-seat.js';
import {lunarTile19} from '../web/src/xr-lunar19.js';
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const out=resolve('proof',process.argv[2]||'expedition');
mkdirSync(out,{recursive:true});
const url=pathToFileURL(resolve(process.argv[3]||'build-web/index.html')).href;
const has=key=>process.argv.includes('--'+key),vr=has('vr'),route=has('free')?'free':has('orbit')?'orbit':'land';
const b=await chromium.launch({channel:'chrome',headless:true,args:graphicsArgs(true)});
const deadline=setTimeout(()=>b.close(),157000);
const errors=[];
const page=await b.newPage({viewport:{width:1440,height:860}});
page.on('pageerror',e=>{errors.push(e.message);console.error(e.stack?.slice(0,640))});
page.on('console',m=>{if(m.type()==='error'||m.text().includes('GL_INVALID')){if(errors.length<6)console.log('ERROR',m.text().slice(0,650));errors.push(m.text().slice(0,130));}});
page.setDefaultTimeout(47000);
const state=()=>page.evaluate(()=>{
 const {core:c,ctx:x}=orbitSketch,op=x.moon19,m=op.m,r=m.result,p=op.panel(),d=c.depot17;
 return {t:c.s.t,auto:c.s.auto,prop:c.s.prop,stock:d.stock,delivered:d.received,tanker:op.freight.actor('tanker')?.phase,
   paused:x.xr?.menu,moon:x.xr?.moonPage,active:x.xr?.active,open:op.open,ready:m.ctxReady,fail:c.s.crashed,hit:x.cityGuard?.hit?.object,
   busy:m.staging,fast:op.fast,fill:m.fueling,live:m.owns,msg:m.message,phase:r?.phase,eta:r?.eta,
   tL:r?.t,h:r?.groundAlt,camera:m.camera,remain:r?.prop,done:r?.done,wait:m.wait,home:m.returning,stopped:c.ret?.stopped,
   title:p.title,note:p.note,warn:r?.warning,alt:c.s.alt,heat:c.ret.heat,peak:c.ret.heatPeak,
    load:c.ret.loadPeak,returnTime:c.s.t-m.log.find(x=>x.event==='Earth interface')?.t,render:x.renderer.info.render.triangles};
});
const pause=async(n=3)=>vr?page.evaluate(n=>new Promise(ok=>{const goal=rig.n+n;function poll(){if(rig.n>=goal||rig.s.ended)ok();else requestAnimationFrame(poll)}poll()}),n):page.waitForTimeout(110*n);
const shot=async id=>{
 await pause(3);
 if(vr){
    await page.evaluate(()=>{rig.grab=true;rig.img=null;});
    await page.waitForFunction(()=>rig.img);
    const {img,stats}=await page.evaluate(()=>({img:rig.img,stats:rig.stats}));assert(stats.gl===0&&stats.diff>7000);
    writeFileSync(resolve(out,id+'.png'),Buffer.from(img.split(',')[1],'base64'));
 }else await page.screenshot({path:resolve(out,id+'.png')});
 const s=await state();console.log(id,JSON.stringify(s));assert.deepEqual(errors,[]);return s;
};
const vrpress=async(a,k=0,hand='R')=>{
 const x=PANEL.x+((a.x+a.w/2)/PANEL.pixelsX-.5)*PANEL.width,y=PANEL.y+(.5-(a.y+a.h/2)/PANEL.pixelsY)*PANEL.height;
 await page.evaluate(({x,y})=>{rig.R.targetRaySpace={position:{x,y,z:-.3},orientation:{x:0,y:0,z:0,w:1}};},{x,y});await pause();
 for(const v of [true,false]){await page.evaluate(({k,v,hand})=>rig[hand].gamepad.buttons[k].pressed=v,{k,v,hand});await pause(2);}
};
const toggle=()=>vrpress(tile(0),5);
const menu=async()=>{
 if(!vr)return;
 if(!(await state()).paused)await toggle();
 if(!(await state()).moon)await vrpress(tile(33));
 assert((await state()).moon);
};
const action=async id=>{
 if(vr){
   await menu();
   const i=await page.evaluate(id=>orbitSketch.ctx.moon19.panel().keys.findIndex(k=>k.id===id&&k.enabled),id);
   assert(i>=0,'Unavailable '+id);await vrpress(lunarTile19(i));
 }else{
    const selector='#moon19 [data-moon="'+id+'"]:visible, #m19-hud [data-moon="'+id+'"]:visible';
    await page.click(selector,{timeout:3500});
 }
};
const finish=async(fn,timeout=40000)=>{
 const at=Date.now();
 for(;;){
    const s=await state();
    if(fn(s))return s;
    if(errors.length||s.hit||s.fail||Date.now()-at>timeout)throw Error('Stopped '+JSON.stringify(s));
    await page.waitForTimeout(220);
 }
};
try{
 if(vr)await page.addInitScript(rig);
 await page.goto(url+(vr?'?vr&q=low':'?q=low'));
 await page.waitForFunction(()=>window.orbitSketch?.state.whole&&!orbitSketch.state.held);
 if(vr){
    await page.evaluate(()=>{rig.deny=false;rig.stepMS=60;});
    await page.click('#enter-vr');await page.waitForFunction(()=>rig.n>3&&orbitSketch.ctx.xr.drawn&&orbitSketch.ctx.xr.menu);
    await menu();
 }else{
    await page.screenshot({path:resolve(out,'welcome.png')});
    await page.click('#moon-intro');await page.waitForFunction(()=>orbitSketch.state.whole&&!orbitSketch.state.held&&orbitSketch.core.deck.onDeck);
 }
 if(route!=='free')await action(route);
 if(has('far'))await action('site');
 if(has('bias')){if(!vr)await page.click('#moon19 summary');await action('bias');}
 await shot('loadout');await action('fuel');
 await finish(s=>!s.fill&&s.prop>=13999);
 const fueled=await shot('fueled');
 if(route!=='free')assert(fueled.delivered>0);
 assert(Math.abs(fueled.stock+fueled.prop-12400-3680-fueled.delivered)<.1);
 await action('depart');await finish(s=>s.live||!s.busy);
 const cold=await shot('hold');assert(cold.live&&cold.wait>0);assert(cold.prop===0);
 if(vr&&cold.paused)await toggle();
 let s=cold;
 const event=async()=>{if(vr)await vrpress(tile(0),4);else await action('next');await pause(2);};
 const camera=async()=>{if(vr)await vrpress(tile(0),4,'L');else await action('camera');await pause(2);};
 for(let i=0;!s.done&&i<26;i++){
   await event();s=await state();
   console.log('advance',i,s.phase,s.tL,s.remain);
   if(['injection','approach','orbit','descent','surface','flyby','earthBrake','entry','ascent'].includes(s.phase))await shot(s.phase);
   if(vr&&has('resume')&&s.phase==='outbound'){
     await vrpress(tile(0),3);await pause(3);
     await page.evaluate(()=>{rig.loss=rig.L.gripSpace;});await pause(4);
     const interrupted=await state();assert(interrupted.paused&&interrupted.tL>s.tL);
     await page.evaluate(()=>{rig.loss=null;});await pause(5);
     assert.equal((await state()).tL,interrupted.tL);
     await page.evaluate(()=>rig.s.end());
     await page.getByText('Continue on screen',{exact:true}).click();
     await page.waitForSelector('#m19-enter:visible');
     await page.click('#m19-enter');
     await page.waitForFunction(()=>orbitSketch.ctx.xr.active&&orbitSketch.ctx.xr.drawn&&orbitSketch.ctx.xr.menu&&orbitSketch.state.whole);
     const rejoined=await shot('resumed');
     assert.equal(rejoined.tL,interrupted.tL);assert.equal(rejoined.remain,interrupted.remain);assert(rejoined.live);
     await toggle();
   }
   if(s.phase==='surface'){
      await camera();await shot('eyes');
      if(vr){
        await page.evaluate(()=>{rig.pitch=-.42;});await shot('seat');
        await page.evaluate(()=>{rig.pitch=0;});await pause();
      }
      await camera();await shot('earthrise');
      await camera();await shot('moon');await camera();await shot('chart');await camera();
      assert(Math.abs((await state()).tL-s.tL)<.01);
   }
 }
 assert(s.done&&s.phase==='entry',JSON.stringify(s));await action('entry');
 const home=await shot('atmosphere');assert(home.home&&!home.live);assert(Math.abs(home.prop-s.remain)<.1);
 if(!has('short')){
   await action('fast');
   if(has('entry')&&!vr){
     await finish(s=>s.heat>300000||s.peak>330000||!s.home,32000);
     await page.evaluate(()=>{const z=orbitSketch.ctx;z.moon19.show(false);z.moon19.interrupt();
       z.state.warp=0;z.state.debt=0;z.command('clear');z.state.view=0;});
     for(const [id,az,el,dist] of [['flame',.49,.10,61],['bank',1.35,-.08,62],['heat',-2.38,-.45,51],['fire',.04,.17,56]]){
       await page.evaluate(v=>Object.assign(orbitSketch.ctx.input.look,v),{az,el,dist});await shot(id);
     }
     await page.evaluate(()=>{const z=orbitSketch.ctx;z.moon19.show(true);z.command('clear');z.state.warp=1;Object.assign(z.input.look,{az:-.53,el:.18,dist:65});});
     await pause();await action('fast');
   }
   await finish(s=>s.stopped||!s.busy,87000);
   const end=await shot('home');
   assert(end.stopped&&end.prop>0&&end.prop<home.prop&&!end.hit);
   await action('map');await shot('log');
   assert.equal(end.stock,cold.stock);assert(Math.abs(end.stock-fueled.stock-(cold.delivered-fueled.delivered))<.001);
 }
 console.log('PASS',vr?'stereo':'screen',route);
} catch(e){
  console.error(e.stack?.slice(0,800));console.log(await state().catch(()=>null));
  await page.screenshot({path:resolve(out,'error.png'),timeout:2000}).catch(()=>{});
  process.exitCode=1;
} finally {clearTimeout(deadline);await b.close()}
