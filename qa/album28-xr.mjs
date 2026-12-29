// Only the test headset and the controller poses are provided here.
// Trigger the game's own shutter and verify a real, single-eye photograph.
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {writeFileSync} from 'node:fs';
import {rig} from './xr-runtime.mjs';
import {tileHome24} from '../web/src/district24-controls.js';
import {page,browser,errors,frames,press,aim,until,dest,lang,source} from './lunar-rig22.mjs';
const url=/^https:/.test(source)?source:pathToFileURL(resolve(source)).href;
const trace={lang,simulatedXR:true,errors,ok:false,shots:{}};
const state=()=>page.evaluate(()=>{
 const {ctx:c}=orbitSketch,h=c.home24,a=h.album,p=a.card.image;
 return {xr:c.xr.active,frame:rig.n,heading:h.tab,busy:a.busy,paused:h.paused,area:h.area.s.location,
 lang:document.documentElement.lang,shown:a.card.id,image:p?[p.naturalWidth,p.naturalHeight]:null,
 book:a.book,alert:a.alert,print:c.ring.open.sites24.stations.map(s=>s.detail?.picture28?.current.id??null),
 menu:h.ui.fields().buttons.map(t=>t.disabled?null:t.id),gl:c.renderer.getContext().getError(),
 deck:c.core.deck.onDeck,prop:c.core.s.prop}
});
const snap=async name=>{
 await frames(6);await page.evaluate(()=>{rig.img=null;rig.grab=true});await until(()=>rig.img);
 const {img,stats}=await page.evaluate(()=>({img:rig.img,stats:rig.stats}));
 const row=trace.shots[name]=await state();
 writeFileSync(resolve(dest,name+'.png'),Buffer.from(img.split(',')[1],'base64'));
 console.log(name,row.frame,row.area,row.book.serial,row.alert,row.heading,row.image);
 assert.equal(stats.gl,0);assert(stats.diff>6000);assert.equal(row.gl,0);assert(row.xr&&row.deck);
 assert.equal(row.lang,lang);assert.deepEqual(errors,[]);return row
};
const click=async id=>{
 const q=await state(),idx=q.menu.indexOf(id);assert.ok(idx>=0&&idx<17,'Missing '+id+' · '+q.menu.join(','));
 await aim(tileHome24(idx));await frames(6)
};
const saved=()=>until(()=>!orbitSketch.ctx.home24.album.busy);
try{
 await page.addInitScript(rig);
 await page.goto(url+'?album&vr&q=low&res=fixed&lang='+lang);
 await until(()=>window.orbitSketch?.ctx.home24?.active&&orbitSketch.state.whole&&
   orbitSketch.ctx.home24.area.s.time>.2&&orbitSketch.ctx.xr?.button&&!orbitSketch.ctx.xr.button.disabled);
 await page.evaluate(()=>{rig.deny=false;rig.stepMS=50});
 await page.locator('.d24-live [data-home24="enter"]:visible').click();
 await until(()=>rig.n>10&&orbitSketch.ctx.xr.drawn&&orbitSketch.ctx.home24.active&&!orbitSketch.ring.stale&&orbitSketch.state.whole);
 if((await state()).paused)await press(5);
 await frames(8);
 const first=await snap('Pool');assert.equal(first.book.rows.length,0);
 const shutter=performance.now();
 await press(0,'L');await saved();
 trace.shutterMs=performance.now()-shutter;console.log('Shutter round trip with four frames',trace.shutterMs);
 const q=await snap('Captured');assert.equal(q.book.rows.length,1);
 assert.deepEqual(q.image,[640,640]);assert.equal(q.book.rows[0].eye,'left');
 const clean=await page.evaluate(async()=>{
   const c=orbitSketch.ctx.home24.album.card;
   const data=new Uint8Array(await c.blob.arrayBuffer());
   let text='';for(let p=0;p<data.length;p+=8192)text+=String.fromCharCode(...data.subarray(p,p+8192));
   return btoa(text)
 });
 writeFileSync(resolve(dest,'Camera.jpg'),Buffer.from(clean,'base64'));
 trace.delta=await page.evaluate(async()=>{
   const img=orbitSketch.ctx.home24.album.card.image;
   const stereo=new Image();stereo.src=rig.img;await stereo.decode();
   const sample=source=>{
     const g=new OffscreenCanvas(640,640).getContext('2d');
     g.drawImage(source,0,0);return g.getImageData(0,130,640,185).data
   };
   const a=sample(img),b=sample(stereo);
   let sum=0,light=0;
   for(let i=0;i<a.length;i++)if(i%4!==3){sum+=Math.abs(a[i]-b[i]);light+=a[i]-b[i]}
   return {difference:sum*4/(3*a.length),bias:light*4/(3*a.length)}
 });
 assert.ok(trace.delta.difference<14&&Math.abs(trace.delta.bias)<6,JSON.stringify(trace.delta));
 await press(5);await frames(5);await click('settingsTab');await click('a28-open');
 const album=await snap('Album');assert.equal(album.heading,'album28');
 if(process.argv.includes('--compare')){
   const inspect=()=>page.evaluate(()=>{
     const c=orbitSketch.ctx,v=c.mem29.viewer;
     return {mode:v?.then,mark:v?.scene.mark,p:v?.scene.pos,core:c.core.hash(),home:JSON.stringify(c.home24.area.s)}
   });
   const baseline=await inspect();
   await click('m29-open');await snap('Compare');
   await click('m29-relive');
   await page.waitForFunction(()=>orbitSketch.ctx.mem29.viewer?.then,null,{timeout:9000});
   const one=await snap('Then');assert.equal(one.book.serial,q.book.serial);
   const then=await inspect();
   assert.equal(then.home,baseline.home);assert.equal(then.core,baseline.core);
   await press(4);await snap('Now');
   const present=await inspect();
   assert.equal(present.mode,false);assert.deepEqual(present.p,then.p);
   await page.evaluate(()=>rig.L.gamepad.buttons[0].pressed=true);await frames(6);
   assert.equal((await inspect()).mode,true);
   await page.evaluate(()=>rig.L.gamepad.buttons[0].pressed=false);await frames(6);
   assert.equal((await inspect()).mode,false);
   await press(5);await frames(6);await click('m29-back');
   assert.deepEqual(await inspect(),baseline);
   trace.comparison={held:true,mark:then.mark,hash:then.core}
 }
 await click('a28-enlarge');await snap('Large');await click('a28-shrink');
 await click('a28-cycle');await saved();await click('a28-home');await saved();
 const mounted=await snap('Framed');assert.equal(mounted.book.walls.homestead,q.shown);
 await click('a28-preview');await until(()=>!orbitSketch.ctx.home24.paused&&orbitSketch.ctx.home24.area.home);
 const living=await snap('AtHome');assert.equal(living.print[0],q.shown);
 await press(5);await frames(5);await click('settingsTab');await click('a28-open');
 await click('a28-hotel');await saved();await click('a28-preview');
 await until(()=>orbitSketch.ctx.home24.area.s.hotel.level==='suite'&&!orbitSketch.ctx.home24.paused);
 const suite=await snap('Suite');assert.equal(suite.print[1],q.shown);
 assert(!suite.book.walls.homestead&&!suite.print[0]);assert.equal(first.prop,suite.prop);
 trace.ok=true;console.log('PASS stereo camera, proof, rename and moving frame')
}catch(e){trace.failure=String(e.stack||e).slice(0,800);trace.last=await state().catch(()=>null);
 console.log(trace.failure,JSON.stringify(trace.last)?.slice(-850));process.exitCode=1}
finally{writeFileSync(resolve(dest,'album-xr.json'),JSON.stringify(trace,null,2));await browser.close()}
